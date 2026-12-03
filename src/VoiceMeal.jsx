import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Mic, Plus, Square, Trash2 } from 'lucide-react'
import { Button, ErrorMessage, Field } from './components'
import { nutrition, rounded } from './domain'
import { PortionForm } from './MealForms'
import { findMeals, ingredientRow, parseFoods, reviewMeal, reviewRecipe } from './voice'

const speechErrors = {
  'not-allowed': 'Microphone permission was denied. Allow it in browser settings, or use keyboard dictation below.',
  'service-not-allowed': 'This browser cannot use its speech service here. On iPhone, check Siri/Dictation settings or use keyboard dictation below.',
  'audio-capture': 'No microphone could be accessed. Check your device, or use keyboard dictation.',
  'no-speech': 'No speech was detected. Try again, or type your meal.',
  network: 'The speech service could not connect. Try online, or use keyboard dictation / typed text.',
  'language-not-supported': 'English recognition is unavailable on this browser. Use keyboard dictation or type your meal.',
}

export default function VoiceMeal({ foods, meals, initialFood, today, needsHistoricalTarget, onSave, onCancel }) {
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const [choices, setChoices] = useState(null)
  const [selectedRecipe, setSelectedRecipe] = useState('')
  const [draft, setDraft] = useState(() => initialFood ? { name: initialFood.name, rows: [ingredientRow({ ...initialFood, grams: 100 }, foods)] } : null)
  const recognition = useRef(null)
  const slot = text.match(/\b(breakfast|lunch|dinner|snack)\b/i)?.[1].toLowerCase() || 'lunch'

  useEffect(() => () => {
    if (!recognition.current) return
    recognition.current.onresult = null
    recognition.current.onerror = null
    recognition.current.onend = null
    recognition.current.abort()
  }, [])

  const start = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) {
      setError('Voice recognition is unavailable in this browser. Tap the text box and use your iPhone keyboard’s microphone, or type your meal.')
      return
    }
    setError('')
    try {
      recognition.current?.abort()
      const session = new Recognition()
      recognition.current = session
      session.lang = 'en-US'
      session.continuous = false
      session.interimResults = true
      const prefix = text.trim() ? `${text.trim()} ` : ''
      session.onresult = event => {
        if (recognition.current !== session) return
        setText(prefix + Array.from(event.results).map(result => result[0].transcript).join(' '))
      }
      session.onerror = event => {
        if (recognition.current !== session) return
        setListening(false)
        setError(speechErrors[event.error] || `Speech recognition failed (${event.error}). Try again or use keyboard dictation.`)
      }
      session.onend = () => { if (recognition.current === session) setListening(false) }
      session.start()
      setListening(true)
    } catch (exception) {
      setListening(false)
      setError(`Could not start the microphone: ${exception.message}. Use keyboard dictation or typed text.`)
    }
  }
  const stop = () => {
    try { recognition.current?.stop() }
    catch (exception) { setListening(false); setError(`Could not finish recording: ${exception.message}`) }
  }
  const spokenDraft = () => ({ name: 'My spoken meal', rows: parseFoods(text, foods) })
  const back = () => { setDraft(null); setChoices(null); setSelectedRecipe(''); setError('') }
  if (draft?.quick) return <>
    <Button className="text-button" onClick={back}><ArrowLeft size={16} /> Back to what I said</Button>
    <p className="recipe-note">This saved meal has total calories, not an ingredient breakdown.</p>
    <PortionForm source={draft.quick} initialDate={today} initialSlot={slot} today={today} needsHistoricalTarget={needsHistoricalTarget} onSave={onSave} onCancel={onCancel} />
  </>
  if (draft) return <FoodReview key={draft.sourceId || 'spoken'} foods={foods} draft={draft} initialSlot={slot} today={today} transcript={text} onSave={onSave} onCancel={onCancel} onBack={initialFood ? null : back} onUseSpoken={draft.sourceId ? () => setDraft(spokenDraft()) : null} />
  if (choices) {
    const match = choices.find(item => item.meal.id === selectedRecipe)
    const proposed = match ? reviewRecipe(match, text, foods) : null
    const quickHasExtras = proposed?.quick && (proposed.rows.length > 0 || proposed.quantityNeedsReview)
    return <>
      <p className="recipe-note">Select a saved recipe to review, or use only the foods you said.</p>
      <Field label="Saved recipe" value={selectedRecipe} onChange={e => setSelectedRecipe(e.target.value)}>
        <option value="">Choose your recipe</option>
        {choices.map(item => <option key={item.meal.id} value={item.meal.id}>{item.meal.name}</option>)}
      </Field>
      {match && <p className="muted small">{rounded(nutrition(match.meal).kcal)} kcal / default serving · editable estimate</p>}
      {quickHasExtras && <p className="warning">Additional foods/weights were heard. Log this calorie-only meal separately, or build the spoken foods below; nothing has been discarded or logged.</p>}
      <Button className="full-width" disabled={!proposed || quickHasExtras} onClick={() => setDraft(proposed)}>Review selected recipe</Button>
      <Button className="secondary full-width" onClick={() => setDraft(spokenDraft())}>Use only spoken foods</Button>
      <Button className="text-button" onClick={back}><ArrowLeft size={16} /> Edit what I said</Button>
    </>
  }
  return <>
    <div className="voice-intro"><p>Tell us what you ate, in English. Foods, quantities, and preparation are reviewed before anything is logged.</p>
      <Button className={`voice-mic ${listening ? 'listening' : ''}`} onClick={listening ? stop : start}>{listening ? <Square size={20} /> : <Mic size={20} />}{listening ? 'Stop listening' : 'Start microphone'}</Button>
      <p className="muted small" role="status">{listening ? 'Listening… speak naturally, then stop.' : 'Free browser dictation. Audio may be processed by Apple/Google; BiteDay does not save recordings.'}</p>
    </div>
    <label className="field voice-transcript"><span className="field-label">What I ate</span><textarea aria-label="What I ate" maxLength={2500} rows={4} readOnly={listening} value={text} placeholder="For lunch I ate 350 grams turkey and 200 grams fries…" onChange={e => { setText(e.target.value); setError('') }} /></label>
    <p className="muted small">Mic unavailable? Tap the text box and use your keyboard’s dictation microphone (set it to English), or type. This works without a paid API.</p>
    <ErrorMessage>{error}</ErrorMessage>
    <div className="form-actions"><Button className="secondary" onClick={onCancel}>Discard</Button><Button disabled={listening || !text.trim()} onClick={() => {
      const matches = findMeals(text, meals, foods)
      if (matches.length === 1) {
        const proposed = reviewRecipe(matches[0], text, foods)
        if (proposed.quick && (proposed.rows.length > 0 || proposed.quantityNeedsReview)) {
          setChoices(matches)
          setSelectedRecipe(matches[0].meal.id)
        } else setDraft(proposed)
      } else if (matches.length) setChoices(matches)
      else setDraft(spokenDraft())
    }}>Review ingredients</Button></div>
  </>
}

function FoodReview({ foods, draft, initialSlot, today, transcript, onSave, onCancel, onBack, onUseSpoken }) {
  const [rows, setRows] = useState(() => draft.rows.map(row => ({ ...row, key: crypto.randomUUID() })))
  const [name, setName] = useState(draft.name)
  const [slot, setSlot] = useState(initialSlot)
  const [quantityConfirmed, setQuantityConfirmed] = useState(!draft.quantityNeedsReview)
  const [saveToLibrary, setSaveToLibrary] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const problems = []
  const ingredients = rows.flatMap(row => {
    try { return reviewMeal([row], 'Preview').ingredients }
    catch (exception) { problems.push(exception.message); return [] }
  })
  const summary = nutrition({ type: 'recipe', servings: 1, ingredients })
  const change = (key, update) => {
    setRows(previous => previous.map(row => row.key === key ? { ...row, ...update } : row))
    setError('')
  }
  return <form onSubmit={event => {
    event.preventDefault()
    if (submitted) return
    try {
      if (!quantityConfirmed) throw new Error('Confirm how the weight near the meal name applies to its ingredients.')
      const meal = { ...reviewMeal(rows, name), tag: draft.tag || 'home', ...(draft.sourceId ? { id: draft.sourceId } : {}), ...(draft.note ? { note: draft.note } : {}) }
      onSave({ meal, date: today, slot, saveToLibrary })
      setSubmitted(true)
    } catch (exception) { setError(exception.message) }
  }}>
    {onBack && <Button className="text-button" onClick={onBack}><ArrowLeft size={16} /> Edit what I said</Button>}
    {draft.sourceId && <p className="recipe-note">Matched your saved {draft.name}. Spoken quantities replace matching ingredients; other items use your usual portions. Remove anything you did not eat.</p>}
    {onUseSpoken && <Button className="text-button" onClick={onUseSpoken}>Use only spoken foods</Button>}
    {transcript && <details className="voice-heard"><summary>What we heard</summary><p>{transcript}</p></details>}
    {draft.note && <details className="voice-heard"><summary>Default recipe notes</summary><p>{draft.note}</p></details>}
    <div className="portion-total"><div><strong>{ingredients.length ? rounded(summary.kcal) : '—'} <small>kcal</small></strong><p>{problems.length ? 'Subtotal of resolved ingredients · confirm remaining items' : `${rounded(summary.protein)} g protein${summary.proteinComplete ? '' : ' (incomplete)'}`}</p></div><span className="estimate-badge">Estimate</span></div>
    <div className="form-grid voice-meal-details"><Field label="Meal name" maxLength={120} required value={name} onChange={e => setName(e.target.value)} /><Field label="Meal slot" value={slot} onChange={e => setSlot(e.target.value)}>{['breakfast', 'lunch', 'dinner', 'snack'].map(item => <option key={item}>{item}</option>)}</Field></div>
    {rows.map((row, index) => <section className="voice-food-row" key={row.key}>
      <div className="section-heading"><h3>{row.food?.name || `Heard: ${row.label}`}</h3><Button className="icon-button danger" aria-label={`Remove ingredient ${index + 1}`} onClick={() => setRows(previous => previous.filter(item => item.key !== row.key))}><Trash2 size={17} /></Button></div>
      {row.quantityNote && <p className="muted small">{row.quantityNote}</p>}
      {row.issue && (!row.food || !row.grams) && <p className="warning">{row.issue}</p>}
      <div className="form-grid">
        <Field label={`Food ${index + 1}`} required value={row.food?.id || ''} onChange={e => {
          const food = foods.find(item => item.id === e.target.value)
          if (!food) {
            if (e.target.value) setError('That food is unavailable. Choose another from the list.')
            else change(row.key, { food: null })
            return
          }
          change(row.key, { food, family: food.family, isFish: food.isFish, weightKind: food.isFish ? row.isFish ? row.weightKind : '' : 'edible', quantityNote: '' })
        }}>
          <option value="">Choose food / preparation</option>
          {row.food && !foods.some(food => food.id === row.food.id) && <option value={row.food.id}>{row.food.name} (saved recipe)</option>}
          {row.options.length > 0 && <optgroup label="Likely matches">{row.options.map(food => <option key={food.id} value={food.id}>{food.name}</option>)}</optgroup>}
          <optgroup label="All foods">{foods.filter(food => !row.options.some(item => item.id === food.id)).map(food => <option key={food.id} value={food.id}>{food.name}</option>)}</optgroup>
        </Field>
        <Field label={`Grams ${index + 1}`} type="number" inputMode="decimal" min="0.1" step="0.1" required value={row.grams} onChange={e => change(row.key, { grams: e.target.value, quantityNote: '' })} />
      </div>
      {row.food && <p className="muted small">{row.food.basis} · {rounded(row.food.kcalPer100)} kcal / 100 g · {row.food.source}</p>}
      {row.isFish && <div className="form-grid fish-review">
        <Field label={`Fish weight basis ${index + 1}`} required value={row.weightKind} onChange={e => change(row.key, { weightKind: e.target.value })}><option value="">Whole fish or edible portion?</option><option value="edible">Edible portion / fillet grams</option><option value="whole">Whole fish grams (estimate edible yield)</option></Field>
        {row.weightKind === 'whole' && <Field label={`Edible fish yield ${index + 1} (%)`} type="number" inputMode="decimal" min="1" max="100" step="0.1" required value={row.yieldPercent} onChange={e => change(row.key, { yieldPercent: e.target.value })} hint="50% is only an editable starting estimate." />}
      </div>}
      {row.needsOil && <div className="form-grid fish-review">
        <Field label={`Cooking fat ${index + 1}`} value={row.cookingFat?.id || ''} onChange={e => change(row.key, { cookingFat: foods.find(item => item.id === e.target.value) })}>{foods.filter(food => ['oil', 'sunflower', 'butter'].includes(food.family)).map(food => <option key={food.id} value={food.id}>{food.name}</option>)}</Field>
        <Field label={`Added fat grams ${index + 1}`} type="number" inputMode="decimal" min="0" step="0.1" required value={row.oilGrams} onChange={e => change(row.key, { oilGrams: e.target.value })} hint="Absorbed/consumed fat. Enter 0 if none or already included in another row." />
      </div>}
    </section>)}
    <Button className="secondary full-width" onClick={() => setRows(previous => [...previous, { key: crypto.randomUUID(), food: null, label: 'New ingredient', options: [], grams: '', weightKind: 'edible', isFish: false, needsOil: false, oilGrams: '0' }])}><Plus size={17} /> Add an ingredient</Button>
    {draft.quantityNeedsReview && <label className="checkbox"><input type="checkbox" checked={quantityConfirmed} onChange={e => setQuantityConfirmed(e.target.checked)} /> A weight/count was heard near the meal name. I have applied and confirmed it in the ingredient quantities above.</label>}
    <label className="checkbox"><input type="checkbox" checked={saveToLibrary} onChange={e => setSaveToLibrary(e.target.checked)} /> Save this as a new library meal</label>
    {problems.length > 0 && <p className="warning voice-problem" role="status">{problems[0]}</p>}
    <ErrorMessage>{error}</ErrorMessage>
    <div className="form-actions"><Button className="secondary" onClick={onCancel}>Discard</Button><Button type="submit" disabled={submitted || problems.length > 0 || !rows.length || !quantityConfirmed}><Check size={17} />Add to my day</Button></div>
    <p className="muted small">Nothing is logged until you confirm. Amounts are edible grams unless whole-fish weight is selected. Unknown foods need a library match; add custom nutrition under Library → Foods.</p>
  </form>
}
