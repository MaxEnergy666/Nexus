import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  AudioWaveform,
  Boxes,
  Check,
  ChevronDown,
  CircleDot,
  Cpu,
  ListFilter,
  Orbit,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  Workflow,
} from 'lucide-react'
import '@xyflow/react/dist/style.css'
import { useLanguage } from '../../i18n/Language'
import { money } from '../../domain/data'
import type { AgentStatus, Message } from '../../domain/types'
import { useSimulation } from '../../store/Simulation'
import './network.css'

type ChartId = 'cai' | 'nova' | 'atlas' | 'vertex' | 'finance'
type Layer = 'consumer' | 'merchant' | 'internal'
type Filter = 'all' | 'send' | 'receive' | 'system' | 'selected'

const agents = {
  cai: {
    role: 'Customer agent',
    layer: 'consumer',
    objective: 'Find a capable development laptop within the buyer’s budget and delivery window.',
    tools: ['RFQ broadcast', 'Offer scoring', 'Negotiation'],
    icon: Orbit,
  },
  nova: {
    role: 'Business agent',
    layer: 'merchant',
    objective: 'Win the order for NovaTech Studio while protecting its gross margin.',
    tools: ['Inventory query', 'Pricing engine', 'Finance approval', 'Quotation generator'],
    icon: Cpu,
  },
  atlas: {
    role: 'Business agent',
    layer: 'merchant',
    objective: 'Offer Atlas Computing’s competitively priced laptop to a qualified buyer.',
    tools: ['Inventory query', 'Price quoting'],
    icon: Boxes,
  },
  vertex: {
    role: 'Business agent',
    layer: 'merchant',
    objective: 'Match Vertex Systems’ high-performance laptop with time-sensitive buyers.',
    tools: ['Delivery estimate', 'Price quoting'],
    icon: ScanLine,
  },
  finance: {
    role: 'NovaTech internal',
    layer: 'internal',
    objective: 'Check the margin on proposed sales and advise NovaTech on its price floor.',
    tools: ['Margin check', 'Cost ledger'],
    icon: ShieldCheck,
  },
} as const

const links: [ChartId, ChartId][] = [
  ['cai', 'nova'],
  ['cai', 'atlas'],
  ['cai', 'vertex'],
  ['nova', 'finance'],
]
const colors: Record<Layer, string> = { consumer: '#72e8c3', merchant: '#8fabe1', internal: '#d6b67d' }
const fullLayout = { cai: [0, 139], nova: [245, 8], atlas: [245, 139], vertex: [245, 270], finance: [478, 8] }
const compactLayout = {
  cai: [0, 144],
  nova: [213, 10],
  atlas: [213, 144],
  vertex: [213, 278],
  finance: [0, 10],
}

type AgentNode = Node<
  {
    agent: ChartId
    status: AgentStatus
    inspected: boolean
    inspect: (id: ChartId) => void
  },
  'agent'
>

function AgentCard({ data }: NodeProps<AgentNode>) {
  const { t, agent } = useLanguage()
  const info = agents[data.agent]
  const Icon = info.icon
  return (
    <article className={`nxn-node nxn-${info.layer} ${data.inspected ? 'is-inspected' : ''}`}>
      {(['left', 'right'] as const).flatMap((side) =>
        (['source', 'target'] as const).map((type) => (
          <Handle
            key={side + type}
            type={type}
            id={`${side}-${type}`}
            position={side === 'left' ? Position.Left : Position.Right}
            isConnectable={false}
          />
        ))
      )}
      <button
        type="button"
        className="nxn-node-button"
        aria-label={t('Inspect {0}', agent(data.agent))}
        aria-pressed={data.inspected}
        onClick={() => data.inspect(data.agent)}
      >
        <span className="nxn-node-icon">
          <Icon size={17} strokeWidth={1.6} />
        </span>
        <span className="nxn-node-copy">
          <strong>{agent(data.agent)}</strong>
          <small>{t(info.role)}</small>
        </span>
        <span className={`nxn-node-status nxn-status-${data.status.toLowerCase()}`}>
          <i />
          {t(data.status)}
        </span>
      </button>
    </article>
  )
}

const nodeTypes = { agent: AgentCard }
const fitOptions = { padding: { top: 24, bottom: 40, x: 16 }, maxZoom: 1.12 }

function FitOnResize({ container }: { container: RefObject<HTMLDivElement | null> }) {
  const { fitView } = useReactFlow()
  useEffect(() => {
    if (!container.current) return
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        void fitView(fitOptions)
      })
    })
    observer.observe(container.current)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [container, fitView])
  return null
}

function useCompactGraph() {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 600px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 600px)')
    const update = () => setCompact(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return compact
}

interface TopologyProps {
  selected: ChartId
  inspect: (id: ChartId) => void
  compact: boolean
}

const chineseControls = {
  'controls.ariaLabel': '网络视图控制',
  'controls.zoomIn.ariaLabel': '放大',
  'controls.zoomOut.ariaLabel': '缩小',
  'controls.fitView.ariaLabel': '适应画布',
  'handle.ariaLabel': '连接点',
}
// React Flow merges control labels when props change. Pass both sets explicitly
// so that switching back to English also resets titles on the mounted canvas.
const englishControls = {
  'controls.ariaLabel': 'Control Panel',
  'controls.zoomIn.ariaLabel': 'Zoom In',
  'controls.zoomOut.ariaLabel': 'Zoom Out',
  'controls.fitView.ariaLabel': 'Fit View',
  'handle.ariaLabel': 'Handle',
}

function Topology({ selected, inspect, compact }: TopologyProps) {
  const { t, zh } = useLanguage()
  const { state } = useSimulation()
  const container = useRef<HTMLDivElement>(null)
  const positions = compact ? compactLayout : fullLayout
  const [layout, , onNodesChange] = useNodesState<AgentNode>(
    (Object.keys(agents) as ChartId[]).map((id) => ({
      id,
      type: 'agent',
      position: { x: positions[id][0], y: positions[id][1] },
      focusable: false,
      data: { agent: id, status: state.statuses[id], inspected: id === selected, inspect },
    }))
  )
  const nodes = layout.map((node) => ({
    ...node,
    data: { ...node.data, inspected: node.id === selected, status: state.statuses[node.data.agent], inspect },
  }))
  const latest = state.messages.at(-1)
  // A broadcast can contain one outgoing envelope per merchant at the same simulation time.
  const envelopes = useMemo(
    () => (latest ? state.messages.filter((m) => m.time === latest.time && m.type === latest.type) : []),
    [latest, state.messages]
  )
  const edges: Edge[] = links.map(([first, second]) => {
    const packet = envelopes.find(
      (m) => (m.from === first && m.to === second) || (m.from === second && m.to === first)
    )
    const backwards = packet?.from === second
    const source = backwards ? second : first
    const target = backwards ? first : second
    const forward =
      (nodes.find((n) => n.id === target)?.position.x ?? 0) >=
      (nodes.find((n) => n.id === source)?.position.x ?? 0)
    const transferring = Boolean(packet) && state.runtime.status === 'running'
    const color = transferring ? colors[agents[source].layer] : '#475961'
    return {
      id: first + second,
      source,
      target,
      type: 'default',
      sourceHandle: forward ? 'right-source' : 'left-source',
      targetHandle: forward ? 'left-target' : 'right-target',
      animated: transferring,
      style: { stroke: color, strokeWidth: transferring ? 2.5 : 1.6 },
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color },
    }
  })
  return (
    <div ref={container} className="nxn-canvas" aria-label={t('Interactive agent network topology')}>
      <ReactFlow
        ariaLabelConfig={zh ? chineseControls : englishControls}
        nodes={nodes}
        nodeTypes={nodeTypes}
        edges={edges}
        onNodesChange={onNodesChange}
        nodesConnectable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        deleteKeyCode={null}
        fitView
        fitViewOptions={fitOptions}
        minZoom={0.3}
        maxZoom={2}
        panOnDrag
        zoomOnDoubleClick={false}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={17}
          size={1.05}
          color="#39434b"
          bgColor="transparent"
        />
        <Controls
          showInteractive={false}
          orientation="horizontal"
          position="bottom-left"
          fitViewOptions={fitOptions}
        />
        <FitOnResize container={container} />
      </ReactFlow>
    </div>
  )
}

function AgentInspector({ selected }: { selected: ChartId }) {
  const { t, agent, message } = useLanguage()
  const { state, offers, minimumPrice } = useSimulation()
  const info = agents[selected]
  const Icon = info.icon
  const related = state.messages.filter((m) => m.from === selected || m.to === selected)
  const lastActions = related.slice(-2).reverse()
  const decisions = related
    .filter(
      (m) =>
        m.from === selected && /APPROV|COUNTER|ACCEPT|REJECT|RANK|EVALUAT|SUBMITTED|RECOMMEND/i.test(m.type)
    )
    .slice(-2)
    .reverse()
  const offer = offers.find((o) => o.id === selected)
  let constraints: string
  if (selected === 'cai') {
    constraints = state.rfq
      ? t('{0} max · {1}h delivery', money(state.rfq.budget), state.rfq.deadline)
      : t('Set by the buyer’s next request.')
  } else if (selected === 'finance' || selected === 'nova') {
    constraints = t('{0}% minimum margin · {1} floor', state.minMargin, money(minimumPrice))
  } else {
    constraints = offer
      ? t('{0} units available · {1}h delivery', offer.stock, offer.hours)
      : t('Available inventory and delivery capacity.')
  }
  return (
    <aside className="nxn-panel nxn-inspector" aria-label={t('Agent inspector')}>
      <div className="nxn-panel-head">
        <h2>
          <ScanLine size={17} /> {t('Agent inspector')}
        </h2>
      </div>
      <div className="nxn-inspector-body">
        <div className={`nxn-identity nxn-${info.layer}`}>
          <span className="nxn-identity-icon">
            <Icon size={24} strokeWidth={1.5} />
          </span>
          <div>
            <h3>{agent(selected)}</h3>
            <p>{t(info.role)}</p>
          </div>
          <span className={`nxn-mini-status nxn-status-${state.statuses[selected].toLowerCase()}`}>
            <i />
            {t(state.statuses[selected])}
          </span>
        </div>
        <dl className="nxn-details">
          <dt>{t('Objective')}</dt>
          <dd>{t(info.objective)}</dd>
          <dt>{t('Constraints')}</dt>
          <dd>{constraints}</dd>
          <dt>{t('Tools')}</dt>
          <dd className="nxn-tools">
            {info.tools.map((tool) => (
              <span key={tool}>{t(tool)}</span>
            ))}
          </dd>
        </dl>
        <details className="nxn-history" key={selected + '-activity'}>
          <summary>
            {t('Recent actions')}{' '}
            <span>
              {related.length}
              <ChevronDown size={13} />
            </span>
          </summary>
          {lastActions.length ? (
            lastActions.map((m) => (
              <p key={m.id}>
                <b>{m.time}</b>
                {message(m)}
              </p>
            ))
          ) : (
            <p>{t('Waiting for the first message.')}</p>
          )}
        </details>
        <details className="nxn-history" key={selected + '-decisions'}>
          <summary>
            {t('Decision history')}{' '}
            <span>
              <ChevronDown size={13} />
            </span>
          </summary>
          {decisions.length ? (
            decisions.map((m) => (
              <p key={m.id}>
                <b>{m.time}</b>
                {message(m)}
              </p>
            ))
          ) : (
            <p>{t('No decision recorded yet.')}</p>
          )}
        </details>
      </div>
    </aside>
  )
}

function MessageRow({ message }: { message: Message }) {
  const { t, agent, event, message: messageText } = useLanguage()
  const Icon = message.kind === 'send' ? ArrowUpRight : message.kind === 'receive' ? ArrowDownLeft : CircleDot
  return (
    <li className={`nxn-message nxn-message-${message.kind}`}>
      <time>{message.time}</time>
      <span className="nxn-message-symbol">
        <Icon size={15} />
      </span>
      <div className="nxn-message-body">
        <div className="nxn-message-meta">
          <b>{agent(message.from)}</b>
          <ArrowRight size={12} />
          <b>{agent(message.to)}</b>
          <code title={message.type}>{event(message.type)}</code>
        </div>
        <p>{messageText(message)}</p>
      </div>
      <span className="nxn-delivery">
        <Check size={12} />
        {t(message.status)}
      </span>
    </li>
  )
}

export default function Network() {
  const { t, agent, stage, describe } = useLanguage()
  const { state, actions } = useSimulation()
  const [selected, inspect] = useState<ChartId>('cai')
  const [filter, setFilter] = useState<Filter>('all')
  const compact = useCompactGraph()
  const { runtime } = state
  const running = runtime.status === 'running'
  const pausing = runtime.status === 'paused'
  const quoteRun = runtime.mode === 'quotes'
  const partialRun = quoteRun && running
  const visibleMessages = state.messages
    .filter(
      (m) =>
        filter === 'all' ||
        (filter === 'selected' ? m.from === selected || m.to === selected : m.kind === filter)
    )
    .reverse()
  const status = pausing
    ? 'Paused'
    : running
      ? 'Transmitting'
      : state.deal?.status === 'ordered'
        ? 'Order created'
        : runtime.status === 'complete'
          ? 'Finished'
          : runtime.status === 'quoted'
            ? 'Quotes received'
            : 'Standby'
  const resetDisabled = !state.rfq || runtime.status === 'idle' || state.deal?.status === 'ordered'
  const result = state.deal?.status === 'recommended' || state.deal?.status === 'failed' ? state.deal : null
  return (
    <div className="nxn-page">
      <header className="nxn-heading">
        <div>
          <div className="nxn-overline">
            <span /> {t('Agent-to-agent communication')}
          </div>
          <h1>{t('Agent Network')}</h1>
          <p>{t('Follow each request, quote, and decision between agents.')}</p>
        </div>
        <div className="nxn-actions">
          <button
            className="nxn-btn"
            disabled={resetDisabled}
            onClick={actions.resetNetwork}
            title={t('Reset this negotiation')}
          >
            <RotateCcw size={15} /> {t('Reset')}
          </button>
          {partialRun && (
            <button
              className="nxn-btn nxn-pause"
              onClick={actions.pause}
              aria-label={t('Pause quote collection')}
            >
              <Pause size={15} />
            </button>
          )}
          <button
            className="nxn-btn nxn-primary"
            onClick={pausing ? actions.resume : running && !partialRun ? actions.pause : actions.start}
          >
            {running && !partialRun ? <Pause size={15} /> : <Play size={15} />}
            {pausing
              ? t('Resume')
              : running && !partialRun
                ? t('Pause')
                : state.deal?.status === 'ordered'
                  ? t('New negotiation')
                  : t('Start negotiation')}
          </button>
        </div>
      </header>
      <div className="nxn-workbench">
        <section className="nxn-panel nxn-map">
          <div className="nxn-panel-head">
            <h2>
              <Workflow size={18} /> {t('Network topology')}
            </h2>
            <span className={`nxn-indicator ${running ? 'is-live' : ''}`}>
              <i />
              {t(status)}
            </span>
          </div>
          <Topology key={String(compact)} selected={selected} inspect={inspect} compact={compact} />
          <div className="nxn-map-foot">
            <span>
              <Activity size={14} />
              {state.rfq ? stage(runtime.stage) : t('Ready to broadcast')}
            </span>
            <code>{state.rfq?.id ?? t('No active RFQ')}</code>
          </div>
        </section>
        <AgentInspector selected={selected} />
      </div>
      {result && (
        <div
          className={`nxn-outcome ${result.status === 'failed' ? 'nxn-outcome-failed' : ''}`}
          role="status"
        >
          <div className="nxn-outcome-icon">
            {result.status === 'failed' ? <TriangleAlert size={19} /> : <ShieldCheck size={19} />}
          </div>
          <div className="nxn-outcome-copy">
            <strong>
              {result.status === 'failed'
                ? t('Offer outside your constraints')
                : t('Ready for your decision')}
            </strong>
            <p>
              {agent(result.merchantId)} · {money(result.price)} · {describe(result.reason)}
            </p>
          </div>
          <a href="#customer" className="nxn-btn">
            {result.status === 'failed' ? t('Review offers') : t('Review deal')}
            <ArrowRight size={14} />
          </a>
        </div>
      )}
      <section className="nxn-panel nxn-stream">
        <div className="nxn-panel-head">
          <h2>
            <AudioWaveform size={18} /> {t('Message stream')} <small>{state.messages.length}</small>
          </h2>
          <label className="nxn-filter">
            <ListFilter size={14} />
            <select
              aria-label={t('Filter message stream')}
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
            >
              <option value="all">{t('All traffic')}</option>
              <option value="send">{t('Outgoing')}</option>
              <option value="receive">{t('Incoming')}</option>
              <option value="system">{t('System events')}</option>
              <option value="selected">{t('Selected agent')}</option>
            </select>
            <ChevronDown size={12} />
          </label>
        </div>
        {visibleMessages.length ? (
          <ol className="nxn-transcript">
            {visibleMessages.map((m) => (
              <MessageRow key={m.id} message={m} />
            ))}
          </ol>
        ) : (
          <div className="nxn-stream-empty">
            <span>
              <Radio size={22} strokeWidth={1.5} />
            </span>
            <div>
              <strong>{state.messages.length ? t('No matching messages') : t('Waiting for traffic')}</strong>
              <p>
                {state.messages.length
                  ? t('Choose another filter to view communications.')
                  : t('Publish a demand or start negotiation to see the first exchange.')}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
