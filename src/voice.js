import { nutrition, portionMeal } from './domain'

const numbers = Object.fromEntries([
  ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'].map((word, index) => [word, index]),
  ...['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'].map((word, index) => [word, (index + 2) * 10]),
])
const numberPattern = new RegExp(`\\b(?:${Object.keys(numbers).join('|')})(?:[\\s-]+(?:${Object.keys(numbers).join('|')}|hundred|thousand|and|point))*\\b`, 'g')
const massPattern = /(\d+(?:\.\d+)?)\s*(kilograms?|kilos?|kg|grams?|g)\b/g
const recipeAliases = {
  omelette: ['omelette', 'omelet', 'omelettes', 'omelets', 'omelette plates', 'omelet plate', 'omelet plates'],
  tava: ['tava oriz', 'tava rice', 'tava or rice'],
  yogurt: ['greek yogurt with walnuts', 'greek yoghurt with walnuts', 'yogurt with walnuts', 'yoghurt with walnuts', 'my yogurt'],
  'toto-salad': ['toto salad', 'toto chicken salad', 'toto'],
  'toto-sandwich': ['toto sandwich', 'toto chicken sandwich', 'toto'],
  'chia-peanut': ['vega chia peanut', 'vega chia peanut butter', 'vega chia', 'vega chia pudding', 'vega'],
  'chia-almond': ['vega chia almond', 'vega chia almond butter', 'vega chia', 'vega chia pudding', 'vega'],
  'chia-hazelnut': ['vega chia hazelnut', 'vega chia hazelnut butter', 'vega chia', 'vega chia pudding', 'vega'],
}

export function normalizeSpeech(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\bhalf\b/g, '0.5')
    .replace(numberPattern, words => {
      let total = 0
      let current = 0
      const [whole, decimal] = words.split(/\s+point\s+/)
      for (const word of whole.split(/[\s-]+/)) {
        if (word === 'hundred') current *= 100
        else if (word === 'thousand') { total += current * 1000; current = 0 }
        else if (word !== 'and') current += numbers[word]
      }
      const fraction = decimal ? `.${decimal.split(/[\s-]+/).filter(word => word !== 'and').map(word => numbers[word]).join('')}` : ''
      return `${total + current}${fraction}`
    })
    .replace(/(\d+(?:\.\d+)?)\s+and\s+(?:a\s+)?0\.5/g, (_, whole) => String(Number(whole) + 0.5))
    .replace(/\b(?:a|an)\s+(tablespoons?|teaspoons?|tbsp|tsp|slices?|eggs?|bananas?|walnuts?)\b/g, '1 $1')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/[^\w\s.,;+-]/g, ' ').replace(/\s+/g, ' ').trim()
}

function escape(text) { return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
function phrasePattern(phrase) { return new RegExp(`\\b${escape(phrase)}\\b`, 'g') }
function meaningful(text) {
  return text.replace(/\bno (?:added )?(?:oil|fat|butter)\b/g, '')
    .replace(/\b(?:i|ate|had|eat|have|for|in|into|as|breakfast|lunch|dinner|snack|my|usual|some|the|a|an|and|with|of|approximately|approx|about|around|roughly|large|medium|small|made|raw|dry|cooked|prepared|roasted|baked|boiled|fried|grilled|scrambled|omelettes?|omelets?|fillets?|whole|edible|meat|protein|grams?|g|kilograms?|kilos?|kg|tablespoons?|teaspoons?|tbsp|tsp|milliliters?|ml|slices?|pieces?|servings?|portions?)\b/g, '')
    .replace(/\d+(?:\.\d+)?/g, '').replace(/[.,;+]/g, ' ').replace(/\s+/g, ' ').trim()
}

function quantity(text, food) {
  if (/-\s*\d/.test(text)) return ''
  const masses = [...text.matchAll(massPattern)]
  if (masses.length === 1) return String(Number(masses[0][1]) * (/^k/.test(masses[0][2]) ? 1000 : 1))
  if (masses.length > 1) return ''
  const measure = text.match(/(\d+(?:\.\d+)?)\s*(tablespoons?|tbsp|teaspoons?|tsp|slices?|milliliters?|ml)\b/)
  if (measure) {
    const unit = /^(table|tbsp)/.test(measure[2]) ? 'tablespoon' : /^(tea|tsp)/.test(measure[2]) ? 'teaspoon' : /^slice/.test(measure[2]) ? 'slice' : 'milliliter'
    return food?.units[unit] ? String(Number(measure[1]) * food.units[unit]) : ''
  }
  const count = text.match(/\b(\d+(?:\.\d+)?)\b/)
  return count && food?.units.item ? String(Number(count[1]) * food.units.item) : ''
}

function mentions(text, foods) {
  const matches = []
  for (const food of foods) {
    for (const phrase of [food.name, ...food.aliases].map(normalizeSpeech)) {
      for (const match of text.matchAll(phrasePattern(phrase))) {
        matches.push({ family: food.family, phrase, start: match.index, end: match.index + phrase.length })
      }
    }
  }
  const selected = []
  for (const match of matches.sort((a, b) => b.phrase.length - a.phrase.length || a.start - b.start)) {
    const overlap = selected.find(other => match.start < other.end && match.end > other.start)
    if (!overlap) selected.push({ ...match, families: [match.family] })
    else if (match.start === overlap.start && match.end === overlap.end && !overlap.families.includes(match.family)) overlap.families.push(match.family)
  }
  return selected.sort((a, b) => a.start - b.start)
}

function linkedQuantity(clause, match) {
  const before = clause.slice(0, match.start)
  const after = clause.slice(match.end)
  return /\b\d+(?:\.\d+)?(?:\s*(?:grams?|g|kilograms?|kg|tablespoons?|teaspoons?|tbsp|tsp|slices?|pieces?|large|medium|small|of))*\s*$/.test(before)
    || /^\s*(?:(?:approximately|approx|about|around)\s+)?\d+(?:\.\d+)?\b/.test(after)
}

function foodClauses(clause, found) {
  const amounts = [...clause.matchAll(/\d+(?:\.\d+)?/g)]
  if (amounts.length === 1 && amounts[0].index >= found.at(-1).end) return null
  const clauses = []
  let start = 0
  for (let index = 0; index < found.length - 1; index++) {
    const current = found[index]
    const next = found[index + 1]
    const gap = clause.slice(current.end, next.start)
    if (meaningful(gap)) return null
    const quantities = [...gap.matchAll(/\d+(?:\.\d+)?/g)]
    let end = next.start
    // A second amount, or an amount after an already quantified food, starts the next food.
    if (quantities.length > 1 || quantities.length && /\d/.test(clause.slice(start, current.start))) {
      end = current.end + quantities.at(-1).index
    } else if (!quantities.length) {
      const preparation = gap.match(/\b(raw|dry|cooked|prepared|roasted|baked|boiled|fried|grilled)\s*$/)
      if (preparation) end = current.end + preparation.index
    }
    clauses.push(clause.slice(start, end))
    start = end
  }
  clauses.push(clause.slice(start))
  return clauses
}

export function parseFoods(text, foods) {
  const rows = []
  for (const clause of normalizeSpeech(text.replace(/\n/g, ',')).split(/[,;+]|\band\b|\bwith\b/).filter(Boolean)) {
    const found = mentions(clause.replace(/\bno (?:added )?(?:oil|fat|butter)\b/g, match => ' '.repeat(match.length)), foods)
    if (found.length > 1) {
      const clauses = foodClauses(clause, found)
      if (clauses) {
        rows.push(...clauses.flatMap(part => parseFoods(part, foods)))
        continue
      }
      const separated = parseFoods(found.map(match => match.phrase).join(' and '), foods)
      rows.push(...separated.map(row => ({ ...row, grams: '', hasQuantity: /\d/.test(clause), issue: 'Several foods were heard together. Confirm each food and its grams.' })))
      const remainder = found.reduce((value, match) => value.replace(phrasePattern(match.phrase), ''), clause)
      if (meaningful(remainder)) rows.push(...parseFoods(meaningful(remainder), foods))
      continue
    }
    if (!found.length) {
      const label = meaningful(clause)
      if (label || /\d/.test(clause)) rows.push({
        label: label || clause.trim(), food: null, family: '', options: [], grams: quantity(clause),
        weightKind: 'edible', yieldPercent: '50', needsOil: false, oilGrams: '0',
        quantityOnly: !label, issue: 'Choose a matching food below.',
      })
      continue
    }
    const match = found[0]
    let options = foods.filter(food => match.families.includes(food.family) && [food.name, ...food.aliases].map(normalizeSpeech).includes(match.phrase))
    const preparation = /\b(raw|dry)\b/.test(clause) ? 'raw' : /\b(deli|smoked)\b/.test(clause) ? 'as-served' : /\b(cooked|prepared|roasted|baked|boiled|fried|grilled)\b/.test(clause) ? 'cooked' : null
    if (preparation) options = options.filter(food => food.preparation === preparation)
    const hasMass = [...clause.matchAll(massPattern)].length > 0
    const eggCooking = match.families.length === 1 && match.family === 'egg' && /\b(omelettes?|omelets?|scrambled|fried)\b/.test(clause)
    let food = options.length === 1 ? options[0] : null
    if (!hasMass && linkedQuantity(clause, match) && match.families.length === 1 && match.family === 'egg' && (!preparation || eggCooking)) {
      const rawOptions = (eggCooking ? foods.filter(item => item.family === 'egg') : options).filter(item => item.preparation === 'raw')
      food = rawOptions.length === 1 ? rawOptions[0] : null
    }
    const family = food?.family || (match.families.length === 1 ? match.family : '')
    const isFish = options.some(item => item.isFish)
    const needsOil = !/\bno (?:added )?(?:oil|fat|butter)\b/.test(clause)
      && (eggCooking || /\bfried\b/.test(clause) && (isFish || match.families.some(value => ['chicken', 'turkey', 'veal', 'pork', 'beef'].includes(value))))
    const sameUnits = options.length > 0 && options.every(item => JSON.stringify(item.units) === JSON.stringify(options[0].units))
    const grams = quantity(clause, food || (sameUnits ? options[0] : undefined))
    const measureName = clause.match(/\b(tablespoons?|teaspoons?|tbsp|tsp|slices?|pieces?)\b/)?.[0]
    rows.push({
      label: match.phrase, family, food, options, grams, hasQuantity: /\d/.test(clause),
      quantityNote: grams && !hasMass ? `Estimated ${clause.match(/\d+(?:\.\d+)?/)[0]} ${measureName ? `${measureName} of ` : ''}${match.phrase}: ${grams} g. Adjust if your portion differs.` : '',
      isFish, weightKind: isFish ? /\bwhole\b/.test(clause) ? 'whole' : /\b(fillets?|edible)\b/.test(clause) ? 'edible' : '' : 'edible',
      yieldPercent: '50', needsOil, oilGrams: needsOil ? '' : '0', cookingFat: foods.find(item => item.id === 'sunflower'),
      issue: food ? '' : 'Confirm the food type and raw/cooked weight.',
    })
    const unknown = meaningful(clause.replace(phrasePattern(match.phrase), ''))
    if (unknown) {
      if (!linkedQuantity(clause, match)) {
        rows[rows.length - 1].grams = ''
        rows[rows.length - 1].quantityNote = ''
      }
      rows.push({
      label: unknown, food: null, family: '', options: [], grams: '',
      weightKind: 'edible', yieldPercent: '50', needsOil: false, oilGrams: '0', issue: 'This part did not match a food.',
      })
    }
  }
  return rows
}

export function findMeals(text, meals, foods = []) {
  const normalized = normalizeSpeech(text)
  const matches = []
  for (const meal of meals) {
    const ordinaryFood = foods.some(food => [food.name, ...food.aliases].map(normalizeSpeech).includes(normalizeSpeech(meal.name)))
    if (ordinaryFood && !/\b(my|usual|default)\b/.test(normalized)) continue
    const aliases = [meal.name, ...(recipeAliases[meal.id?.replace(/^seed-/, '')] || []), ...(meal.voiceAliases || [])]
    const matching = aliases.map(normalizeSpeech).map(phrase => ({ phrase, index: normalized.search(phrasePattern(phrase)) }))
      .filter(match => match.index >= 0).sort((a, b) => b.phrase.length - a.phrase.length)[0]
    if (!matching) continue
    const count = normalized.slice(0, matching.index).match(/(\d+(?:\.\d+)?)\s*(?:a\s+)?(?:(?:servings?|portions?)\s*(?:of\s*)?)?$/)
    matches.push({ meal, ...matching, multiplier: count ? Number(count[1]) : 1, amountHandled: Boolean(count) })
  }
  const longest = Math.max(0, ...matches.map(match => match.phrase.length))
  return matches.filter(match => match.phrase.length === longest)
}

export function ingredientRow(ingredient, foods) {
  const food = { ...foods.find(item => item.id === ingredient.id), ...ingredient }
  return {
    label: ingredient.name, food, family: food.family || food.id, options: [],
    grams: String(ingredient.wholeGrams || ingredient.grams), isFish: Boolean(food.isFish),
    weightKind: ingredient.wholeGrams ? 'whole' : 'edible', yieldPercent: String((ingredient.edibleYield || 0.5) * 100),
    needsOil: false, oilGrams: '0',
  }
}

export function reviewRecipe(match, text, foods) {
  const normalized = normalizeSpeech(text)
  let remaining = (normalized.slice(0, match.index) + ' ' + normalized.slice(match.index + match.phrase.length))
    .replace(/\b(?:all the other stuff|all the usual ingredients|all the usual sides|the usual ingredients|the usual sides)\b/g, '')
  const meal = portionMeal(match.meal, match.multiplier)
  if (meal.type === 'quick') {
    const parsed = parseFoods(remaining, foods)
    return { name: meal.name, quick: meal, rows: parsed.filter(row => !row.quantityOnly), quantityNeedsReview: parsed.some(row => row.quantityOnly) && !match.amountHandled }
  }
  const spokenFoods = remaining
  const omittedFamilies = new Set()
  if (/\b(?:no|without) (?:added )?(?:oil|fat)\b/.test(normalized)) {
    omittedFamilies.add('oil')
    omittedFamilies.add('sunflower')
  }
  if (/\b(?:no|without) (?:added )?fat\b/.test(normalized)) omittedFamilies.add('butter')
  for (const food of foods) {
    for (const phrase of [food.name, ...food.aliases].map(normalizeSpeech)) {
      const omission = new RegExp(`\\b(?:no|without)\\s+(?:(?:added|any|the)\\s+)?${escape(phrase)}\\b`, 'g')
      if (omission.test(spokenFoods)) omittedFamilies.add(food.family)
      remaining = remaining.replace(omission, ' ')
    }
  }
  remaining = remaining.replace(/\b(?:no|without) (?:added )?(?:oil|fat)\b/g, '')
  const parsed = parseFoods(remaining, foods)
  const extras = parsed.filter(row => !row.quantityOnly)
  const rows = meal.ingredients.filter(ingredient => ingredient.grams > 0).map(ingredient => ingredientRow(ingredient, foods))
    .filter(row => !omittedFamilies.has(row.family))
  for (const extra of extras) {
    const indices = rows.map((row, index) => row.family === extra.family ? index : -1).filter(index => index >= 0)
    if (extra.family && indices.length === 1) {
      const original = rows[indices[0]]
      const useSnapshot = extra.food?.id === original.food.id || !extra.food && extra.options.some(food => food.id === original.food.id)
      rows[indices[0]] = {
        ...extra,
        ...(useSnapshot ? { food: original.food, yieldPercent: original.yieldPercent, issue: extra.grams || !extra.hasQuantity ? '' : extra.issue } : {}),
        ...(!extra.hasQuantity && useSnapshot ? { grams: original.grams } : {}),
      }
    }
    else rows.push(extra)
  }
  return { name: meal.name, sourceId: meal.id, tag: meal.tag, note: meal.note, rows, quantityNeedsReview: parsed.some(row => row.quantityOnly) && !match.amountHandled }
}

export function reviewMeal(rows, name) {
  if (!name.trim()) throw new Error('Give this meal a name.')
  if (!rows.length) throw new Error('Add at least one food.')
  const ingredients = rows.flatMap(row => {
    if (!row.food) throw new Error(`Choose a food/preparation for ${row.label || 'each ingredient'}.`)
    const grams = Number(row.grams)
    if (row.grams === '' || !Number.isFinite(grams) || grams <= 0) throw new Error(`Enter grams for ${row.food.name}.`)
    if (row.isFish && !row.weightKind) throw new Error(`Confirm whole-fish or edible weight for ${row.food.name}.`)
    const whole = row.weightKind === 'whole'
    const edibleYield = Number(row.yieldPercent) / 100
    if (whole && (!Number.isFinite(edibleYield) || edibleYield <= 0 || edibleYield > 1)) throw new Error('Edible fish yield must be between 1% and 100%.')
    const { wholeGrams: _wholeGrams, edibleYield: _edibleYield, grams: _grams, ...food } = row.food
    const result = [{ ...food, grams: whole ? grams * edibleYield : grams, ...(whole ? { wholeGrams: grams, edibleYield } : {}) }]
    if (row.needsOil) {
      const oil = Number(row.oilGrams)
      if (row.oilGrams === '' || !Number.isFinite(oil) || oil < 0) throw new Error('Confirm absorbed/added fat grams, or enter 0 if already included.')
      if (!row.cookingFat) throw new Error('Choose the added cooking fat.')
      if (oil > 0) result.push({ ...row.cookingFat, grams: oil })
    }
    return result
  })
  if (ingredients.length > 60) throw new Error('Please split this into smaller meals (maximum 60 ingredients).')
  const meal = { name: name.trim(), emoji: '🎙️', type: 'recipe', servings: 1, ingredients, estimated: true, favorite: false, tag: 'home', note: 'Reviewed food-library estimates. Preparation, edible weights, and added fats are recorded with each ingredient.' }
  nutrition(meal)
  return meal
}
