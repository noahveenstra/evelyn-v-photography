import { original, validLayout, type Layout } from './site.ts'

export const key = /^[a-zA-Z0-9_-]{1,64}$/
type Text = { label: string, max: number, format?: 'relative' | 'https' | 'email' | 'phone' | 'approval', multiline?: boolean }
type Fields = Record<string, Field>
type Field = Text | { label: string, count: number, item: Field | Fields }
const text = (label: string, max: number, options: Omit<Text, 'label' | 'max'> = {}): Text => ({ label, max, ...options })
const list = <T extends Field | Fields>(label: string, count: number, item: T) => ({ label, count, item })
const headline = text('Headline', 240)
const body = text('Body', 8000, { multiline: true })
const approval = text('Photo reference', 64, { format: 'approval' })
const copy = { headline, body, photo: approval }

export const sectionFields = {
  copy,
  hero: copy,
  gallery: { headline, photos: list('Photos', 24, approval) },
  packages: { items: list('Packages', 12, {
    name: text('Package name', 120), price: text('Price', 80), hours: text('Hours', 80),
    includes: list('Inclusions', 24, text('Inclusion', 240)), note: text('Package details', 1000, { multiline: true }),
  }) },
  faq: { groups: list('FAQ groups', 12, {
    title: text('Title', 120),
    items: list('Questions', 24, { q: text('Question', 240), a: text('Answer', 4000, { multiline: true }) }),
  }) },
  testimonials: { items: list('Testimonials', 24, {
    quote: text('Quote', 2000, { multiline: true }), attribution: text('Attribution', 160),
  }) },
  cta: { headline, body, linkLabel: text('Link label', 120), href: text('Site path', 512, { format: 'relative' }) },
  settings: {
    email: text('Email', 254, { format: 'email' }), phone: text('Phone', 40, { format: 'phone' }),
    instagram: text('Instagram URL', 512, { format: 'https' }), tiktok: text('TikTok URL', 512, { format: 'https' }),
    pixiesetUrl: text('Pixieset URL', 512, { format: 'https' }),
  },
} satisfies Record<string, Fields>

type Value<T> = T extends Text ? string :
  T extends { item: infer Item } ? Value<Item>[] :
  T extends Fields ? { [K in keyof T]: Value<T[K]> } : never
type Kind = keyof typeof sectionFields
type Section = { [K in Kind]: { id: string, type: K } &
  (K extends 'copy' | 'hero' ? { headline: string, body: string, photo: string | null } : Value<typeof sectionFields[K]>) }[Kind]
export type Document = { schema: 1, sections: (Section | Layout)[] }

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validField(field: Field, value: unknown): boolean {
  if ('count' in field) {
    const item = field.item
    return Array.isArray(value) && value.length <= field.count && value.every(entry =>
      typeof item.label === 'string' ? validField(item as Field, entry) : validFields(item as Fields, entry))
  }
  if (typeof value !== 'string' || value.length > field.max) return false
  if (field.format === 'approval') return key.test(value)
  if (!value || !field.format) return true
  if (field.format === 'relative') return /^\/(?!\/)[^\\\s\x00-\x1f\x7f]*$/.test(value)
  if (field.format === 'email') return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)
  if (field.format === 'phone') return /^[+\d ().-]+$/.test(value) && /\d/.test(value)
  if (!/^https:\/\/[^\s\\]+$/i.test(value)) return false
  try {
    const url = new URL(value)
    return Boolean(url.hostname && !url.username && !url.password)
  } catch {
    return false
  }
}

function validFields(fields: Fields, value: unknown): boolean {
  return object(value) && Object.keys(value).length === Object.keys(fields).length &&
    Object.entries(fields).every(([name, field]) => validField(field, value[name]))
}

export function validDocument(doc: unknown, page: string): doc is Document {
  if (!object(doc) || Object.keys(doc).length !== 2 || doc.schema !== 1 ||
      !Array.isArray(doc.sections) || doc.sections.length > 64 ||
      (page === 'settings' && doc.sections.length !== 1)) return false
  const template = original(page)
  const ids = new Set<string>()
  for (const section of doc.sections) {
    if (!object(section)) return false
    const { id, type, ...fields } = section
    if (typeof id !== 'string' || !key.test(id) || ids.has(id)) return false
    const block = template?.sections.find(s => s.id === id)
    if (type === 'layout') {
      if (!block || !validLayout(section, block)) return false
      ids.add(id)
      continue
    }
    if (block || page === 'site-shared' || typeof type !== 'string' || !Object.hasOwn(sectionFields, type) ||
        (type === 'settings') !== (page === 'settings')) return false
    if ((type === 'copy' || type === 'hero') && fields.photo === null) {
      if (Object.keys(fields).length !== 3 || !validField(headline, fields.headline) || !validField(body, fields.body)) return false
    } else if (!validFields(sectionFields[type as Kind], fields)) return false
    ids.add(id)
  }
  return !template || template.sections.every(s => ids.has(s.id))
}
