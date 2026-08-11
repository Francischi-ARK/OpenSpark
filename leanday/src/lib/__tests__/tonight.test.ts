import { describe, expect, it } from 'vitest'
import { buildPlan, type UserProfile } from '../calories'
import { buildTonightSuggestion } from '../tonight'

const profile: UserProfile = {
  name: '测试',
  sex: 'female',
  age: 28,
  heightCm: 165,
  weightKg: 62,
  targetWeightKg: 55,
  activity: 'light',
  weeklyLossKg: 0.5,
}

const plan = buildPlan(profile)

describe('buildTonightSuggestion', () => {
  it('plenty tone when lots of budget remains', () => {
    const s = buildTonightSuggestion(plan, 800, 10)
    expect(s.tone).toBe('plenty')
    expect(s.noRevengeDiet).toBe(true)
  })

  it('over tone explicitly rejects revenge dieting', () => {
    const s = buildTonightSuggestion(plan, -150, 40)
    expect(s.tone).toBe('over')
    expect(s.title).toContain('报复性节食')
    expect(s.dinnerIdeas.join()).toContain('不要明天极端少吃')
  })

  it('steady-week adjustment stays gentle (≤150 kcal) and only when opted in', () => {
    const weekLeft = plan.calorieBudget * 3
    const opted = buildTonightSuggestion(plan, -240, 40, weekLeft, true)
    expect(opted.weeklyNote).toContain('你开启了「把这周走稳」')
    const match = opted.weeklyNote?.match(/少 (\d+) kcal/)
    expect(match).not.toBeNull()
    expect(Number(match![1])).toBeLessThanOrEqual(150)

    const notOpted = buildTonightSuggestion(plan, -240, 40, weekLeft, false)
    expect(notOpted.weeklyNote ?? '').not.toContain('你开启了')
  })

  it('flags protein gap when short by 25g or more', () => {
    const s = buildTonightSuggestion(plan, 500, plan.proteinG - 30)
    expect(s.dinnerIdeas[0]).toContain('蛋白质')
  })
})
