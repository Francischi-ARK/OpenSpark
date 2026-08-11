export interface JourneyStation {
  id: string
  /** cumulative story-km from start */
  atKm: number
  name: string
  narration: string
  mealHint?: string
}

/** Season 1: 海岸线 · 退潮之后 — finishable 12-station linear route. */
export const SEASON_ONE: JourneyStation[] = [
  { id: 's01', atKm: 0, name: '出租屋楼下', narration: '出发不需要仪式感，下楼就算。', mealHint: '出门前喝杯水。' },
  { id: 's02', atKm: 1.5, name: '地铁口咖啡店', narration: '风把咖啡香吹到了街角。', mealHint: '拿铁可以，半糖以下。' },
  { id: 's03', atKm: 3.5, name: '旧操场跑道', narration: '塑胶跑道还是那个味道，像高中傍晚。' },
  { id: 's04', atKm: 6, name: '跨江桥中点', narration: '桥上的风最诚实，吹走了一点犹豫。' },
  { id: 's05', atKm: 9, name: '夜市入口', narration: '香气扑面而来。你可以吃，但你说了算。', mealHint: '先拍照再动筷。' },
  { id: 's06', atKm: 12.5, name: '滨江栈道', narration: '木板路吱呀作响，江面碎金一样亮。' },
  { id: 's07', atKm: 16.5, name: '灯塔脚下', narration: '灯塔不催你，它只是一直亮着。' },
  { id: 's08', atKm: 21, name: '渔村早餐铺', narration: '豆浆冒着热气，老板娘记得你要少糖。', mealHint: '蛋白质优先。' },
  { id: 's09', atKm: 26, name: '防波堤尽头', narration: '浪一遍遍来，你也一遍遍来。' },
  { id: 's10', atKm: 31.5, name: '清晨海边公路', narration: '太阳从海里爬出来，你比闹钟起得早。' },
  { id: 's11', atKm: 38, name: '看得见目标的山坡', narration: '回头看，出发的地方已经很小了。' },
  { id: 's12', atKm: 45, name: '到家', narration: '第一季走完了。下一条路，等你选。', mealHint: '好好吃一顿正经饭。' },
]

export interface JourneyProgress {
  /** total accumulated story km */
  totalKm: number
  /** station ids unlocked */
  unlocked: string[]
  /** YYYY-MM-DD -> km contributed that day */
  dailyKm: Record<string, number>
  /** days where over-eating blocked new unlocks (backpack rule) */
  heavyDays: string[]
}

export function emptyJourney(): JourneyProgress {
  return { totalKm: 0, unlocked: ['s01'], dailyKm: {}, heavyDays: [] }
}

/** Steps + workout minutes -> story km. Roughly 1300 steps ≈ 1 km; workouts count extra. */
export function storyKmFrom(steps: number, workoutMinutes: number): number {
  const stepKm = steps / 1300
  const workoutKm = workoutMinutes / 12
  return Math.round((stepKm + workoutKm) * 100) / 100
}

export interface JourneyView {
  currentStation: JourneyStation
  nextStation: JourneyStation | null
  kmIntoLeg: number
  legLength: number
  /** 0..1 progress within current leg */
  legRatio: number
  kmToNext: number
  stepsToNext: number
  totalKm: number
  seasonRatio: number
  finished: boolean
}

export function journeyView(progress: JourneyProgress): JourneyView {
  const total = Math.max(0, progress.totalKm)
  const stations = SEASON_ONE
  let current = stations[0]
  let next: JourneyStation | null = null
  for (let i = 0; i < stations.length; i++) {
    if (total >= stations[i].atKm) {
      current = stations[i]
      next = stations[i + 1] ?? null
    } else {
      break
    }
  }
  const legStart = current.atKm
  const legEnd = next ? next.atKm : current.atKm
  const legLength = Math.max(legEnd - legStart, 0.0001)
  const kmIntoLeg = Math.min(total - legStart, legLength)
  const kmToNext = next ? Math.max(0, Math.round((legEnd - total) * 100) / 100) : 0
  return {
    currentStation: current,
    nextStation: next,
    kmIntoLeg: Math.round(kmIntoLeg * 100) / 100,
    legLength,
    legRatio: next ? Math.min(1, Math.max(0, kmIntoLeg / legLength)) : 1,
    kmToNext,
    stepsToNext: Math.round(kmToNext * 1300),
    totalKm: Math.round(total * 100) / 100,
    seasonRatio: Math.min(1, total / stations[stations.length - 1].atKm),
    finished: total >= stations[stations.length - 1].atKm,
  }
}

/**
 * Apply today's health data to journey.
 * Backpack rule: heavily-over day still accrues km but unlocks no NEW stations today.
 */
export function applyDailyKm(
  progress: JourneyProgress,
  dateKey: string,
  km: number,
  heavyOver: boolean,
): { next: JourneyProgress; newlyUnlocked: JourneyStation[] } {
  const prevKm = progress.dailyKm[dateKey] ?? 0
  const delta = km - prevKm
  if (Math.abs(delta) < 0.001) {
    return { next: progress, newlyUnlocked: [] }
  }
  const totalKm = Math.max(0, progress.totalKm + delta)
  const dailyKm = { ...progress.dailyKm, [dateKey]: km }
  const heavyDays = heavyOver
    ? Array.from(new Set([...progress.heavyDays, dateKey]))
    : progress.heavyDays.filter((d) => d !== dateKey)

  const unlockedSet = new Set(progress.unlocked)
  const newlyUnlocked: JourneyStation[] = []
  if (!heavyOver) {
    for (const st of SEASON_ONE) {
      if (totalKm >= st.atKm && !unlockedSet.has(st.id)) {
        unlockedSet.add(st.id)
        newlyUnlocked.push(st)
      }
    }
  }
  return {
    next: { totalKm, unlocked: [...unlockedSet], dailyKm, heavyDays },
    newlyUnlocked,
  }
}
