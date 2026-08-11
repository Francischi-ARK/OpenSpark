import type { UserProfile } from './calories'
import type { DayLog, WeightLog } from './types'
import { emptyDay, todayKey } from './types'

const KEYS = {
  profile: 'leanday.profile',
  days: 'leanday.days',
  weights: 'leanday.weights',
  onboarded: 'leanday.onboarded',
} as const

/**
 * Storage schema versioning: bump SCHEMA_VERSION and add a migration
 * whenever a persisted shape changes, so older local data never breaks
 * silently after an update.
 */
export const SCHEMA_VERSION = 2
const VERSION_KEY = 'leanday.schemaVersion'

// version N entry migrates data from N-1 to N
const MIGRATIONS: Record<number, () => void> = {
  // v2: versioning introduced (v1 = all pre-versioning data). FoodItem gained
  // optional kcalMin/kcalMax/isEstimate — optional fields, no rewrite needed.
  2: () => {},
}

export function migrateStorage() {
  try {
    const hasAnyData = Object.values(KEYS).some((k) => localStorage.getItem(k) != null)
    const stored = Number(localStorage.getItem(VERSION_KEY))
    let version = Number.isFinite(stored) && stored > 0 ? stored : hasAnyData ? 1 : SCHEMA_VERSION
    while (version < SCHEMA_VERSION) {
      version += 1
      MIGRATIONS[version]?.()
    }
    localStorage.setItem(VERSION_KEY, String(SCHEMA_VERSION))
  } catch {
    // storage unavailable (private mode); app still works in-memory
  }
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadProfile(): UserProfile | null {
  return read<UserProfile | null>(KEYS.profile, null)
}

export function saveProfile(profile: UserProfile) {
  write(KEYS.profile, profile)
}

export function loadOnboarded(): boolean {
  return read(KEYS.onboarded, false)
}

export function saveOnboarded(v: boolean) {
  write(KEYS.onboarded, v)
}

export function loadDays(): Record<string, DayLog> {
  return read(KEYS.days, {})
}

export function saveDays(days: Record<string, DayLog>) {
  write(KEYS.days, days)
}

export function getOrCreateToday(days: Record<string, DayLog>): DayLog {
  const key = todayKey()
  return days[key] ?? emptyDay(key)
}

export function loadWeights(): WeightLog[] {
  return read(KEYS.weights, [])
}

export function saveWeights(weights: WeightLog[]) {
  write(KEYS.weights, weights)
}

export function resetAll() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k))
}
