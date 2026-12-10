import { useMemo, useState } from 'react'
import { ParticipationActivityPicker } from '../components/ParticipationActivityPicker'
import type { LimitDiscountActivityForm } from '../types'
import { discountParticipationSamples, downloadDiscountRecords, money, summarizeDiscountRecords } from '../utils/limitDiscountParticipation'

interface LimitDiscountParticipationRecordsProps {
  activities: LimitDiscountActivityForm[]
  initialActivityId?: string
  backLabel?: string
  onBack: () => void
}

const PAGE_SIZE = 5
const defaults = { keyword: '', store: '', start: '', end: '', status: '' }

export function LimitDiscountParticipationRecords({ activities, initialActivityId, backLabel = '返回列表', onBack }: LimitDiscountParticipationRecordsProps) {
  const [ids, setIds] = useState(initialActivityId ? [initialActivityId] : [])
  const [filters, setFilters] = useState(defaults)
  const [picker, setPicker] = useState(false)
  const [summary, setSummary] = useState(false)
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState('')
  const [samples] = useState(discountParticipationSamples)
  const names = useMemo(() => new Map(activities.map(a => [a.id, a.name || '未命名活动'])), [activities])
  const visible = samples.filter(row => names.has(row.activityId))
  const counts = new Map(summarizeDiscountRecords(visible).map(row => [row.activityId, row.count]))
  const stores = new Map(visible.map(row => [row.storeId, row.storeName]))
  const keyword = filters.keyword.trim().toLowerCase()
  const invalidRange = Boolean(filters.end && filters.start > filters.end)
  const rows = visible.filter(row => {
    const day = row.time.slice(0, 10)
    return (!ids.length || ids.includes(row.activityId))
      && (!keyword || [row.orderNo, row.pickup, row.phone, names.get(row.activityId), row.activityId]
        .some(value => value?.toLowerCase().includes(keyword)))
      && (!filters.store || row.storeId === filters.store)
      && (!filters.start || day >= filters.start) && (!filters.end || day <= filters.end)
      && (!filters.status || row.status === filters.status)
  })
  const groups = summarizeDiscountRecords(rows)
  const total = summary ? groups.length : rows.length
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const offset = (Math.min(page, pages) - 1) * PAGE_SIZE

  function update(patch: Partial<typeof defaults>) {
    setFilters({ ...filters, ...patch })
    setNotice('')
    setPage(1)
  }
  function select(next: string[]) {
    setIds(next)
    setPicker(false)
    update({})
  }
  function exportRows() {
    if (!rows.length) return setNotice('当前筛选条件下无可导出记录')
    try {
      downloadDiscountRecords(rows, names)
      setNotice('已发起下载，共 ' + rows.length + ' 条参与明细')
    } catch {
      setNotice('下载失败，请重试')
    }
  }
  const activity = (id: string) => <div className="record-activity">{names.get(id) || '未命名活动'}<small>{id}</small></div>

  return (
    <div className="page-card page-card--list promo-list discount-records">
      <header className="list-page-header list-page-header--compact">
        <div className="promo-title-group">
          <button type="button" className="link-btn" onClick={onBack}>← {backLabel}</button>
          <h1 className="list-page-header__title">限时折扣参与记录</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={exportRows}>导出明细（{rows.length}）</button>
      </header>
      <div className="record-filters">
        <button type="button" className="btn btn--default" onClick={() => setPicker(true)}>选择活动</button>
        <span>{!ids.length ? '全部活动' : ids.length === 1 ? names.get(ids[0]) || ids[0] : '已选 ' + ids.length + ' 个活动'}</span>
        {ids.length > 0 && <button type="button" className="link-btn" onClick={() => select([])}>查看全部</button>}
        <span className="text-secondary">仅含预置示例订单，导出包含筛选命中的所有页</span>
      </div>
      <div className="record-filters">
        <input className="input" aria-label="搜索参与记录" placeholder="订单号 / 手机号 / 取餐号 / 活动" value={filters.keyword}
          onChange={e => update({ keyword: e.target.value })} />
        <select className="input" aria-label="参与门店" value={filters.store} onChange={e => update({ store: e.target.value })}>
          <option value="">全部门店</option>
          {Array.from(stores, ([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <label>参与时间 <input type="date" className="input" aria-label="参与开始日期" value={filters.start}
          max={filters.end || undefined} onChange={e => update({ start: e.target.value })} /></label>
        <span>至</span>
        <input type="date" className="input" aria-label="参与结束日期" value={filters.end}
          min={filters.start || undefined} onChange={e => update({ end: e.target.value })} />
        <button type="button" className="btn btn--default" onClick={() => update(defaults)}>重置筛选</button>
      </div>
      {invalidRange && <div className="form-error" role="alert">结束日期不能早于开始日期</div>}
      {notice && <p role="status" className="field-hint">{notice}</p>}
      <div className="participation-toolbar">
        <div className="status-tabs">
          {['', '已支付', '已退款'].map(status => <button type="button" key={status} aria-pressed={filters.status === status}
            className={'status-tab' + (filters.status === status ? ' is-active' : '')} onClick={() => update({ status })}>{status || '全部状态'}</button>)}
        </div>
        <div className="participation-view-switch">
          {['参与明细', '按活动汇总'].map((name, i) => <button key={name} type="button" aria-pressed={summary === !!i}
            className={'participation-view-switch__item' + (summary === !!i ? ' is-active' : '')}
            onClick={() => { setSummary(!!i); setPage(1) }}>{name}</button>)}
        </div>
      </div>
      <div className="participation-stats">
        <span>参与记录 <strong>{rows.length}</strong> 条</span>
        <span>涉及活动 <strong>{groups.length}</strong> 个</span>
        <span>参与用户 <strong>{new Set(rows.map(row => row.userId)).size}</strong> 人</span>
        <span>优惠总额 <strong>¥{money(groups.reduce((sum, row) => sum + row.cents, 0))}</strong>（含退款订单）</span>
      </div>
      {total === 0 ? <div className="table-empty-state">
        <p className="table-empty-state__title">暂无参与记录</p>
        <p className="table-empty-state__desc">请调整活动范围或筛选条件</p>
        <button type="button" className="btn btn--default" onClick={() => update(defaults)}>清空筛选</button>
      </div> : <div className="table-wrap" tabIndex={0} role="region" aria-label="限时折扣参与记录">
        {summary ? <table className="table">
          <thead><tr><th>所属活动</th><th>参与人次</th><th>参与用户数</th><th>优惠总额</th><th>已退款笔数</th><th>最近参与时间</th><th>操作</th></tr></thead>
          <tbody>{groups.slice(offset, offset + PAGE_SIZE).map(row => <tr key={row.activityId}>
            <td>{activity(row.activityId)}</td><td>{row.count}</td><td>{row.users}</td><td>¥{money(row.cents)}</td>
            <td>{row.refunds}</td><td>{row.last}</td><td><button type="button" className="link-btn"
              onClick={() => { select([row.activityId]); setSummary(false) }}>查看明细</button></td>
          </tr>)}</tbody>
        </table> : <table className="table">
          <thead><tr><th>所属活动</th><th>参与时间</th><th>订单号</th><th>取餐号</th><th>用户手机号</th><th>参与门店</th><th>业务类型</th><th>优惠金额</th><th>支付状态</th></tr></thead>
          <tbody>{rows.slice(offset, offset + PAGE_SIZE).map(row => <tr key={row.orderNo}>
            <td>{activity(row.activityId)}</td><td>{row.time}</td><td>{row.orderNo}</td><td>{row.pickup}</td>
            <td>{row.phone}</td><td>{row.storeName}</td><td>{row.scene}</td><td>¥{money(row.cents)}</td><td>{row.status}</td>
          </tr>)}</tbody>
        </table>}
      </div>}
      <div className="pagination pagination--full">
        <span>共 {total} 条</span>
        {pages > 1 && <div className="pagination__pages">
          <button type="button" className="page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
          <span>{page} / {pages}</span>
          <button type="button" className="page-btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>下一页</button>
        </div>}
      </div>
      {picker && <ParticipationActivityPicker activities={activities} selectedIds={ids} recordCounts={counts}
        onClose={() => setPicker(false)} onConfirm={select} />}
    </div>
  )
}
