import { useEffect, useRef } from 'react'

interface Props {
  onStay: () => void
  onDiscard: () => void
  onSave?: () => void
  nested?: boolean
}

export function EditorLeaveDialog({ onStay, onDiscard, onSave, nested }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLButtonElement>('[data-stay]')?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog ref={dialog} className="leave-dialog" aria-labelledby="leave-heading" aria-describedby="leave-desc"
      onCancel={e => { e.preventDefault(); onStay() }}>
      <h2 id="leave-heading">有修改尚未保存</h2>
      <p id="leave-desc">{nested ? '离开将丢失当前活动和原活动未保存的修改。可先返回原活动处理。'
        : '离开后，本次未保存的修改将丢失。'}</p>
      <div>
        <button type="button" className="btn btn--danger-text" onClick={onDiscard}>放弃修改</button>
        <button type="button" className={'btn ' + (onSave ? 'btn--default' : 'btn--primary')} onClick={onStay} data-stay>继续编辑</button>
        {onSave && <button type="button" className="btn btn--primary" onClick={onSave}>保存草稿并离开</button>}
      </div>
    </dialog>
  )
}
