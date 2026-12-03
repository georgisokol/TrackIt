import { readFile } from 'node:fs/promises'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, describe, it } from 'vitest'

let environment
const meal = { name: 'Bajadera', type: 'quick', kcal: 300, protein: null }
beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: 'demo-biteday',
    firestore: { host: '127.0.0.1', port: 8080, rules: await readFile('firestore.rules', 'utf8') },
  })
})
afterAll(async () => { await environment?.cleanup() })

describe('private anonymous accounts', () => {
  it('allows valid personal meals and denies cross-account/unauthenticated access', async () => {
    const alice = environment.authenticatedContext('alice').firestore()
    const bob = environment.authenticatedContext('bob').firestore()
    const anonymous = environment.unauthenticatedContext().firestore()
    await assertSucceeds(setDoc(doc(alice, 'users/alice/meals/test'), meal))
    await assertFails(getDoc(doc(bob, 'users/alice/meals/test')))
    await assertFails(setDoc(doc(bob, 'users/alice/meals/overwrite'), meal))
    await assertFails(getDoc(doc(anonymous, 'users/alice/meals/test')))
  })
  it('rejects invalid meal calories and weight documents', async () => {
    const alice = environment.authenticatedContext('alice').firestore()
    await assertFails(setDoc(doc(alice, 'users/alice/meals/negative'), { ...meal, kcal: -1 }))
    await assertFails(setDoc(doc(alice, 'users/alice/weights/2026-12-03'), { date: '2026-12-03', weight: -10 }))
    await assertSucceeds(setDoc(doc(alice, 'users/alice/weights/2026-12-03'), { date: '2026-12-03', weight: 80 }))
  })
  it('permits snapshots with unknown protein but rejects invalid slots and day targets', async () => {
    const alice = environment.authenticatedContext('alice').firestore()
    const entry = { date: '2026-12-03', slot: 'snack', meal, kcal: 300, protein: 0, proteinComplete: false, createdAt: 1 }
    await assertSucceeds(setDoc(doc(alice, 'users/alice/entries/test'), entry))
    await assertFails(setDoc(doc(alice, 'users/alice/entries/bad'), { ...entry, slot: 'whatever' }))
    await assertFails(setDoc(doc(alice, 'users/alice/days/2026-12-03'), { date: '2026-12-03', calculation: { target: 0, maintenance: 2700, proteinTarget: 100 } }))
  })
})
