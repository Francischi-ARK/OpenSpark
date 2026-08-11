import { AnimatePresence, motion } from 'framer-motion'
import { moodFromDay } from '../components/BuddyPuppy'
import { JourneyScene } from '../components/JourneyScene'
import { EXERCISE_CREDIT_RATIO } from '../lib/calories'
import { useApp } from '../state/AppState'

export function TodayScreen() {
  const {
    profile,
    plan,
    burned,
    exerciseCredit,
    waterMl,
    remaining,
    weekly,
    day,
    tonight,
    proteinEaten,
    settings,
    updateSettings,
    addWater,
    setTab,
    health,
    healthKitAvailable,
    syncWatch,
    journey,
    newlyUnlocked,
    dismissUnlocked,
  } = useApp()

  if (!profile || !plan || !weekly || !tonight) return null

  const waterPct = Math.min(100, Math.round((waterMl / plan.waterMl) * 100))
  const over = remaining < 0
  const proteinLeft = Math.max(0, plan.proteinG - proteinEaten)
  const buddyMood = moodFromDay({
    remaining,
    burned,
    foodCount: day.foods.length,
    waterMl,
    waterGoal: plan.waterMl,
  })

  return (
    <div className="screen today-journey">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="brand-mark">日减</div>
          <p className="sub" style={{ marginTop: 4 }}>
            {profile.name} 和旅伴 · 海岸线 第一季
          </p>
        </div>
        <span className="chip">估算</span>
      </div>

      <JourneyScene view={journey} mood={buddyMood} buddyName={`${profile.name}的旅伴`} />

      <AnimatePresence>
        {newlyUnlocked.length > 0 && (
          <motion.div
            className="unlock-card"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div className="eyebrow" style={{ color: 'rgba(255,247,236,0.8)' }}>
              新站点解锁
            </div>
            {newlyUnlocked.map((st) => (
              <div key={st.id} style={{ marginTop: 8 }}>
                <strong>{st.name}</strong>
                <p style={{ marginTop: 4, opacity: 0.9 }}>「{st.narration}」</p>
                {st.mealHint && <p className="hint" style={{ color: 'rgba(255,247,236,0.75)', marginTop: 4 }}>{st.mealHint}</p>}
              </div>
            ))}
            <button type="button" className="btn btn-ghost" style={{ marginTop: 12, color: '#fff7ec', borderColor: 'rgba(255,247,236,0.4)' }} onClick={dismissUnlocked}>
              继续赶路
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* status pills */}
      <div className="pill-row">
        <div className={`stat-pill ${over ? 'warn' : ''}`}>
          <span className="stat-pill-num">{over ? `超 ${Math.abs(remaining)}` : remaining}</span>
          <span className="stat-pill-label">{over ? 'kcal 已超' : 'kcal 可吃'}</span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill-num">{waterPct}%</span>
          <span className="stat-pill-label">饮水</span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill-num">{Math.round(proteinLeft)}g</span>
          <span className="stat-pill-label">蛋白缺口</span>
        </div>
      </div>

      {/* Apple Watch / Health data */}
      <div className="panel watch-panel">
        <div className="row">
          <div>
            <div className="eyebrow">运动 · 来自 Apple 健康 / Watch</div>
            <p className="hint" style={{ marginTop: 4 }}>
              {healthKitAvailable
                ? 'HealthKit 已连接'
                : health.syncedAt
                  ? `上次同步 ${new Date(health.syncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · Web 预览为模拟数据`
                  : 'Web 版无法直接读取；iOS 版将自动同步。先用模拟数据预览'}
            </p>
          </div>
        </div>
        <div className="watch-grid">
          <div>
            <div className="stat-pill-num">{health.steps.toLocaleString()}</div>
            <div className="stat-pill-label">步数</div>
          </div>
          <div>
            <div className="stat-pill-num">{health.activeKcal}</div>
            <div className="stat-pill-label">活动 kcal</div>
          </div>
          <div>
            <div className="stat-pill-num">{health.workoutMinutes}</div>
            <div className="stat-pill-label">锻炼分钟</div>
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={syncWatch}>
          {health.syncedAt ? '再次同步 Watch 数据' : '同步 Watch 数据（预览）'}
        </button>
        <p className="hint" style={{ marginTop: 8 }}>
          活动消耗 {burned} kcal，按 {Math.round(EXERCISE_CREDIT_RATIO * 100)}% 折算 +{exerciseCredit} kcal 进「可吃」；步数推进旅途。
        </p>
      </div>

      {/* next meal */}
      <div className="panel">
        <div className="eyebrow">下一顿怎么吃</div>
        <h2 style={{ marginTop: 8, fontSize: '1.15rem' }}>{tonight.title}</h2>
        <ul style={{ margin: '10px 0 0', paddingLeft: 18, color: 'var(--ink-soft)' }}>
          {tonight.dinnerIdeas.slice(0, 3).map((t) => (
            <li key={t} style={{ marginBottom: 6 }}>
              {t}
            </li>
          ))}
        </ul>
        <div className="hint" style={{ marginTop: 8 }}>
          外卖参考：{tonight.takeoutIdeas.join('；')}
        </div>
        {weekly.todayDelta > 0 && (
          <p className="hint" style={{ marginTop: 8 }}>
            今天多吃约 {Math.round(weekly.todayDelta)} kcal，本周还剩 {Math.max(0, Math.round(weekly.remaining))} kcal——不算失败，也别明天大砍。
          </p>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setTab('food')}>
            拍这一顿 / 条码
          </button>
          {weekly.todayDelta > 0 && (
            <button
              type="button"
              className={`btn btn-ghost`}
              onClick={() => updateSettings({ steadyWeek: !settings.steadyWeek })}
            >
              {settings.steadyWeek ? '走稳中' : '把这周走稳'}
            </button>
          )}
        </div>
      </div>

      {/* water */}
      <div className="panel">
        <div className="row">
          <div className="eyebrow">饮水</div>
          <div className="hint">
            {waterMl} / {plan.waterMl} ml
          </div>
        </div>
        <div className="progress-track" style={{ marginTop: 10 }}>
          <motion.div
            className="progress-fill"
            initial={{ width: 0 }}
            animate={{ width: `${waterPct}%` }}
            transition={{ duration: 0.6 }}
          />
        </div>
        <div className="quick-grid" style={{ marginTop: 12 }}>
          {[200, 300, 500].map((ml) => (
            <button key={ml} type="button" className="quick-btn" onClick={() => addWater(ml)}>
              +{ml}ml
            </button>
          ))}
        </div>
      </div>

      {day.foods.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div className="eyebrow">今日已记</div>
          <div className="list" style={{ marginTop: 10 }}>
            {day.foods.slice(-3).map((f) => (
              <div key={f.id} className="food-row">
                {f.imageDataUrl ? (
                  <img className="food-thumb" src={f.imageDataUrl} alt="" />
                ) : (
                  <div className="food-thumb" />
                )}
                <div>
                  <div style={{ fontWeight: 700 }}>{f.name}</div>
                  <div className="hint">{f.portion}</div>
                </div>
                <div style={{ fontWeight: 800 }}>{f.kcal}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
