import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  CircleDollarSign,
  Clock3,
  Headphones,
  Inbox,
  Layers3,
  Megaphone,
  Package,
  Play,
  Radar,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  TrendingUp,
  UsersRound,
  Wallet,
  Workflow,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AGENT_NAMES, UNIT_COST, money } from '../../domain/data'
import type { AgentId } from '../../domain/types'
import { useSimulation } from '../../store/Simulation'
import './business.css'

type Sim = ReturnType<typeof useSimulation>
type TeamMember = 'ceo' | 'marketing' | 'sales' | 'finance' | 'inventory' | 'success'

const team: { id: TeamMember; name: string; role: string; task: string; icon: LucideIcon }[] = [
  {
    id: 'ceo',
    name: 'CEO Agent',
    role: 'Executive oversight',
    task: 'Coordinate pricing, stock and capital decisions across the company.',
    icon: Workflow,
  },
  {
    id: 'marketing',
    name: 'Marketing Agent',
    role: 'Demand generation',
    task: 'Track campaign returns and allocate the acquisition budget.',
    icon: Megaphone,
  },
  {
    id: 'sales',
    name: 'Sales Agent',
    role: 'Sales & negotiation',
    task: 'Review incoming requests and prepare competitive laptop quotations.',
    icon: ShoppingBag,
  },
  {
    id: 'finance',
    name: 'Finance Agent',
    role: 'Finance & pricing',
    task: 'Check each offer against the company margin and cash requirements.',
    icon: Wallet,
  },
  {
    id: 'inventory',
    name: 'Inventory Agent',
    role: 'Stock & supply',
    task: 'Check available units and flag potential stock shortages.',
    icon: Boxes,
  },
  {
    id: 'success',
    name: 'Customer Success Agent',
    role: 'Customer experience',
    task: 'Prepare post-order support and dispatch handovers.',
    icon: Headphones,
  },
]
const phases = ['Observe', 'Diagnose', 'Plan', 'Execute', 'Evaluate']

function BusinessHeading({
  icon: Icon,
  title,
  extra,
}: {
  icon: LucideIcon
  title: string
  extra?: React.ReactNode
}) {
  return (
    <div className="biz-panel-heading">
      <div>
        <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
        <h2>{title}</h2>
      </div>
      {extra}
    </div>
  )
}

function Team({ sim }: { sim: Sim }) {
  const [selected, setSelected] = useState<TeamMember>('ceo')
  const member = team.find((person) => person.id === selected)!
  const { state, metrics, minimumPrice } = sim
  const lastStep = state.ops.steps.at(-1)
  const involved = (agent: AgentId) => state.ops.status === 'running' && lastStep?.agent === agent
  const status = (agent: AgentId) => (involved(agent) ? 'Thinking' : state.statuses[agent])
  const messages = [...state.messages].reverse()
  const action = [...state.ops.steps].reverse().find((step) => step.agent === selected)
  const message = messages.find((item) => item.from === selected)
  const novaOrders = state.orders.filter((order) => order.merchantId === 'nova')
  const outputs: Record<TeamMember, string> = {
    ceo: state.ops.decision || 'The company is accepting requests under its current pricing policy.',
    marketing: `Campaigns generated ${metrics.roas.toFixed(2)}× return on ad spend.`,
    sales: state.rfq
      ? `${state.rfq.id} received with a ${money(state.rfq.budget)} budget.`
      : 'Sales desk is ready to receive a customer request.',
    finance: `Minimum selling price set to ${money(minimumPrice)} at a ${state.minMargin}% margin.`,
    inventory: `${state.inventory} units available to quote and ship.`,
    success: novaOrders[0]
      ? `Dispatch handover prepared for ${novaOrders[0].id}.`
      : 'No new simulation orders need a dispatch handover.',
  }
  return (
    <section className="biz-panel">
      <BusinessHeading
        icon={UsersRound}
        title="Agent organization"
        extra={<span className="biz-small">6 agents</span>}
      />
      <div className="biz-org-layout">
        <div className="biz-team" aria-label="Company agent directory">
          {team.map(({ id, name, role, icon: Icon }, index) => (
            <button
              key={id}
              type="button"
              className={`biz-person ${selected === id ? 'selected' : ''} ${index === 0 ? 'chief' : 'report'}`}
              aria-pressed={selected === id}
              onClick={() => setSelected(id)}
            >
              <span className="biz-person-icon">
                <Icon size={16} />
              </span>
              <span className="biz-person-name">
                <strong>{name}</strong>
                <small>{role}</small>
              </span>
              <span className={`biz-dot ${status(id) === 'Idle' ? 'quiet' : ''}`} title={status(id)} />
            </button>
          ))}
        </div>
        <div className="biz-member-detail" aria-live="polite">
          <div className="biz-role-icon">
            <member.icon size={23} strokeWidth={1.5} />
          </div>
          <h3>{member.name}</h3>
          <span className="biz-tag">{status(member.id)}</span>
          <dl>
            <dt>Responsibility</dt>
            <dd>{member.role}</dd>
            <dt>Current task</dt>
            <dd>{involved(selected) && lastStep ? lastStep.output : member.task}</dd>
            <dt>Latest output</dt>
            <dd>{action?.output || message?.content || outputs[selected]}</dd>
          </dl>
        </div>
      </div>
    </section>
  )
}

function AutonomousOps({ sim }: { sim: Sim }) {
  const { ops } = sim.state
  const running = ops.status === 'running'
  const awaiting = ops.status === 'approval'
  const current =
    ops.status === 'completed'
      ? 4
      : awaiting || ops.status === 'rejected'
        ? 2
        : phases.findIndex((p) => ops.stage.toLowerCase().includes(p.toLowerCase()))
  const decision = ops.decision
  const statusText = {
    idle: 'Ready',
    running: 'Running',
    approval: 'Approval needed',
    completed: 'Completed',
    rejected: 'Rejected',
  }[ops.status]
  return (
    <section className="biz-panel biz-ops" id="operations">
      <BusinessHeading
        icon={Workflow}
        title="Autonomous operations"
        extra={
          <span className={`biz-tag ${awaiting ? 'amber' : ''}`}>
            <i />
            {statusText}
          </span>
        }
      />
      <div className="biz-ops-body">
        <div className="biz-ops-lead">
          <div>
            <h3>Inventory replenishment</h3>
            <p>Inventory, Sales and Finance review the stock plan before the CEO requests your approval.</p>
          </div>
          <button
            className="biz-primary"
            type="button"
            disabled={running || awaiting}
            onClick={sim.actions.runOps}
          >
            <Play size={14} fill="currentColor" />
            {running ? 'Operations running' : awaiting ? 'Awaiting approval' : 'Run autonomous operations'}
          </button>
        </div>
        <ol className="biz-phases" aria-label="Operation progress">
          {phases.map((phase, i) => (
            <li
              key={phase}
              className={`${i === current ? 'current' : ''} ${i < current || ops.status === 'completed' ? 'done' : ''}`}
            >
              <span>{i < current || ops.status === 'completed' ? <Check size={11} /> : i + 1}</span>
              {phase}
            </li>
          ))}
        </ol>
        {ops.steps.length > 0 && (
          <ol className="biz-ops-log">
            {ops.steps.map((step, i) => (
              <li key={i}>
                <span className="biz-step-mark" />
                <div>
                  <div className="biz-log-by">
                    <strong>{step.agent === 'human' ? 'Founder' : AGENT_NAMES[step.agent]}</strong>
                    <small>{step.stage}</small>
                  </div>
                  <p>{step.output}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {(decision || awaiting) && (
          <div className={`biz-decision ${ops.status === 'rejected' ? 'rejected' : ''}`} aria-live="polite">
            <ShieldCheck size={18} />
            <div>
              <strong>{decision.startsWith('Founder') ? 'Founder decision' : 'CEO decision'}</strong>
              <p>{decision || `Request approval for ${ops.quantity} units at ${money(ops.cost)}.`}</p>
            </div>
          </div>
        )}
        {awaiting && (
          <div className="biz-gate">
            <span>
              {ops.quantity} units · {money(ops.cost)} procurement
            </span>
            <div>
              <button type="button" className="biz-secondary" onClick={sim.actions.rejectPlan}>
                <X size={14} />
                Reject plan
              </button>
              <button type="button" className="biz-primary" onClick={sim.actions.approvePlan}>
                <Check size={14} />
                Approve plan
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function Pricing({ sim }: { sim: Sim }) {
  const { state, actions, minimumPrice, offers } = sim
  const nova = offers.find((x) => x.id === 'nova')
  const submitted = state.submitted.includes('nova')
  const overBudget = state.rfq && minimumPrice > state.rfq.budget
  const invalidDelivery = state.rfq && nova && state.rfq.deadline < nova.hours
  const blocked = Boolean(overBudget || invalidDelivery || state.inventory === 0)
  const inputMax = Math.max(40, state.minMargin)
  return (
    <section className="biz-panel biz-policy">
      <BusinessHeading
        icon={SlidersHorizontal}
        title="Margin policy"
        extra={<span className="biz-small">Finance Agent</span>}
      />
      <div className="biz-policy-body">
        <label htmlFor="biz-margin">
          <span>Minimum gross margin</span>
          <output htmlFor="biz-margin">{state.minMargin}%</output>
        </label>
        <input
          id="biz-margin"
          type="range"
          min={0}
          max={inputMax}
          step={1}
          value={state.minMargin}
          style={{ '--range-fill': `${(state.minMargin / inputMax) * 100}%` } as CSSProperties}
          onChange={(e) => actions.setMargin(Number(e.target.value))}
        />
        <div className="biz-range-labels">
          <span>0%</span>
          <span>{inputMax}%</span>
        </div>
        <dl className="biz-prices">
          <div>
            <dt>Unit cost</dt>
            <dd>{money(UNIT_COST)}</dd>
          </div>
          <div>
            <dt>Minimum selling price</dt>
            <dd>{money(minimumPrice)}</dd>
          </div>
        </dl>
        <div className={`biz-policy-note ${blocked ? 'warning' : ''}`}>
          <ShieldCheck size={16} />
          <span>
            {overBudget
              ? 'Price floor exceeds the customer budget.'
              : invalidDelivery
                ? 'Customer deadline is shorter than delivery time.'
                : state.inventory === 0
                  ? 'No units available to quote.'
                  : submitted && nova
                    ? `Current NovaTech quote: ${money(nova.price)}.`
                    : 'Finance applies this floor to every quote.'}
          </span>
        </div>
      </div>
    </section>
  )
}

function Incoming({ sim }: { sim: Sim }) {
  const { state } = sim
  const { rfq } = state
  const latest = [...state.messages]
    .reverse()
    .find(
      (m) =>
        m.from === 'nova' ||
        m.to === 'nova' ||
        m.from === 'finance' ||
        m.from === 'sales' ||
        m.from === 'inventory'
    )
  return (
    <section className="biz-panel">
      <BusinessHeading
        icon={Inbox}
        title="Incoming request"
        extra={rfq && <span className="biz-id">{rfq.id}</span>}
      />
      {rfq ? (
        <div className="biz-incoming">
          <div className="biz-requester">
            <Radar size={16} />
            <strong>Customer CAI</strong>
            <ArrowRight size={13} />
            <span>Sales Agent</span>
          </div>
          <blockquote lang="zh">{rfq.text}</blockquote>
          <div className="biz-rfq-values">
            <span>
              <Wallet size={14} />
              {money(rfq.budget)}
            </span>
            <span>
              <Clock3 size={14} />
              {rfq.deadline}h deadline
            </span>
          </div>
          {latest && (
            <div className="biz-latest">
              <span className="biz-dot" />
              <p>
                <strong>{AGENT_NAMES[latest.from]}</strong> · {latest.content}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="biz-inbox-empty">
          <div className="biz-inbox-mark">
            <Inbox size={22} />
          </div>
          <div>
            <strong>Waiting for a customer request</strong>
            <p>Publish a demand in Customer Space to open an inquiry with Sales.</p>
          </div>
        </div>
      )}
    </section>
  )
}

function Revenue({ sim }: { sim: Sim }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return (
    <section className="biz-panel biz-revenue">
      <BusinessHeading
        icon={TrendingUp}
        title="Revenue trend"
        extra={
          <span className="biz-chart-key">
            <i />
            Revenue
          </span>
        }
      />
      <div className="biz-chart-caption">
        <span>Cumulative monthly revenue</span>
        <strong>{money(sim.metrics.revenue)}</strong>
      </div>
      <div
        className="biz-chart"
        role="img"
        aria-label={`Simulated monthly cumulative revenue ending at ${money(sim.metrics.revenue)}.`}
      >
        {mounted && (
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <AreaChart data={sim.metrics.trend} margin={{ top: 12, right: 10, bottom: 1, left: -11 }}>
              <defs>
                <linearGradient id="biz-revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#70e6c3" stopOpacity={0.21} />
                  <stop offset="1" stopColor="#70e6c3" stopOpacity={0.005} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#2a353b" vertical={false} strokeDasharray="3 6" />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                tick={{ fill: '#99a6ad', fontSize: 10 }}
                minTickGap={30}
              />
              <YAxis
                width={62}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={{ fill: '#99a6ad', fontSize: 10 }}
                tickFormatter={(value: number) =>
                  value >= 1000 ? `¥${Math.round(value / 1000)}k` : `¥${value}`
                }
              />
              <Tooltip
                cursor={{ stroke: '#70e6c3', strokeDasharray: '3 3' }}
                contentStyle={{
                  backgroundColor: '#121d22',
                  border: '1px solid #34454d',
                  borderRadius: 6,
                  fontSize: 12,
                }}
                itemStyle={{ color: '#7de9ca' }}
                labelStyle={{ color: '#dce8e9' }}
                formatter={(v) => [money(Number(v)), 'Revenue']}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#79eccc"
                fill="url(#biz-revenue-fill)"
                strokeWidth={2.25}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  )
}

export default function Business() {
  const sim = useSimulation()
  const { metrics, state } = sim
  const values: { label: string; value: string; icon: LucideIcon }[] = [
    { label: 'Monthly revenue', value: money(metrics.revenue), icon: BarChart3 },
    { label: 'Gross margin', value: `${metrics.grossMargin.toFixed(2)}%`, icon: CircleDollarSign },
    { label: 'Total orders', value: metrics.orders.toLocaleString(), icon: ReceiptText },
    { label: 'Marketing spend', value: money(metrics.marketingSpend), icon: Megaphone },
    { label: 'Inventory', value: `${state.inventory} units`, icon: Boxes },
    { label: 'ROAS', value: `${metrics.roas.toFixed(2)}×`, icon: Activity },
  ]
  const orders = state.orders.filter((order) => order.merchantId === 'nova')
  return (
    <div className="biz-page">
      <header className="biz-hero">
        <div>
          <p className="biz-eyebrow">
            <span />
            OnePerson Corp
          </p>
          <h1>
            NovaTech Studio<span>.</span>
          </h1>
          <p className="biz-hero-sub">An AI-native one-person company.</p>
        </div>
        <div className="biz-emblem" aria-hidden="true">
          <div className="biz-emblem-track" />
          <Layers3 size={56} strokeWidth={1.15} />
        </div>
      </header>
      <section className="biz-metrics" aria-label="Business performance">
        {values.map(({ label, value, icon: Icon }) => (
          <div key={label}>
            <span className="biz-metric-label">
              <Icon size={14} />
              {label}
            </span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>
      <div className="biz-main-grid">
        <Revenue sim={sim} />
        <Pricing sim={sim} />
      </div>
      <Incoming sim={sim} />
      <AutonomousOps sim={sim} />
      <Team sim={sim} />
      <section className="biz-panel">
        <BusinessHeading
          icon={ReceiptText}
          title="Order ledger"
          extra={
            <span className="biz-small">
              {orders.length} session {orders.length === 1 ? 'order' : 'orders'}
            </span>
          }
        />
        {orders.length ? (
          <div className="biz-table-scroll">
            <table className="biz-order-table">
              <thead>
                <tr>
                  <th>Order / request</th>
                  <th>Product</th>
                  <th>Revenue</th>
                  <th>Gross profit</th>
                  <th>Delivery</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <b>{o.id}</b>
                      <small>{o.rfqId}</small>
                    </td>
                    <td>{o.product}</td>
                    <td>{money(o.price)}</td>
                    <td className="biz-mint">{money(o.profit)}</td>
                    <td>{o.hours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="biz-inbox-empty">
            <div className="biz-inbox-mark">
              <Package size={22} />
            </div>
            <div>
              <strong>No new orders yet</strong>
              <p>Confirmed NovaTech deals appear here. Monthly metrics include prior sales.</p>
            </div>
          </div>
        )}
        <div className="biz-ledger-foot">
          <span>
            Monthly gross profit <strong>{money(metrics.profit)}</strong>
          </span>
          <span>
            Session procurement <strong>{money(state.procurementSpend)}</strong>
          </span>
        </div>
      </section>
    </div>
  )
}
