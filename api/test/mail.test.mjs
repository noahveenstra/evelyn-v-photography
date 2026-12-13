import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler'
import { intake } from '../admin/crm/fixtures.ts'
import { deliver, queueReply } from '../admin/crm/mail.ts'

test('domain mail isolates retries, holds replies until verified and targets only the saved client', async t => {
  const platform = await getPlatformProxy({ configPath: 'api/wrangler.json', persist: false })
  t.after(() => platform.dispose())
  const db = platform.env.CRM_DB
  for (const file of ['0001_foundation','0010_private_crm','0011_inquiry_fields','0012_inquiry_photos','0013_domain_mail']) {
    for (const sql of unstable_splitSqlQuery(await readFile('api/migrations/crm/'+file+'.sql','utf8')))
      await db.prepare(sql).run()
  }
  const sent = []
  const env = { CRM_DB: db, APP_ENV: 'production', CRM_ENABLED: 'enabled', ADMIN_ORIGIN: 'https://admin.example.invalid',
    INQUIRY_FROM: 'inquiries@example.invalid', INQUIRY_TO: 'owner@example.invalid',
    MAIL: { async send(message) {
      if (sent.length === 1 && fail) throw Error('temporary')
      sent.push(message)
      return { messageId: crypto.randomUUID() }
    } },
  }
  let fail = true
  const input = { name:'Test',lastName:'Visitor',message:'Private body',service:'Portraits',
    email:'visitor@example.invalid',requestKey:crypto.randomUUID() }
  for (let i=0;i<2;i++) await intake(db,'authenticated-preview',input,false,true)
  const id = await db.prepare('SELECT id FROM crm_inquiries').first('id')
  assert.equal(await db.prepare('SELECT count(*) FROM crm_mail').first('count(*)'),2)
  await deliver(env)
  assert.equal(sent.length,1)
  assert.equal(sent[0].to, env.INQUIRY_TO)
  assert.ok(sent[0].text.includes(env.ADMIN_ORIGIN))
  const data = { id, requestKey:crypto.randomUUID(), body:'Personal reply', to:'other@example.invalid' }
  await assert.rejects(queueReply(env,'editor',data))
  env.INQUIRY_REPLIES='enabled'
  await deliver(env)
  assert.equal(sent.length,1)
  fail=false
  await db.prepare('UPDATE crm_mail SET due=0').run()
  await Promise.all([deliver(env),deliver(env)])
  for (let i=0;i<2;i++) await queueReply(env,'editor',data)
  await assert.rejects(queueReply(env,'editor',{...data,body:'Changed'}))
  await deliver(env)
  assert.equal(sent.length,3)
  assert.equal(sent[1].to,input.email)
  assert.equal(sent[2].to,input.email)
  assert.equal(sent[2].text,data.body)
  for (const message of sent) {
    assert.equal(message.from.email,env.INQUIRY_FROM)
    assert.equal(message.replyTo,env.INQUIRY_FROM)
    assert.ok(!message.text.includes(input.message))
  }
})

test('Clients sends replies through the studio and shows the pending verification state', async t => {
  const { page } = await import('../admin/crm/ui.ts')
  const { chromium } = await import('../admin/media/node_modules/playwright-core/index.mjs')
  const { existsSync } = await import('node:fs')
  const executablePath = process.env.CRM_CHROMIUM || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
  const browser = await chromium.launch({ executablePath, args:['--no-sandbox'] })
  t.after(() => browser.close())
  for (const width of [390,1440]) {
    const tab = await browser.newPage({ viewport:{width,height:850} })
    tab.setDefaultTimeout(5000)
    let replies = false, body
    await tab.route('**/*', route => {
      if (route.request().isNavigationRequest())
        return route.fulfill({ contentType:'text/html', body:page(true,'test',false) })
      if (route.request().url().endsWith('/reply')) {
        body = route.request().postDataJSON()
        return route.fulfill({json:{data:{queued:true}}})
      }
      return route.fulfill({json:{data:{replies,sender:'inquiries@example.invalid',mail:[],
        inquiries:[{received_at:'2026-12-13 12:00:00',id:'test',name:'Visitor',email:'visitor@example.invalid',status:'new',answers:'{"service":"Portraits"}'}],
        clients:[],notes:[],bookings:[],templates:[],instances:[]}}})
    })
    await tab.goto('https://admin.example.invalid/admin/crm')
    await tab.locator('#records-inquiries summary').click()
    await tab.getByText(/on hold until/).waitFor()
    replies=true
    await tab.reload()
    await tab.locator('#records-inquiries summary').click()
    await tab.getByLabel('Reply to visitor@example.invalid').fill('Test reply')
    await tab.getByRole('button',{name:'Send reply'}).click()
    await tab.getByText(/Reply queued/).waitFor()
    assert.equal(body.body,'Test reply')
    assert.equal(body.id,'test')
    assert.equal(body.to,undefined)
    assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth),width)
    await tab.close()
  }
})
