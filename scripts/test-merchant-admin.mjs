import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

// 仅打开内存中的独立浏览器会话，不读取用户的浏览器配置或商家数据。
const server = await createServer({
  configFile: false, logLevel: 'error',
  server: { host: '127.0.0.1', port: 5278, open: false, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const $ = selector => page.locator(selector)
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first()
  const click = name => button(name).click()
  const row = text => $('.activity-list-table tbody tr').filter({ hasText: text }).first()
  async function open(type = 'limit-discount') {
    await page.goto(server.resolvedUrls.local[0] + '?type=' + type)
    await $('.activity-list-table').waitFor()
    await page.evaluate(() => document.fonts.ready)
  }
  async function viewport(width, height) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  }
  const types = [
    'bogo', 'nth-item', 'bundle-price', 'limit-discount', 'full-reduction', 'delivery-fee',
    'member-price', 'paid-member-price', 'stored-value-pay', 'enterprise-discount',
  ]
  for (const type of types) {
    await open(type)
    for (const [width, height] of [[1280, 720], [1920, 1080], [1440, 900]]) {
      await viewport(width, height)
      const metrics = await page.evaluate(() => {
        const main = document.querySelector('.admin-main')
        const table = document.querySelector('.table-wrap--list')
        const status = Array.from(table.querySelectorAll('.status-badge'))
        return {
          overflow: main.scrollWidth - main.clientWidth,
          scroll: table.scrollWidth - table.clientWidth,
          single: status.length > 0 && status.every(el => getComputedStyle(el).whiteSpace === 'nowrap' && el.offsetHeight < 32),
          top: table.getBoundingClientRect().top,
        }
      })
      assert.equal(metrics.overflow, 0, type + ' 页面溢出 ' + width)
      assert.ok(metrics.single, type + ' 状态换行')
      if (type === 'limit-discount' && width === 1440) {
        assert.equal(metrics.scroll, 0)
        assert.ok(metrics.top < 315)
      }
    }
    await click('新建活动')
    await click('取消')
    await $('.activity-list-table').waitFor()
    await click('新建活动')
    await click('下一步')
    await $('.wizard [data-issue] :focus').first().waitFor()
    if (type === 'paid-member-price') {
      await $('.wizard select').first().selectOption({ index: 1 })
    } else {
      await $('.wizard .form-row').filter({ hasText: '活动名称' }).first().locator('input').first().fill('新建校验')
    }
    await click('取消')
    await $('dialog.leave-dialog').waitFor()
    if (type === 'paid-member-price') {
      await click('保存草稿并离开')
      await $('dialog.leave-dialog').waitFor({ state: 'detached' })
      assert.equal(await $('.wizard select').first().inputValue(), 'CARD20260601001')
      await click('取消')
    }
    await click('放弃修改')
    await $('.activity-list-table').waitFor()
    console.log('通过', type, '三档宽度、首错、退出保护')
  }
  await open('bogo')
  await click('下一页')
  const table = $('.table-wrap--list')
  await table.evaluate(element => element.scrollTo(70, 114))
  const position = await table.evaluate(element => [element.scrollLeft, element.scrollTop])
  const before = await $('.activity-name-cell__id').first().innerText()
  await $('.table-actions__view').nth(4).click()
  await click('返回列表')
  assert.equal(await $('.activity-name-cell__id').first().innerText(), before)
  assert.deepEqual(await table.evaluate(element => [element.scrollLeft, element.scrollTop]), position)
  console.log('通过 买赠分页、表格滚动恢复、只读返回')
  await open()
  const quick = $('.activity-search-panel__activity input')
  await click(/^进行中/)
  await quick.fill('下午茶')
  await row('下午茶').locator('.table-actions__view').click()
  assert.equal(await $('.ld-detail-tabs [role=tab]').count(), 4)
  await click('更多')
  await click('作废')
  await click('取消')
  await click('编辑活动')
  assert.equal(await $('.wizard .form-row').nth(1).locator('button:disabled').count(), 10)
  await $('.wizard .form-row').filter({ hasText: '活动名称' }).first().locator('input').first().fill('已发布活动测试')
  await click('取消')
  assert.equal(await $('dialog.leave-dialog').getByText('保存草稿并离开').count(), 0)
  await click('放弃修改')
  await click(/返回列表/)
  assert.equal(await quick.inputValue(), '下午茶')
  assert.equal(await $('.activity-list-table tbody tr').count(), 1)
  assert.match(await $('.status-tab.is-active').innerText(), /进行中/)
  async function perspective(name) {
    await $('.activity-perspective-picker__trigger').click()
    await $('.activity-perspective-picker__option').filter({ hasText: name }).first().click()
    await $('.activity-perspective-picker__actions .btn--primary').click()
  }
  await perspective('华东组')
  assert.equal(await quick.inputValue(), '')
  await perspective('餐饮2.0')
  assert.equal(await quick.inputValue(), '下午茶')
  await click(/^待发布/)
  await $('.table-empty-state button').click()
  assert.equal(await quick.inputValue(), '')
  assert.match(await $('.status-tab.is-active').innerText(), /所有活动/)
  console.log('通过 详情、作废取消、已发布限制、筛选恢复、视角隔离、空态重置')

  await click('新建活动')
  const scrollBottom = () => $('.admin-main').evaluate(main => { main.scrollTop = main.scrollHeight })
  await scrollBottom()
  await $('.is-scrolled .step-shell').waitFor()
  assert.equal((await $('.step-shell').boundingBox()).height, 52)
  assert.ok((await $('.mp-aside').boundingBox()).y < 95)
  await click('下一步')
  await $('[data-issue] button:focus').waitFor()
  await scrollBottom()
  await $('.wizard-footer__health button').click()
  await page.waitForFunction(() => document.querySelector('[data-issue]')?.getBoundingClientRect().top < 400)
  await click('堂食')
  await click('下一步')
  await $('[data-issue] input:focus').waitFor()
  const nameInput = page.getByPlaceholder('请输入活动名称', { exact: true })
  await nameInput.fill('退出保护自动验证')
  await click('取消')
  await click('继续编辑')
  assert.equal(await nameInput.inputValue(), '退出保护自动验证')
  await click('一口价')
  await click('保存草稿并离开')
  await page.getByRole('heading', { name: '一口价', exact: true }).waitFor()
  await click('限时折扣')
  await row('退出保护自动验证').waitFor()
  console.log('通过 长表单吸顶、重复定位、继续编辑、跨菜单保存')

  const tea = row('XSZK20261001001')
  await tea.locator('.row-action-menu__trigger').click()
  await click('复制')
  await nameInput.fill('冲突处理返回校验')
  for (let i = 0; i < 3; i++) await click('下一步')
  await click(/去修改下午茶/)
  await click('取消并返回')
  await page.getByText(/已重新校验冲突/).first().waitFor()
  assert.match(await $('.wizard-header').innerText(), /冲突处理返回校验/)
  await click('取消')
  await click('放弃修改')
  for (const [action, confirm, status] of [['暂停', '确认暂停', '已暂停'], ['启用', '确认恢复', '进行中']]) {
    await tea.locator('.row-action-menu__trigger').click()
    await click(action)
    await click(confirm)
    await tea.locator('.status-badge').filter({ hasText: status }).waitFor()
  }
  console.log('通过 冲突返回保留输入、暂停与恢复')

  await click('参与记录')
  const csv = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), click(/导出明细/)])
    return (await readFile(await download.path(), 'utf8')).split(/\r?\n/).slice(1)
  }
  assert.equal(await $('.discount-records tbody tr').count(), 5)
  await click('下一页')
  assert.equal(await $('.discount-records tbody tr').count(), 1)
  assert.equal((await csv()).length, 6)
  await click('按活动汇总')
  assert.equal(await $('.discount-records tbody tr').count(), 3)
  await click('查看明细')
  assert.equal((await csv()).length, 2)
  await click('查看全部')
  await click('选择活动')
  await page.getByRole('row').filter({ hasText: 'XSZK20261001001' }).filter({ has: $('input[type=checkbox]') }).first().click()
  await page.getByRole('row').filter({ hasText: '全部商品限量调整示例' }).filter({ has: $('input[type=checkbox]') }).first().click()
  await click('确定')
  assert.equal((await csv()).length, 4)
  await page.getByLabel('搜索参与记录').fill('不存在的订单')
  await click(/导出明细/)
  await page.getByText('当前筛选条件下无可导出记录').waitFor()
  await click('重置筛选')
  assert.equal((await csv()).length, 4)
  await click('查看全部')
  await click('已退款')
  const refunded = await csv()
  assert.equal(refunded.length, 1)
  assert.ok(refunded[0].includes('已退款'))
  assert.deepEqual(errors, [])
  console.log('通过 多选、跨页导出、汇总下钻、保留范围重置、退款筛选')
} finally {
  await browser.close()
  await server.close()
}
