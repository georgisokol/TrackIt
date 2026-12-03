import { describe, expect, it } from 'vitest'
import { foodLibrary } from './foods'
import { STARTER_MEALS } from './meals'
import { findMeals, parseFoods, reviewRecipe, reviewMeal } from './voice'
import { nutrition } from './domain'

const foods = foodLibrary()

describe('free meal text matching', () => {
  it('treats three eggs omelette as one recipe with three eggs, not extra omelette food', () => {
    const text = 'I ate three eggs omelette and all the other stuff'
    const matches = findMeals(text, STARTER_MEALS, foods)
    expect(matches.map(match => match.meal.id)).toEqual(['omelette'])
    const draft = reviewRecipe(matches[0], text, foods)
    const eggs = draft.rows.filter(row => row.family === 'egg')
    expect(eggs).toHaveLength(1)
    expect(eggs[0]).toMatchObject({ grams: '150', food: { id: 'egg' } })
    expect(draft.rows).toHaveLength(STARTER_MEALS.find(meal => meal.id === 'omelette').ingredients.length)
    expect(draft.quantityNeedsReview).toBe(false)
    expect(() => reviewMeal(draft.rows, draft.name)).not.toThrow()
    expect(nutrition(reviewMeal(draft.rows, draft.name)).kcal).toBeCloseTo(nutrition(matches[0].meal).kcal - 71.5)
  })
  it('keeps each spoken quantity in a multi-food phrase', () => {
    const rows = parseFoods('three eggs twenty grams parmesan two slices of bread', foods)
    expect(rows.map(row => [row.family, row.grams])).toEqual([['egg', '150'], ['parmesan', '20'], ['bread', '80']])
    expect(() => reviewMeal(rows, 'Breakfast')).not.toThrow()
  })
  it('overrides omelette eggs and bread while retaining unquantified recipe ingredients', () => {
    const text = 'omelette made with three eggs and parmesan and two slices of bread'
    const draft = reviewRecipe(findMeals(text, STARTER_MEALS, foods)[0], text, foods)
    expect(draft.rows.filter(row => row.family === 'egg')).toHaveLength(1)
    expect(draft.rows.find(row => row.family === 'egg').grams).toBe('150')
    expect(draft.rows.find(row => row.family === 'parmesan').grams).toBe('20')
    expect(draft.rows.find(row => row.family === 'bread').grams).toBe('80')
    expect(() => reviewMeal(draft.rows, draft.name)).not.toThrow()
  })
  it('distinguishes three omelettes from one omelette made with three eggs', () => {
    const text = 'three omelettes'
    const draft = reviewRecipe(findMeals(text, STARTER_MEALS, foods)[0], text, foods)
    expect(draft.rows.find(row => row.family === 'egg').grams).toBe('600')
  })
  it('uses large-egg count weights without asking for grams but still checks weighed egg preparation', () => {
    const count = parseFoods('three eggs', foods)[0]
    expect(count).toMatchObject({ grams: '150', food: { id: 'egg' } })
    expect(parseFoods('150 grams eggs', foods)[0].food).toBeNull()
  })
  it('keeps ambiguous grouped weights unresolved even for a saved recipe', () => {
    const text = 'tava oriz chicken rice 350 grams'
    const draft = reviewRecipe(findMeals(text, STARTER_MEALS, foods)[0], text, foods)
    expect(draft.rows.filter(row => ['chicken', 'rice'].includes(row.family)).map(row => row.grams)).toEqual(['', ''])
    expect(() => reviewMeal(draft.rows, draft.name)).toThrow('grams')
  })
  it('keeps recipe nutrient snapshots when a count changes after food nutrition was edited', () => {
    const edited = foodLibrary([{ id: 'egg', kcalPer100: 200 }])
    const text = 'three egg omelet'
    const draft = reviewRecipe(findMeals(text, STARTER_MEALS, edited)[0], text, edited)
    expect(draft.rows.find(row => row.family === 'egg')).toMatchObject({ grams: '150', food: { kcalPer100: 143 } })
  })
  it('removes explicitly omitted sides and oil rather than retaining recipe defaults', () => {
    const text = 'three eggs in an omelette without bread and no oil'
    const draft = reviewRecipe(findMeals(text, STARTER_MEALS, foods)[0], text, foods)
    expect(draft.rows.find(row => row.family === 'egg').grams).toBe('150')
    expect(draft.rows.some(row => ['bread', 'oil', 'sunflower'].includes(row.family))).toBe(false)
    expect(draft.rows.find(row => row.family === 'butter').grams).toBe('20')
    expect(() => reviewMeal(draft.rows, draft.name)).not.toThrow()
  })
  it('uses total grams rather than multiplying the turkey slice count', () => {
    const rows = parseFoods('I ate two slices of turkey approximately 350 grams and one large fries approximately 200 grams made', foods)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ grams: '350', food: null, family: 'turkey' })
    expect(rows[1]).toMatchObject({ grams: '200', family: 'fries' })
    rows[0].food = foods.find(food => food.id === 'turkey-cooked')
    expect(nutrition(reviewMeal(rows, 'Lunch')).kcal).toBeCloseTo(1138.5)
  })
  it('keeps unknown food and missing quantities for review', () => {
    const rows = parseFoods('200 grams cooked chicken and mystery sauce and carrots', foods)
    expect(rows[0].food.id).toBe('cookedChicken')
    expect(rows[1]).toMatchObject({ food: null, label: 'mystery sauce' })
    expect(rows[2]).toMatchObject({ food: null, grams: '', family: 'carrot' })
    expect(() => reviewMeal(rows, 'Lunch')).toThrow()
  })
  it('handles spoken numbers and spoon weights, and asks about fish weight bases', () => {
    const rows = parseFoods('three hundred fifty grams cooked turkey and two tablespoons olive oil and 600 grams whole raw sea bass', foods)
    expect(rows.map(row => row.grams)).toEqual(['350', '27', '600'])
    expect(rows[2]).toMatchObject({ weightKind: 'whole', yieldPercent: '50' })
    const fish = reviewMeal([rows[2]], 'Fish').ingredients[0]
    expect(fish.grams).toBe(300)
    expect(parseFoods('200 grams cooked salmon', foods)[0].weightKind).toBe('')
  })
  it('offers the usual yogurt recipe and retains an extra spoken food', () => {
    const text = 'I had Greek yogurt with walnuts and 200 grams fries'
    const matches = findMeals(text, STARTER_MEALS)
    expect(matches.map(match => match.meal.id)).toContain('yogurt')
    const draft = reviewRecipe(matches.find(match => match.meal.id === 'yogurt'), text, foods)
    expect(draft.rows.map(row => row.food.id)).toEqual(['yogurt', 'walnut', 'honey', 'banana', 'fries'])
    expect(draft.rows.at(-1).grams).toBe('200')
  })
  it('overrides a usual recipe ingredient instead of double-counting it', () => {
    const text = 'tava oriz with 400 grams cooked rice'
    const draft = reviewRecipe(findMeals(text, STARTER_MEALS)[0], text, foods)
    expect(draft.rows.filter(row => row.family === 'rice')).toHaveLength(1)
    expect(draft.rows.find(row => row.family === 'rice').grams).toBe('400')
  })
  it('keeps saved recipe snapshots and private food overrides separate', () => {
    const edited = foodLibrary([{ id: 'yogurt', kcalPer100: 100, name: 'My yogurt' }])
    expect(edited.find(food => food.id === 'yogurt').kcalPer100).toBe(100)
    expect(edited.filter(food => food.id === 'yogurt')).toHaveLength(1)
    const match = findMeals('Greek yogurt with walnuts', STARTER_MEALS)[0]
    expect(reviewRecipe(match, 'Greek yogurt with walnuts', edited).rows[0].food.kcalPer100).toBe(73)
  })
  it('keeps multiple foods in an unsplit phrase and asks for their separate weights', () => {
    const rows = parseFoods('turkey fries 350 grams', foods)
    expect(rows.map(row => row.family)).toEqual(['turkey', 'fries'])
    expect(rows.map(row => row.grams)).toEqual(['', ''])
  })
  it('requires cooking-fat confirmation for fried fish rather than guessing or omitting it', () => {
    const rows = parseFoods('600 grams whole fried trout', foods)
    expect(() => reviewMeal(rows, 'Fish')).toThrow('fat')
    rows[0].oilGrams = '20'
    expect(reviewMeal(rows, 'Fish').ingredients.map(item => item.grams)).toEqual([300, 20])
  })
  it('asks about a weight near a recipe name but handles explicit half servings', () => {
    const weighted = '350 grams tava oriz'
    expect(reviewRecipe(findMeals(weighted, STARTER_MEALS)[0], weighted, foods).quantityNeedsReview).toBe(true)
    const half = 'half a serving of tava oriz'
    const draft = reviewRecipe(findMeals(half, STARTER_MEALS)[0], half, foods)
    expect(draft.rows[0].grams).toBe('175')
  })
  it('uses foods rather than a default recipe for an ordinary ingredient with grams', () => {
    expect(findMeals('100 grams dark chocolate', STARTER_MEALS, foods)).toHaveLength(0)
    expect(parseFoods('100 grams dark chocolate', foods)[0].grams).toBe('100')
    expect(parseFoods('-50 grams cooked turkey', foods)[0].grams).toBe('')
  })
  it('accepts one food per line and respects an explicit no-added-oil statement', () => {
    const rows = parseFoods('350 grams fried turkey no oil\n200 grams fries', foods)
    expect(rows.map(row => row.grams)).toEqual(['350', '200'])
    expect(rows[0].needsOil).toBe(false)
    expect(reviewMeal(rows, 'Lunch').ingredients).toHaveLength(2)
  })
  it('asks about a custom alias that also matches built-in foods', () => {
    const custom = foodLibrary([{ id: 'shop-turkey', name: 'Turkey from my shop', aliases: ['turkey'], kcalPer100: 200, proteinPer100: 25 }])
    const row = parseFoods('350 grams turkey', custom)[0]
    expect(row.food).toBeNull()
    expect(row.options.map(food => food.id)).toContain('shop-turkey')
    expect(row.options.map(food => food.id)).toContain('turkey-cooked')
    expect(row.grams).toBe('350')
  })
})
