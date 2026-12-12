import fs from 'node:fs';
import path from 'node:path';
import { escapeHtml } from '../src/render.mjs';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const sitemapFile = path.join(DIST, 'sitemap.xml');
if (!fs.existsSync(sitemapFile)) throw new Error('Internal Discovery requires the final rendered sitemap.');
const xml = fs.readFileSync(sitemapFile, 'utf8');
const canonicalUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replaceAll('&amp;', '&').trim());
if (!canonicalUrls.length) throw new Error('Internal Discovery found no sitemap URLs.');
const origin = new URL(canonicalUrls[0]).origin;

function fileFor(url) {
  const pathname = new URL(url).pathname;
  if (pathname === '/') return path.join(DIST, 'index.html');
  if (pathname.endsWith('/')) return path.join(DIST, pathname.slice(1), 'index.html');
  return path.join(DIST, pathname.slice(1));
}
function cleanText(value = '') {
  return String(value).replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/gi, '&').replace(/&#0?39;/gi, "'").replace(/&quot;/gi, '"').replace(/\s+/g, ' ').trim();
}
function noindex(html) { return /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*\bnoindex\b/i.test(html); }
function canonical(html) { return html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1] || ''; }
function h1(html) { return cleanText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || ''); }
function isLearning(url, html) {
  const pathname = new URL(url).pathname;
  return /"@type"\s*:\s*"LearningResource"/.test(html) || /^\/(?:en|ru)\/(?:patterns|practice|explore|contrasts|clinic|glossary)(?:\/|$)/.test(pathname);
}
function mainHtml(html) { return html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || ''; }
function normalizeTarget(href, base) {
  try {
    const url = new URL(href, base);
    if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) return null;
    url.hash = ''; url.search = '';
    return url.href;
  } catch { return null; }
}
function relative(url) { const p = new URL(url); return `${p.pathname}${p.search}${p.hash}`; }

const pages = new Map();
for (const url of canonicalUrls) {
  const file = fileFor(url);
  if (!fs.existsSync(file) || !file.endsWith('.html')) continue;
  const html = fs.readFileSync(file, 'utf8');
  if (canonical(html) !== url || noindex(html)) continue;
  pages.set(url, { url, file, html, title: h1(html), learning: isLearning(url, html) });
}
const learningUrls = new Set([...pages.values()].filter((page) => page.learning).map((page) => page.url));
const enhanced = [];
const utilities = [];
for (const page of pages.values()) {
  if (!page.learning) continue;
  let html = page.html;
  const main = mainHtml(html);
  const links = [];
  const seen = new Set();
  for (const match of main.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const target = normalizeTarget(match[1], page.url);
    if (!target || target === page.url || !learningUrls.has(target) || seen.has(target)) continue;
    const text = cleanText(match[2]);
    if (!text || text.length < 3) continue;
    seen.add(target);
    links.push(target);
  }

  const ru = new URL(page.url).pathname.startsWith('/ru/');
  const shareBar = html.match(/<aside\b[^>]*class=["'][^"']*share-bar[^"']*["'][^>]*data-share-bar[\s\S]*?<\/aside>/i)?.[0] || '';
  if (shareBar && !shareBar.includes('data-save-page')) {
    const addition = `<button type="button" class="share-button" data-save-page aria-pressed="false">${ru ? "Сохранить" : "Save"}</button><button type="button" class="share-button" data-cite-page>${ru ? "Цитировать" : "Cite"}</button>`;
    html = html.replace(/(<div class="share-actions">[\s\S]*?)(<\/div><output class="share-feedback")/i, `$1${addition}$2`);
    utilities.push(page.url);
  } else if (shareBar && shareBar.includes('data-save-page')) utilities.push(page.url);

  if (html.includes('data-internal-discovery-continuation')) {
    enhanced.push(page.url);
  } else if (links.length >= 2) {
    const related = links.slice(0, 3).map((target) => {
      const title = pages.get(target)?.title || cleanText(new URL(target).pathname);
      return `<a href="${escapeHtml(relative(target))}">${escapeHtml(title)} <span aria-hidden="true">→</span></a>`;
    }).join('');
    const heading = ru ? 'Смотрите также' : 'Related reading';
    const block = `<section class="section-pad ruled internal-continuation" data-internal-discovery-continuation><h2>${heading}</h2><div>${related}</div></section>`;
    html = html.replace('</main>', `${block}</main>`);
    enhanced.push(page.url);
  }
  if ((html.includes('data-save-page') || html.includes('data-internal-discovery-continuation')) && !html.includes('src="/assets/internal-discovery.js"')) {
    html = html.replace('</body>', '<script src="/assets/internal-discovery.js" defer></script></body>');
  }
  if (html !== page.html) fs.writeFileSync(page.file, html);
}

const cssFile = path.join(DIST, 'assets', 'styles.css');
let css = fs.readFileSync(cssFile, 'utf8');
if (!css.includes('/* ARWP Internal Discovery & Distribution */')) {
  css += `\n/* ARWP Internal Discovery & Distribution */\nbody main .internal-continuation { max-width: 73rem; margin-inline: auto; padding-block: 1.65rem 2rem; }
.internal-continuation h2 { margin: 0 0 .75rem; font: 400 1.65rem/1.2 var(--serif); }
.internal-continuation div { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,15rem),1fr)); gap: 0 2rem; }
.internal-continuation a { padding: .85rem 0; border-top: 1px solid var(--line); font: 500 1rem/1.45 var(--sans); text-decoration: none; overflow-wrap: anywhere; }
.internal-continuation a:hover { text-decoration: underline; text-underline-offset: .2em; }
.share-button[aria-pressed="true"] { outline: 2px solid currentColor; outline-offset: 2px; }
`;
  fs.writeFileSync(cssFile, css);
}
fs.writeFileSync(path.join(DIST, 'assets', 'internal-discovery.js'), `(()=>{const ru=document.documentElement.lang==='ru';const canonical=()=>document.querySelector('link[rel="canonical"]')?.href||location.href;const title=()=>document.querySelector('h1')?.textContent?.trim()||document.title;const key='metkagram:saved-pages';const feedback=(button,msg)=>{const bar=button.closest('[data-share-bar]');const out=bar?.querySelector('[data-share-feedback]');if(out){out.textContent=msg;setTimeout(()=>out.textContent='',2200)}};document.querySelectorAll('[data-save-page]').forEach(button=>{try{const saved=new Set(JSON.parse(localStorage.getItem(key)||'[]'));button.setAttribute('aria-pressed',String(saved.has(canonical())))}catch{}button.addEventListener('click',()=>{try{const url=canonical(),saved=new Set(JSON.parse(localStorage.getItem(key)||'[]'));if(saved.has(url)){saved.delete(url);button.setAttribute('aria-pressed','false');feedback(button,ru?'Удалено из сохранённых':'Removed from this browser')}else{saved.add(url);button.setAttribute('aria-pressed','true');feedback(button,ru?'Сохранено в этом браузере':'Saved in this browser')}localStorage.setItem(key,JSON.stringify([...saved]))}catch{feedback(button,ru?'Не удалось сохранить':'Could not save')}})});document.querySelectorAll('[data-cite-page]').forEach(button=>button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(\`Metkagram. \${title()}. \${canonical()}\`);feedback(button,ru?'Ссылка для цитирования скопирована':'Citation copied')}catch{feedback(button,ru?'Не удалось скопировать ссылку для цитирования':'Could not copy citation')}}))})();`);

const manifest = { schemaVersion: 1, generatedAt: new Date().toISOString(), arwpRevision: '793483e3404a97f7892e86bcda3fd317d5c7427c', canonicalPageCount: pages.size, learningPageCount: learningUrls.size, continuationPages: enhanced.sort(), utilityPages: utilities.sort(), method: 'derived only from already-rendered same-origin canonical learning links' };
fs.mkdirSync(path.join(DIST, 'data'), { recursive: true });
fs.writeFileSync(path.join(DIST, 'data', 'internal-discovery.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Internal Discovery & Distribution applied: ${learningUrls.size} canonical learning pages reviewed, ${enhanced.length} continuation blocks, ${utilities.length} existing share bars extended with Save/Cite.`);
