import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ProfileForm from './ProfileForm'

vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

function fillBody(age = '30') {
  fireEvent.change(screen.getByLabelText('Age'), { target: { value: age } })
  fireEvent.change(screen.getByLabelText('Equation sex'), { target: { value: 'male' } })
  fireEvent.change(screen.getByLabelText('Height (cm)'), { target: { value: '180' } })
  fireEvent.change(screen.getByLabelText('Current weight (kg)'), { target: { value: '80' } })
}

describe('short setup screens', () => {
  it('keeps body and activity choices when going back, and saves only after the goal step', () => {
    const save = vi.fn()
    render(<ProfileForm onSave={save} />)
    expect(screen.getByRole('heading', { name: 'A little about you.' })).toBeVisible()
    expect(screen.queryByLabelText('Goal weight (kg)')).not.toBeInTheDocument()
    fillBody()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading', { name: 'How does your day move?' })).toBeVisible()
    fireEvent.click(screen.getByRole('radio', { name: /Moderately active/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByLabelText('Current weight (kg)')).toHaveValue(80)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('radio', { name: /Moderately active/ })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading', { name: 'Where would you like to go?' })).toBeVisible()
    expect(save).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Goal weight (kg)'), { target: { value: '75' } })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Let’s start tracking' }))
    expect(save).toHaveBeenCalledOnce()
    expect(save.mock.calls[0][0]).toMatchObject({ weight: '80', goalWeight: '75', activity: 'moderate' })
  })
  it('does not advance from unsupported body inputs', () => {
    const save = vi.fn()
    render(<ProfileForm onSave={save} />)
    fillBody('16')
    fireEvent.submit(screen.getByRole('button', { name: 'Next' }).closest('form'))
    expect(screen.getByRole('alert')).toHaveTextContent('Adult age')
    expect(screen.getByRole('heading', { name: 'A little about you.' })).toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })
  it('allows maintenance without entering a goal weight', () => {
    const save = vi.fn()
    render(<ProfileForm onSave={save} />)
    fillBody()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Maintain', exact: true }))
    expect(screen.queryByLabelText('Goal weight (kg)')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Let’s start tracking' }))
    expect(save).toHaveBeenCalledOnce()
    expect(save.mock.calls[0][0]).toMatchObject({ mode: 'maintain', goalWeight: '' })
  })
})
