import { useState } from 'react'
import { Check, Plus, Search, Star, Trash2 } from 'lucide-react'
import { nutrition, portionMeal, rounded } from './domain'
import { FOODS, foodLibrary } from './foods'
import { Button, Empty, ErrorMessage, Field } from './components'

export function MealPicker({ meals, entries, onSelect, onCreate, onFavorite }) {
  const [search, setSearch] = useState('')
  const [tag, setTag] = useState('all')
  const counts = Object.fromEntries(meals.map(meal => [meal.id, entries.filter(entry => entry.meal.id === meal.id).length]))
  const filtered = meals.filter(meal => (tag === 'all' || meal.tag === tag) && `${meal.name} ${meal.note}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || counts[b.id] - counts[a.id] || a.name.localeCompare(b.name))
  return <>
    <label className="search"><Search size={18} /><input autoComplete="off" aria-label="Search meals" placeholder="Find something delicious..." value={search} onChange={e => setSearch(e.target.value)} /></label>
    <div className="chips">{[['all', 'Everything'], ['home', 'Homemade'], ['restaurant', 'Out & about'], ['dessert', 'Sweet treats']].map(([key, label]) =>
      <Button key={key} className={`chip ${tag === key ? 'active' : ''}`} onClick={() => setTag(key)}>{label}</Button>)}</div>
    <div className="meal-list">
      {filtered.map(meal => {
        const value = nutrition(meal)
        return <div className={`meal-row ${meal.tag === 'dessert' ? 'sweet' : ''}`} key={meal.id}>
          <button type="button" className="meal-select" onClick={() => onSelect(meal)}>
            <span className="meal-emoji" aria-hidden="true">{meal.emoji || '🍽️'}</span>
            <span className="meal-info"><strong>{meal.name}</strong><small>{rounded(value.kcal)} kcal · {value.proteinComplete ? `${rounded(value.protein)} g protein` : 'protein unknown'}{meal.estimated ? ' · est.' : ''}</small></span>
          </button>
          <Button className="icon-button favorite" aria-label={`${meal.favorite ? 'Unfavorite' : 'Favorite'} ${meal.name}`} onClick={() => onFavorite({ ...meal, favorite: !meal.favorite })}><Star size={18} fill={meal.favorite ? 'currentColor' : 'none'} /></Button>
        </div>
      })}
      {!filtered.length && <Empty title="Nothing here yet">Try a different search or create your own meal.</Empty>}
    </div>
    <Button className="secondary full-width" onClick={onCreate}><Plus size={18} /> Create a custom meal</Button>
    <p className="muted small">Any meal, any time of day. Estimates are editable.</p>
  </>
}

export function PortionForm({ source, initialDate, initialSlot, entryId, today, needsHistoricalTarget, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => portionMeal(source))
  const [multiplier, setMultiplier] = useState(1)
  const [date, setDate] = useState(initialDate)
  const [slot, setSlot] = useState(initialSlot)
  const [historicalTarget, setHistoricalTarget] = useState('')
  const [saveToLibrary, setSaveToLibrary] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  let value
  try { value = nutrition(draft) } catch (exception) { value = { error: exception.message } }
  const editIngredient = (index, update) => setDraft(previous => ({
    ...previous, ingredients: previous.ingredients.map((ingredient, i) => i === index ? { ...ingredient, ...update } : ingredient),
  }))
  const applyMultiplier = next => {
    try { setDraft(previous => portionMeal(previous, next / multiplier)); setMultiplier(next) }
    catch (exception) { setError(exception.message) }
  }
  const save = event => {
    event.preventDefault()
    if (submitted) return
    try {
      if (date > today) throw new Error('Choose today or a past date.')
      if (value.error) throw new Error(value.error)
      const meal = draft.type === 'recipe'
        ? { ...draft, ingredients: draft.ingredients.map(item => ({ ...item, grams: Number(item.grams) })) }
        : { ...draft, kcal: Number(draft.kcal), protein: draft.protein === '' || draft.protein == null ? null : Number(draft.protein) }
      onSave({ meal, slot, date, id: entryId, historicalTarget, saveToLibrary })
      setSubmitted(true)
    } catch (exception) { setError(exception.message) }
  }
  return <form onSubmit={save}>
    <div className="portion-total"><span className="meal-emoji large" aria-hidden="true">{draft.emoji || '🍽️'}</span><div><strong>{value.error ? '—' : rounded(value.kcal)} <small>kcal</small></strong><p>{value.error ? 'Check the quantities below' : `${rounded(value.protein)} g protein${value.proteinComplete ? '' : ' (incomplete)'}`}</p></div><span className="estimate-badge">Estimate</span></div>
    {draft.note && <p className="recipe-note">{draft.note}</p>}
    <span className="field-label">How much did you have?</span>
    <div className="chips portion-chips">{[0.5, 1, 1.5, 2].map(amount => <Button key={amount} className={`chip ${multiplier === amount ? 'active' : ''}`} onClick={() => applyMultiplier(amount)}>{amount}×</Button>)}</div>
    {draft.type === 'recipe' ? <div className="ingredients">
      {draft.ingredients.map((ingredient, index) => <div className="ingredient-edit" key={`${ingredient.id}-${index}`}>
        <div><strong>{ingredient.name}</strong><small>{ingredient.basis}</small>
          {ingredient.wholeGrams && <div className="fish-yield">
            <label>Whole fish g <input aria-label={`${ingredient.name} whole weight`} type="number" min="0" step="1" value={ingredient.wholeGrams} onChange={e => {
              const wholeGrams = Number(e.target.value)
              editIngredient(index, { wholeGrams, grams: wholeGrams * ingredient.edibleYield })
            }} /></label>
            <label>Edible % <input aria-label={`${ingredient.name} edible yield`} type="number" min="1" max="100" value={Math.round(ingredient.edibleYield * 100)} onChange={e => {
              const edibleYield = Number(e.target.value) / 100
              editIngredient(index, { edibleYield, grams: ingredient.wholeGrams * edibleYield })
            }} /></label>
          </div>}
        </div>
        <label className="gram-input"><input aria-label={`${ingredient.name} grams`} type="number" min="0" step="0.1" required value={ingredient.grams} onChange={e => editIngredient(index, { grams: e.target.value, ...(ingredient.wholeGrams ? { edibleYield: Number(e.target.value) / ingredient.wholeGrams } : {}) })} /><span>g</span></label>
        <Button className="icon-button" aria-label={`Remove ${ingredient.name}`} onClick={() => editIngredient(index, { grams: 0 })}><Trash2 size={15} /></Button>
      </div>)}
    </div> : <div className="form-grid">
      <Field label="Calories for this portion" type="number" min="0" step="0.1" required value={draft.kcal} onChange={e => setDraft(previous => ({ ...previous, kcal: e.target.value }))} />
      <Field label="Protein (g), optional" type="number" min="0" step="0.1" value={draft.protein ?? ''} onChange={e => setDraft(previous => ({ ...previous, protein: e.target.value }))} />
    </div>}
    <details className="advanced"><summary>Date & meal slot</summary><div className="form-grid">
      <Field label="Date eaten" type="date" max={today} required value={date} onChange={e => setDate(e.target.value)} />
      <Field label="Meal slot" value={slot} onChange={e => setSlot(e.target.value)}>
        {['breakfast', 'lunch', 'dinner', 'snack'].map(item => <option key={item} value={item}>{item}</option>)}
      </Field>
    </div></details>
    {needsHistoricalTarget(date) && <Field label="Calorie target for this historical day" type="number" min="1" required value={historicalTarget} hint="No profile existed on this date. This target will be retained; maintenance is unknown." onChange={e => setHistoricalTarget(e.target.value)} />}
    <label className="checkbox"><input type="checkbox" checked={saveToLibrary} onChange={e => setSaveToLibrary(e.target.checked)} /> Save this portion as a new library meal</label>
    <ErrorMessage>{error || value.error}</ErrorMessage>
    <div className="form-actions"><Button className="secondary" onClick={onCancel}>Discard</Button><Button type="submit" disabled={submitted}><Check size={18} />{entryId ? 'Save changes' : 'Add to my day'}</Button></div>
    <p className="muted small">Portion changes won’t alter your default meal or previous logs.</p>
  </form>
}

export function MealEditor({ meal, customIngredients, onSave, onSaveIngredient, onCancel }) {
  const [draft, setDraft] = useState(meal ? structuredClone(meal) : {
    name: '', emoji: '🍽️', type: 'quick', kcal: '', protein: null, tag: 'home', note: '', estimated: true, favorite: false, servings: 1, ingredients: [],
  })
  const [ingredientId, setIngredientId] = useState(FOODS[0].id)
  const [voiceNames, setVoiceNames] = useState((meal?.voiceAliases || []).join(', '))
  const [custom, setCustom] = useState(null)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const ingredients = foodLibrary(customIngredients)
  const change = (key, value) => setDraft(previous => ({ ...previous, [key]: value }))
  const addIngredient = () => {
    const selected = ingredients.find(item => item.id === ingredientId)
    if (!selected) { setError('Choose an ingredient.'); return }
    change('ingredients', [...draft.ingredients, { ...selected, grams: 100 }])
  }
  const save = event => {
    event.preventDefault()
    if (submitted) return
    try {
      const value = draft.type === 'quick'
        ? { ...draft, kcal: Number(draft.kcal), protein: draft.protein === '' || draft.protein == null ? null : Number(draft.protein) }
        : { ...draft, servings: Number(draft.servings), ingredients: draft.ingredients.map(item => ({ ...item, grams: Number(item.grams) })) }
      if (value.type === 'recipe' && !value.ingredients.length) throw new Error('Add at least one ingredient.')
      nutrition(value)
      onSave({ ...value, voiceAliases: voiceNames.split(',').map(alias => alias.trim()).filter(Boolean) })
      setSubmitted(true)
    } catch (exception) { setError(exception.message) }
  }
  const createIngredient = () => {
    try {
      if (!custom.name.trim() || custom.kcalPer100 === '') throw new Error('Enter an ingredient name and calories per 100 g.')
      const ingredient = { ...custom, id: crypto.randomUUID(), kcalPer100: Number(custom.kcalPer100), proteinPer100: custom.proteinPer100 === '' ? null : Number(custom.proteinPer100), basis: 'custom grams; verify raw/cooked basis', source: 'User-entered nutrition', estimated: true }
      nutrition({ type: 'recipe', servings: 1, ingredients: [{ ...ingredient, grams: 100 }] })
      onSaveIngredient(ingredient)
      change('ingredients', [...draft.ingredients, { ...ingredient, grams: 100 }])
      setCustom(null)
    } catch (exception) { setError(exception.message) }
  }
  return <form onSubmit={save}>
    <div className="form-grid">
      <Field label="Meal name" required maxLength="120" value={draft.name} onChange={e => change('name', e.target.value)} />
      <Field label="Meal style" value={draft.tag} onChange={e => change('tag', e.target.value)}>
        <option value="home">Homemade</option><option value="restaurant">Restaurant / takeaway</option><option value="dessert">Sweet treat</option>
      </Field>
      <Field label="How to calculate it" value={draft.type} onChange={e => change('type', e.target.value)}>
        <option value="quick">Name + calories</option><option value="recipe">Build from ingredients</option>
      </Field>
      {draft.type === 'quick' ? <>
        <Field label="Calories per serving" required type="number" min="0" step="0.1" value={draft.kcal ?? ''} onChange={e => change('kcal', e.target.value)} />
        <Field label="Protein per serving (g), optional" type="number" min="0" step="0.1" value={draft.protein ?? ''} onChange={e => change('protein', e.target.value)} />
      </> : <Field label="Servings in the full recipe" required type="number" min="0.1" step="0.1" value={draft.servings} onChange={e => change('servings', e.target.value)} />}
    </div>
    {draft.type === 'recipe' && <>
      <div className="add-ingredient"><Field label="Add ingredient" value={ingredientId} onChange={e => setIngredientId(e.target.value)}>{ingredients.map(item => <option key={item.id} value={item.id}>{item.name} ({item.basis})</option>)}</Field><Button className="secondary" onClick={addIngredient}><Plus size={17} /> Add</Button></div>
      {draft.ingredients.map((ingredient, index) => <div className="ingredient-edit" key={`${ingredient.id}-${index}`}>
        <div><strong>{ingredient.name}</strong><small>{ingredient.basis}</small></div>
        <label className="gram-input"><input aria-label={`${ingredient.name} recipe grams`} type="number" required min="0" step="0.1" value={ingredient.grams} onChange={e => change('ingredients', draft.ingredients.map((item, i) => i === index ? { ...item, grams: e.target.value } : item))} /><span>g</span></label>
        <Button className="icon-button" aria-label={`Delete ${ingredient.name} ingredient`} onClick={() => change('ingredients', draft.ingredients.filter((_, i) => i !== index))}><Trash2 size={15} /></Button>
      </div>)}
      {!custom ? <Button className="text-button" onClick={() => setCustom({ name: '', kcalPer100: '', proteinPer100: '' })}><Plus size={16} /> Create a reusable ingredient</Button> : <div className="custom-ingredient">
        <Field label="Ingredient name" value={custom.name} onChange={e => setCustom({ ...custom, name: e.target.value })} />
        <div className="form-grid"><Field label="kcal per 100 g" type="number" min="0" value={custom.kcalPer100} onChange={e => setCustom({ ...custom, kcalPer100: e.target.value })} /><Field label="Protein per 100 g (optional)" type="number" min="0" value={custom.proteinPer100} onChange={e => setCustom({ ...custom, proteinPer100: e.target.value })} /></div>
        <Button className="secondary" onClick={createIngredient}>Save & add ingredient</Button>
      </div>}
    </>}
    <Field label="Notes / source / portion assumptions" value={draft.note} maxLength="1500" onChange={e => change('note', e.target.value)} />
    <Field label="Voice names for this meal" value={voiceNames} maxLength={500} hint="Optional alternate or misheard names, separated by commas." onChange={e => setVoiceNames(e.target.value)} />
    <ErrorMessage>{error}</ErrorMessage>
    <div className="form-actions"><Button className="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={submitted}>Save meal<Check size={18} /></Button></div>
  </form>
}
