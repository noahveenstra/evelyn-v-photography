import { renderSite } from './render.mjs'
import { adminRequest, editor } from './editor.mjs'
import routes from './routes.js'

const root = new URL('./', import.meta.url)
const cookieApiValue = document.querySelector('meta[name="preview-cookie-api"]')?.content
const cookieApi = cookieApiValue && new URL(cookieApiValue)
const remembersSignIn = cookieApi?.protocol === location.protocol && cookieApi.hostname.endsWith(`.${location.hostname}`)
const api = remembersSignIn ? cookieApi : new URL(document.querySelector('meta[name="preview-api"]').content)
const preview = document.querySelector('#preview')
const cover = preview.firstElementChild
const status = document.querySelector('#preview-status')
const signIn = document.querySelector('#preview-sign-in')
const secureLink = document.querySelector('#preview-secure-link')
const paths = new Set(routes.map(route => route ? '/' + route + '/' : '/'))

let signedIn = false
let bearerToken
let pending
let requestedPath
let imageUrls = []

function releaseImages(urls) {
  urls.forEach(url => URL.revokeObjectURL(url))
}

function loadSignIn() {
  if (location.protocol !== 'https:') return
  const login = new URL('/sign-in?client=github-pages&embed=1', api)
  login.searchParams.set('origin', location.origin)
  signIn.src = login
  signIn.hidden = false
  secureLink.hidden = true
}

function showCover(message, focus = true) {
  signedIn = false
  bearerToken = undefined
  pending?.abort()
  releaseImages(imageUrls)
  imageUrls = []
  status.textContent = message
  preview.replaceChildren(cover)
  document.title = 'Private preview | Evelyn V Photography'
  loadSignIn()
  if (focus) signIn.focus()
}

function workerRequest(path, method = 'GET', signal) {
  return fetch(new URL(path, api), {
    method,
    signal,
    headers: remembersSignIn ? undefined : { Authorization: `Bearer ${bearerToken}` },
    credentials: remembersSignIn ? 'include' : 'omit',
    redirect: 'error',
  })
}

async function render(restoring = false, editing) {
  const scroll = window.scrollY
  pending?.abort()
  const request = new AbortController()
  pending = request
  requestedPath = location.pathname
  const staged = []
  const deferred = new Map()
  const register = blob => {
    const url = URL.createObjectURL(blob)
    staged.push(url)
    return url
  }
  const loadPhoto = async (photo, source) => {
    if (source.startsWith('/draft/')) {
      const blob = await adminRequest('photos/' + source.slice(7), request.signal)
      if (!request.signal.aborted && !photo.hasAttribute('src')) photo.src = register(blob)
      return
    }
    const image = await workerRequest(source, 'GET', request.signal)
    if (image.status === 401 && !request.signal.aborted) showCover('Your session expired. Sign in to continue.')
    if (!image.ok) throw new Error('Preview image unavailable')
    const blob = await image.blob()
    if (request.signal.aborted) return
    photo.removeAttribute('loading')
    if (!photo.hasAttribute('src')) photo.src = register(blob)
  }
  try {
    const current = '/' + requestedPath.slice(root.pathname.length).replace(/index\.html$/, '')
    if (!paths.has(current)) {
      location.replace(new URL('404.html', root))
      return
    }
    const path = current
    const route = path.slice(1, -1)
    const page = 'site-' + (route.replaceAll('/', '-') || 'home')
    const snapshots = new Map()
    let draft
    const load = async id => {
      if (editing === id) {
        draft = { id, ...await adminRequest('pages/' + id, request.signal) }
        snapshots.set(id, draft)
        return
      }
      const response = await workerRequest('/api/v1/public/pages/' + id, 'GET', request.signal)
      if (response.status === 404 || response.status === 401) return
      if (!response.ok) throw Error('Published content unavailable')
      snapshots.set(id, (await response.json()).data)
    }
    const [response] = await Promise.all([workerRequest(path, 'GET', request.signal),
      ...[page, 'site-shared', 'settings', ...(route === 'faq' ? ['site-investment'] : [])].map(load)])
    if (response.status === 401) {
      if (restoring) return showCover('', false)
      if (remembersSignIn && !signedIn) return showCover('Allow cookies for this site and try signing in again.')
      return showCover('Your session expired. Sign in to continue.')
    }
    if (!response.ok) throw new Error('Preview page unavailable')
    const template = document.createElement('template')
    template.innerHTML = await response.text()
    const content = template.content
    const targets = renderSite(content, route, snapshots, editing)
    for (const link of content.querySelectorAll('a[href^="/"]:not([href^="//"])')) {
      link.href = new URL(link.getAttribute('href').slice(1), root).href
    }
    const originalPrint = content.querySelector('.keepsake img:not([src])')
    originalPrint?.setAttribute('src', '/api/v1/public/keepsake')
    const eager = []
    for (const photo of content.querySelectorAll('img')) {
      const source = photo.getAttribute('src')
      photo.removeAttribute('src')
      if (photo.loading === 'lazy') deferred.set(photo, source)
      else eager.push(loadPhoto(photo, source))
    }
    const photos = await Promise.allSettled(eager)
    if (photos.some(photo => photo.status === 'rejected')) throw new Error('Preview images unavailable')
    if (request.signal.aborted) return
    signedIn = true
    document.title = content.querySelector('title').textContent
    preview.replaceChildren(...content.querySelectorAll('header, main, footer'))
    document.dispatchEvent(new Event('pagechange'))
    releaseImages(imageUrls)
    imageUrls = staged
    const anchor = document.getElementById(location.hash.slice(1))
    const focusTarget = anchor ?? preview.querySelector('main')
    focusTarget?.focus({ preventScroll: true })
    const original = async filename => {
      const response = await workerRequest('/images/' + filename, 'GET', request.signal)
      if (!response.ok) throw Error('Photograph unavailable')
      return response.blob()
    }
    void editor({ page, targets, draft, register, original, signal: request.signal, render: id => render(false, id) })
    if (editing) window.scrollTo(0, scroll)
    else if (anchor) anchor.scrollIntoView()
    else window.scrollTo(0, 0)

    if (deferred.size) {
      const loadDeferred = target => {
        if (!deferred.has(target)) return
        observer.unobserve(target)
        void loadPhoto(target, deferred.get(target)).catch(() => target.closest('.keepsake')?.remove())
        deferred.delete(target)
      }
      const observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) loadDeferred(target)
        }
      }, { rootMargin: '450px 0px' })
      request.signal.addEventListener('abort', () => observer.disconnect(), { once: true })
      for (const photo of deferred.keys()) {
        // The lightbox can advance beyond the visible part of the photo strip.
        photo.addEventListener('requestphoto', () => loadDeferred(photo), { once: true })
        observer.observe(photo)
      }
    }
  } catch {
    if (request.signal.aborted) return
    if (editing) {
      alert('Couldn’t load this draft. Check your admin sign-in and try again.')
      return render()
    }
    showCover('The preview couldn’t load. Sign in to try again.')
  } finally {
    if (staged !== imageUrls) releaseImages(staged)
  }
}

window.addEventListener('message', event => {
  if (signedIn || signIn.hidden || event.origin !== api.origin || event.source !== signIn.contentWindow) return
  if (remembersSignIn) {
    if (event.data?.type !== 'evp-preview-ready') return
  } else {
    if (event.data?.type !== 'evp-preview-session' || !/^[\w-]{43}$/.test(event.data.token)) return
    bearerToken = event.data.token
  }
  signIn.hidden = true
  status.textContent = 'Loading the preview…'
  void render()
})

preview.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (!signedIn || !link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const url = new URL(link.href)
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname) || url.pathname === location.pathname) return
  if (!paths.has('/' + url.pathname.slice(root.pathname.length))) return
  event.preventDefault()
  history.pushState(null, '', url)
  void render()
})

preview.addEventListener('submit', async event => {
  if (!event.target.querySelector('.preview-signout')) return
  event.preventDefault()
  const button = event.target.querySelector('button')
  button.disabled = true
  try {
    const response = await workerRequest('/sign-out', 'POST')
    if (response.ok) return showCover('You’re signed out.')
  } catch {}
  button.disabled = false
  button.textContent = 'Sign out again'
})

window.addEventListener('popstate', () => {
  if (signedIn && location.pathname !== requestedPath) void render()
})

if (remembersSignIn) {
  secureLink.href = new URL('/', api).href
  status.textContent = 'Checking your preview session…'
  void render(true)
} else {
  loadSignIn()
}
