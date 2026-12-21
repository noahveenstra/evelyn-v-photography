// Both the standalone preview and the signed-in Pages shell use these controls.
// The shell replaces the page on navigation, so listen above the replaced nodes.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-width: 1050px)')
narrow.addEventListener('change', () => document.querySelector('#menu[open]')?.close())

function openMenu() {
  const menu = document.querySelector('#menu')
  const groups = document.querySelectorAll('.masthead > nav > div')
  menu.querySelector('nav').replaceChildren(...Array.from(groups, group => group.cloneNode(true)))
  menu.showModal()
}

function showPhoto(button) {
  const viewer = document.querySelector('#viewer')
  const buttons = [...document.querySelectorAll('.strip button, .prints button')]
  const original = button.querySelector('img')
  const photo = original.cloneNode()
  photo.loading = 'eager'
  viewer.querySelector('img')?.remove()
  viewer.querySelector('.close').after(photo)
  // In the private preview, the original may still be waiting for its blob URL.
  if (!original.src) {
    original.addEventListener('load', () => { photo.src = original.src }, { once: true })
    original.dispatchEvent(new Event('requestphoto'))
  }
  viewer.dataset.index = buttons.indexOf(button)
  viewer.querySelector('p').textContent = (buttons.indexOf(button) + 1) + ' / ' + buttons.length
  if (!viewer.open) viewer.showModal()
}

function stepPhoto(step) {
  const buttons = document.querySelectorAll('.strip button, .prints button')
  const index = Number(document.querySelector('#viewer').dataset.index)
  showPhoto(buttons[(index + step + buttons.length) % buttons.length])
}

function stepCollection(step) {
  const strip = document.querySelector('.strip')
  const groups = [...strip.children]
  const current = Math.round(strip.scrollLeft / groups[0].offsetWidth)
  const next = (current + step + groups.length) % groups.length
  strip.scrollTo({ left: next * groups[0].offsetWidth, behavior: reduced.matches ? 'instant' : 'smooth' })
}

document.addEventListener('click', event => {
  const target = event.target
  if (target.closest('.menu-button')) openMenu()
  if (target.closest('.close, #menu a')) target.closest('dialog').close()
  const photo = target.closest('.strip button, .prints button')
  if (photo) showPhoto(photo)
  const arrow = target.closest('[data-step]')
  if (arrow) {
    const step = Number(arrow.dataset.step)
    if (arrow.closest('#viewer')) stepPhoto(step)
    else stepCollection(step)
  }
})

document.addEventListener('keydown', event => {
  if (!document.querySelector('#viewer[open]')) return
  if (event.key === 'ArrowRight') stepPhoto(1)
  if (event.key === 'ArrowLeft') stepPhoto(-1)
})

// Let the small prints settle once, as each group comes into view.
const revealThreshold = .5
const printObserver = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting || entry.intersectionRatio < revealThreshold) continue
    printObserver.unobserve(entry.target)
    if (!reduced.matches) entry.target.classList.replace('awaiting-print', 'placed')
  }
}, { threshold: revealThreshold })

function preparePage() {
  prepareInquiry(document.querySelector('#letter'))
  if (!printObserver) return
  printObserver.disconnect()
  if (reduced.matches) return
  for (const print of document.querySelectorAll('.cover a, .pair .loose-print, .albums a, .keepsake, .stamp, .spread .loose-print, .index a, .strip button, .story .loose-print')) {
    if (print.classList.contains('placed')) continue
    // Reserve the layout immediately, before cached or deferred photos can paint.
    print.classList.add('awaiting-print')
    if (print.matches('.keepsake')) print.classList.add('ink-ready')
    const photo = print.matches('img') ? print : print.querySelector('img')
    const observe = () => {
      if (print.isConnected && !reduced.matches) printObserver.observe(print)
    }
    if (photo && (!photo.complete || !photo.naturalWidth)) {
      photo.addEventListener('load', observe, { once: true })
      photo.addEventListener('error', () => print.classList.remove('awaiting-print'), { once: true })
    } else observe()
  }
}

reduced.addEventListener('change', () => {
  if (!reduced.matches) return
  if (printObserver) printObserver.disconnect()
  for (const print of document.querySelectorAll('.awaiting-print')) {
    print.classList.remove('awaiting-print', 'ink-ready')
  }
})

// Keep native details semantics and keyboard activation; animate and enforce one open answer at a time.
const reveals = new WeakMap()
function transitionQuestion(details, expand) {
  const answer = details.querySelector('.answer')
  const previous = reveals.get(details)
  const height = details.open && answer ? answer.getBoundingClientRect().height : 0
  const opacity = details.open && answer ? getComputedStyle(answer).opacity : 0
  previous?.cancel()

  if (!answer || reduced.matches || typeof answer.animate !== 'function') {
    details.open = expand
    details.classList.remove('closing')
    reveals.delete(details)
    return
  }

  details.open = true
  details.classList.toggle('closing', !expand)
  const end = answer.getBoundingClientRect().height
  const reveal = answer.animate([
    { height: height + 'px', opacity, overflow: 'hidden' },
    { height: (expand ? end : 0) + 'px', opacity: expand ? 1 : 0, overflow: 'hidden' },
  ], { duration: expand ? 290 : 230, easing: 'cubic-bezier(.22,.68,.24,1)' })
  reveals.set(details, reveal)
  reveal.onfinish = () => {
    if (reveals.get(details) !== reveal) return
    details.open = expand
    details.classList.remove('closing')
    reveals.delete(details)
  }
}

document.addEventListener('click', event => {
  const summary = event.target.closest('.questions summary')
  if (!summary || event.defaultPrevented) return
  const details = summary.parentElement
  event.preventDefault()
  const expand = !details.open || details.classList.contains('closing')
  if (expand) {
    details.closest('.questions').querySelectorAll('details').forEach(other => {
      if (other !== details && (other.open || other.classList.contains('closing')))
        transitionQuestion(other, false)
    })
  }
  transitionQuestion(details, expand)
})

let challengeScript
let widget

function loadChallenge() {
  if (window.turnstile) return Promise.resolve()
  if (!challengeScript) {
    challengeScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.onload = resolve
      script.onerror = () => {
        challengeScript = null
        script.remove()
        reject(new Error('Verification unavailable'))
      }
      document.head.append(script)
    })
  }
  return challengeScript
}

async function inspirationPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10000000)
    throw Error('Choose a JPEG, PNG or WebP image up to 10 MB.')
  const image = await createImageBitmap(file).catch(() => null)
  if (!image) throw Error('This image couldn’t be opened. Try another photo.')
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { alpha: false })
    for (const limit of [1200, 900, 640, 420]) {
      const scale = Math.min(1, limit / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      context.fillStyle = 'white'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const encoded = canvas.toDataURL('image/jpeg', .78).split(',')[1]
      if (encoded && encoded.length <= 245760) return encoded
    }
    throw Error('Choose a smaller photo.')
  } finally {
    image.close()
  }
}

function prepareInquiry(form) {
  if (widget !== undefined) {
    window.turnstile.remove(widget)
    widget = undefined
  }
  if (!form) return
  const { api, sitekey } = form.dataset
  const testMode = !api && ['127.0.0.1', 'localhost'].includes(location.hostname)
  const privateApi = !api && !sitekey && location.origin === document.querySelector('meta[name="editor-site"]')?.content &&
    document.querySelector('meta[name="preview-cookie-api"]')?.content
  const submit = form.querySelector('button[type=submit]')
  const photos = []
  const box = form.querySelector('.references')
  const picker = box.querySelector('input')
  const list = box.querySelector('.thumbnails')
  const progress = box.querySelector('[role=status]')
  picker.onchange = async () => {
    const files = Array.from(picker.files)
    picker.value = ''
    if (files.length + photos.length > 3) {
      progress.textContent = 'You can send up to three photos. Remove one or choose fewer files.'
      return
    }
    submit.disabled = picker.disabled = true
    progress.textContent = 'Preparing photos…'
    try {
      for (const file of files) {
        const image = new Image()
        const encoded = await inspirationPhoto(file)
        image.src = 'data:image/jpeg;base64,' + encoded
        image.alt = file.name
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.textContent = 'Remove'
        remove.setAttribute('aria-label', 'Remove ' + file.name)
        const item = document.createElement('div')
        remove.onclick = () => {
          photos.splice([...list.children].indexOf(item), 1)
          item.remove()
          progress.textContent = 'Photo removed.'
          picker.focus()
        }
        item.append(image, remove)
        photos.push(encoded)
        list.append(item)
      }
      progress.textContent = ''
    } catch (error) {
      progress.textContent = error.message
    } finally {
      submit.disabled = picker.disabled = false
    }
  }
  const status = form.querySelector('#delivery')
  const notice = form.querySelector('#intake-notice')
  const verification = form.querySelector('#verification')
  const fields = form.elements
  const receipt = document.querySelector('#receipt')
  let challenge = testMode ? 'synthetic-pass' : ''
  let previous, requestKey
  let sending = false

  function clearError(field) {
    field.removeAttribute('aria-invalid')
    field.removeAttribute('aria-describedby')
    field.parentElement.querySelector('.field-error')?.remove()
  }
  function syncQuestions() {
    const wedding = ['Wedding', 'Elopement'].includes(fields.service.value)
    const fixed = fields.flexible.selectedIndex === 2
    fields.date.required = fixed
    fields.date.previousElementSibling.textContent = fixed ? 'Your date *' : 'Date or time of year'
    fields.location.previousElementSibling.textContent = wedding ? 'Venue or city' : 'Where would you like to shoot?'
  }
  if (['#wedding', '#inquire:wedding'].includes(location.hash)) fields.service.value = 'Wedding'
  syncQuestions()
  form.addEventListener('input', event => {
    clearError(event.target)
    if (event.target === fields.flexible) clearError(fields.date)
    syncQuestions()
  })

  function feedback(message) {
    status.textContent = message
    status.scrollIntoView({ block: 'nearest' })
  }

  form.noValidate = true
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (sending || submit.disabled) return
    let firstError
    const answers = {}
    for (const field of form.querySelectorAll('fieldset :is(input,textarea,select)')) {
      if (field === picker) continue
      clearError(field)
      const value = field.value.trim()
      let message = ''
      if (!value && field.required) message = field.tagName === 'SELECT' ? 'Choose an option.' : 'Please fill in this field.'
      else if (field === fields.email && (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) || !field.validity.valid))
        message = 'Enter a complete email address.'
      else if (field === fields.email && testMode && !/\.invalid$/i.test(value))
        message = 'Use a test address ending in .invalid.'
      else if (!field.validity.valid) message = field.validationMessage
      if (message) {
        const error = document.createElement('small')
        error.className = 'field-error'
        error.id = 'error-' + field.name
        error.textContent = message
        field.setAttribute('aria-invalid', 'true')
        field.setAttribute('aria-describedby', error.id)
        field.after(error)
        firstError ??= field
      }
      if (value) answers[field.name] = value
    }
    if (firstError) {
      status.textContent = 'Check the marked fields above.'
      firstError.focus()
      return
    }
    if (!challenge && !privateApi) {
      feedback('Complete the spam check before sending.')
      if (widget === undefined) await verify()
      return
    }
    if (photos.length) answers.photos = photos
    const normalized = JSON.stringify(answers)
    if (previous !== normalized) requestKey = crypto.randomUUID()
    previous = normalized
    sending = true
    submit.disabled = true
    submit.textContent = 'Sending…'
    status.textContent = ''
    for (const group of form.querySelectorAll('fieldset')) group.disabled = true
    try {
      const response = await fetch((api || privateApi || '') + '/api/v1/crm/inquiry', {
        method: 'POST', credentials: privateApi ? 'include' : 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...answers, requestKey, challenge }),
        signal: AbortSignal.timeout(20000),
      })
      if (response.ok && (await response.json()).data?.received === true) {
        form.reset()
        list.replaceChildren()
        photos.length = 0
        previous = undefined
        form.hidden = true
        receipt.hidden = false
        if (testMode) receipt.querySelector('p').textContent = 'Test inquiry saved to the local CRM. No email was sent.'
        receipt.querySelector('h2').focus()
        receipt.scrollIntoView({ block: 'center' })
        return
      }
      status.textContent = response.status === 429 ? 'Please wait a minute, then try again.'
        : response.status === 401 ? 'Your preview session expired. Sign in again in another tab and retry.'
        : response.status === 403 ? 'Verification failed. Please try sending your inquiry again.'
        : response.status === 400 ? 'Check your answers and try again.'
        : 'I couldn’t confirm delivery. Please try again with the same answers.'
    } catch {
      status.textContent = 'I couldn’t confirm delivery. Check your connection and try again with the same answers.'
    } finally {
      sending = false
      if (form.isConnected && !form.hidden) {
        for (const group of form.querySelectorAll('fieldset')) group.disabled = false
        submit.disabled = false
        submit.textContent = 'Send inquiry'
        status.scrollIntoView({ block: 'nearest' })
        if (!testMode && widget !== undefined) {
          challenge = ''
          window.turnstile.reset(widget)
        }
      }
    }
  })

  async function verify() {
    try {
      await loadChallenge()
      if (!form.isConnected || widget !== undefined) return
      widget = window.turnstile.render(verification, {
        sitekey, action: 'evp-inquiry', size: verification.clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        callback(token) {
          challenge = token
          if (status.textContent.includes('spam check')) status.textContent = 'Spam check complete. You can send your inquiry now.'
        },
        'expired-callback'() { challenge = '' },
        'error-callback'() {
          challenge = ''
          status.textContent = 'The spam check failed. Please check your connection and try again.'
        },
      })
    } catch {
      status.textContent = 'The spam check couldn’t load. Check your connection and try again.'
    }
  }

  if (testMode) {
    notice.textContent = 'Test inquiries are saved in the local CRM. Use sample details and an email ending in .invalid. No email will be sent.'
  } else if (privateApi) {
    notice.textContent = 'Sending saves your answers and resized photos in Evelyn’s private client records on Cloudflare so she can reply and plan your session. Photos stay private. Evelyn gets an email alert with a link to your inquiry. We use your email address for confirmation and correspondence about your inquiry.'
  } else if (api && sitekey) {
    notice.hidden = true
    form.querySelector('#privacy').hidden = false
    verify()
  } else {
    submit.hidden = true
    return
  }
  box.hidden = false
  submit.disabled = false
}

document.addEventListener('pagechange', preparePage)
preparePage()

let touchStart
document.addEventListener('touchstart', event => {
  touchStart = event.target.closest('#viewer') && event.touches.length === 1 ? event.touches[0] : null
}, { passive: true })
document.addEventListener('touchend', event => {
  if (!touchStart || !document.querySelector('#viewer[open]')) return
  const dx = event.changedTouches[0].clientX - touchStart.clientX
  const dy = event.changedTouches[0].clientY - touchStart.clientY
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) stepPhoto(dx < 0 ? 1 : -1)
  touchStart = null
}, { passive: true })

function initReplies(){
  const section=document.querySelector('.replies')
  if(!section)return
  const messages=[...section.querySelectorAll('blockquote p')]
  const replay=section.querySelector('button')
  let effects=[]
  const stop=()=>{effects.forEach(a=>a.cancel());effects=[]}
  function play(){
    stop()
    if(reduced.matches)return
    let delay=50
    for (const bubble of messages){
      delay+=bubble.previousElementSibling?330:560
      effects.push(bubble.animate([{opacity:0,transform:'translateY(12px) scale(.97)'},{opacity:1,transform:'none'}],{delay:delay-460,duration:540,easing:'cubic-bezier(.16,.82,.24,1)',fill:'backwards'}))
    }
  }
  replay.onclick=play
  if(reduced.matches||!window.IntersectionObserver||!Element.prototype.animate)return
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return
    observer.disconnect()
    play()
    target.style.opacity=''
  },{threshold:0,rootMargin:'0px 0px -18% 0px'})
  const target=section.querySelector('.thread')
  target.style.opacity='0'
  const fallback=()=>{target.style.opacity='';observer.disconnect();stop()}
  observer.observe(target)
  reduced.addEventListener('change',fallback,{once:true})
  document.addEventListener('pagechange',()=>{reduced.removeEventListener('change',fallback);observer.disconnect();stop()},{once:true})
}
document.addEventListener('pagechange',initReplies)

initReplies()

let investmentCleanup
function initInvestmentParallax() {
  investmentCleanup?.()
  investmentCleanup = null
  const section = document.querySelector('.investment')
  const copy = section?.querySelector('.investment-copy')
  const study = section?.querySelector('.wedding-study')
  const track = section?.querySelector('.wedding-photo-track')
  if (!section || !copy || !study || !track) return
  const mobile = matchMedia('(max-width: 800px)')
  let frame = 0
  const apply = () => {
    frame = 0
    const active = !reduced.matches && !mobile.matches &&
      (Boolean(copy.querySelector('.cms-packages article')) || getComputedStyle(copy).position === 'static')
    if (!active) {
      copy.style.transform = ''
      track.style.transform = ''
      return
    }
    const copyHeight = copy.offsetHeight
    const trackHeight = track.offsetHeight
    const delta = copyHeight - trackHeight
    if (Math.abs(delta) < 1) {
      copy.style.transform = ''
      track.style.transform = ''
      return
    }
    const rowHeight = Math.max(copyHeight, trackHeight)
    const headerHeight = document.querySelector('.masthead')?.offsetHeight || 0
    const sectionTop = section.getBoundingClientRect().top + window.scrollY
    const rowTop = study.getBoundingClientRect().top + window.scrollY
    const startY = Math.max(0, sectionTop - headerHeight)
    const endY = rowTop + rowHeight - window.innerHeight
    const progress = endY > startY
      ? Math.max(0, Math.min(1, (window.scrollY - startY) / (endY - startY)))
      : 0
    if (delta > 0) {
      copy.style.transform = ''
      track.style.transform = `translate3d(0, ${(delta * progress).toFixed(2)}px, 0)`
    } else {
      track.style.transform = ''
      copy.style.transform = `translate3d(0, ${(-delta * progress).toFixed(2)}px, 0)`
    }
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(apply)
  }
  const observer = 'ResizeObserver' in window ? new ResizeObserver(schedule) : null
  observer?.observe(copy)
  observer?.observe(track)
  const onLoad = event => { if (event.target?.tagName === 'IMG') schedule() }
  track.addEventListener('load', onLoad, true)
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  reduced.addEventListener('change', schedule)
  mobile.addEventListener('change', schedule)
  apply()
  investmentCleanup = () => {
    cancelAnimationFrame(frame)
    frame = 0
    observer?.disconnect()
    track.removeEventListener('load', onLoad, true)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    reduced.removeEventListener('change', schedule)
    mobile.removeEventListener('change', schedule)
    copy.style.transform = ''
    track.style.transform = ''
  }
}
document.addEventListener('pagechange', initInvestmentParallax)
initInvestmentParallax()
