import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import { businessMetrics } from '../domain/business'
import { UNIT_COST } from '../domain/data'
import { minimumSellingPrice, rankOffers } from '../domain/market'
import { initialState, simulationReducer } from '../domain/runtime'
import type { SimulationActions, SimulationState } from '../domain/types'

export const STORAGE_KEY = 'nexus.commerce.simulation.v1'

function restore(): SimulationState {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (!value) return initialState()
    const saved = JSON.parse(value)
    if (
      saved?.version !== 1 ||
      typeof saved.runtime?.cursor !== 'number' ||
      !Array.isArray(saved.messages) ||
      !Array.isArray(saved.ops?.steps) ||
      !Array.isArray(saved.orders) ||
      !Array.isArray(saved.submitted) ||
      !saved.statuses ||
      !Number.isFinite(saved.minMargin) ||
      !Number.isSafeInteger(saved.inventory) ||
      !Number.isFinite(saved.procurementSpend)
    )
      return initialState()
    return saved
  } catch {
    return initialState()
  }
}

interface SimulationContextValue {
  state: SimulationState
  actions: SimulationActions
  offers: ReturnType<typeof rankOffers>
  metrics: ReturnType<typeof businessMetrics>
  minimumPrice: number
}
const SimulationContext = createContext<SimulationContextValue | null>(null)

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(simulationReducer, undefined, restore)
  const { runtime, ops, deal, rfq } = state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* In-memory simulation still works when browser storage is full or disabled. */
    }
  }, [state])
  useEffect(() => {
    if (runtime.status !== 'running') return
    const tick = window.setTimeout(() => dispatch({ type: 'networkTick' }), 720)
    return () => window.clearTimeout(tick)
  }, [runtime, rfq?.id])
  useEffect(() => {
    if (ops.status !== 'running') return
    const tick = window.setTimeout(() => dispatch({ type: 'opsTick' }), 900)
    return () => window.clearTimeout(tick)
  }, [ops])
  const actions = useMemo<SimulationActions>(
    () => ({
      publish: (demand) => dispatch({ type: 'publish', demand }),
      setStrategy: (strategy) => dispatch({ type: 'setStrategy', strategy }),
      setConstraints: (budget, deadline) => dispatch({ type: 'setConstraints', budget, deadline }),
      setMargin: (percent) => dispatch({ type: 'setMargin', percent }),
      start: () => dispatch({ type: 'start' }),
      pause: () => dispatch({ type: 'pause' }),
      resume: () => dispatch({ type: 'resume' }),
      resetNetwork: () => dispatch({ type: 'resetNetwork' }),
      negotiate: (id) => dispatch({ type: 'negotiate', id }),
      selectOffer: (id) => dispatch({ type: 'selectOffer', id }),
      continueNegotiation: () => dispatch({ type: 'continueNegotiation' }),
      rejectDeal: () => dispatch({ type: 'rejectDeal' }),
      confirmDeal: () => {
        if (rfq && deal)
          dispatch({ type: 'confirmDeal', id: deal.merchantId, rfqId: rfq.id, price: deal.price })
      },
      runOps: () => dispatch({ type: 'runOps' }),
      approvePlan: () => dispatch({ type: 'approvePlan' }),
      rejectPlan: () => dispatch({ type: 'rejectPlan' }),
      resetDemo: () => dispatch({ type: 'resetDemo' }),
    }),
    [rfq, deal]
  )
  const value: SimulationContextValue = {
    state,
    actions,
    offers: rankOffers(state),
    metrics: businessMetrics(state),
    minimumPrice: minimumSellingPrice(UNIT_COST, state.minMargin),
  }
  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>
}

export function useSimulation() {
  const value = useContext(SimulationContext)
  if (!value) throw new Error('Wrap the app in SimulationProvider.')
  return value
}
