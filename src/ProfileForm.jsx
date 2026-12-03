import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Calculator, Check, ShieldCheck } from 'lucide-react'
import { ACTIVITIES, calculateProfile, rounded } from './domain'
import { Button, ErrorMessage, Field } from './components'

const steps = [
  { name: 'Body', title: 'A little about you.', detail: 'Your measurements give us a starting point.' },
  { name: 'Activity', title: 'How does your day move?', detail: 'Think about your whole day, not only the gym.' },
  { name: 'Goal', title: 'Where would you like to go?', detail: 'Choose a goal and a pace that feels manageable.' },
]

export default function ProfileForm({ profile, onSave, onCancel, isGuest = true, initialName = '' }) {
  const [form, setForm] = useState(profile || {
    name: initialName, age: '', sex: '', height: '', weight: '', goalWeight: '',
    activity: 'light', mode: 'loss', pace: 'gentle',
    calorieOverride: '', proteinOverride: '', reminderDay: 6,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const heading = useRef(null)
  const wizard = !profile
  const showBody = !wizard || step === 0
  const showActivity = !wizard || step === 1
  const showGoal = !wizard || step === 2

  useEffect(() => {
    if (!wizard) return
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step, wizard])

  const change = (key, value) => {
    setForm(previous => ({ ...previous, [key]: value }))
    setSubmitted(false)
    setError('')
  }
  let preview
  let previewError
  try { preview = calculateProfile(form) }
  catch (exception) { previewError = exception.message }
  const submit = event => {
    event.preventDefault()
    if (submitted) return
    try {
      if (wizard && step < 2) {
        calculateProfile({ ...form, mode: 'maintain' })
        setError('')
        setStep(previous => previous + 1)
        return
      }
      calculateProfile(form)
      onSave(form)
      setSubmitted(true)
    } catch (exception) { setError(exception.message) }
  }
  const back = () => { setError(''); setStep(previous => previous - 1) }

  return <form onSubmit={submit} className={`profile-form ${wizard ? 'setup-form' : ''}`}>
    {wizard && <>
      <ol className="setup-progress" aria-label="Setup progress">
        {steps.map((item, index) => <li key={item.name} className={index === step ? 'current' : index < step ? 'done' : ''} aria-current={index === step ? 'step' : undefined}>
          <span>{index < step ? <Check size={13} /> : index + 1}</span>{item.name}
        </li>)}
      </ol>
      <div className="setup-heading"><h1 ref={heading} tabIndex={-1}>{steps[step].title}</h1><p>{steps[step].detail}</p></div>
    </>}
    <div className="form-grid">
      {showBody && <>
        <Field label="Age" type="number" inputMode="numeric" min="18" max="120" required value={form.age} placeholder="Years" onChange={e => change('age', e.target.value)} />
        <Field label="Equation sex" value={form.sex} required hint="For the energy formula." onChange={e => change('sex', e.target.value)}>
          <option value="">Choose an equation</option><option value="male">Male equation</option><option value="female">Female equation</option>
        </Field>
        <Field label="Height (cm)" type="number" inputMode="decimal" min="100" max="250" step="0.1" required value={form.height} placeholder="e.g. 180" onChange={e => change('height', e.target.value)} />
        <Field label="Current weight (kg)" type="number" inputMode="decimal" min="30" max="350" step="0.1" required value={form.weight} placeholder="e.g. 80" onChange={e => change('weight', e.target.value)} />
        <div className="full-width"><Field label="Your name (optional)" value={form.name} maxLength={40} placeholder="What should we call you?" onChange={e => change('name', e.target.value)} /></div>
      </>}
      {showGoal && <>
        {wizard ? <fieldset className="goal-options full-width"><legend>My goal</legend>
          {[['loss', 'Lose weight'], ['maintain', 'Maintain'], ['gain', 'Gain weight']].map(([value, label]) => <label key={value} className="goal-option">
            <input type="radio" name="goal-mode" value={value} checked={form.mode === value} onChange={() => change('mode', value)} /><span>{label}</span>
          </label>)}
        </fieldset> : <Field label="My goal" value={form.mode} onChange={e => change('mode', e.target.value)}>
          <option value="loss">Lose weight</option><option value="maintain">Maintain weight</option><option value="gain">Gain weight</option>
        </Field>}
        {form.mode !== 'maintain' && <>
          <Field label="Goal weight (kg)" type="number" inputMode="decimal" min="1" max="350" step="0.1" required value={form.goalWeight} onChange={e => change('goalWeight', e.target.value)} />
          <Field label="Pace" value={form.pace} onChange={e => change('pace', e.target.value)}>
            <option value="gentle">Gentle ({form.mode === 'loss' ? '10% deficit' : '5% surplus'})</option>
            <option value="moderate">Moderate ({form.mode === 'loss' ? '20% deficit' : '10% surplus'})</option>
          </Field>
        </>}
      </>}
      {showActivity && !wizard && <div className="full-width">
        <Field label="Daily activity" value={form.activity} onChange={e => change('activity', e.target.value)} hint="Consider your whole day, not only the gym. Exercise calories aren't added again.">
          {Object.entries(ACTIVITIES).map(([key, activity]) => <option key={key} value={key}>{activity.label} — {activity.detail}</option>)}
        </Field>
      </div>}
    </div>
    {wizard && showActivity && <fieldset className="activity-options"><legend className="visually-hidden">Daily activity</legend>
      {Object.entries(ACTIVITIES).map(([key, activity]) => <label key={key} className="activity-option">
        <input type="radio" name="activity" value={key} checked={form.activity === key} onChange={() => change('activity', key)} />
        <span><strong>{activity.label}</strong><small>{activity.detail}</small></span><span className="radio-indicator" aria-hidden="true" />
      </label>)}
      <p className="muted small">Exercise is included here, not added again later.</p>
    </fieldset>}
    {showGoal && <div className="calculation-preview">
      <div className="eyebrow"><Calculator size={15} /> YOUR STARTING ESTIMATE</div>
      {preview ? <>
        <div className="preview-values">
          <div><strong>{rounded(preview.maintenance)}</strong><span>maintenance kcal/day</span></div>
          <div><strong>{rounded(preview.target)}</strong><span>your daily target</span></div>
          <div><strong>{rounded(preview.proteinTarget)} g</strong><span>protein target</span></div>
        </div>
        {preview.warnings.map(warning => <p className="warning" key={warning}>{warning}</p>)}
      </> : <p>{previewError} Complete the fields to see your estimate.</p>}
      <small>{wizard ? 'Estimates, not medical advice. Targets can be adjusted later.' : 'Mifflin–St Jeor × activity. Estimates, not medical advice. Protein starts at 1.6 g/kg and can be changed.'}</small>
    </div>}
    {!wizard && <details className="advanced" open>
      <summary>Personal targets & preferences</summary>
      <div className="form-grid">
        <Field label="Custom calorie target" type="number" inputMode="numeric" min="1" step="1" value={form.calorieOverride ?? ''} placeholder="Automatic" hint="Leave blank to use the calculator." onChange={e => change('calorieOverride', e.target.value)} />
        <Field label="Custom protein target (g)" type="number" inputMode="decimal" min="1" value={form.proteinOverride ?? ''} placeholder="Automatic" onChange={e => change('proteinOverride', e.target.value)} />
        <Field label="Weigh-in day" value={form.reminderDay} onChange={e => change('reminderDay', Number(e.target.value))}>
          {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => <option key={day} value={index}>{day}</option>)}
        </Field>
        <Field label="Account timezone" value={form.timezone} required hint="Past dates stay fixed when you travel." onChange={e => change('timezone', e.target.value)} />
      </div>
    </details>}
    {wizard && showGoal && <>
      <label className="checkbox"><input type="checkbox" required /> I’m 18+ and understand this is a general tracker, not a medical or pregnancy/breastfeeding planner.</label>
      <p className="setup-account-note"><ShieldCheck size={15} />{isGuest ? 'Guest account. Connect Google later to keep access.' : 'Private Google account. Syncs across your devices.'}</p>
    </>}
    <ErrorMessage>{error}</ErrorMessage>
    <div className="form-actions">
      {wizard && step > 0 && <Button className="secondary" onClick={back}><ArrowLeft size={17} />Back</Button>}
      {onCancel && <Button className="secondary" onClick={onCancel}>Cancel</Button>}
      <Button type="submit" disabled={submitted}>{wizard && step < 2 ? 'Next' : profile ? 'Save changes' : 'Let’s start tracking'}<ArrowRight size={17} /></Button>
    </div>
    {!wizard && <p className="muted small">Changes affect today. Past days and logged meals keep their original data.</p>}
  </form>
}
