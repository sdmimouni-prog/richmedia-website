import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const deps=process.env.RAMADAN_QA_DEPS||'/tmp/richmedia-ramadan-qa/node_modules';
const {JSDOM}=await import(pathToFileURL(`${deps}/jsdom/lib/api.js`).href);
const base=new URL('../../dist/',import.meta.url);
const route='insights/how-to-win-ramadan-2027/';
const html=await readFile(new URL(route+'index.html',base),'utf8');
const doc=new JSDOM(html).window.document;
const canonical='https://www.richmedia.ma/'+route;
assert.equal(doc.querySelectorAll('h1').length,1);
assert.equal(doc.title,'Marketing Ramadan 2027 au Maroc | Le guide Richmedia');
assert.equal(doc.querySelector('link[rel="canonical"]').href,canonical);
assert.equal(doc.querySelector('meta[name="description"]').content,'Téléchargez gratuitement le guide Ramadan 2027 au Maroc. Coûts média, influence, budgets et idées de campagnes issus de 157 campagnes analysées par Richmedia.');
assert.equal(doc.querySelector('meta[property="og:image"]').content,'https://www.richmedia.ma/assets/richmedia-ramadan-2027/og-cover.jpg');
assert.equal(doc.querySelector('meta[name="twitter:card"]').content,'summary_large_image');
const schemas=[...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(e=>{const s=JSON.parse(e.textContent);return s['@graph']||s;});
const report=schemas.find(s=>s['@type']==='Report');assert.ok(report);assert.equal(report.datePublished,undefined);assert.ok(schemas.some(s=>s['@type']==='BreadcrumbList'));
assert.ok((await readFile(new URL('sitemap-0.xml',base),'utf8')).includes(canonical));
const paths=new Set();
for(const element of doc.querySelectorAll('[href],[src],[srcset]')){
  for(const attr of ['href','src']){const value=element.getAttribute(attr);if(value?.startsWith('/')&&!value.startsWith('//')) paths.add(value.split(/[?#]/)[0]);}
  for(const source of (element.getAttribute('srcset')||'').split(',')){const path=source.trim().split(/\s/)[0];if(path.startsWith('/'))paths.add(path);}
}
const missing=[];
for(const path of paths){try{await access(new URL(path.slice(1)+(path.endsWith('/')?'index.html':''),base));}catch{missing.push(path);}}
assert.deepEqual(missing,[]);
for(const image of doc.querySelectorAll('.ramadan-page img')){assert.ok(image.hasAttribute('alt'));assert.ok(image.width>0&&image.height>0);}
assert.equal(doc.querySelector('.hero .art').getAttribute('fetchpriority'),'high');
assert.equal(doc.querySelector('#r-callback').checked,false);
assert.equal(doc.querySelectorAll('.change-copy').length,3);
assert.ok(!/30 slides|cinq concepts créatifs détaillés/.test(doc.querySelector('.ramadan-page').textContent));
assert.equal(doc.querySelectorAll('iframe[src*="googletagmanager.com"]').length,0);
assert.equal(doc.querySelector('#r-role'),null);
assert.equal(doc.querySelector('#r-sector'),null);
assert.equal(doc.querySelector('#r-phone').disabled,true);
assert.equal(doc.querySelectorAll('#ramadan-page .wrap > section').length,3);
assert.equal(doc.querySelectorAll('.site-header').length,1);
assert.equal(doc.querySelector('#ramadan-page').dataset.designVersion,'mobile-v3');
assert.equal(doc.querySelectorAll('#ramadan-page canvas[aria-hidden="true"], #ramadan-page [aria-hidden="true"] > canvas').length,3);
assert.ok(doc.querySelector('.motion-opt'));
await access(new URL('assets/richmedia-ramadan-2027/v3/film-frames.webp',base));
assert.ok(!html.includes('/downloads/how-to-win-ramadan'));
await assert.rejects(access(new URL('downloads/how-to-win-ramadan-2027-richmedia.pdf',base)));
console.log(JSON.stringify({route,internalLinksAndAssetsChecked:paths.size,h1:1,galleryPreviews:3,seo:'passed',sitemap:'passed',brokenInternalLinks:0},null,2));
