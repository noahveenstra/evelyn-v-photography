// The catalog generator and the browser walk the same inert, trusted template.
// No visitor input or runtime state is read into a draft.
export function layout(root, route) {
  const page = 'site-' + (route.replaceAll('/', '-') || 'home')
  const groups = new Map()
  const shared = 'site-shared'
  function group(element, owner, id) {
    const fields = new Map(), photos = []
    const add = (kind, node, value, attribute) => {
      let n = 1
      while (fields.has(kind + ' ' + n)) n++
      fields.set(kind + ' ' + n, { node, value, attribute })
    }
    function visit(node) {
      if (node.nodeType === 3) {
        const value = node.data.trim()
        if (!value) return
        const parent = node.parentElement
        const kind = parent.closest('a') ? 'Link text' : parent.closest('h1,h2,h3,title') ? 'Heading' :
          parent.closest('summary') ? 'Question' : parent.closest('.answer') ? 'Answer' :
          parent.closest('legend,label') ? 'Form label' : 'Text'
        add(kind, node, value)
        return
      }
      if (node.nodeType !== 1 || node.matches('[data-coverage],svg,script,style,.skip-link,.preview-signout,#viewer,select,textarea,input,#letter > p,#verification,.references,.note-links button')) return
      if (node.matches('img')) {
        photos.push(node)
        add('Photo description', node, node.alt, 'alt')
      }
      if (node.matches('a[href]')) add('Destination', node, node.getAttribute('href'), 'href')
      if (node.hasAttribute('aria-label')) add('Accessible name', node, node.getAttribute('aria-label'), 'aria-label')
      for (const child of node.childNodes) visit(child)
    }
    visit(element)
    if (!fields.size) return
    if (groups.has(id)) throw Error('Duplicate site section ' + id)
    groups.set(id, { id, owner, element, fields, photos })
  }
  group(root.querySelector('title'), page, 'browser-title')
  group(root.querySelector('header'), shared, 'navigation')
  for (const element of root.querySelector('main').children) {
    const id = element.id || [...element.classList].join('-')
    if (id && !element.matches('dialog')) group(element, page, id)
  }
  group(root.querySelector('footer'), shared, 'footer')
  return { page, groups }
}
