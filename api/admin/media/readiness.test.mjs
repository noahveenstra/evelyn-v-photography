import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import jpeg from 'jpeg-js'
import { readPlacedVariant } from './published.ts'

test('uploads and edits are ready automatically while existing placements keep immutable snapshots', async (t) => {
  const origin = 'https://media.example.invalid',
    issuer = 'https://synthetic-media.cloudflareaccess.com'
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test' }
  const bundle = await build({
    entryPoints: ['api/worker.ts'],
    bundle: true,
    loader: { '.html': 'text' },
    write: false,
    format: 'esm',
    platform: 'browser',
  })
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: 'media',
          modules: true,
          script: bundle.outputFiles[0].text,
          compatibilityDate: '2026-11-23',
          d1Databases: ['CMS_DB'],
          r2Buckets: ['ORIGINALS', 'STAGING', 'DERIVATIVES'],
          bindings: {
            APP_ENV: 'local',
            ACCESS_ISSUER: issuer,
            ACCESS_AUDIENCE: 'synthetic',
            ADMIN_ORIGIN: origin,
            ACCESS_MFA_POLICY: 'required',
          },
          outboundService: (request) => {
            assert.equal(request.url, issuer + '/cdn-cgi/access/certs')
            return Response.json({ keys: [jwk] })
          },
        },
      ],
    }),
  )
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('CMS_DB'),
    stores = {}
  for (const name of ['ORIGINALS', 'STAGING', 'DERIVATIVES'])
    stores[name] = await mf.getR2Bucket(name)
  for (const migration of ['0001_foundation', '0002_admin', '0010_content', '0020_media', '0021_media_preparation']) {
    for (const statement of (
      await readFile('api/migrations/cms/' + migration + '.sql', 'utf8')
    )
      .split(';')
      .filter((s) => s.trim()))
      await db.prepare(statement).run()
  }
  // Exercise upgrading a populated database, including the foreign-key placement.
  await db.prepare("INSERT INTO media_assets(id,checksum,name,width,height,render_id) VALUES('migration','migration','Migration',1,1,'migration')").run()
  await db.prepare("INSERT INTO media_approvals VALUES('migration','migration','migration','','','[0.5,0.5]')").run()
  await db.prepare("INSERT INTO media_published_usage VALUES('migration','hero','migration')").run()
  for (const sql of (await readFile('api/migrations/cms/0022_media_snapshots.sql','utf8')).split(';').filter(s=>s.trim())) await db.prepare(sql).run()
  assert.equal(await db.prepare("SELECT approval_id FROM media_published_usage WHERE page_id='migration'").first('approval_id'),'migration')
  assert.equal((await db.prepare('PRAGMA foreign_key_check').all()).results.length,0)
  await db.prepare("DELETE FROM media_approvals WHERE id='migration'").run()
  assert.equal(await db.prepare('SELECT count(*) n FROM media_published_usage').first('n'),0)
  await db.prepare("DELETE FROM media_assets WHERE id='migration'").run()
  await db
    .prepare("INSERT INTO admins(id,subject) VALUES ('actor','fixture')")
    .run()
  const token = await new SignJWT({ type: 'app' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setSubject('fixture')
    .setIssuer(issuer)
    .setAudience('synthetic')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey)
  const root = origin + '/api/v1/admin/media'
  const headers = { 'Cf-Access-Jwt-Assertion': token, Origin: origin }
  const get = (path) => mf.dispatchFetch(root + path, { headers })
  const post = (path, body) =>
    mf.dispatchFetch(root + path, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  const data = async (response, status = 200) => {
    const r = await response,
      b = await r.json()
    assert.equal(r.status, status, JSON.stringify(b))
    return b.data
  }
  assert.equal((await mf.dispatchFetch(root + '/ready', {method:'POST'})).status, 401)
  const generated = jpeg.encode({width:32,height:16,data:Buffer.alloc(32*16*4,126)},82).data
  const upload = () => mf.dispatchFetch(root+'/upload?name=Automatic', {method:'POST',headers:{...headers,'Content-Type':'image/jpeg'},body:generated})
  const {id}=await data(upload(),201)
  let state=await data(get(''))
  let asset=state.assets.find(a=>a.id===id)
  assert.ok(asset.approval_id)
  assert.equal(asset.revision,1)
  const first=asset.approval_id
  assert.ok(await stores.DERIVATIVES.head(first+'/320.png'))
  assert.equal(await readPlacedVariant({CMS_DB:db,DERIVATIVES:stores.DERIVATIVES},'fixture','hero',first,320),null)
  await db.prepare('INSERT INTO media_published_usage VALUES(?,?,?)').bind('fixture','hero',first).run()
  await data(post('/'+id+'/edit',{revision:asset.revision,alt:'Updated description'}))
  state=await data(get(''));asset=state.assets.find(a=>a.id===id)
  assert.notEqual(asset.approval_id,first)
  assert.equal(asset.approved_alt,'Updated description')
  const prior=await readPlacedVariant({CMS_DB:db,DERIVATIVES:stores.DERIVATIVES},'fixture','hero',first,320)
  assert.equal(prior.alt,'')
  assert.equal(await db.prepare('SELECT count(*) n FROM media_published_usage').first('n'),1)
  assert.equal((await data(upload())).duplicate,true)
  assert.equal((await data(get(''))).assets.length,1)
  const second=asset.approval_id
  for(let i=0;i<11;i++) await db.prepare('INSERT INTO media_assets(id,checksum,name,width,height,render_id) VALUES(?,?,?,?,?,?)').bind('legacy-'+i,'legacy-'+i,'Legacy',32,16,asset.render_id).run()
  const [a,b]=await Promise.all([data(post('/ready',{})),data(post('/ready',{}))])
  assert.ok(a.prepared<=10 && b.prepared<=10)
  while((await data(post('/ready',{}))).remaining) {}
  state=await data(get(''))
  assert.equal(state.assets.length,12)
  assert.ok(state.assets.every(a=>a.approval_id))
  assert.equal((await data(post('/ready',{}))).prepared,0)
  assert.equal(state.assets.find(a=>a.id===id).approval_id,second)
  const objectsBefore=(await stores.DERIVATIVES.list()).objects.length
  await db.prepare("INSERT INTO media_assets(id,checksum,name,width,height,render_id) VALUES('incomplete','incomplete','Incomplete',1,1,'incomplete')").run()
  await stores.STAGING.put('incomplete/320.png','fixture')
  assert.equal((await post('/ready',{})).status,503)
  assert.equal(await db.prepare("SELECT count(*) n FROM media_approvals WHERE asset_id='incomplete'").first('n'),0)
  assert.equal((await stores.DERIVATIVES.list()).objects.length,objectsBefore)
  await stores.STAGING.put('incomplete/1280.png','fixture')
  assert.equal((await data(post('/ready',{}))).remaining,0)
  await data(post('/'+id+'/withdraw',{revision:asset.revision}))
  assert.equal(await readPlacedVariant({CMS_DB:db,DERIVATIVES:stores.DERIVATIVES},'fixture','hero',first,320),null)
  await data(post('/ready',{}))
  assert.equal(await db.prepare('SELECT count(*) n FROM media_published_usage').first('n'),0)
  assert.notEqual((await data(get(''))).assets.find(a=>a.id===id).approval_id,second)
})
