import type { AgentId, Demand, Merchant } from './types'

export const UNIT_COST = 6800
export const DEFAULT_DEMAND: Demand = {
  text: '我想买一台适合本地 AI 开发的轻薄笔记本，预算不超过 8000 元，要求 3 天内送达，优先考虑性能和售后保障。',
  budget: 8000,
  deadline: 72,
  strategy: 'quality',
}

export const MERCHANTS: Merchant[] = [
  {
    id: 'nova',
    name: 'NovaTech Studio',
    product: 'NovaBook Pro 14',
    listPrice: 7799,
    hours: 48,
    quality: 95,
    trust: 99,
    stock: 8,
  },
  {
    id: 'atlas',
    name: 'Atlas Computing',
    product: 'Atlas Air 14',
    listPrice: 7499,
    hours: 72,
    quality: 86,
    trust: 88,
    stock: 14,
  },
  {
    id: 'vertex',
    name: 'Vertex Systems',
    product: 'Vertex Studio 14',
    listPrice: 7899,
    hours: 24,
    quality: 96,
    trust: 93,
    stock: 5,
  },
]

export const AGENT_NAMES: Record<AgentId, string> = {
  cai: 'Customer CAI',
  nova: 'NovaTech BAI',
  atlas: 'Atlas BAI',
  vertex: 'Vertex BAI',
  ceo: 'CEO Agent',
  finance: 'Finance Agent',
  inventory: 'Inventory Agent',
  sales: 'Sales Agent',
  marketing: 'Marketing Agent',
  success: 'Customer Success Agent',
  human: 'Consumer',
}

const currency = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
export function money(amount: number) {
  return '¥' + currency.format(amount)
}
