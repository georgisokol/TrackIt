import { useCallback, useEffect, useState } from 'react'
import { ArrowDown, ArrowRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Cloud, CloudOff, Copy, Flame, Home, Leaf, Mic, Pencil, Plus, Sparkles, Trash2, TrendingUp, UserRound, WifiOff, X } from 'lucide-react'
import { calculateProfile, dateLabel, localDate, nutrition, observedForecast, rounded, scheduledWeighIn, shiftDate, targetForDate, theoreticalForecast, totals } from './domain'
import { Button, Empty, ErrorMessage, Field, Modal } from './components'
import { MealEditor, MealPicker, PortionForm } from './MealForms'
import ProfileForm from './ProfileForm'
import LoginScreen from './LoginScreen'
import VoiceMeal from './VoiceMeal'
import { FoodEditor, FoodLibrary } from './FoodLibrary'
import { foodLibrary } from './foods'
import { useTracker } from './useTracker'
import './App.css'

const slots = [
  { id: 'breakfast', name: 'Breakfast', emoji: '🍳', hint: 'Start something good', color: 'peach' },
  { id: 'lunch', name: 'Lunch', emoji: '🥗', hint: 'A midday moment', color: 'sage' },
  { id: 'dinner', name: 'Dinner', emoji: '🍝', hint: 'Make it delicious', color: 'butter' },
  { id: 'snack', name: 'Snack', emoji: '🍓', hint: 'A little pick-me-up', color: 'lilac' },
]
const tabs = [
  { id: 'today', name: 'Today', Icon: Home },
  { id: 'history', name: 'History', Icon: CalendarDays },
  { id: 'library', name: 'Library', Icon: BookOpen },
  { id: 'progress', name: 'Progress', Icon: TrendingUp },
]

function EntryList({ entries, onEdit, onDelete, onRepeat }) {
  return <div className="entry-list">{entries.map(entry => {
    const value = nutrition(entry.meal)
    return <div className="entry-row" key={entry.id}>
      <span className={`meal-emoji ${entry.meal.tag === 'dessert' ? 'sweet' : ''}`} aria-hidden="true">{entry.meal.emoji || '🍽️'}</span>
      <button type="button" className="entry-info" onClick={() => onEdit(entry)}>
        <strong>{entry.meal.name}</strong><small>{entry.slot} · {rounded(value.protein)} g protein{value.proteinComplete ? '' : ' (incomplete)'}</small>
      </button>
      <div className="entry-calories"><strong>{rounded(value.kcal)}</strong><small>kcal · est.</small></div>
      <div className="entry-actions">
        <Button className="icon-button" aria-label={`Repeat ${entry.meal.name}`} onClick={() => onRepeat(entry)}><Copy size={15} /></Button>
        <Button className="icon-button" aria-label={`Delete logged ${entry.meal.name}`} onClick={() => onDelete(entry)}><Trash2 size={15} /></Button>
      </div>
    </div>
  })}</div>
}

function CalorieCard({ calculation, consumed }) {
  const remaining = calculation.target - consumed.kcal
  const progress = Math.min(consumed.kcal / calculation.target, 1)
  const over = remaining < 0
  return <section className={`calorie-card ${over ? 'over' : ''}`}>
    <div className="calorie-card-head"><span className="eyebrow"><Flame size={15} /> YOUR DAILY BALANCE</span><span className="tiny-pill">kcal</span></div>
    <div className="calorie-card-main">
      <div className="calorie-ring" style={{ '--progress': `${progress * 360}deg` }} role="img" aria-label={`${rounded(consumed.kcal)} of ${rounded(calculation.target)} calories logged`}>
        <div><span className="ring-leaf"><Leaf size={22} /></span><strong>{rounded(Math.abs(remaining))}</strong><span>{over ? 'over target' : 'left to enjoy'}</span></div>
      </div>
      <div className="balance-details">
        <div><span className="dot eaten" /><div><span>Eaten</span><strong>{rounded(consumed.kcal)}</strong></div></div>
        <div><span className="dot target" /><div><span>Daily target</span><strong>{rounded(calculation.target)}</strong></div></div>
        <p>{over ? 'A number, not a judgment. Tomorrow is another day.' : 'Little choices. A little more balance.'}</p>
      </div>
    </div>
    <div className="protein-strip">
      <span><strong>{rounded(consumed.protein)} g</strong> protein{consumed.proteinComplete ? '' : ' · incomplete'}</span><span>{rounded(calculation.proteinTarget)} g target</span>
      <div className="protein-track"><div style={{ width: `${Math.min(consumed.protein / calculation.proteinTarget * 100, 100)}%` }} /></div>
    </div>
  </section>
}

function History({ today, days, entries, onOpen }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const first = `${month}-01`
  const firstDay = new Date(`${first}T12:00:00Z`)
  const offset = (firstDay.getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(firstDay.getUTCFullYear(), firstDay.getUTCMonth() + 1, 0)).getUTCDate()
  const move = amount => {
    const date = new Date(`${first}T12:00:00Z`)
    date.setUTCMonth(date.getUTCMonth() + amount)
    setMonth(date.toISOString().slice(0, 7))
  }
  const recorded = days.filter(day => day.date.startsWith(month) && day.entryCount > 0)
  return <>
    <div className="page-title"><span className="eyebrow">ONE DAY AT A TIME</span><h1>Your little history.</h1><p>A snapshot of what you logged, not a scorecard.</p></div>
    <section className="card calendar-card">
      <div className="section-heading"><h2>{dateLabel(first, { month: 'long', year: 'numeric' })}</h2><div><Button className="icon-button" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={20} /></Button><Button className="icon-button" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={20} /></Button></div></div>
      <div className="calendar-grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span className="weekday" key={index}>{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}
        {Array.from({ length: count }, (_, index) => {
          const date = `${month}-${String(index + 1).padStart(2, '0')}`
          const day = days.find(item => item.date === date)
          const logged = entries.some(entry => entry.date === date)
          const status = logged && day?.calculation ? (day.kcal <= day.calculation.target ? 'under' : 'above') : 'untracked'
          return <button type="button" key={date} disabled={date > today} className={`calendar-day ${status} ${date === today ? 'current' : ''}`} aria-label={`${dateLabel(date, { month: 'long', day: 'numeric' })}: ${logged ? status === 'under' ? 'at or below target' : status === 'above' ? 'above target' : 'no target' : 'no food logged'}`} onClick={() => onOpen(date)}>{index + 1}{logged && <span />}</button>
        })}
      </div>
      <div className="calendar-legend"><span><i className="under" /> At / below</span><span><i className="above" /> Above</span><span><i className="untracked" /> No food logged</span></div>
    </section>
    <div className="history-summary"><div className="card"><span>Days logged</span><strong>{recorded.length}</strong></div><div className="card"><span>Average logged kcal</span><strong>{recorded.length ? rounded(recorded.reduce((sum, day) => sum + day.kcal, 0) / recorded.length) : '—'}</strong></div></div>
    <p className="muted small">Days close at midnight in your account timezone. Missing food isn’t counted as zero. Green means within your calorie budget, not necessarily progress toward a gain goal.</p>
  </>
}

function Progress({ tracker, today, calculation, dayTotals, onWeigh, onDeleteWeight }) {
  const { profile, weights } = tracker
  const goal = profile.mode === 'maintain' ? profile.weight : Number(profile.goalWeight)
  const observed = observedForecast(weights, goal, profile.mode, today)
  const theoretical = theoreticalForecast(dayTotals, profile.weight, goal, profile.mode, today, calculation)
  const ordered = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  const values = ordered.map(item => item.weight)
  const min = Math.min(...values, goal) - 0.5
  const max = Math.max(...values, goal) + 0.5
  const span = Math.max(1, max - min)
  const earliest = ordered.length ? Date.parse(ordered[0].date) : 0
  const lastDate = ordered.length ? Date.parse(ordered.at(-1).date) : 0
  const x = item => 20 + (Date.parse(item.date) - earliest) / Math.max(86400000, lastDate - earliest) * 280
  const y = weight => 115 - (weight - min) / span * 95
  const points = ordered.map(item => `${x(item)},${y(item.weight)}`).join(' ')
  const allowed = calculation.warnings.length === 0
  return <>
    <div className="page-title"><span className="eyebrow">SMALL STEPS, REAL PROGRESS</span><h1>More than a number.</h1><p>Follow your measured trend, not one noisy weigh-in.</p></div>
    <section className="card weight-card">
      <div className="section-heading"><h2>Weight journey</h2><Button className="secondary compact" onClick={() => onWeigh()}><Plus size={16} /> Weigh in</Button></div>
      <div className="weight-values"><div><span>Current</span><strong>{profile.weight}<small> kg</small></strong></div><ArrowRight size={22} /><div><span>{profile.mode === 'maintain' ? 'Maintaining' : 'Goal'}</span><strong>{goal}<small> kg</small></strong></div></div>
      {ordered.length > 1 ? <svg className="weight-chart" viewBox="0 0 320 140" role="img" aria-label="Measured weight history; exact values are listed below">
        <line x1="20" y1={y(goal)} x2="300" y2={y(goal)} stroke="#bfaedf" strokeDasharray="4 4" />
        <polyline points={points} fill="none" stroke="#145c54" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {ordered.map(item => <circle key={item.date} cx={x(item)} cy={y(item.weight)} r="4" fill="#145c54" />)}
      </svg> : <p className="muted">Your trend line will grow with your weekly check-ins.</p>}
    </section>
    <div className="forecast-grid">
      {[{ title: 'Your measured trend', value: observed, type: 'Observed', icon: TrendingUp }, { title: 'If calories followed the plan', value: theoretical, type: theoretical.planned ? 'Target scenario' : 'Theoretical', icon: Sparkles }].map(({ title, value, type, icon: Icon }) =>
        <section className="card forecast" key={title}><span className="eyebrow"><Icon size={15} />{type.toUpperCase()}</span><h3>{title}</h3>
          <strong>{allowed && value.date ? `Around ${dateLabel(value.date, { month: 'short', day: 'numeric', year: 'numeric' })}` : 'No arrival date yet'}</strong>
          <p>{allowed ? value.reason : 'Adjust the flagged target/profile inputs to enable forecasts.'}</p>
        </section>)}
    </div>
    <p className="muted small">The calorie scenario uses a rough 7,700 kcal/kg shortcut and ignores metabolic adaptation. Logged days may be incomplete. Neither date is a promise.</p>
    <div className="section-heading"><h2>Your check-ins</h2><span className="muted small">Consistent conditions help</span></div>
    <section className="card checkins">{[...ordered].reverse().map(item => <div className="checkin" key={item.date}><button type="button" onClick={() => onWeigh(item)}><span>{dateLabel(item.date, { month: 'short', day: 'numeric', year: 'numeric' })}</span><strong>{item.weight} kg</strong></button><Button className="icon-button" aria-label={`Delete weight for ${item.date}`} onClick={() => onDeleteWeight(item)}><Trash2 size={16} /></Button></div>)}</section>
  </>
}

function WeightForm({ initial, today, onSave, onCancel }) {
  const [date, setDate] = useState(initial?.date || today)
  const [weight, setWeight] = useState(initial?.weight || '')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  return <form onSubmit={event => {
    event.preventDefault()
    if (submitted) return
    try { onSave(date, weight); setSubmitted(true) } catch (exception) { setError(exception.message) }
  }}>
    <p className="recipe-note">Try the same conditions each week: morning, before breakfast. Daily fluctuations are normal.</p>
    <div className="form-grid"><Field label="Measurement date" type="date" required max={today} value={date} onChange={e => setDate(e.target.value)} /><Field label="Measured weight (kg)" type="number" min="30" max="350" step="0.1" required value={weight} onChange={e => setWeight(e.target.value)} /></div>
    <ErrorMessage>{error}</ErrorMessage><div className="form-actions"><Button className="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={submitted}>Save weigh-in<Check size={17} /></Button></div>
  </form>
}

export default function App() {
  const tracker = useTracker()
  const [tab, setTab] = useState(() => window.location.hash.slice(1) || 'today')
  const [modal, setModal] = useState(null)
  const [libraryView, setLibraryView] = useState('meals')
  const [uiError, setUiError] = useState('')
  const [, setTick] = useState(0)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [updateReady, setUpdateReady] = useState(false)
  const [installHelp, setInstallHelp] = useState(false)
  const closeModal = useCallback(() => setModal(null), [])
  useEffect(() => {
    const update = () => setTick(value => value + 1)
    const route = () => setTab(window.location.hash.slice(1) || 'today')
    const install = event => { event.preventDefault(); setInstallPrompt(event) }
    const pwaUpdate = () => setUpdateReady(true)
    const pwaError = event => setUiError(event.detail)
    const preventZoom = event => event.preventDefault()
    document.addEventListener('gesturestart', preventZoom, { passive: false })
    document.addEventListener('gesturechange', preventZoom, { passive: false })
    const timer = setInterval(update, 30000)
    window.addEventListener('focus', update)
    window.addEventListener('hashchange', route)
    window.addEventListener('beforeinstallprompt', install)
    window.addEventListener('biteday-update', pwaUpdate)
    window.addEventListener('biteday-pwa-error', pwaError)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', update)
      window.removeEventListener('hashchange', route)
      window.removeEventListener('beforeinstallprompt', install)
      window.removeEventListener('biteday-update', pwaUpdate)
      window.removeEventListener('biteday-pwa-error', pwaError)
      document.removeEventListener('gesturestart', preventZoom)
      document.removeEventListener('gesturechange', preventZoom)
    }
  }, [])
  const navigate = page => { window.location.hash = page; setTab(page); window.scrollTo(0, 0) }
  const perform = action => { try { action(); setUiError('') } catch (exception) { setUiError(exception.message) } }
  const timezone = tracker.profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = localDate(timezone)
  let calculation
  let calculationError
  if (tracker.profile) {
    try { calculation = calculateProfile(tracker.profile) } catch (exception) { calculationError = exception.message }
  }
  const todayEntries = tracker.entries.filter(entry => entry.date === today).sort((a, b) => a.createdAt - b.createdAt)
  const consumed = totals(todayEntries)
  const foods = foodLibrary(tracker.ingredients)
  const dayTotals = tracker.days.map(day => {
    const entries = tracker.entries.filter(entry => entry.date === day.date)
    return { ...day, ...totals(entries), entryCount: entries.length }
  })
  const scheduled = scheduledWeighIn(today, tracker.profile?.reminderDay ?? 6)
  const reminder = tracker.reminders.find(item => item.date === scheduled)
  const reminderSatisfied = tracker.weights.some(item => item.date >= scheduled && item.date <= today)
  const reminderDue = tracker.profile && !reminderSatisfied && reminder?.status !== 'skip' && !(reminder?.status === 'snooze' && reminder.until > today)
  const openPicker = (slot, date = today) => setModal({ type: 'picker', slot, date })
  const editEntry = entry => setModal({ type: 'portion', meal: entry.meal, slot: entry.slot, date: entry.date, entryId: entry.id })
  const repeatEntry = entry => setModal({ type: 'portion', meal: entry.meal, slot: entry.slot, date: today })
  const confirmDeleteEntry = entry => setModal({ type: 'delete', title: 'Remove this logged meal?', description: entry.meal.name, action: () => tracker.remove('entries', entry.id) })
  const weigh = initial => setModal({ type: 'weight', initial })
  const error = tracker.error || uiError
  const syncLabel = tracker.pending
    ? tracker.online ? 'Syncing…' : 'Saved on device'
    : tracker.online ? tracker.cloudReady ? 'Saved to cloud' : 'Connecting…' : 'Offline'

  if (tracker.requiresReload) return <main className="startup"><h1>Let’s reconnect safely.</h1><ErrorMessage>{tracker.error}</ErrorMessage><Button onClick={() => window.location.reload()}>Reload BiteDay</Button></main>

  if (tracker.authReady && (!tracker.user || (tracker.user.isAnonymous && !tracker.guestAllowed) || tab === 'login')) {
    return <LoginScreen tracker={tracker} onSuccess={() => navigate('today')} />
  }

  if (!tracker.ready) return <main className="startup"><div className="brand"><Leaf size={28} />BiteDay<span className="brand-dot">.</span></div><div className="loading-leaf"><Leaf size={42} /></div><h1>A little balance is on its way.</h1><p>Opening your private space…</p><ErrorMessage>{error}</ErrorMessage>{error && <Button onClick={tracker.retry}>Try connecting again</Button>}</main>

  if (!tracker.profile) return <main className="onboarding wizard-shell">
    <header className="setup-brand"><div className="brand"><Leaf size={26} />BiteDay<span className="brand-dot">.</span></div><span>Quick setup</span></header>
    <section className="card onboarding-card"><ProfileForm isGuest={tracker.user.isAnonymous} initialName={tracker.user.displayName || ''} onSave={input => { tracker.saveProfile(input); navigate('today') }} /><ErrorMessage>{error}</ErrorMessage></section>
  </main>

  if (calculationError) return <main className="onboarding"><h1>Let’s fix your profile</h1><ErrorMessage>{calculationError}</ErrorMessage><ProfileForm profile={tracker.profile} onSave={tracker.saveProfile} /></main>

  return <div className="app-shell">
    <aside className="sidebar"><a href="#today" className="brand"><Leaf size={25} />BiteDay<span className="brand-dot">.</span></a><p className="brand-tagline">One bite at a time.</p><nav aria-label="Main navigation">{tabs.map(({ id, name, Icon }) => <Button key={id} className={`nav-item ${tab === id ? 'selected' : ''}`} onClick={() => navigate(id)}><Icon size={20} />{name}</Button>)}</nav><div className="sidebar-bottom"><Leaf size={26} /><p>Small habits.<br />Good things.</p><Button className="text-button" onClick={() => setInstallHelp(true)}>Install BiteDay<ArrowRight size={15} /></Button></div></aside>
    <div className="main-area">
      <header className="topbar">
        <a href="#today" className="brand mobile-brand"><Leaf size={22} />BiteDay<span className="brand-dot">.</span></a>
        <span className="desktop-greeting">Your own little space for better days.</span>
        <div className="topbar-actions"><span className={`sync-status ${tracker.online ? '' : 'offline'}`} role="status">{tracker.online ? <Cloud size={16} /> : <CloudOff size={16} />}<span>{syncLabel}</span></span><Button className={`profile-button ${tab === 'profile' ? 'active' : ''}`} aria-label="Open profile" onClick={() => navigate('profile')}><UserRound size={19} /></Button></div>
      </header>
      <main className="content">
        {!tracker.online && <div className="notice"><WifiOff size={17} /><span>Offline. Your changes stay on this device and sync when you reconnect.</span></div>}
        {error && <div className="notice error-notice" role="alert"><span>{error}</span><Button className="icon-button" aria-label="Dismiss error" onClick={() => { tracker.clearError(); setUiError('') }}><X size={16} /></Button></div>}
        {updateReady && <div className="notice"><span>A fresh BiteDay update is ready. Your data stays safe.</span><Button className="compact" onClick={async () => {
          try { const registration = await navigator.serviceWorker.getRegistration(); registration?.waiting?.postMessage({ type: 'SKIP_WAITING' }) }
          catch (exception) { setUiError(`Could not update: ${exception.message}`) }
        }}>Refresh app</Button></div>}
        {tab === 'today' && <>
          <div className="page-title today-page-title"><span className="eyebrow">{dateLabel(today, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</span><h1>{tracker.profile.name ? `Hey ${tracker.profile.name},` : 'Hello, you.'} <span className="wave" aria-hidden="true">☀️</span></h1><p>Let’s make room for a good day.</p></div>
          <div className="today-grid">
            <CalorieCard calculation={calculation} consumed={consumed} />
            {(calculation.warnings.length > 0 || reminderDue) && <div className="today-alerts full-width">
              {calculation.warnings.length > 0 && <div className="notice warning-notice"><span>{calculation.warnings.join(' ')} Forecasts are paused.</span><Button className="text-button" onClick={() => navigate('profile')}>Review</Button></div>}
              {reminderDue && <section className="weigh-reminder"><span className="reminder-icon" aria-hidden="true">⚖️</span><div><strong>A little weekly check-in?</strong><p>Your {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][tracker.profile.reminderDay]} weigh-in is due.</p></div><Button className="compact" onClick={() => weigh()}>Add weight</Button><Button className="icon-button" aria-label="Snooze weigh-in until tomorrow" onClick={() => perform(() => tracker.saveReminder(scheduled, 'snooze', shiftDate(today, 1)))}><X size={17} /></Button></section>}
            </div>}
            <div className="meal-actions full-width">
              <div className="section-heading"><h2>What’s on the menu?</h2><Button className="secondary icon-button" aria-label="Log a meal by voice" onClick={() => setModal({ type: 'voice' })}><Mic size={20} /></Button></div>
              <div className="meal-buttons">{slots.map(slot => <button type="button" key={slot.id} className={`meal-button ${slot.color}`} aria-label={`${slot.name} ${slot.hint}`} onClick={() => openPicker(slot.id)}><span className="meal-button-top"><span aria-hidden="true">{slot.emoji}</span><span className="add-circle"><Plus size={18} /></span></span><strong>{slot.name}</strong><small>{slot.hint}</small></button>)}</div>
            </div>
            <div className="today-side">
              <section className="goal-card"><span className="eyebrow"><TrendingUp size={16} /> THE BIGGER PICTURE</span><h2>{tracker.profile.mode === 'loss' ? 'A little lighter.' : tracker.profile.mode === 'gain' ? 'A little stronger.' : 'Finding your balance.'}</h2><div className="goal-numbers"><span>{tracker.profile.weight}<small> kg now</small></span><ArrowRight size={19} /><span>{tracker.profile.mode === 'maintain' ? tracker.profile.weight : tracker.profile.goalWeight}<small> kg goal</small></span></div><Button className="text-button" onClick={() => navigate('progress')}>See your journey<ArrowRight size={16} /></Button></section>
              <section className="gentle-note"><Sparkles size={23} /><p>You don’t need a perfect day.<br /><strong>Just an honest one.</strong></p></section>
            </div>
          </div>
          <div className="section-heading"><h2>Today’s bites <span className="count-pill">{todayEntries.length}</span></h2><span className="muted small">Based on logged food</span></div>
          {todayEntries.length ? <section className="card"><EntryList entries={todayEntries} onEdit={editEntry} onDelete={confirmDeleteEntry} onRepeat={repeatEntry} /></section> : <section className="card"><Empty title="A fresh plate, a fresh day.">Your meals will show up here. Start with something you love.</Empty></section>}
        </>}
        {tab === 'history' && <History today={today} days={dayTotals} entries={tracker.entries} onOpen={date => setModal({ type: 'day', date })} />}
        {tab === 'library' && <>
          <div className="page-title"><span className="eyebrow">THE FOOD YOU LOVE</span><h1>Your familiar favorites.</h1><p>Homemade, ordered in, or a little sweet. All welcome.</p></div>
          <section className="card library-card">
            <div className="library-switch" role="group" aria-label="Library view">{[['meals', 'Meals'], ['foods', 'Foods']].map(([value, label]) => <Button key={value} className={`chip ${libraryView === value ? 'active' : ''}`} aria-pressed={libraryView === value} onClick={() => setLibraryView(value)}>{label}</Button>)}</div>
            {libraryView === 'meals' ? <MealPicker meals={tracker.meals} entries={tracker.entries} onSelect={meal => setModal({ type: 'library-meal', meal })} onCreate={() => setModal({ type: 'editor' })} onFavorite={meal => perform(() => tracker.saveMeal(meal))} />
              : <FoodLibrary foods={foods} onSelect={food => setModal({ type: 'voice', food })} onEdit={food => setModal({ type: 'food-editor', food })} />}
          </section>
        </>}
        {tab === 'progress' && <Progress tracker={tracker} today={today} calculation={calculation} dayTotals={dayTotals} onWeigh={weigh} onDeleteWeight={measurement => setModal({ type: 'delete', title: 'Delete this weigh-in?', description: `${measurement.weight} kg on ${dateLabel(measurement.date)}`, action: () => tracker.saveWeight(measurement.date, measurement.weight, true) })} />}
        {tab === 'profile' && <>
          <div className="page-title"><span className="eyebrow">MAKE IT YOURS</span><h1>Your pace. Your preferences.</h1><p>Life changes. Your plan can, too.</p></div>
          <section className="card profile-card"><ProfileForm profile={tracker.profile} onSave={input => { tracker.saveProfile(input); navigate('today') }} /></section>
          <section className="card account-card"><div className="section-heading"><h2><UserRound size={18} />{tracker.user.isAnonymous ? 'Private guest account' : 'Your Google account'}</h2></div><p>{tracker.user.isAnonymous
            ? 'Your guest data is private, but this browser is its access key. Connect a new Google account to keep your profile and meals recoverable.'
            : `Signed in as ${tracker.user.email || tracker.user.displayName}. Your private data syncs when you use this Google account on other devices.`}</p><p className="small muted">Account ID: {tracker.user.uid}</p>{tracker.user.isAnonymous && <Button onClick={() => navigate('login')}>Connect Google account<ArrowRight size={16} /></Button>}<Button className="secondary" onClick={() => setInstallHelp(true)}>Install on your home screen<ArrowRight size={16} /></Button><Button className="text-button danger" onClick={() => setModal({ type: 'reset' })}>{tracker.user.isAnonymous ? 'Reset this device’s account' : 'Sign out'}</Button></section>
        </>}
        {!['today', 'history', 'library', 'progress', 'profile'].includes(tab) && <Empty title="That page isn’t here" action="Go to today" onAction={() => navigate('today')}>Your meals are still safe.</Empty>}
        <footer className="app-footer"><Leaf size={14} /> BiteDay · one bite at a time<span>Estimates, not medical advice.</span></footer>
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Mobile navigation">{tabs.map(({ id, name, Icon }) => <Button key={id} className={`bottom-nav-item ${tab === id ? 'selected' : ''}`} onClick={() => navigate(id)}><Icon size={21} /><span>{name}</span></Button>)}</nav>
    {modal?.type === 'voice' && <Modal title={modal.food ? 'Your food portion.' : 'Tell us what you ate.'} subtitle="Free dictation, editable ingredients, then confirmation." onClose={closeModal} wide><VoiceMeal foods={foods} meals={tracker.meals} initialFood={modal.food} today={today} needsHistoricalTarget={date => !tracker.days.some(day => day.date === date) && !targetForDate(tracker.revisions, date)} onSave={entry => { tracker.saveEntry(entry); closeModal() }} onCancel={closeModal} /></Modal>}
    {modal?.type === 'food-editor' && <Modal title={modal.food ? 'Edit your food estimate.' : 'Add an individual food.'} onClose={closeModal}><FoodEditor food={modal.food} onSave={food => { tracker.saveIngredient(food); closeModal() }} onCancel={closeModal} /></Modal>}
    {modal?.type === 'picker' && <Modal title={`A bite for ${modal.slot}.`} subtitle="Pick a favorite, then make the portion yours." onClose={closeModal}><MealPicker meals={tracker.meals} entries={tracker.entries} onSelect={meal => setModal({ ...modal, type: 'portion', meal })} onCreate={() => setModal({ ...modal, type: 'editor' })} onFavorite={meal => perform(() => tracker.saveMeal(meal))} /></Modal>}
    {modal?.type === 'portion' && <Modal title={modal.meal.name} subtitle="Your portion, your call." onClose={closeModal}><PortionForm source={modal.meal} initialDate={modal.date} initialSlot={modal.slot} entryId={modal.entryId} today={today} needsHistoricalTarget={date => !tracker.days.some(day => day.date === date) && !targetForDate(tracker.revisions, date)} onSave={entry => { tracker.saveEntry(entry); closeModal() }} onCancel={closeModal} /></Modal>}
    {modal?.type === 'editor' && <Modal title={modal.meal ? 'Edit your meal' : 'Something of your own.'} subtitle="Keep it quick, or build it ingredient by ingredient." onClose={closeModal}><MealEditor meal={modal.meal} customIngredients={tracker.ingredients} onSaveIngredient={tracker.saveIngredient} onSave={meal => {
      const saved = { ...meal, id: meal.id || crypto.randomUUID() }
      tracker.saveMeal(saved)
      if (modal.slot) setModal({ type: 'portion', meal: saved, slot: modal.slot, date: modal.date })
      else closeModal()
    }} onCancel={closeModal} /></Modal>}
    {modal?.type === 'library-meal' && <Modal title={modal.meal.name} subtitle="Your editable library default." onClose={closeModal}><div className="portion-total"><span className="meal-emoji large" aria-hidden="true">{modal.meal.emoji}</span><div><strong>{rounded(nutrition(modal.meal).kcal)} <small>kcal / serving</small></strong></div></div><p className="recipe-note">{modal.meal.note}</p><div className="library-actions"><Button onClick={() => setModal({ type: 'portion', meal: modal.meal, slot: 'lunch', date: today })}><Plus size={17} /> Log a portion</Button><Button className="secondary" onClick={() => setModal({ type: 'editor', meal: modal.meal })}><Pencil size={17} /> Edit default</Button><Button className="text-button danger" onClick={() => setModal({ type: 'delete', title: 'Delete this library meal?', description: 'Previously logged meals will be preserved.', action: () => tracker.remove('meals', modal.meal.id) })}><Trash2 size={16} /> Delete meal</Button></div></Modal>}
    {modal?.type === 'weight' && <Modal title="A small check-in." subtitle="One measurement. A little more perspective." onClose={closeModal}><WeightForm initial={modal.initial} today={today} onSave={(date, weight) => { tracker.saveWeight(date, weight); closeModal() }} onCancel={closeModal} /><Button className="text-button" onClick={() => { perform(() => tracker.saveReminder(scheduled, 'skip')); closeModal() }}>Skip this week’s reminder</Button></Modal>}
    {modal?.type === 'day' && <Modal title={dateLabel(modal.date, { weekday: 'long', month: 'long', day: 'numeric' })} subtitle="Your logged food, with that day’s retained targets." onClose={closeModal} wide>
      {(() => {
        const entries = tracker.entries.filter(entry => entry.date === modal.date)
        const total = totals(entries)
        const day = tracker.days.find(item => item.date === modal.date)?.calculation
        return <><div className="day-stats"><div><strong>{rounded(total.kcal)}</strong><span>kcal logged</span></div><div><strong>{day ? rounded(day.target) : '—'}</strong><span>retained target</span></div><div><strong>{rounded(total.protein)} g</strong><span>protein{total.proteinComplete ? '' : ' (incomplete)'}</span></div></div>
          {entries.length ? <EntryList entries={entries} onEdit={editEntry} onDelete={confirmDeleteEntry} onRepeat={repeatEntry} /> : <Empty title="No bites recorded">You can add something you forgot to log.</Empty>}
          <div className="chips">{slots.map(slot => <Button key={slot.id} className="chip" onClick={() => openPicker(slot.id, modal.date)}><Plus size={15} />{slot.name}</Button>)}</div></>
      })()}
    </Modal>}
    {modal?.type === 'delete' && <Modal title={modal.title} onClose={closeModal}><p>{modal.description}</p><div className="form-actions"><Button className="secondary" onClick={closeModal}>Keep it</Button><Button className="danger-button" onClick={() => perform(() => { modal.action(); closeModal() })}>Delete</Button></div></Modal>}
    {modal?.type === 'reset' && <AccountExitDialog isGuest={tracker.user.isAnonymous} pending={tracker.pending} online={tracker.online} onReset={tracker.resetDevice} onClose={closeModal} />}
    {installHelp && <Modal title="A little home-screen companion." onClose={() => setInstallHelp(false)}><p>Install BiteDay to open it like an app. Your food logs can work offline after the first online setup.</p>{installPrompt ? <Button onClick={async () => {
      try { await installPrompt.prompt(); await installPrompt.userChoice; setInstallPrompt(null); setInstallHelp(false) }
      catch (exception) { setUiError(`Could not open install prompt: ${exception.message}`) }
    }}>Install BiteDay<ArrowDown size={17} /></Button> : <div className="install-instructions"><p><strong>iPhone / iPad:</strong> Open in Safari → Share → Add to Home Screen → Add.</p><p><strong>Android:</strong> Chrome menu → Install app / Add to Home screen.</p><p><strong>Desktop:</strong> Use your browser’s install icon or app menu.</p><p className="muted small">Installation options depend on your browser. Google accounts sync across devices; guests remain browser-specific. Installing may use a separate storage context on some devices.</p></div>}</Modal>}
  </div>
}

function AccountExitDialog({ isGuest, pending, online, onReset, onClose }) {
  const [confirmed, setConfirmed] = useState(!isGuest)
  const [discard, setDiscard] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Modal title={isGuest ? 'Reset this private account?' : 'Sign out of BiteDay?'} onClose={onClose}><p>{isGuest
    ? 'You will lose this browser’s access to your unlinked guest data. This does not delete the cloud records. Connect Google first if you want to keep access.'
    : 'Your cloud data stays saved. Sign in with this Google account again to return to your meals. Private device caches will be cleared.'}</p>{isGuest && <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I understand and want a fresh account.</label>}{pending && !online && <label className="checkbox"><input type="checkbox" checked={discard} onChange={e => setDiscard(e.target.checked)} /> Discard my unsynced changes.</label>}<ErrorMessage>{error}</ErrorMessage><div className="form-actions"><Button className="secondary" disabled={busy} onClick={onClose}>Cancel</Button><Button className="danger-button" disabled={busy || !confirmed || (pending && !online && !discard)} onClick={async () => {
    setBusy(true)
    try { await onReset(discard) } catch (exception) { setError(exception.message); setBusy(false) }
  }}>{busy ? 'Clearing device…' : isGuest ? 'Reset account' : 'Sign out'}</Button></div></Modal>
}
