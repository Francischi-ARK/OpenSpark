import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPlan } from '../src/lib/calories.ts'
import { buildDailyCoach } from '../src/lib/coach.ts'

const plan = buildPlan({
  name: '测试', sex: 'male', age: 32, heightCm: 175, weightKg: 80,
  targetWeightKg: 72, activity: 'light', weeklyLossKg: 0.5,
})

const emptyDay = { date: '2026-07-15', foods: [], water: [], exercises: [] }

test('daily coach prioritizes missing food after lunch', () => {
  const result = buildDailyCoach(emptyDay, plan, [], new Date('2026-07-15T12:30:00+08:00'))
  assert.equal(result.kind, 'food')
})

test('daily coach suggests water when meals exist but hydration is behind', () => {
  const day = {
    ...emptyDay,
    foods: [{ id: 'f', name: '午餐', kcal: 500, portion: '一份', loggedAt: '2026-07-15T12:00:00+08:00' }],
  }
  const result = buildDailyCoach(day, plan, [], new Date('2026-07-15T15:00:00+08:00'))
  assert.equal(result.kind, 'water')
})
