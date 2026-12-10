import { useLayoutEffect, useState, type SetStateAction } from 'react'

interface Position { main: number; top: number; left: number }
interface Snapshot { filters: unknown; page: number; scroll: Position }

// 只在当前应用会话内记忆。每种玩法与操作视角使用独立的上下文，不缓存活动数据。
const lists = new Map<string, Snapshot>()

export function useListContext<T>(key: string, initial: T) {
  const [filters, update] = useState<T>(() => (lists.get(key)?.filters as T | undefined) ?? initial)
  const [page, setPage] = useState(() => lists.get(key)?.page ?? 1)
  const [scroll] = useState(() => lists.get(key)?.scroll ?? { main: 0, top: 0, left: 0 })

  useLayoutEffect(() => {
    lists.set(key, { filters, page, scroll })
  }, [key, filters, page, scroll])

  useLayoutEffect(() => {
    const main = document.querySelector<HTMLElement>('.admin-main')
    const table = main?.querySelector<HTMLElement>('.table-wrap--list')
    if (!main) return
    main.scrollTop = scroll.main
    table?.scrollTo(scroll.left, scroll.top)
    return () => {
      scroll.main = main.scrollTop
      scroll.top = table?.scrollTop ?? 0
      scroll.left = table?.scrollLeft ?? 0
      main.scrollTop = 0
    }
  }, [scroll])

  function setFilters(next: SetStateAction<T>) {
    update(next)
    setPage(1)
    const table = document.querySelector<HTMLElement>('.table-wrap--list')
    if (table) table.scrollTop = 0
  }
  return { filters, setFilters, page, setPage }
}
