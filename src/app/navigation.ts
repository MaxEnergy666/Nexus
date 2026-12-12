import { useSyncExternalStore } from 'react'

export const destinations = {
  customer: 'Customer Space',
  network: 'Agent Network',
  business: 'Business Space',
} as const
export type Page = keyof typeof destinations

function readPage(): Page {
  const value = window.location.hash.slice(1).split('/')[0]
  return Object.hasOwn(destinations, value) ? (value as Page) : 'customer'
}
function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
export function usePage() {
  return useSyncExternalStore(subscribe, readPage)
}
export function goTo(page: Page) {
  window.location.hash = page
}
