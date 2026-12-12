import { fixed, original, photographs, siteIds } from './site.ts'
import { sectionFields } from './model.ts'
import { studioEnd, studioStart, studioStyles } from '../studio.ts'

const descriptions: Record<string, Record<string, string[]>> = {}
for (const page of siteIds) {
  descriptions[page] = {}
  for (const section of original(page)?.sections ?? [])
    descriptions[page][section.id] = section.photos.map((_, i) => section.values['Photo description ' + (i+1)])
}
const root = '/api/v1/admin/content'
export const harness = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Website pages | Evelyn V Photography</title>
<style>${studioStyles}
.studio #controls { border: 0; padding: 0 }
.page-workspace { display: grid; grid-template-columns: minmax(9rem,13rem) minmax(0,1fr); gap: 1.75rem; align-items: start }
.page-settings { background: var(--white); padding: .75rem; border: 1px solid var(--rule) }
.index-head { padding-block: .25rem .75rem }
.studio .index-head h2 { font: 650 1rem/1.3 var(--body); letter-spacing: 0 }
#pageIndex { list-style: none; margin: 0; padding: 0; border-bottom: 1px solid var(--rule) }
.studio #pageIndex button { justify-content: space-between; width: 100%; border: 0; border-top: 1px solid var(--rule); background: transparent; text-align: left; border-radius: 0; padding: .54rem; overflow-wrap: anywhere }
.studio #pageIndex button[aria-current] { background: var(--wash); color: var(--primary); font-weight: 700 }
.studio #pageIndex button:hover { background: var(--wash) }
.studio .index-compact { display: none }
.page-settings details { border-bottom: 1px solid var(--rule); padding-block: .55rem }
.page-settings summary, .release-tools summary { min-height: 2.5rem; padding-top: .55rem; font-weight: 600 }
.quiet-box { padding-block: .55rem; display: grid; gap: .65rem }
.page-editor { min-width: 0; display: grid; grid-template-columns: minmax(0,1fr); align-content: start; gap: .95rem }
.editor-head { display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: .65rem 1rem; border-bottom: 1px solid var(--line); padding: .5rem 0 .8rem }
.editor-head .badge { display: block; margin-top: .25rem }
.release-tools { border-bottom: 1px solid var(--rule); }
.release-tools .quiet-box { grid-template-columns: repeat(auto-fit,minmax(min(100%,10rem),1fr)); align-items: end }
.editor-view { min-width: min(100%,10rem) }
#canvas { min-width: 0; max-width: 100%; margin: 0 auto; display: grid; grid-template-columns: minmax(0,1fr); background: var(--white) }
#canvas section { min-width: 0; display: grid; gap: .75rem; padding: clamp(.75rem,2vw,1.5rem); border-top: 1px solid var(--rule) }
#canvas section:last-child { border-bottom: 1px solid var(--rule) }
#canvas .package-row { display: grid; gap: .85rem; padding: 1rem; min-width: 0 }
#canvas .package-row textarea { min-height: 7rem; resize: vertical }
#canvas .package-row fieldset { min-width: 0 }
#canvas h3 { font-size: 1.11rem }
#canvas img { display: block; max-width: min(100%,32rem); max-height: 16rem; object-fit: contain; aspect-ratio: 3/2; background: var(--paper) }
#canvas summary { cursor: pointer; font-weight: 650; padding: .45rem 0 }
#canvas .layout-fields { display: grid; gap: 1rem; padding: .85rem 0 }
#canvas .layout-fields textarea { min-height: 6rem; resize: vertical }
#canvas .layout-fields label { min-width: 0 }
#canvas .layout-fields :is(input,select) { width: 100%; min-width: 0; max-width: 100% }
#canvas .layout-fields fieldset { display: grid; gap: .6rem; min-width: 0 }
.section-tools { display: flex; gap: .4rem; flex-wrap: wrap; padding-top: .45rem }
.section-tools button:last-child { margin-left: auto }
.editor-tools { border-top: 1px solid var(--line); padding-top: .8rem }
#otherTypes { display: flex; gap: .5rem; align-items: end; flex-wrap: wrap }
@media (max-width: 1000px) {
  .page-workspace { grid-template-columns: minmax(0,1fr) }
  .studio .index-compact { display: grid }
  #pageIndex { display: none }
  .page-settings { display: grid; gap: .5rem }
  .page-settings details { padding-block: .2rem }
  .index-head { display: none }
}
</style>${studioStart('pages')}
<header class="lead"><h1>Website pages</h1></header>
<fieldset id="controls" aria-label="Page editor">
  <div class="page-workspace">
    <aside class="page-settings" aria-label="Page index">
      <div class="index-head"><h2>Page index</h2></div>
      <ul id="pageIndex"></ul>
      <label class="index-compact">Page <select id="pages"></select></label>
      <details id="newPage"><summary>New page</summary>
        <div class="quiet-box"><label>Page address <input id="newId" maxlength="64" placeholder="e.g. about"></label><button id="create">Create page</button></div>
      </details>
    </aside>
    <div class="page-editor">
      <header class="editor-head">
        <div><h2 id="pageTitle">Page editor</h2><span id="pageState" class="badge" hidden></span></div>
        <div class="actions" id="release" hidden><button id="addPackage" hidden>Add package</button><button class="primary" id="publish">Publish page</button></div>
      </header>
      <div class="actions">
        <label class="editor-view" id="widthField" hidden>Preview width <select id="width"><option value="1200">Desktop</option><option value="768">Tablet</option><option value="375">Mobile</option></select></label>
        <p id="status" class="status" role="status"></p>
      </div>
      <details class="release-tools" id="history" hidden><summary>Draft and version history</summary>
        <div class="quiet-box"><button id="reload">Reload saved draft</button><button id="discard">Discard draft</button><button id="publishAll">Publish all outstanding pages</button>
        <label>Published history <select id="versions"></select></label><button id="restore">Restore version as draft</button></div>
      </details>
      <div id="emptyPage" class="empty"><strong>No page selected</strong><span>Choose a page or create one to start editing.</span></div>
      <div id="canvas"></div>
      <div class="editor-tools stack" id="editorTools" hidden>
        <div class="actions"><button class="primary" id="add">Add copy section</button><button id="undo">Undo</button><button id="redo">Redo</button></div>
        <div id="otherTypes"><label>Section type <select id="type"><option value="hero">Hero</option><option value="gallery">Gallery</option><option value="packages">Packages</option><option value="faq">FAQ</option><option value="testimonials">Testimonials</option><option value="cta">Call to action</option></select></label>
        <button id="addType">Add selected section</button></div>
      </div>
    </div>
  </div>
</fieldset>${studioEnd}
<script type="module" src="${root}/client.js"></script></body></html>`

export const client = String.raw`
const root='/api/v1/admin/content'
const fields=${JSON.stringify(sectionFields)}
const fixed=${JSON.stringify(fixed)}
const photographs=${JSON.stringify(photographs)}
const descriptions=${JSON.stringify(descriptions)}
const siteIds=${JSON.stringify(siteIds)}
let picker, selectPhoto
window.addEventListener('evp:choose-photo', event => {
  const popup = window.open('/api/v1/admin/media/library', 'evp-media-picker', 'popup')
  if (!popup) return
  event.preventDefault()
  picker = popup
  selectPhoto = event.detail.select
})
window.addEventListener('message', event => {
  if (!picker || event.origin !== location.origin || event.source !== picker ||
      event.data?.type !== 'evp.media.selected' || typeof event.data.approvalId !== 'string') return
  const select = selectPhoto
  picker = selectPhoto = null
  select(event.data.approvalId,event.data.alt)
})
const el=id=>document.getElementById(id)
let page='', rev=0, doc, before=[], after=[], timer, pending=false, saving, blocked=false, list=[]
const status=text=>el('status').textContent=text
async function api(path,body){
  const r=await fetch(root+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const json=await r.json()
  if(!r.ok) {
    const error=Error(r.status===409?'Conflict or unresolved photo. Review your changes or reload the saved draft.':
      json.error.code==='invalid_document'?'Check the section fields and link formats.':json.error.code)
    error.status=r.status
    throw error
  }
  return json.data
}
function changed(){
  pending=true
  el('publish').disabled=false
  el('publish').setAttribute('aria-disabled','false')
  status('Unsaved changes')
  clearTimeout(timer)
  timer=setTimeout(()=>flush().catch(e=>status(e.message)),450)
}
async function flush(){
  if(blocked) throw Error('Reload the saved draft to continue.')
  if(saving) await saving
  if(!pending) return
  pending=false
  saving=api('/pages/'+page,{revision:rev,document:doc}).then(r=>{
    rev=r.revision
    const item=list.find(x=>x.id===page)
    el('discard').disabled=false
    item.revision=rev
    item.dirty=1
    showPageState()
    if(!pending) status('Draft saved')
  }).catch(e=>{blocked=e.status===409;pending=true;throw e}).finally(()=>saving=null)
  await saving
  if(pending) await flush()
}
function remember(){before.push(structuredClone(doc));after=[]}
function button(parent,title,action,disabled=false){
  const control=document.createElement('button')
  control.textContent=title
  control.disabled=disabled
  control.onclick=action
  parent.append(control)
  return control
}
function edit(change){remember();change();changed()}
function initial(field){
  if(field.item)return []
  if(typeof field.label==='string')return ''
  return Object.fromEntries(Object.entries(field).map(([name,child])=>[name,initial(child)]))
}
function newSection(type){
  const section={id:crypto.randomUUID(),type,...initial(fields[type])}
  if(type==='copy'||type==='hero')section.photo=null
  return section
}
function pickPhoto(s,apply){
  const owner=page
  const handled=!window.dispatchEvent(new CustomEvent('evp:choose-photo',{cancelable:true,detail:{
    pageId:page,sectionId:s.id,select(approvalId,alt){
      if(owner!==page||!doc.sections.includes(s)||typeof approvalId!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(approvalId))return
      apply(approvalId,alt)
    }
  }}))
  if(!handled)status('The photo library could not be opened.')
}
function fieldControl(parent,field,owner,name,photoSection){
  if(field.item){
    const box=document.createElement('fieldset'), legend=document.createElement('legend')
    legend.textContent=field.label
    box.append(legend)
    parent.append(box)
    const entries=owner[name]
    entries.forEach((item,index)=>{
      const row=document.createElement('fieldset'), title=document.createElement('legend')
      if(field===fields.packages.items)row.className='package-row'
      title.textContent=field.item.label || (row.className==='package-row'?'Package':field.label)+' '+(index+1)
      row.append(title)
      box.append(row)
      if(field.item.label)fieldControl(row,field.item,entries,index)
      else controls(row,field.item,item)
      for(const [title,offset] of [['Earlier',-1],['Later',1]])button(row,title,()=>{
        edit(()=>entries.splice(index+offset,0,...entries.splice(index,1)));render()
      },!entries[index+offset])
      button(row,'Remove item',()=>{edit(()=>entries.splice(index,1));render()})
    })
    if(field.item.format==='approval') {
      button(box,'Add library photo',()=>pickPhoto(owner,id=>{
        if(entries.length>=field.count)return
        edit(()=>entries.push(id));render()
      }),entries.length>=field.count)
    } else {
      const action=field===fields.packages.items?'Add another package':field===fields.packages.items.item.includes?'Add inclusion':'Add item'
      button(box,action,()=>{edit(()=>entries.push(initial(field.item)));render()},entries.length>=field.count)
    }
    return
  }
  const label=document.createElement('label'), input=document.createElement(field.multiline?'textarea':'input')
  label.textContent=field.label
  label.append(input)
  parent.append(label)
  input.value=owner[name]||''
  input.maxLength=field.max
  const nullable=name==='photo'||!!photoSection
  const image=field.format==='approval'?document.createElement('img'):null
  let choice
  function replacePhoto(id,alt){
    edit(()=>{
      owner[name]=id
      if(!photoSection||typeof alt!=='string')return
      const label='Photo description '+(name+1)
      const values=photoSection.values
      const accessible=Object.keys(values).find(k=>values[k]==='Enlarge photograph: '+values[label])
      if(accessible)values[accessible]='Enlarge photograph: '+alt
      values[label]=alt
    })
    if(photoSection)render()
    else{input.value=id||'';updatePhoto()}
  }
  if(photoSection){
    const reuse=document.createElement('label')
    reuse.textContent='Reuse a site photo'
    choice=document.createElement('select')
    choice.append(new Option('Original or library selection',''))
    for(const [id,alt] of Object.entries(photographs))choice.append(new Option(alt||id.slice(7),id))
    choice.onchange=()=>replacePhoto(choice.value||null,photographs[choice.value]??originalAlt())
    reuse.append(choice);parent.append(reuse)
  }
  function updatePhoto(){
    if(!image)return
    image.hidden=!/^[a-zA-Z0-9_-]{1,64}$/.test(owner[name]||'')
    if(photoSection)choice.value=Object.hasOwn(photographs,owner[name])?owner[name]:''
    if(image.hidden)image.removeAttribute('src')
    else image.src='/api/v1/admin/media/approved-preview/'+owner[name]
  }
  if(image){
    label.hidden=true
    image.alt='Selected photo preview'
    parent.append(image)
    updatePhoto()
  }
  input.oninput=()=>{edit(()=>owner[name]=nullable&&!input.value?null:input.value);updatePhoto()}
  function originalAlt(){
    return descriptions[page]?.[photoSection?.id]?.[name]
  }
  if(nullable){
    const tools=document.createElement('div');tools.className='actions';parent.append(tools)
    const remove=button(tools,photoSection?'Use original photo':'Remove photo',()=>{replacePhoto(null,originalAlt());remove.hidden=true})
    remove.hidden=!owner[name]
    button(tools,'Choose library photo',()=>pickPhoto(photoSection||owner,(id,alt)=>{
      replacePhoto(id,alt);remove.hidden=false
    }))
  }
}
function controls(parent,config,owner){
  for(const [name,field] of Object.entries(config))fieldControl(parent,field,owner,name)
}
function layoutControls(section,s){
  const details=document.createElement('details'),summary=document.createElement('summary')
  summary.textContent=pageName(s.id)+(s.hidden?' (hidden)':'')
  const body=document.createElement('div')
  body.className='layout-fields'
  details.open=expanded.has(s.id)
  details.ontoggle=()=>details.open?expanded.add(s.id):expanded.delete(s.id)
  details.append(summary,body)
  section.append(details)
  for(const [label,value] of Object.entries(s.values)){
    const link=label.startsWith('Destination ')
    const photo=label.startsWith('Photo description ')
    let parent=body
    if(photo){
      parent=document.createElement('fieldset')
      const legend=document.createElement('legend')
      const n=Number(label.split(' ').pop())
      legend.textContent='Photograph '+n
      parent.append(legend);body.append(parent)
      fieldControl(parent,fields.copy.photo,s.photos,n-1,s)
    }
    fieldControl(parent,{label,max:link?1024:8000,multiline:!link&&(value.length>58||label.startsWith('Answer '))},s.values,label)
  }
}
const expanded=new Set()
function focusHeadline(index){
  const headline=el('canvas').children[index]?.querySelector('summary, label:not([hidden]) input, label:not([hidden]) textarea, button')
  const target=headline || el('add')
  target.focus()
}
function showPageState(){
  const item=list.find(x=>x.id===page)
  el('pageState').hidden=!item
  if(item)el('pageState').textContent=item.published?(item.dirty?'Unpublished changes':'Published'):item.dirty?'Unpublished draft':'Original site'
  for(const button of el('pageIndex').querySelectorAll('button')){
    if(button.dataset.page===page)button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  }
}
function render(){
  const canvas=el('canvas')
  canvas.replaceChildren()
  canvas.style.width=el('width').value+'px'
  el('release').hidden=!page
  el('addPackage').hidden=page!=='site-investment'
  el('addPackage').disabled=doc?.sections.find(s=>s.type==='packages')?.items.length>=fields.packages.items.count
  el('history').hidden=!page
  el('widthField').hidden=!page
  el('editorTools').hidden=!page||page==='settings'||page==='site-shared'
  el('emptyPage').hidden=Boolean(doc?.sections.length)
  el('emptyPage').firstElementChild.textContent=page?'No sections yet':'No page selected'
  el('emptyPage').lastElementChild.textContent=page?'Add a section below to start the draft.':'Choose a page or create one to start editing.'
  el('pageTitle').textContent=page?pageName(page):'Page editor'
  showPageState()
  el('publish').disabled=!rev&&!pending
  el('publish').setAttribute('aria-disabled',String(!list.find(item=>item.id===page)?.dirty&&!pending))
  el('discard').disabled=!rev
  el('restore').disabled=!el('versions').options.length
  el('add').disabled=!page||page==='settings'||doc.sections.length>=64
  el('otherTypes').hidden=!page||page==='settings'
  el('addType').disabled=el('add').disabled
  if(!doc)return
  doc.sections.forEach((s,i)=>{
    const section=document.createElement('section')
    canvas.append(section)
    section.setAttribute('aria-label',s.type+' section')
    if(s.type==='layout'){
      layoutControls(section,s)
      if(fixed.includes(s.id)&&s.id!=='letter')return
    }else{
      const heading=document.createElement('h3')
      heading.textContent=({copy:'Copy',hero:'Hero',gallery:'Gallery',packages:'Packages',faq:'FAQ',testimonials:'Testimonials',cta:'Call to action',settings:'Site settings'})[s.type] || s.type
      section.append(heading)
      controls(section,fields[s.type],s)
      if(s.type==='settings')return
    }
    const tools=document.createElement('div')
    tools.className='section-tools'
    section.append(tools)
    for(const [label,offset] of [['Move up',-1],['Move down',1],['Remove',0]]){
      const button=document.createElement('button')
      if(!offset&&s.type==='layout'&&fixed.includes(s.id))continue
      button.textContent=!offset&&s.type==='layout'?(s.hidden?'Show section':'Hide section'):label
      button.disabled=i+offset<0||i+offset>=doc.sections.length||doc.sections[i+offset]?.id==='browser-title'
      button.onclick=()=>{
        remember()
        if(!offset&&s.type==='layout'){s.hidden=!s.hidden;render();changed();return}
        doc.sections.splice(i,1)
        if(offset)doc.sections.splice(i+offset,0,s)
        render()
        focusHeadline(Math.min(i+offset,doc.sections.length-1))
        changed()
      }
      tools.append(button)
    }
  })
}
async function load(id){
  expanded.clear()
  list=await api('/pages')
  el('pages').replaceChildren(...list.map(x=>new Option(pageName(x.id),x.id)))
  page=list.some(item=>item.id===id)?id:(list[0]?.id||'')
  el('pageIndex').replaceChildren(...list.map(item=>{
    const row=document.createElement('li'), choice=document.createElement('button')
    choice.textContent=pageName(item.id)
    choice.type='button'
    choice.dataset.page=item.id
    choice.onclick=async()=>{
      el('pages').value=item.id
      await el('pages').onchange()
      if(document.activeElement===document.body)el('pageIndex').querySelector('[aria-current]')?.focus()
    }
    row.append(choice);return row
  }))
  if(!page)el('newPage').open=true
  el('pages').value=page
  el('pages').disabled=!list.length
  doc=null
  if(page){
    const row=await api('/pages/'+page)
    doc=row.document;rev=row.revision
    const history=await api('/pages/'+page+'/history')
    el('versions').replaceChildren(...history.map(x=>new Option('Version '+x.revision,x.revision)))
  }
  before=[];after=[];blocked=false;pending=false;render();status(page?'Saved draft loaded':'')
}
function pageName(value){
  const labels={'spread-lead':'Wedding introduction','spread-lead-reverse':'Couples & engagements','spread-lead-portraits':'Portraits','process-practical':'Practical details','bio':'About Evelyn','aside-note':'Personal note','contact':'Inquiry invitation','letter':'Inquiry form','questions':'Questions & answers','work':'Portfolio links','quote':'Testimonial','featured':'Featured work'}
  if(Object.hasOwn(labels,value))return labels[value]
  if(value==='site-shared')return 'Navigation & footer'
  if(value==='site-faq')return 'FAQ'
  if(value==='site-inquire')return 'Inquiry form'
  if(value.startsWith('site-')&&siteIds.includes(value))value=value.slice(5)
  else if(list.some(x=>x.id===value)&&list.some(x=>x.id==='site-'+value))return value+' (unlinked)'
  return value==='settings'?'Site settings':value.replace(/[-_]+/g,' ').replace(/^./,c=>c.toUpperCase())}
function command(id,fn,skip=false,event='onclick'){
  el(id)[event]=async()=>{
    const trigger=document.activeElement
    el('controls').disabled=true
    clearTimeout(timer)
    try{if(!skip)await flush();await fn()}catch(e){status(e.message)}finally{
      el('controls').disabled=false
      if(trigger===el(id) && document.activeElement===document.body)trigger.focus()
    }
  }
}
command('reload',async()=>{if(saving)await saving.catch(()=>{});await load(page)},true)
command('pages',()=>load(el('pages').value),false,'onchange')
command('create',async()=>{const id=el('newId').value;if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id))throw Error('Use letters, digits, underscores or hyphens');await api('/pages/'+id,{revision:0,document:{schema:1,sections:id==='settings'?[newSection('settings')]:[]}});await load(id)})
el('width').onchange=render
el('addPackage').onclick=()=>{
  let packages=doc.sections.find(s=>s.type==='packages')
  edit(()=>{
    if(!packages){
      packages=newSection('packages')
      const intro=doc.sections.findIndex(s=>s.id==='investment')
      doc.sections.splice(intro+1,0,packages)
    }
    packages.items.push(initial(fields.packages.items.item))
  })
  render()
  const section=el('canvas').children[doc.sections.indexOf(packages)]
  section.querySelectorAll('.package-row')[packages.items.length-1].querySelector('input').focus()
}
function addSection(type){
  if(el('add').disabled)return
  edit(()=>doc.sections.push(newSection(type)))
  render()
  focusHeadline(doc.sections.length-1)
}
el('add').onclick=()=>addSection('copy')
el('addType').onclick=()=>addSection(el('type').value)
for(const direction of ['undo','redo'])el(direction).onclick=()=>{
  const from=direction==='undo'?before:after,to=direction==='undo'?after:before
  if(from.length){to.push(doc);doc=from.pop();render();changed()}
}
for(const action of ['publish','discard','restore'])command(action,async()=>{
  if(!page)return
  if(action==='publish'&&!list.find(item=>item.id===page)?.dirty){status('No unpublished changes');return}
  await api('/pages/'+page+'/'+action,{revision:rev,version:Number(el('versions').value)})
  await load(page);status(action==='publish'?'Published':'Draft updated')
})
command('publishAll',async()=>{
  const revisions=Object.fromEntries(list.filter(x=>x.dirty).map(x=>[x.id,x.revision]))
  await api('/publish-all',{revisions});await load(page);status('Published all outstanding pages')
})
load(new URLSearchParams(location.search).get('page')).catch(e=>status(e.message))
`
