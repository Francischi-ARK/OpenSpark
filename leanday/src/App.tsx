import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { BottomNav } from './components/BottomNav'
import { FoodScreen } from './screens/Food'
import { trackEvent } from './lib/analytics'
import { todayKey } from './lib/types'
import { MeScreen } from './screens/Me'
import { Onboarding } from './screens/Onboarding'
import { PlanScreen } from './screens/Plan'
import { TodayScreen } from './screens/Today'
import { AppProvider } from './state/AppState'
import { useApp } from './state/useApp'
import './index.css'

function Shell() {
  const { onboarded, completeOnboarding, tab, setTab, setRecordDate } = useApp()
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])

  useEffect(() => {
    trackEvent('app_opened', { native: window.location.protocol === 'capacitor:' })
    const onError = () => trackEvent('app_error', { surface: 'window_error' })
    const onUnhandled = () => trackEvent('app_error', { surface: 'unhandled_rejection' })
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onUnhandled)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onUnhandled)
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  if (!onboarded) {
    return (
      <div className="app-shell">
        <Onboarding onDone={completeOnboarding} />
      </div>
    )
  }

  return (
    <div className="app-shell">
      {!online && (
        <div className="offline-banner" role="status">
          当前离线 · 饮水、体重和手动记录仍会保存在本机
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
        >
          {tab === 'today' && <TodayScreen />}
          {tab === 'food' && <FoodScreen />}
          {tab === 'plan' && <PlanScreen />}
          {tab === 'me' && <MeScreen />}
        </motion.div>
      </AnimatePresence>
      <BottomNav
        tab={tab}
        onChange={(next) => {
          if (next === 'food') setRecordDate(todayKey())
          setTab(next)
        }}
      />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
