import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PortionForm } from './MealForms'

const source = { name: 'Rice & chicken', type: 'recipe', servings: 2, ingredients: [
  { id: 'rice', name: 'Cooked rice', grams: 600, kcalPer100: 130, proteinPer100: 2.7, basis: 'cooked' },
  { id: 'chicken', name: 'Raw chicken', grams: 300, kcalPer100: 120, proteinPer100: 22.5, basis: 'raw' },
] }
const props = { source, initialDate: '2026-12-03', initialSlot: 'dinner', today: '2026-12-03', needsHistoricalTarget: () => false, onCancel: vi.fn() }

describe('quick portion flow', () => {
  it('logs an adjusted serving without changing the library recipe', () => {
    const save = vi.fn()
    render(<PortionForm {...props} onSave={save} />)
    expect(screen.getByLabelText('Cooked rice grams')).toHaveValue(300)
    fireEvent.change(screen.getByLabelText('Cooked rice grams'), { target: { value: '200' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to my day' }))
    expect(save.mock.calls[0][0].meal.ingredients[0].grams).toBe(200)
    expect(save.mock.calls[0][0].slot).toBe('dinner')
    expect(source.ingredients[0].grams).toBe(600)
  })
  it('discards without saving and prevents duplicate confirmation', () => {
    const save = vi.fn()
    const cancel = vi.fn()
    render(<PortionForm {...props} onSave={save} onCancel={cancel} />)
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(cancel).toHaveBeenCalledOnce()
    expect(save).not.toHaveBeenCalled()
    const button = screen.getByRole('button', { name: 'Add to my day' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(save).toHaveBeenCalledOnce()
  })
})
