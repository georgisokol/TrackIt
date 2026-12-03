import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, signInAnonymously, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, collection, doc, onSnapshot, terminate, waitForPendingWrites, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { calculateProfile, localDate, nutrition, targetForDate } from './domain'
import { SEED_VERSION, STARTER_MEALS } from './meals'

let loginPromise

export function useTracker() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [data, setData] = useState({ meals: [], entries: [], days: [], revisions: [], weights: [], reminders: [], ingredients: [] })
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [cloudReady, setCloudReady] = useState(false)
  const [retry, setRetry] = useState(0)
  const resetInProgress = useRef(false)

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
    const loaded = new Set()
    const writes = new Map()
    const sources = new Map()
    const report = exception => { if (alive) setError(`Cloud connection: ${exception.message}`) }
    const finish = (key, metadata) => {
      loaded.add(key)
      writes.set(key, metadata.hasPendingWrites)
      sources.set(key, !metadata.fromCache)
      setPending([...writes.values()].some(Boolean))
      setCloudReady(sources.size === 8 && [...sources.values()].every(Boolean))
      if (loaded.size === 8) setReady(true)
    }
    const authSubscription = onAuthStateChanged(auth, current => {
      if (!alive || resetInProgress.current) return
      subscriptions.forEach(unsubscribe => unsubscribe())
      subscriptions = []
      loaded.clear()
      writes.clear()
      sources.clear()
      setReady(false)
      setUser(current)
      if (!current) {
        if (!loginPromise) {
          loginPromise = signInAnonymously(auth).finally(() => { loginPromise = null })
        }
        loginPromise.catch(report)
        return
      }
      const profileRef = doc(db, 'users', current.uid, 'settings', 'profile')
      subscriptions.push(onSnapshot(profileRef, { includeMetadataChanges: true }, snapshot => {
        if (!alive) return
        if (!snapshot.exists() && snapshot.metadata.fromCache && navigator.onLine) return
        setProfile(snapshot.exists() ? snapshot.data() : null)
        finish('profile', snapshot.metadata)
      }, report))
      for (const key of ['meals', 'entries', 'days', 'revisions', 'weights', 'reminders', 'ingredients']) {
        subscriptions.push(onSnapshot(collection(db, 'users', current.uid, key), { includeMetadataChanges: true }, snapshot => {
          if (!alive) return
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
      window.location.reload()
    } catch (exception) {
      setError(`Could not clear this device: ${exception.message}. Close other BiteDay tabs and reload before retrying.`)
      resetInProgress.current = false
      throw exception
    }
  }

  return {
    user, profile, ...data, ready, error, pending, online, cloudReady,
    clearError: () => setError(''),
    retry: () => { setError(''); setRetry(value => value + 1) },
    saveProfile, saveMeal, saveEntry, remove, saveIngredient, saveWeight, saveReminder, resetDevice,
  }
}
