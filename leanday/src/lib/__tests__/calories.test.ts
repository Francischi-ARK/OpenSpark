import { describe, expect, it } from 'vitest'
import {
  buildPlan,
  calcBmr,
  dietRemaining,
  validateProfile,
  type UserProfile,
} from '../calories'

const base: UserProfile = {
  name: '测试',
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  targetWeightKg: 72,
  activity: 'light',
  weeklyLossKg: 0.5,
}

describe('calcBmr (Mifflin-St Jeor)', () => {
  it('computes known male value', () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 1780
    expect(calcBmr(base)).toBe(1780)
  })

  it('female is 166 kcal lower than male at same stats', () => {
    expect(calcBmr({ ...base, sex: 'female' })).toBe(1780 - 166)
  })
})

describe('buildPlan guardrails', () => {
  it('never goes below the female intake floor', () => {
    const tiny: UserProfile = {
      ...base,
      sex: 'female',
      age: 55,
      heightCm: 150,
      weightKg: 45,
      targetWeightKg: 43,
      activity: 'sedentary',
      weeklyLossKg: 0.75,
    }
    const plan = buildPlan(tiny)
    expect(plan.calorieBudget).toBeGreaterThanOrEqual(1200)
    expect(plan.warnings.some((w) => w.includes('安全下限'))).toBe(true)
  })

  it('clamps weekly loss to 1 kg for deficit math', () => {
    const aggressive = buildPlan({ ...base, weeklyLossKg: 5 })
    // 1 kg/week => 7700/7 = 1100 kcal/day deficit max
    expect(aggressive.tdee - aggressive.calorieBudget).toBeLessThanOrEqual(1100)
  })

  it('weekly budget is 7x daily', () => {
    const plan = buildPlan(base)
    expect(plan.weeklyBudget).toBe(plan.calorieBudget * 7)
  })
})

describe('dietRemaining exercise credit', () => {
  it('credits only 25% of exercise kcal', () => {
    expect(dietRemaining(1800, 1000, 400)).toBe(1800 - 1000 + 100)
  })

  it('works with zero exercise', () => {
    expect(dietRemaining(1800, 500)).toBe(1300)
  })
})

describe('validateProfile', () => {
  it('rejects minors', () => {
    const v = validateProfile({ ...base, age: 17 })
    expect(v.ok).toBe(false)
    expect(v.errors.join()).toContain('18')
  })

  it('rejects target BMI below 18.5', () => {
    const v = validateProfile({ ...base, heightCm: 180, targetWeightKg: 55 })
    expect(v.ok).toBe(false)
    expect(v.errors.join()).toContain('BMI')
  })

  it('rejects loss faster than 1 kg/week', () => {
    const v = validateProfile({ ...base, weeklyLossKg: 1.2 })
    expect(v.ok).toBe(false)
  })

  it('accepts a sane profile', () => {
    expect(validateProfile(base).ok).toBe(true)
  })
})
