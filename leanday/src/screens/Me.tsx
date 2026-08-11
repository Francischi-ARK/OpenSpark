import { useState } from 'react'
import { WeightTrend } from '../components/WeightTrend'
import { CHINESE_FOOD_DB } from '../lib/foodDb'
import { hasRecognizer } from '../lib/settings'
import { useApp } from '../state/AppState'

export function MeScreen() {
  const {
    profile,
    weights,
    addWeight,
    day,
    resetDemo,
    plan,
    burned,
    exerciseCredit,
    settings,
    updateSettings,
  } = useApp()
  const [kg, setKg] = useState(String(profile?.weightKg ?? ''))
  const [recognizerUrl, setRecognizerUrl] = useState(settings.recognizerUrl)
  const [apiKey, setApiKey] = useState(settings.visionApiKey)
  const [baseUrl, setBaseUrl] = useState(settings.visionBaseUrl)
  const [model, setModel] = useState(settings.visionModel)

  if (!profile || !plan) return null

  const latest = weights[0]

  return (
    <div className="screen">
      <div className="brand-mark">我的</div>
      <p className="sub">{profile.name} 的减脂日记 · M1：识图 / 条码 / 周均衡</p>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="row">
          <div>
            <div className="eyebrow">当前体重</div>
            <div className="stat-num">{latest?.kg ?? profile.weightKg} kg</div>
          </div>
          <div className="hint">目标 {profile.targetWeightKg} kg</div>
        </div>
        <div style={{ marginTop: 14 }}>
          <WeightTrend weights={weights} />
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label>记录今日体重</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="number"
              step="0.1"
              value={kg}
              onChange={(e) => setKg(e.target.value)}
              style={{ flex: 1 }}
            />
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '12px 16px' }}
              onClick={() => {
                const n = Number(kg)
                if (!n) return
                addWeight(n)
              }}
            >
              保存
            </button>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="eyebrow">识图 API</div>
        <p className="hint" style={{ marginTop: 8 }}>
          推荐填「服务端地址」（部署 `leanday/worker`，Key 留在服务器）。两者都不填则用演示识别（仍走确认流 +{' '}
          {CHINESE_FOOD_DB.length} 道中餐库）。
        </p>
        <div className="field" style={{ marginTop: 10 }}>
          <label>服务端地址（推荐）</label>
          <input
            value={recognizerUrl}
            placeholder="https://leanday-recognize.xxx.workers.dev"
            onChange={(e) => setRecognizerUrl(e.target.value)}
            autoComplete="off"
          />
        </div>
        <details style={{ marginTop: 10 }}>
          <summary className="hint" style={{ cursor: 'pointer' }}>
            或：本机直连 Key（仅个人使用）
          </summary>
          <div className="field" style={{ marginTop: 10 }}>
            <label>API Key</label>
            <input
              type="password"
              value={apiKey}
              placeholder="sk-..."
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label>Base URL</label>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label>Model</label>
            <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o-mini" />
          </div>
        </details>
        <button
          type="button"
          className="btn btn-primary btn-block"
          style={{ marginTop: 12 }}
          onClick={() =>
            updateSettings({
              recognizerUrl: recognizerUrl.trim(),
              visionApiKey: apiKey.trim(),
              visionBaseUrl: baseUrl.trim() || 'https://api.openai.com/v1',
              visionModel: model.trim() || 'gpt-4o-mini',
            })
          }
        >
          保存识图设置
        </button>
        <p className="hint" style={{ marginTop: 8 }}>
          当前：
          {hasRecognizer({ ...settings, recognizerUrl, visionApiKey: apiKey })
            ? recognizerUrl.trim()
              ? '已配置（服务端）'
              : '已配置（本机 Key）'
            : '未配置（演示识别）'}
        </p>
      </div>

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="eyebrow">周均衡</div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 10, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={settings.steadyWeek}
            onChange={(e) => updateSettings({ steadyWeek: e.target.checked })}
            style={{ marginTop: 3 }}
          />
          <span>
            自愿开启「把这周走稳」：超吃后只做温和建议，<strong>绝不自动要求明天减半</strong>。
          </span>
        </label>
      </div>

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="eyebrow">今日运动</div>
        <div className="list" style={{ marginTop: 10 }}>
          {day.exercises.length === 0 && <p className="hint">还没有运动记录</p>}
          {day.exercises.map((e) => (
            <div key={e.id} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <div>
                <strong>{e.name}</strong>
                <div className="hint">{e.minutes} 分钟 · 展示 {e.kcal} kcal</div>
              </div>
              <strong>{e.kcal}</strong>
            </div>
          ))}
        </div>
        {burned > 0 && (
          <p className="hint" style={{ marginTop: 8 }}>
            合计 {burned} kcal，饮食预算仅折算 +{exerciseCredit} kcal。
          </p>
        )}
      </div>

      <div className="healthkit-banner" style={{ marginTop: 14 }}>
        <div>
          <strong>M1 已完成主线 · M2 将接行程 / HealthKit / Buddy</strong>
          <p className="hint" style={{ marginTop: 6 }}>
            手机浏览器可「添加到主屏幕」当作 App 使用。条码数据来自 Open Food Facts。
          </p>
        </div>
      </div>

      <p className="hint" style={{ marginTop: 16 }}>
        日减提供生活方式估算，不构成医疗建议。特殊体质请咨询专业人士。
      </p>

      <button
        type="button"
        className="btn btn-ghost btn-block"
        style={{ marginTop: 12 }}
        onClick={() => {
          if (confirm('清除本地演示数据并重新开始？')) resetDemo()
        }}
      >
        重置演示数据
      </button>
    </div>
  )
}
