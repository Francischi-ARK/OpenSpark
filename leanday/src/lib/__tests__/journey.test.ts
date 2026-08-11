import { describe, expect, it } from 'vitest'
import {
  applyDailyKm,
  emptyJourney,
  journeyView,
  SEASON_ONE,
  storyKmFrom,
} from '../journey'

describe('storyKmFrom', () => {
  it('1300 steps ≈ 1 km', () => {
    expect(storyKmFrom(1300, 0)).toBe(1)
  })

  it('12 workout minutes ≈ 1 km', () => {
    expect(storyKmFrom(0, 12)).toBe(1)
  })
})

describe('applyDailyKm', () => {
  it('unlocks stations as km accrue', () => {
    const { next, newlyUnlocked } = applyDailyKm(emptyJourney(), '2026-08-11', 4, false)
    expect(next.totalKm).toBe(4)
    expect(newlyUnlocked.map((s) => s.id)).toEqual(['s02', 's03'])
    expect(next.unlocked).toContain('s03')
  })

  it('is idempotent per day: re-sync applies only the delta', () => {
    const first = applyDailyKm(emptyJourney(), '2026-08-11', 4, false).next
    const second = applyDailyKm(first, '2026-08-11', 5, false).next
    expect(second.totalKm).toBe(5)
    expect(second.dailyKm['2026-08-11']).toBe(5)
  })

  it('heavy over-eating day accrues km but unlocks nothing (backpack rule)', () => {
    const { next, newlyUnlocked } = applyDailyKm(emptyJourney(), '2026-08-11', 4, true)
    expect(next.totalKm).toBe(4)
    expect(newlyUnlocked).toEqual([])
    expect(next.unlocked).toEqual(['s01'])
    expect(next.heavyDays).toContain('2026-08-11')
  })

  it('no change when km unchanged', () => {
    const first = applyDailyKm(emptyJourney(), '2026-08-11', 2, false).next
    const { next, newlyUnlocked } = applyDailyKm(first, '2026-08-11', 2, false)
    expect(next).toBe(first)
    expect(newlyUnlocked).toEqual([])
  })
})

describe('journeyView', () => {
  it('reports current/next station and distance', () => {
    const progress = { ...emptyJourney(), totalKm: 2 }
    const view = journeyView(progress)
    expect(view.currentStation.id).toBe('s02') // 1.5 km 地铁口咖啡店
    expect(view.nextStation?.id).toBe('s03') // 3.5 km
    expect(view.kmToNext).toBe(1.5)
    expect(view.stepsToNext).toBe(1950)
    expect(view.finished).toBe(false)
  })

  it('finishes the season at the last station', () => {
    const last = SEASON_ONE[SEASON_ONE.length - 1]
    const view = journeyView({ ...emptyJourney(), totalKm: last.atKm })
    expect(view.currentStation.id).toBe(last.id)
    expect(view.nextStation).toBeNull()
    expect(view.finished).toBe(true)
  })
})
