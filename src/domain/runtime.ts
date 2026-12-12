import { AGENT_NAMES, DEFAULT_DEMAND, MERCHANTS, UNIT_COST, money } from './data'
import { advanceOperations, idleOperations } from './business'
import {
  checkOffer,
  currentStock,
  floorFor,
  MAX_NEGOTIATION_ROUNDS,
  negotiationTerms,
  quotePrice,
  rankOffers,
} from './market'
import type {
  AgentId,
  AgentStatus,
  Deal,
  Demand,
  MerchantId,
  Message,
  Runtime,
  SimulationState,
  Strategy,
} from './types'

const NEGOTIATION_START = 10
const idleRuntime = (): Runtime => ({
  status: 'idle',
  stage: 'Standby',
  mode: 'quotes',
  cursor: 0,
  target: 'nova',
})
function idleStatuses() {
  return Object.fromEntries(Object.keys(AGENT_NAMES).map((id) => [id, 'Idle'])) as Record<
    AgentId,
    AgentStatus
  >
}
export function initialState(): SimulationState {
  return {
    version: 1,
    rfq: null,
    rfqSequence: 0,
    submitted: [],
    runtime: idleRuntime(),
    statuses: idleStatuses(),
    messages: [],
    deal: null,
    orders: [],
    minMargin: 8,
    inventory: 8,
    procurementSpend: 0,
    ops: idleOperations(),
  }
}

type Entry = [from: AgentId, to: AgentId, type: string, content: string, kind?: Message['kind']]
function record(state: SimulationState, ...entries: Entry[]) {
  const last = state.messages.at(-1)?.id ?? 0
  const tick = last + 1
  const time =
    'T+' + String(Math.floor(tick / 60)).padStart(2, '0') + ':' + String(tick % 60).padStart(2, '0')
  const messages: Message[] = entries.map(([from, to, type, content, kind = 'send'], i) => ({
    id: last + i + 1,
    time,
    from,
    to,
    type,
    content,
    kind,
    status: kind === 'system' ? 'Recorded' : 'Delivered',
  }))
  return { ...state, messages: [...state.messages, ...messages] }
}

function validConstraints(budget: number, deadline: number) {
  return Number.isSafeInteger(budget) && budget > 0 && Number.isSafeInteger(deadline) && deadline > 0
}
function publish(state: SimulationState, demand: Demand): SimulationState {
  if (!demand.text.trim() || !validConstraints(demand.budget, demand.deadline)) return state
  const rfqSequence = state.rfqSequence + 1
  const id = 'RFQ-' + String(rfqSequence).padStart(4, '0')
  return record(
    {
      ...state,
      rfqSequence,
      rfq: { ...demand, text: demand.text.trim(), id },
      submitted: [],
      deal: null,
      messages: [],
      statuses: { ...idleStatuses(), cai: 'Thinking' },
      runtime: { ...idleRuntime(), status: 'running', stage: 'Demand received' },
    },
    ['human', 'cai', 'DEMAND_PUBLISHED', id + ' · ' + demand.text.trim(), 'system']
  )
}

/** A tick is a serializable transition. UI navigation and refresh never own the clock. */
export function advanceNetwork(state: SimulationState): SimulationState {
  if (state.runtime.status !== 'running' || !state.rfq) return state
  const { runtime, rfq } = state
  const target = runtime.target
  const round = state.deal?.round || 1
  const terms = negotiationTerms(state, target, round)
  const next = (stage: string, active: Partial<Record<AgentId, AgentStatus>>, ...entries: Entry[]) =>
    record(
      {
        ...state,
        runtime: { ...runtime, stage, cursor: runtime.cursor + 1 },
        statuses: { ...idleStatuses(), ...active },
      },
      ...entries
    )
  const merchants = MERCHANTS.map((m) => m.id)
  switch (runtime.cursor) {
    case 0:
      return next('Analyzing demand', { cai: 'Thinking' }, [
        'cai',
        'cai',
        'INTENT_ANALYZED',
        'Laptop request · budget ' +
          money(rfq.budget) +
          ' · delivery in ' +
          rfq.deadline +
          'h · ' +
          rfq.strategy +
          ' preference.',
        'system',
      ])
    case 1:
      return next(
        'Broadcasting demand',
        { cai: 'Responding', nova: 'Thinking', atlas: 'Thinking', vertex: 'Thinking' },
        ...merchants.map((id): Entry => [
          'cai',
          id,
          'DEMAND_BROADCAST',
          rfq.id + ' · Requesting price, availability and delivery.',
        ])
      )
    case 2:
      return next(
        'Merchants assessing demand',
        { nova: 'Thinking', atlas: 'Thinking', vertex: 'Thinking', sales: 'Responding' },
        ...merchants.map((id): Entry => [
          id,
          'cai',
          'RFQ_RECEIVED',
          'Request received. Checking stock and pricing.',
          'receive',
        ])
      )
    case 3:
      return next(
        'Checking available stock',
        { inventory: 'Responding', sales: 'Thinking', nova: 'Thinking' },
        ['sales', 'inventory', 'INVENTORY_QUERY', 'Can we reserve one NovaBook for this request?'],
        ['inventory', 'sales', 'INVENTORY_CHECKED', state.inventory + ' NovaBook units available.', 'receive']
      )
    case 4:
      return next('Checking the list price', { finance: 'Responding', nova: 'Thinking' }, [
        'finance',
        'nova',
        'FINANCE_APPROVED',
        'Minimum margin ' + state.minMargin + '% sets the floor at ' + money(floorFor(state, 'nova')) + '.',
        'receive',
      ])
    case 5:
      return next('Authorizing quote', { ceo: 'Responding', nova: 'Responding' }, [
        'ceo',
        'nova',
        'QUOTE_REVIEW',
        state.inventory
          ? 'Release the approved offer to the buyer.'
          : 'Decline the request. Inventory is empty.',
        'receive',
      ])
    case 6:
    case 7:
    case 8: {
      const id = merchants[runtime.cursor - 6]
      const merchant = MERCHANTS.find((m) => m.id === id)!
      const price = quotePrice(state, id)
      const stock = currentStock(state, id)
      const offer = next('Receiving merchant quotes', { [id]: 'Responding', cai: 'Thinking' }, [
        id,
        'cai',
        stock ? 'OFFER_SUBMITTED' : 'OFFER_REJECTED',
        stock
          ? merchant.product + ' · ' + money(price) + ' · ' + merchant.hours + 'h delivery.'
          : 'No inventory available.',
        'receive',
      ])
      return { ...offer, submitted: Array.from(new Set([...state.submitted, id])) }
    }
    case 9: {
      const top = rankOffers(state)[0]
      const stage = 'Offers ranked'
      const ranked = next(stage, { cai: 'Thinking' }, [
        'cai',
        'human',
        'OFFERS_RANKED',
        top.eligible
          ? top.name + ' leads at ' + top.score + '/100 for the current constraints.'
          : 'No listed offer meets all current constraints.',
        'system',
      ])
      if (runtime.pendingSelection) return selectQuote(ranked, runtime.pendingSelection)
      if (runtime.mode !== 'quotes') return ranked
      return {
        ...ranked,
        runtime: { ...ranked.runtime, status: 'quoted' },
        statuses: { ...idleStatuses(), cai: 'Completed' },
      }
    }
    case 10: {
      const bid = next('Opening negotiation', { cai: 'Negotiating', [target]: 'Negotiating' }, [
        'cai',
        target,
        'COUNTER_OFFER',
        'We propose ' + money(terms.bid) + ' for one unit.',
      ])
      const deal: Deal = {
        merchantId: target,
        price: terms.bid,
        status: 'negotiating',
        round,
        reason: 'Buyer bid sent. Awaiting merchant review.',
      }
      return { ...bid, deal }
    }
    case 11:
      return next(
        'Requesting margin review',
        { [target]: 'Thinking', ...(target === 'nova' ? { finance: 'Thinking' as const } : {}) },
        [
          target,
          target === 'nova' ? 'finance' : target,
          'FINANCE_REVIEW',
          'Review the proposed ' + money(terms.bid) + ' against our price floor.',
        ]
      )
    case 12:
      return next(
        'Checking profit protection',
        { [target]: 'Thinking', ...(target === 'nova' ? { finance: 'Responding' as const } : {}) },
        [
          target === 'nova' ? 'finance' : target,
          target,
          'FINANCE_APPROVED',
          'Minimum authorized price: ' +
            money(terms.floor) +
            '. Buyer bid ' +
            (terms.bid >= terms.floor ? 'approved.' : 'falls below the floor. Counteroffer authorized.'),
          'receive',
        ]
      )
    case 13:
      return next('Reviewing the buyer bid', { [target]: 'Responding', cai: 'Negotiating' }, [
        target,
        'cai',
        terms.bid < terms.floor ? 'OFFER_REJECTED' : 'BID_APPROVED',
        terms.bid < terms.floor
          ? money(terms.bid) + ' falls below our profit floor.'
          : 'Your bid meets our pricing requirements.',
        'receive',
      ])
    case 14:
      return next('Returning final price', { [target]: 'Responding', cai: 'Thinking' }, [
        target,
        'cai',
        'COUNTER_OFFER',
        'Our final price is ' + money(terms.price) + ' for one unit.',
        'receive',
      ])
    case 15: {
      const reason =
        terms.failure || 'Price, delivery and merchant checks passed. Consumer confirmation required.'
      const result = next(
        terms.failure ? 'Negotiation closed' : 'Awaiting consumer confirmation',
        { cai: 'Completed', [target]: 'Completed' },
        [
          'cai',
          'human',
          terms.failure ? 'OFFER_REJECTED' : 'DEAL_RECOMMENDED',
          money(terms.price) + ' · ' + reason,
          'system',
        ]
      )
      return {
        ...result,
        runtime: { ...result.runtime, status: 'complete' },
        deal: {
          merchantId: target,
          price: terms.price,
          status: terms.failure ? 'failed' : 'recommended',
          reason,
          round,
        },
      }
    }
    default:
      return state
  }
}

function negotiate(state: SimulationState, target: MerchantId, round: number): SimulationState {
  if (!state.rfq || !state.submitted.includes(target) || state.deal?.status === 'ordered') return state
  const pendingQuotes = state.runtime.cursor < NEGOTIATION_START && state.submitted.length > 0
  return {
    ...state,
    runtime: {
      status: 'running',
      cursor: pendingQuotes ? state.runtime.cursor : NEGOTIATION_START,
      mode: 'negotiate',
      stage: pendingQuotes ? 'Finishing quote collection' : 'Opening negotiation',
      target,
    },
    deal: {
      merchantId: target,
      price: quotePrice(state, target),
      status: 'negotiating',
      round,
      reason: pendingQuotes
        ? 'Negotiation queued while remaining quotes arrive.'
        : 'Requesting a revised price.',
    },
  }
}

function selectQuote(state: SimulationState, id: MerchantId): SimulationState {
  const offer = rankOffers(state).find((o) => o.id === id)!
  const reason = offer.eligible ? 'Selected quote meets your budget and delivery deadline.' : offer.reason
  const selected = record(state, [
    'cai',
    'human',
    offer.eligible ? 'OFFER_SELECTED' : 'OFFER_REJECTED',
    offer.name + ' · ' + money(offer.price) + ' · ' + reason,
    'system',
  ])
  const round = state.deal?.merchantId === id && state.deal.status === 'recommended' ? state.deal.round : 0
  return {
    ...selected,
    statuses: { ...idleStatuses(), cai: 'Completed' },
    runtime: {
      ...state.runtime,
      status: 'complete',
      pendingSelection: undefined,
      stage: offer.eligible ? 'Awaiting consumer confirmation' : 'Offer unavailable',
    },
    deal: {
      merchantId: id,
      price: offer.price,
      round,
      status: offer.eligible ? 'recommended' : 'failed',
      reason,
    },
  }
}

function reprice(state: SimulationState, change: Entry): SimulationState {
  const deal = state.deal
  if (!state.rfq || deal?.status === 'ordered') return state
  let result = record(state, change)
  if (change[0] === 'finance' && state.submitted.includes('nova')) {
    const price =
      deal?.merchantId === 'nova' && deal.round && deal.status !== 'rejected'
        ? negotiationTerms(state, 'nova', deal.round).price
        : quotePrice(state, 'nova')
    result = record(result, [
      'nova',
      'cai',
      'PRICE_UPDATED',
      'The new margin policy sets our price at ' + money(price) + '.',
      'receive',
    ])
    if (deal && deal.merchantId !== 'nova') return result
  }
  if (!deal || deal.status === 'rejected') return result
  if (deal.status === 'negotiating') {
    const revised = negotiate(result, deal.merchantId, deal.round)
    return state.runtime.status === 'paused'
      ? { ...revised, runtime: { ...revised.runtime, status: 'paused' } }
      : revised
  }
  const { merchantId, round } = deal
  const price = round ? negotiationTerms(state, merchantId, round).price : quotePrice(state, merchantId)
  const failure = checkOffer(state, merchantId, price)
  const decision =
    failure || 'Revised terms meet the current constraints. Confirm the updated price to create the order.'
  result = record(result, [
    'cai',
    'human',
    failure ? 'OFFER_REJECTED' : 'DEAL_RECOMMENDED',
    money(price) + ' · ' + decision,
    'system',
  ])
  return {
    ...result,
    runtime: { ...result.runtime, stage: failure ? 'Negotiation closed' : 'Awaiting consumer confirmation' },
    deal: { ...deal, price, status: failure ? 'failed' : 'recommended', reason: decision },
  }
}

export type Action =
  | { type: 'publish'; demand: Demand }
  | { type: 'setStrategy'; strategy: Strategy }
  | { type: 'setConstraints'; budget: number; deadline: number }
  | { type: 'setMargin'; percent: number }
  | { type: 'negotiate' | 'selectOffer'; id: MerchantId }
  | { type: 'confirmDeal'; rfqId: string; id: MerchantId; price: number }
  | {
      type:
        | 'networkTick'
        | 'opsTick'
        | 'start'
        | 'pause'
        | 'resume'
        | 'resetNetwork'
        | 'continueNegotiation'
        | 'rejectDeal'
        | 'runOps'
        | 'approvePlan'
        | 'rejectPlan'
        | 'resetDemo'
    }

export function simulationReducer(state: SimulationState, action: Action): SimulationState {
  const { rfq, runtime, deal, ops } = state
  switch (action.type) {
    case 'publish':
      return publish(state, action.demand)
    case 'resetDemo':
      return initialState()
    case 'networkTick':
      return advanceNetwork(state)
    case 'opsTick':
      return advanceOperations(state)
    case 'setStrategy':
      if (!rfq || rfq.strategy === action.strategy || deal?.status === 'ordered') return state
      return reprice({ ...state, rfq: { ...rfq, strategy: action.strategy } }, [
        'human',
        'cai',
        'CONSTRAINTS_UPDATED',
        'Buyer preference changed to ' + action.strategy + '. Quotes rescored.',
        'system',
      ])
    case 'setConstraints':
      if (
        !rfq ||
        deal?.status === 'ordered' ||
        !validConstraints(action.budget, action.deadline) ||
        (rfq.budget === action.budget && rfq.deadline === action.deadline)
      )
        return state
      return reprice({ ...state, rfq: { ...rfq, budget: action.budget, deadline: action.deadline } }, [
        'human',
        'cai',
        'CONSTRAINTS_UPDATED',
        'Buyer constraints updated: ' + money(action.budget) + ', delivery in ' + action.deadline + 'h.',
        'system',
      ])
    case 'setMargin': {
      if (!Number.isFinite(action.percent) || action.percent < 0 || action.percent >= 100) return state
      const minMargin = Math.round(action.percent * 100) / 100
      if (minMargin >= 100 || minMargin === state.minMargin) return state
      return reprice({ ...state, minMargin }, [
        'finance',
        'nova',
        'MARGIN_POLICY_UPDATED',
        'Finance requires ' + minMargin + '% minimum gross margin. Pricing recalculated.',
        'receive',
      ])
    }
    case 'start': {
      if (!rfq || deal?.status === 'ordered') {
        const posted = publish(state, rfq ?? DEFAULT_DEMAND)
        return { ...posted, runtime: { ...posted.runtime, mode: 'full' } }
      }
      if (runtime.status === 'complete') return negotiate(state, 'nova', 1)
      return { ...state, runtime: { ...runtime, status: 'running', mode: 'full' } }
    }
    case 'pause':
      return runtime.status === 'running' ? { ...state, runtime: { ...runtime, status: 'paused' } } : state
    case 'resume':
      return runtime.status === 'paused' ? { ...state, runtime: { ...runtime, status: 'running' } } : state
    case 'resetNetwork': {
      if (deal?.status === 'ordered') return state
      return {
        ...state,
        runtime: idleRuntime(),
        messages: [],
        statuses: idleStatuses(),
        deal: null,
        submitted: [],
      }
    }
    case 'negotiate':
      return negotiate(state, action.id, 1)
    case 'continueNegotiation':
      if (
        !deal ||
        deal.status === 'negotiating' ||
        deal.status === 'ordered' ||
        deal.round >= MAX_NEGOTIATION_ROUNDS
      )
        return state
      return negotiate(state, deal.merchantId, deal.round + 1)
    case 'selectOffer': {
      if (!rfq || !state.submitted.includes(action.id) || deal?.status === 'ordered') return state
      const offer = rankOffers(state).find((o) => o.id === action.id)!
      if (!offer.eligible) return state
      if (runtime.cursor < NEGOTIATION_START)
        return {
          ...state,
          deal: null,
          runtime: {
            ...runtime,
            pendingSelection: action.id,
            status: 'running',
            stage: 'Finishing quote collection',
          },
        }
      return selectQuote(state, action.id)
    }
    case 'rejectDeal': {
      if (!deal || deal.status === 'ordered' || deal.status === 'rejected') return state
      const declined = record(state, [
        'human',
        'cai',
        'OFFER_REJECTED',
        'Consumer declined the proposed deal.',
        'system',
      ])
      return {
        ...declined,
        runtime: { ...runtime, status: 'complete', stage: 'Offer declined' },
        statuses: idleStatuses(),
        deal: { ...deal, status: 'rejected', reason: 'Consumer declined the proposed deal.' },
      }
    }
    case 'confirmDeal': {
      if (
        !rfq ||
        !deal ||
        deal.status !== 'recommended' ||
        action.rfqId !== rfq.id ||
        action.id !== deal.merchantId ||
        action.price !== deal.price ||
        state.orders.some((order) => order.rfqId === rfq.id) ||
        checkOffer(state, deal.merchantId, deal.price)
      )
        return state
      const merchant = MERCHANTS.find((m) => m.id === deal.merchantId)!
      const order = {
        id: 'NX-' + String(state.orders.length + 1).padStart(4, '0'),
        rfqId: rfq.id,
        merchantId: merchant.id,
        product: merchant.product,
        hours: merchant.hours,
        price: deal.price,
        profit: merchant.id === 'nova' ? deal.price - UNIT_COST : 0,
      }
      return record(
        {
          ...state,
          orders: [order, ...state.orders],
          inventory: state.inventory - Number(merchant.id === 'nova'),
          deal: { ...deal, status: 'ordered', reason: 'Order ' + order.id + ' confirmed.' },
          runtime: { ...runtime, status: 'complete', stage: 'Order created' },
          statuses: { ...idleStatuses(), cai: 'Completed', [merchant.id]: 'Completed' },
        },
        ['human', 'cai', 'OFFER_ACCEPTED', 'Consumer confirmed ' + money(deal.price) + '.', 'receive'],
        [
          'cai',
          merchant.id,
          'ORDER_CREATED',
          order.id + ' · ' + merchant.product + '. Simulation only.',
          'system',
        ]
      )
    }
    case 'runOps':
      if (ops.status === 'running' || ops.status === 'approval') return state
      return { ...state, ops: { ...idleOperations(), status: 'running', stage: 'Observe' } }
    case 'approvePlan':
      return ops.status === 'approval'
        ? {
            ...state,
            ops: {
              ...ops,
              status: 'running',
              decision: 'Founder approved the restock plan.',
              steps: [...ops.steps, { stage: 'Plan', agent: 'human', output: 'Restock approved.' }],
            },
          }
        : state
    case 'rejectPlan':
      return ops.status === 'approval'
        ? {
            ...state,
            ops: {
              ...ops,
              status: 'rejected',
              decision: 'Founder declined the restock plan.',
              steps: [
                ...ops.steps,
                { stage: 'Plan', agent: 'human', output: 'Restock declined. No funds spent.' },
              ],
            },
          }
        : state
  }
}
