import { DEFAULT_DEMAND, MERCHANTS, UNIT_COST, money } from './data'
import type { Demand, MerchantId, Offer, SimulationState, Strategy } from './types'

export const WEIGHTS: Record<Strategy, readonly [number, number, number, number]> = {
  quality: [0.1, 0.35, 0.15, 0.4],
  balanced: [0.3, 0.25, 0.2, 0.25],
  price: [0.65, 0.15, 0.1, 0.1],
}

export const MAX_NEGOTIATION_ROUNDS = 3

export function minimumSellingPrice(cost: number, percent: number) {
  // Integer arithmetic prevents ceiling an exact floor by an extra yuan.
  return Math.ceil((cost * 10000) / (10000 - Math.round(percent * 100)))
}

export function currentStock(state: SimulationState, id: MerchantId) {
  if (id === 'nova') return state.inventory
  const merchant = MERCHANTS.find((m) => m.id === id)!
  return merchant.stock - state.orders.filter((o) => o.merchantId === id).length
}

export function floorFor(state: SimulationState, id: MerchantId) {
  if (id === 'nova') return minimumSellingPrice(UNIT_COST, state.minMargin)
  return id === 'atlas' ? 7200 : 7440
}

export function quotePrice(state: SimulationState, id: MerchantId) {
  return Math.max(MERCHANTS.find((m) => m.id === id)!.listPrice, floorFor(state, id))
}

function constraintFailure(price: number, hours: number, stock: number, demand: Demand): string {
  if (stock <= 0) return 'No units available.'
  if (hours > demand.deadline) return 'Delivery exceeds the ' + demand.deadline + '-hour deadline.'
  if (price > demand.budget) return money(price - demand.budget) + ' above the budget.'
  return ''
}

export function checkOffer(state: SimulationState, id: MerchantId, price: number) {
  if (!state.rfq) return 'Publish a demand first.'
  if (price < floorFor(state, id)) return 'The offered price is below the current profit floor.'
  return constraintFailure(
    price,
    MERCHANTS.find((m) => m.id === id)!.hours,
    currentStock(state, id),
    state.rfq
  )
}

export function rankOffers(state: SimulationState): Offer[] {
  const demand = state.rfq ?? DEFAULT_DEMAND
  const prices = MERCHANTS.map((m) => quotePrice(state, m.id))
  if (state.deal?.status === 'recommended' || state.deal?.status === 'ordered') {
    prices[MERCHANTS.findIndex((m) => m.id === state.deal!.merchantId)] = state.deal.price
  }
  const low = Math.min(...prices),
    high = Math.max(...prices)
  const [wp, wq, wd, wt] = WEIGHTS[demand.strategy]
  const rows = MERCHANTS.map((m, i) => {
    const price = prices[i],
      stock = currentStock(state, m.id)
    const relativePrice = high === low ? 1 : (high - price) / (high - low)
    const headroom = Math.max(0, 1 - price / demand.budget)
    const priceScore = 0.9 * relativePrice + 0.1 * headroom
    const deliveryScore = Math.max(0, 1 - m.hours / 96)
    const weighted = wp * priceScore + (wq * m.quality) / 100 + wd * deliveryScore + (wt * m.trust) / 100
    const budgetPenalty = Math.min(0.5, Math.max(0, price / demand.budget - 1))
    const delayPenalty = Math.min(0.4, Math.max(0, m.hours / demand.deadline - 1))
    const score = Math.round(Math.max(0, weighted - budgetPenalty - delayPenalty) * 1000) / 10
    const failure = constraintFailure(price, m.hours, stock, demand)
    let reason: string
    if (failure) reason = failure
    else if (m.id === 'nova')
      reason = 'Highest trust rating (' + m.trust + '/100) with strong local AI performance.'
    else if (m.id === 'atlas') reason = 'Value-focused hardware with ' + m.hours + '-hour delivery.'
    else reason = 'Fastest delivery and the strongest performance rating.'
    return {
      ...m,
      price,
      stock,
      score,
      eligible: !failure,
      rank: 0,
      reason,
      submitted: state.submitted.includes(m.id),
    }
  })
  return rows
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.price - b.price)
    .map((row, i) => ({ ...row, rank: i + 1 }))
}

export function negotiationTerms(state: SimulationState, id: MerchantId, round: number) {
  const initial = quotePrice(state, id)
  const floor = floorFor(state, id)
  const budget = state.rfq?.budget ?? DEFAULT_DEMAND.budget
  const bid = Math.min(budget, Math.round(initial * (round > 1 ? 0.925 : 0.94)))
  const target = round > 2 ? floor : Math.round(initial * (round > 1 ? 0.96 : 0.975))
  const price = bid >= floor ? bid : Math.max(floor, Math.min(target, budget))
  const failure = checkOffer(state, id, price)
  return { initial, floor, bid, price, failure }
}
