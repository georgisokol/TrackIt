import { useState } from 'react'
import { ArrowRight, Cloud, Download, Leaf, ShieldCheck, Sparkles } from 'lucide-react'
import { authErrorMessage } from './auth-flow'
import { Button, ErrorMessage } from './components'

export default function LoginScreen({ tracker, onSuccess }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [downloaded, setDownloaded] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const run = async action => {
    setBusy(true)
    setError('')
    try { await action() }
    catch (exception) { setError(authErrorMessage(exception)) }
    finally { setBusy(false) }
  }
  const google = () => run(async () => {
    if (await tracker.loginWithGoogle()) onSuccess()
  })
  const guest = () => run(async () => {
    tracker.keepGuestAccount()
    await tracker.continueGuest()
    onSuccess()
  })
  const backupReady = tracker.ready && tracker.cloudReady && !tracker.pending && tracker.online
  const isSignedIn = tracker.user && !tracker.user.isAnonymous

  return <main className="login-page">
    <a href="#login" className="brand"><Leaf size={27} />BiteDay<span className="brand-dot">.</span></a>
    <div className="login-layout">
      <section className="login-intro">
        <span className="eyebrow">ONE BITE AT A TIME</span>
        <h1>Your day.<br />A little more<br />{' '}<span>balanced.</span></h1>
        <p>The food you love. The goals that matter.<br />One simple place to bring them together.</p>
        <div className="login-art" aria-hidden="true"><div className="login-art-ring"><Leaf size={53} /></div><span className="floating-bite bite-one">🥑</span><span className="floating-bite bite-two">🍓</span><span className="floating-bite bite-three">🍳</span><span className="art-caption"><Sparkles size={15} /> Small habits. Good things.</span></div>
      </section>
      <section className="card login-card">
        <span className="login-card-icon"><Leaf size={23} /></span>
        <h2>{tracker.accountConflict ? 'Two accounts, one choice.' : isSignedIn ? 'You’re already at home.' : 'A fresh start. A familiar place.'}</h2>
        <p className="login-description">{tracker.accountConflict
          ? 'This Google account already has a BiteDay account. Your current guest data has not been changed or merged.'
          : isSignedIn ? `Signed in as ${tracker.user.email || tracker.user.displayName || 'your Google account'}.`
            : 'Sign in to keep your days together, wherever you are.'}</p>
        {tracker.accountConflict ? <>
          <div className="login-warning"><ShieldCheck size={20} /><p>You can keep using this guest account, or switch to the existing Google account. <strong>Switching loses this browser’s access to the unlinked guest account.</strong> Save its backup first; no data will be overwritten or automatically imported.</p></div>
          <Button className="secondary full-width" disabled={busy || !backupReady} onClick={() => {
            try { tracker.downloadGuestBackup(); setDownloaded(true); setConfirmed(false); setError('') }
            catch (exception) { setError(authErrorMessage(exception)) }
          }}><Download size={17} /> Download guest backup</Button>
          {!backupReady && <p className="muted small">Connect to the internet and wait for your guest data to finish syncing.</p>}
          {downloaded && <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I saved the backup and understand these accounts stay separate.</label>}
          <Button className="full-width" disabled={busy || !confirmed || !backupReady} onClick={() => run(() => tracker.switchToExistingGoogle(confirmed))}>{busy ? 'Switching accounts…' : 'Use existing Google account'}<ArrowRight size={17} /></Button>
          <Button className="text-button full-width" disabled={busy} onClick={guest}>Keep my guest account</Button>
        </> : isSignedIn ? <Button className="full-width" onClick={onSuccess}>Back to your day<ArrowRight size={17} /></Button> : <>
          <Button className="google-button full-width" disabled={busy || !tracker.online || Boolean(tracker.user && !tracker.ready)} onClick={google}><span className="google-g" aria-hidden="true">G</span>{busy ? 'Opening your space…' : 'Continue with Google'}</Button>
          {!tracker.online && <p className="muted small">Google sign-in needs a connection. Your cached guest account can still work offline.</p>}
          <div className="login-divider"><span />or keep it simple<span /></div>
          <Button className="secondary full-width" disabled={busy} onClick={guest}>Continue as guest<ArrowRight size={17} /></Button>
          {tracker.user?.isAnonymous && tracker.profile && <p className="login-link-note">Your existing guest profile and meals stay with you when you connect a new Google account.</p>}
        </>}
        <ErrorMessage>{error || tracker.error}</ErrorMessage>
        <div className="login-benefits"><span><Cloud size={17} /> Google login syncs across devices</span><span><ShieldCheck size={17} /> Your meals stay private</span></div>
        <p className="login-guest-note">Guest data belongs to this browser. Clearing browser data can lose access. Connect Google to make a new guest account recoverable.</p>
      </section>
    </div>
    <p className="login-footer">No perfect days needed. Just a place to start.</p>
  </main>
}
