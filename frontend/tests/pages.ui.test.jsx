import { render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../src/services/api.js', () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
  riskApi: {
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
  },
  goalsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  portfoliosApi: {
    list: vi.fn(),
    optimize: vi.fn(),
  },
  analyticsApi: {
    simulateGoal: vi.fn(),
    goalSimulation: vi.fn(),
    inflationImpact: vi.fn(),
    inflation: vi.fn(),
  },
}))

import { authApi, riskApi, goalsApi, portfoliosApi, analyticsApi } from '../src/services/api.js'
import { AuthProvider } from '../src/context/AuthContext.jsx'
import Register from '../src/pages/Register.jsx'
import RiskProfile from '../src/pages/RiskProfile.jsx'
import Goals from '../src/pages/Goals.jsx'

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  localStorage.setItem('optiwealth_access_token', 'valid_tok')
  authApi.me.mockResolvedValue({ id: 1, email: 'investor@optiwealth.in' })
  portfoliosApi.list.mockResolvedValue([])
  analyticsApi.simulateGoal.mockResolvedValue({})
  analyticsApi.goalSimulation.mockResolvedValue({})
  analyticsApi.inflationImpact.mockResolvedValue({})
  analyticsApi.inflation.mockResolvedValue({})
})

describe('Register Page', () => {
  it('renders email/password inputs and link to login', () => {
    localStorage.clear()
    render(
      <MemoryRouter>
        <AuthProvider>
          <Register />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(document.querySelector('input[type="email"]')).toBeInTheDocument()
    expect(document.querySelector('input[type="password"]')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /log in|sign in/i })).toHaveAttribute('href', '/login')
  })
})

describe('RiskProfile Page', () => {
  it('loads and displays an existing Moderate risk profile score', async () => {
    riskApi.get.mockResolvedValue({
      max_acceptable_loss: 50000,
      investment_horizon_years: 10,
      risk_score: 4,
      max_loss_percentage: 10,
      reference_investment: 500000,
    })

    render(
      <MemoryRouter>
        <AuthProvider>
          <RiskProfile />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText(/Score 4\/10/i)).toBeInTheDocument()
    expect(screen.getByText(/Moderate \(Balanced Growth\)/i)).toBeInTheDocument()
  })

  it('renders cleanly when user has no saved profile yet (404)', async () => {
    riskApi.get.mockRejectedValue({ status: 404, message: 'Not found' })

    render(
      <MemoryRouter>
        <AuthProvider>
          <RiskProfile />
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(riskApi.get).toHaveBeenCalled()
    })
    expect(document.querySelector('form')).toBeInTheDocument()
  })
})

describe('Goals Page', () => {
  it('renders saved financial goals with runway countdown', async () => {
    goalsApi.list.mockResolvedValue([
      {
        id: 101,
        name: 'Dream Home Down Payment',
        category: 'house_down_payment',
        target_amount: 2500000,
        target_date: '2032-06-01',
      },
    ])

    render(
      <MemoryRouter>
        <AuthProvider>
          <Goals />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('Dream Home Down Payment')).toBeInTheDocument()
    expect(screen.getByText(/runway/i)).toBeInTheDocument()
  })

  it('renders cleanly when no goals exist yet', async () => {
    goalsApi.list.mockResolvedValue([])

    render(
      <MemoryRouter>
        <AuthProvider>
          <Goals />
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(goalsApi.list).toHaveBeenCalled()
    })
    expect(screen.getByText(/Retirement/i)).toBeInTheDocument()
  })
})
