import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import VoiceMeal from './VoiceMeal'
import { foodLibrary } from './foods'
import { STARTER_MEALS } from './meals'

const foods = foodLibrary()
const props = { foods, meals: STARTER_MEALS, today: '2026-12-03', needsHistoricalTarget: () => false, onCancel: vi.fn() }

describe('voice meal review', () => {
  it('offers free typed fallback and requires preparation confirmation before logging edited quantities', () => {
    vi.stubGlobal('SpeechRecognition', undefined)
    vi.stubGlobal('webkitSpeechRecognition', undefined)
    const save = vi.fn()
    render(<VoiceMeal {...props} onSave={save} />)
    fireEvent.click(screen.getByRole('button', { name: 'Start microphone' }))
    expect(screen.getByRole('alert')).toHaveTextContent('keyboard')
    fireEvent.change(screen.getByLabelText('What I ate'), { target: { value: 'For lunch I ate 2 slices turkey approximately 350 grams and 200 grams fries' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review ingredients' }))
    expect(screen.getByLabelText('Grams 1')).toHaveValue(350)
    expect(screen.getByRole('button', { name: 'Add to my day' })).toBeDisabled()
    expect(save).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Food 1'), { target: { value: 'turkey-cooked' } })
    fireEvent.change(screen.getByLabelText('Grams 2'), { target: { value: '100' } })
    expect(screen.getByText('827')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Add to my day' }))
    expect(save).toHaveBeenCalledOnce()
    expect(save.mock.calls[0][0].meal.ingredients.map(item => [item.id, item.grams])).toEqual([['turkey-cooked', 350], ['fries', 100]])
    vi.unstubAllGlobals()
  })
  it('asks about a usual recipe and lets its ingredients be edited without changing the saved default', () => {
    const save = vi.fn()
    render(<VoiceMeal {...props} onSave={save} />)
    fireEvent.change(screen.getByLabelText('What I ate'), { target: { value: 'Greek yogurt with walnuts' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review ingredients' }))
    expect(screen.getByRole('button', { name: 'Use usual recipe' })).toBeVisible()
    expect(save).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Use usual recipe' }))
    expect(screen.getByRole('heading', { name: 'Honey / agave' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Banana' })).toBeVisible()
    fireEvent.change(screen.getByLabelText('Grams 1'), { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to my day' }))
    expect(save.mock.calls[0][0].meal.ingredients[0].grams).toBe(150)
    expect(STARTER_MEALS.find(meal => meal.id === 'yogurt').ingredients[0].grams).toBe(200)
  })
  it('captures English text, stops recording, and aborts on close', () => {
    const sessions = []
    class Recognition {
      start = vi.fn()
      stop = vi.fn()
      abort = vi.fn()
      constructor() { sessions.push(this) }
    }
    vi.stubGlobal('SpeechRecognition', Recognition)
    const { unmount } = render(<VoiceMeal {...props} onSave={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Start microphone' }))
    const session = sessions[0]
    expect(session.lang).toBe('en-US')
    act(() => session.onresult({ results: [[{ transcript: '300 grams cooked chicken' }]] }))
    expect(screen.getByLabelText('What I ate')).toHaveValue('300 grams cooked chicken')
    fireEvent.click(screen.getByRole('button', { name: 'Stop listening' }))
    expect(session.stop).toHaveBeenCalledOnce()
    act(() => session.onend())
    expect(screen.getByRole('button', { name: 'Review ingredients' })).toBeEnabled()
    unmount()
    expect(session.abort).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })
  it('surfaces microphone permission errors and keeps text entry usable', () => {
    let session
    class Recognition {
      start() {}
      abort() {}
      constructor() { session = this }
    }
    vi.stubGlobal('SpeechRecognition', Recognition)
    render(<VoiceMeal {...props} onSave={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Start microphone' }))
    act(() => session.onerror({ error: 'not-allowed' }))
    expect(screen.getByRole('alert')).toHaveTextContent('permission')
    expect(screen.getByLabelText('What I ate')).not.toHaveAttribute('readonly')
    vi.unstubAllGlobals()
  })
})
