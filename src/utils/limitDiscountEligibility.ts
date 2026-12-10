import { DISCOUNT_CARD_TEMPLATES } from '../mockLimitDiscountData'
import type { LimitDiscountActivityForm } from '../types'

export const LIMIT_DISCOUNT_PAYMENT_METHODS = [
  { id: 'stored_balance', label: '储值余额' },
  { id: 'gift_stored_physical_card', label: '礼品卡-实体卡' },
] as const

export const LIMIT_DISCOUNT_THRESHOLD_MAX = 100

export function validDiscountThresholdAmount(amount: number) {
  const cents = amount * 100
  return Number.isFinite(amount) && amount >= 0.01
    && Number.isSafeInteger(Math.round(cents)) && Math.abs(cents - Math.round(cents)) < 0.000001
}

export function discountPaymentSummary(activity: LimitDiscountActivityForm) {
  if (activity.paymentLimitType !== 'limited') return '不限制'
  return activity.paymentMethodIds.map((id) => LIMIT_DISCOUNT_PAYMENT_METHODS.find((item) => item.id === id)?.label ?? id).join('、') || '未选择支付方式'
}

const cardsById = new Map(DISCOUNT_CARD_TEMPLATES.map(card => [card.id.toLowerCase(), card]))
const idsByName = new Map<string, string | null>()
for (const card of DISCOUNT_CARD_TEMPLATES) {
  const name = card.label.toLowerCase()
  idsByName.set(name, idsByName.has(name) ? null : card.id)
}

export function savedCardTemplate(id: string) {
  return cardsById.get(id.toLowerCase()) ?? { id, label: `未收录模板（${id}）` }
}

export function matchCardTemplateList(input: string) {
  const ids = new Set<string>()
  const issues = new Map<string, string>()
  for (const entry of input.split(/[\n\r\t,，、;；]+/)) {
    const value = entry.trim()
    if (!value) continue
    const key = value.toLowerCase()
    const id = cardsById.get(key)?.id ?? idsByName.get(key)
    if (id) ids.add(id)
    else issues.set(value, id === null ? '名称重复，请使用模板 ID' : '未找到模板')
  }
  return { ids: [...ids], issues }
}
