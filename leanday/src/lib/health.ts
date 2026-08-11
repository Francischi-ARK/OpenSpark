/**
 * Health data source abstraction.
 * Web MVP: Apple Health / Watch data cannot be read from a browser —
 * real integration lands with the Capacitor/iOS build (HealthKit).
 * The shape below is exactly what the native bridge will fill in.
 */

export type HealthSourceKind = 'healthkit' | 'simulated' | 'none'

export interface TodayHealth {
  steps: number
  activeKcal: number
  workoutMinutes: number
  standHours: number
  syncedAt: string | null
  source: HealthSourceKind
}

export function emptyHealth(): TodayHealth {
  return { steps: 0, activeKcal: 0, workoutMinutes: 0, standHours: 0, syncedAt: null, source: 'none' }
}

const KEY = 'leanday.health'

export function loadHealth(dateKey: string): TodayHealth {
  try {
    const raw = localStorage.getItem(`${KEY}.${dateKey}`)
    if (!raw) return emptyHealth()
    return { ...emptyHealth(), ...(JSON.parse(raw) as Partial<TodayHealth>) }
  } catch {
    return emptyHealth()
  }
}

export function saveHealth(dateKey: string, health: TodayHealth) {
  localStorage.setItem(`${KEY}.${dateKey}`, JSON.stringify(health))
}

export function isHealthKitAvailable(): boolean {
  // Will be true inside the Capacitor iOS shell with the HealthKit plugin.
  return typeof (window as { LeanDayHealthKit?: unknown }).LeanDayHealthKit !== 'undefined'
}

/**
 * Web preview only: generate a plausible Watch day so the journey UI
 * can be experienced before the iOS build.
 */
export function simulateWatchDay(prev: TodayHealth): TodayHealth {
  const hour = new Date().getHours()
  const dayRatio = Math.min(1, Math.max(0.15, hour / 22))
  const baseSteps = 5200 + Math.floor(Math.random() * 5200)
  const steps = Math.max(prev.steps, Math.floor(baseSteps * dayRatio))
  const workoutMinutes = Math.max(prev.workoutMinutes, Math.random() > 0.45 ? 18 + Math.floor(Math.random() * 30) : 0)
  const activeKcal = Math.max(prev.activeKcal, Math.round(steps * 0.04 + workoutMinutes * 6.5))
  return {
    steps,
    activeKcal,
    workoutMinutes,
    standHours: Math.min(12, Math.max(prev.standHours, Math.floor(hour * 0.6))),
    syncedAt: new Date().toISOString(),
    source: 'simulated',
  }
}
