import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import VoiceMeal from './VoiceMeal'
import { foodLibrary } from './foods'
import { STARTER_MEALS } from './meals'
import { nutrition } from './domain'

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
  it('opens a clear recipe match directly for confirmation without changing the saved default', () => {
    const save = vi.fn()
    render(<VoiceMeal {...props} onSave={save} />)
    fireEvent.change(screen.getByLabelText('What I ate'), { target: { value: 'Greek yogurt with walnuts' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review ingredients' }))
    expect(screen.queryByRole('button', { name: 'Use usual recipe' })).not.toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Honey / agave' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Banana' })).toBeVisible()
    fireEvent.change(screen.getByLabelText('Grams 1'), { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to my day' }))
    expect(save.mock.calls[0][0].meal.ingredients[0].grams).toBe(150)
    expect(STARTER_MEALS.find(meal => meal.id === 'yogurt').ingredients[0].grams).toBe(200)
  })
  it('automatically calculates three omelette eggs and other spoken portions before saving', () => {
    const save = vi.fn()
    render(<VoiceMeal {...props} onSave={save} />)
    fireEvent.change(screen.getByLabelText('What I ate'), { target: { value: '3 eggs omelette 20 grams parmesan 2 slices of bread' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review ingredients' }))
    expect(screen.getByLabelText('Grams 1')).toHaveValue(150)
    expect(screen.getByLabelText('Food 1')).toHaveValue('egg')
    expect(screen.getByText(/Estimated 3 eggs: 150 g/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Add to my day' })).toBeEnabled()
    expect(save).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Add to my day' }))
    const meal = save.mock.calls[0][0].meal
    expect(meal.ingredients.filter(item => item.id === 'egg')).toHaveLength(1)
    expect(meal.ingredients.find(item => item.id === 'egg').grams).toBe(150)
    expect(nutrition(meal).kcal).toBeCloseTo(nutrition(STARTER_MEALS.find(item => item.id === 'omelette')).kcal - 71.5)
  })
  it('does not choose an ambiguous TOTO recipe without the user selecting it', () => {
    const save = vi.fn()
    render(<VoiceMeal {...props} onSave={save} />)
    fireEvent.change(screen.getByLabelText('What I ate'), { target: { value: 'TOTO' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review ingredients' }))
    expect(screen.getByLabelText('Saved recipe')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Review selected recipe' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Saved recipe'), { target: { value: 'toto-salad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review selected recipe' }))
    expect(screen.getByLabelText('Meal name')).toHaveValue(STARTER_MEALS.find(meal => meal.id === 'toto-salad').name)
    expect(save).not.toHaveBeenCalled()
  })
  it('can reject default sides and rebuild from the spoken ingredients only', () => {
    render(<VoiceMeal {...props} onSave={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('What I ate'), { target: { value: '3 eggs omelette and 20 grams parmesan' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review ingredients' }))
    expect(screen.getByLabelText('Grams 3')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Use only spoken foods' }))
    expect(screen.getByLabelText('Grams 1')).toHaveValue(150)
    expect(screen.getByLabelText('Grams 2')).toHaveValue(20)
    expect(screen.queryByLabelText('Grams 3')).not.toBeInTheDocument()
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
