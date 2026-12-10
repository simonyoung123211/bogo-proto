import { useId } from 'react'
import type { PromotionParticipantConfig } from '../types'
import { PROMOTION_PARTICIPANTS, PROMOTION_PARTICIPANT_OPTIONS, participantTargetError } from '../utils/promotionParticipants'

interface Props {
  activity: PromotionParticipantConfig
  options?: typeof PROMOTION_PARTICIPANT_OPTIONS
  disabled?: boolean
  onChange: (config: PromotionParticipantConfig) => void
}

export function PromotionParticipantField({ activity, options = PROMOTION_PARTICIPANT_OPTIONS, disabled, onChange }: Props) {
  const { participantUser, participantTargetIds = [] } = activity
  const current = options.find(({ value }) => value === participantUser)
  const option = current ?? PROMOTION_PARTICIPANTS[participantUser]
  const hintId = useId()
  return (
    <>
      <select className="input input--wide" aria-label="参与用户" aria-describedby={hintId} disabled={disabled}
        value={participantUser} onChange={(event) => onChange({
          participantUser: event.target.value as PromotionParticipantConfig['participantUser'],
          participantTargetIds: [],
        })}>
        {!current && <option disabled value={participantUser}>{option.label}（历史配置）</option>}
        {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </select>
      <p className="field-hint" id={hintId}>{participantTargetError(activity, options) ?? option.hint}</p>
      {participantUser === 'all_users' && (
        <ul className="field-hint">
          <li>同一游客在不同渠道可能被识别为不同用户，可重复参与活动。</li>
          <li>游客参与记录仅支持按订单号或游客 ID 查询。</li>
          <li>游客授权手机号注册为会员后，可再次参与活动。</li>
        </ul>
      )}
      {option.targets && (
        <div className="checkbox-group" role="group" aria-label={option.label}>
          {option.targets.map(({ id, label }) => (
            <label className="checkbox" key={id}>
              <input type="checkbox" disabled={disabled} checked={participantTargetIds.includes(id)}
                onChange={(event) => onChange({
                  participantUser,
                  participantTargetIds: event.target.checked
                    ? [...participantTargetIds, id]
                    : participantTargetIds.filter((targetId) => targetId !== id),
                })} />
              {label}
            </label>
          ))}
        </div>
      )}
    </>
  )
}
