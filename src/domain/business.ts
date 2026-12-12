import { UNIT_COST, money } from './data'
import type { OperationStep, Operations, SimulationState } from './types'

const BASE_REVENUE = 184640
const BASE_ORDERS = 24
const MARKETING_SPEND = 4800
const OPENING_CASH = 48000

export function businessMetrics(state: SimulationState) {
  const newOrders = state.orders.filter((order) => order.merchantId === 'nova')
  const sales = newOrders.reduce((sum, order) => sum + order.price, 0)
  const revenue = BASE_REVENUE + sales
  const profit =
    BASE_REVENUE - BASE_ORDERS * UNIT_COST + newOrders.reduce((sum, order) => sum + order.profit, 0)
  const trend = [12160, 30960, 45110, 82600, 95700, 132230, 146900, revenue].map((value, i) => ({
    day: ['01', '05', '09', '13', '17', '21', '25', '30'][i],
    revenue: value,
  }))
  return {
    revenue,
    profit,
    grossMargin: (100 * profit) / revenue,
    orders: BASE_ORDERS + newOrders.length,
    marketingSpend: MARKETING_SPEND,
    inventory: state.inventory,
    roas: 28800 / MARKETING_SPEND,
    cash: OPENING_CASH + sales - state.procurementSpend,
    procurementSpend: state.procurementSpend,
    trend,
  }
}

export function idleOperations(): Operations {
  return { status: 'idle', stage: 'Standby', cursor: 0, steps: [], quantity: 0, cost: 0, decision: '' }
}

const SHIP_FORECAST = 10
const RESERVE = 2
export function advanceOperations(state: SimulationState): SimulationState {
  const { ops } = state
  if (ops.status !== 'running') return state
  const metrics = businessMetrics(state)
  const step = (
    stage: string,
    agent: OperationStep['agent'],
    output: string,
    fields: Partial<Operations> = {}
  ) => ({
    ...state,
    ops: {
      ...ops,
      cursor: ops.cursor + 1,
      stage,
      steps: [...ops.steps, { stage, agent, output }],
      ...fields,
    },
  })
  switch (ops.cursor) {
    case 0:
      return step('Observe', 'inventory', 'Warehouse count confirmed at ' + state.inventory + ' units.')
    case 1: {
      const diagnosed = step(
        'Diagnose',
        'inventory',
        state.inventory < SHIP_FORECAST + RESERVE
          ? 'Current stock is below the projected demand and safety reserve.'
          : 'Stock already covers the projected demand and safety reserve.'
      )
      diagnosed.ops.steps.push({
        stage: 'Diagnose',
        agent: 'sales',
        output:
          'Forecast: ' +
          SHIP_FORECAST +
          ' units over the next selling period, plus a ' +
          RESERVE +
          '-unit safety reserve.',
      })
      return diagnosed
    }
    case 2: {
      const gap = Math.max(0, SHIP_FORECAST + RESERVE - state.inventory)
      const quantity = Math.min(gap, Math.floor(metrics.cash / UNIT_COST))
      const planned = step(
        'Plan',
        'inventory',
        'Replenishment request: ' + gap + ' units to reach the forecast and reserve.',
        { quantity, cost: quantity * UNIT_COST }
      )
      planned.ops.steps.push({
        stage: 'Plan',
        agent: 'finance',
        output:
          'Funding available: ' + money(metrics.cash) + '. Approved budget covers ' + quantity + ' units.',
      })
      return planned
    }
    case 3: {
      if (!ops.quantity) {
        const reason =
          state.inventory >= SHIP_FORECAST + RESERVE
            ? 'Stock already covers the forecast and reserve.'
            : 'Available cash cannot fund a unit.'
        return step('Plan', 'ceo', reason, { decision: reason })
      }
      const decision =
        'Restock ' + ops.quantity + ' units for ' + money(ops.cost) + '. Founder approval required.'
      return step('Plan', 'ceo', decision, { status: 'approval', decision })
    }
    case 4: {
      if (!ops.quantity) return step('Execute', 'inventory', 'Hold current inventory. No purchase was made.')
      if (ops.cost > metrics.cash)
        return step('Execute', 'finance', 'Purchase declined: insufficient cash.', {
          status: 'rejected',
          decision: 'Insufficient cash.',
        })
      const next = step(
        'Execute',
        'inventory',
        ops.quantity + ' units received. Purchase cost ' + money(ops.cost) + '.'
      )
      return {
        ...next,
        inventory: state.inventory + ops.quantity,
        procurementSpend: state.procurementSpend + ops.cost,
      }
    }
    case 5:
      return step(
        'Evaluate',
        'ceo',
        'Closing inventory: ' + state.inventory + ' units. Cash remaining: ' + money(metrics.cash) + '.',
        { status: 'completed' }
      )
    default:
      return state
  }
}
