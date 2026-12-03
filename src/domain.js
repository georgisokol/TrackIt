export const ACTIVITIES = {
  sedentary: { factor: 1.2, label: 'Mostly seated', detail: 'Little regular exercise' },
  light: { factor: 1.375, label: 'Lightly active', detail: 'Some walking and light exercise' },
  moderate: { factor: 1.55, label: 'Moderately active', detail: 'Regular exercise and daily movement' },
  very: { factor: 1.725, label: 'Very active', detail: 'Physical work or frequent hard exercise' },
}

function number(value, label, minimum = 0) {
  if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) || Number(value) < minimum) {
    throw new Error(`${label} must be a valid number${minimum > 0 ? ` of at least ${minimum}` : ' of zero or more'}.`)
  }
  return Number(value)
}

export function calculateProfile(profile) {
  const age = number(profile.age, 'Adult age', 18)
  if (age > 120) throw new Error('Enter a valid adult age (18-120).')
  const height = number(profile.height, 'Height', 100)
  const weight = number(profile.weight, 'Weight', 30)
  if (height > 250 || weight > 350) throw new Error('Height or weight is outside this calculator’s supported range.')
  if (profile.sex !== 'male' && profile.sex !== 'female') throw new Error('Choose an equation sex input.')
  const activity = ACTIVITIES[profile.activity]
  if (!activity) throw new Error('Choose an activity level.')
  if (!['loss', 'gain', 'maintain'].includes(profile.mode)) throw new Error('Choose a goal.')
  if (!['gentle', 'moderate'].includes(profile.pace)) throw new Error('Choose a pace.')
  const goal = profile.mode === 'maintain' ? weight : number(profile.goalWeight, 'Goal weight', 1)
  const bmr = 10 * weight + 6.25 * height - 5 * age + (profile.sex === 'male' ? 5 : -161)
  const maintenance = bmr * activity.factor
  const adjustment = profile.mode === 'loss'
    ? (profile.pace === 'gentle' ? 0.9 : 0.8)
    : profile.mode === 'gain' ? (profile.pace === 'gentle' ? 1.05 : 1.1) : 1
  const target = profile.calorieOverride === '' || profile.calorieOverride == null
    ? maintenance * adjustment
    : number(profile.calorieOverride, 'Calorie target', 1)
  const proteinTarget = profile.proteinOverride === '' || profile.proteinOverride == null
    ? weight * 1.6 : number(profile.proteinOverride, 'Protein target', 1)
  const warnings = []
  if (target < bmr) warnings.push('Target is below your estimated resting energy needs. Consider a gentler target.')
  if (target < maintenance * 0.75) warnings.push('A deficit over 25% is outside this app’s planning limits.')
  if (target > maintenance * 1.15) warnings.push('A surplus over 15% is outside this app’s planning limits.')
  const goalBmi = goal / (height / 100) ** 2
  if (profile.mode !== 'maintain' && (goalBmi < 18.5 || goalBmi > 30)) {
    warnings.push('Goal forecasting supports goal BMI 18.5-30 only. Logging remains available.')
  }
  return {
    bmr, maintenance, target, proteinTarget, warnings,
    inputs: {
      age, height, weight, sex: profile.sex, activity: profile.activity, activityFactor: activity.factor,
      mode: profile.mode, pace: profile.pace, goalWeight: goal,
      calorieOverride: profile.calorieOverride ?? '', proteinOverride: profile.proteinOverride ?? '',
    },
  }
}

export function nutrition(meal) {
  if (meal.type === 'quick') {
    const kcal = number(meal.kcal, 'Meal calories')
    const known = meal.protein !== null && meal.protein !== undefined && meal.protein !== ''
    return { kcal, protein: known ? number(meal.protein, 'Protein') : 0, proteinComplete: known }
  }
  const servings = number(meal.servings, 'Servings', 0.01)
  let kcal = 0
  let protein = 0
  let proteinComplete = true
  for (const ingredient of meal.ingredients) {
    const grams = number(ingredient.grams, `${ingredient.name} grams`)
    kcal += grams * number(ingredient.kcalPer100, `${ingredient.name} calories`) / 100 / servings
    if (grams === 0) continue
    if (ingredient.proteinPer100 == null || ingredient.proteinPer100 === '') proteinComplete = false
    else protein += grams * number(ingredient.proteinPer100, `${ingredient.name} protein`) / 100 / servings
  }
  return { kcal, protein, proteinComplete }
}

export function portionMeal(meal, multiplier = 1) {
  number(multiplier, 'Portion', 0.01)
  const result = structuredClone(meal)
  if (meal.type === 'quick') {
    result.kcal = number(meal.kcal, 'Calories') * multiplier
    result.protein = meal.protein == null ? null : number(meal.protein, 'Protein') * multiplier
  } else {
    const servings = number(meal.servings, 'Servings', 0.01)
    result.ingredients = meal.ingredients.map(ingredient => ({
      ...ingredient, grams: ingredient.grams / servings * multiplier,
      ...(ingredient.wholeGrams ? { wholeGrams: ingredient.wholeGrams / servings * multiplier } : {}),
    }))
    result.servings = 1
  }
  return result
}

export function totals(entries) {
  return entries.reduce((total, entry) => {
    const item = nutrition(entry.meal)
    return { kcal: total.kcal + item.kcal, protein: total.protein + item.protein, proteinComplete: total.proteinComplete && item.proteinComplete }
  }, { kcal: 0, protein: 0, proteinComplete: true })
}

export function localDate(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-')
}

export function dayNumber(date) {
  return Date.parse(`${date}T12:00:00Z`) / 86400000
}

export function shiftDate(date, days) {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10)
}

export function dateLabel(date, options = { month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
}

export const rounded = value => Math.round(value).toLocaleString('en')

export function targetForDate(revisions, date) {
  const revision = revisions.filter(item => item.effectiveDate <= date)
    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.createdAt - a.createdAt)[0]
  return revision?.calculation || null
}

export function scheduledWeighIn(today, weekday = 6) {
  const currentDay = new Date(`${today}T12:00:00Z`).getUTCDay()
  return shiftDate(today, -((currentDay - Number(weekday) + 7) % 7))
}

function forecastStatus(weight, goal, mode) {
  if (mode === 'maintain') return 'Maintaining — no arrival date needed.'
  if ((mode === 'loss' && weight <= goal) || (mode === 'gain' && weight >= goal)) return 'You’ve reached your goal.'
  return null
}

export function observedForecast(weights, goal, mode, today) {
  const recent = weights.filter(item => item.date <= today && dayNumber(today) - dayNumber(item.date) <= 56)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (recent.length === 0) return { date: null, reason: 'Add weekly weigh-ins to see your trend.' }
  const latest = recent.at(-1)
  const status = forecastStatus(latest.weight, goal, mode)
  if (status) return { date: null, reason: status }
  if (recent.length < 3 || dayNumber(latest.date) - dayNumber(recent[0].date) < 14) {
    return { date: null, reason: 'Needs 3 weigh-ins spanning at least 14 days.' }
  }
  if (dayNumber(today) - dayNumber(latest.date) > 14) return { date: null, reason: 'Add a recent weigh-in to refresh your estimate.' }
  const xs = recent.map(item => dayNumber(item.date) - dayNumber(recent[0].date))
  const xMean = xs.reduce((a, b) => a + b, 0) / recent.length
  const yMean = recent.reduce((sum, item) => sum + item.weight, 0) / recent.length
  const slope = recent.reduce((sum, item, i) => sum + (xs[i] - xMean) * (item.weight - yMean), 0)
    / xs.reduce((sum, x) => sum + (x - xMean) ** 2, 0)
  const remaining = (goal - latest.weight) / slope
  if (!Number.isFinite(remaining) || remaining <= 0 || Math.abs(slope) < 0.0001) {
    return { date: null, reason: 'No reliable arrival estimate: trend is flat or moving away.' }
  }
  const elapsed = dayNumber(today) - dayNumber(latest.date)
  if (remaining <= elapsed) return { date: null, reason: 'The trend projects your goal already reached. Weigh in to confirm.' }
  return { date: shiftDate(latest.date, Math.ceil(remaining)), weeklyRate: slope * 7, reason: 'Approximate, based on measured weight trend.' }
}

export function theoreticalForecast(days, weight, goal, mode, today, startingCalculation = null) {
  const eligible = days.filter(day => day.date < today && dayNumber(today) - dayNumber(day.date) <= 14 && day.entryCount > 0 && day.calculation && !day.calculation.manualHistorical)
  const coverage = eligible.length
  const status = forecastStatus(weight, goal, mode)
  if (status) return { date: null, reason: status, coverage }
  let deficit
  let planned = false
  if (coverage >= 7) deficit = eligible.reduce((sum, day) => sum + day.calculation.maintenance - day.kcal, 0) / coverage
  else if (startingCalculation) {
    deficit = startingCalculation.maintenance - startingCalculation.target
    planned = true
  } else return { date: null, reason: 'Needs 7 logged days within the last 14.', coverage }
  const rateTowardGoal = mode === 'loss' ? deficit : -deficit
  if (rateTowardGoal <= 0) return { date: null, reason: 'Logged intake does not project progress toward this goal.', coverage }
  const remainingDays = Math.ceil(Math.abs(weight - goal) * 7700 / rateTowardGoal)
  return {
    date: shiftDate(today, remainingDays), dailyRate: rateTowardGoal, coverage, planned,
    reason: planned ? 'Starting scenario based on your calorie target, not logged intake.' : `Based on ${coverage}/14 logged days; assumes all food was recorded.`,
  }
}
