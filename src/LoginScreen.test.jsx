import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import LoginScreen from './LoginScreen'

const tracker = () => ({
  user: null, ready: true, online: true, cloudReady: true, pending: false,
  loginWithGoogle: vi.fn().mockResolvedValue(true),
  continueGuest: vi.fn().mockResolvedValue(),
  keepGuestAccount: vi.fn(),
})

describe('login choices', () => {
  it('offers Google and explicit guest access', async () => {
    const state = tracker()
    const success = vi.fn()
    render(<LoginScreen tracker={state} onSuccess={success} />)
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Continue as guest' }))
    await waitFor(() => expect(success).toHaveBeenCalledOnce())
    expect(state.continueGuest).toHaveBeenCalledOnce()
    expect(state.loginWithGoogle).not.toHaveBeenCalled()
  })
  it('shows cancelled sign-in without continuing into a new account', async () => {
    const state = tracker()
    const success = vi.fn()
    state.loginWithGoogle.mockRejectedValue({ code: 'auth/popup-closed-by-user' })
    render(<LoginScreen tracker={state} onSuccess={success} />)
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in was cancelled')
    expect(success).not.toHaveBeenCalled()
    expect(state.continueGuest).not.toHaveBeenCalled()
  })
  it('blocks an existing-account switch until a guest backup is saved and acknowledged', async () => {
    const state = { ...tracker(), accountConflict: true, downloadGuestBackup: vi.fn(), switchToExistingGoogle: vi.fn() }
    render(<LoginScreen tracker={state} onSuccess={vi.fn()} />)
    const switchButton = screen.getByRole('button', { name: 'Use existing Google account' })
    expect(switchButton).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Download guest backup' }))
    expect(state.downloadGuestBackup).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(switchButton)
    await waitFor(() => expect(state.switchToExistingGoogle).toHaveBeenCalledWith(true))
  })
})
