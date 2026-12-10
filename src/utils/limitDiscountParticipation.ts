import { initialLimitDiscountActivities, LIMIT_DISCOUNT_SCENES } from '../mockLimitDiscountData'
import { eligibleDiscountStores } from './limitDiscountScope'

// 仅为预置示例生成明细。新建、复制或仍未开始的活动不产生虚构订单。
export function discountParticipationSamples() {
  return initialLimitDiscountActivities.filter(a => a.status === 'in_progress').flatMap(activity => {
    const stores = eligibleDiscountStores(activity)
    if (!stores.length) return []
    return [0, 1].map(index => {
      const store = stores[index % stores.length]
      const date = new Date(activity.startTime.replace(' ', 'T'))
      date.setDate(date.getDate() + 1)
      const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
      const scene = LIMIT_DISCOUNT_SCENES.find(item => item.id === activity.orderTypes[index % activity.orderTypes.length])
      return {
        activityId: activity.id, orderNo: 'DD' + activity.id.slice(4) + '0' + (index + 1),
        pickup: 'A' + activity.id.slice(-2) + (index + 1),
        phone: index ? '159****8831' : '138****1024', userId: index ? 'guest-2' : 'guest-1',
        storeName: store.name, storeId: store.id, scene: scene?.label ?? '堂食',
        time: day + (index ? ' 16:28:38' : ' 15:12:26'),
        cents: index ? 440 : 660, status: index && activity.id.endsWith('12') ? '已退款' : '已支付',
      }
    })
  }).sort((a, b) => b.time.localeCompare(a.time))
}

export type DiscountRecord = ReturnType<typeof discountParticipationSamples>[number]
export const money = (cents: number) => (cents / 100).toFixed(2)

export function summarizeDiscountRecords(records: DiscountRecord[]) {
  const groups = new Map<string, DiscountRecord[]>()
  for (const record of records) {
    if (!groups.has(record.activityId)) groups.set(record.activityId, [])
    groups.get(record.activityId)!.push(record)
  }
  return Array.from(groups, ([activityId, group]) => ({
    activityId, count: group.length, users: new Set(group.map(row => row.userId)).size,
    cents: group.reduce((total, row) => total + row.cents, 0),
    refunds: group.filter(row => row.status === '已退款').length,
    last: group.reduce((time, row) => row.time > time ? row.time : time, ''),
  }))
}

function csvCell(value: string | number) {
  const text = String(value)
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function downloadDiscountRecords(records: DiscountRecord[], names: Map<string, string>) {
  const lines = [
    ['所属活动', '活动 ID', '参与时间', '订单号', '取餐号', '用户手机号', '参与门店', '业务类型', '优惠金额(元)', '支付状态'],
    ...records.map(row => [names.get(row.activityId) || '未命名活动', row.activityId, row.time,
      row.orderNo, row.pickup, row.phone, row.storeName, row.scene, money(row.cents), row.status]),
  ]
  const csv = lines.map(line => line.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '限时折扣参与明细_' + records.length + '条.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
