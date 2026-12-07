import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { getPlatformProxy } from 'wrangler'
import { authenticate } from '../auth.ts'
import { contentRoute } from '../admin/content/routes.ts'

test('guarded content fixture, revision conflicts, publishing and restoration on local D1', async t => {
  const platform = await getPlatformProxy({ configPath:'api/wrangler.json',persist:false })
  t.after(()=>platform.dispose())
  const db = platform.env.CMS_DB
  for (const file of ['0001_foundation','0002_admin','0010_content']) {
    const sql = await readFile('api/migrations/cms/'+file+'.sql','utf8')
    for (const statement of sql.split(';').map(x=>x.trim()).filter(Boolean)) await db.prepare(statement).run()
  }
  const origin='https://fixture.example.invalid', issuer='https://c-fixture.cloudflareaccess.com'
  const env={CMS_DB:db,ADMIN_ORIGIN:origin,ACCESS_ISSUER:issuer,ACCESS_AUDIENCE:'fixture',ACCESS_MFA_POLICY:'required'}
  const {publicKey,privateKey}=await generateKeyPair('RS256')
  const keys=createLocalJWKSet({keys:[await exportJWK(publicKey)]})
  const tokens={}
  for(const who of ['one','two']){
    await db.prepare('INSERT INTO admins(id,subject) VALUES (?,?)').bind(who,who).run()
    tokens[who]=await new SignJWT({type:'app'}).setProtectedHeader({alg:'RS256'}).setIssuedAt().setSubject(who)
      .setIssuer(issuer).setAudience('fixture').setExpirationTime('5m').sign(privateKey)
  }
  let mediaUsage=false
  async function call(path,body,who='one'){
    const req=new Request(origin+'/api/v1/admin/content'+path,{method:body?'POST':'GET',
      headers:{Origin:origin,'Content-Type':'application/json','Cf-Access-Jwt-Assertion':tokens[who]||''},body:JSON.stringify(body)})
    const auth=await authenticate(req,env,()=>keys)
    if(auth.status!==200)return new Response(null,{status:auth.status})
    return contentRoute(req,db,auth.actor,crypto.randomUUID(),mediaUsage)
  }
  const document=(headline,photo=null)=>({schema:1,sections:[{type:'copy',id:'s',headline,body:'Synthetic text',photo}]})
  const save=(name,revision,title,photo)=>call('/pages/'+name,{revision,document:document(title,photo)})
  const get=async path=>(await (await call(path)).json()).data
  assert.equal((await call('',undefined,'guest')).status,401)
  assert.match(await (await call('')).text(),/Desktop.*Tablet.*Mobile/)
  assert.match((await call('/client.js')).headers.get('Cache-Control'),/no-store/)
  assert.equal((await save('a',0,'<sample>')).status,200)
  assert.equal((await save('b',0,'B','unresolved')).status,200)
  assert.equal((await call('/pages/a/published')).status,404)
  assert.equal((await call('/publish-all',{revisions:{a:1,b:1}})).status,409)
  assert.equal((await get('/pages/a/history')).length,0)
  assert.equal((await call('/pages/a/publish',{revision:1},'two')).status,200)
  assert.equal((await get('/pages/a/published')).document.sections[0].headline,'<sample>')
  assert.equal((await call('/pages/b/published')).status,404)
  const race=await Promise.all([save('a',2,'First'),save('a',2,'Second')])
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  assert.equal((await save('b',1,'Ready')).status,200)
  assert.equal((await call('/publish-all',{revisions:{a:3}})).status,409)
  assert.equal((await call('/publish-all',{revisions:{a:3,b:2}})).status,200)
  assert.equal((await call('/pages/a/restore',{revision:4,version:1})).status,200)
  assert.equal((await get('/pages/a')).document.sections[0].headline,'<sample>')
  assert.equal((await get('/pages/a/published')).revision,3)
  assert.equal((await call('/pages/a/discard',{revision:5})).status,200)
  assert.deepEqual((await get('/pages/a')).document,(await get('/pages/a/published')).document)
  assert.equal((await get('/pages/a/history')).length,2)
  assert.equal((await db.prepare("SELECT actor_id FROM admin_activity WHERE action='content.publish'").first()).actor_id,'two')
  // Stand-in for D's FK contract only. The shared migration is tested at integration.
  await db.prepare('CREATE TABLE approvals(id TEXT PRIMARY KEY)').run()
  await db.prepare('CREATE TABLE media_published_usage(page_id TEXT,slot_id TEXT,approval_id TEXT REFERENCES approvals(id) ON DELETE CASCADE,PRIMARY KEY(page_id,slot_id))').run()
  mediaUsage=true
  await save('b',3,'Photo','approved')
  assert.equal((await call('/pages/b/publish',{revision:4})).status,409)
  await db.prepare("INSERT INTO approvals VALUES ('approved')").run()
  assert.equal((await call('/pages/b/publish',{revision:4})).status,200)
  assert.deepEqual((await db.prepare('SELECT * FROM media_published_usage').all()).results,[{page_id:'b',slot_id:'s',approval_id:'approved'}])
  await db.prepare("DELETE FROM approvals WHERE id='approved'").run()
  assert.equal((await db.prepare('SELECT * FROM media_published_usage').all()).results.length,0)

  const saveSections = (page, sections, revision = 0) => call('/pages/' + page, {
    revision, document: { schema: 1, sections },
  })
  const sections = [
    { id: 'cover', type: 'hero', headline: 'Cover', body: '<script>fixture</script>', photo: 'approved' },
    { id: 'work', type: 'gallery', headline: 'Work', photos: ['approved', 'another'] },
    { id: 'rates', type: 'packages', items: [{ name: 'Fixture', price: 'Text', hours: '', includes: ['One'], note: '' }] },
    { id: 'info', type: 'faq', groups: [{ title: 'Fixture', items: [{ q: 'Question?', a: 'Answer' }] }] },
    { id: 'reviews', type: 'testimonials', items: [{ quote: 'Synthetic quote', attribution: 'Fixture' }] },
    { id: 'contact', type: 'cta', headline: 'Contact', body: '', linkLabel: 'Inquire', href: '/inquire/' },
  ]
  const settings = { id: 'site', type: 'settings', email: 'site@example.invalid', phone: '',
    instagram: '', tiktok: '', pixiesetUrl: 'https://photos.example.invalid/' }
  const invalidSections = [
    { ...sections[0], headline: 'x'.repeat(241) },
    { ...sections[0], photo: 'https://example.invalid/photo' },
    { ...sections[1], photos: Array(25).fill('approved') },
    { ...sections[1], photos: [null] },
    { ...sections[2], items: [{ ...sections[2].items[0], includes: [12] }] },
    { ...sections[3], groups: [{ title: 'Fixture', items: [{ q: 'Question?' }] }] },
    { ...sections[4], items: [{ quote: 'Q', attribution: 'A', extra: 'No' }] },
    ...['//example.invalid', '/\\example.invalid', 'javascript:alert(1)', 'https://example.invalid'].map(href => ({ ...sections[5], href })),
    settings,
  ]
  for (const section of invalidSections) assert.equal((await saveSections('invalid',[section])).status,400)
  assert.equal((await saveSections('invalid',[sections[0], sections[0]])).status,400)
  assert.equal((await saveSections('settings',[sections[5]])).status,400)
  assert.equal((await saveSections('settings',[{...settings,pixiesetUrl:'http://photos.example.invalid'}])).status,400)
  assert.equal((await saveSections('settings',[settings])).status,200)
  assert.equal((await saveSections('launch',sections)).status,200)
  assert.deepEqual((await get('/pages/launch')).document.sections,sections)
  assert.equal((await call('/publish-all',{revisions:{launch:1,settings:1}})).status,409)
  assert.equal((await call('/pages/settings/published')).status,404)
  await db.prepare("INSERT INTO approvals VALUES ('approved'),('another')").run()
  assert.equal((await call('/publish-all',{revisions:{launch:1,settings:1}})).status,200)
  assert.deepEqual((await get('/pages/launch/published')).document.sections,sections)
  assert.deepEqual((await get('/pages/settings/published')).document.sections,[settings])
  const placements = () => db.prepare("SELECT slot_id,approval_id FROM media_published_usage WHERE page_id='launch' ORDER BY slot_id").all()
  assert.deepEqual((await placements()).results,[
    {slot_id:'cover',approval_id:'approved'}, {slot_id:'work:0',approval_id:'approved'},
    {slot_id:'work:1',approval_id:'another'},
  ])
  await db.prepare("DELETE FROM approvals WHERE id='approved'").run()
  assert.deepEqual((await placements()).results,[{slot_id:'work:1',approval_id:'another'}])
  assert.equal((await saveSections('launch',[{...sections[1],photos:['another']}],2)).status,200)
  assert.equal((await call('/pages/launch/publish',{revision:3})).status,200)
  assert.deepEqual((await placements()).results,[{slot_id:'work:0',approval_id:'another'}])
})
