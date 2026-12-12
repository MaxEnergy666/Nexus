import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity,
  BookOpen,
  Building2,
  ChevronRight,
  CircleHelp,
  FlaskConical,
  Menu,
  PanelsTopLeft,
  Radio,
  RotateCcw,
  ShoppingBag,
  Waypoints,
  X,
} from 'lucide-react'
import { destinations, goTo, type Page } from '../app/navigation'
import Modal from './Modal'

const navIcons = { customer: ShoppingBag, network: Waypoints, business: Building2 }
const navLines = { customer: 'ReverseMarket', network: 'A2A communication', business: 'OnePerson Corp' }

export default function Shell({
  page,
  children,
  onReset,
}: {
  page: Page
  children: ReactNode
  onReset: () => void
}) {
  const [modal, setModal] = useState<'guide' | 'reset' | null>(null)
  const [sidebar, setSidebar] = useState(false)
  const [resetNotice, setResetNotice] = useState(false)
  useEffect(() => {
    document.title = 'Nexus · ' + destinations[page]
    setSidebar(false)
    window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    if (resetNotice) {
      const timer = setTimeout(() => setResetNotice(false), 3200)
      return () => clearTimeout(timer)
    }
  }, [resetNotice])
  useEffect(() => {
    if (!sidebar) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebar(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [sidebar])
  return (
    <div className="app-shell">
      {sidebar && (
        <button className="nav-scrim" aria-label="Close navigation" onClick={() => setSidebar(false)} />
      )}
      <aside className={'sidebar' + (sidebar ? ' expanded' : '')}>
        <div className="brand-row">
          <a className="brand" href="#customer" aria-label="Nexus home">
            <img src="/nexus.svg" alt="" width="34" height="34" />
            Nexus
          </a>
          <button className="icon-btn mobile-close" aria-label="Close menu" onClick={() => setSidebar(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="sidebar-section-title">Workspace</div>
        <nav aria-label="Main navigation">
          {(Object.keys(destinations) as Page[]).map((key) => {
            const Icon = navIcons[key]
            return (
              <a
                key={key}
                href={'#' + key}
                className={'nav-link' + (page === key ? ' current' : '')}
                aria-current={page === key ? 'page' : undefined}
                onClick={() => setSidebar(false)}
              >
                <Icon size={19} />
                <span>
                  {destinations[key]}
                  <small>{navLines[key]}</small>
                </span>
                {page === key && <i />}
              </a>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="network-health">
            <span className="live-pip" />
            <span>Network online</span>
            <Activity size={15} />
          </div>
          <button className="sidebar-tool" onClick={() => setModal('guide')}>
            <BookOpen size={16} /> Demo guide
          </button>
          <button className="sidebar-tool" onClick={() => setModal('reset')}>
            <RotateCcw size={16} /> Reset demo
          </button>
          <div className="workspace-id">
            <div className="workspace-avatar">
              <PanelsTopLeft size={18} />
            </div>
            <div>
              Local workspace<small>Simulation environment</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-btn mobile-toggle"
              aria-label="Open navigation"
              onClick={() => setSidebar(true)}
            >
              <Menu size={20} />
            </button>
            <PanelsTopLeft size={16} className="crumb-icon" />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{destinations[page]}</strong>
          </div>
          <div className="top-tools">
            <span className="simulation-pill">
              <FlaskConical size={13} />
              Simulation Mode
            </span>
            <span className="top-divider" />
            <button className="icon-btn" aria-label="Open demo guide" onClick={() => setModal('guide')}>
              <CircleHelp size={18} />
            </button>
          </div>
        </header>
        <main className="page-host" id="workspace-main">
          {children}
        </main>
      </div>
      {modal === 'reset' && (
        <Modal title="Reset simulation?" onClose={() => setModal(null)}>
          <p>
            This clears local requests, orders and operating decisions, and restores the initial prices and
            inventory.
          </p>
          <div className="modal-actions">
            <button className="btn" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                onReset()
                goTo('customer')
                setModal(null)
                setSidebar(false)
                setResetNotice(true)
              }}
            >
              Reset demo
            </button>
          </div>
        </Modal>
      )}
      {modal === 'guide' && (
        <Modal title="Nexus demo guide" onClose={() => setModal(null)}>
          <p>Humans define goals. Agents negotiate outcomes.</p>
          <ol className="guide-steps">
            {[
              ['Publish your demand', 'Set a budget and delivery window in Customer Space.'],
              [
                'Watch the negotiation',
                'Open Agent Network and start negotiation. Follow the buyer, merchants and finance review.',
              ],
              [
                'Run the business',
                'Visit Business Space to adjust the margin floor or approve a replenishment plan.',
              ],
              [
                'Confirm the deal',
                'Return to Customer Space to accept the terms, then verify revenue, stock and the order in Business Space.',
              ],
            ].map(([title, body]) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{body}</p>
              </li>
            ))}
          </ol>
          <p className="modal-note">
            <Radio size={16} />
            Agents follow local simulation rules. Orders are simulated and no payment is collected.
          </p>
        </Modal>
      )}
      {resetNotice && (
        <div className="toast" role="status">
          Demo restored to its starting state.
        </div>
      )}
    </div>
  )
}
