import { useState } from 'react'
import { Pencil, Plus, Search } from 'lucide-react'
import { nutrition, rounded } from './domain'
import { Button, ErrorMessage, Field } from './components'

export function FoodLibrary({ foods, onSelect, onEdit }) {
  const [search, setSearch] = useState('')
  const filtered = foods.filter(food => `${food.name} ${food.aliases.join(' ')}`.toLowerCase().includes(search.toLowerCase()))
  return <>
    <label className="search"><Search size={18} /><input aria-label="Search foods" placeholder="Turkey, fries, salmon..." value={search} onChange={e => setSearch(e.target.value)} /></label>
    <p className="recipe-note">Per 100 g, with preparation and edible weight noted. Generic estimates are editable. Cooked meat/fish and baked vegetables exclude added fat unless stated.</p>
    <div className="food-list">{filtered.map(food => <div className="meal-row" key={food.id}>
      <button type="button" className="meal-select" onClick={() => onSelect(food)}><span className="meal-info"><strong>{food.name}</strong><small>{rounded(food.kcalPer100)} kcal · {food.proteinPer100 == null ? 'protein unknown' : `${rounded(food.proteinPer100)} g protein`} / 100 g</small><small>{food.basis}</small></span></button>
      <Button className="icon-button" aria-label={`Edit ${food.name}`} onClick={() => onEdit(food)}><Pencil size={17} /></Button>
    </div>)}</div>
    {!filtered.length && <p className="muted small">No matching food. Add your own with its nutrition values.</p>}
    <Button className="secondary full-width" onClick={() => onEdit(null)}><Plus size={17} /> Add a food</Button>
  </>
}

export function FoodEditor({ food, onSave, onCancel }) {
  const [draft, setDraft] = useState({
    name: food?.name || '', kcalPer100: food?.kcalPer100 ?? '', proteinPer100: food?.proteinPer100 ?? '',
    preparation: food?.preparation || 'as-served', basis: food?.basis || 'as-served edible grams',
    isFish: food?.isFish || false,
    aliases: food?.aliases.join(', ') || '', source: food?.source || 'User-entered nutrition; check the package label.',
  })
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const change = (key, value) => setDraft(previous => ({ ...previous, [key]: value }))
  return <form onSubmit={event => {
    event.preventDefault()
    if (submitted) return
    try {
      if (!draft.name.trim()) throw new Error('Give this food a name.')
      if (draft.kcalPer100 === '') throw new Error('Enter calories per 100 g.')
      const id = food?.id || crypto.randomUUID()
      const saved = {
        ...food, ...draft, id, family: food?.family || id, units: food?.units || {}, isFish: draft.isFish,
        name: draft.name.trim(), aliases: draft.aliases.split(',').map(alias => alias.trim()).filter(Boolean),
        kcalPer100: Number(draft.kcalPer100), proteinPer100: draft.proteinPer100 === '' ? null : Number(draft.proteinPer100), estimated: true,
      }
      nutrition({ type: 'recipe', servings: 1, ingredients: [{ ...saved, grams: 100 }] })
      onSave(saved)
      setSubmitted(true)
    } catch (exception) { setError(exception.message) }
  }}>
    <Field label="Food name" required maxLength={120} value={draft.name} onChange={e => change('name', e.target.value)} />
    <div className="form-grid">
      <Field label="Calories per 100 g" type="number" inputMode="decimal" min="0" step="0.1" required value={draft.kcalPer100} onChange={e => change('kcalPer100', e.target.value)} />
      <Field label="Protein per 100 g" type="number" inputMode="decimal" min="0" step="0.1" value={draft.proteinPer100} onChange={e => change('proteinPer100', e.target.value)} />
    </div>
    <Field label="Preparation" value={draft.preparation} onChange={e => change('preparation', e.target.value)}><option value="raw">Raw / dry</option><option value="cooked">Cooked</option><option value="as-served">As served / packaged</option></Field>
    <label className="checkbox"><input type="checkbox" checked={draft.isFish} onChange={e => change('isFish', e.target.checked)} /> Fish: ask whether the weight is whole fish or an edible portion</label>
    <Field label="Weight basis / assumptions" required maxLength={300} value={draft.basis} onChange={e => change('basis', e.target.value)} />
    <Field label="Voice names / aliases" maxLength={500} value={draft.aliases} hint="Separate alternative names with commas." onChange={e => change('aliases', e.target.value)} />
    <Field label="Nutrition source / notes" maxLength={1000} value={draft.source} onChange={e => change('source', e.target.value)} />
    <p className="muted small">Private to your account. Saved recipes and past logs keep their original nutrition snapshots.</p>
    <ErrorMessage>{error}</ErrorMessage>
    <div className="form-actions"><Button className="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={submitted}>Save food</Button></div>
  </form>
}
