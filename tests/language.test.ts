import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_DEMAND } from '../src/domain/data'
import { rankOffers } from '../src/domain/market'
import { initialState, simulationReducer as reduce, type Action } from '../src/domain/runtime'
import type { SimulationState } from '../src/domain/types'
import { readIntent } from '../src/features/customer/intent'
import { chinese, translator } from '../src/i18n/labels'
import { displayBrief, simulationCopy } from '../src/i18n/simulation'

const zh = simulationCopy('zh')
const en = simulationCopy('en')
const hasChinese = /\p{Script=Han}/u

test('both languages carry the same variables, even when the order changes', () => {
  const slots = (text: string) => (text.match(/\{\d+\}/g) ?? []).sort()
  for (const [label, translated] of Object.entries(chinese)) {
    assert.deepEqual(slots(translated), slots(label), label)
  }
  assert.equal(
    translator('zh')('Minimum selling price set to {0} at a {1}% margin.', '¥7,392', 8),
    '按 8% 的最低毛利率要求，最低售价为 ¥7,392。'
  )
})

test('the example keeps identical constraints and never translates a custom request', () => {
  const example = displayBrief(DEFAULT_DEMAND.text, 'en')
  assert.doesNotMatch(example, hasChinese)
  assert.deepEqual(readIntent(example), readIntent(DEFAULT_DEMAND.text))
  assert.equal(displayBrief(example, 'zh'), DEFAULT_DEMAND.text)
  const custom = 'RFQ · 带触控屏 · ¥7,850. Request received. Checking stock and pricing.'
  const state = reduce(initialState(), { type: 'publish', demand: { ...DEFAULT_DEMAND, text: custom } })
  for (const copy of [en, zh]) {
    assert.equal(copy.brief(custom), custom)
    assert.equal(copy.message(state.messages[0]), 'RFQ-0001 · ' + custom)
  }
})

function checkHistory(state: SimulationState) {
  const snapshot = JSON.stringify(state)
  // Use only the fields persisted by the original single-language version.
  const saved: SimulationState = JSON.parse(snapshot)
  for (const m of saved.messages) {
    assert.match(zh.event(m.type), hasChinese, m.type)
    assert.match(zh.message(m), hasChinese, m.content)
    assert.doesNotMatch(en.message(m), hasChinese)
    assert.equal(en.event(m.type), m.type)
    if (m.type !== 'DEMAND_PUBLISHED') {
      assert.equal(en.message(m), m.content)
      const figures = (s: string) => s.match(/¥\d+(?:,\d{3})*|\d+(?:\.\d+)?%?/g)
      assert.deepEqual(figures(zh.message(m)), figures(m.content), m.content)
    }
  }
  if (saved.deal) assert.match(zh.describe(saved.deal.reason), hasChinese, saved.deal.reason)
  for (const offer of rankOffers(saved)) assert.match(zh.describe(offer.reason), hasChinese, offer.reason)
  assert.equal(JSON.stringify(saved), snapshot)
}

function run(state: SimulationState, action: Action) {
  let next = reduce(state, action)
  for (let i = 0; i < 25; i++) {
    assert.match(zh.stage(next.runtime.stage), hasChinese, next.runtime.stage)
    if (next.runtime.status !== 'running') break
    next = reduce(next, { type: 'networkTick' })
  }
  checkHistory(next)
  return next
}

test('a language change preserves the original quote, repricing history, and final settlement', () => {
  let state = run(initialState(), { type: 'start' })
  state = run(state, { type: 'setStrategy', strategy: 'price' })
  state = run(state, { type: 'setConstraints', budget: 7700, deadline: 48 })
  state = run(state, { type: 'setMargin', percent: 18 })
  assert.match(zh.describe(state.deal!.reason), /超出预算/)
  assert.ok(state.messages.some((m) => zh.message(m).includes('¥7,604')))
  state = run(state, { type: 'setMargin', percent: 8 })
  state = run(state, { type: 'confirmDeal', price: 7604, rfqId: 'RFQ-0001', id: 'nova' })
  assert.match(zh.message(state.messages.at(-1)!), /NX-0001 · NovaBook Pro 14/)
})

test('direct selection, rejection, delivery constraints and empty inventory are translated', () => {
  const quotes = run(initialState(), { type: 'publish', demand: DEFAULT_DEMAND })
  const selection = run(quotes, { type: 'selectOffer', id: 'atlas' })
  run(selection, { type: 'rejectDeal' })
  run({ ...initialState(), inventory: 0 }, { type: 'start' })
  const rush = run(initialState(), { type: 'publish', demand: { ...DEFAULT_DEMAND, deadline: 12 } })
  run(rush, { type: 'negotiate', id: 'vertex' })
})

test('operation logs and decisions translate on both sides of the approval gate', () => {
  function step(state: SimulationState, action: Action) {
    let next = reduce(state, action)
    for (let i = 0; i < 8 && next.ops.status === 'running'; i++) next = reduce(next, { type: 'opsTick' })
    assert.match(zh.describe(next.ops.decision), hasChinese)
    for (const entry of next.ops.steps) {
      assert.match(zh.stage(entry.stage), hasChinese)
      assert.match(zh.describe(entry.output), hasChinese, entry.output)
      assert.equal(en.describe(entry.output), entry.output)
    }
    return next
  }
  const plan = step(initialState(), { type: 'runOps' })
  step(plan, { type: 'rejectPlan' })
  const done = step(plan, { type: 'approvePlan' })
  step(done, { type: 'runOps' })
  step({ ...initialState(), procurementSpend: 46000 }, { type: 'runOps' })
})
