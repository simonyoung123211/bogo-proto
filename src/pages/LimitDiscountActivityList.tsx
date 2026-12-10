import { useListContext } from '../utils/useListContext'
import { ActivityListTable } from '../components/ActivityListTable'
import { RowActionMenu } from '../components/RowActionMenu'
import { useActivityListClock } from '../utils/activityListTime'
import { ActivityListSearchPanel } from '../components/ActivityListSearchPanel'
import { createAdvancedSearchChips } from '../utils/activitySearchChips'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SetStateAction } from 'react'
import { ActivityOperationLogModal } from '../components/ActivityOperationLogModal'
import { ActivityPerspectivePicker } from '../components/ActivityPerspectivePicker'
import { PauseConfirmModal, PauseDemoGroup, ResumeConfirmModal } from '../components/ActivityPauseControls'
import { LIMIT_DISCOUNT_PERSPECTIVES, canManageLimitDiscountActivity } from '../mockActivityPerspectives'
import { LIMIT_DISCOUNT_CHANNELS } from '../mockLimitDiscountData'
import { MORE_STATUS_TABS, PAUSE_OVERDUE_MINUTES, PRIMARY_STATUS_TABS, STATUS_LABELS } from '../mockData'
import type { ActivityPerspective, ActivityStatus, LimitDiscountActivityForm, LimitDiscountListFilters } from '../types'
import { canPause, canResume, countOverduePaused, isExpired, resolveResumeStatus } from '../utils/activityPause'
import {
  canEditLimitDiscount,
  countActivitiesByStatus,
  formatRuleSummary,
  goodsScopeLabel,
  matchesFilters,
  participantLabel,
  storeModeLabel,
} from '../utils/limitDiscountActivity'
import { hasSpecifiedDiscountAreas } from '../utils/limitDiscountScope'

interface LimitDiscountActivityListProps {
  activities: LimitDiscountActivityForm[]
  perspective: ActivityPerspective
  onPerspectiveChange: (perspective: ActivityPerspective) => void
  onCreate: () => void
  onView: (id: string) => void
  onViewParticipation: (id: string) => void
  onViewAllParticipation: () => void
  onEdit: (id: string) => void
  onCopy: (id: string) => void
  onPublish: (id: string) => void
  onPause: (id: string) => void
  onResume: (id: string) => void
  onDemoSetPausedMinutes: (id: string, minutes: number) => void
  onVoid: (id: string) => void
  onDelete: (id: string) => void
  onToast?: (message: string) => void
}

const EMPTY_FILTERS: LimitDiscountListFilters = {
  keyword: '',
  productName: '',
  productId: '',
  status: 'all',
  startDate: '',
  endDate: '',
}
const PAGE_SIZE = 10

export function LimitDiscountActivityList(props: LimitDiscountActivityListProps) {
  const { activities, perspective, onPerspectiveChange, onCreate, onView, onViewParticipation, onViewAllParticipation, onEdit, onCopy, onPublish, onPause, onResume, onDemoSetPausedMinutes, onVoid, onDelete, onToast } = props
  const { filters, setFilters: setFilterState, page, setPage } = useListContext<LimitDiscountListFilters>('LimitDiscount' + perspective.id, EMPTY_FILTERS)
  const [pauseTarget, setPauseTarget] = useState<LimitDiscountActivityForm | null>(null)
  const [resumeTarget, setResumeTarget] = useState<LimitDiscountActivityForm | null>(null)
  const [voidTarget, setVoidTarget] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const closeMenu = useCallback(() => setOpenMenuId(null), [])
  const [statusMoreOpen, setStatusMoreOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [logTarget, setLogTarget] = useState<LimitDiscountActivityForm | null>(null)
  const now = useActivityListClock(activities)

  function setFilters(next: SetStateAction<LimitDiscountListFilters>) {
    setFilterState(next)
    closeMenu()
  }

  const filtered = useMemo(() => activities.filter((activity) => matchesFilters(activity, filters)), [activities, filters])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const statusCounts = useMemo(() => countActivitiesByStatus(activities, filters), [activities, filters])
  const overdueCount = countOverduePaused(activities, now)
  const isMoreStatusActive = MORE_STATUS_TABS.includes(filters.status as ActivityStatus)

  const canPublish = (status: ActivityStatus) => ['draft', 'pending'].includes(status)
  const canVoid = (status: ActivityStatus) => ['pending', 'not_started', 'in_progress', 'paused'].includes(status)
  const canDelete = (status: ActivityStatus) => status === 'draft'

  if (activities.length === 0) {
    return (
      <div className="page-card page-card--list promo-list">
        <div className="table-empty-state" style={{ padding: '48px 24px' }}>
          <p className="table-empty-state__title">还没有创建过限时折扣活动</p>
          <p className="table-empty-state__desc">限时折扣用来对单品打折、减价或设特惠价，在指定时间段和门店范围内生效，顾客下单时自动抵扣，无需领券。适合清库存、拉新品、错峰促销。</p>
          <button type="button" className="btn btn--primary" onClick={onCreate}>去新建</button>
        </div>
      </div>
    )
  }

  return (
    <div className="page-card page-card--list promo-list">
      {overdueCount > 0 && (
        <div className="alert-banner alert-banner--danger">
          <span>有 {overdueCount} 个限时折扣活动暂停超过 {PAUSE_OVERDUE_MINUTES} 分钟未恢复，顾客暂时无法参与</span>
          <button type="button" className="link-btn" onClick={() => setFilters((f) => ({ ...f, status: 'paused' }))}>查看这些活动</button>
        </div>
      )}
      <header className="list-page-header list-page-header--compact limit-discount-list-header">
        <div className="promo-title-group"><h1 className="list-page-header__title">限时折扣</h1><button type="button" className="promo-help" aria-expanded={helpOpen} onClick={() => setHelpOpen(!helpOpen)}>玩法说明 ⓘ</button></div>
        <div className="list-page-header__actions">
          <ActivityPerspectivePicker
            options={LIMIT_DISCOUNT_PERSPECTIVES}
            value={perspective}
            onChange={(nextPerspective) => {
              setOpenMenuId(null)
              onPerspectiveChange(nextPerspective)
            }}
          />
          <button type="button" className="btn btn--default" onClick={onViewAllParticipation}>参与记录</button>
          <button type="button" className="btn btn--primary" onClick={onCreate}>新建活动</button>
        </div>
      </header>
      {helpOpen && <div className="list-info-banner">在「商品与优惠」设置折扣、减价或特惠价。全部商品共用一套优惠，指定商品可逐个设置。库存留空不限量，特价高于门店售价时按门店售价执行。开启件数限制后，可优先优惠高价或低价商品。</div>}
      <div className="list-chrome">
        <ActivityListSearchPanel
          values={filters}
          resultCount={filtered.length}
          onChange={(field, value) => setFilters((current) => ({ ...current, [field]: value }))}
          onReset={() => setFilters(EMPTY_FILTERS)}
          advancedFilters={createAdvancedSearchChips(filters, EMPTY_FILTERS, [{ key: 'startDate', label: '开始日期' }, { key: 'endDate', label: '结束日期' }], (patch) => setFilters((current) => ({ ...current, ...patch })))}
          advancedFields={<>
            <div className="filter-item activity-search-panel__dates">
              <label>活动时间</label>
              <div className="date-range">
                <input aria-label="活动开始日期" type="date" className="input input--filter" value={filters.startDate} onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))} />
                <span>至</span>
                <input aria-label="活动结束日期" type="date" className="input input--filter" value={filters.endDate} onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))} />
              </div>
            </div>
          </>}
        />
        <div className="status-tabs status-tabs--pill">
          {PRIMARY_STATUS_TABS.map((status) => (
            <button key={status} type="button" aria-pressed={filters.status === status} className={`status-tab ${filters.status === status ? 'is-active' : ''}`} onClick={() => setFilters((f) => ({ ...f, status }))}>
              {STATUS_LABELS[status]}<span className="status-tab__count">{statusCounts[status] ?? 0}</span>
            </button>
          ))}
          <StatusMoreMenu open={statusMoreOpen} active={isMoreStatusActive} activeLabel={isMoreStatusActive ? STATUS_LABELS[filters.status] : '更多状态'} activeCount={isMoreStatusActive ? statusCounts[filters.status] : undefined} onToggle={() => setStatusMoreOpen((v) => !v)} onClose={() => setStatusMoreOpen(false)}>
            {MORE_STATUS_TABS.map((status) => (
              <button key={status} type="button" className={filters.status === status ? 'is-active' : ''} onClick={() => { setFilters((f) => ({ ...f, status })); setStatusMoreOpen(false) }}>
                {STATUS_LABELS[status]}<span className="status-more-menu__count">{statusCounts[status] ?? 0}</span>
              </button>
            ))}
          </StatusMoreMenu>
        </div>
      </div>
      <ActivityListTable
        hasActivities={activities.length > 0}
        onReset={() => setFilters(EMPTY_FILTERS)}
        activities={pageRows}
        now={now}
        onToast={onToast}
        onRowClick={onView}
        channelOptions={LIMIT_DISCOUNT_CHANNELS}
        empty={(
          <div className="table-empty-state"><p className="table-empty-state__title">暂无活动</p><p className="table-empty-state__desc">调整筛选条件，或新建一个限时折扣活动</p></div>
        )}
        renderFields={(activity) => {
          const canManage = canManageLimitDiscountActivity(activity, perspective)
          return {
            summary: formatRuleSummary(activity),
            products: goodsScopeLabel(activity),
            stores: (
              <>
                <div>{storeModeLabel(activity)}</div>
                {hasSpecifiedDiscountAreas(activity) && <div className="text-secondary">指定点餐区域</div>}
              </>
            ),
            audience: participantLabel(activity),
            actions: (
              <>
                <button type="button" className="table-actions__view" onClick={() => onView(activity.id)}>查看</button>
                <RowActionMenu open={openMenuId === activity.id} onToggle={() => setOpenMenuId((id) => id === activity.id ? null : activity.id)} onClose={closeMenu}>
                  {canManage && canEditLimitDiscount(activity.status) && <button type="button" onClick={() => { onEdit(activity.id); setOpenMenuId(null) }}>编辑</button>}
                  <button type="button" onClick={() => { onViewParticipation(activity.id); setOpenMenuId(null) }}>参与记录</button>
                  <button type="button" onClick={() => { onCopy(activity.id); setOpenMenuId(null) }}>复制</button>
                  {canManage && canPublish(activity.status) && <button type="button" onClick={() => { onPublish(activity.id); setOpenMenuId(null) }}>发布</button>}
                  <button type="button" onClick={() => { onToast?.('演示环境暂不展示活动效果'); setOpenMenuId(null) }}>活动效果</button>
                  {canManage && canPause(activity.status) && <button type="button" onClick={() => { if (isExpired(activity, now)) onToast?.('该活动已过结束时间，无需暂停'); else setPauseTarget(activity); setOpenMenuId(null) }}>暂停</button>}
                  {canManage && canResume(activity.status) && <button type="button" onClick={() => { setResumeTarget(activity); setOpenMenuId(null) }}>启用</button>}
                  {canManage && activity.status === 'paused' && <PauseDemoGroup onPick={(minutes) => { onDemoSetPausedMinutes(activity.id, minutes); setOpenMenuId(null) }} />}
                  <button type="button" onClick={() => { setLogTarget(activity); setOpenMenuId(null) }}>操作日志（{activity.operationLogs?.length ?? 0}）</button>
                  {canManage && canVoid(activity.status) && <button type="button" className="is-danger" onClick={() => { setVoidTarget(activity.id); setOpenMenuId(null) }}>作废</button>}
                  {canManage && canDelete(activity.status) && <button type="button" className="is-danger" onClick={() => { setDeleteTarget(activity.id); setOpenMenuId(null) }}>删除</button>}
                </RowActionMenu>
              </>
            ),
          }
        }}
      />
      <div className="pagination pagination--full">
        <span>共 {filtered.length} 条</span>
        {filtered.length > PAGE_SIZE && (
          <div className="pagination__pages">
            <button type="button" className="page-btn" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>上一页</button>
            <span className="page-indicator">{currentPage} / {totalPages}</span>
            <button type="button" className="page-btn" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>下一页</button>
          </div>
        )}
      </div>
      {pauseTarget && <PauseConfirmModal impact="顾客暂时无法享受本活动的限时折扣" onCancel={() => setPauseTarget(null)} onConfirm={() => { onPause(pauseTarget.id); setPauseTarget(null) }} />}
      {resumeTarget && <ResumeConfirmModal effect="顾客可立即重新享受本活动的限时折扣" willEnd={resolveResumeStatus(resumeTarget, now) === 'ended'} onCancel={() => setResumeTarget(null)} onConfirm={() => { onResume(resumeTarget.id); setResumeTarget(null) }} />}
      {voidTarget && <Confirm title="是否确认作废活动？" body="作废后活动将不可恢复。" danger onCancel={() => setVoidTarget(null)} onConfirm={() => { onVoid(voidTarget); setVoidTarget(null) }} />}
      {deleteTarget && <Confirm title="是否确认删除活动？" body="删除后草稿将不可恢复。" danger onCancel={() => setDeleteTarget(null)} onConfirm={() => { onDelete(deleteTarget); setDeleteTarget(null) }} />}
      {logTarget && <ActivityOperationLogModal activity={logTarget as never} onClose={() => setLogTarget(null)} />}
    </div>
  )
}

function Confirm({ title, body, danger, onCancel, onConfirm }: { title: string; body: string; danger?: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal modal--sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal__header"><h3>{title}</h3></div>
        <div className="modal__body">{body}</div>
        <div className="modal__footer">
          <button type="button" className="btn btn--default" onClick={onCancel}>取消</button>
          <button type="button" className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`} onClick={onConfirm}>确认</button>
        </div>
      </div>
    </div>
  )
}

function StatusMoreMenu({ open, active, activeLabel, activeCount, onToggle, onClose, children }: { open: boolean; active: boolean; activeLabel: string; activeCount?: number; onToggle: () => void; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const handleClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open, onClose])
  return (
    <div className="status-more-menu" ref={ref}>
      <button type="button" className={`status-tab status-tab--more ${active ? 'is-active' : ''}`} onClick={onToggle}>{activeLabel}{activeCount !== undefined && <span className="status-tab__count">{activeCount}</span>}</button>
      {open && <div className="status-more-menu__dropdown">{children}</div>}
    </div>
  )
}
