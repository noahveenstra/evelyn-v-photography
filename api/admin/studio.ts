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
/* Keep the client-facing questionnaire on its own existing page styles. */
.studio .studio-shell, .studio .entry {
  --paper: #f6f6f4;
  --white: #fff;
  --ink: #242223;
  --muted: #555256;
  --rule: #dedcde;
  --line: #9f9b9e;
  --primary: #713149;
  --primary-hover: #562038;
  --wash: #f0e6ea;
  --focus: #813b55;
  background: var(--paper);
}
.studio-shell { display: grid; grid-template-columns: 13rem minmax(0,1fr); min-height: 100vh }
.studio-rail {
  --rail-text: #f3f0f2;
  --rail-secondary: #d1cbd0;
  display: flex; flex-direction: column; position: sticky; top: 0;
  align-self: start; height: 100vh; height: 100dvh; overflow: auto;
  padding: 1.5rem .75rem .75rem; background: #2c292c; color: var(--rail-text);
}
.studio-rail a { color: var(--rail-text) }
.studio-rail :focus-visible { outline-color: #f3dce5; outline-offset: -2px }
.studio-brand {
  display: grid; align-content: center; min-height: 3.5rem; padding: 0 .75rem .75rem;
  font-size: 1.72rem; line-height: 1.08; letter-spacing: -.035em; text-decoration: none;
}
.studio-brand small { color: var(--rail-secondary); font: 400 .8rem var(--body); letter-spacing: 0; margin-top: .22rem }
.studio-nav { margin-block: .75rem 1rem }
.studio-nav ul { list-style: none; padding: 0; margin: 0; display: grid; gap: .25rem }
.studio-nav a, .studio .signout {
  display: flex; align-items: center; min-height: 2.75rem; padding: .44rem .75rem;
  text-align: left; text-decoration: none; font: 600 .93rem/1.3 var(--body); border-radius: .25rem;
}
.studio-nav a:hover { background: #403b40 }
.studio-nav a[aria-current] { background: #4a4148; color: #fff; font-weight: 700 }
.studio-nav li:has(.studio-subnav) > a[aria-current] { background: transparent }
.studio-nav .studio-subnav { gap: .125rem; padding: .25rem 0 .5rem .75rem }
.studio-nav .studio-subnav a { font-size: .86rem; color: var(--rail-secondary) }
.studio-nav .studio-subnav a[aria-current] { color: #fff }
.rail-short { display: none }
.studio-rail form { margin-top: auto }
.studio .signout { width: 100%; justify-content: start; border: 0; background: transparent; color: var(--rail-secondary) }
.studio .signout:hover { background: #403b40; color: #fff }
.studio-main { width: min(100%,93rem); margin: 0 auto; padding: 2.5rem clamp(1.5rem,3vw,3rem) 3rem; min-width: 0 }
.studio-main:focus { outline: none }
.studio .studio-main h1 { font-size: 2.5rem; letter-spacing: -.035em }
.studio .studio-main h2 { font-size: 1.67rem }
.studio .lead { display: flex; align-items: end; justify-content: space-between; flex-wrap: wrap; gap: .75rem; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid var(--rule) }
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
@media (max-width: 900px) {
  .studio-shell { grid-template-columns: 5.75rem minmax(0,1fr) }
  .studio-rail { padding: .75rem .25rem .5rem }
  .studio-brand { text-align: center; place-items: center; padding: 0; font-size: 1.35rem; min-height: 3.25rem }
  .studio-brand small, .studio-nav .rail-full, .studio-brand .rail-full { display: none }
  .studio-nav .rail-short, .studio-brand .rail-short { display: inline }
  .studio-nav a, .studio .signout { justify-content: center; padding: .4rem .18rem; text-align: center; font-size: .81rem }
  .studio-nav .studio-subnav { padding: .25rem 0 .5rem }
  .studio-nav .studio-subnav a { font-size: .76rem; min-height: 2.75rem }
  .studio-main { padding: 1.5rem 1.25rem 2rem }
}
@media (max-width: 530px) {
  .studio-shell { grid-template-columns: 4.75rem minmax(0,1fr) }
  .studio-main { padding: 1.25rem .75rem 2rem }
  .studio .studio-main h1 { font-size: 1.86rem }
  .studio .studio-main h2 { font-size: 1.38rem }
  .studio .lead { margin-bottom: 1rem; padding-bottom: .75rem }
}

`

const navigation = [
  ['overview', '/admin', 'Overview', 'Overview'],
  ['pages', '/api/v1/admin/content', 'Albums', 'Albums'],
  ['packages', '/api/v1/admin/content?page=site-investment', 'Packages', 'Packages'],
  ['photos', '/api/v1/admin/media/library', 'Photo library', 'Photos'],
  ['clients', '/admin/crm', 'Clients', 'Clients'],
] as const
type Area = typeof navigation[number][0]
type StudioOptions = {
  showClients?: boolean
  clientSections?: readonly (readonly [id: string, label: string, shortLabel: string])[]
}

function railText(label: string, shortLabel: string) {
  return label === shortLabel ? label :
    `<span class="rail-full">${label}</span><span class="rail-short">${shortLabel}</span>`
}

export function studioStart(area: Area, { showClients = true, clientSections = [] }: StudioOptions = {}) {
  return `<body class="studio"><div class="studio-shell">
<a class="skip" href="#main">Skip to content</a>
<aside class="studio-rail">
<a class="studio-brand" href="/admin" aria-label="Evelyn V Photography, admin overview">${railText('Evelyn V', 'EV')}<small>Photography</small></a>
<nav class="studio-nav" aria-label="Admin navigation"><ul>${navigation.filter(([id]) => showClients || id !== 'clients')
.map(([id, href, label, shortLabel]) => `<li><a href="${href}"${id === area ? ' aria-current="page"' : ''}>${railText(label, shortLabel)}</a>${
  id === 'clients' && clientSections.length ? `<ul class="studio-subnav" aria-label="Client sections">${clientSections.map(
    ([section, name, compact]) => `<li><a id="tab-${section}" href="#${section}" aria-controls="panel-${section}">${railText(name, compact)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></nav>
<form action="/admin/sign-out" method="post"><button class="signout" type="submit">Sign out</button></form>
</aside><main id="main" class="studio-main" tabindex="-1">`
}

export const studioEnd = '</main></div>'
