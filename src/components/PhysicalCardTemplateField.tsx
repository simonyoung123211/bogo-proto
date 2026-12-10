import { useEffect, useMemo, useRef, useState } from 'react'
import { DISCOUNT_CARD_TEMPLATES } from '../mockLimitDiscountData'
import { matchCardTemplateList, savedCardTemplate } from '../utils/limitDiscountEligibility'
import { AreaBatchCheckbox } from './LimitDiscountAreaPicker'
import { LimitDiscountRuleDialog } from './LimitDiscountRuleDialog'
import { SelectedProductPager } from './SelectedProductTools'

interface Props {
  ids: string[]
  onChange?: (ids: string[]) => void
}

const PAGE_SIZE = 20

export function PhysicalCardTemplateField({ ids, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const preview = ids.slice(0, 2).map(id => savedCardTemplate(id).label).join('、')
  return (
    <div className="ld-card-scope">
      <div className="ld-card-scope__summary">
        <span>{ids.length ? `已指定 ${ids.length} 个模板` : '任意实体卡均可使用'}</span>
        {preview && <small>{preview}{ids.length > 2 ? ' 等' : ''}</small>}
      </div>
      {(onChange || ids.length > 0) && <button type="button" className={onChange ? 'btn btn--default btn--sm' : 'link-btn'}
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {onChange ? (ids.length ? '更改模板' : '选择卡模板') : '查看名单'}
      </button>}
      {open && <CardTemplatePicker ids={ids} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  )
}

function CardTemplatePicker({ ids, onChange, onClose }: Props & { onClose: () => void }) {
  const [draft, setDraft] = useState(() => new Set(ids))
  const [scope, setScope] = useState<'all' | 'selected'>(ids.length || !onChange ? 'selected' : 'all')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pasting, setPasting] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [notice, setNotice] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const editable = Boolean(onChange)
  const rows = useMemo(() => {
    const catalog = scope === 'selected' ? Array.from(draft, savedCardTemplate) : DISCOUNT_CARD_TEMPLATES
    const terms = keyword.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.length) return catalog
    return catalog.filter(({ id, label }) => {
      const text = `${label} ${id}`.toLowerCase()
      return terms.every(term => text.includes(term))
    })
  }, [scope, keyword, draft])
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const pageChecks = pageRows.filter(card => draft.has(card.id)).length
  const allMatchedSelected = rows.length > 0 && rows.every(card => draft.has(card.id))
  const matched = useMemo(() => matchCardTemplateList(pasteText), [pasteText])
  const toAdd = matched.ids.filter(id => !draft.has(id))
  const isSearch = Boolean(keyword.trim())

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0
  }, [currentPage, keyword, scope, pasting])

  function select(cardIds: string[], checked: boolean) {
    setNotice('')
    setDraft(previous => {
      const next = new Set(previous)
      for (const id of cardIds) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  function showList(nextScope: typeof scope) {
    setPasting(false)
    setPasteText('')
    setScope(nextScope)
    setKeyword('')
    setPage(1)
    setNotice('')
  }

  function addMatched() {
    if (!toAdd.length) return
    select(toAdd, true)
    if (matched.issues.size) setPasteText([...matched.issues.keys()].join('\n'))
    else showList('selected')
    setNotice(`已添加 ${toAdd.length} 个模板`)
  }

  const footer = (
    <>
      <div className="ld-card-picker__status" role="status">
        <strong>{draft.size ? `已选 ${draft.size} 个模板` : '任意实体卡'}</strong>
        {notice ? <span>{notice}</span> : editable && <span>{draft.size ? '仅所选模板可使用' : '留空确认后，任意实体卡均可使用'}</span>}
      </div>
      {pasting ? <>
        <button type="button" className="btn btn--default" onClick={() => showList(scope)}>返回列表</button>
        <button type="button" className="btn btn--primary" disabled={!toAdd.length} onClick={addMatched}>添加 {toAdd.length} 个匹配模板</button>
      </> : <>
        <button type="button" className="btn btn--default" onClick={onClose}>{editable ? '取消' : '关闭'}</button>
        {onChange && <button type="button" className="btn btn--primary" onClick={() => { onChange([...draft]); onClose() }}>
          {draft.size || !ids.length ? '确认选择' : '确认使用任意实体卡'}
        </button>}
      </>}
    </>
  )

  return (
    <LimitDiscountRuleDialog className="ld-card-picker" initialFocusRef={searchRef} title={editable ? '选择实体卡模板' : '已指定的实体卡模板'}
      description="品牌实体卡模板库（模拟数据）" footer={footer} onClose={onClose}>
      {pasting ? (
        <div className="ld-card-import">
          <label htmlFor="ld-card-paste">粘贴模板名单</label>
          <p id="ld-card-paste-hint">从表格复制模板 ID 或完整名称，支持换行、逗号和制表符分隔。重复模板自动合并。</p>
          <textarea id="ld-card-paste" autoFocus aria-describedby="ld-card-paste-hint" className="textarea"
            placeholder={'例如每行一个模板 ID\nLK-0001\nLK-0002'} value={pasteText}
            onChange={event => { setPasteText(event.target.value); setNotice('') }} />
          {pasteText.trim() && <div className="ld-card-import__result" aria-live="polite">
            <strong>可添加 {toAdd.length} 个</strong>
            <span>已在名单中 {matched.ids.length - toAdd.length} 个</span>
            {matched.issues.size > 0 && <details className="ld-card-import__issues" open>
              <summary>{matched.issues.size} 项待核对</summary>
              <div>{Array.from(matched.issues, ([entry, reason]) => `${entry} · ${reason}`).join('\n')}</div>
            </details>}
          </div>}
        </div>
      ) : (
        <>
          {editable && <div className="ld-card-picker__tools">
            <div className="ld-card-picker__switch" role="group" aria-label="模板列表范围">
              <button type="button" aria-pressed={scope === 'all'} onClick={() => { if (scope !== 'all') showList('all') }}>全部模板 <span>{DISCOUNT_CARD_TEMPLATES.length}</span></button>
              <button type="button" aria-pressed={scope === 'selected'} onClick={() => { if (scope !== 'selected') showList('selected') }}>已选模板 <span>{draft.size}</span></button>
            </div>
            <button type="button" className="btn btn--default btn--sm" onClick={() => { setNotice(''); setPasting(true) }}>粘贴名单</button>
          </div>}
          <input ref={searchRef} type="search" autoFocus aria-label="搜索实体卡模板" className="input ld-card-picker__search"
            placeholder="搜索模板名称或 ID" value={keyword} onChange={event => { setKeyword(event.target.value); setPage(1); setNotice('') }} />
          <div className="ld-card-picker__matches">
            <span>{isSearch ? '匹配' : '共'} <strong>{rows.length}</strong> 个模板</span>
            {editable && rows.length > 0 && (scope === 'all'
              ? <button type="button" className="link-btn" disabled={allMatchedSelected}
                  onClick={() => select(rows.map(card => card.id), true)}>
                  {allMatchedSelected ? '已全部选中' : isSearch ? `选择全部 ${rows.length} 个匹配模板` : `选择全部 ${rows.length} 个模板`}
                </button>
              : <button type="button" className="link-btn" onClick={() => select(rows.map(card => card.id), false)}>
                  {isSearch ? `移除 ${rows.length} 个匹配模板` : '清空已选'}
                </button>)}
          </div>
          <div ref={listRef} className="ld-card-picker__list">
            <table className="table" aria-label="实体卡模板列表">
              <thead><tr>
                {editable && <th className="ld-card-picker__check"><label className="checkbox" title="选择或取消本页">
                  <AreaBatchCheckbox label="选择本页模板" total={pageRows.length} selected={pageChecks}
                    onChange={checked => select(pageRows.map(card => card.id), checked)} />本页
                </label></th>}
                <th scope="col">模板名称</th><th scope="col">模板 ID</th>
              </tr></thead>
              <tbody>{pageRows.map(card => <tr key={card.id} className={editable && draft.has(card.id) ? 'is-picked' : undefined}>
                {editable && <td className="ld-card-picker__check"><label className="checkbox">
                  <input type="checkbox" id={`ld-card-${card.id}`} aria-label={card.label} checked={draft.has(card.id)}
                    onChange={event => select([card.id], event.target.checked)} />
                </label></td>}
                <td>{editable ? <label htmlFor={`ld-card-${card.id}`}>{card.label}</label> : card.label}</td>
                <td className="ld-card-picker__id">{card.id}</td>
              </tr>)}</tbody>
            </table>
            {!rows.length && <div className="ld-card-picker__empty">
              <strong>{isSearch ? '没有匹配的模板' : '尚未指定实体卡模板'}</strong>
              {isSearch ? <button type="button" className="link-btn" onClick={() => setKeyword('')}>清除搜索</button>
                : editable && <button type="button" className="link-btn" onClick={() => showList('all')}>从全部模板中选择</button>}
            </div>}
          </div>
          {rows.length > PAGE_SIZE && <SelectedProductPager total={rows.length} pageSize={PAGE_SIZE} currentPage={currentPage}
            totalPages={totalPages} onChange={setPage} filtering={isSearch} />}
        </>
      )}
    </LimitDiscountRuleDialog>
  )
}
