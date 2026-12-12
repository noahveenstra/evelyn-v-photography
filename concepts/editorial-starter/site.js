// Both the standalone preview and the signed-in Pages shell use these controls.
// The shell replaces the page on navigation, so listen above the replaced nodes.
const narrow = matchMedia('(max-width: 980px)')
narrow.addEventListener('change', () => document.querySelector('#menu[open]')?.close())

function openMenu() {
  const menu = document.querySelector('#menu')
  const groups = document.querySelectorAll('.masthead > nav > div')
  menu.querySelector('nav').replaceChildren(...Array.from(groups, group => group.cloneNode(true)))
  menu.showModal()
}

function showPhoto(button) {
  const viewer = document.querySelector('#viewer')
  const buttons = [...document.querySelectorAll('.strip button')]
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
  const buttons = document.querySelectorAll('.strip button')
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
  const photo = target.closest('.strip button')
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
