// Run after build.mjs. No network access or browser required.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = path => readFileSync(join(dist, path), 'utf8');
const site = JSON.parse(readFileSync(new URL('../site.json', import.meta.url), 'utf8'));
const origin = new URL(site.SiteUrl).origin;
const paths = ['/', '/profile/', '/contact/', '/projects/', ...site.Projects.map(p => '/projects/' + p.Id + '/')];
const sitemap = Array.from(read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
const titles = new Set();
const descriptions = new Set();
assert.equal(sitemap.length, paths.length * 2);
assert.ok(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));

for (const lang of ['en', 'fa']) {
  const prefix = lang === 'fa' ? '/fa' : '';
  assert.match(read(prefix + '/404.html'), /name="robots" content="noindex"/);
  for (const path of paths) {
    const url = origin + prefix + path;
    const html = read(prefix + path + 'index.html');
    assert.doesNotMatch(html, /<a\s(?![^>]*\bhref="[^"]+")[^>]*>/i, url);
    assert.ok(sitemap.includes(url), url);
    assert.ok(html.includes('<html lang="' + lang + '"'), url);
    assert.equal(html.match(/rel="canonical"/g)?.length, 1, url);
    assert.ok(html.includes('rel="canonical" href="' + url + '"'), url);
    for (const code of ['fa', 'en', 'x-default']) {
      const target = origin + (code === 'fa' ? '/fa' : '') + path;
      assert.ok(html.includes('hreflang="' + code + '" href="' + target + '"'), url);
    }
    const graph = JSON.parse(html.match(/type="application\/ld\+json">(.*?)<\/script>/)[1]);
    const page = graph['@graph'].find(node => node.url === url && node['@id'].endsWith('#page'));
    assert.equal(page.inLanguage, lang, url);
    assert.ok(html.includes('property="og:url" content="' + url + '"'), url);
    assert.ok(existsSync(join(dist, new URL(page.image).pathname)), page.image);
    const title = html.match(/<title>(.+?)<\/title>/)?.[1];
    const description = html.match(/name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && !titles.has(title), 'Missing or duplicate title at ' + url);
    assert.ok(description && !descriptions.has(description), 'Missing or duplicate description at ' + url);
    titles.add(title);
    descriptions.add(description);
    for (const [, href] of html.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
      const local = new URL(href, origin).pathname;
      if (local.endsWith('/')) assert.ok(sitemap.includes(origin + local), href);
      else assert.ok(existsSync(join(dist, local)), href);
    }
    const project = site.Projects.find(p => path === '/projects/' + p.Id + '/');
    if (project) {
      assert.equal(page.mainEntity.name, project.Title, url);
      assert.ok(html.includes('data-featured="' + project.Id + '"'), url);
    }
  }
}
console.log('Verified ' + sitemap.length + ' unique pages and their local links.');
