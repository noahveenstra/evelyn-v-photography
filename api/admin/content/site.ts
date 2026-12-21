import catalog from './site.json' with { type: 'json' }

export type Layout = {
  id: string
  type: 'layout'
  values: Record<string, string>
  photos: (string | null)[]
  hidden: boolean
}

const templates: Record<string, Record<string, Record<string, string>>> = catalog.pages
export const photographs = catalog.photographs
export const siteIds = [...Object.keys(templates), 'settings']
export const fixed = ['browser-title', 'navigation', 'footer', 'letter']

// Virtual revision zero keeps the original site intact until the first edit.
export function original(page: string) {
  if (!Object.hasOwn(templates, page)) return
  return { schema: 1 as const, sections: Object.entries(templates[page]).map(([id, values]): Layout => ({
    type: 'layout', id, values: { ...values }, hidden: false,
    photos: Object.keys(values).filter(name => name.startsWith('Photo description ')).map(() => null),
  })) }
}

export function validLayout(section: Record<string, unknown>, template: Layout) {
  const { values, photos, hidden } = section
  // Albums and the Investment photo study may shrink or grow. Keep the original
  // slots for older snapshots and require explicit sources and descriptions for
  // additional photographs.
  const maxPhotos = template.id === 'album' ? 7 : template.id === 'investment' ? 12 : 0
  const expected = { ...template.values }
  if (template.id === 'investment' && values && typeof values === 'object') {
    for (const key of ['hours', 'inclusions']) if (Object.hasOwn(values, key)) expected[key] = ''
    const slotLimit = Array.isArray(photos) ? Math.min(maxPhotos, Math.max(template.photos.length, photos.length)) : template.photos.length
    for (let i = 1; i <= slotLimit; i++) {
      for (const prefix of ['Photo link ', 'Photo link text ']) {
        const key = prefix + i
        if (Object.hasOwn(values, key)) expected[key] = ''
      }
    }
  }
  if (maxPhotos && Array.isArray(photos)) {
    if (!photos.length || photos.length > maxPhotos) return false
    for (let i = template.photos.length; i < photos.length; i++) {
      if (!photos[i]) return false
      expected['Photo description ' + (i + 1)] = ''
    }
  }
  if (Object.keys(section).length !== 5 || typeof hidden !== 'boolean' || (hidden && fixed.includes(template.id)) ||
      !Array.isArray(photos) || (!maxPhotos && photos.length !== template.photos.length) ||
      !photos.every(id => id === null || (typeof id === 'string' && (/^[a-zA-Z0-9_-]{1,64}$/.test(id) || Object.hasOwn(photographs, id)))) ||
      !values || typeof values !== 'object' || Array.isArray(values) ||
      Object.keys(values).length !== Object.keys(expected).length) return false
  return Object.entries(expected).every(([label, initial]) => {
    const value = (values as Record<string, unknown>)[label]
    if (typeof value !== 'string' || value.length > 8000) return false
    if (label.startsWith('Form label ')) return !!value.trim() && initial.endsWith('*') === value.trim().endsWith('*')
    if (label.startsWith('Photo link text ')) return value.length <= 240
    if (!label.startsWith('Destination ') && !label.startsWith('Photo link ')) return true
    const optionalLink = template.id === 'investment' && (label === 'Destination 2' || label.startsWith('Photo link '))
    if (!value) return optionalLink
    if (value.length > 1024 || /[\\\s\x00-\x1f\x7f]/.test(value)) return false
    if (/^(?:\/(?!\/)|#[\w-]+$)/.test(value)) return true
    if (!/^https:\/\//.test(value)) return false
    try {
      const url = new URL(value)
      return !!url.hostname && !url.username && !url.password
    } catch { return false }
  })
}
