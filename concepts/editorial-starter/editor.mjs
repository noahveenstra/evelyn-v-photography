const admin = document.querySelector('meta[name="editor-api"]').content
const endpoint = admin + '/api/v1/admin/inline/'
export async function adminRequest(path, signal, body) {
  const response = await fetch(endpoint + path, {
    credentials: 'include', cache: 'no-store', redirect: 'error', signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!response.ok) throw Error(response.status === 409 ? 'The draft changed or a photo is unavailable. Reload before trying again.' :
    response.status === 401 ? 'Admin session expired. Sign in again in another tab.' :
    response.status === 400 ? 'Check links, field lengths and required marks.' : 'Couldn’t reach the editor. Try again.')
  if (path.startsWith('photos/')) return response.blob()
  return (await response.json()).data
}

function element(parent, tag, text) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  parent.append(node)
  return node
}

export async function editor({ page, signal, render, targets, draft, register, original }) {
  if (location.origin !== document.querySelector('meta[name="editor-site"]').content) return
  if (!draft) {
    let bar
    const refresh = async () => {
      try {
        await adminRequest('session', signal)
        if (signal.aborted || bar) return
        const url = new URL(location.href)
        if (url.searchParams.get('edit') === '1') {
          url.searchParams.delete('edit')
          history.replaceState(history.state, '', url)
          return render(page)
        }
        bar = toolbar()
        button(bar, 'Edit page', () => render(page))
        button(bar, 'Edit navigation & footer', () => render('site-shared'))
      } catch {
        bar?.remove()
        bar = null
      }
    }
    window.addEventListener('focus', refresh, { signal })
    window.addEventListener('pageshow', refresh, { signal })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void refresh()
    }, { signal })
    await refresh()
    return
  }
  if (signal.aborted) return
  function toolbar() {
    const bar = element(document.body, 'aside')
    bar.className = 'edit-bar'
    bar.setAttribute('aria-label', 'Website editor')
    signal.addEventListener('abort', () => bar.remove(), { once: true })
    return bar
  }
  function button(parent, label, action) {
    const node = element(parent, 'button', label)
    node.type = 'button'
    node.onclick = action
    return node
  }
  const bar = toolbar()
  const panel = element(document.body, 'aside')
  panel.className = 'edit-panel'
  panel.setAttribute('aria-label', 'Selected content')
  panel.hidden = true
  const status = element(bar, 'span', draft.id === 'site-shared' ? 'Editing navigation & footer' : 'Editing page draft')
  status.setAttribute('role', 'status')
  let dirty = false, busy = false, selected
  const changed = () => {
    dirty = true
    status.textContent = 'Unsaved changes'
    save.disabled = publish.disabled = false
  }
  const hasChanges = () => dirty || busy
  window.addEventListener('popstate', event => {
    if (hasChanges() && (busy || !confirm('Leave without saving your latest changes?'))) {
      event.stopImmediatePropagation()
      history.pushState(null, '', editingURL)
    }
  }, { signal, capture:true })
  const editingURL = location.href
  window.addEventListener('beforeunload', event => {
    if (hasChanges()) { event.preventDefault(); event.returnValue = true }
  }, { signal })
  const persist = async release => {
    if (busy) return
    busy = true
    bar.inert = panel.inert = true
    document.querySelector('#preview').inert = true
    status.textContent = release ? 'Publishing…' : 'Saving…'
    const path = 'pages/' + draft.id
    try {
      if (dirty) {
        const result = await adminRequest(path, signal, { revision: draft.revision, document: draft.document })
        draft.revision = result.revision
        dirty = false
        save.disabled = true
      }
      if (release) {
        await adminRequest(path + '/publish', signal, { revision: draft.revision })
        render()
      } else status.textContent = 'Draft saved'
    } catch (error) {
      status.textContent = error.message
    } finally {
      busy = false
      bar.inert = panel.inert = false
      document.querySelector('#preview').inert = false
    }
  }
  const save = button(bar, 'Save draft', () => persist(false))
  const publish = button(bar, draft.id === 'site-shared' ? 'Publish site links' : 'Publish page', () => persist(true))
  save.disabled = true
  publish.disabled = !draft.dirty
  const investmentSection = draft.id === 'site-investment'
    ? draft.document.sections.find(s => s.id === 'investment')
    : null
  const investmentTrack = investmentSection ? document.querySelector('.wedding-photo-track') : null
  const investmentDefaults = ['static:vows.jpg', 'static:wave.jpg', 'static:table.jpg']
  const investmentMaxPhotos = 12
  let addPhotoButton
  const syncInvestmentTrack = () => {
    if (!investmentSection || !investmentTrack) return
    const albumLink = investmentTrack.querySelector('a')
    if (!albumLink) return
    const imgs = [...investmentTrack.querySelectorAll('img')]
    const last = imgs[imgs.length - 1]
    for (const img of imgs) {
      if (img === last) {
        if (img.parentNode !== albumLink) albumLink.prepend(img)
      } else {
        albumLink.before(img)
      }
    }
    imgs.forEach((img, index) => {
      const label = 'Photo description ' + (index + 1)
      img.alt = investmentSection.values[label] || ''
      img.dataset.editable = ''
      if (img.tabIndex < 0) img.tabIndex = 0
      targets.set(img, [
        { source: investmentSection.values, key: label, label, update: value => { img.alt = value }, image: false },
        { source: investmentSection.photos, key: index, label: 'Photograph', update: () => {}, image: 'layout' },
      ])
    })
    if (addPhotoButton) addPhotoButton.disabled = investmentSection.photos.length >= investmentMaxPhotos
  }
  const resolveInvestmentPhotos = () => {
    if (!investmentSection) return
    investmentSection.photos = investmentSection.photos.map((id, index) => id || investmentDefaults[index])
  }
  const writeInvestmentDescriptions = descriptions => {
    if (!investmentSection) return
    for (let i = 1; i <= investmentMaxPhotos; i++) {
      const key = 'Photo description ' + i
      if (i > descriptions.length) {
        if (i > investmentDefaults.length) delete investmentSection.values[key]
        continue
      }
      investmentSection.values[key] = descriptions[i - 1] ?? ''
    }
  }
  const openAddInvestmentPhoto = async () => {
    if (!investmentSection || !investmentTrack || busy || investmentSection.photos.length >= investmentMaxPhotos) return
    close()
    panel.hidden = false
    panel.classList.remove('left')
    const heading = element(panel, 'p', 'Choose a photo to add to the right column')
    heading.style.marginBottom = '.75rem'
    const cancel = button(panel, 'Cancel', close)
    try {
      const photos = await adminRequest('photos', signal)
      const load = (id, width) => /^static:[\w-]+\.(jpg|webp)$/.test(id)
        ? original(id.slice(7)) : adminRequest('photos/' + id + '/' + width, signal)
      if (!cancel.isConnected) return
      const grid = element(panel, 'div')
      grid.className = 'edit-photos'
      if (!photos.length) element(grid, 'p', 'No approved photos yet. Approve one in the photo library first.')
      const observer = new IntersectionObserver(entries => {
        for (const { target: thumb, isIntersecting } of entries) if (isIntersecting) {
          observer.unobserve(thumb)
          load(thumb.dataset.photo, 320)
            .then(blob => { if (thumb.isConnected) thumb.src = register(blob) })
            .catch(() => { thumb.alt = 'Photo unavailable' })
        }
      })
      signal.addEventListener('abort', () => observer.disconnect(), { once: true })
      for (const { id, alt } of photos) {
        const pick = button(grid, '', async () => {
          try {
            const blob = await load(id, 1280)
            if (!pick.isConnected || busy || investmentSection.photos.length >= investmentMaxPhotos) return
            resolveInvestmentPhotos()
            const descriptions = investmentSection.photos.map((_, i) => investmentSection.values['Photo description ' + (i + 1)] || '')
            investmentSection.photos.push(id)
            descriptions.push(alt || '')
            writeInvestmentDescriptions(descriptions)
            const img = document.createElement('img')
            img.src = register(blob)
            img.alt = alt || ''
            investmentTrack.append(img)
            syncInvestmentTrack()
            changed()
            select(img)
          } catch (error) { status.textContent = error.message }
        })
        const thumb = element(pick, 'img')
        thumb.dataset.photo = id
        thumb.alt = alt || 'Choose this photograph'
        observer.observe(thumb)
      }
      panel.scrollTop = 0
      panel.querySelector('button')?.focus({ preventScroll: true })
    } catch (error) { status.textContent = error.message }
  }
  if (investmentSection && investmentTrack) {
    addPhotoButton = button(bar, 'Add photo', openAddInvestmentPhoto)
    addPhotoButton.disabled = investmentSection.photos.length >= investmentMaxPhotos
  }
  button(bar, 'Exit', () => {
    if (!dirty || confirm('Leave without saving your latest changes?')) render()
  })
  function close() {
    panel.hidden = true
    selected?.removeAttribute('data-selected')
    selected?.focus({ preventScroll: true })
    selected = null
    panel.replaceChildren()
  }
  signal.addEventListener('abort', () => panel.remove(), { once: true })
  async function choose(target, field, fields, trigger) {
    trigger.disabled = true
    try {
      const photos = (await adminRequest('photos', signal)).filter(photo =>
        field.image === 'layout' || !photo.id.startsWith('static:'))
      const load = (id, width) => /^static:[\w-]+\.(jpg|webp)$/.test(id)
        ? original(id.slice(7)) : adminRequest('photos/' + id + '/' + width, signal)
      if (!trigger.isConnected) return
      const grid = element(panel, 'div')
      grid.className = 'edit-photos'
      if (!photos.length) element(grid, 'p', 'No approved photos yet. Approve one in the photo library first.')
      const observer = new IntersectionObserver(entries => {
        for (const { target: thumb, isIntersecting } of entries) if (isIntersecting) {
          observer.unobserve(thumb)
          load(thumb.dataset.photo, 320)
            .then(blob => { if (thumb.isConnected) thumb.src = register(blob) })
            .catch(() => { thumb.alt = 'Photo unavailable' })
        }
      })
      signal.addEventListener('abort', () => observer.disconnect(), { once: true })
      for (const { id, alt } of photos) {
        const pick = button(grid, '', async () => {
          try {
            const blob = await load(id, 1280)
            if (!pick.isConnected || busy) return
            field.source[field.key] = id
            target.src = register(blob)
            const accessible = fields.find(item => item.source[item.key] === 'Enlarge photograph: ' + target.alt)
            if (accessible) {
              accessible.source[accessible.key] = 'Enlarge photograph: ' + alt
              accessible.update(accessible.source[accessible.key])
            }
            target.alt = alt
            const description = fields.find(item => item.label.startsWith('Photo description'))
            if (description) description.source[description.key] = alt
            changed()
            select(target)
          } catch (error) { status.textContent = error.message }
        })
        const thumb = element(pick, 'img')
        thumb.dataset.photo = id
        thumb.alt = alt || 'Choose this photograph'
        observer.observe(thumb)
      }
    } catch (error) { status.textContent = error.message; trigger.disabled = false }
  }
  function select(target) {
    if (busy) return
    close()
    selected = target
    selected.dataset.selected = ''
    panel.hidden = false
    panel.classList.toggle('left', target.getBoundingClientRect().right > innerWidth * .64)
    const fields = [...targets.get(target)]
    const link = target.closest('a,button')
    if (link && link !== target && targets.has(link)) fields.push(...targets.get(link))
    // Selecting a linked image may resolve to its anchor in the hit area.
    // Include nested image controls so link and photo stay independently editable.
    if (target.matches('a')) {
      for (const image of target.querySelectorAll('img')) {
        for (const field of targets.get(image) || []) {
          if (field.image && !fields.some(item => item.image && item.source === field.source && item.key === field.key)) {
            fields.push({ ...field, target: image })
          }
        }
      }
    }
    for (const field of fields) {
      const { source, key, label, update, image } = field
      if (image) {
        const imageTarget = field.target || target
        const trigger = button(panel, 'Replace photo', () => choose(imageTarget, field, fields, trigger))
        if (investmentSection && investmentTrack && source === investmentSection.photos && typeof key === 'number') {
          const imgs = [...investmentTrack.querySelectorAll('img')]
          const movePhoto = offset => {
            const next = key + offset
            if (next < 0 || next >= investmentSection.photos.length) return
            resolveInvestmentPhotos()
            const descriptions = investmentSection.photos.map((_, i) => investmentSection.values['Photo description ' + (i + 1)] || '')
            investmentSection.photos.splice(next, 0, ...investmentSection.photos.splice(key, 1))
            descriptions.splice(next, 0, ...descriptions.splice(key, 1))
            writeInvestmentDescriptions(descriptions)
            const moved = imgs[key]
            const sibling = imgs[next]
            if (offset < 0) sibling.before(moved)
            else sibling.after(moved)
            syncInvestmentTrack()
            changed()
            select(moved)
          }
          if (key > 0) button(panel, 'Move up', () => movePhoto(-1))
          if (key < investmentSection.photos.length - 1) button(panel, 'Move down', () => movePhoto(1))
          if (investmentSection.photos.length > 1) {
            button(panel, 'Remove photo', () => {
              resolveInvestmentPhotos()
              const descriptions = investmentSection.photos.map((_, i) => investmentSection.values['Photo description ' + (i + 1)] || '')
              investmentSection.photos.splice(key, 1)
              descriptions.splice(key, 1)
              writeInvestmentDescriptions(descriptions)
              targets.delete(imageTarget)
              imageTarget.remove()
              syncInvestmentTrack()
              changed()
              close()
            })
          }
        }
        continue
      }
      const wrapper = element(panel, 'label', label)
      const input = element(wrapper, source[key].length > 60 || /^(Text|Body|Answer)/.test(label) ? 'textarea' : 'input')
      input.value = source[key]
      input.oninput = () => { source[key] = input.value; update(input.value); changed() }
    }
    button(panel, 'Done', close)
    panel.scrollTop = 0
    panel.querySelector('input,textarea,button')?.focus({ preventScroll: true })
  }
  // Simple text runs can be typed into directly. Mixed headings, links and
  // photographs keep their markup and use the adjacent inspector.
  for (const [target, fields] of targets) {
    if (fields.length === 1 && target.childNodes.length === 1 && target.firstChild.nodeType === 3 &&
        !target.closest('a,button,summary,label') && !target.matches('title') &&
        !fields[0].label.startsWith('Accessible name')) {
      const { source, key } = fields[0]
      target.contentEditable = 'plaintext-only'
      target.spellcheck = true
      target.addEventListener('input', () => {
        source[key] = target.textContent
        changed()
      }, { signal })
    }
    target.dataset.editable = ''
    if (target.tabIndex < 0) target.tabIndex = 0
  }
  for (const details of document.querySelectorAll('main details')) details.open = true
  const form = document.querySelector('#letter')
  if (form) for (const control of form.elements) if (control.tagName !== 'FIELDSET') control.disabled = true
  document.addEventListener('click', event => {
    if (bar.contains(event.target) || panel.contains(event.target)) return
    const target = event.target.closest('[data-editable]')
    if (target) {
      const image = target.matches('img') ? target : target.closest('a')?.querySelector('img[data-editable]')
      const box = image?.getBoundingClientRect()
      if (box && event.clientX >= box.left && event.clientX <= box.right &&
          event.clientY >= box.top && event.clientY <= box.bottom && targets.has(image)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        select(image)
        return
      }
    }
    if (target?.isContentEditable) {
      if (selected) close()
      target.focus({ preventScroll:true })
      return
    }
    if (target || event.target.closest('#preview a,#preview button,summary')) {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (targets.has(target)) select(target)
    }
  }, { capture: true, signal })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) close()
    if (event.target.isContentEditable) {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault()
        event.target.blur()
      }
      return
    }
    if (event.key === 'Enter' && targets.has(event.target)) {
      event.preventDefault()
      select(event.target)
    }
  }, { signal })
}
