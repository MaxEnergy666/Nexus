export type MerchantId = 'nova' | 'atlas' | 'vertex'
export type AgentId =
  MerchantId | 'cai' | 'finance' | 'inventory' | 'sales' | 'ceo' | 'marketing' | 'success' | 'human'
export type Strategy = 'price' | 'balanced' | 'quality'
export type AgentStatus = 'Idle' | 'Thinking' | 'Negotiating' | 'Responding' | 'Completed'
export interface Demand {
  text: string
  budget: number
  deadline: number
  strategy: Strategy
}
export interface RFQ extends Demand {
  id: string
}
export interface Merchant {
  id: MerchantId
  name: string
  product: string
  listPrice: number
  hours: number
  quality: number
  trust: number
  stock: number
}
export interface Offer extends Merchant {
  price: number
  score: number
  eligible: boolean
  reason: string
  rank: number
  submitted: boolean
}
export interface Message {
  id: number
  time: string
  from: AgentId
  to: AgentId
  type: string
  content: string
  kind: 'send' | 'receive' | 'system'
  status: 'Delivered' | 'Recorded'
}
export interface Deal {
  merchantId: MerchantId
  price: number
  status: 'negotiating' | 'recommended' | 'failed' | 'rejected' | 'ordered'
  reason: string
  round: number
}
export interface Order {
  id: string
  rfqId: string
  merchantId: MerchantId
  product: string
  price: number
  hours: number
  profit: number
}
export interface Runtime {
  status: 'idle' | 'running' | 'paused' | 'quoted' | 'complete'
  stage: string
  mode: 'quotes' | 'full' | 'negotiate'
  cursor: number
  target: MerchantId
  pendingSelection?: MerchantId
}
export interface OperationStep {
  stage: string
  agent: AgentId
  output: string
}
export interface Operations {
  status: 'idle' | 'running' | 'approval' | 'completed' | 'rejected'
  stage: string
  cursor: number
  steps: OperationStep[]
  quantity: number
  cost: number
  decision: string
}
export interface SimulationState {
  version: 1
  rfq: RFQ | null
  submitted: MerchantId[]
  runtime: Runtime
  statuses: Record<AgentId, AgentStatus>
  messages: Message[]
  deal: Deal | null
  orders: Order[]
  minMargin: number
  inventory: number
  procurementSpend: number
  ops: Operations
  rfqSequence: number
}
export interface SimulationActions {
  publish(demand: Demand): void
  setStrategy(strategy: Strategy): void
  setConstraints(budget: number, deadline: number): void
  setMargin(percent: number): void
  start(): void
  pause(): void
  resume(): void
  resetNetwork(): void
  negotiate(id: MerchantId): void
  selectOffer(id: MerchantId): void
  continueNegotiation(): void
  rejectDeal(): void
  confirmDeal(): void
  runOps(): void
  approvePlan(): void
  rejectPlan(): void
  resetDemo(): void
}
