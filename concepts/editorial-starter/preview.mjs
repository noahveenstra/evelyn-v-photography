const root = new URL('./', import.meta.url)
const api = new URL(document.querySelector('meta[name="preview-api"]').content)
const preview = document.querySelector('#preview')
const cover = preview.firstElementChild
const status = document.querySelector('#preview-status')
const signIn = document.querySelector('#preview-sign-in')
const secureLink = document.querySelector('#preview-secure-link')
const paths = new Set(['/', '/about/'])

let session
let pending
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

function showCover(message) {
  session = undefined
  pending?.abort()
  releaseImages(imageUrls)
  imageUrls = []
  status.textContent = message
  preview.replaceChildren(cover)
  document.title = 'Private preview | Evelyn V Photography'
  loadSignIn()
  signIn.focus()
}

function workerRequest(path, method = 'GET', signal) {
  return fetch(new URL(path, api), {
    method,
    signal,
    headers: { Authorization: `Bearer ${session}` },
    credentials: 'omit',
    redirect: 'error',
  })
}

async function render() {
  pending?.abort()
  const request = new AbortController()
  pending = request
  const staged = []
  try {
    const current = '/' + location.pathname.slice(root.pathname.length).replace(/index\.html$/, '')
    const response = await workerRequest(paths.has(current) ? current : '/', 'GET', request.signal)
    if (response.status === 401) return showCover('Your session expired. Sign in to continue.')
    if (!response.ok) throw new Error('Preview page unavailable')
    const template = document.createElement('template')
    template.innerHTML = await response.text()
    const content = template.content
    for (const link of content.querySelectorAll('a[href^="/"]:not([href^="//"])')) {
      link.href = new URL(link.getAttribute('href').slice(1), root).href
    }
    const photos = await Promise.allSettled([...content.querySelectorAll('img')].map(async photo => {
      const source = photo.getAttribute('src')
      const image = await workerRequest(source, 'GET', request.signal)
      if (!image.ok) throw new Error('Preview image unavailable')
      photo.src = URL.createObjectURL(await image.blob())
      staged.push(photo.src)
    }))
    if (photos.some(photo => photo.status === 'rejected')) throw new Error('Preview images unavailable')
    if (request.signal.aborted) return
    preview.replaceChildren(...content.querySelectorAll('header, main, footer'))
    releaseImages(imageUrls)
    imageUrls = staged.splice(0)
    document.title = current === '/about/' ? 'About Evelyn | Evelyn V Photography' : 'Evelyn V Photography'
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()
    else window.scrollTo(0, 0)
  } catch {
    if (!request.signal.aborted) showCover('The preview couldn’t load. Sign in to try again.')
  } finally {
    releaseImages(staged)
  }
}

window.addEventListener('message', event => {
  if (session || event.origin !== api.origin || event.source !== signIn.contentWindow || event.data?.type !== 'evp-preview-session' ||
      !/^[\w-]{43}$/.test(event.data.token)) return
  session = event.data.token
  status.textContent = 'Loading the preview…'
  void render()
})

preview.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (!session || !link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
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
  if (session) void render()
})

loadSignIn()
