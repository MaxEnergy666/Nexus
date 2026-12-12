import assert from 'node:assert/strict'
import test from 'node:test'
import { businessMetrics } from '../src/domain/business'
import { DEFAULT_DEMAND } from '../src/domain/data'
import { minimumSellingPrice, negotiationTerms, rankOffers } from '../src/domain/market'
import { initialState, simulationReducer as reduce } from '../src/domain/runtime'
import type { Demand, MerchantId, SimulationState } from '../src/domain/types'
import { readIntent } from '../src/features/customer/intent'

function quote(demand: Demand = DEFAULT_DEMAND, state = initialState()) {
  return drainNetwork(reduce(state, { type: 'publish', demand }))
}
function drainNetwork(state: SimulationState) {
  for (let tick = 0; state.runtime.status === 'running' && tick < 25; tick++)
    state = reduce(state, { type: 'networkTick' })
  assert.notEqual(state.runtime.status, 'running')
  return state
}
function deal(state: SimulationState, id: MerchantId = 'nova') {
  return drainNetwork(reduce(state, { type: 'negotiate', id }))
}
function confirm(state: SimulationState) {
  return reduce(state, {
    type: 'confirmDeal',
    rfqId: state.rfq!.id,
    id: state.deal!.merchantId,
    price: state.deal!.price,
  })
}
function drainOperations(state: SimulationState) {
  for (let tick = 0; state.ops.status === 'running' && tick < 10; tick++)
    state = reduce(state, { type: 'opsTick' })
  assert.notEqual(state.ops.status, 'running')
  return state
}

test('quoted prices rank by quality, strategy, budget and delivery constraints', () => {
  let state = quote()
  assert.deepEqual(state.submitted, ['nova', 'atlas', 'vertex'])
  assert.deepEqual(
    rankOffers(state).map((o) => o.id),
    ['nova', 'vertex', 'atlas']
  )
  state = reduce(state, { type: 'setStrategy', strategy: 'price' })
  assert.equal(rankOffers(state)[0].id, 'atlas')
  const firstScore = rankOffers(state)[0].score
  state = reduce(state, { type: 'setConstraints', budget: 7300, deadline: 72 })
  assert.ok(rankOffers(state).every((o) => !o.eligible))
  assert.ok(rankOffers(state)[0].score < firstScore)
  state = reduce(state, { type: 'setConstraints', budget: 8000, deadline: 24 })
  assert.equal(rankOffers(state)[0].id, 'vertex')
  assert.equal(rankOffers(state).filter((o) => o.eligible).length, 1)
})

test('minimum integer price protects the required margin; negotiation checks the floor', () => {
  assert.equal(minimumSellingPrice(6800, 8), 7392)
  assert.equal(minimumSellingPrice(6800, 15), 8000)
  for (const percent of [0, 1.5, 8, 12, 15, 75, 99.99]) {
    const floor = minimumSellingPrice(6800, percent)
    assert.ok((floor - 6800) / floor + Number.EPSILON >= percent / 100)
    assert.ok((floor - 1 - 6800) / (floor - 1) < percent / 100)
  }
  const state = quote()
  assert.deepEqual(negotiationTerms(state, 'nova', 1), {
    initial: 7799,
    floor: 7392,
    bid: 7331,
    price: 7604,
    failure: '',
  })
  const negotiated = deal(state)
  assert.equal(negotiated.deal?.status, 'recommended')
  assert.equal(negotiated.deal?.price, 7604)
  assert.ok(negotiated.messages.some((m) => m.type === 'OFFER_REJECTED' && m.content.includes('7,331')))
  assert.ok(negotiated.messages.some((m) => m.type === 'FINANCE_APPROVED'))
  assert.equal(negotiated.orders.length, 0)
})

test('confirmation atomically updates inventory, order count, revenue and gross profit only once', () => {
  const state = deal(quote())
  const before = businessMetrics(state)
  const ordered = confirm(state)
  const after = businessMetrics(ordered)
  assert.equal(after.inventory, before.inventory - 1)
  assert.equal(after.orders, before.orders + 1)
  assert.equal(after.revenue - before.revenue, 7604)
  assert.equal(after.profit - before.profit, 804)
  assert.equal(after.grossMargin, (after.profit / after.revenue) * 100)
  assert.equal(after.trend.at(-1)?.revenue, after.revenue)
  assert.equal(ordered.orders[0].rfqId, state.rfq?.id)
  assert.equal(ordered.messages.at(-1)?.type, 'ORDER_CREATED')
  assert.equal(confirm(ordered), ordered)
  assert.equal(reduce(ordered, { type: 'resetNetwork' }), ordered)
})

test('a revised margin invalidates checkout, can reject the transaction and can recover', () => {
  let state = deal(quote())
  const oldConfirmation = {
    type: 'confirmDeal' as const,
    rfqId: state.rfq!.id,
    id: 'nova' as const,
    price: 7604,
  }
  state = reduce(state, { type: 'setMargin', percent: 14 })
  assert.equal(state.deal?.status, 'recommended')
  assert.equal(state.deal?.price, 7907)
  assert.equal(reduce(state, oldConfirmation), state)
  state = reduce(state, { type: 'setMargin', percent: 18 })
  assert.equal(state.deal?.status, 'failed')
  assert.equal(confirm(state), state)
  state = reduce(state, { type: 'setMargin', percent: 8 })
  assert.equal(state.deal?.status, 'recommended')
  assert.equal(confirm(state).inventory, 7)
})

test('delivery, out-of-stock and insufficient budget prevent checkout', () => {
  for (const failed of [
    deal(quote({ ...DEFAULT_DEMAND, budget: 7300 })),
    deal(quote({ ...DEFAULT_DEMAND, deadline: 24 })),
    deal(quote(DEFAULT_DEMAND, { ...initialState(), inventory: 0 })),
  ]) {
    assert.equal(failed.deal?.status, 'failed')
    assert.equal(confirm(failed), failed)
  }
  const capped = deal(quote({ ...DEFAULT_DEMAND, budget: 7450 }))
  assert.equal(capped.deal?.price, 7450)
  assert.equal(capped.deal?.status, 'recommended')
})

test('direct external selection decrements external stock and preserves Nova operations metrics', () => {
  const state = quote()
  const selected = reduce(state, { type: 'selectOffer', id: 'atlas' })
  assert.equal(selected.deal?.price, 7499)
  const ordered = confirm(selected)
  assert.deepEqual(businessMetrics(ordered), businessMetrics(state))
  assert.equal(rankOffers(ordered).find((o) => o.id === 'atlas')?.stock, 13)
  assert.equal(ordered.orders[0].merchantId, 'atlas')
  const next = reduce(ordered, { type: 'start' })
  assert.notEqual(next.rfq?.id, state.rfq?.id)
  assert.equal(next.orders.length, 1)
})

test('reject, continue and then re-evaluate a deal', () => {
  const first = deal(quote())
  const rejected = reduce(first, { type: 'rejectDeal' })
  assert.equal(rejected.deal?.status, 'rejected')
  assert.equal(confirm(rejected), rejected)
  const second = drainNetwork(reduce(rejected, { type: 'continueNegotiation' }))
  assert.equal(second.deal?.price, 7487)
  const third = drainNetwork(reduce(second, { type: 'continueNegotiation' }))
  assert.equal(third.deal?.price, 7392)
  assert.equal(third.deal?.round, 3)
  assert.equal(reduce(third, { type: 'continueNegotiation' }), third)
})

test('early merchant action retains the three staged quotes and selects the requested merchant', () => {
  let partiallyQuoted = reduce(initialState(), { type: 'publish', demand: DEFAULT_DEMAND })
  while (partiallyQuoted.submitted.length === 0)
    partiallyQuoted = reduce(partiallyQuoted, { type: 'networkTick' })
  for (const action of [
    { type: 'negotiate', id: 'nova' },
    { type: 'selectOffer', id: 'nova' },
  ] as const) {
    const complete = drainNetwork(reduce(partiallyQuoted, action))
    assert.deepEqual(complete.submitted, ['nova', 'atlas', 'vertex'])
    assert.equal(complete.deal?.status, 'recommended')
    assert.equal(complete.deal?.price, action.type === 'negotiate' ? 7604 : 7799)
    assert.equal(complete.messages.filter((m) => m.type === 'OFFER_SUBMITTED').length, 3)
  }
})

test('revised profit policy during paused negotiations preserves pause and replays finance review', () => {
  let state = reduce(quote(), { type: 'negotiate', id: 'nova' })
  state = reduce(state, { type: 'networkTick' })
  const changed = reduce(reduce(state, { type: 'pause' }), { type: 'setMargin', percent: 18 })
  assert.equal(changed.runtime.status, 'paused')
  assert.equal(reduce(changed, { type: 'networkTick' }), changed)
  const finished = drainNetwork(reduce(changed, { type: 'resume' }))
  assert.equal(finished.deal?.status, 'failed')
  assert.ok(finished.deal!.price >= minimumSellingPrice(6800, 18))
})

test('explicit Chinese and English requests fill only the constraints provided', () => {
  assert.deepEqual(readIntent(DEFAULT_DEMAND.text), { budget: 8000, deadline: 72, strategy: 'quality' })
  assert.deepEqual(readIntent('预算上限为 ¥7,500，希望两天内到货，价格优先。'), {
    budget: 7500,
    deadline: 48,
    strategy: 'price',
  })
  assert.deepEqual(readIntent('预算 0.8 万，二十四小时内送达，优先考虑性能。'), {
    budget: 8000,
    deadline: 24,
    strategy: 'quality',
  })
  assert.deepEqual(
    readIntent(
      'A 32GB laptop with 10 hours of battery, budget under CNY 7.5k. Deliver in 48 hours; balanced.'
    ),
    { budget: 7500, deadline: 48, strategy: 'balanced' }
  )
  assert.deepEqual(readIntent('Cheapest laptop at 7,600 yuan with 3-day delivery'), {
    budget: 7600,
    deadline: 72,
    strategy: 'price',
  })
  assert.deepEqual(readIntent('I need a lightweight development laptop with 32 GB memory.'), {})
})

test('staged messages, pause/resume, persisted cursor and reset preserve RFQ identity', () => {
  let state = reduce(initialState(), { type: 'publish', demand: DEFAULT_DEMAND })
  assert.equal(state.submitted.length, 0)
  assert.equal(state.messages.length, 1)
  state = reduce(state, { type: 'networkTick' })
  state = reduce(state, { type: 'start' })
  state = reduce(state, { type: 'networkTick' })
  assert.equal(state.messages.filter((m) => m.type === 'DEMAND_BROADCAST').length, 3)
  const paused = reduce(state, { type: 'pause' })
  assert.equal(reduce(paused, { type: 'networkTick' }), paused)
  const resumed = reduce(JSON.parse(JSON.stringify(paused)), { type: 'resume' })
  const finished = drainNetwork(resumed)
  assert.equal(finished.deal?.status, 'recommended')
  assert.equal(finished.deal?.price, 7604)
  const reset = reduce(finished, { type: 'resetNetwork' })
  assert.equal(reset.rfq?.id, state.rfq?.id)
  assert.equal(reset.messages.length, 0)
  assert.equal(reset.submitted.length, 0)
  assert.equal(drainNetwork(reduce(reset, { type: 'start' })).deal?.status, 'recommended')
  assert.deepEqual(reduce(finished, { type: 'resetDemo' }), initialState())
})

test('restocking pauses for human approval; only execution changes cash and stock', () => {
  const initial = initialState()
  const proposed = drainOperations(reduce(initial, { type: 'runOps' }))
  assert.equal(proposed.ops.status, 'approval')
  assert.equal(proposed.ops.quantity, 4)
  assert.equal(proposed.inventory, 8)
  assert.equal(proposed.procurementSpend, 0)
  const rejected = reduce(proposed, { type: 'rejectPlan' })
  assert.equal(rejected.ops.status, 'rejected')
  assert.equal(reduce(rejected, { type: 'approvePlan' }), rejected)
  const approved = reduce(proposed, { type: 'approvePlan' })
  assert.equal(reduce(approved, { type: 'approvePlan' }), approved)
  const finished = drainOperations(approved)
  assert.equal(finished.ops.status, 'completed')
  assert.equal(finished.inventory, 12)
  assert.equal(finished.procurementSpend, 27200)
  const before = businessMetrics(initial),
    after = businessMetrics(finished)
  assert.equal(after.cash, before.cash - 27200)
  assert.equal(after.profit, before.profit)
  assert.equal(finished.ops.steps.at(-1)?.stage, 'Evaluate')
  const secondRun = drainOperations(reduce(finished, { type: 'runOps' }))
  assert.equal(secondRun.ops.status, 'completed')
  assert.equal(secondRun.ops.quantity, 0)
  assert.equal(secondRun.inventory, 12)
  assert.equal(secondRun.procurementSpend, 27200)
})
