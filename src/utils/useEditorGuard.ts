import { useEffect, useState } from 'react'

interface LeaveRequest {
  discard: () => void
  afterSave?: () => void
  nested: boolean
}

interface Editor {
  id: string
  status: string
}

export function useEditorGuard(
  editor: Editor | null, mode: string, editingConflict: boolean, followRoute: () => void,
) {
  const key = editor ? mode + ':' + editor.id : ''
  const snapshot = editor ? JSON.stringify(editor) : ''
  const [original, setOriginal] = useState({ key, snapshot, parent: '' })
  const [pending, setPending] = useState<LeaveRequest | null>(null)
  // 冲突修复会暂时切换到另一场活动，返回时仍应与进入原编辑器时的值对比。
  if (original.key !== key) {
    setOriginal({ key, snapshot: original.parent && !editingConflict && key ? original.parent : snapshot,
      parent: editingConflict ? original.snapshot : '' })
  }
  const dirty = original.snapshot !== snapshot
  const protectedRoute = dirty || editingConflict

  useEffect(() => {
    if (!protectedRoute) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [protectedRoute])

  useEffect(() => {
    const url = window.location.href
    const state = window.history.state
    function followHistory() {
      if (protectedRoute && !window.confirm('离开后未保存的修改将丢失，确定离开吗？')) {
        window.history.pushState(state, '', url)
        return
      }
      setPending(null)
      followRoute()
    }
    window.addEventListener('popstate', followHistory)
    return () => window.removeEventListener('popstate', followHistory)
  }, [followRoute, protectedRoute])

  function requestLeave(discard: () => void, navigate = false) {
    const nested = navigate && editingConflict
    if (dirty || nested) setPending({ discard, afterSave: navigate ? discard : undefined, nested })
    else discard()
  }

  return {
    pending, requestLeave,
    stay: () => setPending(null),
    discard: () => { setPending(null); pending?.discard() },
    canSave: editor?.status === 'draft' && !editingConflict,
  }
}
