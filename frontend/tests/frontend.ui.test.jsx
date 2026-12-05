import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

vi.mock('../src/services/api.js', () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
}))

import { authApi } from '../src/services/api.js'
import { AuthProvider, useAuth } from '../src/context/AuthContext.jsx'
import ProtectedRoute from '../src/components/ProtectedRoute.jsx'
import Login from '../src/pages/Login.jsx'
import Landing from '../src/pages/Landing.jsx'

function LocationDisplay() {
  const loc = useLocation()
  return <div data-testid="loc">{loc.pathname}|{loc.state?.from || ''}</div>
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

describe('ProtectedRoute', () => {
  it('shows checking state while session is loading', () => {
    localStorage.setItem('optiwealth_access_token', 'tok_123')
    authApi.me.mockImplementation(() => new Promise(() => {}))

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <ProtectedRoute><div>Secret Dashboard</div></ProtectedRoute>
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText(/checking your session/i)).toBeInTheDocument()
  })

  it('redirects unauthenticated users to /login and preserves origin', async () => {
    render(
      <MemoryRouter initialEntries={['/goals']}>
        <AuthProvider>
          <Routes>
            <Route path="/goals" element={<ProtectedRoute><div>My Goals</div></ProtectedRoute>} />
            <Route path="/login" element={<LocationDisplay />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/login|/goals')
    })
  })

  it('renders protected children when authenticated', async () => {
    localStorage.setItem('optiwealth_access_token', 'valid_tok')
    authApi.me.mockResolvedValue({ id: 1, email: 'investor@optiwealth.in' })

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <ProtectedRoute><div>Secret Dashboard</div></ProtectedRoute>
        </AuthProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('Secret Dashboard')).toBeInTheDocument()
  })
})

describe('AuthProvider & useAuth', () => {
  it('clears stored token when authApi.me fails with 401', async () => {
    localStorage.setItem('optiwealth_access_token', 'expired_tok')
    authApi.me.mockRejectedValue({ status: 401, message: 'Unauthorized' })

    function Probe() {
      const { user, checking } = useAuth()
      return <div>{checking ? 'loading' : user ? user.email : 'guest'}</div>
    }

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )

    expect(await screen.findByText('guest')).toBeInTheDocument()
    expect(localStorage.getItem('optiwealth_access_token')).toBeNull()
  })

  it('supports logout clearing token and user', async () => {
    localStorage.setItem('optiwealth_access_token', 'valid_tok')
    authApi.me.mockResolvedValue({ id: 1, email: 'user@test.com' })

    function Probe() {
      const { user, logout } = useAuth()
      return (
        <div>
          <span>{user ? user.email : 'signed-out'}</span>
          <button onClick={logout}>Sign Out</button>
        </div>
      )
    }

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    )

    expect(await screen.findByText('user@test.com')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Sign Out'))
    expect(screen.getByText('signed-out')).toBeInTheDocument()
    expect(localStorage.getItem('optiwealth_access_token')).toBeNull()
  })
})

describe('Login Page', () => {
  it('pre-fills email and shows notice after registration redirect', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { registeredEmail: 'new@optiwealth.in' } }]}>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole('status')).toHaveTextContent(/account created successfully/i)
    const emailInput = document.querySelector('input[type="email"]')
    expect(emailInput).toHaveValue('new@optiwealth.in')
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register')
  })

  it('logs in and redirects to /dashboard on success', async () => {
    authApi.login.mockResolvedValue({ access_token: 'fresh_jwt' })
    authApi.me.mockResolvedValue({ id: 2, email: 'demo@optiwealth.in' })

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<div>Dashboard Loaded</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    )

    fireEvent.change(document.querySelector('input[type="email"]'), { target: { value: 'demo@optiwealth.in' } })
    fireEvent.change(document.querySelector('input[type="password"]'), { target: { value: 'StrongPass123!' } })
    fireEvent.click(screen.getByRole('button', { name: /log in/i }))

    expect(await screen.findByText('Dashboard Loaded')).toBeInTheDocument()
    expect(localStorage.getItem('optiwealth_access_token')).toBe('fresh_jwt')
  })

  it('shows error alert when login fails', async () => {
    authApi.login.mockRejectedValue(new Error('Invalid email or password'))

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    )

    fireEvent.change(document.querySelector('input[type="email"]'), { target: { value: 'bad@optiwealth.in' } })
    fireEvent.change(document.querySelector('input[type="password"]'), { target: { value: 'wrong' } })
    fireEvent.click(screen.getByRole('button', { name: /log in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i)
  })
})

describe('Landing Page', () => {
  it('renders OptiWealth headline and navigation links', () => {
    render(
      <MemoryRouter>
        <AuthProvider><Landing /></AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByText(/make your money/i)).toBeInTheDocument()
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0)
  })
})

