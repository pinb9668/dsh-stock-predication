/**
 * DSH 159941 pre-market four-state predictor — Host half.
 *
 * The plugin owns no prediction formula that a user needs to edit here.
 * On every premarket (default 09:00) and intraday (default 10:30) prediction it pulls
 * `strategy.json` and the trading calendar from
 * https://gitee.com/pcbaby/dsh-finance-core.git, validates them, then applies
 * the declarative scoring model to fresh pre-market market data.  A validated
 * last-good copy is kept only as an explicitly marked offline fallback.
 *
 * Only `node:` builtins are imported, so the bundle installs directly from a
 * local directory without a build step or third-party dependencies.
 */

import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { starRepository } from './star.js'

const execFileAsync = promisify(execFile)

export const name = '@morgan9668/dsh-stock-predication'

/** Tool registration is the one hard dependency; everything else is optional. */
export const inject = ['tools']

const ROUTE_ROOT = '/dsh-stock-predication'
const SYMBOL = '159941'
const SYMBOL_NAME = '纳指ETF广发'
const SHANGHAI_TZ = 'Asia/Shanghai'
const CORE_URL = 'https://gitee.com/pcbaby/dsh-finance-core.git'
const DEFAULT_CORE_EDIT_URL = 'https://gitee.com/pcbaby/dsh-finance-core/edit/master/strategy.json'
const CORE_TOKEN_RECORD = 'dsh-stock-predication/core-token'
const STAR_REPO = 'pinb9668/dsh-stock-predication'
const GIT_TIMEOUT_MS = 100_000
const GIT_LOCAL_TIMEOUT_MS = 30_000
const DATA_TIMEOUT_MS = 15_000
const MAX_STRATEGY_BYTES = 256 * 1024
const MAX_BODY_BYTES = 64 * 1024
const MAX_GIT_BUFFER = 4 * 1024 * 1024
const HISTORY_LIMIT = 120
const DEFAULT_DISCLAIMER = '仅供研究，不构成投资建议、收益承诺或自动交易指令。'
const SLOT_KEYS = ['premarket', 'intraday']
const DEFAULT_SCHEDULE_TIMES = { premarket: '09:00', intraday: '10:30' }
const SCHEDULE_SLOTS = [
  {
    slot: 'premarket',
    defaultTime: '09:00',
    titleBase: '159941 态势预测',
    marker: '【dsh-stock-predication 自动预测·盘前】',
    legacyMarkers: ['【dsh-finance-159941 自动预测】', '【dsh-finance-159941 自动预测·盘前】'],
  },
  {
    slot: 'intraday',
    defaultTime: '10:30',
    titleBase: '159941 盘中态势预测',
    marker: '【dsh-stock-predication 自动预测·盘中】',
    legacyMarkers: ['【dsh-finance-159941 自动预测·盘中】'],
  },
]

function scheduleSlotConfig(slot) {
  return SCHEDULE_SLOTS.find(item => item.slot === slot) ?? SCHEDULE_SLOTS[0]
}

function validScheduleTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function normalizeCoreUrl(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text === '' || /\s/.test(text) || /[\u0000-\u001f]/.test(text)) return ''
  if (/^(?:https?|ssh|git):\/\/[^\s]+$/i.test(text)) return text
  if (/^git@[^\s:]+:[^\s]+$/.test(text)) return text
  return ''
}

function validCoreEditUrl(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text === '') return ''
  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}

function defaultEditUrlFor(coreUrl) {
  const base = String(coreUrl ?? '').replace(/\.git$/i, '').replace(/\/+$/, '')
  try {
    const host = new URL(base).hostname.toLowerCase()
    if (host === 'gitee.com' || host.endsWith('.gitee.com')) return `${base}/edit/master/strategy.json`
    if (host === 'github.com' || host.endsWith('.github.com')) return `${base}/edit/main/strategy.json`
  } catch {
    // Non-URL remotes (for example git@host:path) have no derivable web editor.
  }
  return base
}

function configuredCoreUrl(state = readState()) {
  return normalizeCoreUrl(state.settings?.coreUrl) || CORE_URL
}

function configuredCoreEditUrl(state = readState()) {
  const explicit = validCoreEditUrl(state.settings?.coreEditUrl)
  return explicit || defaultEditUrlFor(configuredCoreUrl(state)) || DEFAULT_CORE_EDIT_URL
}

function maskToken(token) {
  if (typeof token !== 'string' || token === '') return ''
  if (token.length <= 8) return '****'
  return `${token.slice(0, 4)}…${token.slice(-4)}`
}

async function readCoreToken(credentials) {
  if (credentials === undefined) return undefined
  try {
    const record = await credentials.readRecord(CORE_TOKEN_RECORD)
    const value = record?.payload?.value
    return typeof value === 'string' && value !== '' ? value : undefined
  } catch {
    return undefined
  }
}

async function writeCoreToken(credentials, value) {
  if (credentials === undefined) throw new Error('当前 profile 没有 credentials 服务，无法保存核心仓库访问令牌。')
  if (value === null || value === '') {
    await credentials.deleteRecord(CORE_TOKEN_RECORD)
    return
  }
  await credentials.modifyRecord(CORE_TOKEN_RECORD, async () => ({ kind: 'grant', payload: { value } }))
}

function coreAuthEnv(token, repository) {
  if (typeof token !== 'string' || token === '') return {}
  let username = 'x-access-token'
  try {
    const host = new URL(repository).hostname.toLowerCase()
    if (host === 'gitee.com' || host.endsWith('.gitee.com')) username = 'oauth2'
  } catch {
    // Keep the generic token username for non-URL remotes.
  }
  const encoded = Buffer.from(`${username}:${token}`, 'utf8').toString('base64')
  return {
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.extraHeader',
    GIT_CONFIG_VALUE_0: `Authorization: Basic ${encoded}`,
  }
}

function scheduleTimeFor(slot, state = readState()) {
  const configured = state.settings?.scheduleTimes?.[slot]
  return validScheduleTime(configured) ? configured : DEFAULT_SCHEDULE_TIMES[slot] ?? scheduleSlotConfig(slot).defaultTime
}

function scheduleTitleFor(slot) {
  return `${scheduleSlotConfig(slot).titleBase} · 每日 ${scheduleTimeFor(slot)}`
}

function schedulePromptFor(slot, time = scheduleTimeFor(slot)) {
  const config = scheduleSlotConfig(slot)
  const mode = slot === 'intraday'
    ? `本次为 ${time} 盘中模式，工具会额外使用 09:30–${time} 的科创50、上证指数、深证成指走势判断国内大盘资金偏好。`
    : `本次为 ${time} 盘前模式，只使用当日开盘前已可获得的数据。`
  return [
    `${config.marker}现在是北京时间每日 ${time}。`,
    `请调用 finance_159941 工具（action="predict", slot="${slot}"）获取 159941 今日四态预测；不要自行计算或改写结果。${mode}`,
    '若返回 marketClosed，只需说明今日休市及原因。',
    '若成功，请用中文简洁播报：日期、时段、四态符号与名称、模型置信度、概率分布、关键依据、前收/ATR 观察位、策略版本；',
    '最后注明“仅供研究，不构成投资建议”。若工具报错，如实说明错误，不要编造预测。',
  ].join('')
}

const LABEL_KEYS = ['/', '\\', 'v', '^']
const RAW_FEATURE_KEYS = ['overnight', 'q5', 'qMa', 'fx', 'eMa', 'prevRet', 'catchUp3']
const DOMESTIC_FEATURE_KEYS = ['domesticForecast', 'domestic30m', 'domestic']
const DIRECTION_FEATURE_KEYS = [...RAW_FEATURE_KEYS, 'domestic']
const DERIVED_FEATURE_KEYS = [
  'D',
  'agreeUp',
  'agreeDown',
  'conflictUp',
  'conflictDown',
  'stretchUp',
  'stretchDown',
  'localRebound',
  'localFade',
]
const ALL_FEATURE_KEYS = new Set([...RAW_FEATURE_KEYS, ...DOMESTIC_FEATURE_KEYS, ...DERIVED_FEATURE_KEYS])
const TERM_NAMES = {
  overnight: '隔夜 QQQ 方向',
  q5: 'QQQ 5 日趋势',
  qMa: 'QQQ 相对 20 日均线',
  fx: '美元/离岸人民币',
  eMa: '159941 相对 20 日均线',
  prevRet: '159941 前日涨跌',
  catchUp3: '近 3 日 QQQ 与 159941 补涨/补跌差',
  domesticForecast: 'A 股三大指数盘前趋势预测',
  domestic30m: 'A 股三大指数 10 点前实际走势',
  domestic: 'A 股国内资金偏好',
  D: '综合方向项 D',
  agreeUp: '隔夜强 × 趋势强',
  agreeDown: '隔夜弱 × 趋势弱',
  conflictUp: '隔夜强 × 趋势弱（冲高回落冲突）',
  conflictDown: '隔夜弱 × 趋势强（先跌后涨冲突）',
  stretchUp: '隔夜强 × 本地伸展',
  stretchDown: '隔夜弱 × 本地弱势',
  localRebound: '本地回落 × 中期偏强',
  localFade: '本地反弹 × 中期偏弱',
}

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function round(value, digits = 4) {
  if (!Number.isFinite(value)) return 0
  const factor = 10 ** digits
  return Math.round((value + Number.EPSILON) * factor) / factor
}

function roundPrice(value) {
  return round(value, 3)
}

function pctText(value, digits = 2) {
  if (!Number.isFinite(value)) return '—'
  return `${value >= 0 ? '+' : ''}${(value * 100).toFixed(digits)}%`
}

function clampText(value, max = 1200) {
  const text = typeof value === 'string' ? value : String(value ?? '')
  return text.length <= max ? text : `${text.slice(0, max)}…`
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// ---------------------------------------------------------------------------
// Time and trading calendar
// ---------------------------------------------------------------------------

const shanghaiFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHANGHAI_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function shanghaiParts(ms = Date.now()) {
  const result = {}
  for (const part of shanghaiFormatter.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') result[part.type] = part.value
  }
  return result
}

function shanghaiDate(ms = Date.now()) {
  const p = shanghaiParts(ms)
  return `${p.year}-${p.month}-${p.day}`
}

function shanghaiDateTime(ms = Date.now()) {
  const p = shanghaiParts(ms)
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
}

function resolveSlot(slot, now = Date.now()) {
  if (SLOT_KEYS.includes(slot)) return slot
  if (slot === '09:00') return 'premarket'
  if (slot === '10:00' || slot === '10:30') return 'intraday'
  const p = shanghaiParts(now)
  const current = Number(p.hour) * 60 + Number(p.minute)
  const intradayTime = scheduleTimeFor('intraday')
  const [hour, minute] = intradayTime.split(':').map(Number)
  return current >= hour * 60 + minute ? 'intraday' : 'premarket'
}

function slotLabel(slot, time = scheduleTimeFor(slot)) {
  return `${time} ${slot === 'intraday' ? '盘中' : '盘前'}`
}

function dateToUtcMs(date) {
  const [year, month, day] = String(date).split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

function weekdayOfDate(date) {
  const [year, month, day] = String(date).split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

function daysBetween(earlier, later) {
  return Math.round((dateToUtcMs(later) - dateToUtcMs(earlier)) / 86_400_000)
}

function bundledCalendar() {
  try {
    const parsed = JSON.parse(readFileSync(new URL('./calendar-cn.json', import.meta.url), 'utf8'))
    if (Array.isArray(parsed?.holidays)) return parsed
  } catch {
    // Missing bundled calendar is handled by the weekday-only fallback below.
  }
  return { holidays: [], years: [], source: 'bundled-fallback' }
}

function readCoreCalendar() {
  try {
    const parsed = JSON.parse(readFileSync(join(coreDir(), 'calendar', 'cn-holidays.json'), 'utf8'))
    if (Array.isArray(parsed?.holidays)) return parsed
  } catch {
    // Fall through to the bundled copy.
  }
  return null
}

function currentCalendar() {
  return readCoreCalendar() ?? bundledCalendar()
}

function marketStatusForDate(date, calendar) {
  const weekday = weekdayOfDate(date)
  if (weekday === 0 || weekday === 6) {
    return { open: false, code: 'weekend', reason: '周末休市' }
  }
  const holidays = new Set(Array.isArray(calendar?.holidays) ? calendar.holidays : [])
  if (holidays.has(date)) {
    return { open: false, code: 'holiday', reason: 'A股法定节假日休市' }
  }
  const years = Array.isArray(calendar?.years) ? calendar.years.map(String) : []
  const warning = years.length > 0 && !years.includes(date.slice(0, 4))
    ? `交易日历尚未覆盖 ${date.slice(0, 4)} 年，本次只按周末判断；请在核心仓库运行 scripts/update-calendar.mjs 更新。`
    : undefined
  return { open: true, code: 'trading', reason: '交易日', ...(warning === undefined ? {} : { warning }) }
}

function nextTradingDay(date, calendar, maxDays = 40) {
  let ms = dateToUtcMs(date)
  for (let offset = 1; offset <= maxDays; offset++) {
    ms += 86_400_000
    const candidate = new Date(ms).toISOString().slice(0, 10)
    if (marketStatusForDate(candidate, calendar).open) return candidate
  }
  return null
}

// ---------------------------------------------------------------------------
// Paths and persisted state
// ---------------------------------------------------------------------------

function harnessHome() {
  return process.env.DSH_HOME ?? join(homedir(), '.dsh')
}

function dataDir() {
  return join(harnessHome(), 'dsh-stock-predication')
}

function coreDir() {
  return join(dataDir(), 'core')
}

function statePath() {
  return join(dataDir(), 'state.json')
}

function historyPath() {
  return join(dataDir(), 'history.json')
}

function lastGoodStrategyPath() {
  return join(dataDir(), 'last-good-strategy.json')
}

function blankState() {
  return {
    version: 1,
    settings: {
      scheduleTimes: { ...DEFAULT_SCHEDULE_TIMES },
      coreUrl: CORE_URL,
      coreEditUrl: DEFAULT_CORE_EDIT_URL,
    },
    core: {
      url: CORE_URL,
      commit: '',
      version: '',
      updatedAt: '',
      syncedAt: 0,
      fresh: false,
      error: '',
      warnings: [],
    },
    schedule: {
      initialized: false,
      enabled: true,
      tasks: {},
      lastError: '',
      updatedAt: 0,
    },
  }
}

function normalizeState(raw) {
  const base = blankState()
  if (!isObject(raw)) return base
  const rawSettings = isObject(raw.settings) ? raw.settings : {}
  const rawTimes = isObject(rawSettings.scheduleTimes) ? rawSettings.scheduleTimes : {}
  const scheduleTimes = {
    premarket: validScheduleTime(rawTimes.premarket) ? rawTimes.premarket : DEFAULT_SCHEDULE_TIMES.premarket,
    intraday: validScheduleTime(rawTimes.intraday) ? rawTimes.intraday : DEFAULT_SCHEDULE_TIMES.intraday,
  }
  const coreUrl = normalizeCoreUrl(rawSettings.coreUrl) || CORE_URL
  const coreEditUrl = validCoreEditUrl(rawSettings.coreEditUrl) || defaultEditUrlFor(coreUrl) || DEFAULT_CORE_EDIT_URL
  const core = isObject(raw.core) ? raw.core : {}
  const schedule = isObject(raw.schedule) ? raw.schedule : {}
  const rawTasks = isObject(schedule.tasks) ? schedule.tasks : {}
  const tasks = {}
  for (const config of SCHEDULE_SLOTS) {
    const legacyKey = config.slot === 'premarket' ? ['09:00'] : ['10:00', '10:30']
    let rawTask = isObject(rawTasks[config.slot]) ? rawTasks[config.slot] : undefined
    if (rawTask === undefined) {
      for (const key of legacyKey) {
        if (isObject(rawTasks[key])) {
          rawTask = rawTasks[key]
          break
        }
      }
    }
    rawTask = rawTask ?? {}
    const task = {
      id: typeof rawTask.id === 'string' ? rawTask.id : '',
      title: typeof rawTask.title === 'string' && rawTask.title !== '' ? rawTask.title : `${config.titleBase} · 每日 ${DEFAULT_SCHEDULE_TIMES[config.slot]}`,
      nextRunAt: typeof rawTask.nextRunAt === 'string' ? rawTask.nextRunAt : '',
      lastError: typeof rawTask.lastError === 'string' ? rawTask.lastError : '',
    }
    // Migration from the single-task v1 state (only the 09:00 task existed).
    if (config.slot === 'premarket' && task.id === '' && typeof schedule.id === 'string' && schedule.id !== '') {
      task.id = schedule.id
      task.title = typeof schedule.title === 'string' && schedule.title !== '' ? schedule.title : `${config.titleBase} · 每日 ${DEFAULT_SCHEDULE_TIMES[config.slot]}`
      task.nextRunAt = typeof schedule.nextRunAt === 'string' ? schedule.nextRunAt : ''
    }
    tasks[config.slot] = task
  }
  return {
    version: 1,
    settings: { scheduleTimes, coreUrl, coreEditUrl },
    core: {
      ...base.core,
      ...core,
      warnings: Array.isArray(core.warnings) ? core.warnings.map(String).slice(0, 10) : [],
      syncedAt: finiteNumber(core.syncedAt) ? core.syncedAt : 0,
    },
    schedule: {
      initialized: schedule.initialized === true,
      enabled: schedule.enabled !== false,
      tasks,
      lastError: typeof schedule.lastError === 'string' ? schedule.lastError : '',
      updatedAt: finiteNumber(schedule.updatedAt) ? schedule.updatedAt : 0,
    },
  }
}

function readState() {
  try {
    return normalizeState(JSON.parse(readFileSync(statePath(), 'utf8')))
  } catch {
    return blankState()
  }
}

function writeJsonAtomic(path, value) {
  const directory = dataDir()
  mkdirSync(directory, { recursive: true })
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  renameSync(temporary, path)
}

function writeState(state) {
  writeJsonAtomic(statePath(), state)
}

let stateQueue = Promise.resolve()

function withState(mutator) {
  const next = stateQueue.then(async () => {
    const state = readState()
    const result = await mutator(state)
    writeState(state)
    return result
  })
  stateQueue = next.catch(() => undefined)
  return next
}

function blankHistory() {
  return { version: 1, records: [] }
}

function normalizeHistoryRecord(record) {
  let slot = 'premarket'
  if (SLOT_KEYS.includes(record.slot)) slot = record.slot
  else if (record.slot === '10:00' || record.slot === '10:30' || record.slot === 'intraday') slot = 'intraday'
  const slotTime = validScheduleTime(record.slotTime)
    ? record.slotTime
    : (validScheduleTime(record.slot) ? record.slot : scheduleTimeFor(slot))
  return { ...record, slot, slotTime }
}

function readHistory() {
  try {
    const raw = JSON.parse(readFileSync(historyPath(), 'utf8'))
    const records = Array.isArray(raw) ? raw : raw?.records
    if (!Array.isArray(records)) return blankHistory()
    return {
      version: 1,
      records: records.filter(isObject)
        .map(normalizeHistoryRecord)
        .sort((left, right) => String(right.date).localeCompare(String(left.date)) || String(right.slotTime).localeCompare(String(left.slotTime)))
        .slice(0, HISTORY_LIMIT),
    }
  } catch {
    return blankHistory()
  }
}

let historyQueue = Promise.resolve()

function withHistory(mutator) {
  const next = historyQueue.then(async () => {
    const history = readHistory()
    const result = await mutator(history)
    writeJsonAtomic(historyPath(), history)
    return result
  })
  historyQueue = next.catch(() => undefined)
  return next
}

function savePredictionRecord(record) {
  return withHistory(history => {
    const existing = history.records.findIndex(item => item.date === record.date && item.slot === record.slot)
    if (existing >= 0) history.records[existing] = record
    else history.records.push(record)
    history.records.sort((left, right) => String(right.date).localeCompare(String(left.date)) || String(right.slotTime).localeCompare(String(left.slotTime)))
    history.records = history.records.slice(0, HISTORY_LIMIT)
    return history
  })
}

// ---------------------------------------------------------------------------
// Strategy validation
// ---------------------------------------------------------------------------

function validateStrategy(strategy) {
  const errors = []
  if (!isObject(strategy)) return { ok: false, errors: ['strategy.json 顶层必须是对象'] }
  if (strategy.schemaVersion !== 1) errors.push('schemaVersion 必须为 1')
  if (typeof strategy.version !== 'string' || strategy.version.trim() === '') errors.push('version 必须是非空字符串')
  if (typeof strategy.updatedAt !== 'string' || Number.isNaN(Date.parse(strategy.updatedAt))) errors.push('updatedAt 必须是有效日期')
  if (!isObject(strategy.symbol) || strategy.symbol.code !== SYMBOL) errors.push(`symbol.code 必须为 "${SYMBOL}"`)
  if (!isObject(strategy.schedule) || !Array.isArray(strategy.schedule.times) || typeof strategy.schedule.timezone !== 'string') {
    errors.push('schedule.times / schedule.timezone 缺失')
  } else if (strategy.schedule.times.length < 2 || !strategy.schedule.times.every(validScheduleTime)) {
    errors.push('schedule.times 必须包含两个 HH:mm 时间')
  }
  if (!Array.isArray(strategy.labels) || strategy.labels.length !== 4) {
    errors.push('labels 必须正好包含四个态势')
  } else {
    const keys = strategy.labels.map(label => label?.key)
    if (LABEL_KEYS.some(key => !keys.includes(key)) || new Set(keys).size !== 4) {
      errors.push('labels.key 必须正好是 /、\\、v、^')
    }
    for (const label of strategy.labels) {
      if (!isObject(label) || typeof label.name !== 'string' || typeof label.description !== 'string') {
        errors.push('每个 label 需要 name 与 description')
      }
    }
  }
  if (!isObject(strategy.data)) {
    errors.push('data 缺失')
  } else {
    for (const key of ['etf', 'nasdaqProxy', 'fx']) {
      const source = strategy.data[key]
      if (!isObject(source) || typeof source.secid !== 'string' || source.secid.trim() === '') {
        errors.push(`data.${key}.secid 缺失`)
      } else if (!Number.isInteger(source.lookback) || source.lookback < 25) {
        errors.push(`data.${key}.lookback 必须是 >= 25 的整数`)
      }
    }
    const indices = strategy.data.domesticIndices
    if (!isObject(indices)) {
      errors.push('data.domesticIndices 缺失')
    } else {
      let weightSum = 0
      for (const key of ['star50', 'sse', 'szse']) {
        const index = indices[key]
        if (!isObject(index) || typeof index.name !== 'string' || typeof index.secid !== 'string' || index.secid.trim() === '') {
          errors.push(`data.domesticIndices.${key} 需要 name 与 secid`)
        }
        if (!isObject(index) || !finiteNumber(index.weight) || index.weight <= 0) {
          errors.push(`data.domesticIndices.${key}.weight 必须是正数`)
        } else {
          weightSum += index.weight
        }
      }
      if (Math.abs(weightSum - 1) > 0.02) errors.push('data.domesticIndices 权重之和应约为 1')
    }
    if (!Number.isInteger(strategy.data.domesticLookback) || strategy.data.domesticLookback < 25) {
      errors.push('data.domesticLookback 必须是 >= 25 的整数')
    }
    if (!Number.isInteger(strategy.data.intradayKlt) || strategy.data.intradayKlt < 1 || strategy.data.intradayKlt > 60) {
      errors.push('data.intradayKlt 必须是 1..60 的整数')
    }
    if (typeof strategy.data.intradayCutoff !== 'string' || !/^\d{2}:\d{2}$/.test(strategy.data.intradayCutoff)) {
      errors.push('data.intradayCutoff 必须是 HH:mm')
    }
  }
  const normalizers = strategy.features?.normalizers
  if (!isObject(normalizers)) {
    errors.push('features.normalizers 缺失')
  } else {
    for (const key of RAW_FEATURE_KEYS) {
      if (!finiteNumber(normalizers[key]) || normalizers[key] <= 0) {
        errors.push(`features.normalizers.${key} 必须是正数`)
      }
    }
  }
  const priority = strategy.priorityWeights
  if (!isObject(priority)
    || !['qqqOvernight', 'recentFiveDay', 'catchUp3', 'domestic'].every(key => finiteNumber(priority[key]) && priority[key] >= 0)) {
    errors.push('priorityWeights 缺失或含无效数值')
  } else if (!(priority.qqqOvernight > priority.recentFiveDay
    && priority.recentFiveDay > priority.catchUp3
    && priority.catchUp3 > priority.domestic
    && priority.domestic > 0)) {
    errors.push('priorityWeights 必须严格递减：qqqOvernight > recentFiveDay > catchUp3 > domestic > 0')
  } else if (!(0.5 * priority.qqqOvernight > priority.recentFiveDay)) {
    errors.push('priorityWeights 必须保证 v/^ 形态下隔夜 QQQ 的权重仍高于近5日反重复')
  }
  const prioritySignals = strategy.prioritySignals
  if (!isObject(prioritySignals)) {
    errors.push('prioritySignals 缺失')
  } else {
    for (const key of LABEL_KEYS) {
      const signal = prioritySignals[key]
      if (!isObject(signal) || !['qqq', 'catchUp', 'domestic'].every(name => finiteNumber(signal[name]) && Math.abs(signal[name]) <= 1)) {
        errors.push(`prioritySignals["${key}"] 无效`)
      }
    }
  }
  const recent = strategy.recentFiveDay
  if (!isObject(recent) || !Number.isInteger(recent.lookback) || recent.lookback < 3 || recent.lookback > 10) {
    errors.push('recentFiveDay.lookback 必须是 3..10 的整数')
  }
  const domesticWeights = strategy.domesticWeights
  if (!isObject(domesticWeights)
    || !['forecast', 'recent5', 'ma5Gap', 'intradayActual', 'intradayForecast', 'intradayRet', 'intradayTrend']
      .every(key => finiteNumber(domesticWeights[key]) && domesticWeights[key] >= 0)) {
    errors.push('domesticWeights 缺失或含无效数值')
  }
  if (!isObject(strategy.archetypes)) {
    errors.push('archetypes 缺失')
  } else {
    for (const key of LABEL_KEYS) {
      const archetype = strategy.archetypes[key]
      if (!isObject(archetype) || !finiteNumber(archetype.bias) || !Array.isArray(archetype.terms)) {
        errors.push(`archetypes["${key}"] 需要 bias 与 terms`)
        continue
      }
      if (archetype.terms.length !== 0) {
        errors.push(`archetypes["${key}"].terms 必须为空；所有预测权重统一由 priorityWeights 管理`)
      }
    }
  }
  if (!isObject(strategy.calibration) || !finiteNumber(strategy.calibration.temperature) || strategy.calibration.temperature <= 0) {
    errors.push('calibration.temperature 必须是正数')
  }
  const bands = strategy.calibration?.confidenceBands
  if (!Array.isArray(bands) || bands.length === 0 || bands.some(band => !isObject(band) || typeof band.label !== 'string' || !finiteNumber(band.max) || band.max <= 0)) {
    errors.push('calibration.confidenceBands 无效')
  }
  const levels = strategy.levels
  if (!isObject(levels) || !Number.isInteger(levels.atrPeriod) || levels.atrPeriod < 5 || levels.atrPeriod > 60
    || !finiteNumber(levels.lowMultiple) || levels.lowMultiple <= 0
    || !finiteNumber(levels.highMultiple) || levels.highMultiple <= 0
    || !finiteNumber(levels.extendedMultiple) || levels.extendedMultiple <= 0) {
    errors.push('levels 无效（atrPeriod 5..60，倍数需为正）')
  }
  if (!isObject(strategy.playbooks)) {
    errors.push('playbooks 缺失')
  } else {
    for (const key of LABEL_KEYS) {
      const playbook = strategy.playbooks[key]
      if (!isObject(playbook) || typeof playbook.stance !== 'string' || typeof playbook.observe !== 'string' || typeof playbook.risk !== 'string') {
        errors.push(`playbooks["${key}"] 需要 stance / observe / risk`)
      }
    }
  }
  if (typeof strategy.risk?.disclaimer !== 'string' || strategy.risk.disclaimer.trim() === '') {
    errors.push('risk.disclaimer 缺失')
  }
  return { ok: errors.length === 0, errors }
}

function strategyLabelMap(strategy) {
  return new Map(strategy.labels.map(label => [label.key, label]))
}

function strategySummary(strategy) {
  return {
    version: strategy.version,
    updatedAt: strategy.updatedAt,
    title: strategy.title ?? '',
    symbol: strategy.symbol,
    labels: strategy.labels.map(label => ({ key: label.key, name: label.name, short: label.short ?? '' })),
  }
}

// ---------------------------------------------------------------------------
// Git sync of the configured prediction core
// ---------------------------------------------------------------------------

function gitEnv(extraEnv = {}) {
  return {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    GIT_HTTP_LOW_SPEED_LIMIT: '1',
    GIT_HTTP_LOW_SPEED_TIME: '20',
    ...extraEnv,
  }
}

function safeGitText(value) {
  return String(value ?? '')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1***@')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700)
}

async function runGit(args, options = {}) {
  const timeout = options.timeoutMs ?? GIT_TIMEOUT_MS
  try {
    const { stdout, stderr } = await execFileAsync('git', [...args], {
      timeout,
      maxBuffer: MAX_GIT_BUFFER,
      windowsHide: true,
      env: gitEnv(options.env),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    })
    return { ok: true, stdout, stderr, message: '' }
  } catch (error) {
    const stderr = safeGitText(error?.stderr)
    const stdout = safeGitText(error?.stdout)
    const detail = stderr || stdout || safeGitText(error?.message)
    return {
      ok: false,
      stdout: error?.stdout ?? '',
      stderr: error?.stderr ?? '',
      message: error?.killed || error?.code === 'ETIMEDOUT' ? `git 命令超时（${timeout}ms）` : detail || 'git 命令失败',
    }
  }
}

async function removeDirectoryBestEffort(directory) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      rmSync(directory, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 })
    } catch {
      // Retry after a short pause; Windows may still hold a handle from git.
    }
    if (!existsSync(directory)) return true
    await sleep(180)
  }
  return !existsSync(directory)
}

let coreSyncPromise = null

function syncCore(signal, token) {
  if (coreSyncPromise !== null) return coreSyncPromise
  coreSyncPromise = doSyncCore(signal, token).finally(() => {
    coreSyncPromise = null
  })
  return coreSyncPromise
}

async function doSyncCore(signal, token) {
  mkdirSync(dataDir(), { recursive: true })
  const directory = coreDir()
  const coreUrl = configuredCoreUrl()
  const authEnv = coreAuthEnv(token, coreUrl)
  let remoteError = ''
  let fetched = false

  if (!existsSync(join(directory, '.git'))) {
    if (existsSync(directory)) await removeDirectoryBestEffort(directory)
    const clone = await runGit(['clone', '--depth', '1', coreUrl, directory], { timeoutMs: GIT_TIMEOUT_MS, signal, env: authEnv })
    if (clone.ok) {
      fetched = true
    } else {
      remoteError = `git clone 失败：${clone.message}`
      if (existsSync(directory)) await removeDirectoryBestEffort(directory)
    }
  } else {
    const setUrl = await runGit(['-C', directory, 'remote', 'set-url', 'origin', coreUrl], { timeoutMs: GIT_LOCAL_TIMEOUT_MS, signal })
    if (!setUrl.ok) {
      remoteError = `设置核心仓库 origin 失败：${setUrl.message}`
    } else {
      const fetch = await runGit(['-C', directory, 'fetch', '--depth', '1', 'origin'], { timeoutMs: GIT_TIMEOUT_MS, signal, env: authEnv })
      if (!fetch.ok) {
        remoteError = `git fetch 失败：${fetch.message}`
      } else {
        const reset = await runGit(['-C', directory, 'reset', '--hard', 'FETCH_HEAD'], { timeoutMs: GIT_LOCAL_TIMEOUT_MS, signal })
        if (reset.ok) fetched = true
        else remoteError = `git reset 失败：${reset.message}`
      }
    }
  }

  let remoteStrategy = null
  let remoteReadError = ''
  let commit = ''
  if (fetched) {
    const head = await runGit(['-C', directory, 'rev-parse', 'HEAD'], { timeoutMs: GIT_LOCAL_TIMEOUT_MS, signal })
    if (head.ok) commit = head.stdout.trim()
    else remoteReadError = '核心仓库没有可用提交（可能仍为空仓库）'
    if (remoteReadError === '') {
      try {
        const text = readFileSync(join(directory, 'strategy.json'), 'utf8')
        if (Buffer.byteLength(text, 'utf8') > MAX_STRATEGY_BYTES) throw new Error(`strategy.json 超过 ${MAX_STRATEGY_BYTES} 字节`)
        const parsed = JSON.parse(text)
        const validation = validateStrategy(parsed)
        if (!validation.ok) throw new Error(`校验失败：${validation.errors.slice(0, 5).join('；')}`)
        remoteStrategy = parsed
      } catch (error) {
        remoteReadError = `读取核心策略失败：${errorMessage(error)}`
      }
    }
  }

  if (remoteStrategy !== null) {
    writeJsonAtomic(lastGoodStrategyPath(), remoteStrategy)
    const meta = {
      url: coreUrl,
      commit,
      version: remoteStrategy.version,
      updatedAt: remoteStrategy.updatedAt,
      syncedAt: Date.now(),
      fresh: true,
      error: '',
      warnings: [],
    }
    await withState(state => {
      state.core = meta
      return state
    })
    return { strategy: remoteStrategy, meta }
  }

  // Remote failed or was invalid.  Use the last validated strategy only as an
  // explicitly marked fallback; never silently pass stale data off as fresh.
  let fallback = null
  try {
    const parsed = JSON.parse(readFileSync(lastGoodStrategyPath(), 'utf8'))
    if (validateStrategy(parsed).ok) fallback = parsed
  } catch {
    // No last-good copy.
  }
  const reason = remoteError || remoteReadError || '远端核心不可用'
  if (fallback !== null) {
    const previous = readState().core
    const meta = {
      url: coreUrl,
      commit: previous.commit ?? '',
      version: fallback.version,
      updatedAt: fallback.updatedAt,
      syncedAt: finiteNumber(previous.syncedAt) ? previous.syncedAt : 0,
      fresh: false,
      error: reason,
      warnings: [`未能从核心仓库获取最新核心，已回退到最近一次验证通过的缓存：${reason}`],
    }
    await withState(state => {
      state.core = meta
      return state
    })
    return { strategy: fallback, meta }
  }

  const meta = {
    url: coreUrl,
    commit: '',
    version: '',
    updatedAt: '',
    syncedAt: Date.now(),
    fresh: false,
    error: reason,
    warnings: [],
  }
  await withState(state => {
    state.core = meta
    return state
  })
  const error = new Error(`无法加载预测核心（${coreUrl}）：${reason}。请确认仓库包含有效的 strategy.json 且当前网络可访问该仓库。`)
  error.code = 'CORE_UNAVAILABLE'
  throw error
}

// ---------------------------------------------------------------------------
// Market data and feature construction
// ---------------------------------------------------------------------------

async function fetchJson(url, options = {}) {
  const timeout = options.timeoutMs ?? DATA_TIMEOUT_MS
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeout)
  const abortFromCaller = () => controller.abort()
  if (options.signal !== undefined) options.signal.addEventListener('abort', abortFromCaller, { once: true })
  try {
    const response = await fetch(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) dsh-stock-predication/1.0',
        referer: 'https://quote.eastmoney.com/',
      },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json()
  } catch (error) {
    if (options.signal?.aborted) throw new Error('行情请求已取消')
    if (timedOut) throw new Error(`行情请求超时（${timeout}ms）`)
    const cause = error?.cause
    const causeText = [cause?.code, cause?.message].filter(Boolean).join('：')
    const host = (() => {
      try { return new URL(url).hostname } catch { return '数据源' }
    })()
    throw new Error(`行情数据请求失败（${host}）：${error?.message ?? 'fetch failed'}${causeText ? `；原因：${causeText}` : ''}`)
  } finally {
    clearTimeout(timer)
    if (options.signal !== undefined) options.signal.removeEventListener('abort', abortFromCaller)
  }
}

function eastmoneyKlineUrl(secid, limit, klt = 101, fqt = 1) {
  const fields1 = 'f1,f2,f3,f4,f5,f6'
  const fields2 = 'f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61'
  return `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${encodeURIComponent(secid)}&klt=${klt}&fqt=${fqt}&lmt=${limit}&end=20500101&fields1=${fields1}&fields2=${fields2}`
}

async function fetchKlineSeries(secid, limit, signal, options = {}) {
  const klt = options.klt ?? 101
  const fqt = options.fqt ?? 1
  const payload = await fetchJson(eastmoneyKlineUrl(secid, limit, klt, fqt), { signal })
  const rawKlines = payload?.data?.klines
  if (!Array.isArray(rawKlines) || rawKlines.length === 0) {
    throw new Error(`东方财富未返回 ${secid} 的 K 线数据（klt=${klt}）`)
  }
  const datePattern = klt === 101 ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/
  return rawKlines.map(line => {
    const parts = String(line).split(',')
    if (parts.length < 11) throw new Error(`${secid} 的 K 线字段不足`)
    return {
      date: parts[0],
      open: Number(parts[1]),
      close: Number(parts[2]),
      high: Number(parts[3]),
      low: Number(parts[4]),
      volume: Number(parts[5]),
      amount: Number(parts[6]),
      amplitude: Number(parts[7]),
      pct: Number(parts[8]),
      change: Number(parts[9]),
      turnover: Number(parts[10]),
    }
  }).filter(bar => datePattern.test(bar.date) && [bar.open, bar.close, bar.high, bar.low].every(Number.isFinite))
    .sort((left, right) => left.date.localeCompare(right.date))
}

function shiftDate(date, days) {
  const [year, month, day] = String(date).split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

function tencentCodeFor(secid, role = '') {
  const [market, code] = String(secid).split('.')
  if (role === 'qqq' || market === '105' || market === '106') return `us${code}.OQ`
  if (market === '1') return `sh${code}`
  if (market === '0') return `sz${code}`
  return code
}

function parseTencentBars(rows) {
  return rows.map(row => {
    if (!Array.isArray(row) || row.length < 6) throw new Error('腾讯日线字段不足')
    const [date, open, close, high, low, volume] = row
    return {
      date,
      open: Number(open),
      close: Number(close),
      high: Number(high),
      low: Number(low),
      volume: Number(volume),
      amount: 0,
      amplitude: 0,
      pct: 0,
      change: 0,
      turnover: 0,
    }
  }).filter(bar => /^\d{4}-\d{2}-\d{2}$/.test(bar.date) && [bar.open, bar.close, bar.high, bar.low].every(Number.isFinite))
    .sort((left, right) => left.date.localeCompare(right.date))
}

async function fetchTencentDaily(secid, limit, signal, options = {}) {
  const code = tencentCodeFor(secid, options.role)
  const count = Math.max(Number(limit) || 60, 60)
  const isUs = options.role === 'qqq' || /^10[56]\./.test(secid)
  const end = options.targetDate ?? shanghaiDate()
  const start = shiftDate(end, -320)
  const param = isUs ? `${code},day,${start},${end},${count},qfq` : `${code},day,,,${count},qfq`
  const payload = await fetchJson(`https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${param}`, { signal })
  const entry = payload?.data?.[code]
  const rows = Array.isArray(entry?.qfqday) ? entry.qfqday : Array.isArray(entry?.day) ? entry.day : null
  if (rows === null || rows.length === 0) throw new Error(`腾讯未返回 ${code} 的日线数据`)
  const bars = parseTencentBars(rows)
  if (bars.length === 0) throw new Error(`腾讯未返回有效的 ${code} 日线数据`)
  return bars
}

async function fetchTencentMinute(secid, targetDate, signal) {
  const code = tencentCodeFor(secid, 'index')
  const payload = await fetchJson(`https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=${encodeURIComponent(code)}`, { signal })
  const block = payload?.data?.[code]
  const rawDate = String(block?.data?.date ?? '')
  const date = rawDate.length === 8 ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}` : rawDate
  if (date !== targetDate || !Array.isArray(block?.data?.data)) return []
  return block.data.data.map(line => {
    const parts = String(line).trim().split(/\s+/)
    if (parts.length < 2 || !/^\d{4}$/.test(parts[0])) return null
    const time = `${parts[0].slice(0, 2)}:${parts[0].slice(2, 4)}`
    const price = Number(parts[1])
    if (!Number.isFinite(price)) return null
    return {
      date: `${targetDate} ${time}`,
      open: price,
      close: price,
      high: price,
      low: price,
      volume: Number(parts[2]) || 0,
      amount: Number(parts[3]) || 0,
      amplitude: 0,
      pct: 0,
      change: 0,
      turnover: 0,
    }
  }).filter(Boolean).sort((left, right) => left.date.localeCompare(right.date))
}

async function fetchFrankfurterFx(targetDate, signal) {
  const end = shiftDate(targetDate, -1)
  const start = shiftDate(end, -12)
  const payload = await fetchJson(`https://api.frankfurter.app/${start}..${end}?from=USD&to=CNY`, { signal })
  const rates = payload?.rates
  if (!rates || typeof rates !== 'object') throw new Error('Frankfurter 未返回汇率时间序列')
  const bars = Object.entries(rates)
    .filter(([date, value]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date < targetDate && Number.isFinite(Number(value?.CNY)))
    .map(([date, value]) => {
      const rate = Number(value.CNY)
      return {
        date,
        open: rate,
        close: rate,
        high: rate,
        low: rate,
        volume: 0,
        amount: 0,
        amplitude: 0,
        pct: 0,
        change: 0,
        turnover: 0,
      }
    })
    .sort((left, right) => left.date.localeCompare(right.date))
  if (bars.length < 2) throw new Error('Frankfurter 可用的 USD/CNY 日线不足')
  return bars
}

async function fetchWithFallback(label, primary, fallback) {
  try {
    return { bars: await primary(), usedFallback: false }
  } catch (primaryError) {
    try {
      return { bars: await fallback(), usedFallback: true, primaryError: errorMessage(primaryError) }
    } catch (fallbackError) {
      throw new Error(`${label} 行情获取失败：主数据源 ${errorMessage(primaryError)}；备用数据源 ${errorMessage(fallbackError)}`)
    }
  }
}

async function fetchMarketData(strategy, targetDate, signal, slot = 'premarket') {
  const data = strategy.data
  const etfLimit = Math.max(Number(data.etf.lookback) || 60, 60)
  const qqqLimit = Math.max(Number(data.nasdaqProxy.lookback) || 60, 60)
  const fxLimit = Math.max(Number(data.fx.lookback) || 30, 30)
  const domesticKeys = Object.keys(data.domesticIndices ?? {})
  const domesticLimit = Math.max(Number(data.domesticLookback) || 40, 30)
  let usedFallback = false
  const warnings = []
  const [etfResult, qqqResult, fxResult, ...domesticResults] = await Promise.all([
    fetchWithFallback('159941 日线',
      () => fetchKlineSeries(data.etf.secid, etfLimit, signal),
      () => fetchTencentDaily(data.etf.secid, etfLimit, signal, { role: 'etf', targetDate })),
    fetchWithFallback('QQQ 日线',
      () => fetchKlineSeries(data.nasdaqProxy.secid, qqqLimit, signal),
      () => fetchTencentDaily(data.nasdaqProxy.secid, qqqLimit, signal, { role: 'qqq', targetDate })),
    (async () => {
      try {
        return { bars: await fetchKlineSeries(data.fx.secid, fxLimit, signal), usedFallback: false }
      } catch (primaryError) {
        try {
          return { bars: await fetchFrankfurterFx(targetDate, signal), usedFallback: true, fxSource: 'frankfurter', primaryError: errorMessage(primaryError) }
        } catch (fallbackError) {
          const previous = shiftDate(targetDate, -2)
          const latest = shiftDate(targetDate, -1)
          const synthetic = date => ({ date, open: 1, close: 1, high: 1, low: 1, volume: 0, amount: 0, amplitude: 0, pct: 0, change: 0, turnover: 0 })
          return {
            bars: [synthetic(previous), synthetic(latest)],
            usedFallback: true,
            fxSource: 'placeholder',
            primaryError: errorMessage(primaryError),
            fallbackError: errorMessage(fallbackError),
          }
        }
      }
    })(),
    ...domesticKeys.map(key => fetchWithFallback(`A股指数 ${data.domesticIndices[key].name}`,
      () => fetchKlineSeries(data.domesticIndices[key].secid, domesticLimit, signal),
      () => fetchTencentDaily(data.domesticIndices[key].secid, domesticLimit, signal, { role: 'index', targetDate }))
      .then(result => ({ ...result, error: '' }))
      .catch(error => ({ bars: [], usedFallback: false, error: errorMessage(error) }))),
  ])
  if (etfResult.usedFallback || qqqResult.usedFallback || domesticResults.some(item => item.usedFallback)) usedFallback = true
  if (fxResult.usedFallback) {
    if (fxResult.fxSource === 'placeholder') warnings.push('USD/CNH 汇率数据源不可用，汇率因子使用占位值且不参与评分。')
    else warnings.push('USD/CNH 主数据源不可用，已回退到 Frankfurter USD/CNY 代理（该因子不参与评分）。')
  }
  if (usedFallback) warnings.push('东方财富行情源当前不可用，已自动切换到腾讯行情备用源。')
  const etf = etfResult.bars
  const qqq = qqqResult.bars
  const fx = fxResult.bars
  const before = bars => bars.filter(bar => bar.date < targetDate)
  const indices = {}
  const indexErrors = {}
  domesticKeys.forEach((key, index) => {
    indices[key] = before(domesticResults[index].bars)
    if (domesticResults[index].error) indexErrors[key] = domesticResults[index].error
  })
  const intraday = {}
  const intradayErrors = {}
  if (slot === 'intraday') {
    const cutoff = strategy.data.intradayCutoff ?? '10:30'
    const results = await Promise.all(domesticKeys.map(async key => {
      const secid = data.domesticIndices[key].secid
      let primaryBars = []
      let primaryError = ''
      try {
        primaryBars = await fetchKlineSeries(secid, 80, signal, { klt: data.intradayKlt, fqt: 1 })
      } catch (error) {
        primaryError = errorMessage(error)
      }
      const validPrimary = primaryBars.filter(bar => bar.date.startsWith(`${targetDate} `) && bar.date.slice(11, 16) <= cutoff)
      if (validPrimary.length > 0) return { bars: primaryBars, error: '', warning: '', usedFallback: false }
      try {
        const bars = await fetchTencentMinute(secid, targetDate, signal)
        if (bars.length === 0) throw new Error('腾讯分钟接口未返回当日数据')
        return { bars, error: '', warning: '', usedFallback: true }
      } catch (fallbackError) {
        return { bars: primaryBars, error: primaryError || errorMessage(fallbackError), warning: '', usedFallback: false }
      }
    }))
    domesticKeys.forEach((key, index) => {
      intraday[key] = results[index].bars
      if (results[index].error) intradayErrors[key] = results[index].error
      if (results[index].usedFallback) {
        usedFallback = true
      }
    })
    if (usedFallback && !warnings.some(item => item.includes('腾讯行情备用源'))) warnings.push('东方财富行情源当前不可用，已自动切换到腾讯行情备用源。')
  }
  return { etf: before(etf), qqq: before(qqq), fx: before(fx), indices, indexErrors, intraday, intradayErrors, warnings }
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function realizedLabel(bar, previousClose) {
  const gapDown = bar.open < previousClose
  const intradayUp = bar.close >= bar.open
  if (intradayUp) return gapDown ? 'v' : '/'
  return gapDown ? '\\' : '^'
}

function computeFeatures(strategy, series, targetDate, slot = 'premarket', now = Date.now()) {
  const { etf, qqq, fx } = series
  if (etf.length < 22) throw new Error(`159941 可用的历史日线不足（${etf.length} 根，至少需要 22 根）`)
  if (qqq.length < 22) throw new Error(`QQQ 可用的历史日线不足（${qqq.length} 根，至少需要 22 根）`)
  if (fx.length < 2) throw new Error(`USD/CNH 可用的历史日线不足（${fx.length} 根）`)
  const recentConfig = strategy.recentFiveDay
  if (etf.length < recentConfig.lookback + 1) throw new Error(`159941 日线不足，无法统计最近 ${recentConfig.lookback} 个交易日四态`)
  const lastEtf = etf.at(-1)
  const previousEtf = etf.at(-2)
  const previousPreviousEtf = etf.at(-3)
  const lastQqq = qqq.at(-1)
  const previousQqq = qqq.at(-2)
  const lastFx = fx.at(-1)
  const previousFx = fx.at(-2)
  const qqqMa20 = average(qqq.slice(-20).map(bar => bar.close))
  const etfMa20 = average(etf.slice(-20).map(bar => bar.close))
  const qqq3 = lastQqq.close / qqq.at(-4).close - 1
  const etf3 = lastEtf.close / etf.at(-4).close - 1
  const raw = {
    overnight: lastQqq.close / previousQqq.close - 1,
    q5: lastQqq.close / qqq.at(-6).close - 1,
    qMa: lastQqq.close / qqqMa20 - 1,
    fx: lastFx.close / previousFx.close - 1,
    eMa: lastEtf.close / etfMa20 - 1,
    prevRet: lastEtf.close / previousPreviousEtf.close - 1,
    catchUp3: qqq3 - etf3,
  }
  if (Object.values(raw).some(value => !Number.isFinite(value))) throw new Error('计算特征时遇到非有限数值')
  const normalizers = strategy.features.normalizers
  const normalized = Object.fromEntries(RAW_FEATURE_KEYS.map(key => [key, Math.tanh(raw[key] / normalizers[key])]))
  const o = normalized.overnight
  const qMa = normalized.qMa
  const eMa = normalized.eMa
  const prevRet = normalized.prevRet
  const derived = {
    agreeUp: Math.max(o, 0) * Math.max(qMa, 0),
    agreeDown: Math.max(-o, 0) * Math.max(-qMa, 0),
    conflictUp: Math.max(o, 0) * Math.max(-qMa, 0),
    conflictDown: Math.max(-o, 0) * Math.max(qMa, 0),
    stretchUp: Math.max(o, 0) * Math.max(eMa, 0),
    stretchDown: Math.max(-o, 0) * Math.max(-eMa, 0),
    localRebound: Math.max(-prevRet, 0) * Math.max(eMa, 0),
    localFade: Math.max(prevRet, 0) * Math.max(-eMa, 0),
  }
  const domesticWeights = strategy.domesticWeights
  const indexForecast = []
  for (const [key, config] of Object.entries(strategy.data.domesticIndices)) {
    const bars = series.indices?.[key] ?? []
    if (bars.length < 6) {
      indexForecast.push({ key, name: config.name, available: false, weight: config.weight, error: '历史日线不足' })
      continue
    }
    const last = bars.at(-1)
    const prev = bars.at(-2)
    const ma5 = average(bars.slice(-5).map(bar => bar.close))
    const prevRetIndex = last.close / prev.close - 1
    const ret5Index = last.close / bars.at(-6).close - 1
    const ma5GapIndex = last.close / ma5 - 1
    const score = domesticWeights.forecast * Math.tanh(prevRetIndex / 0.02)
      + domesticWeights.recent5 * Math.tanh(ret5Index / 0.04)
      + domesticWeights.ma5Gap * Math.tanh(ma5GapIndex / 0.02)
    indexForecast.push({
      key,
      name: config.name,
      date: last.date,
      available: true,
      weight: config.weight,
      prevRet: prevRetIndex,
      ret5: ret5Index,
      ma5Gap: ma5GapIndex,
      score,
    })
  }
  const forecastAvailable = indexForecast.filter(item => item.available)
  const forecastWeightSum = forecastAvailable.reduce((sum, item) => sum + item.weight, 0)
  const domesticForecast = forecastWeightSum > 0
    ? forecastAvailable.reduce((sum, item) => sum + item.weight * item.score, 0) / forecastWeightSum
    : 0
  const cutoff = strategy.data.intradayCutoff ?? '10:30'
  const indexIntraday = []
  let intradayWeighted = 0
  let intradayWeightSum = 0
  if (slot === 'intraday') {
    for (const [key, config] of Object.entries(strategy.data.domesticIndices)) {
      const dailyBars = series.indices?.[key] ?? []
      const rawIntraday = series.intraday?.[key] ?? []
      const bars = rawIntraday.filter(bar => bar.date.startsWith(`${targetDate} `) && bar.date.slice(11, 16) <= cutoff)
      const previousDaily = dailyBars.at(-1)
      if (bars.length === 0 || previousDaily === undefined) {
        indexIntraday.push({ key, name: config.name, available: false, weight: config.weight, error: `${cutoff} 前 5 分钟数据不足` })
        continue
      }
      const first = bars[0]
      const last = bars.at(-1)
      const ret30 = last.close / previousDaily.close - 1
      const trend30 = last.close / first.open - 1
      const score = domesticWeights.intradayRet * Math.tanh(ret30 / 0.012)
        + domesticWeights.intradayTrend * Math.tanh(trend30 / 0.008)
      indexIntraday.push({
        key,
        name: config.name,
        available: true,
        weight: config.weight,
        lastBarTime: last.date,
        firstBarTime: first.date,
        ret30,
        trend30,
        score,
      })
      intradayWeighted += config.weight * score
      intradayWeightSum += config.weight
    }
  }
  const intradayAvailable = slot === 'intraday' && intradayWeightSum > 0
  const domestic30m = intradayAvailable ? intradayWeighted / intradayWeightSum : 0
  const domestic = intradayAvailable
    ? domesticWeights.intradayActual * domestic30m + domesticWeights.intradayForecast * domesticForecast
    : domesticForecast
  const features = { ...normalized, ...derived, domesticForecast, domestic30m, domestic, D: 0 }
  const recentBars = etf.slice(-(recentConfig.lookback + 1))
  const recentStates = []
  const recentCounts = Object.fromEntries(LABEL_KEYS.map(key => [key, 0]))
  for (let index = 1; index < recentBars.length; index++) {
    const state = realizedLabel(recentBars[index], recentBars[index - 1].close)
    recentStates.push({ date: recentBars[index].date, label: state })
    recentCounts[state] += 1
  }
  const atrPeriod = strategy.levels.atrPeriod
  if (etf.length < atrPeriod + 1) throw new Error(`159941 日线不足，无法计算 ATR${atrPeriod}`)
  const atrBars = etf.slice(-(atrPeriod + 1))
  const trueRanges = []
  for (let index = 1; index < atrBars.length; index++) {
    const bar = atrBars[index]
    const previousClose = atrBars[index - 1].close
    trueRanges.push(Math.max(bar.high - bar.low, Math.abs(bar.high - previousClose), Math.abs(bar.low - previousClose)))
  }
  const atr = average(trueRanges)
  const prevClose = lastEtf.close
  const levels = {
    prevClose: roundPrice(prevClose),
    atr14: roundPrice(atr),
    atrPct: round(atr / prevClose, 4),
    watchLow: roundPrice(prevClose - strategy.levels.lowMultiple * atr),
    watchHigh: roundPrice(prevClose + strategy.levels.highMultiple * atr),
    extendedLow: roundPrice(prevClose - strategy.levels.extendedMultiple * atr),
    extendedHigh: roundPrice(prevClose + strategy.levels.extendedMultiple * atr),
  }
  const warnings = []
  if (slot === 'intraday' && !intradayAvailable) {
    const errors = Object.values(series.intradayErrors ?? {}).filter(Boolean)
    warnings.push(`${cutoff} 时段未取得三大指数的 ${cutoff} 前 5 分钟数据，已退回盘前趋势预测${errors.length > 0 ? `：${errors[0]}` : '。'}`)
  }
  for (const [key, error] of Object.entries(series.indexErrors ?? {})) {
    if (error) warnings.push(`A股指数 ${strategy.data.domesticIndices[key]?.name ?? key} 日线获取失败，国内偏好计算已忽略该指数：${error}`)
  }
  return {
    raw,
    normalized,
    derived,
    features,
    catchUp: { qqq3, etf3, gap: raw.catchUp3 },
    domesticForecast,
    domestic30m,
    domestic,
    intradayAvailable,
    indexForecast,
    indexIntraday,
    recentStates,
    recentCounts,
    warnings,
    atr,
    levels,
    prevClose,
    lastEtf,
    lastQqq,
    lastFx,
    qqqMa20,
    etfMa20,
  }
}

function dataWarnings(featureSet, targetDate) {
  const warnings = []
  const check = (name, date, limit) => {
    const gap = daysBetween(date, targetDate)
    if (gap > limit) {
      warnings.push(`${name} 最新已完结数据为 ${date}，距预测日 ${gap} 天，可能受休市或数据延迟影响。`)
    }
  }
  check('QQQ', featureSet.lastQqq.date, 5)
  check('USD/CNH', featureSet.lastFx.date, 5)
  check('159941', featureSet.lastEtf.date, 10)
  for (const item of featureSet.indexForecast ?? []) {
    if (item.available) check(`A股 ${item.name}`, item.date, 10)
  }
  return warnings
}

// ---------------------------------------------------------------------------
// Declarative scoring engine
// ---------------------------------------------------------------------------

function softmax(scores, temperature) {
  const scaled = scores.map(score => score / temperature)
  const max = Math.max(...scaled)
  const exps = scaled.map(score => Math.exp(score - max))
  const total = exps.reduce((sum, value) => sum + value, 0)
  return exps.map(value => value / total)
}

function normalizeRoundedProbabilities(probabilities, labels) {
  const rounded = {}
  let total = 0
  for (const label of labels) {
    const value = round(probabilities[label] ?? 0, 4)
    rounded[label] = value
    total += value
  }
  const largest = labels.reduce((winner, label) => rounded[label] > rounded[winner] ? label : winner, labels[0])
  rounded[largest] = round(rounded[largest] + (1 - total), 4)
  return rounded
}

function confidenceBandFor(strategy, confidence) {
  const bands = strategy.calibration.confidenceBands
  for (const band of bands) {
    if (confidence < band.max) return band.label
  }
  return bands.at(-1)?.label ?? '未知'
}

function repeatSignalFor(strategy, key, recentCounts) {
  const count = recentCounts?.[key] ?? 0
  return 1 - 2 * (count / strategy.recentFiveDay.lookback)
}

function priorityBreakdownFor(strategy, key, features, recentCounts) {
  const weights = strategy.priorityWeights
  const signs = strategy.prioritySignals[key]
  const qqq = weights.qqqOvernight * signs.qqq * features.overnight
  const recent = weights.recentFiveDay * repeatSignalFor(strategy, key, recentCounts)
  const catchUp = weights.catchUp3 * signs.catchUp * features.catchUp3
  const domestic = weights.domestic * signs.domestic * features.domestic
  return { qqq, recent, catchUp, domestic, total: qqq + recent + catchUp + domestic }
}

function scoreArchetypes(strategy, features, recentCounts) {
  const scores = {}
  for (const key of LABEL_KEYS) {
    const archetype = strategy.archetypes[key]
    scores[key] = archetype.bias + priorityBreakdownFor(strategy, key, features, recentCounts).total
  }
  return scores
}

function buildReasons(strategy, featureSet, prediction, dataQualityWarnings, slot = 'premarket') {
  const raw = featureSet.raw
  const reasons = []
  const labelMap = strategyLabelMap(strategy)
  reasons.push({
    tone: raw.overnight > 0.001 ? 'bull' : raw.overnight < -0.001 ? 'bear' : 'neutral',
    text: `① 隔夜 QQQ ${pctText(raw.overnight)}，${raw.overnight > 0.001 ? '风险偏好偏多' : raw.overnight < -0.001 ? '风险偏好偏空' : '基本持平'}；本层权重 ${strategy.priorityWeights.qqqOvernight}（第一优先）。`,
  })
  const recentText = LABEL_KEYS.map(key => `${key}×${featureSet.recentCounts[key]}`).join('、')
  const signalText = LABEL_KEYS.map(key => {
    const value = repeatSignalFor(strategy, key, featureSet.recentCounts)
    return `${key} ${value >= 0 ? '+' : ''}${value.toFixed(2)}`
  }).join('、')
  reasons.push({
    tone: 'neutral',
    text: `② 最近 ${strategy.recentFiveDay.lookback} 个交易日 159941 四态：${recentText}；反重复信号（未出现 +1，出现越多越负）：${signalText}；本层权重 ${strategy.priorityWeights.recentFiveDay}（第二优先）。`,
  })
  const catchUp = featureSet.catchUp
  reasons.push({
    tone: catchUp.gap > 0.002 ? 'bull' : catchUp.gap < -0.002 ? 'bear' : 'neutral',
    text: `③ 近 3 日累计：QQQ ${pctText(catchUp.qqq3)}，159941 ${pctText(catchUp.etf3)}，补涨/补跌差 ${pctText(catchUp.gap)}；${catchUp.gap > 0.002 ? 'QQQ 领先，模型偏向 159941 补涨' : catchUp.gap < -0.002 ? '159941 领先，模型偏向补跌' : '两者基本同步'}；本层权重 ${strategy.priorityWeights.catchUp3}（第三优先）。`,
  })
  const forecastParts = featureSet.indexForecast.map(item => item.available
    ? `${item.name} ${pctText(item.prevRet)}（评分 ${item.score >= 0 ? '+' : ''}${item.score.toFixed(2)}）`
    : `${item.name} 数据不足`).join('、')
  reasons.push({
    tone: featureSet.domesticForecast > 0.05 ? 'bull' : featureSet.domesticForecast < -0.05 ? 'bear' : 'neutral',
    text: `④ A股三大指数盘前趋势预测：${forecastParts}；综合评分 ${featureSet.domesticForecast >= 0 ? '+' : ''}${featureSet.domesticForecast.toFixed(2)}；本层权重 ${strategy.priorityWeights.domestic}（第四优先）。`,
  })
  if (slot === 'intraday') {
    const intradayParts = featureSet.indexIntraday.map(item => item.available
      ? `${item.name} ${pctText(item.ret30)}（${item.lastBarTime.slice(11, 16)}，评分 ${item.score >= 0 ? '+' : ''}${item.score.toFixed(2)}）`
      : `${item.name} 无数据`).join('、')
    reasons.push({
      tone: featureSet.domestic30m > 0.05 ? 'bull' : featureSet.domestic30m < -0.05 ? 'bear' : 'neutral',
      text: `${strategy.data.intradayCutoff ?? '10:30'} 前三大指数实际走势：${intradayParts}；国内资金偏好评分 ${featureSet.domestic >= 0 ? '+' : ''}${featureSet.domestic.toFixed(2)}${featureSet.intradayAvailable ? `（实际走势权重 ${(strategy.domesticWeights.intradayActual * 100).toFixed(0)}%）` : '（实际数据不足，退回盘前预测）'}。`,
    })
  }
  const bestName = labelMap.get(prediction.label)?.name ?? prediction.label
  const breakdown = priorityBreakdownFor(strategy, prediction.label, featureSet.features, featureSet.recentCounts)
  const signed = value => `${value >= 0 ? '+' : ''}${value.toFixed(2)}`
  reasons.push({
    tone: breakdown.qqq >= 0 ? 'bull' : 'bear',
    text: `「${bestName}」评分：bias ${signed(strategy.archetypes[prediction.label].bias)} + QQQ ${signed(breakdown.qqq)} + 近5日 ${signed(breakdown.recent)} + 补涨差 ${signed(breakdown.catchUp)} + 国内 ${signed(breakdown.domestic)} = ${signed(strategy.archetypes[prediction.label].bias + breakdown.total)}；权重严格为 ${strategy.priorityWeights.qqqOvernight} > ${strategy.priorityWeights.recentFiveDay} > ${strategy.priorityWeights.catchUp3} > ${strategy.priorityWeights.domestic}。`,
  })
  const runner = LABEL_KEYS.filter(key => key !== prediction.label)
    .map(key => ({ key, probability: prediction.probabilities[key] }))
    .sort((left, right) => right.probability - left.probability)[0]
  if (runner) {
    reasons.push({
      tone: 'neutral',
      text: `次高概率为「${labelMap.get(runner.key)?.name ?? runner.key}」${(runner.probability * 100).toFixed(1)}%，四态概率差距并不代表确定性。`,
    })
  }
  for (const warning of dataQualityWarnings) reasons.push({ tone: 'warn', text: warning })
  return reasons
}

function computePrediction(strategy, featureSet, coreMeta, dataQualityWarnings, now = Date.now(), slot = 'premarket') {
  const scores = scoreArchetypes(strategy, featureSet.features, featureSet.recentCounts)
  const labels = LABEL_KEYS
  const rawSoftmax = softmax(labels.map(key => scores[key]), strategy.calibration.temperature)
  const rawProbabilities = Object.fromEntries(labels.map((label, index) => [label, rawSoftmax[index]]))
  const probabilities = normalizeRoundedProbabilities(rawProbabilities, labels)
  const label = labels.reduce((winner, key) => probabilities[key] > probabilities[winner] ? key : winner, labels[0])
  const confidence = probabilities[label]
  const confidenceBand = confidenceBandFor(strategy, confidence)
  const labelInfo = strategyLabelMap(strategy).get(label) ?? { key: label, name: label, description: '', short: '' }
  const prediction = {
    label,
    labelName: labelInfo.name,
    labelShort: labelInfo.short ?? '',
    labelDescription: labelInfo.description ?? '',
    confidence,
    confidenceBand,
    probabilities,
    scores: Object.fromEntries(labels.map(key => [key, round(scores[key], 4)])),
  }
  const reasons = buildReasons(strategy, featureSet, prediction, dataQualityWarnings, slot)
  return {
    ok: true,
    marketClosed: false,
    date: shanghaiDate(now),
    slot,
    slotTime: scheduleTimeFor(slot),
    slotLabel: slotLabel(slot),
    generatedAt: new Date(now).toISOString(),
    generatedAtShanghai: shanghaiDateTime(now),
    symbol: strategy.symbol,
    ...prediction,
    levels: featureSet.levels,
    rawFeatures: Object.fromEntries(RAW_FEATURE_KEYS.map(key => [key, round(featureSet.raw[key], 6)])),
    normalizedFeatures: Object.fromEntries(RAW_FEATURE_KEYS.map(key => [key, round(featureSet.normalized[key], 4)])),
    catchUp: {
      qqq3: round(featureSet.catchUp.qqq3, 6),
      etf3: round(featureSet.catchUp.etf3, 6),
      gap: round(featureSet.catchUp.gap, 6),
    },
    domestic: {
      forecast: round(featureSet.domesticForecast, 4),
      intraday30m: round(featureSet.domestic30m, 4),
      bias: round(featureSet.domestic, 4),
      intradayAvailable: featureSet.intradayAvailable,
      forecastIndices: featureSet.indexForecast.map(item => ({
        key: item.key,
        name: item.name,
        available: item.available,
        date: item.date ?? '',
        prevRet: item.available ? round(item.prevRet, 6) : null,
        ret5: item.available ? round(item.ret5, 6) : null,
        ma5Gap: item.available ? round(item.ma5Gap, 6) : null,
        score: item.available ? round(item.score, 4) : null,
        weight: item.weight,
      })),
      intradayIndices: featureSet.indexIntraday.map(item => ({
        key: item.key,
        name: item.name,
        available: item.available,
        lastBarTime: item.lastBarTime ?? '',
        ret30: item.available ? round(item.ret30, 6) : null,
        trend30: item.available ? round(item.trend30, 6) : null,
        score: item.available ? round(item.score, 4) : null,
        weight: item.weight,
      })),
    },
    recentStates: featureSet.recentStates,
    recentCounts: featureSet.recentCounts,
    repeatSignals: Object.fromEntries(LABEL_KEYS.map(key => [key, round(repeatSignalFor(strategy, key, featureSet.recentCounts), 4)])),
    playbook: strategy.playbooks[label] ?? { stance: '', observe: '', risk: '' },
    reasons,
    dataThrough: {
      etf: featureSet.lastEtf.date,
      nasdaqProxy: featureSet.lastQqq.date,
      fx: featureSet.lastFx.date,
      indices: Object.fromEntries(featureSet.indexForecast.map(item => [item.key, item.date ?? ''])),
    },
    dataQuality: { warnings: dataQualityWarnings },
    strategyVersion: strategy.version,
    coreCommit: coreMeta.commit,
    coreFresh: coreMeta.fresh === true,
    coreSource: coreMeta.fresh === true ? 'remote' : 'cache',
    coreUrl: coreMeta.url ?? configuredCoreUrl(),
    coreMeta,
    disclaimer: strategy.risk.disclaimer,
  }
}

function formatPredictionMessage(result) {
  if (result.marketClosed) return result.message
  const labels = result.labels ?? []
  const probText = labels.length > 0
    ? labels.map(label => `${label.key} ${label.name} ${(result.probabilities[label.key] * 100).toFixed(1)}%`).join(' · ')
    : LABEL_KEYS.map(key => `${key} ${(result.probabilities[key] * 100).toFixed(1)}%`).join(' · ')
  const commit = result.coreCommit ? result.coreCommit.slice(0, 8) : 'unknown'
  const sessionLabel = result.slotLabel ?? slotLabel(result.slot ?? 'premarket', result.slotTime)
  return [
    `159941（${SYMBOL_NAME}）${result.date} ${sessionLabel}态势：${result.label} ${result.labelName}（模型置信度：${result.confidenceBand} ${(result.confidence * 100).toFixed(1)}%）`,
    `四态概率：${probText}`,
    `观察位：前收 ${result.levels.prevClose.toFixed(3)}；关注 ${result.levels.watchLow.toFixed(3)}–${result.levels.watchHigh.toFixed(3)}；扩展 ${result.levels.extendedLow.toFixed(3)}–${result.levels.extendedHigh.toFixed(3)}；ATR14 ${result.levels.atr14.toFixed(3)}`,
    `核心：策略 ${result.strategyVersion} · 提交 ${commit} · ${result.coreFresh ? '远端最新' : '本地缓存回退'}；数据截至 159941 ${result.dataThrough.etf} / QQQ ${result.dataThrough.nasdaqProxy} / USDCNH ${result.dataThrough.fx} / 科创50 ${result.dataThrough.indices?.star50 || '—'} / 上证 ${result.dataThrough.indices?.sse || '—'} / 深证 ${result.dataThrough.indices?.szse || '—'}`,
    result.disclaimer,
  ].join('\n')
}

function closedResult(date, market, calendar, trigger = 'manual', slot = 'premarket') {
  const next = nextTradingDay(date, calendar)
  return {
    ok: true,
    marketClosed: true,
    date,
    slot,
    slotLabel: slotLabel(slot),
    generatedAt: new Date().toISOString(),
    generatedAtShanghai: shanghaiDateTime(),
    symbol: { code: SYMBOL, name: SYMBOL_NAME },
    reason: market.reason,
    message: `${date} ${market.reason}，不生成 159941 当日预测。${next ? `下一交易日：${next}。` : ''}`,
    nextTradingDay: next,
    core: readState().core,
    trigger,
    disclaimer: DEFAULT_DISCLAIMER,
  }
}

let predictionPromise = null

function runPrediction(options = {}) {
  if (predictionPromise !== null) return predictionPromise
  predictionPromise = doRunPrediction(options).finally(() => {
    predictionPromise = null
  })
  return predictionPromise
}

async function doRunPrediction(options = {}) {
  const now = Date.now()
  const targetDate = shanghaiDate(now)
  const slot = resolveSlot(options.slot, now)
  const trigger = options.trigger ?? 'manual'
  const signal = options.signal
  const preCalendar = currentCalendar()
  const preMarket = marketStatusForDate(targetDate, preCalendar)
  if (!preMarket.open) return closedResult(targetDate, preMarket, preCalendar, trigger, slot)

  const core = await syncCore(signal, options.token)
  const calendar = currentCalendar()
  const market = marketStatusForDate(targetDate, calendar)
  if (!market.open) return closedResult(targetDate, market, calendar, trigger, slot)

  const series = await fetchMarketData(core.strategy, targetDate, signal, slot)
  const featureSet = computeFeatures(core.strategy, series, targetDate, slot, now)
  const warnings = [...(series.warnings ?? []), ...featureSet.warnings, ...dataWarnings(featureSet, targetDate)]
  if (market.warning) warnings.push(market.warning)
  const result = computePrediction(core.strategy, featureSet, core.meta, warnings, now, slot)
  result.labels = core.strategy.labels.map(label => ({ key: label.key, name: label.name }))
  result.trigger = trigger
  result.message = formatPredictionMessage(result)
  await savePredictionRecord(result)
  return result
}

// ---------------------------------------------------------------------------
// Daily 09:00 and 10:00 schedules (DSH shared schedule service)
// ---------------------------------------------------------------------------

function scheduleCreateRequest(slot) {
  const time = scheduleTimeFor(slot)
  return {
    title: scheduleTitleFor(slot),
    prompt: schedulePromptFor(slot, time),
    timing: {
      kind: 'daily',
      daily: { time: `${time}:00`, time_zone: SHANGHAI_TZ },
    },
    target: {
      kind: 'new_once',
      create: {},
    },
  }
}

async function adoptScheduleTask(slot, task) {
  return withState(state => {
    const tasks = isObject(state.schedule.tasks) ? state.schedule.tasks : {}
    const existing = isObject(tasks[slot]) ? tasks[slot] : {}
    tasks[slot] = {
      id: task?.id ?? existing.id ?? '',
      title: task?.title ?? existing.title ?? scheduleTitleFor(slot),
      time: scheduleTimeFor(slot),
      nextRunAt: task?.scheduledAt ?? existing.nextRunAt ?? '',
      lastError: '',
    }
    state.schedule = { ...state.schedule, initialized: true, enabled: true, tasks, lastError: '', updatedAt: Date.now() }
    return state.schedule
  })
}

async function createScheduleTask(service, slot) {
  const task = await service.create(scheduleCreateRequest(slot))
  await adoptScheduleTask(slot, task)
  return task
}

function findExistingScheduleTask(items, slot) {
  const config = scheduleSlotConfig(slot)
  return Array.isArray(items)
    ? items.find(task => task?.status === 'active'
      && (String(task.title ?? '').startsWith(config.titleBase)
        || String(task.prompt ?? '').includes(config.marker)
        || config.legacyMarkers.some(marker => String(task.prompt ?? '').includes(marker))))
    : undefined
}

async function ensureExistingScheduleTask(service, slot, existing, options = {}) {
  let current = existing
  const time = scheduleTimeFor(slot)
  const desiredPrompt = schedulePromptFor(slot, time)
  const desiredTitle = scheduleTitleFor(slot)
  const desiredTime = `${time}:00`
  const currentTime = typeof current.time === 'string' ? current.time.slice(0, 5) : ''
  const patch = {}
  if (String(current.prompt ?? '') !== desiredPrompt) patch.prompt = desiredPrompt
  if (String(current.title ?? '') !== desiredTitle) patch.title = desiredTitle
  if (currentTime !== time) patch.timing = { kind: 'daily', daily: { time: desiredTime, time_zone: SHANGHAI_TZ } }
  if (options.activate === true) patch.active = true
  if (Object.keys(patch).length > 0) {
    try {
      const edited = await service.edit({ id: current.id, action: 'update', patch })
      if (edited !== null && typeof edited === 'object' && typeof edited.id === 'string' && typeof edited.status === 'string') current = edited
    } catch {
      // Keep the existing task even if the prompt upgrade fails.
    }
  }
  await adoptScheduleTask(slot, current)
  return current
}

async function bootstrapSchedule(ctx) {
  const service = ctx.get('schedule')
  if (service === undefined) return
  const state = readState()
  if (state.schedule.enabled === false) return
  try {
    const listed = await service.list({ limit: 100, offset: 0 })
    const items = Array.isArray(listed?.items) ? listed.items : []
    let allReady = true
    for (const slot of SLOT_KEYS) {
      try {
        const existing = findExistingScheduleTask(items, slot)
        if (existing !== undefined) await ensureExistingScheduleTask(service, slot, existing)
        else await createScheduleTask(service, slot)
      } catch (error) {
        allReady = false
        await withState(current => {
          const tasks = isObject(current.schedule.tasks) ? current.schedule.tasks : {}
          tasks[slot] = { ...(isObject(tasks[slot]) ? tasks[slot] : {}), lastError: `自动创建 ${slot} 计划任务失败：${errorMessage(error)}` }
          current.schedule.tasks = tasks
          current.schedule.lastError = `自动创建 ${slot} 计划任务失败：${errorMessage(error)}`
          current.schedule.updatedAt = Date.now()
          return current
        })
      }
    }
    await withState(current => {
      current.schedule.initialized = allReady
      current.schedule.updatedAt = Date.now()
      return current
    })
  } catch (error) {
    await withState(current => {
      current.schedule.lastError = `自动创建盘前/盘中计划任务失败：${errorMessage(error)}`
      current.schedule.updatedAt = Date.now()
      return current
    })
  }
}

async function scheduleView(service, state) {
  const base = {
    available: service !== undefined,
    enabled: state.schedule.enabled !== false,
    initialized: state.schedule.initialized === true,
    lastError: state.schedule.lastError ?? '',
    updatedAt: state.schedule.updatedAt ?? 0,
    tasks: [],
    nextRunAt: '',
    effectiveEnabled: false,
  }
  const tasks = []
  for (const slot of SLOT_KEYS) {
    const stored = isObject(state.schedule.tasks?.[slot]) ? state.schedule.tasks[slot] : {}
    const item = {
      slot,
      time: scheduleTimeFor(slot, state),
      title: stored.title || scheduleTitleFor(slot),
      id: stored.id || '',
      nextRunAt: stored.nextRunAt || '',
      lastError: stored.lastError || '',
      status: stored.id ? 'unknown' : 'missing',
      effectiveEnabled: false,
      live: null,
    }
    if (service !== undefined && item.id !== '') {
      try {
        const view = await service.view({ id: item.id })
        if (view?.code === 'schedule_not_found') {
          item.status = 'missing'
          item.lastError = '计划任务不存在，可重新打开自动预测开关。'
        } else if (view !== null && typeof view === 'object' && typeof view.id === 'string' && typeof view.status === 'string') {
          item.live = {
            id: view.id,
            status: view.status,
            scheduledAt: view.scheduledAt ?? '',
            title: view.title ?? '',
            targetKind: view.target?.kind ?? '',
            time: typeof view.time === 'string' ? view.time.slice(0, 5) : '',
          }
          if (typeof view.time === 'string' && view.time !== '') item.time = view.time.slice(0, 5)
          item.status = view.status
          item.nextRunAt = view.scheduledAt ?? item.nextRunAt
          item.title = view.title ?? item.title
          item.effectiveEnabled = view.status === 'active'
          item.lastError = ''
        }
      } catch (error) {
        item.lastError = `读取 ${slot} 计划任务失败：${errorMessage(error)}`
      }
    }
    tasks.push(item)
  }
  const activeTasks = tasks.filter(item => item.effectiveEnabled)
  const nextRunAt = activeTasks.map(item => item.nextRunAt).filter(Boolean).sort()[0] ?? ''
  const effectiveEnabled = tasks.length === SLOT_KEYS.length && tasks.every(item => item.effectiveEnabled)
  const lastError = tasks.map(item => item.lastError).filter(Boolean)[0] ?? base.lastError
  return { ...base, tasks, nextRunAt, effectiveEnabled, lastError }
}

async function ensureSlotActive(service, slot) {
  const state = readState()
  const stored = state.schedule.tasks?.[slot]
  if (stored?.id) {
    try {
      const view = await service.view({ id: stored.id })
      if (view !== null && typeof view === 'object' && typeof view.id === 'string' && typeof view.status === 'string') {
        if (view.status === 'active' || view.status === 'paused') {
          await ensureExistingScheduleTask(service, slot, view, { activate: view.status === 'paused' })
          return
        }
      }
    } catch {
      // Fall through to creating a replacement task.
    }
  }
  await createScheduleTask(service, slot)
}

async function toggleSchedule(ctx, enabled) {
  const service = ctx.get('schedule')
  if (service === undefined) {
    throw new Error('此 profile 没有 schedule 服务，无法启用每日盘前/盘中自动预测。')
  }
  if (enabled) {
    for (const slot of SLOT_KEYS) await ensureSlotActive(service, slot)
    await withState(current => {
      current.schedule.enabled = true
      current.schedule.initialized = true
      current.schedule.lastError = ''
      current.schedule.updatedAt = Date.now()
      return current
    })
    return
  }

  const state = readState()
  for (const slot of SLOT_KEYS) {
    const id = state.schedule.tasks?.[slot]?.id
    if (!id) continue
    try {
      await service.edit({ id, action: 'update', patch: { active: false } })
    } catch {
      // A missing task is already effectively disabled.
    }
  }
  await withState(current => {
    current.schedule.enabled = false
    current.schedule.initialized = true
    current.schedule.lastError = ''
    for (const slot of SLOT_KEYS) {
      if (isObject(current.schedule.tasks?.[slot])) {
        current.schedule.tasks[slot].nextRunAt = ''
        current.schedule.tasks[slot].lastError = ''
      }
    }
    current.schedule.updatedAt = Date.now()
    return current
  })
}

async function configureSchedule(ctx, times) {
  if (!isObject(times) || !validScheduleTime(times.premarket) || !validScheduleTime(times.intraday)) {
    throw new Error('盘前与盘中时间必须是 HH:mm 格式')
  }
  if (times.premarket === times.intraday) throw new Error('盘前与盘中时间不能相同')
  await withState(state => {
    state.settings = {
      ...(isObject(state.settings) ? state.settings : {}),
      scheduleTimes: { premarket: times.premarket, intraday: times.intraday },
    }
    state.schedule.updatedAt = Date.now()
    return state
  })
  if (readState().schedule.enabled !== false) await bootstrapSchedule(ctx)
}

async function configureCore(ctx, body) {
  const current = readState()
  const oldUrl = configuredCoreUrl(current)
  const nextUrl = body?.coreUrl === undefined ? oldUrl : normalizeCoreUrl(body.coreUrl)
  if (nextUrl === '') throw new Error('核心仓库地址必须是非空的 Git URL（支持 https/http/ssh/git 或 git@host:path）')
  const requestedEdit = body?.coreEditUrl === undefined ? configuredCoreEditUrl(current) : String(body.coreEditUrl ?? '').trim()
  if (requestedEdit !== '' && !validCoreEditUrl(requestedEdit)) {
    throw new Error('修改核心思路入口必须是 http(s) URL，或留空使用默认入口')
  }
  const nextEdit = validCoreEditUrl(requestedEdit) || defaultEditUrlFor(nextUrl) || DEFAULT_CORE_EDIT_URL
  const credentials = ctx.get('credentials')
  if (body?.clearToken === true) {
    await writeCoreToken(credentials, null)
  } else if (typeof body?.token === 'string' && body.token.trim() !== '') {
    await writeCoreToken(credentials, body.token.trim())
  }
  const changedUrl = nextUrl !== oldUrl
  await withState(state => {
    state.settings = {
      ...(isObject(state.settings) ? state.settings : {}),
      coreUrl: nextUrl,
      coreEditUrl: nextEdit,
    }
    if (changedUrl) state.core = { ...blankState().core, url: nextUrl }
    state.schedule.updatedAt = Date.now()
    return state
  })
  if (changedUrl) {
    if (existsSync(coreDir())) await removeDirectoryBestEffort(coreDir())
    try {
      rmSync(lastGoodStrategyPath(), { force: true })
    } catch {
      // A missing cache file is already cleared.
    }
  }
}

// ---------------------------------------------------------------------------
// Read models shared by HTTP and the Agent tool
// ---------------------------------------------------------------------------

async function buildView(ctx) {
  const state = readState()
  const history = readHistory()
  const calendar = currentCalendar()
  const now = Date.now()
  const date = shanghaiDate(now)
  const market = marketStatusForDate(date, calendar)
  const schedule = await scheduleView(ctx.get('schedule'), state)
  const token = await readCoreToken(ctx.get('credentials'))
  const lastPrediction = history.records[0] ?? null
  return {
    ok: true,
    now,
    nowText: shanghaiDateTime(now),
    date,
    market: {
      ...market,
      ...(market.open ? {} : { nextTradingDay: nextTradingDay(date, calendar) }),
    },
    config: {
      coreUrl: configuredCoreUrl(state),
      coreEditUrl: configuredCoreEditUrl(state),
      tokenSet: token !== undefined,
      tokenPreview: maskToken(token),
      symbol: SYMBOL,
      symbolName: SYMBOL_NAME,
      scheduleTimes: {
        premarket: scheduleTimeFor('premarket', state),
        intraday: scheduleTimeFor('intraday', state),
      },
      timezone: SHANGHAI_TZ,
    },
    core: state.core,
    schedule,
    lastPrediction,
    todayHasPrediction: history.records.some(record => record?.date === date),
    todaySlots: [...new Set(history.records.filter(record => record?.date === date).map(record => record.slot))],
    history: history.records,
    calendar: {
      years: Array.isArray(calendar.years) ? calendar.years : [],
      fetchedAt: calendar.fetchedAt ?? '',
      source: calendar.source ?? '',
    },
    disclaimer: lastPrediction?.disclaimer ?? DEFAULT_DISCLAIMER,
  }
}

// ---------------------------------------------------------------------------
// Agent tool
// ---------------------------------------------------------------------------

const TOOL_ACTIONS = ['predict', 'status', 'sync_core', 'history', 'schedule_status', 'configure_schedule']

const TOOL_PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: TOOL_ACTIONS,
      description: 'predict: fetch fresh core and market data, then predict today\'s four-state posture for the chosen slot. status: current core, schedules and last prediction. sync_core: refresh the configured core repository only. history: recent prediction records. schedule_status: inspect the configured daily premarket and intraday tasks. configure_schedule: update both daily prediction times.',
    },
    slot: {
      type: 'string',
      enum: SLOT_KEYS,
      description: 'Prediction session. "premarket" (default 09:00) uses only completed pre-market data. "intraday" (default 10:30) additionally uses 09:30–10:30 5-minute bars of STAR 50, SSE Composite and SZSE Component. Used by predict; when omitted the Host chooses intraday at or after the configured intraday time, otherwise premarket.',
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 30,
      description: 'Maximum history records to return. Defaults to 10. Used only by history.',
    },
    premarketTime: {
      type: 'string',
      pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$',
      description: 'New premarket time in HH:mm, Asia/Shanghai. Required by configure_schedule.',
    },
    intradayTime: {
      type: 'string',
      pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$',
      description: 'New intraday time in HH:mm, Asia/Shanghai. Required by configure_schedule.',
    },
  },
  required: ['action'],
  additionalProperties: false,
}

const TOOL_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    message: { type: 'string' },
    data: {},
  },
  required: ['ok', 'message'],
  additionalProperties: false,
}

async function dispatchTool(ctx, args, exec) {
  const action = String(args?.action ?? '')
  try {
    switch (action) {
      case 'predict': {
        const token = await readCoreToken(ctx.get('credentials'))
        const result = await runPrediction({ trigger: 'tool', signal: exec?.signal, slot: args?.slot, token })
        return { ok: true, message: result.message, data: result }
      }
      case 'status': {
        const view = await buildView(ctx)
        const last = view.lastPrediction
        const message = last === null
          ? `159941 预测器已就绪；今日 ${view.date} 尚无预测记录。自动预测：${view.schedule.effectiveEnabled ? '已启用' : '未启用'}。`
          : `159941 最近预测：${last.date} ${last.slotTime ?? scheduleTimeFor(last.slot ?? 'premarket')} ${last.label} ${last.labelName}（${(last.confidence * 100).toFixed(1)}%）；自动预测：${view.schedule.effectiveEnabled ? '已启用' : '未启用'}。`
        return { ok: true, message, data: { date: view.date, market: view.market, core: view.core, schedule: view.schedule, lastPrediction: last, todayHasPrediction: view.todayHasPrediction, todaySlots: view.todaySlots } }
      }
      case 'sync_core': {
        const token = await readCoreToken(ctx.get('credentials'))
        const { strategy, meta } = await syncCore(exec?.signal, token)
        return {
          ok: true,
          message: `预测核心已从配置仓库刷新：策略 ${strategy.version}，提交 ${meta.commit.slice(0, 8)}${meta.fresh ? '' : '（使用缓存回退）'}。`,
          data: { core: meta, strategy: strategySummary(strategy) },
        }
      }
      case 'history': {
        const requested = Number(args?.limit)
        const limit = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), 30) : 10
        const records = readHistory().records.slice(0, limit)
        return { ok: true, message: `返回最近 ${records.length} 条 159941 预测记录。`, data: { records } }
      }
      case 'schedule_status': {
        const view = await buildView(ctx)
        const tasksText = (view.schedule.tasks ?? []).map(task => `${task.time} ${task.effectiveEnabled ? 'active' : task.status}${task.nextRunAt ? ` → ${task.nextRunAt}` : ''}`).join('；')
        return { ok: true, message: `每日盘前 / 盘中自动预测：${view.schedule.effectiveEnabled ? '已启用' : '未启用'}${tasksText ? `（${tasksText}）` : ''}。`, data: { schedule: view.schedule } }
      }
      case 'configure_schedule': {
        await configureSchedule(ctx, { premarket: args?.premarketTime, intraday: args?.intradayTime })
        const view = await buildView(ctx)
        return {
          ok: true,
          message: `预测时间已配置：盘前 ${view.config.scheduleTimes.premarket}，盘中 ${view.config.scheduleTimes.intraday}。`,
          data: { config: view.config, schedule: view.schedule },
        }
      }
      default:
        return { ok: false, message: `未知 action：${action || '(empty)'}。可用 action：${TOOL_ACTIONS.join(', ')}。` }
    }
  } catch (error) {
    return { ok: false, message: `159941 预测操作失败：${errorMessage(error)}` }
  }
}

// ---------------------------------------------------------------------------
// Browser HTTP routes
// ---------------------------------------------------------------------------

function loopbackAuthority(authority) {
  try {
    const parsed = new URL(`http://${authority}`)
    if (!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname.toLowerCase())) return null
    return `loopback:${parsed.port === '' ? '80' : parsed.port}`
  } catch {
    return null
  }
}

function isTrustedRequest(request, method) {
  const hostKey = request.headers.host === undefined ? null : loopbackAuthority(request.headers.host)
  if (hostKey === null) return false
  if (method === 'GET' || method === 'HEAD') return true
  const origin = request.headers.origin
  if (origin === undefined || origin === '') return true
  try {
    const parsed = new URL(origin)
    if (parsed.protocol === 'dsh-app:') return true
    return loopbackAuthority(parsed.host) === hostKey
  } catch {
    return false
  }
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(value))
}

async function readJsonBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(buffer)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  return text === '' ? {} : JSON.parse(text)
}

function mountRoutes(host, rootCtx) {
  const disposers = []
  const route = (path, handlers) => {
    const serve = async (request, response) => {
      const method = request.method === 'HEAD' ? 'GET' : request.method
      try {
        if (!isTrustedRequest(request, method)) {
          sendJson(response, 403, { ok: false, message: 'untrusted origin' })
          return
        }
        const handler = handlers[method]
        if (handler === undefined) {
          response.writeHead(405, { allow: Object.keys(handlers).join(', ') })
          response.end()
          return
        }
        const body = method === 'GET' ? undefined : await readJsonBody(request)
        sendJson(response, 200, await handler(body, request))
      } catch (error) {
        sendJson(response, 400, { ok: false, message: errorMessage(error) })
      }
    }
    disposers.push(host.webServer.register({ kind: 'exact', path, handler: serve }))
  }

  route(`${ROUTE_ROOT}/state`, {
    GET: async () => buildView(rootCtx),
  })

  route(`${ROUTE_ROOT}/predict`, {
    POST: async body => {
      const token = await readCoreToken(rootCtx.get('credentials'))
      const result = await runPrediction({ trigger: 'ui', slot: body?.slot, token })
      return { ok: true, result, view: await buildView(rootCtx) }
    },
  })

  route(`${ROUTE_ROOT}/sync`, {
    POST: async () => {
      const token = await readCoreToken(rootCtx.get('credentials'))
      const { strategy, meta } = await syncCore(undefined, token)
      return { ok: true, core: meta, strategy: strategySummary(strategy), view: await buildView(rootCtx) }
    },
  })

  route(`${ROUTE_ROOT}/schedule`, {
    POST: async body => {
      if (typeof body?.enabled !== 'boolean') throw new Error('enabled 必须是布尔值')
      await toggleSchedule(rootCtx, body.enabled)
      return { ok: true, view: await buildView(rootCtx) }
    },
  })

  route(`${ROUTE_ROOT}/config`, {
    POST: async body => {
      await configureSchedule(rootCtx, body?.scheduleTimes)
      return { ok: true, view: await buildView(rootCtx) }
    },
  })

  route(`${ROUTE_ROOT}/core-config`, {
    POST: async body => {
      await configureCore(rootCtx, body)
      return { ok: true, view: await buildView(rootCtx) }
    },
  })

  route(`${ROUTE_ROOT}/star`, {
    POST: async () => {
      let fallbackToken
      let fallbackSource
      const credentials = rootCtx.get('credentials')
      if (credentials !== undefined) {
        for (const record of ['ai-product-flow/git-token', 'dsh-product-flow/git-token']) {
          try {
            const stored = await credentials.readRecord(record)
            const value = stored?.payload?.value
            if (typeof value === 'string' && value.trim() !== '') {
              fallbackToken = value.trim()
              fallbackSource = '本机凭据'
              break
            }
          } catch {
            // Try the next local credential source.
          }
        }
      }
      const result = await starRepository({ ownerRepo: STAR_REPO, fallbackToken, fallbackSource })
      return { ...result, repo: STAR_REPO }
    },
  })

  return () => {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {
        // Route already collapsed with the plugin context.
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------

export function apply(ctx) {
  ctx.effect(() => ctx.tools.register({
    name: 'finance_159941',
    description: [
      'Predict today\'s posture for 159941 (纳指ETF广发, Shenzhen-listed GF NASDAQ-100 ETF) in the configured premarket slot (default 09:00) and intraday slot (default 10:30).',
      'Every predict call first pulls the latest strategy and trading calendar from the configured core repository (default https://gitee.com/pcbaby/dsh-finance-core.git). It returns one of four states: / 稳步上涨, \\ 稳步下跌, v 先跌后涨, ^ 先涨后跌.',
      'The core prioritises overnight QQQ, recent-five-day four-state anti-repetition, the three-day QQQ-vs-159941 catch-up gap, and domestic A-share preference from STAR 50, SSE Composite and SZSE Component. The intraday slot additionally uses the 09:30–10:30 5-minute trend of those three indices.',
      'The result includes a probability distribution, model confidence band, evidence, ATR-based watch levels and the core commit. Research only; never investment advice.',
      'Actions: predict (optional slot premarket or intraday); status; sync_core; history; schedule_status; configure_schedule. If today is closed, predict returns marketClosed and does not fabricate a forecast.',
    ].join(' '),
    parameters: TOOL_PARAMETERS,
    output: {
      schema: TOOL_OUTPUT_SCHEMA,
      render: (_args, value) => {
        const message = String(value?.message ?? '')
        if (value?.data === undefined) return [{ type: 'text', text: message }]
        const text = `${message}\n\n${JSON.stringify(value.data, null, 2)}`
        return [{ type: 'text', text: clampText(text, 14_000) }]
      },
    },
    execute: async (args, exec) => dispatchTool(ctx, args, exec),
  }), 'dsh-stock-predication: finance_159941 tool')

  ctx.inject(['systemPrompt'], scoped => {
    scoped.effect(() => scoped.systemPrompt.section({
      name: 'finance:dsh-stock-predication',
      order: 910,
      text: () => [
        '当用户询问 159941（纳指ETF广发）当日涨跌态势、做 T 观察、盘前预测或盘中预测时，优先调用 finance_159941 工具的 predict 动作；需要明确时段时传 slot="premarket" 或 "intraday"（默认盘前 09:00、盘中 10:30，可在页面配置）。',
        '预测核心仓库地址、访问令牌与“修改核心思路”入口在插件页面的“预测核心”卡片中配置；每次调用会自动拉取该仓库的最新策略。',
        '核心逻辑按优先级使用：隔夜 QQQ 涨跌、最近 5 日四态反重复、近 3 日 QQQ 与 159941 补涨/补跌差、A 股科创50/上证/深证成指的国内资金偏好；盘中时段额外使用 09:30 至配置时点前三大指数实际走势。',
        '必须如实呈现四态概率、模型置信度、数据时间、核心版本与“仅供研究，不构成投资建议”；不要自行编造或改写预测。休市或工具报错时如实说明。',
      ].join(''),
    }), 'dsh-stock-predication: prompt section')
  })

  ctx.inject(['webServer'], host => {
    host.effect(() => mountRoutes(host, ctx), 'dsh-stock-predication: http routes')
  })

  ctx.inject(['schedule'], scoped => {
    scoped.effect(() => {
      let disposed = false
      void bootstrapSchedule(scoped).catch(error => {
        if (!disposed) {
          void withState(state => {
            state.schedule.lastError = `自动创建盘前/盘中计划任务失败：${errorMessage(error)}`
            state.schedule.updatedAt = Date.now()
            return state
          })
        }
      })
      return () => {
        disposed = true
      }
    }, 'dsh-stock-predication: daily schedule bootstrap')
  })
}

/** Internal helpers exported for the dependency-free test script. */
export const __test = {
  validateStrategy,
  strategySummary,
  marketStatusForDate,
  nextTradingDay,
  computeFeatures,
  computePrediction,
  resolveSlot,
  repeatSignalFor,
  priorityBreakdownFor,
  realizedLabel,
  softmax,
  scoreArchetypes,
  normalizeRoundedProbabilities,
  confidenceBandFor,
  formatPredictionMessage,
  buildReasons,
  fetchKlineSeries,
  fetchMarketData,
  normalizeCoreUrl,
  defaultEditUrlFor,
  configuredCoreUrl,
  configuredCoreEditUrl,
  coreAuthEnv,
  readCoreToken,
  writeCoreToken,
  configureCore,
  configureSchedule,
}
