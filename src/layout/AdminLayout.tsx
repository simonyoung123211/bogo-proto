import { useState, type ReactNode } from 'react'

interface AdminLayoutProps {
  children: ReactNode
  breadcrumbs?: string[]
  activeKey?: string
  onNavigate?: (key: string) => void
  inboxUnread?: number
  onOpenInbox?: () => void
}

type MenuItem = {
  id: string
  label: string
  icon: string
  navKey?: string
  children?: { id: string; label: string; navKey?: string }[]
}

const sidebarMenus: MenuItem[] = [
  {
    id: 'activities',
    label: '营销活动',
    icon: 'activity',
    children: [
      { id: 'bogo', label: '买1送1', navKey: 'bogo' },
      { id: 'half-item', label: '第2件半价', navKey: 'half_item' },
      { id: 'bundle-price', label: '一口价', navKey: 'bundle_price' },
      { id: 'limit-discount', label: '限时折扣', navKey: 'limit_discount' },
      { id: 'full-reduction', label: '满减/折', navKey: 'full_reduction' },
      { id: 'delivery-fee', label: '减配送费', navKey: 'delivery_fee' },
      { id: 'member-price', label: '会员价', navKey: 'member_price' },
      { id: 'stored-value-pay', label: '储值支付优惠', navKey: 'stored_value_pay' },
      { id: 'enterprise-discount', label: '企业员工折扣', navKey: 'enterprise_discount' },
    ],
  },
  {
    id: 'member',
    label: '会员管理',
    icon: 'member',
    children: [
      { id: 'paid-member-card', label: '付费权益卡', navKey: 'paid_member_card' },
      { id: 'paid-member-price', label: '付费会员价', navKey: 'paid_member_price' },
      { id: 'consumption-privilege', label: '消费特权', navKey: 'consumption_privilege' },
    ],
  },
  {
    id: 'orders',
    label: '订单管理',
    icon: 'order',
    children: [{ id: 'order-list', label: '订单查询', navKey: 'orders' }],
  },

]

export function AdminLayout({
  children,
  breadcrumbs = ['营销管理', '买一送一'],
  activeKey = 'bogo',
  onNavigate,
  inboxUnread = 0,
  onOpenInbox,
}: AdminLayoutProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    activities: true,
    member: true,
    orders: true,

  })

  const [compact, setCompact] = useState<boolean | null>(null)
  const [query, setQuery] = useState('')
  const order = activeKey === 'orders'
  const matches = sidebarMenus.map(group => ({
    ...group, children: group.children?.filter(item => (group.label + item.label).includes(query.trim())),
  })).filter(group => group.children?.length)
  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="admin" data-sidebar={query ? "open" : compact === null ? "auto" : compact ? "compact" : "open"}>
      <header className="admin-header">
        <div className="admin-header__left">
          <div className="admin-header__brand">
            <span className="admin-header__brand-dot" aria-hidden />
            <span className="admin-header__logo">企迈 · 餐饮 2.0</span>
          </div>
          <nav className="admin-header__nav" aria-label="一级模块">
            <button type="button" className={'admin-header__nav-item' + (!order ? ' is-active' : '')}
              onClick={() => { if (order) onNavigate?.('bogo') }}>会员与营销</button>
            <button type="button" className={'admin-header__nav-item' + (order ? ' is-active' : '')}
              onClick={() => { if (!order) onNavigate?.('orders') }}>订单与评价</button>
          </nav>
        </div>
        <div className="admin-header__right">
          <div className="admin-header__search-wrap">
            <IconSearch />
            <input className="admin-header__search" type="search" aria-label="搜索菜单" placeholder="搜索菜单" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
              if (e.key === "Enter" && query.trim() && matches[0]?.children?.[0]?.navKey) {
                onNavigate?.(matches[0].children[0].navKey)
                setQuery("")
              }
            }} />
          </div>
          <button
            type="button"
            className="admin-header__icon-btn"
            aria-label="站内信"
            onClick={onOpenInbox}
          >
            <IconBell />
            {inboxUnread > 0 && <span className="admin-header__badge">{inboxUnread > 99 ? '99+' : inboxUnread}</span>}
          </button>
          <div className="admin-header__user">
            <span className="admin-header__avatar">YYJ</span>
          </div>
        </div>
      </header>

      <div className="admin-body">
        <aside className="admin-sidebar">
          <div className="admin-sidebar__head">
            <span>{order ? '订单与评价' : '会员与营销'}</span>
            <button type="button" className="rail-toggle" aria-label="展开或收起侧栏" title="展开或收起侧栏"
              onClick={e => { setQuery(''); setCompact((e.currentTarget.closest('aside')?.clientWidth ?? 190) > 80) }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"><rect x="1" y="2" width="14" height="12" rx="2"/><path d="M6 2v12M3 5h1M3 8h1"/></svg>
            </button>
          </div>
          <nav className="admin-sidebar__nav" aria-label="营销管理菜单">
            {!matches.length && <p className="field-hint">未找到相关菜单</p>}
            {matches.map((item) => {
              const hasChildren = Boolean(item.children?.length)
              const isOpen = !!query || expanded[item.id]
              const hasActiveChild = item.children?.some((c) => c.navKey && c.navKey === activeKey)

              return (
                <div key={item.id} className="admin-sidebar__group">
                  <button
                    type="button"
                    className={`admin-sidebar__item ${hasChildren ? 'has-children' : ''} ${hasActiveChild ? 'is-parent-active' : ''}`}
                    title={item.label} aria-label={item.label} aria-expanded={isOpen}
                    onClick={e => {
                      if ((e.currentTarget.closest("aside")?.clientWidth ?? 190) < 80) {
                        setCompact(false)
                        setExpanded(prev => ({ ...prev, [item.id]: true }))
                      } else if (!query) toggleExpand(item.id)
                    }}
                  >
                    <MenuIcon name={item.icon} />
                    <span className="admin-sidebar__label">{item.label}</span>
                    {hasChildren && (
                      <span className={`admin-sidebar__chevron ${isOpen ? 'is-open' : ''}`}>
                        <IconChevronDown />
                      </span>
                    )}
                  </button>
                  {hasChildren && isOpen && (
                    <div className="admin-sidebar__sub">
                      {item.children!.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          className={`admin-sidebar__sub-item ${child.navKey && child.navKey === activeKey ? 'is-active' : ''}`}
                          aria-current={activeKey === child.navKey ? "page" : undefined}
                          onClick={() => { setQuery(""); if (child.navKey) onNavigate?.(child.navKey) }}
                        >
                          {child.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
        </aside>

        <main className="admin-main" onScroll={e => e.currentTarget.classList.toggle("is-scrolled", e.currentTarget.scrollTop > 118)}>
          <div className="admin-breadcrumb">
            <span className="demo-caption">演示环境 · 模拟数据</span>
            {breadcrumbs.map((b, i) => (
              <span key={i}>
                {i > 0 && <span className="admin-breadcrumb__sep">/</span>}
                {b === '营销管理' ? '会员与营销' : b}
              </span>
            ))}
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}

function MenuIcon({ name }: { name: string }) {
  const icons: Record<string, ReactNode> = {
    activity: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="2" y="3" width="12" height="10" rx="1.5" />
        <path d="M5 7h6M5 10h4" />
      </svg>
    ),
    member: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="8" cy="6" r="2.4" />
        <path d="M3.5 13c0-2.2 2-3.6 4.5-3.6s4.5 1.4 4.5 3.6" />
      </svg>
    ),
    order: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="3" y="2" width="10" height="12" rx="1.5" />
        <path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h3" />
      </svg>
    ),
  }
  return <span className="admin-sidebar__icon">{icons[name]}</span>
}

function IconSearch() {
  return (
    <svg className="admin-header__search-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="7" cy="7" r="4.5" /><path d="M11 11l3 3" />
    </svg>
  )
}


function IconBell() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M4 6a4 4 0 018 0v3l1 2H3l1-2V6z" /><path d="M7 13a1.5 1.5 0 003 0" />
    </svg>
  )
}


function IconChevronDown() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3 4.5l3 3 3-3" />
    </svg>
  )
}
