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
import { useLanguage } from '../i18n/Language'

const navIcons = { customer: ShoppingBag, network: Waypoints, business: Building2 }

function LanguageSwitch() {
  const { zh, setLanguage } = useLanguage()
  return (
    <button
      type="button"
      className="language-switch"
      role="switch"
      aria-checked={zh}
      aria-label="中文 / English"
      title={zh ? 'Switch to English' : '切换到中文'}
      onClick={() => setLanguage(zh ? 'en' : 'zh')}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          setLanguage(e.key === 'ArrowLeft' ? 'zh' : 'en')
        }
      }}
    >
      <span lang="zh-CN">中文</span>
      <span lang="en">EN</span>
    </button>
  )
}

export default function Shell({
  page,
  children,
  onReset,
}: {
  page: Page
  children: ReactNode
  onReset: () => void
}) {
  const { t } = useLanguage()
  const [modal, setModal] = useState<'guide' | 'reset' | null>(null)
  const [sidebar, setSidebar] = useState(false)
  const [resetNotice, setResetNotice] = useState(false)
  useEffect(() => {
    document.title = 'Nexus · ' + t(destinations[page])
  }, [page, t])
  useEffect(() => {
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
        <button className="nav-scrim" aria-label={t('Close navigation')} onClick={() => setSidebar(false)} />
      )}
      <aside className={'sidebar' + (sidebar ? ' expanded' : '')}>
        <div className="brand-row">
          <a className="brand" href="#customer" aria-label={t('Nexus home')}>
            <img src="/nexus.svg" alt="" width="34" height="34" />
            Nexus
          </a>
          <button
            className="icon-btn mobile-close"
            aria-label={t('Close menu')}
            onClick={() => setSidebar(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="sidebar-section-title">{t('Workspace')}</div>
        <nav aria-label={t('Main navigation')}>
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
                  {t(destinations[key])}
                  <small>
                    {key === 'network'
                      ? t('A2A communication')
                      : key === 'customer'
                        ? 'ReverseMarket'
                        : 'OnePerson Corp'}
                  </small>
                </span>
                {page === key && <i />}
              </a>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="network-health">
            <span className="live-pip" />
            <span>{t('Network online')}</span>
            <Activity size={15} />
          </div>
          <button className="sidebar-tool" onClick={() => setModal('guide')}>
            <BookOpen size={16} /> {t('Demo guide')}
          </button>
          <button className="sidebar-tool" onClick={() => setModal('reset')}>
            <RotateCcw size={16} /> {t('Reset demo')}
          </button>
          <div className="workspace-id">
            <div className="workspace-avatar">
              <PanelsTopLeft size={18} />
            </div>
            <div>
              {t('Local workspace')}
              <small>{t('Simulation environment')}</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-btn mobile-toggle"
              aria-label={t('Open navigation')}
              onClick={() => setSidebar(true)}
            >
              <Menu size={20} />
            </button>
            <PanelsTopLeft size={16} className="crumb-icon" />
            <span>{t('Workspace')}</span>
            <ChevronRight size={13} />
            <strong>{t(destinations[page])}</strong>
          </div>
          <div className="top-tools">
            <span className="simulation-pill">
              <FlaskConical size={13} />
              <span className="sim-long">{t('Simulation Mode')}</span>
              <span className="sim-short">{t('Simulation')}</span>
            </span>
            <button className="icon-btn" aria-label={t('Open demo guide')} onClick={() => setModal('guide')}>
              <CircleHelp size={18} />
            </button>
            <span className="top-divider" />
            <LanguageSwitch />
          </div>
        </header>
        <main className="page-host" id="workspace-main">
          {children}
        </main>
      </div>
      {modal === 'reset' && (
        <Modal title={t('Reset simulation?')} onClose={() => setModal(null)}>
          <p>
            {t(
              'This clears local requests, orders and operating decisions, and restores the initial prices and inventory.'
            )}
          </p>
          <div className="modal-actions">
            <button className="btn" onClick={() => setModal(null)}>
              {t('Cancel')}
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
              {t('Reset demo')}
            </button>
          </div>
        </Modal>
      )}
      {modal === 'guide' && (
        <Modal title={t('Nexus demo guide')} onClose={() => setModal(null)}>
          <p>{t('Humans define goals. Agents negotiate outcomes.')}</p>
          <ol className="guide-steps">
            {(
              [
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
              ] as const
            ).map(([title, body]) => (
              <li key={title}>
                <strong>{t(title)}</strong>
                <p>{t(body)}</p>
              </li>
            ))}
          </ol>
          <p className="modal-note">
            <Radio size={16} />
            {t('Agents follow local simulation rules. Orders are simulated and no payment is collected.')}
          </p>
        </Modal>
      )}
      {resetNotice && (
        <div className="toast" role="status">
          {t('Demo restored to its starting state.')}
        </div>
      )}
    </div>
  )
}
