import { useState } from 'react'
import { products } from '../mockData'
import type { LimitDiscountActivityForm } from '../types'
import { LIMIT_DISCOUNT_PAYMENT_METHODS, LIMIT_DISCOUNT_THRESHOLD_MAX } from '../utils/limitDiscountEligibility'
import { ProductPicker } from './ProductPicker'
import { SelectedProductPager } from './SelectedProductTools'
import { PhysicalCardTemplateField } from './PhysicalCardTemplateField'

type Props = {
  activity: LimitDiscountActivityForm
  disabled?: boolean
  onChange: (activity: LimitDiscountActivityForm) => void
}

export function LimitDiscountThresholdFields({ activity, disabled, onChange }: Props) {
  const [picking, setPicking] = useState(false)
  const update = <K extends keyof LimitDiscountActivityForm>(key: K, value: LimitDiscountActivityForm[K]) => onChange({ ...activity, [key]: value })
  return (
    <div className="ld-eligibility" role="group" aria-label="门槛限制">
      <div className="radio-group">
        {[['unlimited', '不限制'], ['limited', '限制']].map(([value, label]) => (
          <label className="radio" key={value}>
            <input type="radio" name="ld-threshold-type" disabled={disabled} checked={activity.thresholdType === value}
              onChange={() => update('thresholdType', value as 'unlimited' | 'limited')} />{label}
          </label>
        ))}
      </div>
      {activity.thresholdType === 'limited' && (
        <div className="ld-eligibility__panel">
          <label className="ld-eligibility__line">
            <span>消费金额满</span>
            <ThresholdAmount value={activity.thresholdAmount} disabled={disabled} onChange={(value) => update('thresholdAmount', value)} />
            <span>元</span>
          </label>
          <p className="field-hint">按以下范围内所购商品的原价累计，达到门槛后可享受活动优惠。</p>
          <div className="ld-eligibility__section" role="group" aria-label="门槛商品范围">
            <div className="ld-eligibility__label">商品范围</div>
            <div className="radio-group">
              {[['all', '全部商品'], ['exclude', '排除商品'], ['include', '指定商品']].map(([value, label]) => (
                <label className="radio" key={value}>
                  <input type="radio" name="ld-threshold-scope" disabled={disabled} checked={activity.thresholdGoodsScope === value}
                    onChange={() => update('thresholdGoodsScope', value as LimitDiscountActivityForm['thresholdGoodsScope'])} />{label}
                </label>
              ))}
            </div>
            <p className="field-hint">{activity.thresholdGoodsScope === 'all' ? '订单内全部商品计入门槛。'
              : activity.thresholdGoodsScope === 'exclude' ? '排除名单中的商品不计入门槛，其他商品按原价累计。' : '只有指定名单中的商品计入门槛。'}门槛商品与第三步的参与优惠商品分别设置。</p>
            {activity.thresholdGoodsScope !== 'all' && (
              <>
                <div className="ld-eligibility__toolbar">
                  <span>已{activity.thresholdGoodsScope === 'exclude' ? '排除' : '指定'} <strong>{activity.thresholdProductIds.length}</strong> 个商品规格</span>
                  {!disabled && <button type="button" className="btn btn--default" onClick={() => setPicking(true)}>选择门槛商品</button>}
                </div>
                <LimitDiscountThresholdProducts ids={activity.thresholdProductIds} disabled={disabled}
                  onRemove={(id) => update('thresholdProductIds', activity.thresholdProductIds.filter((item) => item !== id))} />
              </>
            )}
          </div>
          <div className="ld-eligibility__section" role="group" aria-label="消费金额包含">
            <div className="ld-eligibility__label">消费金额包含</div>
            <div className="checkbox-group">
              {([
                ['thresholdIncludeTopping', '加料商品金额'],
                ['thresholdIncludeCombo', '套餐加价子商品'],
                ['thresholdIncludePractice', '做法加价金额'],
              ] as const).map(([key, label]) => (
                <label className="checkbox" key={key}>
                  <input type="checkbox" disabled={disabled} checked={activity[key]} onChange={(event) => update(key, event.target.checked)} />{label}
                </label>
              ))}
            </div>
            <p className="field-hint">勾选的加价项计入消费门槛。加价项是否打折，在「活动规则」中设置。</p>
          </div>
        </div>
      )}
      {picking && <ProductPicker title={activity.thresholdGoodsScope === 'exclude' ? '选择不计入门槛的商品' : '选择计入门槛的商品'}
        maxCount={LIMIT_DISCOUNT_THRESHOLD_MAX} selectedIds={activity.thresholdProductIds}
        onChange={(ids) => update('thresholdProductIds', ids)} onClose={() => setPicking(false)} />}
    </div>
  )
}

function ThresholdAmount({ value, disabled, onChange }: { value: number; disabled?: boolean; onChange: (value: number) => void }) {
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  return <input className="input ld-eligibility__amount" aria-label="消费金额门槛" type="text" inputMode="decimal"
    placeholder="请输入金额" disabled={disabled} value={focused ? text : value || ''}
    onFocus={() => { setText(value ? String(value) : ''); setFocused(true) }} onBlur={() => setFocused(false)}
    onChange={(event) => {
      const next = event.target.value
      if (!/^\d*(\.\d{0,2})?$/.test(next)) return
      setText(next)
      onChange(Number(next) || 0)
    }} />
}

export function LimitDiscountThresholdProducts({ ids, disabled = true, onRemove }: {
  ids: string[]; disabled?: boolean; onRemove?: (id: string) => void
}) {
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const rows = ids.map((id) => products.find((item) => item.id === id) ?? {
    id, name: '商品资料暂不可用', spec: '—', skuId: '—', price: null,
  }).filter((item) => !keyword.trim() || [item.name, item.id, item.skuId, 'code' in item ? item.code : '']
    .some((value) => String(value).toLowerCase().includes(keyword.trim().toLowerCase())))
  const totalPages = Math.max(1, Math.ceil(rows.length / 5))
  const currentPage = Math.min(page, totalPages)
  return <div className="ld-eligibility-products">
    {ids.length > 0 && <input className="input" type="search" aria-label="搜索已选门槛商品" placeholder="搜索已选商品名称、ID、编码"
      value={keyword} onChange={(event) => { setKeyword(event.target.value); setPage(1) }} />}
    <div className="ld-eligibility-products__scroll">
      <table className="table" aria-label="门槛商品明细">
        <thead><tr><th>商品名称</th><th>商品规格</th><th>销售价</th>{!disabled && <th>操作</th>}</tr></thead>
        <tbody>{rows.length === 0 ? <tr><td className="table-empty" colSpan={disabled ? 3 : 4}>{ids.length ? '没有匹配的门槛商品' : '请选择门槛商品，最多 100 个规格'}</td></tr>
          : rows.slice((currentPage - 1) * 5, currentPage * 5).map((product) => <tr key={product.id}>
            <td>{product.name}<small>SPU_ID：{product.id}</small></td>
            <td>{product.spec || '—'}<small>SKU_ID：{product.skuId || '—'}</small></td>
            <td>{product.price === null ? '—' : `¥${product.price}`}</td>
            {!disabled && <td><button type="button" className="link-btn" onClick={() => onRemove?.(product.id)} aria-label={`移除门槛商品 ${product.name}`}>移除</button></td>}
          </tr>)}</tbody>
      </table>
    </div>
    {rows.length > 0 && <SelectedProductPager total={rows.length} pageSize={5} currentPage={currentPage} totalPages={totalPages} onChange={setPage} filtering={Boolean(keyword.trim())} />}
  </div>
}

export function LimitDiscountPaymentFields({ activity, disabled, onChange }: Props) {
  const update = <K extends keyof LimitDiscountActivityForm>(key: K, value: LimitDiscountActivityForm[K]) => onChange({ ...activity, [key]: value })
  const methods = activity.paymentMethodIds ?? []
  const cards = activity.paymentCardIds ?? []
  const hasCard = methods.includes('gift_stored_physical_card')
  return <div className="ld-eligibility" role="group" aria-label="支付方式限制">
    <div className="radio-group">
      {[['unlimited', '不限制'], ['limited', '限制']].map(([value, label]) => <label className="radio" key={value}>
        <input type="radio" name="ld-payment-limit" disabled={disabled} checked={activity.paymentLimitType === value}
          onChange={() => update('paymentLimitType', value as 'unlimited' | 'limited')} />{label}
      </label>)}
    </div>
    <p className="field-hint">限制支付方式时，下单须使用所选支付方式才可享受优惠。</p>
    {activity.paymentLimitType === 'limited' && <div className="ld-eligibility__panel">
      <div className="checkbox-group" role="group" aria-label="允许的支付方式">
        {LIMIT_DISCOUNT_PAYMENT_METHODS.map(({ id, label }) => <label className="checkbox" key={id}>
          <input type="checkbox" disabled={disabled} checked={methods.includes(id)}
            onChange={(event) => update('paymentMethodIds', event.target.checked ? [...methods, id] : methods.filter((item) => item !== id))} />{label}
        </label>)}
      </div>
      <p className="field-hint">可多选，至少选择一种支付方式。</p>
      {hasCard && <div className="ld-eligibility__section">
        <div className="ld-eligibility__label">指定实体卡</div>
        <PhysicalCardTemplateField ids={cards} onChange={disabled ? undefined : (ids) => update('paymentCardIds', ids)} />
      </div>}
    </div>}
  </div>
}
