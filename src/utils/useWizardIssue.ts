import { useEffect, useId, useRef, useState } from 'react'

// 老玩法校验器只返回文案。优先匹配当前步骤的完整字段名，再使用常见业务别名。
// 找不到唯一字段时保留步骤级错误，避免把提示挂到无关控件。
const aliases: [RegExp, RegExp][] = [
  [/场景|业务类型|用餐方式/, /场景|业务类型|用餐方式/],
  [/渠道/, /渠道/],
  [/活动名称/, /活动名称/],
  [/权益卡|付费会员卡/, /权益卡|付费会员卡/],
  [/活动时间|开始时间|结束时间|起止时间|有效期/, /活动时间|起止时间|有效期/],
  [/门槛|排除商品/, /门槛限制|消费门槛/],
  [/总次数/, /参与活动总次数/],
  [/频次/, /参与活动频次/],
  [/优惠件数/, /活动商品件数限制/],
  [/不生效时间/, /不生效日期/],
  [/点餐区/, /门店区域限制/],
  [/优惠力度|折扣值|特惠价/, /优惠力度/],
  [/门店/, /参与门店|适用门店|门店范围/],
  [/商品/, /参与商品|活动商品|适用商品/],
]

function locateField(wizard: Element, message: string) {
  const fields = Array.from(wizard.querySelectorAll<HTMLElement>('.form-row .form-label'))
    .map(element => ({ element, name: (element.textContent || '').replace(/[＊*：:\s]/g, '') }))
    .filter(({ name }) => name.length > 1)
  const matches = fields.filter(({ name }) => message.includes(name)).sort((a, b) => b.name.length - a.name.length)
  const alias = aliases.find(([pattern]) => pattern.test(message))
  const candidates = matches.length ? matches.filter(item => item.name === matches[0].name)
    : fields.filter(({ name }) => alias?.[1].test(name))
  if (candidates.length !== 1) return null
  return candidates[0].element.closest<HTMLElement>('.form-row')
}

export function useWizardIssue(activity: object, step: number, manageScroll = true) {
  const [issue, setIssue] = useState<{ message: string; activity: object } | null>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const current = issue?.activity === activity ? issue : null

  useEffect(() => {
    if (manageScroll) document.querySelector('.admin-main')?.scrollTo({ top: 0 })
  }, [step, manageScroll])

  useEffect(() => {
    const alert = errorRef.current
    const wizard = alert?.closest('.wizard')
    if (!current || !wizard || !alert) return
    // 高级选项按需挂载，先展开后再找控件。由 React 在下一帧完成表单渲染。
    const closed = wizard.querySelector<HTMLButtonElement>('[data-advanced-options][aria-expanded=false], .form-section__title--toggle:has(.collapse-arrow:not(.is-expanded))')
    const advancedIssue = /活动编码|参与用户|标签|互斥|展示标题|用户范围|会员等级|活动说明|快捷检索名称|支付方式限制/.test(current.message)
      || (closed?.dataset.advancedOptions === 'limit-discount' && /门槛|排除商品/.test(current.message))
    if (closed && advancedIssue && !locateField(wizard, current.message)) {
      closed.click()
    }
    let restore: (() => void) | undefined
    const frame = requestAnimationFrame(() => {
      const row = locateField(wizard, current.message)
      const details = row?.closest('details')
      if (details) details.open = true
      const target = row?.getClientRects().length ? row : alert
      const input = target.querySelector<HTMLElement>(
        '.form-control input:not([type=hidden]):enabled, .form-control textarea:enabled, .form-control select:enabled, .form-control button:enabled',
      )
      const preferred = current.message.includes('结束时间')
        ? target.querySelector<HTMLElement>('[aria-label="结束时间"]:enabled')
        : target.querySelector<HTMLElement>('input[type=number]:enabled')
      const control = preferred || input || target
      const before = control.getAttribute('aria-describedby')
      const previousIndex = control.getAttribute('tabindex')
      alert.id = id
      if (!input) control.tabIndex = -1
      if (target !== alert) {
        target.dataset.issue = current.message
        alert.classList.add('wizard-issue-summary')
        control.setAttribute('aria-describedby', [before, id].filter(Boolean).join(' '))
      }
      const main = wizard.closest('.admin-main')
      if (main) {
        const top = target.getBoundingClientRect().top - main.getBoundingClientRect().top
        main.scrollTop += top - Math.round(main.clientHeight * 0.27)
      } else target.scrollIntoView({ block: 'center' })
      control.focus({ preventScroll: true })
      restore = () => {
        delete target.dataset.issue
        alert.classList.remove('wizard-issue-summary')
        if (!input && previousIndex === null) control.removeAttribute('tabindex')
        else if (previousIndex !== null) control.setAttribute('tabindex', previousIndex)
        if (before === null) control.removeAttribute('aria-describedby')
        else control.setAttribute('aria-describedby', before)
      }
    })
    return () => { cancelAnimationFrame(frame); restore?.() }
  }, [current, step, id])

  function report(message?: string | null) {
    setIssue(message ? { activity, message } : null)
  }
  return [current?.message ?? null, report, errorRef] as const
}
