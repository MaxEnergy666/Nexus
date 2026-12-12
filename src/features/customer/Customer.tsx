import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Boxes,
  Check,
  ChevronDown,
  Clock3,
  Diamond,
  FileCheck2,
  Handshake,
  Layers3,
  NotebookPen,
  OctagonX,
  PackageCheck,
  Radio,
  ScanLine,
  Send,
  ShieldCheck,
  Triangle,
  Waypoints,
} from 'lucide-react'
import { useSimulation } from '../../store/Simulation'
import { AGENT_NAMES, DEFAULT_DEMAND, MERCHANTS, money } from '../../domain/data'
import { MAX_NEGOTIATION_ROUNDS, WEIGHTS } from '../../domain/market'
import type { Demand, MerchantId, Offer, Strategy } from '../../domain/types'
import Modal from '../../components/Modal'
import Notebook from './Notebook'
import { readIntent } from './intent'
import './customer.css'

export const DRAFT_KEY = 'nexus.commerce.customer-draft.v1'
const strategyNames: Record<Strategy, string> = {
  quality: 'Quality & trust first',
  balanced: 'Balanced',
  price: 'Price first',
}
const merchantMarks = { nova: Layers3, atlas: Triangle, vertex: Diamond }
function initialDraft(active: Demand | null): Demand {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')
    if (
      saved &&
      typeof saved.text === 'string' &&
      Number.isSafeInteger(saved.budget) &&
      saved.budget > 0 &&
      Number.isSafeInteger(saved.deadline) &&
      saved.deadline > 0 &&
      Object.hasOwn(strategyNames, saved.strategy)
    )
      return saved
  } catch {
    /* Use the active request when browser storage is unavailable. */
  }
  return active ?? DEFAULT_DEMAND
}
function Hero() {
  return (
    <section className="customer-hero">
      <div className="hero-copy">
        <div className="hero-kicker">
          <span />
          Customer workspace
        </div>
        <h1>
          ReverseMarket<span>.</span>
        </h1>
        <p>Define your demand. Let your agent find the deal.</p>
        <div className="hero-meta">
          <span>
            <i className="live-pip" />
            CAI online
          </span>
          <b />
          <span>
            <Waypoints size={13} />3 merchant agents
          </span>
        </div>
      </div>
      <div className="hero-graphic">
        <Notebook />
      </div>
    </section>
  )
}
function Workflow() {
  const { state } = useSimulation()
  const { runtime, rfq, deal, submitted } = state
  const ordered = deal?.status === 'ordered'
  const quoted = runtime.cursor >= 10 || !!deal
  const current =
    !rfq || runtime.status === 'idle'
      ? -1
      : !quoted
        ? runtime.cursor < 2
          ? 0
          : 1
        : !deal || deal.status === 'negotiating'
          ? 2
          : 3
  const phase =
    !rfq || runtime.status === 'idle'
      ? 'Standby'
      : runtime.status === 'paused'
        ? 'Paused'
        : runtime.status === 'running'
          ? 'Running'
          : ordered
            ? 'Completed'
            : deal?.status === 'recommended'
              ? 'Your turn'
              : deal?.status === 'failed' || deal?.status === 'rejected'
                ? 'Closed'
                : 'Quotes ready'
  const steps = [
    [ScanLine, 'Understand intent', 'Read your brief and constraints'],
    [Radio, 'Discover merchants', 'Request offers from 3 agents'],
    [Handshake, 'Compare & negotiate', 'Score offers and check terms'],
    [FileCheck2, 'Confirm outcome', 'Your approval creates the order'],
  ] as const
  return (
    <section className="panel workflow">
      <header className="cust-panel-head">
        <div className="cust-icon">
          <Activity size={18} />
        </div>
        <h2 className="section-title">Agent workflow</h2>
        <span className={'workflow-state' + (current >= 0 ? ' active' : '')}>
          <i />
          {phase}
        </span>
      </header>
      <ol className="workflow-steps">
        {steps.map(([Icon, title, desc], i) => {
          const done = current > i || ordered
          return (
            <li key={title} className={(done ? 'done ' : '') + (current === i ? 'current' : '')}>
              <div className="step-icon">{done ? <Check size={14} /> : <Icon size={15} />}</div>
              <div>
                <strong>{title}</strong>
                <small>
                  {current === 1 && i === 1
                    ? submitted.length + ' / 3 offers received'
                    : current === 2 && i === 2
                      ? runtime.stage
                      : current === 3 && i === 3
                        ? runtime.stage
                        : desc}
                </small>
              </div>
            </li>
          )
        })}
      </ol>
      <a className="network-jump" href="#network">
        <Waypoints size={15} />
        Open Agent Network
        <ArrowUpRight size={15} />
      </a>
    </section>
  )
}
function DemandComposer() {
  const { state, actions } = useSimulation()
  const [draft, setDraft] = useState(() => initialDraft(state.rfq))
  const [budget, setBudget] = useState(() => draft.budget.toLocaleString('en-US'))
  const [deadline, setDeadline] = useState(String(draft.deadline))
  const [error, setError] = useState('')
  const beforeEdit = useRef(draft.text)
  const mutable = !!state.rfq && state.deal?.status !== 'ordered'
  const locked = state.runtime.status === 'running' || state.runtime.status === 'paused'
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      /* Continue in memory. */
    }
  }, [draft])
  function syncLimits() {
    const b = Number(budget.replace(/,/g, '')),
      d = Number(deadline)
    if (!Number.isSafeInteger(b) || b <= 0 || !Number.isSafeInteger(d) || d <= 0) {
      setError('Enter a positive whole number for the budget and delivery deadline.')
      return null
    }
    setError('')
    setDraft((old) => ({ ...old, budget: b, deadline: d }))
    setBudget(b.toLocaleString('en-US'))
    setDeadline(String(d))
    if (mutable) actions.setConstraints(b, d)
    return { budget: b, deadline: d }
  }
  function parseBrief() {
    if (beforeEdit.current === draft.text) return
    const parsed = readIntent(draft.text)
    beforeEdit.current = draft.text
    setDraft((old) => ({ ...old, ...parsed }))
    if (parsed.budget !== undefined) setBudget(parsed.budget.toLocaleString('en-US'))
    if (parsed.deadline !== undefined) setDeadline(String(parsed.deadline))
    if (mutable) {
      actions.setConstraints(parsed.budget ?? draft.budget, parsed.deadline ?? draft.deadline)
      if (parsed.strategy) actions.setStrategy(parsed.strategy)
    }
  }
  return (
    <form
      className="panel demand-panel"
      onSubmit={(e) => {
        e.preventDefault()
        const limits = syncLimits()
        if (!limits) return
        if (!draft.text.trim()) {
          setError('Describe the laptop you want before publishing.')
          return
        }
        actions.publish({ ...draft, ...limits })
      }}
    >
      <header className="cust-panel-head">
        <div className="cust-icon">
          <NotebookPen size={18} />
        </div>
        <h2 className="section-title">Demand composer</h2>
        <span className="composer-kind">Buyer CAI</span>
      </header>
      <div className="composer-body">
        <label htmlFor="purchase-intent" className="field-label">
          Purchase intent
        </label>
        <textarea
          id="purchase-intent"
          value={draft.text}
          maxLength={1200}
          rows={3}
          onFocus={() => {
            beforeEdit.current = draft.text
          }}
          onChange={(e) => {
            setDraft({ ...draft, text: e.target.value })
            setError('')
          }}
          onBlur={parseBrief}
          placeholder="Describe your laptop, budget and delivery needs…"
        />
        <div className="constraint-fields">
          <label>
            <span className="field-label">Budget cap</span>
            <span className="field-box">
              <span>¥</span>
              <input
                aria-label="Budget cap"
                inputMode="numeric"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                onBlur={syncLimits}
              />
            </span>
          </label>
          <label>
            <span className="field-label">Delivery deadline</span>
            <span className="field-box">
              <Clock3 size={13} />
              <input
                aria-label="Delivery deadline in hours"
                inputMode="numeric"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                onBlur={syncLimits}
              />
              <small>hrs</small>
            </span>
          </label>
          <label>
            <span className="field-label">Preference strategy</span>
            <span className="field-box select">
              <select
                aria-label="Preference strategy"
                value={draft.strategy}
                onChange={(e) => {
                  const strategy = e.target.value as Strategy
                  setDraft({ ...draft, strategy })
                  if (mutable) actions.setStrategy(strategy)
                }}
              >
                {Object.entries(strategyNames).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown size={12} />
            </span>
          </label>
        </div>
        {error && (
          <p className="cust-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="composer-foot">
        <span>
          <ShieldCheck size={14} />
          {state.rfq ? state.rfq.id + ' · ' + state.runtime.stage : 'You approve the final deal'}
        </span>
        <button type="submit" className="btn primary publish" disabled={locked}>
          <Send size={14} />
          {locked ? 'Request active' : 'Publish Demand'}
        </button>
      </div>
    </form>
  )
}
function MerchantLogo({ id }: { id: MerchantId }) {
  const Mark = merchantMarks[id]
  return (
    <div className={'merchant-logo ' + id}>
      <Mark size={22} strokeWidth={2} />
    </div>
  )
}
function OfferCard({
  offer,
  preview,
  onDetails,
  onSelect,
  onNegotiate,
  locked,
}: {
  offer: Offer
  preview: boolean
  locked: boolean
  onDetails: () => void
  onSelect: () => void
  onNegotiate: () => void
}) {
  const ranked = offer.submitted && !preview
  return (
    <article
      className={'panel merchant-card ' + (ranked && offer.rank === 1 && offer.eligible ? 'best' : '')}
    >
      <div className="merchant-head">
        <MerchantLogo id={offer.id} />
        <div>
          <h3>{offer.name}</h3>
          <small>
            <i />
            Agent online
          </small>
        </div>
        <button
          className="icon-btn"
          onClick={onDetails}
          aria-label={'View details for ' + offer.name}
          title="View details"
        >
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="offer-price">
        <strong>{money(offer.price)}</strong>
        {ranked ? (
          <span className={'match-pill' + (offer.eligible ? '' : ' out')}>
            {offer.eligible && offer.rank === 1 ? 'Best match · ' : ''}
            {offer.score}
            {offer.eligible && offer.rank === 1 ? '' : ' match'}
          </span>
        ) : (
          <span className="list-price">List price</span>
        )}
      </div>
      <div className="offer-attr">
        <span>
          <Clock3 />
          {offer.hours}h delivery
        </span>
        <span>
          <Boxes />
          {offer.stock} in stock
        </span>
      </div>
      <dl className="rating-line">
        <div>
          <dt>Performance</dt>
          <dd>
            {offer.quality}
            <small>/100</small>
          </dd>
        </div>
        <div>
          <dt>Trust</dt>
          <dd>
            {offer.trust}
            <small>/100</small>
          </dd>
        </div>
      </dl>
      <p className={'offer-reason' + (ranked ? '' : ' preview')}>{ranked ? offer.reason : offer.product}</p>
      {ranked ? (
        <div className="offer-actions">
          <button className="btn" onClick={onNegotiate} disabled={locked || offer.stock <= 0}>
            Negotiate
          </button>
          <button
            className={'btn' + (offer.rank === 1 && offer.eligible ? ' primary' : '')}
            disabled={locked || !offer.eligible}
            onClick={onSelect}
          >
            Select Offer
          </button>
        </div>
      ) : (
        <button className="details-link" onClick={onDetails}>
          View details <ArrowRight size={13} />
        </button>
      )}
    </article>
  )
}
function DealReview() {
  const { state, actions, offers } = useSimulation()
  const [confirm, setConfirm] = useState<{ price: number; id: MerchantId; rfq: string } | null>(null)
  const deal = state.deal
  if (!deal || !state.rfq) return null
  const offer = offers.find((o) => o.id === deal.merchantId)!
  const ordered = deal.status === 'ordered',
    ready = deal.status === 'recommended',
    busy = deal.status === 'negotiating',
    failed = deal.status === 'failed'
  const title = ordered
    ? 'Order confirmed'
    : ready
      ? 'Deal ready for review'
      : busy
        ? 'Negotiation in progress'
        : failed
          ? 'No agreement reached'
          : 'Offer declined'
  const Icon = ordered ? PackageCheck : ready ? Handshake : busy ? AudioLines : OctagonX
  const relevant = state.messages
    .filter(
      (m) =>
        ['COUNTER_OFFER', 'OFFER_REJECTED', 'PRICE_UPDATED', 'BID_APPROVED'].includes(m.type) &&
        (m.from === offer.id || m.to === offer.id)
    )
    .slice(-4)
  const currentConfirmation =
    !!confirm &&
    ready &&
    confirm.price === deal.price &&
    confirm.id === deal.merchantId &&
    confirm.rfq === state.rfq.id
  return (
    <section id="deal-review" className={'panel deal-review' + (failed ? ' failed' : '')}>
      <div className="deal-summary-head">
        <div className="cust-icon">
          <Icon size={19} />
        </div>
        <div>
          <h2 className="section-title">{title}</h2>
          <small>
            {offer.name} · {offer.product} · {offer.hours}h delivery
          </small>
        </div>
        <strong>{money(deal.price)}</strong>
      </div>
      <p className="deal-reason">{deal.reason}</p>
      {!!relevant.length && deal.round > 0 && (
        <div className="deal-history" aria-label="Negotiation history">
          {relevant.map((m) => (
            <div key={m.id}>
              <b>{AGENT_NAMES[m.from]}</b>
              <span>{m.content}</span>
            </div>
          ))}
        </div>
      )}
      {ready && (
        <div className="deal-buttons">
          <button
            className="btn primary"
            onClick={() => setConfirm({ price: deal.price, id: deal.merchantId, rfq: state.rfq!.id })}
          >
            <Check size={15} />
            Accept Deal
          </button>
          <button
            className="btn"
            disabled={deal.round >= MAX_NEGOTIATION_ROUNDS}
            onClick={actions.continueNegotiation}
          >
            {deal.round >= MAX_NEGOTIATION_ROUNDS ? 'Final terms' : 'Continue Negotiation'}
          </button>
          <button className="text-button" onClick={actions.rejectDeal}>
            Reject Deal
          </button>
        </div>
      )}
      {busy && (
        <a className="details-link" href="#network">
          Follow live negotiation
          <ArrowUpRight size={14} />
        </a>
      )}
      {ordered && (
        <a className="details-link" href={offer.id === 'nova' ? '#business' : '#network'}>
          {offer.id === 'nova' ? 'View business ledger' : 'View order event'}
          <ArrowUpRight size={14} />
        </a>
      )}
      {currentConfirmation && (
        <Modal title="Confirm simulated order" onClose={() => setConfirm(null)}>
          <p>Review the final terms before placing your simulation order.</p>
          <dl className="summary-list">
            {[
              ['Product', offer.product],
              ['Merchant', offer.name],
              ['Delivery', offer.hours + ' hours'],
              ['Final price', money(deal.price)],
            ].map(([key, val]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
          <p className="modal-note">
            <ShieldCheck size={16} />
            Simulation only. No payment or actual purchase.
          </p>
          <div className="modal-actions">
            <button className="btn" onClick={() => setConfirm(null)}>
              Back
            </button>
            <button
              className="btn primary"
              onClick={() => {
                actions.confirmDeal()
                setConfirm(null)
              }}
            >
              Confirm order
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
export default function Customer() {
  const { state, actions, offers } = useSimulation()
  const [details, setDetails] = useState<MerchantId | null>(null)
  const [sort, setSort] = useState('match')
  const preview = !state.submitted.length
  const rows = [...offers].sort((a, b) =>
    sort === 'price'
      ? a.price - b.price
      : sort === 'delivery'
        ? a.hours - b.hours
        : preview
          ? MERCHANTS.findIndex((m) => m.id === a.id) - MERCHANTS.findIndex((m) => m.id === b.id)
          : a.rank - b.rank
  )
  const detail = offers.find((o) => o.id === details)
  const locked =
    state.runtime.status === 'running' ||
    state.runtime.status === 'paused' ||
    state.deal?.status === 'ordered'
  function bringDealIntoView() {
    requestAnimationFrame(() =>
      document.getElementById('deal-review')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    )
  }
  return (
    <div className="customer-page">
      <Hero />
      <div className="customer-workbench">
        <DemandComposer />
        <Workflow />
      </div>
      <DealReview />
      <section className="marketplace" aria-labelledby="offers-heading">
        <header className="market-head">
          <div>
            <div className="market-title-row">
              <h2 id="offers-heading">{preview ? 'Merchant network' : 'Merchant offers'}</h2>
              <span className="count-token">
                {preview ? '03' : String(state.submitted.length).padStart(2, '0')}
              </span>
            </div>
            <p>
              {preview
                ? 'Connected sellers for your AI development notebook.'
                : 'Live quotes ranked against your budget, timing and preferences.'}
            </p>
          </div>
          <label className="sort-select">
            <ArrowDownUp size={13} />
            <select value={sort} aria-label="Sort merchants" onChange={(e) => setSort(e.target.value)}>
              <option value="match">{preview ? 'Default order' : 'Best match'}</option>
              <option value="price">Lowest price</option>
              <option value="delivery">Fastest delivery</option>
            </select>
            <ChevronDown size={13} />
          </label>
        </header>
        <div className="merchant-grid">
          {rows.map((o) => (
            <OfferCard
              key={o.id}
              offer={o}
              preview={preview}
              locked={locked}
              onDetails={() => setDetails(o.id)}
              onNegotiate={() => {
                actions.negotiate(o.id)
                bringDealIntoView()
              }}
              onSelect={() => {
                actions.selectOffer(o.id)
                bringDealIntoView()
              }}
            />
          ))}
        </div>
      </section>
      {detail && (
        <Modal title={detail.name} onClose={() => setDetails(null)}>
          <div className="detail-product">
            <MerchantLogo id={detail.id} />
            <div>
              <strong>{detail.product}</strong>
              <small>AI development notebook</small>
            </div>
          </div>
          <dl className="summary-list">
            {[
              ['Current price', money(detail.price)],
              ['Delivery', detail.hours + ' hours'],
              ['Available stock', detail.stock + ' units'],
              ['Performance / trust', detail.quality + ' / ' + detail.trust],
              ...(detail.submitted ? [['CAI match score', detail.score + ' / 100']] : []),
            ].map(([key, val]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
          {detail.submitted ? (
            <>
              <p>{detail.reason}</p>
              <p className="weight-detail">
                Score weights ·{' '}
                {WEIGHTS[state.rfq!.strategy]
                  .map(
                    (v, i) =>
                      ['price', 'performance', 'delivery', 'trust'][i] + ' ' + Math.round(v * 100) + '%'
                  )
                  .join(' / ')}
              </p>
            </>
          ) : (
            <p>Publish a demand to request a quote and calculate your match.</p>
          )}
        </Modal>
      )}
    </div>
  )
}
