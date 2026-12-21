import { layout } from './layout.mjs'

const safeLink = value => /^(?:\/(?!\/)|#[\w-]+$|https:\/\/)/.test(value) && !/[\\\s\x00-\x1f\x7f]/.test(value)
const make = (parent, tag, text) => {
  const element = parent.ownerDocument.createElement(tag)
  if (text !== undefined) element.textContent = text
  parent.append(element)
  return element
}

// Render new CMS sections with the same plain-text and placement rules as
// the original spreads. Never transfer CMS strings into markup or styles.
function addition(parent, section, photo, bind) {
  const block = make(parent, 'section')
  block.className = 'cms-section cms-' + section.type
  function text(parent, tag, source, key, label) {
    const node = make(parent, tag, source[key])
    bind(node, source, key, label, value => { node.textContent = value })
    return node
  }
  if ('headline' in section) text(block, 'h2', section, 'headline', 'Headline')
  if ('body' in section) text(block, 'p', section, 'body', 'Body')
  if (section.photo) photo(make(block, 'img'), section, 'photo')
  if (section.type === 'gallery') {
    const grid = make(block, 'div')
    section.photos.forEach((_, i) => photo(make(grid, 'img'), section.photos, i))
  }
  if (section.type === 'cta') {
    const anchor = text(block, 'a', section, 'linkLabel', 'Link text')
    if (safeLink(section.href)) anchor.setAttribute('href', section.href)
    bind(anchor, section, 'href', 'Site path', () => {})
  }
  if (section.type === 'faq') for (const group of section.groups) {
    text(block, 'h3', group, 'title', 'Group title')
    for (const item of group.items) {
      const entry = make(block, 'details')
      text(entry, 'summary', item, 'q', 'Question')
      const answer = make(entry, 'div')
      answer.className = 'answer'
      text(answer, 'p', item, 'a', 'Answer')
    }
  }
  if (section.type === 'packages') for (const item of section.items) {
    if (![item.name, item.price, item.hours, item.note, ...item.includes].some(value => value.trim())) continue
    const article = make(block, 'article')
    const entry = make(article, 'div')
    const heading = make(entry, 'div')
    heading.className = 'package-heading'
    text(heading, 'h3', item, 'name', 'Package')
    text(heading, 'strong', item, 'price', 'Price')
    text(entry, 'p', item, 'hours', 'Hours')
    const details = make(article, 'div')
    text(details, 'p', item, 'note', 'Package details')
    const list = make(details, 'ul')
    item.includes.forEach((value, i) => {
      if (value.trim()) text(list, 'li', item.includes, i, 'Inclusion')
    })
  }
  if (section.type === 'packages' && !block.childElementCount) block.remove()
  if (section.type === 'testimonials') for (const item of section.items) {
    const entry = make(block, 'figure')
    text(entry, 'blockquote', item, 'quote', 'Quote')
    text(entry, 'figcaption', item, 'attribution', 'Attribution')
  }
}

export function renderSite(root, route, snapshots, editing) {
  const { groups, page } = layout(root, route)
  const main = root.querySelector('main')
  const targets = new Map()
  for (const id of [page, 'site-shared', 'settings']) {
    const data = snapshots.get(id)
    if (!data) continue
    const bind = (element, source, key, label, update, image = false) => {
      if (editing !== id) return
      if (!targets.has(element)) targets.set(element, [])
      targets.get(element).push({ source, key, label, update, image })
    }
    const photo = (img, source, key, alt) => {
      const approval = source[key]
      if (approval) {
        const meta = data.photos?.find(item => item.approvalId === approval)
        img.alt = alt ?? meta?.alt ?? ''
        if (alt === undefined) img.loading = 'lazy'
        const size = innerWidth * devicePixelRatio <= 320 ? 320 : 1280
        const src = /^static:[\w-]+\.(jpg|webp)$/.test(approval) ? '/images/' + approval.slice(7)
          : editing === id ? '/draft/' + approval + '/1280' : '/api/v1/public/media/' + approval + '/' + size
        img.setAttribute('src', src)
      }
      bind(img, source, key, 'Photograph', () => {}, alt === undefined ? 'library' : 'layout')
    }
    for (const section of data.document.sections) {
      if (section.type === 'settings') {
        const footer = root.querySelector('footer')
        const links = make(footer, 'div')
        links.className = 'cms-links'
        for (const [name, value, prefix] of [
          [section.email, section.email, 'mailto:'], [section.phone, section.phone, 'tel:'],
          ['Instagram',section.instagram,''], ['TikTok',section.tiktok,''], ['Pixieset',section.pixiesetUrl,''],
        ]) if (value && (prefix || safeLink(value))) make(links, 'a', name).setAttribute('href', prefix + value)
        if (!links.childElementCount) links.remove()
        continue
      }
      if (section.type !== 'layout') {
        // Keep Investment packages with the introduction, ahead of the
        // photographic study, so visitors see the options without a long scroll.
        const investment = section.type === 'packages' && id === 'site-investment'
          ? groups.get('investment')?.element.querySelector('.investment-copy')
          : null
        addition(investment || main, section, photo, bind)
        continue
      }
      const group = groups.get(section.id)
      if (!group || group.owner !== id) continue
      if (section.hidden) { group.element.remove(); continue }
      if (group.element.parentNode === main) main.append(group.element)
      for (const [label, field] of group.fields) {
        const { node, attribute, value } = field
        if (!Object.hasOwn(section.values, label)) continue
        const whitespace = !attribute && /^(\s*)[\s\S]*?(\s*)$/.exec(node.data)
        const update = next => {
          if (!attribute) node.data = whitespace[1] + next + whitespace[2]
          else if (attribute !== 'href' || safeLink(next)) node.setAttribute(attribute, next)
        }
        if (section.values[label] !== value) update(section.values[label])
        bind(attribute ? node : node.parentElement, section.values, label, label, update)
      }
      if (section.id === 'investment') {
        const copy = group.element.querySelector('.investment-copy')
        const link = copy.querySelector('a')
        if (section.values.hours?.trim()) link.before(make(copy, 'p', section.values.hours))
        const lines = section.values.inclusions?.split(/\r?\n/).filter(line => line.trim())
        if (lines?.length) {
          const list = make(copy, 'ul')
          lines.forEach(line => make(list, 'li', line))
          link.before(list)
        }
        const track = group.element.querySelector('.wedding-photo-track')
        if (track && section.photos.length) {
          const initialLink = track.querySelector('a')
          if (initialLink) {
            targets.delete(initialLink)
            const initialSpan = initialLink.querySelector('span')
            if (initialSpan) targets.delete(initialSpan)
          }
          group.photos.forEach(img => {
            const src = img.getAttribute('src')
            if (src?.startsWith('/images/')) img.dataset.staticPhoto = 'static:' + src.slice(8)
          })
          const count = section.photos.length
          if (count < group.photos.length) {
            for (const img of group.photos.slice(count)) targets.delete(img)
            group.photos.length = count
          } else if (count > group.photos.length) {
            for (let i = group.photos.length; i < count; i++) {
              const img = root.ownerDocument.createElement('img')
              img.loading = 'lazy'
              const label = 'Photo description ' + (i + 1)
              const describe = value => { img.alt = value }
              describe(section.values[label] || '')
              bind(img, section.values, label, label, describe)
              group.photos.push(img)
            }
          }
          track.replaceChildren()
          group.photos.forEach((img, i) => {
            const linkKey = 'Photo link ' + (i + 1)
            const textKey = 'Photo link text ' + (i + 1)
            const href = (Object.hasOwn(section.values, linkKey)
              ? section.values[linkKey]
              : i === 2 ? (section.values['Destination 2'] || '') : '').trim()
            const textLabel = Object.hasOwn(section.values, textKey)
              ? section.values[textKey]
              : i === 2 ? (section.values['Link text 2'] || '') : ''
            if (href && safeLink(href)) {
              const anchor = make(track, 'a')
              anchor.setAttribute('href', href)
              anchor.append(img)
              if (textLabel.trim()) make(anchor, 'span', textLabel)
            } else {
              track.append(img)
            }
          })
        }
      }
      if (section.id === 'album') {
        for (const img of group.photos.slice(section.photos.length)) img.closest('button').remove()
        for (let i = group.photos.length; i < section.photos.length; i++) {
          const button = make(group.element.querySelector('.prints'), 'button')
          button.type = 'button'
          const img = make(button, 'img')
          const label = 'Photo description ' + (i + 1)
          const describe = value => {
            img.alt = value
            button.setAttribute('aria-label', 'Enlarge photograph: ' + value)
          }
          describe(section.values[label])
          bind(img, section.values, label, label, describe)
          group.photos.push(img)
        }
      }
      group.photos.slice(0, section.photos.length).forEach((img, i) => photo(img, section.photos, i, img.alt))
    }
  }
  const budget = root.querySelector('[data-coverage]')
  const offer = snapshots.get('site-investment')?.document.sections.find(s => s.id === 'investment')
  if (budget && offer) {
    const price = offer.values?.['Heading 3']?.trim()
    budget.textContent = offer.hidden || !price ? '' : /^from\s+/i.test(price)
      ? 'Wedding coverage starts at ' + price.replace(/^from\s+/i, '') + '. '
      : 'Wedding coverage: ' + price + '. '
  }
  return targets
}
