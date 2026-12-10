import { MEMBER_LEVELS, STORED_VALUE_LEVELS } from '../mockData'
import { initialPaidMemberCards } from '../mockPaidMemberPriceData'
import type { PromotionParticipant, PromotionParticipantConfig } from '../types'

interface ParticipantOption {
  label: string
  hint: string
  missingTargetHint?: string
  targets?: { id: string; label: string }[]
}

export const PROMOTION_PARTICIPANTS: Record<PromotionParticipant, ParticipantOption> = {
  all_users: { label: '全部用户', hint: '已授权手机号的会员和未授权手机号的游客均可参与。' },
  registered_member: { label: '已注册会员', hint: '仅已授权手机号的会员可参与本活动。' },
  unconsumed: { label: '未消费用户', hint: '从未消费且没有待支付订单的用户可参与。未授权手机号的用户可在授权后参与。' },
  paid_member: {
    label: '付费会员',
    hint: '持有有效付费权益卡的会员可参与。',
    targets: initialPaidMemberCards.map(({ id, name }) => ({ id, label: name })),
  },
  member_level: {
    label: '按会员等级',
    hint: '所选会员等级的用户可参与。',
    missingTargetHint: '请至少选择一个会员等级',
    targets: Array.from({ length: 12 }, (_, i) => ({ id: `vip_${i + 1}`, label: `VIP${i + 1}` })),
  },
  member_group: {
    label: '按会员分组',
    hint: '属于所选会员分组的用户可参与。',
    missingTargetHint: '请至少选择一个会员分组',
    targets: [{ id: 'monthly_100', label: '月消费100' }, { id: 'park_benefits', label: '园区福利' }],
  },
  stored_value_level: {
    label: '按储值会员等级',
    hint: '所选储值会员等级的用户可参与。',
    missingTargetHint: '请至少选择一个储值会员等级',
    targets: STORED_VALUE_LEVELS,
  },
  wecom_friend: { label: '企微好友用户', hint: '已添加企微员工为好友的用户可参与。' },
  wecom_group: { label: '社群好友用户', hint: '已加入企微社群的用户可参与。' },
  panorama_tag: {
    label: '按全景标签',
    hint: '带有所选全景标签的用户可参与，支持静态标签和动态标签。',
    missingTargetHint: '请至少选择一个全景标签',
    targets: [
      { id: 'rfm_retention', label: 'RFM模型 / 一般挽留用户（最近3个月）' },
      { id: 'coupon_buyer', label: '券包下单标签 / 券包购买用户' },
      { id: 'lifecycle_new', label: '生命周期标签 / 新客' },
      { id: 'lifecycle_active', label: '生命周期标签 / 活跃客' },
    ],
  },
}

export const PROMOTION_PARTICIPANT_OPTIONS = (Object.keys(PROMOTION_PARTICIPANTS) as PromotionParticipant[])
  .map((value) => ({ value, ...PROMOTION_PARTICIPANTS[value] }))

export const BOGO_PARTICIPANT_OPTIONS = PROMOTION_PARTICIPANT_OPTIONS.filter(
  ({ value }) => !['wecom_friend', 'wecom_group', 'panorama_tag'].includes(value),
)

// 减配送费高级选项与按等级设置优惠使用同一份品牌等级。
export const DELIVERY_FEE_PARTICIPANT_OPTIONS = PROMOTION_PARTICIPANT_OPTIONS
  .filter(({ value }) => value !== 'all_users')
  .map((option) => option.value === 'member_level' ? { ...option, targets: MEMBER_LEVELS } : option)

export function participantTargetError(
  { participantUser, participantTargetIds = [] }: PromotionParticipantConfig,
  options = PROMOTION_PARTICIPANT_OPTIONS,
) {
  const option = options.find(({ value }) => value === participantUser)
  if (!option?.missingTargetHint || option.targets?.some(({ id }) => participantTargetIds.includes(id))) return null
  return option.missingTargetHint
}

export function promotionParticipantLabel(
  { participantUser, participantTargetIds = [] }: { participantUser: PromotionParticipant; participantTargetIds?: string[] },
  options = PROMOTION_PARTICIPANT_OPTIONS,
) {
  const option = options.find(({ value }) => value === participantUser) ?? PROMOTION_PARTICIPANTS[participantUser]
  if (!option) return '-'
  const selected = option.targets?.filter(({ id }) => participantTargetIds.includes(id))
  if (selected?.length) return `${option.label}（${selected.map(({ label }) => label).join('、')}）`
  return option.missingTargetHint ? `${option.label}（尚未选择）` : option.label
}
