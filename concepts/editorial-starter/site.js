// Both the standalone preview and the signed-in Pages shell use these controls.
// The shell replaces the page on navigation, so listen above the replaced nodes.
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
  strip.scrollTo({ left: next * groups[0].offsetWidth })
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

// Navigation can swap the signed-in content without reloading this script.
function prepareInquiry() {
  const form = document.querySelector('#letter')
  if (form && ['#wedding', '#inquire:wedding'].includes(location.hash)) form.elements.service.value = 'Wedding'
}
document.addEventListener('pagechange', prepareInquiry)
prepareInquiry()

const labels = {
  name: 'Name', email: 'Email', service: 'Session', partner: 'Partner',
  date: 'Date', flexible: 'Flexible date', location: 'Location', message: 'Message',
  pronouns: 'Pronouns', phone: 'Phone', instagram: 'Instagram', budget: 'Budget',
  referral: 'Referred by',
}

document.addEventListener('input', event => {
  if (event.target.closest('#letter')) event.target.setCustomValidity('')
})

document.addEventListener('submit', event => {
  const form = event.target
  if (form.id !== 'letter') return
  event.preventDefault()
  for (const field of form.querySelectorAll('[required]')) {
    if (!field.value.trim()) {
      field.setCustomValidity('Please fill in this field.')
      field.reportValidity()
      return
    }
  }
  const draft = document.querySelector('#draft')
  const lines = []
  for (const [name, value] of new FormData(form)) {
    if (value.trim()) lines.push(labels[name] + ' — ' + value.trim())
  }
  const body = lines.join('\r\n')
  const email = draft.querySelector('a[href^="mailto:"]').getAttribute('href')
  draft.querySelector('pre').textContent = body
  draft.querySelector('#compose').href = email + '?subject=' +
    encodeURIComponent(form.elements.service.value + ' inquiry') + '&body=' + encodeURIComponent(body)
  form.hidden = true
  draft.hidden = false
  draft.querySelector('h2').focus()
  draft.scrollIntoView({ block: 'start' })
})

document.addEventListener('click', event => {
  if (event.target.id !== 'revise') return
  const form = document.querySelector('#letter')
  document.querySelector('#draft').hidden = true
  form.hidden = false
  form.elements.namedItem('name').focus()
  form.scrollIntoView({ block: 'start' })
})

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
