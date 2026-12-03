import { useEffect, useRef, useState } from 'react'
import { onIdTokenChanged, signInAnonymously, signInWithCredential, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, collection, doc, onSnapshot, terminate, waitForPendingWrites, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { calculateProfile, localDate, nutrition, targetForDate } from './domain'
import { SEED_VERSION, STARTER_MEALS } from './meals'
import { connectGoogle } from './auth-flow'

const emptyData = () => ({ meals: [], entries: [], days: [], revisions: [], weights: [], reminders: [], ingredients: [] })
const guestSessionKey = 'biteday-guest-session'

export function useTracker() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [data, setData] = useState(emptyData)
  const [authReady, setAuthReady] = useState(false)
  const [guestUid, setGuestUid] = useState(() => sessionStorage.getItem(guestSessionKey))
  const [accountConflict, setAccountConflict] = useState(false)
  const [requiresReload, setRequiresReload] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [cloudReady, setCloudReady] = useState(false)
  const [retry, setRetry] = useState(0)
  const resetInProgress = useRef(false)
  const conflictCredential = useRef(null)
  const backupFingerprint = useRef(null)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(() => {
    let alive = true
    let subscriptions = []
    let subscribedUid = null
    const loaded = new Set()
    const writes = new Map()
    const sources = new Map()
    const report = exception => { if (alive && !resetInProgress.current) setError(`Cloud connection: ${exception.message}`) }
    const finish = (key, metadata) => {
      loaded.add(key)
      writes.set(key, metadata.hasPendingWrites)
      sources.set(key, !metadata.fromCache)
      setPending([...writes.values()].some(Boolean))
      setCloudReady(sources.size === 8 && [...sources.values()].every(Boolean))
      if (loaded.size === 8) setReady(true)
    }
    const authSubscription = onIdTokenChanged(auth, current => {
      if (!alive || resetInProgress.current) return
      setAuthReady(true)
      setUser(current ? { uid: current.uid, isAnonymous: current.isAnonymous, email: current.email, displayName: current.displayName } : null)
      const uid = current?.uid || null
      if (uid === subscribedUid) return
      subscribedUid = uid
      conflictCredential.current = null
      backupFingerprint.current = null
      setAccountConflict(false)
      subscriptions.forEach(unsubscribe => unsubscribe())
      subscriptions = []
      loaded.clear()
      writes.clear()
      sources.clear()
      setReady(false)
      setProfile(null)
      setData(emptyData())
      setCloudReady(false)
      setPending(false)
      if (!current) {
        setReady(true)
        return
      }
      const profileRef = doc(db, 'users', current.uid, 'settings', 'profile')
      subscriptions.push(onSnapshot(profileRef, { includeMetadataChanges: true }, snapshot => {
        if (!alive || auth.currentUser?.uid !== uid) return
        if (!snapshot.exists() && snapshot.metadata.fromCache && navigator.onLine) return
        setProfile(snapshot.exists() ? snapshot.data() : null)
        finish('profile', snapshot.metadata)
      }, report))
      for (const key of ['meals', 'entries', 'days', 'revisions', 'weights', 'reminders', 'ingredients']) {
        subscriptions.push(onSnapshot(collection(db, 'users', current.uid, key), { includeMetadataChanges: true }, snapshot => {
          if (!alive || auth.currentUser?.uid !== uid) return
          setData(previous => ({ ...previous, [key]: snapshot.docs.map(item => ({ ...item.data(), id: item.id })) }))
          finish(key, snapshot.metadata)
        }, report))
      }
    }, report)
    return () => {
      alive = false
      authSubscription()
      subscriptions.forEach(unsubscribe => unsubscribe())
    }
  }, [retry])

  const continueGuest = async () => {
    const current = auth.currentUser || (await signInAnonymously(auth)).user
    if (current.isAnonymous) {
      sessionStorage.setItem(guestSessionKey, current.uid)
      setGuestUid(current.uid)
    }
  }

  const loginWithGoogle = async () => {
    const result = await connectGoogle(auth)
    if (result.status === 'existing-account') {
      conflictCredential.current = { credential: result.credential, guestUid: auth.currentUser.uid }
      backupFingerprint.current = null
      setAccountConflict(true)
      return false
    }
    sessionStorage.removeItem(guestSessionKey)
    setGuestUid(null)
    return true
  }

  const guestBackup = () => JSON.stringify({ version: 1, accountUid: user?.uid, profile, ...data })
  const downloadGuestBackup = () => {
    if (!ready || !cloudReady || pending || !online) throw new Error('Wait for your guest data to finish syncing before downloading the backup.')
    const content = guestBackup()
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `biteday-guest-backup-${localDate(profile?.timezone || 'UTC')}.json`
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    backupFingerprint.current = content
  }

  const keepGuestAccount = () => {
    conflictCredential.current = null
    backupFingerprint.current = null
    setAccountConflict(false)
  }

  const switchToExistingGoogle = async backupConfirmed => {
    const conflict = conflictCredential.current
    if (!conflict || auth.currentUser?.uid !== conflict.guestUid) throw new Error('This sign-in attempt expired. Start Google sign-in again.')
    if (!ready || !cloudReady || pending || !online) throw new Error('Wait for your guest data to finish syncing before switching accounts.')
    if (!backupConfirmed || backupFingerprint.current !== guestBackup()) throw new Error('Save a current guest backup and confirm it before switching accounts.')
    resetInProgress.current = true
    try {
      await terminate(db)
      await clearIndexedDbPersistence(db)
      await signInWithCredential(auth, conflict.credential)
      sessionStorage.removeItem(guestSessionKey)
      window.location.hash = 'today'
      window.location.reload()
    } catch (exception) {
      resetInProgress.current = false
      const message = `Could not switch accounts: ${exception.message}. Close other BiteDay tabs, reconnect, and reload before retrying. Your guest backup is unchanged.`
      setError(message)
      setRequiresReload(true)
      throw new Error(message)
    }
  }

  const ref = (kind, id) => {
    if (!user) throw new Error('Your private account is not ready yet.')
    return doc(db, 'users', user.uid, kind, id)
  }
  const queue = batch => {
    setError('')
    setPending(true)
    batch.commit().catch(exception => {
      if (!resetInProgress.current) {
        setPending(false)
        setError(`Could not save: ${exception.message}. Please retry your change.`)
      }
    })
  }

  const addProfileToBatch = (batch, next, calculation) => {
    const date = localDate(next.timezone)
    batch.set(ref('settings', 'profile'), next)
    batch.set(ref('revisions', crypto.randomUUID()), { effectiveDate: date, createdAt: Date.now(), calculation })
    batch.set(ref('days', date), { date, calculation })
  }

  const saveProfile = input => {
    const calculation = calculateProfile(input)
    new Intl.DateTimeFormat('en', { timeZone: input.timezone }).format()
    const next = {
      ...input, age: Number(input.age), height: Number(input.height), weight: Number(input.weight),
      goalWeight: input.mode === 'maintain' ? Number(input.weight) : Number(input.goalWeight),
      startWeight: profile?.startWeight ?? Number(input.weight),
      seedVersion: SEED_VERSION,
    }
    const batch = writeBatch(db)
    addProfileToBatch(batch, next, calculation)
    if (!profile) {
      for (const meal of STARTER_MEALS) batch.set(ref('meals', `seed-${meal.id}`), { ...meal, id: `seed-${meal.id}` })
    }
    if (!profile || Number(profile.weight) !== next.weight) {
      const date = localDate(next.timezone)
      batch.set(ref('weights', date), { date, weight: next.weight })
    }
    queue(batch)
  }

  const saveMeal = meal => {
    nutrition(meal)
    if (!meal.name.trim()) throw new Error('Give your meal a name.')
    const id = meal.id || crypto.randomUUID()
    const batch = writeBatch(db)
    batch.set(ref('meals', id), { ...meal, id, name: meal.name.trim() })
    queue(batch)
  }

  const saveEntry = ({ meal, slot, date, id, historicalTarget, saveToLibrary }) => {
    const calculation = data.days.find(day => day.date === date)?.calculation || targetForDate(data.revisions, date)
    let target = calculation
    if (!target) {
      const kcal = Number(historicalTarget)
      if (!Number.isFinite(kcal) || kcal <= 0) throw new Error('This date predates your profile. Enter its calorie target first.')
      target = { target: kcal, maintenance: kcal, proteinTarget: 0, bmr: 0, warnings: [], manualHistorical: true }
    }
    const value = nutrition(meal)
    const batch = writeBatch(db)
    batch.set(ref('days', date), { date, calculation: target })
    const entryId = id || crypto.randomUUID()
    batch.set(ref('entries', entryId), { id: entryId, date, slot, meal, createdAt: Date.now(), ...value })
    if (saveToLibrary) {
      const mealId = crypto.randomUUID()
      batch.set(ref('meals', mealId), { ...meal, id: mealId, favorite: false })
    }
    queue(batch)
  }

  const remove = (kind, id) => {
    const batch = writeBatch(db)
    batch.delete(ref(kind, id))
    queue(batch)
  }

  const saveIngredient = ingredient => {
    if (!ingredient.name.trim()) throw new Error('Give this food a name.')
    nutrition({ type: 'recipe', servings: 1, ingredients: [{ ...ingredient, grams: 100 }] })
    const batch = writeBatch(db)
    batch.set(ref('ingredients', ingredient.id), ingredient)
    queue(batch)
  }

  const saveWeight = (date, weight, deleteMeasurement = false) => {
    if (!date || date > localDate(profile.timezone)) throw new Error('Choose today or a past date.')
    const kg = Number(weight)
    if (!deleteMeasurement && (!Number.isFinite(kg) || kg < 30 || kg > 350)) throw new Error('Enter a supported weight between 30 and 350 kg.')
    const remaining = data.weights.filter(item => item.date !== date)
    if (!deleteMeasurement) remaining.push({ date, weight: kg })
    remaining.sort((a, b) => a.date.localeCompare(b.date))
    const newestWeight = remaining.at(-1)?.weight ?? profile.startWeight
    const next = { ...profile, weight: newestWeight }
    const batch = writeBatch(db)
    if (deleteMeasurement) batch.delete(ref('weights', date))
    else batch.set(ref('weights', date), { date, weight: kg })
    if (newestWeight !== profile.weight) addProfileToBatch(batch, next, calculateProfile(next))
    queue(batch)
  }

  const saveReminder = (date, status, until = '') => {
    const batch = writeBatch(db)
    batch.set(ref('reminders', date), { date, status, until })
    queue(batch)
  }

  const resetDevice = async discard => {
    if (pending && !online && !discard) throw new Error('Reconnect to sync, or explicitly discard the unsynced changes.')
    if (pending && !discard) {
      let timeout
      try {
        await Promise.race([
          waitForPendingWrites(db),
          new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Sync is taking too long. Reconnect and try again.')), 20000) }),
        ])
      } finally { clearTimeout(timeout) }
    }
    resetInProgress.current = true
    try {
      await terminate(db)
      await clearIndexedDbPersistence(db)
      await signOut(auth)
      sessionStorage.removeItem(guestSessionKey)
      window.location.reload()
    } catch (exception) {
      setError(`Could not clear this device: ${exception.message}. Close other BiteDay tabs and reload before retrying.`)
      setRequiresReload(true)
      resetInProgress.current = false
      throw exception
    }
  }

  return {
    user, profile, ...data, ready, authReady, error, pending, online, cloudReady, accountConflict, requiresReload,
    guestAllowed: Boolean(user?.isAnonymous && user.uid === guestUid),
    continueGuest, loginWithGoogle, downloadGuestBackup, keepGuestAccount, switchToExistingGoogle,
    clearError: () => setError(''),
    retry: () => { setError(''); setRetry(value => value + 1) },
    saveProfile, saveMeal, saveEntry, remove, saveIngredient, saveWeight, saveReminder, resetDevice,
  }
}
