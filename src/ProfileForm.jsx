import { useState } from 'react'
import { ArrowRight, Calculator, ShieldCheck } from 'lucide-react'
import { ACTIVITIES, calculateProfile, rounded } from './domain'
import { Button, ErrorMessage, Field } from './components'

export default function ProfileForm({ profile, onSave, onCancel, isGuest = true, initialName = '' }) {
  const [form, setForm] = useState(profile || {
    name: initialName, age: '', sex: '', height: '', weight: '', goalWeight: '',
    activity: 'light', mode: 'loss', pace: 'gentle',
    calorieOverride: '', proteinOverride: '', reminderDay: 6,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const change = (key, value) => { setForm(previous => ({ ...previous, [key]: value })); setSubmitted(false) }
  let preview
  let previewError
  try { preview = calculateProfile(form) }
  catch (exception) { previewError = exception.message }
  const submit = event => {
    event.preventDefault()
    if (submitted) return
    try {
      onSave(form)
      setSubmitted(true)
    } catch (exception) { setError(exception.message) }
  }
  return <form onSubmit={submit} className="profile-form">
    <div className="form-grid">
      <Field label="Your name (optional)" value={form.name} maxLength={40} placeholder="What should we call you?" onChange={e => change('name', e.target.value)} />
      <Field label="Age" type="number" min="18" max="120" required value={form.age} placeholder="Years" onChange={e => change('age', e.target.value)} />
      <Field label="Equation sex" value={form.sex} required hint="Used only in the resting-energy equation." onChange={e => change('sex', e.target.value)}>
        <option value="">Choose an equation</option><option value="male">Male equation</option><option value="female">Female equation</option>
      </Field>
      <Field label="Height (cm)" type="number" min="100" max="250" step="0.1" required value={form.height} onChange={e => change('height', e.target.value)} />
      <Field label="Current weight (kg)" type="number" min="30" max="350" step="0.1" required value={form.weight} onChange={e => change('weight', e.target.value)} />
      <Field label="My goal" value={form.mode} onChange={e => change('mode', e.target.value)}>
        <option value="loss">Lose weight</option><option value="maintain">Maintain weight</option><option value="gain">Gain weight</option>
      </Field>
      {form.mode !== 'maintain' && <>
        <Field label="Goal weight (kg)" type="number" min="1" max="350" step="0.1" required value={form.goalWeight} onChange={e => change('goalWeight', e.target.value)} />
        <Field label="Pace" value={form.pace} onChange={e => change('pace', e.target.value)}>
          <option value="gentle">Gentle ({form.mode === 'loss' ? '10% deficit' : '5% surplus'})</option>
          <option value="moderate">Moderate ({form.mode === 'loss' ? '20% deficit' : '10% surplus'})</option>
        </Field>
      </>}
      <div className="full-width">
        <Field label="Daily activity" value={form.activity} onChange={e => change('activity', e.target.value)} hint="Consider your whole day, not only the gym. Exercise calories aren't added again.">
          {Object.entries(ACTIVITIES).map(([key, activity]) => <option key={key} value={key}>{activity.label} — {activity.detail}</option>)}
        </Field>
      </div>
    </div>
    <div className="calculation-preview">
      <div className="eyebrow"><Calculator size={15} /> YOUR STARTING ESTIMATE</div>
      {preview ? <>
        <div className="preview-values">
          <div><strong>{rounded(preview.maintenance)}</strong><span>maintenance kcal/day</span></div>
          <div><strong>{rounded(preview.target)}</strong><span>your daily target</span></div>
          <div><strong>{rounded(preview.proteinTarget)} g</strong><span>protein target</span></div>
        </div>
        {preview.warnings.map(warning => <p className="warning" key={warning}>{warning}</p>)}
      </> : <p>{previewError} Complete the fields to see your estimate.</p>}
      <small>Mifflin–St Jeor × activity. Estimates, not medical advice. Protein starts at 1.6 g/kg and can be changed.</small>
    </div>
    <details className="advanced" open={!!profile}>
      <summary>Personal targets & preferences</summary>
      <div className="form-grid">
        <Field label="Custom calorie target" type="number" min="1" step="1" value={form.calorieOverride ?? ''} placeholder="Automatic" hint="Leave blank to use the calculator." onChange={e => change('calorieOverride', e.target.value)} />
        <Field label="Custom protein target (g)" type="number" min="1" value={form.proteinOverride ?? ''} placeholder="Automatic" onChange={e => change('proteinOverride', e.target.value)} />
        <Field label="Weigh-in day" value={form.reminderDay} onChange={e => change('reminderDay', Number(e.target.value))}>
          {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => <option key={day} value={index}>{day}</option>)}
        </Field>
        <Field label="Account timezone" value={form.timezone} required hint="Past dates stay fixed when you travel." onChange={e => change('timezone', e.target.value)} />
      </div>
    </details>
    {!profile && <>
      <div className="privacy-note"><ShieldCheck size={20} /><p>{isGuest
        ? <>This is a private guest account for this browser. <strong>Clearing browser data can lose access. Connect Google in your profile to keep it recoverable.</strong></>
        : <>Your Google account keeps this profile private and lets you sync across devices. <strong>Use the same Google account each time.</strong></>}</p></div>
      <label className="checkbox"><input type="checkbox" required /> I’m 18+ and understand this is a general tracker, not a medical or pregnancy/breastfeeding planner.</label>
    </>}
    <ErrorMessage>{error}</ErrorMessage>
    <div className="form-actions">
      {onCancel && <Button className="secondary" onClick={onCancel}>Cancel</Button>}
      <Button type="submit" disabled={submitted}>{profile ? 'Save changes' : 'Let’s start tracking'}<ArrowRight size={17} /></Button>
    </div>
    {profile && <p className="muted small">Changes affect today. Past days and logged meals keep their original data.</p>}
  </form>
}
