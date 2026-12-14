import { AGENT_NAMES, DEFAULT_DEMAND } from '../domain/data'
import type { AgentId, Message } from '../domain/types'
import { chinese, format, type Language } from './labels'

const englishBrief =
  'I need a lightweight laptop for local AI development, up to ¥8,000, delivered within 3 days. Prioritize performance and after-sales support.'

// Only localize the built-in example. The buyer's own words are always shown verbatim.
export function displayBrief(text: string, lang: Language) {
  if (text !== DEFAULT_DEMAND.text && text !== englishBrief) return text
  return lang === 'zh' ? DEFAULT_DEMAND.text : englishBrief
}

const stages: Record<string, string> = {
  'Demand received': '已收到需求',
  'Analyzing demand': '正在分析需求',
  'Broadcasting demand': '正在广播需求',
  'Merchants assessing demand': '商家正在评估需求',
  'Checking available stock': '正在核对库存',
  'Checking the list price': '正在审核标价',
  'Authorizing quote': '正在审批报价',
  'Receiving merchant quotes': '正在接收商家报价',
  'Offers ranked': '报价排序完成',
  'Finishing quote collection': '等待其余商家报价',
  'Opening negotiation': '正在发起议价',
  'Requesting margin review': '正在申请毛利审核',
  'Checking profit protection': '正在核对利润底线',
  'Reviewing the buyer bid': '正在审核买方出价',
  'Returning final price': '正在回复最终报价',
  'Negotiation closed': '议价已结束',
  'Awaiting consumer confirmation': '等待买家确认',
  'Offer unavailable': '报价不可用',
}

const events: Record<string, string> = {
  DEMAND_PUBLISHED: '发布需求',
  INTENT_ANALYZED: '解析需求',
  DEMAND_BROADCAST: '广播需求',
  RFQ_RECEIVED: '收到询价',
  INVENTORY_QUERY: '查询库存',
  INVENTORY_CHECKED: '核实库存',
  FINANCE_APPROVED: '财务审核结果',
  QUOTE_REVIEW: '报价审批',
  OFFER_SUBMITTED: '提交报价',
  OFFER_REJECTED: '拒绝报价',
  OFFERS_RANKED: '报价排名',
  COUNTER_OFFER: '还价',
  FINANCE_REVIEW: '申请财务审核',
  BID_APPROVED: '接受出价',
  DEAL_RECOMMENDED: '推荐方案',
  OFFER_SELECTED: '选定报价',
  PRICE_UPDATED: '更新报价',
  CONSTRAINTS_UPDATED: '更新购买条件',
  MARGIN_POLICY_UPDATED: '更新毛利策略',
  OFFER_ACCEPTED: '接受报价',
  ORDER_CREATED: '生成订单',
}

// The v1 ledger contains rendered English, including historical prices and constraints.
// Translate that snapshot, never reconstruct an earlier decision from today's policy.
const statements: Record<string, string> = {
  'No units available.': '库存不足。',
  'Publish a demand first.': '请先发布需求。',
  'The offered price is below the current profit floor.': '报价低于当前利润底线。',
  'Fastest delivery and the strongest performance rating.': '配送最快，性能评分最高。',
  'Request received. Checking stock and pricing.': '已收到询价，正在核对库存和价格。',
  'Can we reserve one NovaBook for this request?': '能否为这次询价预留一台 NovaBook？',
  'Release the approved offer to the buyer.': '报价已获批，请发送给买方。',
  'Decline the request. Inventory is empty.': '库存已用尽，拒绝本次询价。',
  'No inventory available.': '暂无库存。',
  'No listed offer meets all current constraints.': '目前没有符合所有条件的报价。',
  'Buyer bid sent. Awaiting merchant review.': '已提交买方出价，等待商家审核。',
  'Your bid meets our pricing requirements.': '你的出价符合我们的定价要求。',
  'Price, delivery and merchant checks passed. Consumer confirmation required.':
    '价格、交期和商家资质均符合要求，建议接受报价。请确认是否下单。',
  'Negotiation queued while remaining quotes arrive.': '议价已排队，正在等待其余商家报价。',
  'Requesting a revised price.': '正在请商家调整报价。',
  'Selected quote meets your budget and delivery deadline.': '所选报价符合预算和到货要求。',
  'Revised terms meet the current constraints. Confirm the updated price to create the order.':
    '调整后的报价符合要求，请确认新价格后下单。',
  'Consumer declined the proposed deal.': '买家已拒绝本次交易。',
  'Current stock is below the projected demand and safety reserve.': '当前库存不足以覆盖预计销量和安全库存。',
  'Stock already covers the projected demand and safety reserve.': '当前库存足以覆盖预计销量和安全库存。',
  'Stock already covers the forecast and reserve.': '库存充足，无需补货。',
  'Available cash cannot fund a unit.': '可用资金不足以采购一台。',
  'Hold current inventory. No purchase was made.': '维持当前库存，本轮未采购。',
  'Purchase declined: insufficient cash.': '资金不足，已取消采购。',
  'Insufficient cash.': '可用资金不足。',
  'Founder approved the restock plan.': '创始人已批准补货计划。',
  'Restock approved.': '已批准补货。',
  'Founder declined the restock plan.': '创始人已拒绝补货计划。',
  'Restock declined. No funds spent.': '补货已取消，本次没有支出。',
}

const templates = {
  'Delivery exceeds the {0}-hour deadline.': '无法在 {0} 小时内送达。',
  '{0} above the budget.': '超出预算 {0}。',
  'Highest trust rating ({0}/100) with strong local AI performance.':
    '信任度最高（{0}/100），本地 AI 开发性能出色。',
  'Value-focused hardware with {0}-hour delivery.': '配置性价比高，{0} 小时送达。',
  'Laptop request · budget {0} · delivery in {1}h · {2} preference.':
    '笔记本电脑 · 预算 {0} · {1} 小时内送达 · {2}。',
  '{0} · Requesting price, availability and delivery.': '{0} · 请提供价格、库存和预计到货时间。',
  '{0} NovaBook units available.': '有 {0} 台 NovaBook 可供销售。',
  'Minimum margin {0}% sets the floor at {1}.': '按最低毛利率 {0}% 计算，最低售价为 {1}。',
  '{0} · {1} · {2}h delivery.': '{0} · {1} · {2} 小时送达。',
  '{0} leads at {1}/100 for the current constraints.': '按当前条件，{0} 以 {1}/100 的匹配度排名第一。',
  'We propose {0} for one unit.': '我们希望以 {0} 购买一台。',
  'Review the proposed {0} against our price floor.': '请核对买方出价 {0} 是否达到最低售价。',
  'Minimum authorized price: {0}. Buyer bid approved.': '最低售价为 {0}，同意买方出价。',
  'Minimum authorized price: {0}. Buyer bid falls below the floor. Counteroffer authorized.':
    '最低售价为 {0}。买方出价过低，已批准还价。',
  '{0} falls below our profit floor.': '{0} 低于我们的利润底线。',
  'Our final price is {0} for one unit.': '我们可以提供的最终单价为 {0}。',
  'The new margin policy sets our price at {0}.': '根据新的毛利策略，报价调整为 {0}。',
  'Buyer preference changed to {0}. Quotes rescored.': '买方偏好已改为{0}，已重新评分。',
  'Buyer constraints updated: {0}, delivery in {1}h.': '购买条件已更新，预算 {0}，{1} 小时内送达。',
  'Finance requires {0}% minimum gross margin. Pricing recalculated.':
    '财务要求最低毛利率为 {0}%，已重新定价。',
  'Order {0} confirmed.': '订单 {0} 已确认。',
  'Consumer confirmed {0}.': '买家已确认成交价 {0}。',
  '{0} · {1}. Simulation only.': '{0} · {1}。仅为模拟订单。',
  'Warehouse count confirmed at {0} units.': '已核实仓库现有库存 {0} 台。',
  'Forecast: {0} units over the next selling period, plus a {1}-unit safety reserve.':
    '预计下个销售周期售出 {0} 台，另需预留 {1} 台安全库存。',
  'Replenishment request: {0} units to reach the forecast and reserve.':
    '为满足预计销量和安全库存，申请补货 {0} 台。',
  'Funding available: {0}. Approved budget covers {1} units.': '可用资金 {0}，核准的预算可采购 {1} 台。',
  'Restock {0} units for {1}. Founder approval required.': '建议补货 {0} 台，预计支出 {1}，等待创始人审批。',
  '{0} units received. Purchase cost {1}.': '已入库 {0} 台，采购支出 {1}。',
  'Closing inventory: {0} units. Cash remaining: {1}.': '期末库存 {0} 台，剩余资金 {1}。',
}

// Match complete built-in sentences only. Captures preserve the recorded order IDs and figures.
const patterns = Object.entries(templates).map(([source, translation]) => {
  const pattern = source
    .split(/\{\d+\}/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('(.+?)')
  return { pattern: new RegExp('^' + pattern + '$'), translation }
})
const strategies: Record<string, string> = { quality: '性能与信任优先', price: '价格优先', balanced: '均衡' }

function describe(text: string) {
  if (!text) return text
  if (Object.hasOwn(chinese, text)) return chinese[text as keyof typeof chinese]
  if (Object.hasOwn(statements, text)) return statements[text]
  for (const { pattern, translation } of patterns) {
    const match = pattern.exec(text)
    if (match)
      return format(
        translation,
        match.slice(1).map((value) => strategies[value] ?? value)
      )
  }
  return text
}

function messageText(m: Message, lang: Language) {
  if (m.type === 'DEMAND_PUBLISHED') {
    const i = m.content.indexOf(' · ') + 3
    return m.content.slice(0, i) + displayBrief(m.content.slice(i), lang)
  }
  if (lang === 'en') return m.content
  if (m.kind === 'system' && ['OFFER_SELECTED', 'DEAL_RECOMMENDED', 'OFFER_REJECTED'].includes(m.type)) {
    const i = m.content.lastIndexOf(' · ')
    if (i >= 0) return m.content.slice(0, i + 3) + describe(m.content.slice(i + 3))
  }
  return describe(m.content)
}

export function simulationCopy(lang: Language) {
  const zh = lang === 'zh'
  const translate = (text: string) => (zh ? describe(text) : text)
  return {
    brief: (text: string) => displayBrief(text, lang),
    agent: (id: AgentId) => translate(AGENT_NAMES[id]),
    stage: (key: string) => (zh ? (stages[key] ?? translate(key)) : key),
    event: (type: string) => (zh ? (events[type] ?? type) : type),
    message: (m: Message) => messageText(m, lang),
    describe: translate,
  }
}
