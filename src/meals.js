const source = 'Generic nutrition estimate; check your package label. Reference: USDA FoodData Central (fdc.nal.usda.gov).'

function food(id, name, kcalPer100, proteinPer100, basis = 'raw edible grams') {
  return { id, name, kcalPer100, proteinPer100, basis, source, estimated: true }
}

export const INGREDIENTS = [
  food('egg', 'Whole egg', 143, 12.6, 'raw edible; 1 large egg ≈ 50 g'),
  food('parmesan', 'Parmesan', 431, 38),
  food('tomato', 'Cherry tomatoes', 18, 0.9, 'raw; 1 cherry tomato ≈ 15 g'),
  food('prosciutto', 'Prosciutto', 270, 26, 'as served; 1 slice ≈ 10 g'),
  food('bread', 'Sourdough bread', 260, 9, 'as served; 1 slice ≈ 40 g'),
  food('sheep', 'White sheep cheese', 280, 16, 'as served; brand estimate'),
  food('oil', 'Olive oil', 884, 0, 'consumed oil; 1 tbsp ≈ 13.5 g'),
  food('butter', 'Butter', 717, 0.9),
  food('bacon', 'Bacon', 417, 13, 'raw; 1 slice ≈ 15 g; fat counted once'),
  food('avocado', 'Avocado', 160, 2, 'edible flesh; half ≈ 100 g'),
  food('onion', 'Onion', 40, 1.1),
  food('lemon', 'Lemon juice', 22, 0.4),
  food('chia', 'Chia seeds', 486, 16.5),
  food('peanut', 'Peanut butter', 588, 25, 'as served; 1 tbsp ≈ 16 g'),
  food('almond', 'Almond butter', 614, 21),
  food('hazelnut', 'Hazelnut butter', 628, 15, 'unsweetened estimate'),
  food('berries', 'Mixed berries', 50, 0.7),
  food('cashew', 'Cashew milk', 25, 0.5, 'unsweetened estimate; grams ≈ ml'),
  food('honey', 'Honey / agave', 304, 0, '1 tsp ≈ 7 g'),
  food('banana', 'Banana', 89, 1.1, 'edible flesh; 1 medium ≈ 120 g'),
  food('yogurt', 'Greek yogurt 2%', 73, 10, 'brand estimate'),
  food('walnut', 'Walnuts', 654, 15.2, 'edible kernels; 6 whole ≈ 24 g'),
  food('chicken', 'Chicken breast', 120, 22.5),
  food('cookedChicken', 'Chicken breast, cooked', 165, 31, 'cooked edible grams'),
  food('veal', 'Veal', 172, 20, 'raw edible; cut estimate'),
  food('porkchop', 'Pork chop', 196, 22, 'raw edible; remove bone weight'),
  food('porkneck', 'Pork neck', 263, 17, 'raw edible; cut estimate'),
  food('bass', 'Sea bass', 97, 18.4),
  food('bream', 'Sea bream', 125, 20.5),
  food('trout', 'Trout', 148, 20.5),
  food('sunflower', 'Sunflower oil', 884, 0, 'estimated absorbed oil'),
  food('potato', 'Potatoes', 77, 2, 'raw ingredient weight before baking'),
  food('leaves', 'Mixed salad leaves', 20, 2),
  food('rice', 'Rice, cooked', 130, 2.7, 'COOKED grams, not dry rice'),
  food('tuna', 'Tuna in oil, drained', 198, 29, 'drained edible fish; 160 g can ≈ 112 g drained'),
  food('pasta', 'Pasta, dry', 371, 13, 'DRY ingredient weight'),
  food('mayo', 'Mayonnaise', 680, 1),
  food('chocolate', 'Dark chocolate', 600, 7.8, 'as served; brand estimate'),
]

const byId = Object.fromEntries(INGREDIENTS.map(item => [item.id, item]))
const ingredient = (id, grams, extra = {}) => ({ ...byId[id], grams, ...extra })
const recipe = (id, name, emoji, ingredients, note = '', tag = 'home', servings = 1) => ({
  id, name, emoji, type: 'recipe', servings, ingredients, note, tag, estimated: true, favorite: false,
})
const plate = () => [ingredient('egg', 200), ingredient('parmesan', 20), ingredient('tomato', 90), ingredient('prosciutto', 40), ingredient('bread', 80), ingredient('sheep', 50)]
const sides = () => [ingredient('potato', 400), ingredient('leaves', 200), ingredient('oil', 27)]
const eggNote = '4 large eggs; all listed sides included. Slice/cheese values are editable estimates.'
const fish = (id, name, grams, fried = false) => recipe(
  id, name, '🐟',
  [ingredient(id, grams * 0.5, { wholeGrams: grams, edibleYield: 0.5 }), ...sides(), ingredient(fried ? 'sunflower' : 'oil', fried ? 20 : 13.5)],
  `${grams} g whole raw fish; estimated 50% edible yield. Edit yield and consumed cooking oil. Includes potatoes and salad.`,
)

export const STARTER_MEALS = [
  recipe('boiled', 'Boiled egg plate', '🥚', plate(), eggNote),
  recipe('omelette', 'Omelette plate', '🍳', [...plate(), ingredient('oil', 27), ingredient('butter', 20)], `${eggNote} Includes 2 tbsp oil AND 20 g butter.`),
  recipe('fried', 'Fried egg plate', '🍳', [...plate(), ingredient('oil', 27), ingredient('butter', 20)], `${eggNote} Includes both cooking fats.`),
  recipe('scramble', 'Bacon & scrambled eggs', '🥓', [...plate().filter(item => item.id !== 'prosciutto'), ingredient('bacon', 75)], '4 eggs, 5 bacon slices instead of prosciutto, all other sides. No extra oil/butter; bacon fat counted once.'),
  recipe('avocado', 'Avocado egg toast', '🥑', [ingredient('egg', 200), ingredient('avocado', 100), ingredient('oil', 27), ingredient('lemon', 15), ingredient('onion', 30), ingredient('bread', 120)], '4 eggs, half avocado (~100 g edible), 3 bread slices.'),
  ...['peanut', 'almond', 'hazelnut'].map(id => recipe(
    `chia-${id}`, `VEGA chia · ${id}`, '🫐',
    [ingredient('chia', 30), ingredient(id, 32), ingredient('berries', 80), ingredient('cashew', 150), ingredient('honey', 10), ingredient('banana', 120)],
    'Not verified VEGA nutrition. Estimated 30 g chia, 2 tbsp nut butter, berries, cashew milk, sweetener, banana.', 'restaurant',
  )),
  recipe('yogurt', 'Yogurt, walnuts & banana', '🥣', [ingredient('yogurt', 200), ingredient('walnut', 24), ingredient('honey', 7), ingredient('banana', 120)], '200 g yogurt at 2%, 6 whole walnut kernels, 1 tsp honey, banana.'),
  recipe('toast', 'Peanut butter banana toast', '🍌', [ingredient('bread', 80), ingredient('peanut', 32), ingredient('banana', 120)], '2 sourdough slices, 2 tbsp peanut butter, banana.'),
  recipe('toto-salad', 'TOTO chicken salad', '🥗', [ingredient('cookedChicken', 150), ingredient('parmesan', 20), ingredient('leaves', 100), ingredient('tomato', 100), ingredient('oil', 47.25), ingredient('bread', 40)], 'Illustrative portion, not restaurant nutrition: 150 g cooked chicken, 3.5 tbsp dressing oil, Parmesan, leaves and bruschetta. Oil alone is ~418 kcal.', 'restaurant'),
  recipe('toto-sandwich', 'TOTO chicken sandwich', '🥪', [ingredient('bread', 120), ingredient('cookedChicken', 150), ingredient('parmesan', 20), ingredient('mayo', 30), ingredient('oil', 5), ingredient('tomato', 50)], 'Illustrative ingredients and portions; not a verified TOTO item or calorie figure.', 'restaurant'),
  ...[['chicken', 'Chicken'], ['veal', 'Veal'], ['porkchop', 'Pork chop'], ['porkneck', 'Pork neck']].map(([id, name]) =>
    recipe(`plate-${id}`, `${name}, potatoes & salad`, '🍽️', [ingredient(id, 300), ...sides(), ingredient('oil', 13.5)], '300 g raw edible meat, 400 g raw potatoes, large salad with 2 tbsp oil. Extra 1 tbsp cooking oil is an editable estimate.')),
  fish('bass', 'Baked sea bass plate', 600),
  fish('bream', 'Baked sea bream plate', 600),
  fish('trout', 'Fried trout plate', 650, true),
  recipe('tava', 'Tava oriz', '🍚', [ingredient('chicken', 350), ingredient('rice', 550), ingredient('oil', 13.5), ingredient('onion', 40)], '350 g raw edible chicken + 550 g COOKED rice. Oil/onion quantities are estimates; skin/bones not included.'),
  recipe('tuna-salad', 'Rio Mare tuna salad', '🥗', [ingredient('tuna', 112), ingredient('leaves', 150), ingredient('oil', 27), ingredient('parmesan', 20)], 'One 160 g can estimated at 112 g drained fish. Parmesan 20 g is estimated. Added salad oil counted separately.'),
  recipe('lemoni', 'Lemoni tuna pasta', '🍝', [ingredient('pasta', 167), ingredient('oil', 54), ingredient('butter', 50), ingredient('parmesan', 100), ingredient('tuna', 224), ingredient('lemon', 30)], 'Full recipe makes TWO servings: ~167 g dry pasta, 4 tbsp oil, 50 g butter, 100 g Parmesan, two tuna cans. Default portion is HALF.', 'home', 2),
  recipe('dark', 'Dark chocolate', '🍫', [ingredient('chocolate', 30)], 'Default 30 g; check the wrapper for your brand.', 'dessert'),
  { id: 'cake', name: 'A slice of cake', emoji: '🍰', type: 'quick', kcal: 350, protein: null, tag: 'dessert', estimated: true, favorite: false, note: 'Generic slice estimate; update for the cake and size. Protein unknown.' },
  { id: 'bajadera', name: 'Bajadera', emoji: '🍬', type: 'quick', kcal: 300, protein: null, tag: 'dessert', estimated: true, favorite: false, note: 'User-suggested 300 kcal example, not verified package nutrition. Edit for your portion.' },
]

export const SEED_VERSION = 1
