import { useEffect, useMemo, useRef, useState } from 'react'
import { WeightTrend } from '../components/WeightTrend'
import { analyticsEventCount, trackEvent } from '../lib/analytics'
import {
  buildAdaptivePlanSuggestion,
  buildWeeklyReview,
  recentHistory,
  recordingStreak,
} from '../lib/history'
import { checkRecognitionService } from '../lib/recognize'
import { loadRecognitionMetrics, recognitionSummary } from '../lib/recognitionMetrics'
import { todayKey, type AppSettings, type DailyReminder } from '../lib/types'
import { useApp } from '../state/useApp'

type MeSection = 'progress' | 'settings'

export function MeScreen() {
  const {
    profile,
    weights,
    addWeight,
    days,
    resetDemo,
    plan,
    settings,
    updateSettings,
    applyBudgetSuggestion,
    syncHealth,
    clearPhotoThumbnails,
    clearDiagnostics,
    exportBackup,
    importBackup,
    setRecordDate,
    setTab,
  } = useApp()
  const importInputRef = useRef<HTMLInputElement>(null)
  const [section, setSection] = useState<MeSection>('progress')
  const [kg, setKg] = useState(String(profile?.weightKg ?? ''))
  const [service, setService] = useState<'checking' | 'ready' | 'demo' | 'offline'>('checking')
  const [settingsDraft, setSettingsDraft] = useState<AppSettings>(settings)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [backupMessage, setBackupMessage] = useState('')
  const [privacyMessage, setPrivacyMessage] = useState('')
  const [healthMessage, setHealthMessage] = useState('')
  const [, setMetricsVersion] = useState(0)

  const metrics = recognitionSummary(loadRecognitionMetrics())
  const diagnosticCount = analyticsEventCount()
  const history30 = useMemo(() => recentHistory(days, 30), [days])
  const history7 = history30.slice(0, 7)
  const streak = useMemo(() => recordingStreak(days), [days])

  useEffect(() => {
    void checkRecognitionService()
      .then((health) => setService(health.ok && health.configured ? 'ready' : health.ok ? 'demo' : 'offline'))
      .catch(() => setService('offline'))
  }, [])

  useEffect(() => setSettingsDraft(settings), [settings])

  if (!profile || !plan) return null

  const weekly = buildWeeklyReview(days, weights, plan)
  const adaptive = buildAdaptivePlanSuggestion(days, weights, profile, plan)
  const latest = weights[0]
  const canApplySuggestion = adaptive.deltaKcal !== 0 && settings.budgetAdjustmentKcal === 0

  return (
    <div className="screen">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="brand-mark">我的</div>
          <p className="sub" style={{ marginTop: 6 }}>{profile.name} 的减脂日记 · 看趋势，不看单日</p>
        </div>
        <span className="chip">仅本机</span>
      </div>

      <div className="seg section-tabs" style={{ marginTop: 16 }} aria-label="我的页面分类">
        <button
          type="button"
          className={section === 'progress' ? 'active' : ''}
          onClick={() => setSection('progress')}
        >
          进展
        </button>
        <button
          type="button"
          className={section === 'settings' ? 'active' : ''}
          onClick={() => setSection('settings')}
        >
          设置与隐私
        </button>
      </div>

      {section === 'progress' ? (
        <>
          <div className="panel" style={{ marginTop: 14 }}>
            <div className="row">
              <div>
                <div className="eyebrow">当前体重</div>
                <div className="stat-num">{latest?.kg ?? profile.weightKg} kg</div>
              </div>
              <div className="hint">目标 {profile.targetWeightKg} kg</div>
            </div>
            <div style={{ marginTop: 14 }}><WeightTrend weights={weights} /></div>
            <div className="field" style={{ marginTop: 14 }}>
              <label htmlFor="today-weight">记录今日体重</label>
              <div className="inline-control">
                <input
                  id="today-weight"
                  type="number"
                  min="35"
                  max="250"
                  step="0.1"
                  value={kg}
                  onChange={(event) => setKg(event.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const value = Number(kg)
                    if (value < 35 || value > 250) return
                    addWeight(value)
                  }}
                >
                  保存
                </button>
              </div>
            </div>
          </div>

          <div className="panel" style={{ marginTop: 14 }}>
            <div className="row">
              <div>
                <div className="eyebrow">30 天记录</div>
                <strong>{streak ? `连续记录 ${streak} 天` : '从今天开始留下记录'}</strong>
              </div>
              <span className="chip">点格子回看</span>
            </div>
            <div className="month-grid" aria-label="最近 30 天记录情况">
              {[...history30].reverse().map((item) => (
                <button
                  type="button"
                  key={item.date}
                  className={`month-day ${item.recorded ? 'recorded' : ''} ${item.eaten > plan.calorieBudget + 150 ? 'over' : ''}`}
                  title={`${item.date}：${item.recorded ? `${item.eaten} kcal` : '无记录'}`}
                  aria-label={`查看 ${item.date}，${item.recorded ? `已记录 ${item.eaten} 千卡` : '无记录'}`}
                  onClick={() => {
                    trackEvent('history_opened', { surface: 'month_grid' })
                    setRecordDate(item.date)
                    setTab('food')
                  }}
                />
              ))}
            </div>
            <div className="month-legend hint">
              <span><i className="legend-dot recorded" />有记录</span>
              <span><i className="legend-dot over" />超预算较多</span>
            </div>
            <div className="history-list compact-history">
              {history7.map((item, index) => (
                <button
                  type="button"
                  className="history-day"
                  key={item.date}
                  onClick={() => {
                    trackEvent('history_opened', { surface: 'week_list' })
                    setRecordDate(item.date)
                    setTab('food')
                  }}
                >
                  <div className={`history-dot ${item.recorded ? 'recorded' : ''}`} aria-hidden="true" />
                  <div>
                    <strong>{index === 0 ? '今天' : formatHistoryDate(item.date)}</strong>
                    <div className="hint">{item.recorded ? `${item.eaten} kcal · 水 ${item.waterMl} ml` : '还没有记录'}</div>
                  </div>
                  <span className="history-arrow" aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          </div>

          <div className="panel review-card" style={{ marginTop: 14 }}>
            <div className="eyebrow">本周复盘</div>
            <h2>{weekly.headline}</h2>
            <p className="hint">{weekly.nextAction}</p>
            <div className="week-summary four-up">
              <div><span>饮食记录</span><strong>{weekly.foodDays}/7 天</strong></div>
              <div><span>预算内</span><strong>{weekly.withinBudgetDays} 天</strong></div>
              <div><span>饮水达标</span><strong>{weekly.waterGoalDays} 天</strong></div>
              <div><span>体重变化</span><strong>{formatWeightChange(weekly.weightChangeKg)}</strong></div>
            </div>
          </div>

          <div className="panel adaptive-card" style={{ marginTop: 14 }}>
            <div className="row">
              <div className="eyebrow">动态方案建议</div>
              <span className="chip">需确认</span>
            </div>
            <h2>{adaptive.title}</h2>
            <p className="hint">{adaptive.reason}</p>
            {settings.budgetAdjustmentKcal !== 0 && (
              <p className="save-confirmation">当前已应用 {formatSigned(settings.budgetAdjustmentKcal)} kcal 个性化调整。</p>
            )}
            {canApplySuggestion && (
              <button
                type="button"
                className="btn btn-primary btn-block"
                style={{ marginTop: 12 }}
                onClick={() => {
                  if (!confirm(`把每日预算调整 ${formatSigned(adaptive.deltaKcal)} kcal？之后仍可在方案页恢复。`)) return
                  applyBudgetSuggestion(adaptive.deltaKcal as -100 | 100)
                }}
              >
                采纳建议 · {formatSigned(adaptive.deltaKcal)} kcal
              </button>
            )}
            <p className="hint" style={{ marginTop: 10 }}>方案不会自动修改；体重趋势不足时不做热量调整。</p>
          </div>
        </>
      ) : (
        <>
          <div className="panel" style={{ marginTop: 14 }}>
            <div className="eyebrow">提醒与快捷记录</div>
            <div className="settings-stack">
              <div className="field">
                <label>快捷饮水量（ml）</label>
                <div className="water-setting-grid">
                  {settingsDraft.quickWaterMl.map((amount, index) => (
                    <input
                      key={index}
                      aria-label={`第 ${index + 1} 个快捷饮水量`}
                      type="number"
                      min="50"
                      max="2000"
                      step="50"
                      value={amount}
                      onChange={(event) => {
                        const next = [...settingsDraft.quickWaterMl]
                        next[index] = Math.min(2000, Math.max(50, Number(event.target.value) || 50))
                        setSettingsDraft({ ...settingsDraft, quickWaterMl: next })
                      }}
                    />
                  ))}
                </div>
              </div>
              <ReminderEditor
                id="water-reminder"
                label="饮水提醒"
                value={settingsDraft.waterReminder}
                onChange={(waterReminder) => setSettingsDraft({ ...settingsDraft, waterReminder })}
              />
              <ReminderEditor
                id="weight-reminder"
                label="体重提醒"
                value={settingsDraft.weightReminder}
                onChange={(weightReminder) => setSettingsDraft({ ...settingsDraft, weightReminder })}
              />
              <ReminderEditor
                id="coach-reminder"
                label="晚间复盘提醒"
                value={settingsDraft.coachReminder}
                onChange={(coachReminder) => setSettingsDraft({ ...settingsDraft, coachReminder })}
              />
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={async () => {
                  const result = await updateSettings(settingsDraft)
                  setSettingsMessage(
                    result === 'denied'
                      ? '通知权限未开启；设置已保存，可在系统设置中允许通知。'
                      : result === 'saved'
                        ? '设置已保存；安装到手机后会启用系统通知。'
                        : '设置已保存，手机提醒已更新。',
                  )
                }}
              >
                保存提醒设置
              </button>
              {settingsMessage && <p className="save-confirmation" role="status">{settingsMessage}</p>}
            </div>
          </div>

          <div className="panel" style={{ marginTop: 14 }}>
            <div className="row">
              <div>
                <div className="eyebrow">Apple 健康</div>
                <strong>步数、活动能量与训练时长</strong>
              </div>
              <span className="chip">只读</span>
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              仅在 iPhone 上由你授权后读取。导入的活动能量只展示，不增加饮食预算，避免重复计算。
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              style={{ marginTop: 12 }}
              onClick={async () => {
                setHealthMessage('正在请求授权并同步…')
                const result = await syncHealth()
                setHealthMessage({
                  synced: '今日健康数据已同步。',
                  unavailable: '当前环境不支持 HealthKit，请在 iPhone 安装版中使用。',
                  denied: '未获得读取授权；你可以稍后在“健康”App 中调整权限。',
                  failed: '同步失败，请稍后重试。',
                }[result])
              }}
            >
              授权并同步 Apple 健康
            </button>
            {healthMessage && <p className="save-confirmation" role="status">{healthMessage}</p>}
          </div>

          <div className="panel" style={{ marginTop: 14 }}>
            <div className="row">
              <div>
                <div className="eyebrow">数据备份</div>
                <strong>换手机前先导出</strong>
              </div>
              <span className="chip">JSON</span>
            </div>
            <p className="hint" style={{ marginTop: 8 }}>包含档案、记录、体重、常用餐与设置；不包含诊断事件。</p>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                try {
                  const raw = await file.text()
                  if (!confirm('恢复后会覆盖当前 LeanDay 本机数据，确定继续？')) return
                  await importBackup(raw)
                } catch (cause) {
                  setBackupMessage(cause instanceof Error ? cause.message : '恢复失败，请检查备份文件。')
                }
              }}
            />
            <div className="backup-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  try {
                    await shareBackup(exportBackup())
                    setBackupMessage('备份文件已生成。')
                  } catch {
                    setBackupMessage('未能导出备份，请重试。')
                  }
                }}
              >
                导出备份
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => importInputRef.current?.click()}>
                从文件恢复
              </button>
            </div>
            {backupMessage && <p className="save-confirmation" role="status">{backupMessage}</p>}
          </div>

          <div className="panel privacy-panel" style={{ marginTop: 14 }}>
            <div className="row">
              <div>
                <div className="eyebrow">隐私与数据</div>
                <strong>由你控制本机数据</strong>
              </div>
              <span className="chip">可删除</span>
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              档案与日记默认只存在本机。食物照片会发送到已配置的识别服务分析，服务端请求设为不存储；应用仅可能保留压缩缩略图。
            </p>
            <label className="toggle-label privacy-toggle" htmlFor="share-diagnostics">
              <input
                id="share-diagnostics"
                type="checkbox"
                checked={settingsDraft.shareDiagnostics}
                onChange={(event) => setSettingsDraft({ ...settingsDraft, shareDiagnostics: event.target.checked })}
              />
              <span>
                允许发送匿名诊断
                <small>仅功能名、状态和耗时，不含照片、菜名、体重或姓名</small>
              </span>
            </label>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              style={{ marginTop: 10 }}
              onClick={async () => {
                await updateSettings(settingsDraft)
                setPrivacyMessage('隐私偏好已保存在本机。')
              }}
            >
              保存隐私偏好
            </button>
            <div className="privacy-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (!confirm('删除本机保存的全部饮食缩略图？饮食记录会保留。')) return
                  const removed = clearPhotoThumbnails()
                  setPrivacyMessage(`已删除 ${removed} 张本机缩略图。`)
                }}
              >
                删除照片缩略图
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (!confirm('删除本机识别指标和匿名诊断事件？')) return
                  clearDiagnostics()
                  setMetricsVersion((value) => value + 1)
                  setPrivacyMessage('本机诊断数据已删除。')
                }}
              >
                删除诊断数据（{diagnosticCount + metrics.attempts}）
              </button>
            </div>
            {privacyMessage && <p className="save-confirmation" role="status">{privacyMessage}</p>}
          </div>

          <div className="panel" style={{ marginTop: 14 }}>
            <div className="row">
              <div>
                <div className="eyebrow">识别服务</div>
                <strong>{serviceLabel(service)}</strong>
              </div>
              <span className={`service-dot ${service}`} aria-hidden="true" />
            </div>
            {metrics.attempts > 0 && (
              <div className="metric-grid">
                <div><span>照片</span><strong>{metrics.attempts}</strong></div>
                <div><span>已确认</span><strong>{metrics.confirmed}</strong></div>
                <div><span>失败</span><strong>{metrics.failures}</strong></div>
                <div><span>纠正率</span><strong>{Math.round(metrics.correctionRate * 100)}%</strong></div>
                <div><span>中位耗时</span><strong>{(metrics.medianMs / 1000).toFixed(1)}s</strong></div>
              </div>
            )}
            <p className="hint" style={{ marginTop: 10 }}>本机指标不保存照片或菜名，可随时删除。</p>
          </div>

          <p className="hint" style={{ marginTop: 16 }}>
            日减提供生活方式估算，不构成医疗建议。特殊体质请咨询专业人士。
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-block danger-outline"
            style={{ marginTop: 12 }}
            onClick={() => {
              if (confirm('彻底清除本机档案、历史、设置和诊断数据并重新开始？此操作无法撤销。')) resetDemo()
            }}
          >
            删除全部本机数据
          </button>
        </>
      )}
    </div>
  )
}

function formatHistoryDate(dateKey: string): string {
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', weekday: 'short' })
    .format(new Date(`${dateKey}T12:00:00`))
}

function formatWeightChange(value: number | null): string {
  if (value == null) return '—'
  return `${value > 0 ? '+' : ''}${value} kg`
}

function formatSigned(value: number): string {
  return `${value > 0 ? '+' : ''}${value}`
}

function serviceLabel(service: 'checking' | 'ready' | 'demo' | 'offline'): string {
  return {
    checking: '检查中…',
    ready: '真实 AI 已连接',
    demo: '演示模式',
    offline: '暂时不可用',
  }[service]
}

function ReminderEditor({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: DailyReminder
  onChange: (value: DailyReminder) => void
}) {
  return (
    <div className="reminder-row">
      <label className="toggle-label" htmlFor={`${id}-enabled`}>
        <input
          id={`${id}-enabled`}
          type="checkbox"
          checked={value.enabled}
          onChange={(event) => onChange({ ...value, enabled: event.target.checked })}
        />
        <span>{label}</span>
      </label>
      <input
        aria-label={`${label}时间`}
        type="time"
        value={value.time}
        disabled={!value.enabled}
        onInput={(event) => onChange({ ...value, time: event.currentTarget.value || value.time })}
      />
    </div>
  )
}

async function shareBackup(raw: string) {
  const file = new File([raw], `leanday-backup-${todayKey()}.json`, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ title: 'LeanDay 数据备份', files: [file] })
    return
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
