import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleAuthProvider, linkWithPopup, signInWithPopup } from 'firebase/auth'
import { connectGoogle } from './auth-flow'

vi.mock('firebase/auth', () => {
  class Provider {
    setCustomParameters = vi.fn()
    static credentialFromError = vi.fn()
  }
  return { GoogleAuthProvider: Provider, linkWithPopup: vi.fn(), signInWithPopup: vi.fn() }
})

beforeEach(() => vi.clearAllMocks())

describe('Google account connection', () => {
  it('links a guest in place rather than replacing its data owner', async () => {
    const guest = { uid: 'existing-guest', isAnonymous: true }
    linkWithPopup.mockResolvedValue({ user: { uid: guest.uid, isAnonymous: false } })
    expect(await connectGoogle({ currentUser: guest })).toEqual({ status: 'signed-in' })
    expect(linkWithPopup).toHaveBeenCalledWith(guest, expect.any(GoogleAuthProvider))
    expect(signInWithPopup).not.toHaveBeenCalled()
  })
  it('signs in normally when there is no guest account', async () => {
    const auth = { currentUser: null }
    signInWithPopup.mockResolvedValue({ user: { uid: 'google-user' } })
    expect(await connectGoogle(auth)).toEqual({ status: 'signed-in' })
    expect(signInWithPopup).toHaveBeenCalledWith(auth, expect.any(GoogleAuthProvider))
  })
  it('leaves a colliding guest untouched and requires an explicit account choice', async () => {
    const credential = { providerId: 'google.com' }
    const error = { code: 'auth/credential-already-in-use' }
    linkWithPopup.mockRejectedValue(error)
    GoogleAuthProvider.credentialFromError.mockReturnValue(credential)
    expect(await connectGoogle({ currentUser: { uid: 'guest', isAnonymous: true } }))
      .toEqual({ status: 'existing-account', credential })
    expect(signInWithPopup).not.toHaveBeenCalled()
  })
  it('surfaces cancelled popups and does not silently fall back to guest', async () => {
    const error = { code: 'auth/popup-closed-by-user' }
    signInWithPopup.mockRejectedValue(error)
    await expect(connectGoogle({ currentUser: null })).rejects.toBe(error)
    expect(linkWithPopup).not.toHaveBeenCalled()
  })
})
