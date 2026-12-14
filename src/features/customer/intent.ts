import type { Demand, Strategy } from '../../domain/types'

const digits: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}
function chineseTime(value: string) {
  if (!value.includes('十')) return String(digits[value] ?? value)
  const [tens, ones] = value.split('十')
  return String((digits[tens] ?? 1) * 10 + (digits[ones] ?? 0))
}

/** Extract explicit purchase constraints, preserving the remaining text as the user's original request. */
export function readIntent(text: string): Partial<Omit<Demand, 'text'>> {
  const normalized = text
    .normalize('NFKC')
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, '')
    .replace(/[零一二两三四五六七八九十]+(?=\s*(?:个?小时|天|日))/, chineseTime)
  const budget =
    normalized.match(
      /(?:预算(?:上限)?(?:不超过|为|是|最多)?\s*[:：]?\s*(?:[¥￥]|人民币)?\s*|(?:[¥￥]|RMB|CNY)\s*|budget(?:\s+(?:of|under|is|up to|below|no more than|at most))?\s*[:=]?\s*(?:[¥￥]|RMB|CNY)?\s*)(\d+(?:\.\d+)?)\s*(万|千|k)?/i
    ) ?? normalized.match(/(\d+(?:\.\d+)?)\s*(万|千|k)?\s*(?:元|块|RMB|CNY|yuan)/i)
  const duration = /(\d+(?:\.\d+)?)\s*[-–]?\s*(?:个)?(小时|天|日|hours?\b|hrs?\b|days?\b|h\b)/i
  const deliveryStart = normalized.search(/deliver(?:y|ed)?|arrive|ship(?:ping)?|到货(?:时间)?|送达时间/i)
  const afterDelivery = deliveryStart < 0 ? null : normalized.slice(deliveryStart).match(duration)
  const time = afterDelivery ?? normalized.match(duration)
  let strategy: Strategy | undefined
  if (/价格优先|优先.{0,3}价格|最低价|低价优先|最便宜|price[- ]first|cheapest|lowest price/i.test(text))
    strategy = 'price'
  else if (/均衡|平衡|balanced/i.test(text)) strategy = 'balanced'
  else if (/性能|售后|可信度|quality|trust|performance|after[- ]sales/i.test(text)) strategy = 'quality'

  const result: Partial<Omit<Demand, 'text'>> = {}
  if (budget) {
    const suffix = budget[2]
    const multiplier = suffix === '万' ? 10000 : suffix ? 1000 : 1
    const amount = Math.round(Number(budget[1]) * multiplier)
    if (Number.isSafeInteger(amount) && amount > 0) result.budget = amount
  }
  if (time) {
    const hours = Math.round(Number(time[1]) * (/天|日|day/i.test(time[2]) ? 24 : 1))
    if (Number.isSafeInteger(hours) && hours > 0) result.deadline = hours
  }
  if (strategy) result.strategy = strategy
  return result
}
