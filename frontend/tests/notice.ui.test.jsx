import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import { describe, it, expect, vi } from 'vitest'
import Notice from '../src/components/Notice.jsx'

describe('Notice UI component', () => {
  it('renders nothing when children is empty', () => {
    const { container } = render(<Notice type="info" />)
    expect(container.firstChild).toBeNull()
  })

  it('renders a success notice with status role', () => {
    render(<Notice type="success">Profile saved!</Notice>)
    const banner = screen.getByRole('status')
    expect(banner).toHaveTextContent('Profile saved!')
    expect(banner).toHaveClass('notice-success')
    expect(screen.queryByRole('button', { name: 'Dismiss message' })).not.toBeInTheDocument()
  })

  it('renders an error notice with alert role', () => {
    render(<Notice type="error">Invalid credentials</Notice>)
    const banner = screen.getByRole('alert')
    expect(banner).toHaveTextContent('Invalid credentials')
    expect(banner).toHaveClass('notice-error')
  })

  it('calls onClose when the dismiss button is clicked', () => {
    const onClose = vi.fn()
    render(<Notice type="info" onClose={onClose}>Session updated</Notice>)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
