import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPlan } from '../src/lib/calories.ts'
import { buildAdaptivePlanSuggestion, buildWeeklyReview, recentHistory } from '../src/lib/history.ts'

const profile = {
  name: '测试',
  sex: 'female',
  age: 30,
  heightCm: 165,
  weightKg: 67,
  targetWeightKg: 58,
  activity: 'light',
  weeklyLossKg: 0.5,
}

function day(date, kcal = 1_500, water = 2_300) {
  return {
    date,
    foods: [{ id: date, name: '测试餐', kcal, portion: '一份', loggedAt: `${date}T12:00:00.000Z` }],
    water: [{ id: `w-${date}`, ml: water, loggedAt: `${date}T13:00:00.000Z` }],
    exercises: [],
  }
}

test('recent history returns a fixed calendar window including empty days', () => {
  const days = { '2026-07-15': day('2026-07-15') }
  const history = recentHistory(days, 3, new Date('2026-07-15T12:00:00+08:00'))
  assert.deepEqual(history.map((item) => item.recorded), [true, false, false])
})

test('weekly review summarizes adherence without treating missing days as zero intake', () => {
  const days = Object.fromEntries(['15', '14', '13', '12'].map((value) => {
    const date = `2026-07-${value}`
    return [date, day(date)]
  }))
  const review = buildWeeklyReview(days, [], buildPlan(profile), new Date('2026-07-15T12:00:00+08:00'))
  assert.equal(review.foodDays, 4)
  assert.equal(review.averageEaten, 1_500)
  assert.equal(review.headline, '节奏基本稳定')
})

test('adaptive plan requires enough evidence then suggests only a small adjustment', () => {
  const days = {}
  for (let offset = 0; offset < 15; offset += 1) {
    const date = new Date('2026-07-15T12:00:00+08:00')
    date.setDate(date.getDate() - offset)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    days[key] = day(key)
  }
  const weights = [
    { id: '1', kg: 70, loggedAt: '2026-06-24T08:00:00+08:00' },
    { id: '2', kg: 69.8, loggedAt: '2026-06-26T08:00:00+08:00' },
    { id: '3', kg: 67.2, loggedAt: '2026-07-13T08:00:00+08:00' },
    { id: '4', kg: 67, loggedAt: '2026-07-15T08:00:00+08:00' },
  ]
  const suggestion = buildAdaptivePlanSuggestion(
    days,
    weights,
    profile,
    buildPlan(profile),
    new Date('2026-07-15T12:00:00+08:00'),
  )
  assert.equal(suggestion.status, 'increase')
  assert.equal(suggestion.deltaKcal, 100)
})
