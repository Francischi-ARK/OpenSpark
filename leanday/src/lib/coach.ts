import type { DayPlan } from './calories.ts'
import type { DayLog, WeightLog } from './types.ts'
import { sumFoodKcal, sumWater } from './types.ts'

export interface CoachAction {
  kind: 'weight' | 'food' | 'water' | 'plan' | 'done'
  title: string
  detail: string
  cta: string
}

export function buildDailyCoach(
  day: DayLog,
  plan: DayPlan,
  weights: WeightLog[],
  now = new Date(),
): CoachAction {
  const hour = now.getHours()
  const eaten = sumFoodKcal(day.foods)
  const water = sumWater(day.water)
  const latestWeight = weights
    .map((item) => new Date(item.loggedAt).getTime())
    .filter(Number.isFinite)
    .sort((a, b) => b - a)[0]
  const weightIsStale = !latestWeight || now.getTime() - latestWeight > 3 * 86_400_000

  if (hour < 10 && weightIsStale) {
    return {
      kind: 'weight',
      title: '先留下一次体重趋势',
      detail: '尽量在相近时间记录，单日涨跌不用解读。',
      cta: '去记体重',
    }
  }
  if (hour >= 11 && eaten === 0) {
    return {
      kind: 'food',
      title: '今天还没有饮食记录',
      detail: '拍一张或快速补记，先完整记录，不追求绝对精确。',
      cta: '记录这一顿',
    }
  }
  if (hour >= 14 && water < plan.waterMl * 0.5) {
    return {
      kind: 'water',
      title: '饮水进度有点落后',
      detail: `目前 ${water} ml，先补一杯，不用一次喝完全天目标。`,
      cta: '加一杯水',
    }
  }
  if (hour >= 18 && eaten < plan.calorieBudget * 0.85) {
    return {
      kind: 'plan',
      title: '给晚餐留出了空间',
      detail: `约还可安排 ${Math.max(0, plan.calorieBudget - eaten)} kcal，优先蛋白质和蔬菜。`,
      cta: '看晚餐建议',
    }
  }
  return {
    kind: 'done',
    title: '今天的记录节奏不错',
    detail: '继续按正常计划吃，不需要为了数字做极端补偿。',
    cta: '查看今日记录',
  }
}
