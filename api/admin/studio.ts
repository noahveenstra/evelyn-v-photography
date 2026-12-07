import fonts from './studio-fonts.ts'

export const studioStyles = fonts + `
:root{
  color-scheme:light; --ink:#262c20; --muted:#565e51; --rule:#d8d8cd; --paper:#f5f3eb;
  --white:#fffefa; --rail:#222c23; --primary:#324f3b; --focus:#9b4a2e; --accent:#713e2d;
  --display:"Studio Averia",Georgia,serif; --body:"Studio Instrument",system-ui,sans-serif;
}
*{box-sizing:border-box}
[hidden]{display:none!important}
body.studio{margin:0;background:var(--paper);color:var(--ink);font:400 1rem/1.5 var(--body);max-width:none;padding:0}
.studio a{color:inherit}
.studio :focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.studio h1,.studio h2,.studio h3,.studio p{margin:0;overflow-wrap:anywhere}
.studio h1,.studio h2,.studio .brand-name{font-family:var(--display);font-weight:400}
.studio h1{font-size:clamp(2.6rem,5vw,4.4rem);line-height:1.02;letter-spacing:-.04em}
.studio h2{font-size:1.7rem;line-height:1.15;letter-spacing:-.02em}
.studio h3{font-size:1rem;line-height:1.3;font-weight:650}
.studio p,.studio small{color:var(--muted)}
.studio-shell{display:grid;grid-template-columns:15rem minmax(0,1fr);min-height:100vh}
.studio-rail{display:flex;flex-direction:column;gap:2rem;position:sticky;top:0;height:100vh;padding:1.75rem 1.15rem 1.2rem;background:var(--rail);color:#faf6e9}
.studio-brand{display:flex;align-items:center;gap:.75rem;text-decoration:none;padding:0 .25rem}
.studio-brand .mark{display:grid;place-items:center;width:2.75rem;height:2.75rem;flex:none;border:1px solid #99a38a;color:#e1cd9f;font:1rem var(--display);letter-spacing:-.07em}
.brand-name{display:block;font-size:1.25rem;line-height:1.12}
.studio-brand small{display:block;color:#d0d7c6;font-size:.75rem}
.studio-nav{display:grid;gap:.3rem}
.studio-nav a,.studio-rail .signout{display:flex;align-items:center;min-height:2.9rem;padding:.45rem .75rem;border-radius:.35rem;color:#e8ecdf;text-decoration:none;font-weight:550;font-size:.95rem}
.studio-nav a:hover,.studio-rail .signout:hover{background:#344234}
.studio-nav a[aria-current]{background:#3b4c3b;color:#fffaf0;box-shadow:inset 3px 0 #ddbd87}
.studio-rail :focus-visible{outline-color:#f0d2a3}
.studio-rail form{margin-top:auto}
.studio-rail .signout{border-color:#687464;background:transparent;width:100%}
.studio-main{min-width:0;width:min(100%,92rem);margin:0 auto;padding:clamp(1rem,4vw,3.25rem)}
.studio-main>.topline{border-bottom:1px solid var(--rule);padding-bottom:.65rem;margin-bottom:2rem;color:var(--muted);font-size:.8rem;font-weight:650;letter-spacing:.07em;text-transform:uppercase}
.studio .lead{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;margin:0 0 1.6rem;padding:0 0 1.35rem;border:0;border-bottom:1px solid var(--rule)}
.studio .lead p{margin-top:.6rem;max-width:46ch}
.studio .panel{min-width:0;padding:clamp(.85rem,2.5vw,1.5rem);background:var(--white);border:1px solid var(--rule);border-radius:.65rem;box-shadow:0 1px 2px #28270c09}
.studio .panel>p,.studio .panel>h2+p{margin-top:.35rem}
.studio .actions{display:flex;align-items:center;gap:.55rem;flex-wrap:wrap}
.studio button,.studio .button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:.35rem;background:var(--white);border:1px solid #aeb4a7;border-radius:.35rem;padding:.5rem .78rem;min-height:2.65rem;color:var(--ink);font:600 .9rem/1.2 var(--body);margin:0;text-decoration:none;text-align:center}
.studio button:hover,.studio .button:hover{background:#ecefe4;border-color:#879782}
.studio button:disabled,.studio [aria-disabled=true]{cursor:not-allowed;opacity:.52}
.studio .primary{background:var(--primary);color:#fffdf3;border-color:var(--primary)}
.studio .primary:hover{background:#273d2d;color:#fffdf3;border-color:#273d2d}
.studio .quiet{background:transparent}
.studio label{display:grid;align-content:start;gap:.3rem;min-width:0;margin:0;font-size:.87rem;font-weight:650}
.studio input:not([type=checkbox]),.studio textarea,.studio select{min-width:0;width:100%;min-height:2.65rem;padding:.46rem .65rem;font:400 .96rem/1.35 var(--body);color:var(--ink);border:1px solid #afb5a8;border-radius:.35rem;background:var(--white);max-width:100%}
.studio input[type=range]{padding:0;accent-color:var(--primary)}
.studio input[type=checkbox]{accent-color:var(--primary)}
.studio textarea{min-height:5.25rem;resize:vertical}
.studio fieldset{min-width:0;border:1px solid var(--rule);border-radius:.45rem;margin:0;padding:.85rem}
.studio legend{padding:0 .2rem;font-size:.86rem;font-weight:650}
.studio .row{display:flex;gap:.85rem;flex-wrap:wrap;align-items:end}
.studio .row>label{flex:1 1 9rem}
.studio .stack{display:grid;gap:1rem;align-content:start;min-width:0}
.studio .status{font-size:.87rem;color:var(--primary);overflow-wrap:anywhere}
.studio .status:empty{display:none}
.studio .badge{display:inline-flex;align-items:center;border:1px solid #c9d0bf;background:#eef0e7;color:#395042;padding:.12rem .55rem;border-radius:1rem;font-size:.78rem;font-weight:650}
.studio .empty{display:grid;justify-items:center;text-align:center;gap:.6rem;padding:2rem 1rem;border:1px dashed #aeb7a7;border-radius:.5rem;background:#f7f8f0;color:var(--muted)}
.studio .empty strong{color:var(--ink);font-size:1.06rem}
.studio .workspace-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}
.studio .workspace-card{display:flex;flex-direction:column;gap:.6rem;align-items:flex-start;padding:1.25rem;background:var(--white);border:1px solid var(--rule);border-top:4px solid #839273;border-radius:.55rem;text-decoration:none;min-height:10rem}
.studio .workspace-card:nth-child(2){border-top-color:#aa8769}
.studio .workspace-card:nth-child(3){border-top-color:#8f665b}
.studio .workspace-card:hover{border-color:#829279;background:#fbfcf4}
.studio .workspace-card span{margin-top:auto;font-size:.92rem;color:var(--primary);font-weight:700}
.studio dialog{border:1px solid var(--rule);border-radius:.65rem;background:var(--white);color:var(--ink);padding:1.2rem;width:min(37rem,calc(100% - 2rem));max-height:calc(100dvh - 2rem);overflow:auto}
.studio dialog::backdrop{background:#152018a6}
.studio .login{max-width:30rem;margin:auto;min-height:100vh;display:grid;align-content:center;padding:1.25rem}
.studio .login .panel{display:grid;gap:1.1rem;padding:clamp(1.3rem,5vw,2.4rem)}
.studio .login h1{font-size:2.7rem}
.studio .login form{display:grid;gap:1rem}
.studio .login [role=alert]{color:#843b26;background:#faefe7;border-left:3px solid #a55035;padding:.6rem .75rem}
@media(max-width:900px){.studio-shell{grid-template-columns:12.5rem minmax(0,1fr)}.studio-rail{padding:1.25rem .8rem}.studio .workspace-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:650px){.studio-shell{display:block}.studio-rail{height:auto;position:static;gap:.75rem;padding:.85rem 1rem}.studio-brand{padding:0}.studio-rail .mark{width:2.2rem;height:2.2rem}.studio-nav{display:flex;flex-wrap:wrap;gap:.2rem}.studio-nav a{padding:.35rem .55rem;min-height:2.45rem;font-size:.82rem}.studio-rail form{position:static}.studio-rail .signout{width:auto;min-height:2rem;font-size:.8rem}.studio-main>.topline{margin-bottom:1.25rem}.studio .lead{align-items:flex-start;flex-direction:column}.studio .workspace-cards{grid-template-columns:1fr}}
`

const navigation = [
  ['overview','/admin','Overview'], ['pages','/api/v1/admin/content','Website pages'],
  ['photos','/api/v1/admin/media/library','Photo library'], ['clients','/admin/crm','Clients'],
] as const
type Area = typeof navigation[number][0]

export function studioStart(area: Area, showClients = true) {
  return `<body class="studio"><div class="studio-shell"><aside class="studio-rail">
<a class="studio-brand" href="/admin"><span class="mark" aria-hidden="true">EV</span><span><span class="brand-name">Evelyn V</span><small>Photography studio</small></span></a>
<nav class="studio-nav" aria-label="Admin navigation">${navigation.filter(([id]) => showClients || id !== 'clients')
.map(([id, href, label]) => `<a href="${href}"${id === area ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
<form action="/admin/sign-out" method="post"><button class="signout" type="submit">Sign out</button></form>
</aside><main class="studio-main"><div class="topline">Studio workspace</div>`
}

export const studioEnd = '</main></div>'
