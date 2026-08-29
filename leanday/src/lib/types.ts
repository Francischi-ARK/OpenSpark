export interface FoodItem {
  id: string
  name: string
  /** Accounting value (usually range midpoint). */
  kcal: number
  kcalMin?: number
  kcalMax?: number
  proteinG: number
  carbsG: number
  fatG: number
  portion: string
  confidence: number
  imageDataUrl?: string
  loggedAt: string
  isEstimate?: boolean
  recognitionSource?: 'openai' | 'demo' | 'manual'
  recognitionModel?: string
  wasCorrected?: boolean
  recognitionMs?: number
  meal?: MealType
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
}

export interface MealPreset {
  id: string
  name: string
  kcal: number
  meal: MealType
}

export interface DailyReminder {
  enabled: boolean
  time: string
}

export interface AppSettings {
  quickWaterMl: number[]
  waterReminder: DailyReminder
  weightReminder: DailyReminder
  coachReminder: DailyReminder
  savedMeals: MealPreset[]
  /** User-confirmed adjustment layered on top of the calculated budget. */
  budgetAdjustmentKcal: number
  /** Optional, anonymous diagnostic delivery. Local metrics are always user-deletable. */
  shareDiagnostics: boolean
}

export interface WaterLog {
  id: string
  ml: number
  loggedAt: string
}

export interface WeightLog {
  id: string
  kg: number
  loggedAt: string
}

export interface ExerciseLog {
  id: string
  name: string
  kcal: number
  minutes: number
  source: 'manual' | 'healthkit'
  loggedAt: string
}

export interface HealthSnapshot {
  steps: number
  activeEnergyKcal: number
  workoutMinutes: number
  syncedAt: string
}

export interface DayLog {
  date: string // YYYY-MM-DD
  foods: FoodItem[]
  water: WaterLog[]
  exercises: ExerciseLog[]
  /** Read-only Apple Health snapshot. It never increases the food budget. */
  health?: HealthSnapshot
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function emptyDay(date = todayKey()): DayLog {
  return { date, foods: [], water: [], exercises: [] }
}

export function sumFoodKcal(foods: FoodItem[]): number {
  return foods.reduce((s, f) => s + f.kcal, 0)
}

export function sumWater(water: WaterLog[]): number {
  return water.reduce((s, w) => s + w.ml, 0)
}

export function sumExerciseKcal(exercises: ExerciseLog[]): number {
  return exercises.reduce((s, e) => s + e.kcal, 0)
}

/** Only manual exercise is partially credited; imported HealthKit energy is display-only. */
export function sumCreditableExerciseKcal(exercises: ExerciseLog[]): number {
  return exercises
    .filter((exercise) => exercise.source === 'manual')
    .reduce((sum, exercise) => sum + exercise.kcal, 0)
}

/** Start of week Monday local. */
export function startOfWeek(d = new Date()): Date {
  const x = new Date(d)
  const day = (x.getDay() + 6) % 7
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - day)
  return x
}

export function dateKeysForWeek(d = new Date()): string[] {
  const start = startOfWeek(d)
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    return todayKey(x)
  })
}
