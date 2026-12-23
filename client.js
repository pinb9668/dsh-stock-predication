/**
 * DSH 159941 pre-market four-state predictor — browser half.
 *
 * One sidebar entry, one panel.  All network, Git, schedule and model work
 * stays on the Host; this module only renders `/dsh-stock-predication/*` JSON.
 */
window.__ModuleLoader__.load({
  id: '@morgan9668/dsh-stock-predication',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dsh-stock-predication'
    const PANEL_ID = 'dsh-stock-predication'
    const ROUTE = '/dsh-stock-predication'
    const DEFAULT_LABELS = [
      { key: '/', name: '稳步上涨' },
      { key: '\\', name: '稳步下跌' },
      { key: 'v', name: '先跌后涨' },
      { key: '^', name: '先涨后跌' },
    ]

    const dict = {
      en: {
        nav: 'Forecast',
        eyebrow: '159941 · GF NASDAQ-100 ETF',
        title: 'Posture forecast',
        subtitle: 'Premarket and intraday sessions each trading day · strategy pulled from the configured core repository before every run · four-state probabilities are research hypotheses only',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        star: '★ Star this repo',
        starring: '★ Working…',
        starTip: 'Star this repository using this machine’s GitHub credentials, then open the repo page',
        starAlready: 'You already starred this repository — thank you!',
        starDone: 'Starred using “{source}” — thank you!',
        starSourceLocal: 'local credentials',
        starFailed: 'Could not star',
        predictNow: 'Predict now',
        predicting: 'Predicting…',
        sync: 'Sync core',
        syncing: 'Syncing…',
        predictDone: 'Today’s prediction has been updated.',
        syncDone: 'Prediction core refreshed.',
        loadFailed: 'The page could not be loaded.',
        retry: 'Retry',
        loading: 'Loading…',
        todayPredicted: 'Predicted today',
        todayPosture: 'Today’s posture',
        lastPrediction: 'Last prediction',
        noPrediction: 'No prediction yet',
        noPredictionHint: 'Press “Predict now” to generate today’s four-state posture. Each run first pulls the latest strategy from the configured core repository.',
        modelConfidence: 'Model confidence',
        probability: 'Four-state probabilities',
        evidence: 'Evidence',
        playbook: 'Intraday watch (not a trade signal)',
        observe: 'Watch',
        invalid: 'Invalidation',
        levels: 'ATR watch levels',
        prevClose: 'Prev close',
        watchRange: 'Watch range',
        extendedRange: 'Extended range',
        dataThrough: 'Data through',
        coreVersion: 'Core strategy',
        commit: 'Commit',
        fresh: 'Remote latest',
        cached: 'Cache fallback',
        strategy: 'Strategy version',
        today: 'Today',
        history: 'Prediction history',
        historyEmpty: 'No predictions recorded yet.',
        autoTitle: 'Daily automatic prediction',
        autoDesc: 'When enabled, DSH runs at the premarket and intraday times below (Beijing time) and broadcasts the result; the intraday run uses the 09:30-to-cutoff trend of the three A-share indices; closed-market days only announce the closure.',
        autoOn: 'Automatic prediction enabled.',
        autoOff: 'Automatic prediction disabled.',
        nextRun: 'Next run',
        scheduleUnavailable: 'This profile has no schedule service.',
        premarket: 'Premarket',
        intraday: 'Intraday',
        scheduleTimesTitle: 'Prediction times (Asia/Shanghai)',
        saveTimes: 'Save times',
        savingTimes: 'Saving…',
        timesSaved: 'Prediction times updated.',
        timesInvalid: 'Use HH:mm and make the two times different.',
        autoStateOn: 'Enabled',
        autoStateOff: 'Disabled',
        coreTitle: 'Prediction core',
        coreDesc: 'Every prediction runs git fetch against the configured core repository first; only a validated last-good copy is used when the remote fails.',
        coreNotLoaded: 'Core not loaded yet. Press “Predict now” or “Sync core”.',
        coreRepo: 'Core repository URL',
        coreRepoPlaceholder: 'https://gitee.com/owner/repo.git',
        coreToken: 'Access token',
        coreTokenHint: 'Optional. Stored as a DSH credential, never in state or logs. Leave blank to keep the existing token.',
        coreTokenSet: 'Token set',
        coreTokenUnset: 'No token',
        coreEditUrl: 'Edit core strategy URL',
        coreEditHint: 'Web page opened by “Edit core strategy”; leave blank to derive it from the repository URL.',
        coreEditOpen: 'Edit core strategy ↗',
        saveCore: 'Save core config',
        savingCore: 'Saving…',
        clearToken: 'Clear token',
        coreSaved: 'Core repository configuration saved.',
        marketClosed: 'Market closed today',
        nextTradingDay: 'Next trading day',
        updatedAt: 'Synced at',
        confidence: 'Confidence',
        autoSwitchAria: 'Daily 09:00 automatic prediction',
        disclaimer: 'Research only. Not investment advice, a return promise or an automatic trading instruction.',
        noData: '—',
      },
      zh: {
        nav: '预测',
        eyebrow: '159941 · 纳指ETF广发',
        title: '态势预测',
        subtitle: '每交易日盘前与盘中各一次 · 每次预测从配置的核心仓库拉取策略 · 四态概率只是研究假设',
        refresh: '刷新',
        refreshing: '刷新中…',
        star: '★ 点个 star 吧',
        starring: '★ 处理中…',
        starTip: '用本机 GitHub 凭据给这个仓库点星，然后打开仓库页',
        starAlready: '这个仓库你之前已经点过了，谢谢！',
        starDone: '已用「{source}」点星，谢谢！',
        starSourceLocal: '本机凭据',
        starFailed: '点星失败',
        predictNow: '立即预测',
        predicting: '预测中…',
        sync: '同步核心',
        syncing: '同步中…',
        predictDone: '今日预测已更新。',
        syncDone: '预测核心已刷新。',
        loadFailed: '页面加载失败。',
        retry: '重试',
        loading: '加载中…',
        todayPredicted: '今日已预测',
        todayPosture: '今日态势',
        lastPrediction: '上次预测',
        noPrediction: '尚无预测',
        noPredictionHint: '点击「立即预测」生成今日四态态势。每次预测都会先从配置的核心仓库拉取最新策略。',
        modelConfidence: '模型置信度',
        probability: '四态概率',
        evidence: '判断依据',
        playbook: '做 T 观察（非买卖信号）',
        observe: '观察',
        invalid: '失效条件',
        levels: 'ATR 观察位',
        prevClose: '前收',
        watchRange: '关注区间',
        extendedRange: '扩展区间',
        dataThrough: '数据截至',
        coreVersion: '核心策略',
        commit: '提交',
        fresh: '远端最新',
        cached: '缓存回退',
        strategy: '策略版本',
        today: '今日',
        history: '历史预测',
        historyEmpty: '还没有预测记录。',
        autoTitle: '每日自动预测',
        autoDesc: '开启后，DSH 会按下方盘前与盘中时间（北京时间）自动发起预测并播报；盘中会使用 09:30 至该时点的三大 A 股指数走势；休市日只播报休市。',
        autoOn: '自动预测已开启。',
        autoOff: '自动预测已关闭。',
        nextRun: '下次运行',
        scheduleUnavailable: '当前 profile 没有计划任务服务。',
        premarket: '盘前',
        intraday: '盘中',
        scheduleTimesTitle: '预测时间（Asia/Shanghai）',
        saveTimes: '保存时间',
        savingTimes: '保存中…',
        timesSaved: '预测时间已更新。',
        timesInvalid: '请输入 HH:mm 格式，且盘前与盘中时间不能相同。',
        autoStateOn: '已开启',
        autoStateOff: '已关闭',
        coreTitle: '预测核心',
        coreDesc: '每次预测前都会对配置的核心仓库执行 git fetch；只有远端失败时，才回退到最近一次验证通过的缓存。',
        coreNotLoaded: '尚未加载核心。点击「立即预测」或「同步核心」。',
        coreRepo: '核心思路仓库地址',
        coreRepoPlaceholder: 'https://gitee.com/owner/repo.git',
        coreToken: '访问令牌',
        coreTokenHint: '可选。保存为 DSH 凭据，不写入状态或日志；留空表示保持现有令牌。',
        coreTokenSet: '令牌已设置',
        coreTokenUnset: '未设置令牌',
        coreEditUrl: '修改核心思路入口 URL',
        coreEditHint: '点击“修改核心思路”打开的网页；留空则按仓库地址推导默认入口。',
        coreEditOpen: '修改核心思路 ↗',
        saveCore: '保存核心配置',
        savingCore: '保存中…',
        clearToken: '清除令牌',
        coreSaved: '核心仓库配置已保存。',
        marketClosed: '今日休市',
        nextTradingDay: '下一交易日',
        updatedAt: '同步于',
        confidence: '置信度',
        autoSwitchAria: '每日 09:00 自动预测',
        disclaimer: '仅供研究，不构成投资建议、收益承诺或自动交易指令。',
        noData: '—',
      },
    }

    const css = `
.ff-root{height:100%;min-height:0;overflow:auto;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);padding:28px 32px 64px;box-sizing:border-box;font-size:14px;line-height:1.6}
.ff-wrap{max-width:1120px;margin:0 auto;display:flex;flex-direction:column;gap:20px}
.ff-head{display:flex;flex-direction:column;gap:6px}
.ff-head-row{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.ff-eyebrow{font-size:11px;line-height:18px;color:var(--dsw-alias-brand-primary);font-weight:600;letter-spacing:.04em}
.ff-title{margin:0;font-size:22px;font-weight:650;line-height:30px;letter-spacing:-.015em}
.ff-sub{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}
.ff-head-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ff-btn{font:inherit;font-size:13px;line-height:20px;border-radius:var(--dsw-radius-sm);padding:6px 14px;cursor:pointer;border:.5px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);white-space:nowrap}
@media (hover:hover){.ff-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.ff-btn:disabled{opacity:.5;cursor:default}
.ff-btn-primary{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary));border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff)}
@media (hover:hover){.ff-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover,var(--dsw-alias-brand-primary));opacity:.92}}
.tn-btn-star{padding:6px 14px;font-size:12.5px;font-family:inherit;font-weight:600;color:#fff;cursor:pointer;flex:none;white-space:nowrap;border:none;border-radius:8px;background-image:linear-gradient(135deg,#2563eb 0%,#4f46e5 55%,#7c3aed 100%);background-size:160% 160%;background-position:0% 50%;box-shadow:0 1px 6px rgba(37,99,235,.35);transition:background-position .25s ease,box-shadow .25s ease,transform .12s ease}
.tn-btn-star:hover{background-position:100% 50%;box-shadow:0 2px 10px rgba(79,70,229,.45)}
.tn-btn-star:active{transform:translateY(1px)}
.tn-btn-star:disabled{opacity:.6;cursor:default;transform:none}
@media (prefers-reduced-motion:reduce){.tn-btn-star{transition:box-shadow .2s ease}.tn-btn-star:active{transform:none}}
.ff-top{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(280px,1fr);gap:18px;align-items:start}
.ff-side{display:flex;flex-direction:column;gap:18px;min-width:0}
.ff-card{border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l1));border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-1));padding:18px 20px;display:flex;flex-direction:column;gap:14px;min-width:0;box-sizing:border-box}
.ff-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ff-card-title{margin:0;font-size:14px;font-weight:650;line-height:22px}
.ff-hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.ff-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ff-tag{font-size:11px;line-height:18px;border-radius:999px;padding:1px 9px;border:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.ff-tag-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.ff-tag-warn{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.ff-tag-brand{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.ff-msg{margin:0;font-size:12px;line-height:18px;border-radius:var(--dsw-radius-sm);padding:8px 12px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);word-break:break-word}
.ff-msg-ok{color:var(--dsw-alias-state-success-primary)}
.ff-msg-err{color:var(--dsw-alias-state-error-primary)}
.ff-msg-warn{color:var(--dsw-alias-state-warn-primary)}
.ff-verdict{display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap}
.ff-symbol{width:72px;height:72px;flex:0 0 72px;display:flex;align-items:center;justify-content:center;border-radius:18px;font-size:44px;line-height:1;font-weight:700;font-family:var(--dsw-font-family-code-default,monospace);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary);border:.5px solid var(--dsw-alias-border-l1)}
.ff-symbol[data-label="/"]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,var(--dsw-alias-bg-layer-2))}
.ff-symbol[data-label="v"]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,var(--dsw-alias-bg-layer-2))}
.ff-symbol[data-label="\\\\"]{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 11%,var(--dsw-alias-bg-layer-2))}
.ff-symbol[data-label="^"]{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 11%,var(--dsw-alias-bg-layer-2))}
.ff-verdict-main{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:5px}
.ff-verdict-name{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:0;font-size:24px;line-height:32px;font-weight:650;letter-spacing:-.01em}
.ff-verdict-name small{font-size:12px;line-height:18px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.ff-verdict-desc{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}
.ff-confidence{display:flex;flex-direction:column;align-items:flex-end;gap:4px;margin-left:auto;flex:0 0 auto}
.ff-confidence-value{font-size:22px;line-height:28px;font-weight:650;font-variant-numeric:tabular-nums}
.ff-probs{display:flex;flex-direction:column;gap:7px}
.ff-prob-row{display:grid;grid-template-columns:26px 78px minmax(80px,1fr) 54px;align-items:center;gap:8px;font-size:12px;line-height:18px}
.ff-prob-symbol{text-align:center;font-family:var(--dsw-font-family-code-default,monospace);font-weight:700;color:var(--dsw-alias-label-secondary)}
.ff-prob-row[data-top="true"] .ff-prob-symbol,.ff-prob-row[data-top="true"] .ff-prob-name{color:var(--dsw-alias-label-primary);font-weight:600}
.ff-prob-name{color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ff-prob-track{height:7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;min-width:0}
.ff-prob-fill{height:100%;border-radius:999px;background:var(--dsw-alias-state-idle-primary);transition:width .25s ease}
.ff-prob-row[data-top="true"] .ff-prob-fill{background:var(--dsw-alias-brand-primary)}
.ff-prob-value{text-align:right;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}
.ff-prob-row[data-top="true"] .ff-prob-value{color:var(--dsw-alias-label-primary);font-weight:600}
.ff-section-label{font-size:11px;line-height:17px;font-weight:650;letter-spacing:.03em;color:var(--dsw-alias-label-secondary);text-transform:uppercase}
.ff-evidence{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
.ff-evidence li{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.ff-dot{width:6px;height:6px;border-radius:50%;flex:0 0 6px;margin-top:7px;background:var(--dsw-alias-state-idle-primary)}
.ff-dot-bull{background:var(--dsw-alias-state-success-primary)}
.ff-dot-bear{background:var(--dsw-alias-state-error-primary)}
.ff-dot-warn{background:var(--dsw-alias-state-warn-primary)}
.ff-playbook{border-left:2px solid var(--dsw-alias-brand-primary);padding:2px 0 2px 12px;display:flex;flex-direction:column;gap:5px}
.ff-playbook-row{display:flex;gap:8px;align-items:flex-start;font-size:12px;line-height:19px}
.ff-playbook-key{flex:0 0 58px;color:var(--dsw-alias-label-secondary)}
.ff-playbook-value{flex:1 1 auto;min-width:0;color:var(--dsw-alias-label-primary)}
.ff-chips{display:flex;gap:8px;flex-wrap:wrap}
.ff-chip{display:inline-flex;align-items:center;gap:6px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-2);padding:5px 9px;font-size:12px;line-height:18px;font-variant-numeric:tabular-nums}
.ff-chip span{color:var(--dsw-alias-label-secondary);font-size:11px}
.ff-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px}
.ff-empty{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:16px 0 8px}
.ff-empty-title{margin:0;font-size:18px;font-weight:600;line-height:26px}
.ff-empty-text{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:21px;max-width:560px}
.ff-closed{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:var(--dsw-radius-sm);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-2));font-size:12px;line-height:18px;color:var(--dsw-alias-state-warn-primary)}
.ff-schedule-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.ff-schedule-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.ff-schedule-title{font-size:13px;line-height:20px;font-weight:600}
.ff-schedule-sub{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.ff-switch{position:relative;width:40px;height:23px;flex:0 0 40px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);cursor:pointer;padding:0;transition:background .15s ease,border-color .15s ease}
.ff-switch:disabled{opacity:.5;cursor:default}
.ff-switch-knob{position:absolute;top:2px;left:2px;width:17px;height:17px;border-radius:50%;background:var(--dsw-alias-label-secondary);transition:transform .15s ease,background .15s ease}
.ff-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary);border-color:transparent}
.ff-switch[aria-checked="true"] .ff-switch-knob{transform:translateX(17px);background:#fff}
.ff-schedule-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.ff-schedule-meta strong{color:var(--dsw-alias-label-primary);font-weight:600;font-variant-numeric:tabular-nums}
.ff-time-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.ff-time-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.ff-time-field span{font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.ff-input{width:100%;box-sizing:border-box;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major,var(--dsw-alias-bg-layer-2));border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);padding:5px 8px;outline:none;color-scheme:light dark}
.ff-input:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.ff-task-list{display:flex;flex-direction:column;gap:0}
.ff-task-row{display:grid;grid-template-columns:52px 42px minmax(0,1fr) auto;align-items:center;gap:8px;padding:7px 0;border-top:.5px solid var(--dsw-alias-border-l1);font-size:12px;line-height:18px}
.ff-task-row:first-child{border-top:none}
.ff-task-time{font-weight:650;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary)}
.ff-task-mode{color:var(--dsw-alias-label-secondary)}
.ff-task-next{color:var(--dsw-alias-label-secondary);font-size:11px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ff-task-error{grid-column:1/-1;color:var(--dsw-alias-state-warn-primary);font-size:11px;line-height:17px}
.ff-core-url{font-family:var(--dsw-font-family-code-default,monospace);font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary);word-break:break-all}
.ff-core-meta{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.ff-core-form{display:flex;flex-direction:column;gap:10px}
.ff-core-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.ff-core-field span{font-size:11px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.ff-core-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ff-core-link{text-decoration:none}
.ff-history{display:flex;flex-direction:column;gap:0}
.ff-history-row{display:grid;grid-template-columns:112px 32px minmax(90px,1fr) 76px minmax(90px,1fr) 88px;align-items:center;gap:10px;padding:9px 2px;border-top:.5px solid var(--dsw-alias-border-l1);font-size:12px;line-height:18px}
.ff-history-row:first-child{border-top:none}
.ff-history-date{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.ff-history-symbol{width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;font-family:var(--dsw-font-family-code-default,monospace);font-weight:700;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.ff-history-symbol[data-label="/"],.ff-history-symbol[data-label="v"]{color:var(--dsw-alias-state-success-primary)}
.ff-history-symbol[data-label="\\\\"]{color:var(--dsw-alias-state-error-primary)}
.ff-history-symbol[data-label="^"]{color:var(--dsw-alias-state-warn-primary)}
.ff-history-name{color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ff-history-prob{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.ff-history-prob-track{flex:1 1 auto;height:5px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;min-width:30px}
.ff-history-prob-fill{height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary);opacity:.7}
.ff-history-version{color:var(--dsw-alias-label-secondary);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right}
.ff-history-head{display:grid;grid-template-columns:112px 32px minmax(90px,1fr) 76px minmax(90px,1fr) 88px;align-items:center;gap:10px;padding:0 2px 4px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px}
.ff-disclaimer{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px}
.ff-skel{position:relative;overflow:hidden;background:var(--dsw-alias-bg-layer-2);border-radius:var(--dsw-radius-sm)}
.ff-skel::after{content:'';position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.09)),transparent);animation:ff-skelsweep 1.4s ease-in-out infinite}
@keyframes ff-skelsweep{100%{transform:translateX(100%)}}
.ff-skel-line{height:14px;margin:6px 0}
.ff-skel-block{height:86px;margin:8px 0}
.ff-center{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:20px 0}
@media (max-width:920px){.ff-top{grid-template-columns:minmax(0,1fr)}.ff-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.ff-confidence{align-items:flex-start;margin-left:0}.ff-verdict{gap:12px}.ff-symbol{width:60px;height:60px;flex-basis:60px;font-size:36px;border-radius:15px}}
@media (max-width:700px){.ff-root{padding:20px 16px 52px}.ff-title{font-size:20px;line-height:28px}.ff-side{display:flex}.ff-card{padding:16px}.ff-history-row,.ff-history-head{grid-template-columns:96px 28px minmax(80px,1fr) 64px 86px}.ff-history-row>*:nth-child(5),.ff-history-head>*:nth-child(5){display:none}.ff-prob-row{grid-template-columns:24px 68px minmax(70px,1fr) 48px}.ff-head-actions{width:100%}.ff-head-actions .ff-btn{flex:1 1 auto}}
`

    async function call(path, options = {}) {
      const init = { method: options.method ?? 'GET', cache: 'no-store' }
      if (options.body !== undefined) {
        init.method = 'POST'
        init.headers = { 'content-type': 'application/json' }
        init.body = JSON.stringify(options.body)
      }
      const response = await fetch(`${ROUTE}${path}`, init)
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new Error(`Unexpected response (${response.status})`)
      }
      if (!response.ok) throw new Error(payload?.message ?? `Request failed (${response.status})`)
      return payload
    }

    function labelsOf(record) {
      return Array.isArray(record?.labels) && record.labels.length === 4 ? record.labels : DEFAULT_LABELS
    }

    function labelNameOf(record, key) {
      return labelsOf(record).find(label => label.key === key)?.name ?? key
    }

    function percent(value) {
      return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : '—'
    }

    function shortCommit(commit) {
      return typeof commit === 'string' && commit !== '' ? commit.slice(0, 8) : '—'
    }

    function recordSlotLabel(record, t) {
      if (typeof record?.slotLabel === 'string' && record.slotLabel !== '') return record.slotLabel
      const time = record?.slotTime ?? ''
      const mode = record?.slot === 'intraday' ? t('intraday') : t('premarket')
      return `${time} ${mode}`.trim()
    }

    function formatTime(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return '—'
      try {
        return new Intl.DateTimeFormat('zh-CN', {
          timeZone: 'Asia/Shanghai',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(ms))
      } catch {
        return '—'
      }
    }

    function formatScheduleTime(value) {
      if (typeof value !== 'string' || value === '') return '—'
      const parsed = Date.parse(value)
      return Number.isFinite(parsed) ? formatTime(parsed) : value
    }

    function ProbabilityRows(props) {
      const { record } = props
      const labels = labelsOf(record)
      const probabilities = record.probabilities ?? {}
      return h('div', { className: 'ff-probs' },
        labels.map(label => {
          const value = Number(probabilities[label.key] ?? 0)
          return h('div', {
            key: label.key,
            className: 'ff-prob-row',
            'data-top': record.label === label.key ? 'true' : 'false',
          },
            h('span', { className: 'ff-prob-symbol' }, label.key),
            h('span', { className: 'ff-prob-name', title: label.name }, label.name),
            h('div', { className: 'ff-prob-track' },
              h('div', { className: 'ff-prob-fill', style: { width: `${Math.max(2, value * 100).toFixed(1)}%` } })),
            h('span', { className: 'ff-prob-value' }, percent(value)))
        }))
    }

    function EvidenceList(props) {
      const { record } = props
      const reasons = Array.isArray(record.reasons) ? record.reasons : []
      if (reasons.length === 0) return null
      return h('div', { className: 'ff-evidence-wrap' },
        h('div', { className: 'ff-section-label' }, props.label),
        h('ul', { className: 'ff-evidence' },
          reasons.map((reason, index) => h('li', { key: index },
            h('span', { className: `ff-dot ff-dot-${reason?.tone ?? 'neutral'}` }),
            h('span', null, String(reason?.text ?? ''))))))
    }

    function Levels(props) {
      const { levels, t } = props
      if (!levels) return null
      return h('div', { className: 'ff-chips' },
        h('span', { className: 'ff-chip' }, h('span', null, t('prevClose')), Number(levels.prevClose).toFixed(3)),
        h('span', { className: 'ff-chip' }, h('span', null, t('watchRange')), `${Number(levels.watchLow).toFixed(3)}–${Number(levels.watchHigh).toFixed(3)}`),
        h('span', { className: 'ff-chip' }, h('span', null, t('extendedRange')), `${Number(levels.extendedLow).toFixed(3)}–${Number(levels.extendedHigh).toFixed(3)}`),
        h('span', { className: 'ff-chip' }, h('span', null, 'ATR14'), Number(levels.atr14).toFixed(3)))
    }

    function PredictionCard(props) {
      const { view, record, t, busy, onPredict } = props
      const today = view.date
      const isToday = record?.date === today
      const labels = labelsOf(record)
      return h('section', { className: 'ff-card' },
        h('div', { className: 'ff-card-head' },
          h('h2', { className: 'ff-card-title' }, record === null ? t('noPrediction') : t('todayPosture')),
          h('div', { className: 'ff-meta' },
            record === null
              ? null
              : h('span', { className: `ff-tag ${isToday ? 'ff-tag-brand' : ''}` }, isToday ? `${t('todayPredicted')} · ${recordSlotLabel(record, t)}` : `${t('lastPrediction')} · ${record.date} ${recordSlotLabel(record, t)}`),
            view.market?.open === false ? h('span', { className: 'ff-tag ff-tag-warn' }, t('marketClosed')) : null)),
        view.market?.open === false
          ? h('div', { className: 'ff-closed' },
            h('span', null, `${view.date} ${view.market.reason ?? t('marketClosed')}`),
            view.market.nextTradingDay ? h('span', null, `${t('nextTradingDay')}：${view.market.nextTradingDay}`) : null)
          : null,
        record === null
          ? h('div', { className: 'ff-empty' },
            h('p', { className: 'ff-empty-title' }, t('noPrediction')),
            h('p', { className: 'ff-empty-text' }, t('noPredictionHint')),
            h('button', { type: 'button', className: 'ff-btn ff-btn-primary', disabled: busy !== '', onClick: onPredict }, busy === 'predict' ? t('predicting') : t('predictNow')))
          : h(React.Fragment, null,
            h('div', { className: 'ff-verdict' },
              h('div', { className: 'ff-symbol', 'data-label': record.label }, record.label),
              h('div', { className: 'ff-verdict-main' },
                h('h3', { className: 'ff-verdict-name' }, record.labelName, h('small', null, record.labelShort ?? '')),
                h('p', { className: 'ff-verdict-desc' }, record.labelDescription ?? '')),
              h('div', { className: 'ff-confidence' },
                h('span', { className: 'ff-tag' }, t('modelConfidence')),
                h('span', { className: 'ff-confidence-value' }, percent(record.confidence)),
                h('span', { className: 'ff-tag ff-tag-brand' }, record.confidenceBand ?? '—'))),
            h('div', null,
              h('div', { className: 'ff-section-label' }, t('probability')),
              h(ProbabilityRows, { record })),
            h(EvidenceList, { record, label: t('evidence') }),
            record.playbook
              ? h('div', null,
                h('div', { className: 'ff-section-label' }, t('playbook')),
                h('div', { className: 'ff-playbook' },
                  h('div', { className: 'ff-playbook-row' }, h('span', { className: 'ff-playbook-key' }, '立场'), h('span', { className: 'ff-playbook-value' }, record.playbook.stance ?? '—')),
                  h('div', { className: 'ff-playbook-row' }, h('span', { className: 'ff-playbook-key' }, t('observe')), h('span', { className: 'ff-playbook-value' }, record.playbook.observe ?? '—')),
                  h('div', { className: 'ff-playbook-row' }, h('span', { className: 'ff-playbook-key' }, t('invalid')), h('span', { className: 'ff-playbook-value' }, record.playbook.risk ?? '—'))))
              : null,
            h('div', null,
              h('div', { className: 'ff-section-label' }, t('levels')),
              h(Levels, { levels: record.levels, t })),
            h('div', { className: 'ff-meta' },
              h('span', null, `${t('dataThrough')} 159941 ${record.dataThrough?.etf ?? '—'} · QQQ ${record.dataThrough?.nasdaqProxy ?? '—'} · USDCNH ${record.dataThrough?.fx ?? '—'} · A股 ${record.dataThrough?.indices?.star50 || '—'}`),
              h('span', null, '·'),
              h('span', null, `${t('strategy')} ${record.strategyVersion ?? '—'}`),
              h('span', null, '·'),
              h('span', null, `${t('commit')} ${shortCommit(record.coreCommit)}`),
              h('span', { className: `ff-tag ${record.coreFresh ? 'ff-tag-ok' : 'ff-tag-warn'}` }, record.coreFresh ? t('fresh') : t('cached')))))
    }

    function ScheduleCard(props) {
      const { view, t, busy, onToggle, onSaveTimes } = props
      const schedule = view.schedule ?? {}
      const enabled = schedule.effectiveEnabled === true
      const available = schedule.available !== false
      const canToggle = available && busy === ''
      const configured = view.config?.scheduleTimes ?? { premarket: '09:00', intraday: '10:30' }
      const [draft, setDraft] = React.useState({ premarket: configured.premarket ?? '09:00', intraday: configured.intraday ?? '10:30' })
      React.useEffect(() => {
        setDraft({ premarket: configured.premarket ?? '09:00', intraday: configured.intraday ?? '10:30' })
      }, [configured.premarket, configured.intraday])
      const tasks = Array.isArray(schedule.tasks) ? schedule.tasks : []
      return h('section', { className: 'ff-card' },
        h('div', { className: 'ff-card-head' },
          h('h2', { className: 'ff-card-title' }, t('autoTitle')),
          h('span', { className: `ff-tag ${enabled ? 'ff-tag-ok' : ''}` }, enabled ? t('autoStateOn') : t('autoStateOff'))),
        h('p', { className: 'ff-hint' }, t('autoDesc')),
        h('div', { className: 'ff-schedule-row' },
          h('div', { className: 'ff-schedule-text' },
            h('span', { className: 'ff-schedule-title' }, `${configured.premarket ?? '09:00'} / ${configured.intraday ?? '10:30'} · Asia/Shanghai`),
            h('span', { className: 'ff-schedule-sub' }, enabled ? (schedule.nextRunAt ? `${t('nextRun')}：${formatScheduleTime(schedule.nextRunAt)}` : t('autoStateOn')) : t('autoStateOff'))),
          h('button', {
            type: 'button',
            role: 'switch',
            className: 'ff-switch',
            'aria-label': t('autoSwitchAria'),
            'aria-checked': enabled,
            disabled: !canToggle,
            onClick: () => onToggle(!enabled),
          }, h('span', { className: 'ff-switch-knob' }))),
        h('div', null,
          h('div', { className: 'ff-section-label' }, t('scheduleTimesTitle')),
          h('div', { className: 'ff-time-grid' },
            h('label', { className: 'ff-time-field' },
              h('span', null, t('premarket')),
              h('input', {
                type: 'time',
                className: 'ff-input',
                value: draft.premarket,
                disabled: busy !== '' || !available,
                onChange: event => setDraft(current => ({ ...current, premarket: event.target.value })),
              })),
            h('label', { className: 'ff-time-field' },
              h('span', null, t('intraday')),
              h('input', {
                type: 'time',
                className: 'ff-input',
                value: draft.intraday,
                disabled: busy !== '' || !available,
                onChange: event => setDraft(current => ({ ...current, intraday: event.target.value })),
              }))),
          h('div', { className: 'ff-row', style: { marginTop: '8px' } },
            h('button', {
              type: 'button',
              className: 'ff-btn',
              disabled: busy !== '' || !available,
              onClick: () => onSaveTimes(draft),
            }, busy === 'config' ? t('savingTimes') : t('saveTimes')))),
        tasks.length > 0
          ? h('div', { className: 'ff-task-list' },
            tasks.map(task => h('div', { className: 'ff-task-row', key: task.slot },
              h('span', { className: 'ff-task-time' }, task.time ?? '—'),
              h('span', { className: 'ff-task-mode' }, task.slot === 'intraday' ? t('intraday') : t('premarket')),
              h('span', { className: 'ff-task-next' }, task.effectiveEnabled
                ? (task.nextRunAt ? `${t('nextRun')}：${formatScheduleTime(task.nextRunAt)}` : t('autoStateOn'))
                : t('autoStateOff')),
              h('span', { className: `ff-tag ${task.effectiveEnabled ? 'ff-tag-ok' : 'ff-tag-warn'}` }, task.effectiveEnabled ? t('autoStateOn') : t('autoStateOff')),
              task.lastError ? h('span', { className: 'ff-task-error' }, task.lastError) : null)))
          : null,
        available
          ? null
          : h('p', { className: 'ff-hint' }, t('scheduleUnavailable')),
        schedule.lastError ? h('p', { className: 'ff-msg ff-msg-warn' }, schedule.lastError) : null)
    }

    function CoreCard(props) {
      const { view, t, busy, onSync, onSaveCore, onClearToken } = props
      const core = view.core ?? {}
      const config = view.config ?? {}
      const loaded = typeof core.version === 'string' && core.version !== ''
      const [coreUrlDraft, setCoreUrlDraft] = React.useState(config.coreUrl ?? '')
      const [editUrlDraft, setEditUrlDraft] = React.useState(config.coreEditUrl ?? '')
      const [tokenDraft, setTokenDraft] = React.useState('')
      React.useEffect(() => {
        setCoreUrlDraft(config.coreUrl ?? '')
        setEditUrlDraft(config.coreEditUrl ?? '')
      }, [config.coreUrl, config.coreEditUrl])
      React.useEffect(() => {
        setTokenDraft('')
      }, [config.tokenSet])
      const tokenSet = config.tokenSet === true
      const editHref = typeof config.coreEditUrl === 'string' && /^https?:\/\//i.test(config.coreEditUrl) ? config.coreEditUrl : null
      const saveDisabled = busy !== ''
      return h('section', { className: 'ff-card' },
        h('div', { className: 'ff-card-head' },
          h('h2', { className: 'ff-card-title' }, t('coreTitle')),
          h('div', { className: 'ff-core-actions' },
            h('button', { type: 'button', className: 'ff-btn', disabled: saveDisabled, onClick: onSync }, busy === 'sync' ? t('syncing') : t('sync')),
            editHref === null ? null : h('a', { className: 'ff-btn ff-core-link', href: editHref, target: '_blank', rel: 'noreferrer' }, t('coreEditOpen')))),
        h('p', { className: 'ff-hint' }, t('coreDesc')),
        h('div', { className: 'ff-core-form' },
          h('label', { className: 'ff-core-field' },
            h('span', null, t('coreRepo')),
            h('input', {
              type: 'text',
              className: 'ff-input',
              value: coreUrlDraft,
              placeholder: t('coreRepoPlaceholder'),
              disabled: saveDisabled,
              onChange: event => setCoreUrlDraft(event.target.value),
            })),
          h('label', { className: 'ff-core-field' },
            h('span', null, `${t('coreToken')} · ${tokenSet ? t('coreTokenSet') : t('coreTokenUnset')}`),
            h('input', {
              type: 'password',
              className: 'ff-input',
              value: tokenDraft,
              autoComplete: 'off',
              placeholder: tokenSet ? (config.tokenPreview || t('coreTokenSet')) : t('coreTokenUnset'),
              disabled: saveDisabled,
              onChange: event => setTokenDraft(event.target.value),
            })),
          h('p', { className: 'ff-hint' }, t('coreTokenHint')),
          h('label', { className: 'ff-core-field' },
            h('span', null, t('coreEditUrl')),
            h('input', {
              type: 'url',
              className: 'ff-input',
              value: editUrlDraft,
              placeholder: 'https://gitee.com/owner/repo/edit/master/strategy.json',
              disabled: saveDisabled,
              onChange: event => setEditUrlDraft(event.target.value),
            })),
          h('p', { className: 'ff-hint' }, t('coreEditHint')),
          h('div', { className: 'ff-core-actions' },
            h('button', {
              type: 'button',
              className: 'ff-btn ff-btn-primary',
              disabled: saveDisabled,
              onClick: () => onSaveCore({ coreUrl: coreUrlDraft, coreEditUrl: editUrlDraft, token: tokenDraft }),
            }, busy === 'core-config' ? t('savingCore') : t('saveCore')),
            tokenSet ? h('button', {
              type: 'button',
              className: 'ff-btn',
              disabled: saveDisabled,
              onClick: () => onClearToken({ coreUrl: coreUrlDraft, coreEditUrl: editUrlDraft }),
            }, t('clearToken')) : null)),
        loaded
          ? h('div', { className: 'ff-core-meta' },
            h('span', null, `${t('strategy')} ${core.version}`),
            h('span', null, '·'),
            h('span', null, `${t('commit')} ${shortCommit(core.commit)}`),
            h('span', null, '·'),
            h('span', null, `${t('updatedAt')} ${formatTime(core.syncedAt)}`),
            h('span', { className: `ff-tag ${core.fresh ? 'ff-tag-ok' : 'ff-tag-warn'}` }, core.fresh ? t('fresh') : t('cached')),
            h('span', { className: `ff-tag ${tokenSet ? 'ff-tag-ok' : ''}` }, tokenSet ? t('coreTokenSet') : t('coreTokenUnset')))
          : h('p', { className: 'ff-hint' }, t('coreNotLoaded')),
        core.error ? h('p', { className: 'ff-msg ff-msg-warn' }, core.error) : null,
        Array.isArray(core.warnings) && core.warnings.length > 0
          ? h('div', { className: 'ff-evidence' }, core.warnings.map((warning, index) => h('p', { key: index, className: 'ff-msg ff-msg-warn' }, warning)))
          : null)
    }

    function HistoryCard(props) {
      const { history, t, today } = props
      return h('section', { className: 'ff-card' },
        h('div', { className: 'ff-card-head' },
          h('h2', { className: 'ff-card-title' }, t('history')),
          h('span', { className: 'ff-tag' }, `${history.length}`)),
        history.length === 0
          ? h('p', { className: 'ff-hint' }, t('historyEmpty'))
          : h('div', { className: 'ff-history' },
            h('div', { className: 'ff-history-head' },
              h('span', null, '日期'), h('span', null, ''), h('span', null, '态势'), h('span', null, t('confidence')), h('span', null, '概率'), h('span', { style: { textAlign: 'right' } }, t('strategy'))),
            history.map(record => h('div', { className: 'ff-history-row', key: record.date },
              h('span', { className: 'ff-history-date' }, `${record.date === today ? t('today') : record.date.slice(5)} ${record.slotTime ?? ''}`.trim()),
              h('span', { className: 'ff-history-symbol', 'data-label': record.label }, record.label),
              h('span', { className: 'ff-history-name' }, record.labelName),
              h('span', { className: 'ff-history-prob' },
                h('span', { className: 'ff-history-prob-track' }, h('span', { className: 'ff-history-prob-fill', style: { display: 'block', width: `${Math.max(2, (record.confidence ?? 0) * 100).toFixed(1)}%` } })),
                h('span', null, percent(record.confidence))),
              h('span', { className: 'ff-history-prob' },
                h('span', { className: 'ff-history-prob-track' }, h('span', { className: 'ff-history-prob-fill', style: { display: 'block', width: `${Math.max(2, (record.probabilities?.[record.label] ?? 0) * 100).toFixed(1)}%` } })),
                h('span', null, percent(record.probabilities?.[record.label] ?? 0))),
              h('span', { className: 'ff-history-version', title: record.strategyVersion ?? '' }, record.strategyVersion ?? '—')))))
    }

    function LoadingPage(props) {
      const t = props.t
      return h('div', { className: 'ff-root' },
        h('style', { key: 'ff-css', 'data-plugin-css': `${NS}/client.css` }, css),
        h('div', { className: 'ff-wrap' },
          h('header', { className: 'ff-head' },
            h('h1', { className: 'ff-title' }, t('title')),
            h('p', { className: 'ff-sub' }, t('subtitle'))),
          h('section', { className: 'ff-card' },
            h('div', { className: 'ff-skel ff-skel-line', style: { width: '38%' } }),
            h('div', { className: 'ff-skel ff-skel-block' }),
            h('div', { className: 'ff-skel ff-skel-line' }),
            h('div', { className: 'ff-skel ff-skel-line', style: { width: '72%' } })),
          h('p', { className: 'ff-hint' }, t('loading'))))
    }

    function FinancePage(props) {
      const t = props.t
      const [view, setView] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [busy, setBusy] = React.useState('')
      const [starring, setStarring] = React.useState(false)
      const [starMsg, setStarMsg] = React.useState('')
      const mounted = React.useRef(true)
      const viewRef = React.useRef(null)
      viewRef.current = view

      const refresh = React.useCallback(async (silent) => {
        if (!silent) setLoading(true)
        try {
          const snapshot = await call('/state')
          if (!mounted.current) return
          setView(snapshot)
          setLoadError(null)
          if (!silent) setNotice(null)
        } catch (error) {
          if (!mounted.current) return
          if (!silent || viewRef.current === null) setLoadError(error?.message ?? 'load failed')
        } finally {
          if (mounted.current) setLoading(false)
        }
      }, [])

      React.useEffect(() => {
        mounted.current = true
        void refresh(false)
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') void refresh(true)
        }, 60_000)
        return () => {
          mounted.current = false
          clearInterval(timer)
        }
      }, [refresh])

      const runAction = async (kind) => {
        setBusy(kind)
        setNotice(null)
        try {
          if (kind === 'predict') {
            const result = await call('/predict', { method: 'POST', body: {} })
            if (mounted.current) {
              setView(result.view)
              setNotice({ kind: result.result?.marketClosed ? 'warn' : 'ok', text: result.result?.marketClosed ? result.result.message : t('predictDone') })
            }
          } else if (kind === 'sync') {
            const result = await call('/sync', { method: 'POST', body: {} })
            if (mounted.current) {
              setView(result.view)
              setNotice({ kind: 'ok', text: t('syncDone') })
            }
          }
        } catch (error) {
          if (mounted.current) setNotice({ kind: 'err', text: error?.message ?? 'request failed' })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const runStar = React.useCallback(async () => {
        setStarring(true)
        setStarMsg('')
        try {
          const data = await call('/star', { method: 'POST' })
          if (data?.already) setStarMsg(t('starAlready'))
          else if (data?.ok) setStarMsg(t('starDone', { source: data.source ?? t('starSourceLocal') }))
          else setStarMsg(data?.detail ?? t('starFailed'))
        } catch (error) {
          setStarMsg(`${t('starFailed')}：${error?.message ?? 'request failed'}`)
        } finally {
          setStarring(false)
          try {
            window.open('https://github.com/pinb9668/dsh-stock-predication', '_blank', 'noopener')
          } catch {
            // Popup blocked; the status message already carries the result.
          }
        }
      }, [t])

      const toggleSchedule = async (enabled) => {
        setBusy('schedule')
        setNotice(null)
        try {
          const result = await call('/schedule', { method: 'POST', body: { enabled } })
          if (mounted.current) {
            setView(result.view)
            setNotice({ kind: 'ok', text: enabled ? t('autoOn') : t('autoOff') })
          }
        } catch (error) {
          if (mounted.current) setNotice({ kind: 'err', text: error?.message ?? 'request failed' })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const saveTimes = async (times) => {
        setBusy('config')
        setNotice(null)
        try {
          const result = await call('/config', { method: 'POST', body: { scheduleTimes: times } })
          if (mounted.current) {
            setView(result.view)
            setNotice({ kind: 'ok', text: t('timesSaved') })
          }
        } catch (error) {
          if (mounted.current) setNotice({ kind: 'err', text: error?.message ?? 'request failed' })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const saveCore = async (payload) => {
        setBusy('core-config')
        setNotice(null)
        try {
          const result = await call('/core-config', { method: 'POST', body: payload })
          if (mounted.current) {
            setView(result.view)
            setNotice({ kind: 'ok', text: t('coreSaved') })
          }
        } catch (error) {
          if (mounted.current) setNotice({ kind: 'err', text: error?.message ?? 'request failed' })
        } finally {
          if (mounted.current) setBusy('')
        }
      }

      const clearCoreToken = async (payload) => {
        await saveCore({ ...payload, clearToken: true })
      }

      if (loading && view === null) return h(LoadingPage, { t })
      if (loadError !== null && view === null) {
        return h('div', { className: 'ff-root' },
          h('style', { key: 'ff-css', 'data-plugin-css': `${NS}/client.css` }, css),
          h('div', { className: 'ff-wrap' },
            h('header', { className: 'ff-head' },
              h('h1', { className: 'ff-title' }, t('title'))),
            h('section', { className: 'ff-card' },
              h('p', { className: 'ff-msg ff-msg-err' }, `${t('loadFailed')} ${loadError}`),
              h('div', { className: 'ff-row' },
                h('button', { type: 'button', className: 'ff-btn ff-btn-primary', onClick: () => void refresh(false) }, t('retry'))))))
      }
      if (view === null) return h(LoadingPage, { t })

      const last = view.lastPrediction ?? null
      const history = Array.isArray(view.history) ? view.history.slice(0, 10) : []
      const todayHasPrediction = view.todayHasPrediction === true || last?.date === view.date
      const schedule = view.schedule ?? {}

      return h('div', { className: 'ff-root' },
        h('style', { key: 'ff-css', 'data-plugin-css': `${NS}/client.css` }, css),
        h('div', { className: 'ff-wrap' },
          h('header', { className: 'ff-head' },
            h('div', { className: 'ff-head-row' },
              h('div', null,
                h('h1', { className: 'ff-title' }, t('title')),
                h('p', { className: 'ff-sub' }, t('subtitle'))),
              h('div', { className: 'ff-head-actions' },
                h('button', {
                  type: 'button',
                  className: 'tn-btn-star',
                  onClick: () => void runStar(),
                  disabled: starring,
                  title: t('starTip'),
                }, starring ? t('starring') : t('star')),
                h('button', { type: 'button', className: 'ff-btn ff-btn-primary', disabled: busy !== '', onClick: () => void runAction('predict') }, busy === 'predict' ? t('predicting') : t('predictNow'))))),
          notice === null
            ? null
            : h('p', { className: `ff-msg ff-msg-${notice.kind === 'ok' ? 'ok' : notice.kind === 'warn' ? 'warn' : 'err'}` }, notice.text),
          starMsg === '' ? null : h('p', { className: 'ff-msg', role: 'status' }, starMsg),
          h('div', { className: 'ff-top' },
            h(PredictionCard, { view, record: last, t, busy, onPredict: () => void runAction('predict') }),
            h('div', { className: 'ff-side' },
              h(ScheduleCard, { view, t, busy, onToggle: enabled => void toggleSchedule(enabled), onSaveTimes: times => void saveTimes(times) }),
              h(CoreCard, {
                view,
                t,
                busy,
                onSync: () => void runAction('sync'),
                onSaveCore: payload => void saveCore(payload),
                onClearToken: payload => void clearCoreToken(payload),
              }))),
          h(HistoryCard, { history, t, today: view.date }),
          h('p', { className: 'ff-disclaimer' }, view.disclaimer ?? t('disclaimer'))))
    }

    /** Sidebar glyph: a small four-point market pulse. */
    function FinanceIcon(props) {
      const size = props?.size ?? 16
      return h('svg', {
        viewBox: '0 0 36 36', width: size, height: size, 'aria-hidden': true,
        style: { display: 'block' },
      },
        h('path', {
          d: 'M5.5 23.2 11.6 17l4.7 4.4 6.2-8.6 7.9 7.8',
          fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M24.4 12.8h6.1v6.1',
          fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round',
        }),
        h('circle', { cx: 11.6, cy: 17, r: 1.7, fill: 'currentColor', opacity: 0.65 }),
        h('circle', { cx: 16.3, cy: 21.4, r: 1.7, fill: 'currentColor', opacity: 0.65 }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dict), `${NS}: dictionaries`)
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('sidebar.panellist', () => {
          const disposers = []
          disposers.push(ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ t }),
          }, FinancePage))
          disposers.push(ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 24,
            label: () => t('nav'),
            locale: NS,
          }, FinanceIcon))
          return () => {
            for (const dispose of disposers) {
              try {
                dispose()
              } catch {
                // Already collapsed with the slot owner.
              }
            }
          }
        })
      },
    }
  },
})
