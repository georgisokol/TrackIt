import { describe, expect, it } from 'vitest'
import { calculateProfile, nutrition, portionMeal, totals, localDate, shiftDate, targetForDate, observedForecast, theoreticalForecast } from './domain'

const profile = { age: 30, sex: 'male', height: 180, weight: 80, activity: 'moderate', mode: 'loss', pace: 'moderate', goalWeight: 75, calorieOverride: '', proteinOverride: '' }
const recipe = { type: 'recipe', servings: 2, ingredients: [
  { name: 'Pasta', grams: 167, kcalPer100: 371, proteinPer100: 13 },
  { name: 'Oil', grams: 54, kcalPer100: 884, proteinPer100: 0 },
] }

describe('maintenance and targets', () => {
  it('uses Mifflin-St Jeor, activity, and the agreed percentage deficit', () => {
    const result = calculateProfile(profile)
    expect(result.bmr).toBe(1780)
    expect(result.maintenance).toBe(2759)
    expect(result.target).toBeCloseTo(2207.2)
    expect(result.proteinTarget).toBe(128)
  })
  it('uses the female equation and preserves explicit overrides', () => {
    const result = calculateProfile({ ...profile, sex: 'female', calorieOverride: 2100, proteinOverride: 100 })
    expect(result.bmr).toBe(1614)
    expect(result.target).toBe(2100)
    expect(result.proteinTarget).toBe(100)
  })
  it('rejects invalid profiles and surfaces target guardrails', () => {
    expect(() => calculateProfile({ ...profile, age: 16 })).toThrow(/adult/i)
    expect(() => calculateProfile({ ...profile, calorieOverride: -5 })).toThrow()
    expect(calculateProfile({ ...profile, calorieOverride: 1200 }).warnings.length).toBeGreaterThan(0)
  })
  it('does not apply a deficit to maintenance or an exercise credit', () => {
    expect(calculateProfile({ ...profile, mode: 'maintain', goalWeight: 80 }).target).toBe(2759)
    expect(calculateProfile({ ...profile, mode: 'gain', goalWeight: 85 }).target).toBeCloseTo(3034.9)
  })
})

describe('portion snapshots', () => {
  it('divides a full recipe by servings, then applies a multiplier exactly once', () => {
    const meal = portionMeal(recipe, 2)
    expect(nutrition(meal).kcal).toBeCloseTo(nutrition(recipe).kcal * 2)
    expect(meal.ingredients[0].grams).toBe(167)
    expect(recipe.servings).toBe(2)
    meal.ingredients[0].grams = 0
    expect(recipe.ingredients[0].grams).toBe(167)
  })
  it('scales quick meals and does not invent unknown protein', () => {
    const meal = portionMeal({ type: 'quick', kcal: 300, protein: null }, 0.5)
    expect(nutrition(meal)).toEqual({ kcal: 150, protein: 0, proteinComplete: false })
    expect(totals([{ meal }, { meal: { type: 'quick', kcal: 100, protein: 10 } }])).toEqual({ kcal: 250, protein: 10, proteinComplete: false })
  })
  it('rejects negative/nonfinite quantities and accepts removed ingredients', () => {
    expect(() => nutrition({ ...recipe, ingredients: [{ ...recipe.ingredients[0], grams: -1 }] })).toThrow()
    expect(() => portionMeal(recipe, Infinity)).toThrow()
    expect(nutrition({ ...recipe, ingredients: [{ ...recipe.ingredients[0], grams: 0 }] }).kcal).toBe(0)
  })
})

describe('local dates and preserved targets', () => {
  it('uses the account timezone across midnight and daylight saving', () => {
    expect(localDate('Europe/Skopje', new Date('2026-12-03T23:05:00Z'))).toBe('2026-12-04')
    expect(localDate('America/New_York', new Date('2026-12-03T23:05:00Z'))).toBe('2026-12-03')
    expect(shiftDate('2026-03-29', 1)).toBe('2026-03-30')
  })
  it('resolves backdated targets from the applicable revision, not the latest goal', () => {
    const revisions = [
      { effectiveDate: '2026-12-01', createdAt: 1, calculation: calculateProfile({ ...profile, calorieOverride: 2200 }) },
      { effectiveDate: '2026-12-04', createdAt: 2, calculation: calculateProfile({ ...profile, weight: 78, calorieOverride: 2000 }) },
    ]
    expect(targetForDate(revisions, '2026-12-03').target).toBe(2200)
    expect(targetForDate(revisions, '2026-12-03').inputs.weight).toBe(80)
    expect(targetForDate(revisions, '2026-11-30')).toBeNull()
  })
})

describe('forecast honesty', () => {
  const weights = [{ date: '2026-11-19', weight: 82 }, { date: '2026-11-26', weight: 81 }, { date: '2026-12-03', weight: 80 }]
  it('requires sufficient, fresh measurements and handles away/flat trends', () => {
    expect(observedForecast(weights.slice(1), 75, 'loss', '2026-12-03').date).toBeNull()
    expect(observedForecast(weights, 75, 'loss', '2026-12-03').date).toBe('2027-01-07')
    expect(observedForecast(weights, 85, 'gain', '2026-12-03').date).toBeNull()
    expect(observedForecast(weights, 75, 'loss', '2027-01-01').date).toBeNull()
  })
  it('ignores unlogged days and today rather than counting them as zero intake', () => {
    const days = Array.from({ length: 7 }, (_, i) => ({
      date: shiftDate('2026-12-03', -i - 1), calculation: { maintenance: 2700 }, kcal: 2200, entryCount: 1,
    }))
    const result = theoreticalForecast(days, 80, 75, 'loss', '2026-12-03')
    expect(result.coverage).toBe(7)
    expect(result.dailyRate).toBe(500)
    expect(result.date).toBe('2027-02-18')
    expect(theoreticalForecast(days.slice(1), 80, 75, 'loss', '2026-12-03').date).toBeNull()
    expect(theoreticalForecast([...days, { date: '2026-12-03', kcal: 0, entryCount: 1, calculation: { maintenance: 2700 } }], 80, 75, 'loss', '2026-12-03').coverage).toBe(7)
  })
})
