import { lazy, Suspense, useState } from 'react'
import Shell from '../components/Shell'
import { useLanguage } from '../i18n/Language'
import { usePage } from './navigation'
import { useSimulation } from '../store/Simulation'
import Customer, { DRAFT_KEY } from '../features/customer/Customer'

const Network = lazy(() => import('../features/network/Network'))
const Business = lazy(() => import('../features/business/Business'))

export default function App() {
  const { t } = useLanguage()
  const page = usePage()
  const { actions } = useSimulation()
  const [resetCount, setResetCount] = useState(0)
  function reset() {
    actions.resetDemo()
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      /* The simulation still resets in memory. */
    }
    setResetCount((value) => value + 1)
  }
  return (
    <Shell page={page} onReset={reset}>
      <Suspense fallback={<p role="status">{t('Opening workspace…')}</p>}>
        {page === 'customer' ? (
          <Customer key={resetCount} />
        ) : page === 'network' ? (
          <Network key={resetCount} />
        ) : (
          <Business key={resetCount} />
        )}
      </Suspense>
    </Shell>
  )
}
