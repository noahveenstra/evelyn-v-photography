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
  const print = target.closest('.keepsake')
  if (print && !print.hasAttribute('data-dragged')) print.classList.toggle('left')
})

document.addEventListener('keydown', event => {
  if (!document.querySelector('#viewer[open]')) return
  if (event.key === 'ArrowRight') stepPhoto(1)
  if (event.key === 'ArrowLeft') stepPhoto(-1)
})

// The small flower print can be slid from one corner to the other, or tapped.
document.addEventListener('pointerdown', event => {
  const print = event.target.closest('.keepsake')
  if (!print || !event.isPrimary || event.button !== 0) return
  const distance = print.parentElement.clientWidth
  const start = event.clientX
  const initial = print.classList.contains('left') ? -distance : 0
  print.setPointerCapture(event.pointerId)
  print.onpointermove = move => {
    const dx = move.clientX - start
    if (Math.abs(dx) < 5 && !print.hasAttribute('data-dragged')) return
    print.setAttribute('data-dragged', '')
    print.style.translate = Math.max(-distance, Math.min(0, initial + dx)) + 'px'
  }
  print.onlostpointercapture = end => {
    if (print.hasAttribute('data-dragged')) {
      print.classList.toggle('left', initial + end.clientX - start < -distance / 2)
      print.style.removeProperty('translate')
      setTimeout(() => print.removeAttribute('data-dragged'), 0)
    }
    print.onpointermove = print.onlostpointercapture = null
  }
})

// Let the small prints settle once, as each group comes into view.
const printObserver = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue
    printObserver.unobserve(entry.target)
    if (!reduced.matches) entry.target.classList.add('placed')
  }
}, { threshold: .12 })

function preparePage() {
  prepareInquiry(document.querySelector('#letter'))
  if (!printObserver) return
  printObserver.disconnect()
  if (reduced.matches) return
  for (const print of document.querySelectorAll('.stamp, .spread .loose-print, .index a, .wedding-study > *, .strip article, .story .loose-print')) {
    printObserver.observe(print)
  }
}

// Leave native details in charge of semantics, keyboard activation and no-motion mode.
const reveals = new WeakMap()
document.addEventListener('click', event => {
  const summary = event.target.closest('.questions summary')
  if (!summary || event.defaultPrevented) return
  const details = summary.parentElement
  const answer = details.querySelector('.answer')
  if (!answer.animate) return
  const previous = reveals.get(details)
  if (reduced.matches && !previous) return
  event.preventDefault()
  const expand = !details.open || details.classList.contains('closing')
  const height = details.open ? answer.getBoundingClientRect().height : 0
  const opacity = details.open ? getComputedStyle(answer).opacity : 0
  previous?.cancel()
  details.open = true
  details.classList.toggle('closing', !expand)
  const end = answer.getBoundingClientRect().height
  const reveal = answer.animate([
    { height: height + 'px', opacity, overflow: 'hidden' },
    { height: (expand ? end : 0) + 'px', opacity: expand ? 1 : 0, overflow: 'hidden' },
  ], { duration: reduced.matches ? 0 : (expand ? 290 : 230), easing: 'cubic-bezier(.22,.68,.24,1)' })
  reveals.set(details, reveal)
  reveal.onfinish = () => {
    if (reveals.get(details) !== reveal) return
    details.open = expand
    details.classList.remove('closing')
    reveals.delete(details)
  }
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

function prepareInquiry(form) {
  if (widget !== undefined) {
    window.turnstile.remove(widget)
    widget = undefined
  }
  if (!form) return
  const { api, sitekey } = form.dataset
  const testMode = !api && ['127.0.0.1', 'localhost'].includes(location.hostname)
  const submit = form.querySelector('button')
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
    if (!challenge) {
      feedback('Complete the spam check before sending.')
      if (widget === undefined) await verify()
      return
    }
    const normalized = JSON.stringify(answers)
    if (previous !== normalized) requestKey = crypto.randomUUID()
    previous = normalized
    sending = true
    submit.disabled = true
    submit.textContent = 'Sending…'
    status.textContent = ''
    for (const group of form.querySelectorAll('fieldset')) group.disabled = true
    try {
      const response = await fetch((api || '') + '/api/v1/crm/inquiry', {
        method: 'POST', credentials: 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...answers, requestKey, challenge }),
        signal: AbortSignal.timeout(20000),
      })
      if (response.ok && (await response.json()).data?.received === true) {
        form.reset()
        form.hidden = true
        receipt.hidden = false
        if (testMode) receipt.querySelector('p').textContent = 'Test inquiry saved to the local CRM. No email was sent.'
        receipt.querySelector('h2').focus()
        receipt.scrollIntoView({ block: 'center' })
        return
      }
      status.textContent = response.status === 429 ? 'Please wait a minute, then try again.'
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
  } else if (api && sitekey) {
    notice.hidden = true
    form.querySelector('#privacy').hidden = false
    verify()
  } else {
    submit.hidden = true
    return
  }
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
