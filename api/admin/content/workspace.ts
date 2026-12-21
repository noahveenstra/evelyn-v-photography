import { studioEnd, studioStart, studioStyles } from '../studio.ts'
import { original, photographs } from './site.ts'
import catalog from './site.json' with { type: 'json' }
import { sectionFields } from './model.ts'

const defaults = Object.fromEntries(Object.keys(catalog.placements).map(id => [id, original(id)]))

export function workspace(origin: string, packages: boolean) {
  const title = packages ? 'Packages' : 'Albums'
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | Evelyn V Photography</title><style>${studioStyles}
.studio .shelf { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:clamp(1rem,3vw,3rem); margin-top:2rem }
.shelf a { text-decoration:none; display:grid; align-content:start; gap:.65rem }
.shelf a:hover h2 { text-decoration:underline }
.shelf img { width:100%; aspect-ratio:4/5; object-fit:cover; background:var(--rule) }
.studio .work { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:3vw; align-items:start }
.studio .tools { position:sticky; top:0; z-index:2; background:var(--paper); padding:.75rem 0; margin-bottom:1rem; border-bottom:1px solid var(--rule); display:flex; flex-wrap:wrap; align-items:center; gap:.65rem }
.tools .status { flex:1 0 9rem }
.studio .shot { display:grid; grid-template-columns:24% minmax(0,1fr); gap:1rem; align-items:center; border-top:1px solid var(--rule); padding-block:1rem }
.shot img { width:100%; max-height:10rem; object-fit:contain }
.studio .shot button { padding:.4rem .55rem }
.studio .shot .actions { gap:.35rem }
.studio .shot small { display:block; margin-bottom:.55rem; overflow-wrap:anywhere }
.studio .proof { position:sticky; top:6rem; max-height:calc(100dvh - 7rem); overflow:auto }
.studio #preview { padding:8%; background:#eee9dc; color:#381e18; overflow-wrap:anywhere }
#preview h2 { text-align:center; margin-bottom:1em }
#preview article { padding:1rem 0; border-top:1px solid; white-space:pre-line }
#preview article p { margin-block:.6rem; color:inherit }
#preview img { display:block; width:100%; height:auto }
#preview a { display:block; margin-top:2rem }
#preview .study-preview { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; margin-top:1.5rem; padding-top:1.25rem; border-top:1px solid }
#preview .study-preview figure { margin:0 }
#preview .study-preview img { aspect-ratio:4/5; object-fit:cover }
#preview .study-preview figcaption { font-size:.82rem; margin-top:.35rem; text-decoration:underline }
.prints { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:2rem 10%; align-items:center }
.prints img:is(:nth-child(2),:nth-child(5)) { width:74%; justify-self:center }
.prints img:nth-child(3) { width:76% }
.prints img:nth-child(5):last-child { grid-column:1/-1; width:34% }
.covers { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7%; text-align:center; font-family:var(--display) }
.covers div:nth-child(2) { margin-top:28% }
.covers div:last-child { margin-top:8% }
.covers img { margin-bottom:.6rem }
.studio dialog { width:min(54rem,94vw); border:0; color:var(--ink); padding:1.5rem; background:var(--white) }
dialog::backdrop { background:#241b1cc4 }
.studio .choices { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(8rem,100%),1fr)); gap:1rem }
.studio .choices button { padding:0; border:0; align-self:center }
.choices img { display:block; width:100%; max-height:15rem; object-fit:contain }
.choices button:hover { outline:3px solid var(--primary) }
.studio .pair-fields { display:grid; grid-template-columns:1fr auto; align-items:end; gap:.5rem }
.studio .pair-fields button { padding:.5rem }
.studio .toggle [aria-pressed=true] { background:var(--ink); color:var(--white) }
.studio .jump { display:none }
.studio .shot button { min-width:2.75rem }
.studio .tools .status { color:var(--muted) }
#edit { scroll-margin-top:7rem }
@media(max-width:1080px) {
  .studio .jump { display:inline }
  .studio .work { grid-template-columns:minmax(0,1fr); gap:2rem }
  .studio .proof { position:static; max-height:none }
  .studio .tools { position:static }
}
@media(max-width:620px) {
  .studio .shelf { grid-template-columns:1fr }
  .shelf a { grid-template-columns:38% 1fr; align-items:end }
  .shelf img { grid-row:span 2 }
  .shelf small { align-self:start }
  .studio .shot { gap:.6rem }
}
</style>${studioStart(packages ? 'packages' : 'pages')}
<header class="lead"><div><h1>${title}</h1><p id="intro"></p></div><a id="view" class="text-link" href="${origin}/" target="_blank" rel="noopener">View website</a></header>
<div id="shelf" hidden></div>
<div id="tools" class="tools"><span role="status" id="status" class="status">Loading…</span>
<a class="jump text-link" href="#proof">Preview</a><button id="undo" disabled>Undo</button><button id="publish" class="primary" disabled>Publish</button></div>
<div class="work" hidden id="work">
<div id="edit" class="stack"></div>
<section class="proof stack" id="proof"><div class="actions toggle"><button id="draft">Draft preview</button><button id="live">Published</button></div>
<div id="preview"></div><p id="scope"></p><a class="jump text-link" href="#edit">Back to editing</a></section></div>
<dialog id="picker" aria-labelledby="choose"><header class="lead"><h2 id="choose">Choose a photo</h2><button id="close">Cancel</button></header>
<div class="stack"><h3>Uploaded photos</h3><div id="uploads"></div>
<a href="/api/v1/admin/media/library" target="_blank" rel="noopener">Upload photos in the library</a>
<h3>Original site photos</h3><div id="originals" class="choices"></div></div></dialog>
${studioEnd}<script type="module" src="/api/v1/admin/content/client.js"></script></body></html>`
}

export const workspaceClient = String.raw`
const defaults=${JSON.stringify(defaults)}
const placements=${JSON.stringify(catalog.placements)}
const photos=${JSON.stringify(photographs)}
const spec=${JSON.stringify(sectionFields.packages.items)}
const root='/api/v1/admin/content', media='/api/v1/admin/media'
const el=id=>document.getElementById(id)
const website=el('view').origin
const query=new URLSearchParams(location.search)
const packages=query.get('page')==='site-investment'
const album=query.get('album')
const covers=album==='covers'
const page=packages?'site-investment':covers?'site-portfolio':'site-portfolio-'+album
const path='/pages/'+page
const label=packages?'packages':covers?'covers':'album'
const block=d=>d.sections.find(s=>s.id===(packages?'investment':covers?'albums':'album'))
const maxPhotos=packages?12:7
// The original wedding offer sits beside the photographs. Edit its existing
// layout fields so the inline editor and Packages always read the same draft.
const featured=d=>d.sections.find(s=>s.id==='investment')
const quote=d=>d.sections.find(s=>s.id==='process-practical')
const packs=d=>d.sections.filter(s=>s.type==='packages')
const status=msg=>el('status').textContent=msg
let doc, published, revision, history=[], pending=false, saving, timer, dirty=false, busy=false, comparing=false
function add(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text!==undefined)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
}
function action(parent,text,fn,disabled=false){
  const b=add(parent,'button',text)
  b.disabled=disabled
  b.onclick=fn
  return b
}
function link(parent,text,href){
  const a=add(parent,'a',text)
  a.href=href
  return a
}
function image(parent,id,alt){
  const img=add(parent,'img')
  img.alt=alt
  img.loading='lazy'
  img.onerror=()=>{img.alt='Preview unavailable. '+alt}
  img.src=id.startsWith('static:')?media+'/studio-preview/'+id.slice(7):media+'/approved-preview/'+id
  return img
}
async function request(url,body){
  const response=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  if(response.status===401)throw Error('Sign in again to continue.')
  if(!response.ok){
    const code=(await response.json()).error.code
    throw Error(code==='unresolved_reference'?'A photo is unavailable. Replace it before publishing.':
      response.status===409?'This draft changed elsewhere. Reload before editing.':
      code==='invalid_document'?'Check your fields and use a full https:// link.':'Could not complete this change. Reload and try again.')
  }
  return (await response.json()).data
}
function update(){
  el('undo').disabled=busy||!history.length
  el('publish').disabled=busy||!(dirty||pending||saving)
}
async function save(){
  if(saving)await saving
  if(!pending)return
  pending=false
  status('Saving…')
  saving=request(root+path,{revision,document:doc}).then(result=>{
    revision=result.revision
    dirty=true
    if(!pending)status('Draft saved')
  }).catch(error=>{pending=true;throw error}).finally(()=>{saving=null;update()})
  await saving
  if(pending)await save()
}
function changed(){
  pending=true
  status('Unsaved changes')
  comparing=false
  preview()
  update()
  clearTimeout(timer)
  timer=setTimeout(()=>save().catch(e=>status(e.message)),450)
}
window.addEventListener('beforeunload',event=>{
  if(pending||saving||busy){event.preventDefault();event.returnValue=true}
})
function edit(fn){
  const controls=[...el('edit').querySelectorAll('button')]
  const focused=controls.indexOf(document.activeElement)
  history.push(structuredClone(doc))
  fn()
  render()
  if(focused>=0){
    const next=el('edit').querySelectorAll('button')
    const target=next[focused]
    const focus=target&&!target.disabled?target:[...next].find(b=>!b.disabled)
    focus?.focus({preventScroll:true})
  }
  changed()
}
function field(parent,title,owner,key,max,multi=false){
  const input=add(add(parent,'label',title),multi?'textarea':'input')
  input.value=owner[key]??''
  input.maxLength=max
  let record=true
  input.oninput=()=>{
    if(record)history.push(structuredClone(doc))
    record=false
    owner[key]=input.value
    changed()
  }
  input.onblur=()=>record=true
  return input
}
function photoList(d){
  const s=block(d)
  return s.photos.map((id,i)=>{
    const item={id:id||placements[page][i],alt:s.values['Photo description '+(i+1)]}
    if(packages){
      const lk='Photo link '+(i+1), tk='Photo link text '+(i+1)
      item.link=Object.hasOwn(s.values,lk)?s.values[lk]:i===2?(s.values['Destination 2']||''):''
      item.linkText=Object.hasOwn(s.values,tk)?s.values[tk]:i===2?(s.values['Link text 2']||''):''
    }
    return item
  })
}
function replace(items){
  const s=block(doc)
  s.photos=items.map(item=>item.id)
  for(let i=1;i<=maxPhotos;i++){
    const key='Photo description '+i
    if(i>items.length){
      if(i>placements[page].length)delete s.values[key]
      if(packages){delete s.values['Photo link '+i];delete s.values['Photo link text '+i]}
      continue
    }
    const alt=items[i-1].alt
    s.values[key]=alt
    if(packages){
      const href=(items[i-1].link||'').trim()
      const label=items[i-1].linkText||''
      if(href||i===3)s.values['Photo link '+i]=href
      else delete s.values['Photo link '+i]
      if(label||i===3)s.values['Photo link text '+i]=label
      else delete s.values['Photo link text '+i]
    }
    if(!covers&&!packages&&i<=placements[page].length)s.values['Accessible name '+i]='Enlarge photograph: '+alt
  }
  if(packages){
    s.values['Destination 2']=(items[2]?.link||'').trim()
    s.values['Link text 2']=items[2]?.linkText||''
  }
}
function preview(){
  const d=comparing?published:doc, box=el('preview')
  const oldScroll=el('proof').scrollTop
  el('draft').setAttribute('aria-pressed',String(!comparing))
  el('live').setAttribute('aria-pressed',String(comparing))
  box.replaceChildren()
  if(packages){
    const items=packs(d).flatMap(s=>s.items).filter(p=>[p.name,p.price,p.hours,p.note,...p.includes].some(v=>v.trim()))
    const {values,hidden}=featured(d)
    if(hidden)add(box,'p','The featured package is hidden.')
    else items.unshift({
      name:values['Heading 2'], price:values['Heading 3'], note:values['Text 1'],
      hours:values.hours, includes:(values.inclusions||'').split('\n')
    })
    if(!quote(d).hidden){
      const offer=quote(d).values
      items.push({name:offer['Heading 3'],note:offer['Text 1'],includes:[]})
    }
    for(const p of items){
      const row=add(box,'article')
      add(row,'h2',p.name)
      if(p.price)add(row,'strong',p.price)
      if(p.hours)add(row,'p',p.hours)
      add(row,'p',p.note)
      if(p.includes.some(item=>item.trim())){
        const ul=add(row,'ul')
        for(const item of p.includes)if(item.trim())add(ul,'li',item)
      }
    }
    const study=photoList(d)
    if(!hidden&&study.length){
      const grid=add(box,'div',undefined,'study-preview')
      for(const {id,alt,link:href,linkText} of study){
        const fig=add(grid,'figure')
        image(fig,id,alt)
        if(href)add(fig,'figcaption',linkText||href)
      }
    }
    el('proof').scrollTop=oldScroll
    return
  }
  const s=block(d)
  if(s.hidden){add(box,'p','This section is hidden on the website.');return}
  add(box,'h2',s.values['Heading 1'])
  const grid=add(box,'div',undefined,covers?'covers':'prints')
  photoList(d).forEach(({id,alt},i)=>{
    const target=covers?add(grid,'div'):grid
    image(target,id,alt)
    if(covers)add(target,'span',s.values['Link text '+(i+1)])
  })
  if(!covers){
    const href=s.values['Destination 2']
    if(/^https:\/\//.test(href)){
      const a=link(box,s.values['Link text 2'],href)
      a.target='_blank';a.rel='noopener noreferrer'
    }
  }
  el('proof').scrollTop=oldScroll
}
async function choose(index){
  const items=photoList(doc)
  el('choose').textContent=index===items.length?'Add a photo':covers?'Replace '+block(doc).values['Link text '+(index+1)]+' cover':'Replace photo '+(index+1)
  const uploads=el('uploads')
  uploads.className='choices'
  uploads.textContent='Loading…'
  el('originals').replaceChildren()
  function option(parent,id,alt){
    const b=action(parent,'',()=>{
      const prev=items[index]
      items[index]=packages?{id,alt,link:prev?.link||'',linkText:prev?.linkText||''}:{id,alt}
      el('picker').close()
      edit(()=>replace(items))
    })
    image(b,id,alt||'Use photograph')
  }
  for(const [id,alt] of Object.entries(photos))option(el('originals'),id,alt)
  el('picker').showModal()
  let active=true
  const refresh=async()=>{
    try{
      while((await request(media+'/ready',{})).remaining){}
      const {assets}=await request(media)
      if(!active)return
      uploads.className='choices'
      uploads.replaceChildren()
      for(const a of assets)if(a.approval_id)option(uploads,a.approval_id,a.approved_alt)
      if(!uploads.childElementCount){uploads.className=''; uploads.textContent='No uploaded photos yet.'}
    }catch(e){if(active)uploads.textContent=e.message}
  }
  window.addEventListener('focus',refresh)
  el('picker').onclose=()=>{active=false;window.removeEventListener('focus',refresh)}
  await refresh()
}
function move(items,i,offset){
  items.splice(i+offset,0,...items.splice(i,1))
}
function render(){
  const panel=el('edit')
  panel.replaceChildren()
  if(packages){
    const first=featured(doc)
    const hero=add(panel,'fieldset',undefined,'stack')
    add(hero,'legend','Featured package')
    if(first.hidden)action(hero,'Show on Investment',()=>edit(()=>first.hidden=false))
    field(hero,'Featured package name',first.values,'Heading 2',8000)
    field(hero,'Featured price',first.values,'Heading 3',8000)
    add(hero,'p','This price also appears in the FAQ.')
    field(hero,'Coverage hours',first.values,'hours',80)
    field(hero,'Featured description',first.values,'Text 1',8000,true)
    field(hero,'What’s included (one per line)',first.values,'inclusions',8000,true)
    const tools=add(panel,'div',undefined,'actions')
    const section=packs(doc)[0]
    action(tools,'Add package',()=> {
      edit(()=>{
        let group=section
        if(!group){
          group={id:crypto.randomUUID(),type:'packages',items:[]}
          doc.sections.splice(doc.sections.findIndex(s=>s.id==='investment')+1,0,group)
        }
        group.items.push({name:'',price:'',hours:'',includes:[],note:''})
      })
      panel.querySelectorAll('fieldset')[packs(doc)[0].items.length].querySelector('input').focus()
    },section?.items.length>=spec.count).id='addPackage'
    for(const {items} of packs(doc))items.forEach((p,i)=>{
      const row=add(panel,'fieldset',undefined,'stack')
      add(row,'legend','Additional package '+(i+1))
      for(const key of ['name','price','hours','note']){
        const f=spec.item[key]
        field(row,f.label,p,key,f.max,f.multiline)
      }
      p.includes.forEach((_,j)=>{
        const pair=add(row,'div',undefined,'pair-fields')
        field(pair,'Inclusion',p.includes,j,spec.item.includes.item.max)
        action(pair,'Remove',()=>edit(()=>p.includes.splice(j,1))).setAttribute('aria-label','Remove inclusion '+(j+1))
      })
      const actions=add(row,'div',undefined,'actions')
      action(actions,'Add inclusion',()=>edit(()=>p.includes.push('')),p.includes.length>=spec.item.includes.count)
      if(i)action(actions,'Move up',()=>edit(()=>move(items,i,-1)))
      action(actions,'Remove package',()=>edit(()=>items.splice(i,1)))
    })
    const study=add(panel,'fieldset',undefined,'stack')
    const studyPhotos=photoList(doc)
    add(study,'legend','Right-side photos ('+studyPhotos.length+')')
    studyPhotos.forEach((item,i)=>{
      const {id,alt}=item
      const row=add(study,'div',undefined,'shot')
      image(row,id,alt)
      const info=add(row,'div',undefined,'stack')
      add(info,'h3','Photo '+(i+1))
      add(info,'small',alt)
      const buttons=add(info,'div',undefined,'actions')
      action(buttons,'Replace',()=>choose(i))
      for(const offset of [-1,1]){
        const b=action(buttons,offset<0?'↑':'↓',()=>edit(()=>{move(studyPhotos,i,offset);replace(studyPhotos)}),!studyPhotos[i+offset])
        b.setAttribute('aria-label','Move photo '+(i+1)+(offset<0?' earlier':' later'))
      }
      action(buttons,'Remove',()=>edit(()=>{studyPhotos.splice(i,1);replace(studyPhotos)}),studyPhotos.length<=1)
      const urlInput=add(add(info,'label','Link URL (optional)'),'input')
      urlInput.value=item.link||''
      urlInput.maxLength=1024
      urlInput.placeholder='/portfolio/weddings/ or https://…'
      let recUrl=true
      urlInput.oninput=()=>{if(recUrl)history.push(structuredClone(doc));recUrl=false;item.link=urlInput.value;replace(studyPhotos);changed()}
      urlInput.onblur=()=>recUrl=true
      const textInput=add(add(info,'label','Link label (optional)'),'input')
      textInput.value=item.linkText||''
      textInput.maxLength=240
      textInput.placeholder='see the wedding album →'
      let recText=true
      textInput.oninput=()=>{if(recText)history.push(structuredClone(doc));recText=false;item.linkText=textInput.value;replace(studyPhotos);changed()}
      textInput.onblur=()=>recText=true
    })
    if(studyPhotos.length<maxPhotos)action(study,'Add photo',()=>choose(studyPhotos.length)).id='addInvestmentPhoto'
    else add(study,'p','This page has all twelve right-side photos. Replace or remove one to change the selection.')
    const sessions=quote(doc)
    const row=add(panel,'fieldset',undefined,'stack')
    add(row,'legend','By request')
    if(sessions.hidden)add(row,'p','The details section is hidden on Investment.')
    field(row,'Service name',sessions.values,'Heading 3',8000)
    field(row,'Quote invitation',sessions.values,'Text 1',8000,true)
    return
  }
  const s=block(doc)
  if(s.hidden)action(panel,'Show on website',()=>edit(()=>s.hidden=false))
  const items=photoList(doc)
  add(panel,'h2',covers?'Portfolio covers':items.length+(items.length===1?' photo':' photos'))
  items.forEach(({id,alt},i)=>{
    const row=add(panel,'div',undefined,'shot')
    image(row,id,alt)
    const info=add(row,'div')
    add(info,'h3',covers?s.values['Link text '+(i+1)]:'Photo '+(i+1))
    add(info,'small',alt)
    const buttons=add(info,'div',undefined,'actions')
    action(buttons,'Replace',()=>choose(i))
    if(!covers){
      for(const offset of [-1,1]){
        const b=action(buttons,offset<0?'↑':'↓',()=>edit(()=>{move(items,i,offset);replace(items)}),!items[i+offset])
        b.setAttribute('aria-label','Move photo '+(i+1)+(offset<0?' earlier':' later'))
      }
      action(buttons,'Remove',()=>edit(()=>{items.splice(i,1);replace(items)}),items.length<=1)
    }
  })
  if(!covers){
    if(items.length<7)action(panel,'Add photo',()=>choose(items.length))
    else add(panel,'p','This album has all seven photos. Replace or remove one to change the selection.')
    field(panel,'Pixieset link',s.values,'Destination 2',1024).type='url'
  }
}
async function shelf(){
  el('tools').hidden=true
  const list=el('shelf')
  list.hidden=false
  el('intro').textContent='Choose an album to arrange its photos. Covers appear on the portfolio overview.'
  el('view').href=website+'/portfolio/'
  el('view').textContent='View portfolio'
  list.textContent='Loading albums…'
  const ids=Object.keys(placements).filter(id=>id.startsWith('site-portfolio-'))
  const [index,...albums]=await Promise.all(['site-portfolio',...ids].map(id=>request(root+'/pages/'+id)))
  list.replaceChildren()
  const s=index.document.sections.find(s=>s.id==='albums')
  const grid=add(list,'div',undefined,'shelf')
  albums.forEach(({document,dirty},i)=>{
    const key=ids[i].slice('site-portfolio-'.length)
    const a=link(grid,'','?album='+key)
    image(a,s.photos[i]||placements['site-portfolio'][i],s.values['Photo description '+(i+1)])
    add(a,'h2',block(document).values['Heading 1'])
    add(a,'small',block(document).photos.length+' photos'+(dirty?' · Draft saved':''))
  })
  link(list,index.dirty?'Edit covers · Draft saved':'Edit covers','?album=covers').className='button'
  list.prepend(list.lastChild)
}
async function start(){
  if(!Object.hasOwn(defaults,page))return shelf()
  const name=packages?'Investment':covers?'Portfolio':'Portfolio / '+defaults[page].sections.find(s=>s.id==='album').values['Heading 1']
  if(!packages)link(document.querySelector('.lead div'),'All albums','?').className='text-link'
  document.querySelector('h1').textContent=packages?'Packages':covers?'Album covers':name.split(' / ')[1]
  el('intro').textContent=packages?'Package details appear on Investment.':covers?'Changing a cover leaves the photos inside the album alone.':'Reorder or replace photos here. Removing a photo keeps it in the library.'
  el('view').href=website+(packages?'/investment/':covers?'/portfolio/':'/portfolio/'+album+'/')
  el('view').textContent='View '+name
  el('scope').textContent='Preview of '+name+'. Publishing updates this page, including any saved inline edits.'
  const row=await request(root+path)
  doc=row.document;revision=row.revision;dirty=!!row.dirty
  const pages=await request(root+'/pages')
  published=pages.find(p=>p.id===page)?.published?(await request(root+path+'/published')).document:defaults[page]
  // A publish commits one entire snapshot. Flag saved edits outside this
  // preview before publishing so a package change cannot silently ship copy.
  const outside=d=>JSON.stringify(d.sections.filter(s=>packages?s.type!=='packages':s!==block(d)).map(s=>{
    if(!['investment','process-practical'].includes(s.id))return s
    const values={...s.values}
    for(const key of s.id==='investment'?['Heading 2','Heading 3','Text 1','hours','inclusions']:['Heading 3','Text 1'])delete values[key]
    if(s.id==='investment')for(const key of Object.keys(values))if(key.startsWith('Photo description ')||key.startsWith('Photo link ')||key==='Destination 2'||key==='Link text 2')delete values[key]
    return s.id==='investment'?{...s,photos:[],values}:{...s,values}
  }))
  let otherEdits=outside(doc)!==outside(published)
  if(otherEdits)status('Also contains other page edits')
  el('publish').textContent='Publish '+label
  el('publish').onclick=async()=>{
    if(otherEdits&&!confirm('This draft includes changes outside the preview. Publish all changes on '+name+'?'))return
    busy=true;update();clearTimeout(timer)
    el('edit').inert=true
    try{
      await save()
      const result=await request(root+path+'/publish',{revision})
      revision=result.revision;dirty=false
      published=structuredClone(doc)
      otherEdits=false
      history=[]
      preview()
      status('Published')
    }catch(e){status(e.message)}
    finally{busy=false;el('edit').inert=false;update()}
  }
  el('undo').onclick=()=>{doc=history.pop();render();changed()}
  el('close').onclick=()=>el('picker').close()
  el('draft').onclick=()=>{comparing=false;preview()}
  el('live').onclick=()=>{comparing=true;preview()}
  el('work').hidden=false
  render();preview();update()
  if(!otherEdits)status(dirty?'Draft saved':'No unpublished changes')
}
start().catch(e=>{el('shelf').hidden=true;el('tools').hidden=false;status(e.message)})
`
