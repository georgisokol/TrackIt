import { INGREDIENTS } from './meals'

const metadata = {
  egg: ['egg', ['egg', 'eggs'], 'raw', { item: 50 }],
  parmesan: ['parmesan', ['parmesan', 'parmigiano', 'parm'], 'as-served'],
  tomato: ['tomato', ['cherry tomatoes', 'cherry tomato', 'tomatoes', 'tomato'], 'raw', { item: 15 }],
  prosciutto: ['prosciutto', ['prosciutto', 'prosciuto'], 'as-served', { slice: 10 }],
  bread: ['bread', ['sourdough bread', 'sourdough', 'bread', 'toast'], 'as-served', { slice: 40 }],
  sheep: ['sheep', ['sheep cheese', 'white sheep cheese'], 'as-served'],
  oil: ['oil', ['olive oil'], 'as-served', { tablespoon: 13.5, teaspoon: 4.5 }],
  sunflower: ['sunflower', ['sunflower oil', 'cooking oil', 'oil'], 'as-served', { tablespoon: 13.5, teaspoon: 4.5 }],
  butter: ['butter', ['butter'], 'as-served', { tablespoon: 14 }],
  bacon: ['bacon', ['bacon'], 'raw', { slice: 15 }],
  avocado: ['avocado', ['avocado', 'avocados'], 'raw', { item: 200 }],
  onion: ['onion', ['onion', 'onions'], 'raw'],
  lemon: ['lemon', ['lemon juice'], 'as-served'],
  chia: ['chia', ['chia seeds', 'chia'], 'as-served'],
  peanut: ['peanut', ['peanut butter'], 'as-served', { tablespoon: 16 }],
  almond: ['almond', ['almond butter'], 'as-served', { tablespoon: 16 }],
  hazelnut: ['hazelnut', ['hazelnut butter'], 'as-served', { tablespoon: 16 }],
  berries: ['berries', ['mixed berries', 'berries'], 'raw'],
  cashew: ['cashew', ['cashew milk'], 'as-served', { milliliter: 1 }],
  honey: ['honey', ['honey', 'agave'], 'as-served', { teaspoon: 7, tablespoon: 21 }],
  banana: ['banana', ['banana', 'bananas'], 'raw', { item: 120 }],
  yogurt: ['yogurt', ['greek yogurt', 'greek yoghurt', 'yogurt', 'yoghurt'], 'as-served'],
  walnut: ['walnut', ['walnuts', 'walnut'], 'as-served', { item: 4 }],
  chicken: ['chicken', ['chicken breast', 'chicken'], 'raw'],
  cookedChicken: ['chicken', ['chicken breast', 'chicken'], 'cooked'],
  veal: ['veal', ['veal'], 'raw'],
  porkchop: ['pork', ['pork chop', 'pork chops', 'pork'], 'raw'],
  porkneck: ['pork', ['pork neck', 'pork'], 'raw'],
  bass: ['bass', ['sea bass', 'sea brass', 'seabass'], 'raw'],
  bream: ['bream', ['sea bream', 'seabream'], 'raw'],
  trout: ['trout', ['trout'], 'raw'],
  potato: ['potato', ['potatoes', 'potato', 'patatoes'], 'raw'],
  leaves: ['leaves', ['salad leaves', 'baby leaves', 'mixed leaves', 'salad'], 'raw'],
  rice: ['rice', ['rice'], 'cooked'],
  tuna: ['tuna', ['canned tuna', 'tuna', 'rio mare'], 'as-served'],
  pasta: ['pasta', ['pasta', 'spaghetti'], 'raw'],
  mayo: ['mayo', ['mayonnaise', 'mayo'], 'as-served'],
  chocolate: ['chocolate', ['dark chocolate', 'chocolate'], 'as-served'],
}
const fishFamilies = new Set(['bass', 'bream', 'trout', 'salmon'])

function extra(id, family, name, kcalPer100, proteinPer100, preparation, aliases, note = '') {
  return {
    id, family, name, kcalPer100, proteinPer100, preparation, aliases, units: {},
    isFish: fishFamilies.has(family), estimated: true,
    basis: `${preparation} edible grams${note ? `; ${note}` : ''}`,
    source: 'Generic nutrition estimate, not a verified serving or brand. Reference: USDA FoodData Central https://fdc.nal.usda.gov/. Check your package and preparation.',
  }
}

function cooked(id, name, yieldFraction = 0.8) {
  const original = INGREDIENTS.find(item => item.id === id)
  return extra(`${id}-cooked`, metadata[id][0], name, Math.round(original.kcalPer100 / yieldFraction * 10) / 10,
    Math.round(original.proteinPer100 / yieldFraction * 10) / 10, 'cooked', metadata[id][1],
    `estimated from raw default with ${Math.round((1 - yieldFraction) * 100)}% cooking weight loss; excludes added fat`)
}

export const FOODS = [
  ...INGREDIENTS.map(item => {
    const [family, aliases, preparation, units = {}] = metadata[item.id]
    return {
      ...item, family, aliases, preparation, units, isFish: fishFamilies.has(family),
      name: `${item.name}${['raw', 'cooked'].includes(preparation) ? ` (${preparation === 'raw' && item.id === 'pasta' ? 'dry' : preparation})` : ''}`,
      basis: preparation === 'as-served' && item.basis === 'raw edible grams' ? 'as-served edible grams' : item.basis,
    }
  }),
  extra('salmon', 'salmon', 'Salmon (raw)', 208, 20.4, 'raw', ['salmon']),
  extra('salmon-cooked', 'salmon', 'Salmon (cooked, no added fat)', 206, 22.1, 'cooked', ['salmon']),
  cooked('bass', 'Sea bass (cooked, no added fat)'),
  cooked('bream', 'Sea bream (cooked, no added fat)'),
  cooked('trout', 'Trout (cooked, no added fat)'),
  extra('turkey', 'turkey', 'Turkey breast (raw)', 114, 23.7, 'raw', ['turkey breast', 'turkey']),
  extra('turkey-cooked', 'turkey', 'Turkey breast (roasted)', 147, 30.1, 'cooked', ['turkey breast', 'turkey']),
  extra('turkey-deli', 'turkey', 'Turkey slices (deli)', 104, 17, 'as-served', ['deli turkey', 'turkey slices', 'turkey'], 'brand estimate; use package label'),
  cooked('veal', 'Veal (cooked, lean cut estimate)', 0.75),
  cooked('porkchop', 'Pork chop (cooked, edible meat)', 0.75),
  cooked('porkneck', 'Pork neck (cooked, cut estimate)', 0.75),
  extra('beef', 'beef', 'Beef (raw, lean cut estimate)', 176, 20, 'raw', ['beef', 'steak']),
  extra('beef-cooked', 'beef', 'Beef (cooked, lean cut estimate)', 250, 26, 'cooked', ['beef', 'steak'], 'cut and fat content vary; excludes added fat'),
  extra('potato-baked', 'potato', 'Potatoes (baked, no added fat)', 93, 2.5, 'cooked', ['baked potatoes', 'baked potato', 'potatoes', 'potato', 'patatoes']),
  extra('fries', 'fries', 'Fries (prepared, oil included)', 312, 3.4, 'cooked', ['french fries', 'fries', 'chips'], 'generic fried serving; oil already included'),
  extra('sweet-potato', 'sweet-potato', 'Sweet potato (raw)', 86, 1.6, 'raw', ['sweet potato', 'sweet potatoes', 'sweet patoto']),
  extra('sweet-potato-baked', 'sweet-potato', 'Sweet potato (baked, no added fat)', 90, 2, 'cooked', ['sweet potato', 'sweet potatoes', 'sweet patoto']),
  extra('carrot', 'carrot', 'Carrots (raw)', 41, 0.9, 'raw', ['carrot', 'carrots']),
  extra('carrot-cooked', 'carrot', 'Carrots (cooked, no added fat)', 35, 0.8, 'cooked', ['carrot', 'carrots']),
  extra('onion-cooked', 'onion', 'Onions (cooked, no added fat)', 44, 1.4, 'cooked', ['onion', 'onions']),
  extra('rice-dry', 'rice', 'Rice (dry)', 365, 7.1, 'raw', ['rice', 'dry rice']),
  extra('pasta-cooked', 'pasta', 'Pasta (cooked)', 158, 5.8, 'cooked', ['pasta', 'spaghetti']),
  { ...extra('egg-boiled', 'egg', 'Egg (boiled)', 155, 12.6, 'cooked', ['egg', 'eggs', 'boiled egg', 'boiled eggs']), units: { item: 50 } },
]

export function foodLibrary(customIngredients = []) {
  const foods = new Map(FOODS.map(item => [item.id, item]))
  for (const custom of customIngredients) {
    foods.set(custom.id, {
      family: custom.id, aliases: [], preparation: 'as-served', units: {}, isFish: false,
      ...foods.get(custom.id), ...custom,
    })
  }
  return [...foods.values()].sort((a, b) => a.name.localeCompare(b.name))
}
