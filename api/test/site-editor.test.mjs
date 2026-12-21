import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { build } from 'esbuild'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { unstable_splitSqlQuery } from 'wrangler'
import { chromium } from '../admin/media/node_modules/playwright-core/index.mjs'
import { original, photographs, siteIds } from '../admin/content/site.ts'
import { validDocument } from '../admin/content/model.ts'
import { hashPreviewPassword } from '../preview/worker.mjs'
import { pages } from '../../concepts/editorial-starter/pages.mjs'
import { template } from '../../concepts/editorial-starter/template.mjs'
import config from '../wrangler.json' with { type: 'json' }

const { ADMIN_ORIGIN: admin, EDITOR_ORIGIN: site } = config.env.production.vars
const preview = JSON.parse(await readFile('api/preview/wrangler.jsonc', 'utf8')).vars.PREVIEW_COOKIE_API_ORIGIN
const browserPath = process.env.MEDIA_CHROMIUM || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)

test('site document boundaries, destinations and required marks', () => {
  for (const id of siteIds.filter(id => id !== 'settings')) assert.ok(validDocument(original(id), id))
  const doc = original('site-home')
  const cover = doc.sections[1]
  for (const invalid of ['javascript:alert(1)', '//foreign.invalid', '/\\foreign.invalid', 'https://user@foreign.invalid']) {
    cover.values['Destination 1'] = invalid
    assert.equal(validDocument(doc, 'site-home'), false)
  }
  cover.values['Destination 1'] = '/about/'
  cover.photos.push('overflow')
  assert.equal(validDocument(doc, 'site-home'), false)
  const album = original('site-portfolio-weddings')
  const selection = album.sections.find(s=>s.id==='album')
  selection.photos.push('approved')
  assert.equal(validDocument(album,'site-portfolio-weddings'),false)
  selection.values['Photo description 6']='Test photo'
  assert.ok(validDocument(album,'site-portfolio-weddings'))
  selection.photos.length=0
  assert.equal(validDocument(album,'site-portfolio-weddings'),false)
  const investment = original('site-investment')
  const invBlock = investment.sections.find(s => s.id === 'investment')
  invBlock.photos.push('approved')
  assert.equal(validDocument(investment, 'site-investment'), false)
  invBlock.values['Photo description 4'] = 'Extra investment photo'
  assert.ok(validDocument(investment, 'site-investment'))
  invBlock.values['Photo link 1'] = '/portfolio/couples/'
  invBlock.values['Photo link text 1'] = 'see couples →'
  invBlock.values['Destination 2'] = ''
  assert.ok(validDocument(investment, 'site-investment'))
  invBlock.values['Photo link 1'] = 'javascript:alert(1)'
  assert.equal(validDocument(investment, 'site-investment'), false)
  invBlock.values['Photo link 1'] = '/portfolio/couples/'
  invBlock.photos.length = 0
  assert.equal(validDocument(investment, 'site-investment'), false)
  const inquiry = original('site-inquire')
  inquiry.sections[1].values['Form label 2'] = 'First name'
  assert.equal(validDocument(inquiry, 'site-inquire'), false)
})

test('protected site and admin share drafts, published snapshots and approved photos', { skip: !browserPath && !process.env.CI }, async t => {
  execFileSync(process.execPath, ['scripts/catalog.mjs', '--check'], { env: { ...process.env, MEDIA_CHROMIUM: browserPath } })
  execFileSync(process.execPath, ['scripts/build-github-preview.mjs'])
  const bundle = await build({ entryPoints: ['api/entry.ts'], external: ['cloudflare:workers'],
    bundle: true, loader: { '.html': 'text' }, write: false, format: 'esm' })
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yRZkAAAAASUVORK5CYII=', 'base64')
  const mf = new Miniflare(convertV4MiniflareOptions({ workers: [{
    name: 'site', routes:[preview+'/*'], modules: true, scriptPath: 'api/preview/worker.mjs', compatibilityDate: '2026-11-29',
    d1Databases: ['PREVIEW_DB'], bindings: { CUSTOM_FRONTEND_ORIGIN: site, PREVIEW_COOKIE_API_ORIGIN: preview },
    serviceBindings: {
      INTAKE: { name: 'admin', entrypoint: 'PreviewIntake' },
      SITE: { name: 'admin', entrypoint: 'PublishedSite' },
      ASSETS: async request => {
        const path = new URL(request.url).pathname
        if (path.startsWith('/images/')) return new Response(pixel, { headers: { 'Content-Type': 'image/png' } })
        const route = path.slice(1, -1)
        return new Response(await template(route, pages[route]), { headers: { 'Content-Type': 'text/html' } })
      },
    },
  }, {
    name: 'admin', routes:[admin+'/*'], modules: true, script: bundle.outputFiles[0].text, compatibilityDate: '2026-11-23',
    d1Databases: ['CMS_DB','CRM_DB'], r2Buckets: ['DERIVATIVES'],
    bindings: { CRM_ENABLED:'enabled', APP_ENV: 'production', ADMIN_AUTH_MODE: 'password', ADMIN_ORIGIN: admin, EDITOR_ORIGIN: site },
  }] }))
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('CMS_DB', 'admin')
  const crm = await mf.getD1Database('CRM_DB', 'admin')
  for (const migration of ['0001_foundation','0010_private_crm','0011_inquiry_fields','0012_inquiry_photos']) {
    for (const sql of unstable_splitSqlQuery(await readFile('api/migrations/crm/' + migration + '.sql', 'utf8'))) await crm.prepare(sql).run()
  }
  const gate = await mf.getD1Database('PREVIEW_DB', 'site')
  for (const migration of ['0001_foundation','0002_admin','0003_admin_passwords','0010_content','0020_media','0021_media_preparation','0022_media_snapshots']) {
    for (const sql of unstable_splitSqlQuery(await readFile('api/migrations/cms/' + migration + '.sql', 'utf8'))) await db.prepare(sql).run()
  }
  for (const sql of unstable_splitSqlQuery(await readFile('api/preview/schema.sql','utf8'))) await gate.prepare(sql).run()
  const email = 'editor@example.invalid', password = crypto.randomUUID()
  await gate.prepare('INSERT INTO preview_accounts VALUES (?,?)').bind(email, await hashPreviewPassword(password)).run()
  await db.prepare("INSERT INTO admins(id,subject) VALUES('editor','editor')").run()
  await db.prepare("INSERT INTO admin_passwords VALUES('editor',?,?)").bind(email, await hashPreviewPassword(password)).run()
  await db.prepare("INSERT INTO media_assets(id,checksum,name,width,height,render_id,alt) VALUES('a','a','a',320,320,'a','Test photo')").run()
  await db.prepare("INSERT INTO media_approvals VALUES ('approved','a','a','Test photo','','[0.5,0.5]')").run()
  const bucket = await mf.getR2Bucket('DERIVATIVES','admin')
  for (const id of Object.keys(photographs)) await bucket.put('studio-previews/'+id.slice(7)+'.webp', pixel)
  await bucket.put('evp-7-beach-7465b2e.jpg', pixel)
  for (const size of [320,1280]) await bucket.put('approved/' + size + '.png', pixel)
  const call = (path, init = {}) => mf.dispatchFetch(admin + path, { redirect:'manual', ...init })
  const resource = '/api/v1/admin/inline/pages/site-home'
  assert.equal((await call('/api/v1/admin/media/studio-preview/photo-03.webp')).status,401)
  assert.equal((await call(resource, { headers: { Origin: site } })).status, 401)
  assert.equal((await mf.dispatchFetch(preview + '/api/v1/public/pages/site-home', { headers: { Origin: site } })).status, 401)
  const login = await call('/admin/sign-in', { method: 'POST', headers: { Origin: admin, 'CF-Connecting-IP':'192.0.2.1' },
    body: new URLSearchParams({email,password}) })
  const cookie = login.headers.get('Set-Cookie').split(';')[0]
  const headers = { Cookie: cookie, Origin: site, 'Content-Type':'application/json' }
  assert.equal((await call(resource, { headers: { ...headers, Origin:'https://foreign.invalid' } })).status,403)
  assert.equal((await call(resource.replace('site-home','unlinked'), { headers })).status,404)
  assert.equal((await call(resource, { method:'POST', headers:{ ...headers, 'Content-Type':'text/plain' }, body:'{}' })).status,403)
  assert.equal((await call('/api/v1/admin/content/pages/site-home',{method:'POST',headers,body:'{}'})).status,403)
  const browser = await chromium.launch({ executablePath: browserPath, args:['--no-sandbox'] })
  t.after(() => browser.close())
  const context = await browser.newContext()
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(7000)
  const types = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp' }
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url())
    if (url.origin === site) {
      const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname
      return route.fulfill({ contentType:types[extname(path)], body:await readFile('dist/github-preview'+path) })
    }
    if (![admin,preview].includes(url.origin)) return route.abort()
    const init = { method:req.method(), headers:await req.allHeaders(), body:req.postDataBuffer(), redirect:'manual' }
    const res = url.origin === admin ? await call(url.pathname,init) : await mf.dispatchFetch(req.url(),init)
    const headers = Object.fromEntries(res.headers)
    delete headers['content-length']
    delete headers['content-encoding']
    await route.fulfill({ status:res.status, headers, body:Buffer.from(await res.arrayBuffer()) })
  })
  const missing = await readFile('dist/github-preview/404.html','utf8')
  assert.doesNotMatch(missing,/\{\{|\/images\/|<script/)
  await page.route(site+'/missing/album/',route=>route.fulfill({status:404,contentType:'text/html',body:missing}))
  for(const width of [390,1366]){
    await page.setViewportSize({width,height:844})
    assert.equal((await page.goto(site+'/missing/album/')).status(),404)
    await page.getByRole('heading',{name:'This frame went missing.'}).waitFor()
    assert.deepEqual(await page.locator('nav a').evaluateAll(nodes=>nodes.map(n=>n.href)),[site+'/',site+'/portfolio/'])
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.goto(site)
  const gateForm = page.frameLocator('#preview-sign-in')
  await gateForm.getByLabel('Email').fill(email)
  await gateForm.getByLabel('Password').fill(password)
  await gateForm.getByRole('button',{name:'Sign in'}).click()
  const heading = page.locator('.cover h1 span').first()
  await heading.waitFor()
  const print = page.locator('.keepsake')
  await print.evaluate(node => window.scrollBy(0, node.getBoundingClientRect().top - innerHeight + 60))
  await page.waitForFunction(() => document.querySelector('.keepsake img')?.naturalWidth === 1)
  assert.equal(await print.evaluate(node => getComputedStyle(node).opacity), '0')
  await print.scrollIntoViewIfNeeded()
  await page.waitForSelector('.keepsake.placed')
  assert.equal(await print.evaluate(node => {
    const reveal = node.getAnimations().find(animation => animation.animationName === 'place-print')
    reveal.pause()
    reveal.currentTime = 70
    const opacity = getComputedStyle(node).opacity
    reveal.finish()
    return opacity
  }), '0')
  assert.equal(await print.evaluate(node => getComputedStyle(node).opacity), '1')
  await page.locator('.keepsake img').scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('.keepsake img')?.naturalWidth === 1)
  assert.equal((await call('/api/v1/public/keepsake')).status,404)
  assert.equal((await mf.dispatchFetch(preview + '/api/v1/public/keepsake', { headers: { Origin: site } })).status,401)
  await page.evaluate(() => window.scrollTo(0,0))
  assert.equal(await page.locator('.edit-bar').count(),0)
  assert.equal(await page.locator('.thread blockquote').count(),4)
  assert.equal((await mf.dispatchFetch(preview+'/api/v1/crm/inquiry',{
    method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:'{}'
  })).status,401)
  await page.goto(site+'/inquire/')
  for (const [key,text] of Object.entries({name:'Test',lastName:'Visitor',email:'visitor@example.invalid',message:'Golden light'}))
    await page.locator('[name='+key+']').fill(text)
  await page.locator('[name=service]').selectOption('Wedding')
  const sample={ name:'sample.png',mimeType:'image/png',buffer:await page.screenshot() }
  await page.locator('[type=file]').setInputFiles([sample,sample])
  await page.locator('.thumbnails button').nth(1).click()
  await page.locator('#letter [type=submit]').click()
  await page.locator('#receipt').waitFor()
  const photo=await crm.prepare('SELECT inquiry_id,position FROM crm_inquiry_photos').first()
  assert.equal(photo.position,0)
  assert.equal((await crm.prepare('SELECT COUNT(*) AS total FROM crm_inquiry_photos').first()).total,1)
  const path='/api/v1/admin/crm/photos/'+photo.inquiry_id+'/0'
  assert.equal((await call(path)).status,401)
  const download = await call(path,{headers:{Cookie:cookie}})
  assert.equal(download.headers.get('Content-Type'),'image/jpeg')
  assert.equal(new DataView(await download.arrayBuffer()).getUint16(0),0xffd8)
  const [name,value] = cookie.split('=')
  await context.addCookies([{name,value,url:admin,httpOnly:true,secure:true,sameSite:'Lax'}])
  const returning = await call('/admin/sign-in',{headers:{Cookie:cookie}})
  assert.equal(returning.headers.get('Location'),'/admin')
  await page.goto(admin+'/admin/crm#inquiries')
  await page.locator('#records-inquiries summary').first().click()
  await page.waitForFunction(() => document.querySelector('#records-inquiries img')?.naturalWidth > 0)
  await page.goto(admin+'/admin')
  assert.equal(page.url(),admin+'/admin')
  await page.getByText('Edit on the website').click()
  await page.getByRole('button',{name:'Exit',exact:true}).click()
  await page.locator('.cover').waitFor()
  const click = name => page.getByRole('button',{name,exact:true}).click()
  await click('Edit page')
  await page.locator('.cover h1 span[data-editable]').first().click()
  const edited = '<em>Draft only</em>'
  await heading.fill(edited)
  assert.equal(await heading.textContent(),edited)
  await heading.press('Enter')
  await page.locator('.cover img').first().click()
  await click('Replace photo')
  await page.locator('.edit-photos img[data-photo^="static:"]').first().click()
  await page.locator('.edit-photos').waitFor({state:'detached'})
  await click('Replace photo')
  await page.locator('.edit-photos img[data-photo="approved"]').click()
  await page.locator('.cover img[alt="Test photo"]').waitFor()
  await click('Save draft')
  await page.getByText('Draft saved',{exact:true}).waitFor()
  const draft = (await (await call(resource,{headers})).json()).data
  assert.equal(draft.revision,1)
  assert.equal((await call(resource,{method:'POST',headers,body:JSON.stringify({...draft,revision:0})})).status,409)
  await click('Exit')
  await page.locator('.edit-bar').getByText('Edit page',{exact:true}).waitFor()
  assert.notEqual(await heading.textContent(),edited)
  await page.goto(site+'/')
  await page.locator('.edit-bar').getByText('Edit page',{exact:true}).waitFor()
  await click('Edit page')
  await page.locator('#work .index a').first().locator('img').click()
  await page.getByRole('button',{name:'Replace photo',exact:true}).waitFor()
  assert.equal(await page.getByLabel('Destination').count(),1)
  await page.getByRole('button',{name:'Done',exact:true}).click()
  const desk = await context.newPage()
  desk.setDefaultTimeout(7000)
  await desk.goto(admin+'/api/v1/admin/content')
  await desk.getByRole('link',{name:/Weddings/}).waitFor()
  assert.equal(await desk.getByText('Website pages').count(),0)
  const saved=await (await call('/api/v1/admin/content/pages/site-home',{headers:{Cookie:cookie}})).json()
  const cover=saved.data.document.sections.find(s=>s.id==='cover')
  assert.equal(cover.values['Heading 1'],edited)
  cover.values['Heading 2']='Updated in Studio'
  saved.data.document.sections.find(s=>s.id==='bio').photos[1]='static:photo-03.webp'
  assert.equal((await call('/api/v1/admin/content/pages/site-home',{method:'POST',headers:{...headers,Origin:admin},body:JSON.stringify(saved.data)})).status,200)
  await click('Exit')
  await page.locator('.edit-bar').getByText('Edit page',{exact:true}).waitFor()
  await click('Edit page')
  await click('Publish page')
  await page.locator('.edit-bar').getByText('Edit page',{exact:true}).waitFor()
  assert.equal(await heading.textContent(),edited)
  assert.equal(await page.locator('.cover h1 em').count(),0)
  assert.ok((await page.locator('.cover h1').textContent()).includes('Updated in Studio'))
  await page.waitForFunction(() => document.querySelector('.cover img[alt="Test photo"]')?.naturalWidth === 1)
  assert.equal((await call('/api/v1/public/pages/site-home')).status,404)
  await page.setViewportSize({width:390,height:844})
  await click('Edit navigation & footer')
  await page.locator('footer small[data-editable]').fill('Shared test credit')
  await click('Publish site links')
  await page.locator('.edit-bar').getByText('Edit page',{exact:true}).waitFor()
  await page.goto(site + '/faq/')
  await page.getByText('Shared test credit',{exact:true}).waitFor()
  assert.equal(await page.getByText('Website admin',{exact:true}).count(),0)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await desk.goto(admin+'/api/v1/admin/content?page=site-investment')
  const price=desk.getByLabel('Featured price')
  await price.waitFor()
  assert.equal(await price.inputValue(),'from $1,200')
  assert.equal(await desk.getByLabel('Featured package name').inputValue(),'Weddings')
  await desk.locator('#preview').getByText('from $1,200',{exact:true}).waitFor()
  assert.equal(await desk.getByLabel('Service name').inputValue(),'Elopements & sessions')
  await desk.getByLabel('Quote invitation').fill('Fixture quote invitation')
  await price.fill('from TEST')
  await desk.getByLabel('Coverage hours').fill('Fixture coverage')
  await desk.getByLabel('What’s included',{exact:false}).fill('First detail\nSecond detail')
  await desk.getByText('Draft saved',{exact:true}).waitFor()
  await desk.locator('#live').click()
  await desk.locator('#preview').getByText('from $1,200',{exact:true}).waitFor()
  await desk.locator('#draft').click()
  await desk.locator('#preview').getByText('from TEST',{exact:true}).waitFor()
  await page.goto(site+'/investment/')
  await page.getByText('from $1,200',{exact:true}).waitFor()
  await desk.locator('#addPackage').click()
  await desk.getByLabel('Package name',{exact:true}).fill('Fixture package')
  await desk.getByLabel('Package details').fill('Coverage details')
  await desk.getByRole('button',{name:'Add inclusion'}).click()
  await desk.getByLabel('Inclusion',{exact:true}).fill('Fixture inclusion')
  await desk.locator('#addPackage').click()
  await desk.getByText('Draft saved',{exact:true}).waitFor()
  await desk.locator('#preview').getByText('Fixture inclusion',{exact:true}).waitFor()
  await desk.locator('#publish').click()
  await desk.locator('#status').getByText('Published',{exact:true}).waitFor()
  await page.goto(site+'/investment/')
  await page.getByText('Fixture inclusion',{exact:true}).waitFor()
  await page.getByText('Fixture quote invitation',{exact:true}).waitFor()
  assert.equal(await page.locator('.investment h2 i').textContent(),'from TEST')
  assert.deepEqual(await page.locator('.investment-copy > ul li').allTextContents(),['First detail','Second detail'])
  assert.equal(await page.locator('.investment-copy h2').count(),1)
  assert.equal(await page.locator('.cms-packages article').count(),1)
  assert.equal(await page.locator('.cms-packages h3').textContent(),'Fixture package')
  assert.equal(await page.locator('.cms-packages article div + div p').textContent(),'Coverage details')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.setViewportSize({width:1280,height:640})
  await desk.getByLabel('Price',{exact:true}).first().fill('$1,200')
  await desk.getByText('Draft saved',{exact:true}).waitFor()
  await desk.locator('#publish').click()
  await desk.locator('#status').getByText('Published',{exact:true}).waitFor()
  await page.goto(site+'/investment/')
  await page.getByText('$1,200',{exact:true}).waitFor()
  await page.waitForFunction(() => [...document.querySelectorAll('.wedding-photo-track img')].every(img => img.complete && img.naturalWidth > 0))
  const geometry=await page.evaluate(async ()=>{
    const copy=document.querySelector('.investment-copy')
    const list=document.querySelector('.cms-packages')
    const study=document.querySelector('.wedding-study')
    const track=document.querySelector('.wedding-photo-track')
    const weddingH2=document.querySelector('.investment h2')
    const weddingPrice=document.querySelector('.investment h2 i')
    const customH3=document.querySelector('.cms-packages h3')
    const customPrice=document.querySelector('.cms-packages .package-heading strong')
    const copyRect=copy.getBoundingClientRect()
    const listRect=list.getBoundingClientRect()
    const h2Rect=weddingH2.getBoundingClientRect()
    const h3Rect=customH3.getBoundingClientRect()
    const wpRect=weddingPrice.getBoundingClientRect()
    const cpRect=customPrice.getBoundingClientRect()
    const studyOverflow=getComputedStyle(study).overflowY
    const rowTop=study.getBoundingClientRect().top+window.scrollY
    const endY=Math.ceil(rowTop+Math.max(copy.offsetHeight,track.offsetHeight)-window.innerHeight)
    window.scrollTo(0,endY)
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const endCopy=copy.getBoundingClientRect()
    const endTrack=track.getBoundingClientRect()
    const moved=Boolean(copy.style.transform || track.style.transform)
    window.scrollTo(0,0)
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    return {
      copyLeft:copyRect.left,listLeft:listRect.left,
      copyWidth:copyRect.width,listWidth:listRect.width,
      h2Left:h2Rect.left,h3Left:h3Rect.left,
      h2Size:parseFloat(getComputedStyle(weddingH2).fontSize),
      h3Size:parseFloat(getComputedStyle(customH3).fontSize),
      wpLeft:wpRect.left,cpLeft:cpRect.left,
      wpSize:parseFloat(getComputedStyle(weddingPrice).fontSize),
      cpSize:parseFloat(getComputedStyle(customPrice).fontSize),
      studyOverflow,
      endY,
      moved,
      bottomDiff:Math.abs(endCopy.bottom-endTrack.bottom),
    }
  })
  assert.ok(Math.abs(geometry.copyLeft-geometry.listLeft)<1)
  assert.ok(Math.abs(geometry.copyWidth-geometry.listWidth)<1)
  assert.ok(Math.abs(geometry.h2Left-geometry.h3Left)<1)
  assert.ok(Math.abs(geometry.h2Size-geometry.h3Size)<1)
  assert.ok(Math.abs(geometry.wpLeft-geometry.cpLeft)<1)
  assert.ok(Math.abs(geometry.wpSize-geometry.cpSize)<1)
  assert.equal(geometry.studyOverflow,'visible')
  assert.ok(geometry.endY>0, `expected scrollable section, got endY ${geometry.endY}`)
  assert.ok(geometry.moved, 'expected shorter column parallax transform')
  assert.ok(geometry.bottomDiff<2, `expected aligned bottoms, got diff ${geometry.bottomDiff}`)
  await desk.locator('#addInvestmentPhoto').click()
  await desk.locator('#uploads img[alt="Test photo"]').click()
  await desk.locator('#preview .study-preview img').nth(3).waitFor()
  assert.equal(await desk.locator('#preview .study-preview img').count(), 4)
  await desk.locator('.shot').first().getByLabel('Link URL (optional)').fill('/portfolio/couples/')
  await desk.locator('.shot').first().getByLabel('Link label (optional)').fill('see couples →')
  await desk.getByText('Draft saved',{exact:true}).waitFor()
  await desk.locator('#publish').click()
  await desk.locator('#status').getByText('Published',{exact:true}).waitFor()
  await page.goto(site+'/investment/')
  await page.locator('.wedding-photo-track img').nth(3).waitFor()
  assert.equal(await page.locator('.wedding-photo-track img').count(), 4)
  assert.equal(await page.locator('.wedding-photo-track > a').count(), 2)
  assert.equal(await page.locator('.wedding-photo-track > a').first().getAttribute('href'), site + '/portfolio/couples/')
  assert.equal(await page.locator('.wedding-photo-track > a span').first().textContent(), 'see couples →')
  assert.equal(await page.locator('.wedding-photo-track > a').nth(1).getAttribute('href'), site + '/portfolio/weddings/')
  await click('Edit page')
  await page.locator('.edit-bar').getByRole('button', { name: 'Add photo', exact: true }).click()
  await page.locator('.edit-photos img[data-photo^="static:"]').first().click()
  await page.locator('.wedding-photo-track img').nth(4).waitFor()
  assert.equal(await page.locator('.wedding-photo-track img').count(), 5)
  await page.locator('.edit-panel').getByLabel('Link URL (optional)').fill('/inquire/')
  await page.locator('.edit-panel').getByLabel('Link label (optional)').fill('book a session →')
  await page.getByRole('button', { name: 'Move up', exact: true }).click()
  assert.equal(await page.locator('.wedding-photo-track > a').count(), 3)
  assert.equal(await page.locator('.wedding-photo-track > a').nth(2).getAttribute('href'), '/inquire/')
  await page.getByRole('button', { name: 'Remove photo', exact: true }).click()
  assert.equal(await page.locator('.wedding-photo-track img').count(), 4)
  await click('Publish page')
  await page.locator('.edit-bar').getByText('Edit page',{exact:true}).waitFor()
  assert.equal(await page.locator('.wedding-photo-track img').count(), 4)
  assert.equal(await page.locator('.wedding-photo-track > a').count(), 2)
  await page.setViewportSize({width:390,height:844})
  await page.goto(site+'/faq/')
  await page.locator('[data-coverage]').waitFor({state:'attached'})
  assert.equal(await page.locator('[data-coverage]').textContent(),'Wedding coverage starts at TEST. ')
  await desk.goto(admin+'/api/v1/admin/content')
  await desk.getByRole('link',{name:/Weddings/}).click()
  await desk.waitForFunction(()=>document.querySelector('.shot img')?.naturalWidth===1)
  await desk.getByText('Add photo',{exact:true}).click()
  await desk.locator('#uploads img[alt="Test photo"]').click()
  assert.equal(await desk.locator('#preview img').count(),6)
  await desk.locator('#live').click()
  assert.equal(await desk.locator('#preview img').count(),5)
  await desk.locator('#draft').click()
  await desk.getByLabel('Move photo 6 earlier').click()
  await desk.getByText('Draft saved',{exact:true}).waitFor()
  await desk.reload()
  await desk.locator('#preview img[alt="Test photo"]').waitFor()
  assert.equal(await desk.locator('#preview img').nth(4).getAttribute('alt'),'Test photo')
  await desk.setViewportSize({width:390,height:844})
  assert.ok(await desk.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await desk.locator('#publish').click()
  await desk.locator('#status').getByText('Published',{exact:true}).waitFor()
  await page.goto(site+'/portfolio/weddings/')
  await page.locator('.prints img[alt="Test photo"]').waitFor()
  assert.equal(await page.locator('.prints img').count(),6)
  await page.locator('.prints button').last().click()
  await page.locator('#viewer[open]').waitFor()
  assert.equal(await page.locator('#viewer img').getAttribute('alt'), 'A kiss on a garden path')
  await desk.locator('.shot').last().getByText('Remove').click()
  await desk.locator('#publish').click()
  await desk.locator('#status').getByText('Published',{exact:true}).waitFor()
  await page.reload()
  await page.locator('.prints img[alt="Test photo"]').waitFor()
  assert.equal(await page.locator('.prints img').count(),5)
  await desk.goto(admin+'/api/v1/admin/content?album=covers')
  await desk.getByText('Replace',{exact:true}).first().click()
  await desk.locator('#uploads img[alt="Test photo"]').click()
  await desk.locator('#publish').click()
  await desk.locator('#status').getByText('Published',{exact:true}).waitFor()
  await page.goto(site+'/portfolio/')
  await page.locator('.albums img[alt="Test photo"]').waitFor()
  await db.prepare('DELETE FROM admin_password_sessions').run()
  assert.equal((await call(resource,{headers})).status,401)
  await page.goto(site)
  await heading.waitFor()
  await page.locator('.keepsake img').scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('.keepsake img')?.naturalWidth === 1)
  assert.equal(await heading.textContent(),edited)
  assert.equal(await page.locator('.edit-bar').count(),0)
  assert.deepEqual(errors,[])
})
