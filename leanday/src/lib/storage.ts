import type { UserProfile } from './calories.ts'
import type { AppSettings, DayLog, MealPreset, MealType, WeightLog } from './types.ts'
import { emptyDay, todayKey } from './types.ts'

const KEYS = {
  profile: 'leanday.profile',
  days: 'leanday.days',
  weights: 'leanday.weights',
  onboarded: 'leanday.onboarded',
  settings: 'leanday.settings',
} as const

export const DEFAULT_SETTINGS: AppSettings = {
  quickWaterMl: [200, 300, 500],
  waterReminder: { enabled: false, time: '15:00' },
  weightReminder: { enabled: false, time: '08:00' },
  coachReminder: { enabled: false, time: '20:30' },
  savedMeals: [],
  budgetAdjustmentKcal: 0,
  shareDiagnostics: false,
}

export interface LeanDayBackup {
  app: 'LeanDay'
  version: 2
  exportedAt: string
  data: {
    onboarded: boolean
    profile: UserProfile | null
    days: Record<string, DayLog>
    weights: WeightLog[]
    settings: AppSettings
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

export function loadSettings(): AppSettings {
  const stored = read<Partial<AppSettings>>(KEYS.settings, {})
  return {
    quickWaterMl: normalizeWaterAmounts(stored.quickWaterMl),
    waterReminder: normalizeReminder(stored.waterReminder, DEFAULT_SETTINGS.waterReminder),
    weightReminder: normalizeReminder(stored.weightReminder, DEFAULT_SETTINGS.weightReminder),
    coachReminder: normalizeReminder(stored.coachReminder, DEFAULT_SETTINGS.coachReminder),
    savedMeals: normalizeSavedMeals(stored.savedMeals),
    budgetAdjustmentKcal: normalizeBudgetAdjustment(stored.budgetAdjustmentKcal),
    shareDiagnostics: stored.shareDiagnostics === true,
  }
}

export function saveSettings(settings: AppSettings) {
  write(KEYS.settings, settings)
}

export function createBackup(): LeanDayBackup {
  return {
    app: 'LeanDay',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      onboarded: loadOnboarded(),
      profile: loadProfile(),
      days: loadDays(),
      weights: loadWeights(),
      settings: loadSettings(),
    },
  }
}

export function parseBackup(raw: string): LeanDayBackup {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error('文件不是有效的 JSON 备份。')
  }
  if (
    !isRecord(value)
    || value.app !== 'LeanDay'
    || (value.version !== 1 && value.version !== 2)
    || !isRecord(value.data)
  ) {
    throw new Error('这不是受支持的 LeanDay 备份文件。')
  }
  const data = value.data
  if (
    typeof data.onboarded !== 'boolean'
    || (data.profile !== null && !isProfile(data.profile))
    || !isRecord(data.days)
    || !Object.values(data.days).every(isDayLog)
    || !Array.isArray(data.weights)
    || !data.weights.every(isWeightLog)
    || !isRecord(data.settings)
  ) {
    throw new Error('备份内容不完整或已损坏。')
  }
  const backup = value as unknown as LeanDayBackup
  return {
    ...backup,
    version: 2,
    data: {
      ...backup.data,
      settings: normalizeSettingsRecord(backup.data.settings),
    },
  }
}

export function restoreBackup(backup: LeanDayBackup) {
  saveOnboarded(backup.data.onboarded)
  if (backup.data.profile) saveProfile(backup.data.profile)
  else localStorage.removeItem(KEYS.profile)
  saveDays(backup.data.days)
  saveWeights(backup.data.weights)
  saveSettings(backup.data.settings)
}

export function resetAll() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k))
  localStorage.removeItem('leanday.analytics')
  localStorage.removeItem('leanday.recognitionMetrics')
}

export function clearStoredPhotoThumbnails(): number {
  const days = loadDays()
  let removed = 0
  const next = Object.fromEntries(Object.entries(days).map(([date, day]) => [
    date,
    {
      ...day,
      foods: day.foods.map((food) => {
        if (!food.imageDataUrl) return food
        removed += 1
        const { imageDataUrl: _imageDataUrl, ...withoutImage } = food
        return withoutImage
      }),
    },
  ]))
  saveDays(next)
  return removed
}

function normalizeWaterAmounts(value: unknown): number[] {
  if (!Array.isArray(value)) return DEFAULT_SETTINGS.quickWaterMl
  const amounts = value
    .map(Number)
    .filter((amount) => Number.isFinite(amount) && amount >= 50 && amount <= 2000)
    .slice(0, 3)
  return amounts.length ? amounts : DEFAULT_SETTINGS.quickWaterMl
}

function normalizeReminder(value: unknown, fallback: AppSettings['waterReminder']) {
  if (!isRecord(value)) return fallback
  return {
    enabled: value.enabled === true,
    time: typeof value.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.time)
      ? value.time
      : fallback.time,
  }
}

function normalizeSavedMeals(value: unknown): MealPreset[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is MealPreset => (
    isRecord(item)
    && typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.kcal === 'number'
    && isMeal(item.meal)
  )).slice(0, 30)
}

function normalizeBudgetAdjustment(value: unknown): number {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return 0
  return Math.min(300, Math.max(-300, Math.round(amount / 50) * 50))
}

function normalizeSettingsRecord(value: unknown): AppSettings {
  const stored = isRecord(value) ? value : {}
  return {
    quickWaterMl: normalizeWaterAmounts(stored.quickWaterMl),
    waterReminder: normalizeReminder(stored.waterReminder, DEFAULT_SETTINGS.waterReminder),
    weightReminder: normalizeReminder(stored.weightReminder, DEFAULT_SETTINGS.weightReminder),
    coachReminder: normalizeReminder(stored.coachReminder, DEFAULT_SETTINGS.coachReminder),
    savedMeals: normalizeSavedMeals(stored.savedMeals),
    budgetAdjustmentKcal: normalizeBudgetAdjustment(stored.budgetAdjustmentKcal),
    shareDiagnostics: stored.shareDiagnostics === true,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDayLog(value: unknown): boolean {
  return isRecord(value)
    && typeof value.date === 'string'
    && Array.isArray(value.foods)
    && value.foods.every(isFoodItem)
    && Array.isArray(value.water)
    && value.water.every(isWaterLog)
    && Array.isArray(value.exercises)
    && value.exercises.every(isExerciseLog)
    && (value.health === undefined || isHealthSnapshot(value.health))
}

function isHealthSnapshot(value: unknown): boolean {
  return isRecord(value)
    && typeof value.steps === 'number'
    && typeof value.activeEnergyKcal === 'number'
    && typeof value.workoutMinutes === 'number'
    && typeof value.syncedAt === 'string'
}

function isWeightLog(value: unknown): boolean {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.kg === 'number'
    && typeof value.loggedAt === 'string'
}

function isProfile(value: unknown): boolean {
  if (!isRecord(value)) return false
  return typeof value.name === 'string'
    && (value.sex === 'male' || value.sex === 'female')
    && ['age', 'heightCm', 'weightKg', 'targetWeightKg', 'weeklyLossKg']
      .every((key) => typeof value[key] === 'number')
    && ['sedentary', 'light', 'moderate', 'active', 'very_active'].includes(String(value.activity))
}

function isFoodItem(value: unknown): boolean {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.kcal === 'number'
    && typeof value.portion === 'string'
    && typeof value.loggedAt === 'string'
}

function isWaterLog(value: unknown): boolean {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.ml === 'number'
    && typeof value.loggedAt === 'string'
}

function isExerciseLog(value: unknown): boolean {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.kcal === 'number'
    && typeof value.minutes === 'number'
    && typeof value.loggedAt === 'string'
}

function isMeal(value: unknown): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack'
}
