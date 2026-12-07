// The finished layout supplies its API origin and decides where each section belongs.
export async function fetchPublishedPage(apiOrigin, pageId) {
  const path = '/api/v1/public/pages/' + encodeURIComponent(pageId)
  const response = await fetch(new URL(path, apiOrigin), { credentials: 'omit' })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Published content is unavailable.')
  return (await response.json()).data
}

export function createPublishedImage(apiOrigin, photo, sizes, { eager = false } = {}) {
  const path = '/api/v1/public/media/' + encodeURIComponent(photo.approvalId) + '/'
  const image = document.createElement('img')
  image.alt = photo.alt
  image.loading = eager ? 'eager' : 'lazy'
  image.decoding = 'async'
  image.sizes = sizes
  const url = width => new URL(path + width, apiOrigin).href
  image.src = url(1280)
  image.srcset = url(320) + ' 320w, ' + url(1280) + ' 1280w'
  return image
}
