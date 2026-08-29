import type { DayPlan, UserProfile } from './calories.ts'
import type { DayLog, WeightLog } from './types.ts'
import { sumExerciseKcal, sumFoodKcal, sumWater, todayKey } from './types.ts'

const DAY_MS = 86_400_000

export interface HistoryDay {
  date: string
  eaten: number
  waterMl: number
  exerciseKcal: number
  recorded: boolean
}

export interface WeeklyReview {
  recordedDays: number
  foodDays: number
  averageEaten: number
  withinBudgetDays: number
  waterGoalDays: number
  exerciseDays: number
  weightChangeKg: number | null
  headline: string
  nextAction: string
}

export interface AdaptivePlanSuggestion {
  status: 'insufficient' | 'maintain' | 'increase' | 'decrease'
  deltaKcal: -100 | 0 | 100
  actualWeeklyLossKg: number | null
  weightSamples: number
  foodDays: number
  title: string
  reason: string
}

function moveDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

function hasRecord(day?: DayLog): boolean {
  return Boolean(day && (day.foods.length || day.water.length || day.exercises.length || day.health))
}

export function recentHistory(
  days: Record<string, DayLog>,
  count = 7,
  now = new Date(),
): HistoryDay[] {
  return Array.from({ length: count }, (_, index) => {
    const date = todayKey(moveDays(now, -index))
    const day = days[date]
    return {
      date,
      eaten: sumFoodKcal(day?.foods ?? []),
      waterMl: sumWater(day?.water ?? []),
      exerciseKcal: sumExerciseKcal(day?.exercises ?? []),
      recorded: hasRecord(day),
    }
  })
}

export function recordingStreak(days: Record<string, DayLog>, now = new Date()): number {
  let cursor = new Date(now)
  if (!hasRecord(days[todayKey(cursor)])) cursor = moveDays(cursor, -1)

  let streak = 0
  while (streak < 365 && hasRecord(days[todayKey(cursor)])) {
    streak += 1
    cursor = moveDays(cursor, -1)
  }
  return streak
}

export function buildWeeklyReview(
  days: Record<string, DayLog>,
  weights: WeightLog[],
  plan: DayPlan,
  now = new Date(),
): WeeklyReview {
  const history = recentHistory(days, 7, now)
  const recorded = history.filter((item) => item.recorded)
  const foodDays = history.filter((item) => item.eaten > 0)
  const recentWeights = weightsInWindow(weights, now, 8)
  const weightChangeKg = recentWeights.length >= 2
    ? round1(recentWeights.at(-1)!.kg - recentWeights[0].kg)
    : null
  const withinBudgetDays = foodDays.filter((item) => item.eaten <= plan.calorieBudget + 150).length
  const waterGoalDays = history.filter((item) => item.waterMl >= plan.waterMl).length
  const exerciseDays = history.filter((item) => item.exerciseKcal > 0).length
  const averageEaten = foodDays.length
    ? Math.round(foodDays.reduce((sum, item) => sum + item.eaten, 0) / foodDays.length)
    : 0

  let headline = '先把记录做完整'
  let nextAction = '本周先争取完成 4 天饮食记录，再判断方案是否合适。'
  if (foodDays.length >= 4) {
    headline = withinBudgetDays >= Math.ceil(foodDays.length * 0.7) ? '节奏基本稳定' : '预算执行有波动'
    nextAction = withinBudgetDays >= Math.ceil(foodDays.length * 0.7)
      ? '保持当前节奏，继续观察体重的周趋势。'
      : '先找出最容易超出的那一餐，不需要用第二天极端少吃补偿。'
  }

  return {
    recordedDays: recorded.length,
    foodDays: foodDays.length,
    averageEaten,
    withinBudgetDays,
    waterGoalDays,
    exerciseDays,
    weightChangeKg,
    headline,
    nextAction,
  }
}

export function buildAdaptivePlanSuggestion(
  days: Record<string, DayLog>,
  weights: WeightLog[],
  profile: UserProfile,
  plan: DayPlan,
  now = new Date(),
): AdaptivePlanSuggestion {
  const windowDays = recentHistory(days, 21, now)
  const foodDays = windowDays.filter((item) => item.eaten > 0).length
  const samples = weightsInWindow(weights, now, 28)
  if (samples.length < 4 || foodDays < 10) {
    return {
      status: 'insufficient',
      deltaKcal: 0,
      actualWeeklyLossKg: null,
      weightSamples: samples.length,
      foodDays,
      title: '继续收集趋势',
      reason: `需要至少 10 天饮食记录和 4 次体重记录；当前为 ${foodDays} 天、${samples.length} 次。`,
    }
  }

  const spanDays = Math.max(1, (dateValue(samples.at(-1)!.loggedAt) - dateValue(samples[0].loggedAt)) / DAY_MS)
  if (spanDays < 10) {
    return {
      status: 'insufficient',
      deltaKcal: 0,
      actualWeeklyLossKg: null,
      weightSamples: samples.length,
      foodDays,
      title: '观察时间还不够',
      reason: '体重记录需覆盖至少 10 天，避免被短期水分波动误导。',
    }
  }

  const edgeCount = Math.min(2, Math.floor(samples.length / 2))
  const startKg = mean(samples.slice(0, edgeCount).map((item) => item.kg))
  const endKg = mean(samples.slice(-edgeCount).map((item) => item.kg))
  const actualWeeklyLossKg = round2(((startKg - endKg) / spanDays) * 7)
  const target = profile.weeklyLossKg

  if (actualWeeklyLossKg > target + 0.25) {
    return {
      status: 'increase',
      deltaKcal: 100,
      actualWeeklyLossKg,
      weightSamples: samples.length,
      foodDays,
      title: '建议把预算上调 100 kcal',
      reason: `趋势约每周下降 ${actualWeeklyLossKg} kg，快于目标 ${target} kg；小幅上调更利于持续。`,
    }
  }

  if (actualWeeklyLossKg < Math.max(0, target - 0.25) && plan.calorieBudget > plan.intakeFloor) {
    return {
      status: 'decrease',
      deltaKcal: -100,
      actualWeeklyLossKg,
      weightSamples: samples.length,
      foodDays,
      title: '建议把预算下调 100 kcal',
      reason: `趋势约每周下降 ${actualWeeklyLossKg} kg，慢于目标 ${target} kg；只做小幅调整并继续观察。`,
    }
  }

  return {
    status: 'maintain',
    deltaKcal: 0,
    actualWeeklyLossKg,
    weightSamples: samples.length,
    foodDays,
    title: '当前预算适合继续执行',
    reason: `趋势约每周下降 ${actualWeeklyLossKg} kg，与目标节奏接近，暂不调整。`,
  }
}

function weightsInWindow(weights: WeightLog[], now: Date, days: number): WeightLog[] {
  const cutoff = now.getTime() - days * DAY_MS
  return weights
    .filter((item) => {
      const value = dateValue(item.loggedAt)
      return Number.isFinite(value) && value >= cutoff && value <= now.getTime() + DAY_MS
    })
    .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt))
}

function dateValue(value: string): number {
  return new Date(value).getTime()
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}
