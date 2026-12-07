import fonts from './studio-fonts.ts'

export const studioStyles = fonts + `
:root {
  color-scheme: light;
  --paper: #f1ede6;
  --white: #fbf9f5;
  --ink: #282120;
  --muted: #605450;
  --rule: #cfc4b9;
  --line: #a89a91;
  --primary: #6b3045;
  --primary-hover: #542137;
  --wash: #e9dce1;
  --focus: #713555;
  --display: "Studio Averia", Georgia, serif;
  --body: "Studio Instrument", system-ui, sans-serif;
}
* { box-sizing: border-box }
[hidden] { display: none !important }
body.studio { margin: 0; background: var(--paper); color: var(--ink); font: 400 1rem/1.5 var(--body) }
.studio a { color: inherit; text-underline-offset: .2em }
.studio :focus-visible { outline: 2px solid var(--focus); outline-offset: 3px }
.studio h1, .studio h2, .studio h3, .studio p { margin: 0; overflow-wrap: anywhere }
.studio h1, .studio h2, .studio-brand, .login-mark { font-family: var(--display); font-weight: 400 }
.studio h1 { font-size: clamp(2.35rem, 4.5vw, 4rem); line-height: 1.03; letter-spacing: -.045em; text-wrap: balance }
.studio h2 { font-size: clamp(1.5rem, 2.6vw, 2.05rem); line-height: 1.12; letter-spacing: -.03em }
.studio h3 { font-size: 1.02rem; line-height: 1.3; font-weight: 650 }
.studio p, .studio small { color: var(--muted) }
.studio-shell { min-height: 100vh }
.studio-header { background: var(--white); border-top: 4px solid var(--primary); border-bottom: 1px solid var(--rule) }
.studio-bar {
  max-width: 90rem; margin: auto; padding: 0 clamp(1rem,4vw,3.25rem);
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; column-gap: 2rem;
}
.studio-brand { color: var(--primary) !important; justify-self: start; text-decoration: none; display: flex; align-items: baseline; gap: .36rem; white-space: nowrap; font-size: 1.66rem; letter-spacing: -.05em }
.studio-brand small { font-family: var(--body); font-size: .81rem; font-weight: 500; letter-spacing: 0 }
.studio-nav { display: flex; gap: clamp(.5rem,2vw,1.6rem); align-items: stretch }
.studio-nav a, .studio .signout { text-decoration: none; font-weight: 600; font-size: .9rem; white-space: nowrap }
.studio-nav a { min-height: 4.05rem; display: grid; align-items: center; padding: .25rem .28rem 0; border-bottom: 3px solid transparent }
.studio-nav a[aria-current] { color: var(--primary); border-color: var(--primary) }
.studio-nav a:hover { color: var(--primary); text-decoration: underline }
.studio-bar form { justify-self: end }
.studio .signout { border: 0; padding-inline: .25rem; background: transparent; color: var(--muted) }
.studio .signout:hover { color: var(--primary); text-decoration: underline }
.studio-main { width: min(100%,90rem); margin: auto; padding: clamp(1.25rem,4vw,3.5rem) clamp(1rem,4vw,3.25rem) 3.5rem; min-width: 0 }
.studio .lead { display: flex; align-items: end; justify-content: space-between; flex-wrap: wrap; gap: .85rem; margin-bottom: 1.5rem; padding-bottom: .9rem; border-bottom: 1px solid var(--line) }
.studio .lead p { margin-top: .4rem; max-width: 52ch }
.studio .panel { min-width: 0; padding: clamp(.85rem,2.25vw,1.45rem); border: 1px solid var(--rule); background: var(--white) }
.studio .actions { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap }
.studio button, .studio .button {
  cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: .35rem;
  background: var(--white); color: var(--ink); border: 1px solid var(--line); border-radius: .2rem; padding: .48rem .8rem;
  min-height: 2.75rem; font: 600 .92rem/1.25 var(--body); margin: 0; text-decoration: none; text-align: center; touch-action: manipulation;
}
.studio button:hover, .studio .button:hover { background: #ede6df }
.studio button:disabled, .studio [aria-disabled=true] { cursor: not-allowed; opacity: .58 }
.studio .primary { background: var(--primary); color: #fff9f5; border-color: var(--primary) }
.studio .primary:hover { background: var(--primary-hover); color: #fff9f5; border-color: var(--primary-hover) }
.studio .quiet { background: transparent }
.studio .text-link { color: var(--primary); font-weight: 650 }
.studio label { display: grid; align-content: start; gap: .32rem; min-width: 0; margin: 0; font-size: .89rem; font-weight: 600 }
.studio input:not([type=checkbox]), .studio textarea, .studio select {
  min-width: 0; width: 100%; min-height: 2.75rem; max-width: 100%; padding: .43rem .62rem;
  border: 1px solid var(--line); border-radius: .2rem; background: var(--white); color: var(--ink); font: 400 1rem/1.35 var(--body);
}
.studio input[type=range] { padding: 0; accent-color: var(--primary) }
.studio input[type=checkbox] { accent-color: var(--primary); inline-size: 1.1rem; block-size: 1.1rem }
.studio textarea { min-height: 5.3rem; resize: vertical }
.studio fieldset { min-width: 0; border: 1px solid var(--rule); margin: 0; padding: .85rem }
.studio legend { padding: 0 .25rem; font-size: .89rem; font-weight: 650 }
.studio summary { cursor: pointer; overflow-wrap: anywhere }
.studio summary:hover { color: var(--primary) }
.studio .row { display: flex; gap: .75rem; flex-wrap: wrap; align-items: end }
.studio .row > label { flex: 1 1 9rem }
.studio .stack { display: grid; gap: .9rem; align-content: start; min-width: 0 }
.studio .status { font-size: .89rem; color: var(--primary); overflow-wrap: anywhere }
.studio .status:empty { display: none }
.studio .badge { font-weight: 600; font-size: .82rem; color: var(--primary); overflow-wrap: anywhere }
.studio .empty { display: grid; align-content: center; gap: .44rem; min-height: 8rem; padding: 1.25rem; border-top: 1px solid var(--rule); color: var(--muted) }
.studio .empty strong { color: var(--ink); font-weight: 650 }
.studio dialog { border: 1px solid var(--line); border-radius: .22rem; background: var(--white); color: var(--ink); padding: clamp(1rem,3vw,1.75rem); width: min(34rem,calc(100% - 2rem)); max-height: calc(100dvh - 2rem); overflow: auto }
.studio dialog::backdrop { background: #23151d9e }
.studio .login { display: grid; justify-items: center; align-content: center; min-height: 100vh; padding: 1.5rem }
.studio .login .panel { width: min(100%,29rem); display: grid; gap: 1rem; padding: clamp(1.25rem,5vw,2.3rem); border-top: 4px solid var(--primary) }
.studio .login h1 { font-size: 2.6rem }
.studio .login form { display: grid; gap: 1rem }
.studio .login [role=alert] { color: #842e45; border-left: 3px solid #842e45; padding: .5rem .75rem; background: #f9e8ed }
.studio .skip { position: absolute; left: 1rem; top: 1rem; transform: translateY(-200%); background: var(--white); padding: .5rem 1rem; z-index: 10 }
.studio .skip:focus { transform: none }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
@media (max-width: 790px) {
  .studio-bar { grid-template-columns: 1fr auto; column-gap: .7rem }
  .studio-brand { min-height: 2.9rem; align-items: center }
  .studio-nav { grid-row: 2; grid-column: 1/-1; gap: .2rem 1rem; flex-wrap: wrap }
  .studio-nav a { min-height: 2.75rem }
  .studio-bar form { grid-column: 2; grid-row: 1 }
}
@media (max-width: 390px) {
  .studio-nav { column-gap: .63rem }
  .studio-nav a { font-size: .8rem }
  .studio-brand small { font-size: .74rem }
}
`

const navigation = [
  ['overview', '/admin', 'Overview'],
  ['pages', '/api/v1/admin/content', 'Website pages'],
  ['photos', '/api/v1/admin/media/library', 'Photo library'],
  ['clients', '/admin/crm', 'Clients'],
] as const
type Area = typeof navigation[number][0]

export function studioStart(area: Area, showClients = true) {
  return `<body class="studio"><div class="studio-shell">
<a class="skip" href="#main">Skip to content</a>
<header class="studio-header"><div class="studio-bar">
<a class="studio-brand" href="/admin">Evelyn V <small>Photography</small></a>
<nav class="studio-nav" aria-label="Admin navigation">${navigation.filter(([id]) => showClients || id !== 'clients')
.map(([id, href, label]) => `<a href="${href}"${id === area ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
<form action="/admin/sign-out" method="post"><button class="signout" type="submit">Sign out</button></form>
</div></header><main id="main" class="studio-main" tabindex="-1">`
}

export const studioEnd = '</main></div>'
