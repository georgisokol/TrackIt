import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const directory = 'dist'
for (const size of [192, 512]) {
  await sharp('public/icon.svg').resize(size, size).png().toFile(join(directory, `icon-${size}.png`))
}
await sharp('public/icon.svg').resize(410, 410)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: '#145c54' })
  .png().toFile(join(directory, 'icon-maskable.png'))

async function list(path, prefix = '') {
  const files = []
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const relative = `${prefix}${entry.name}`
    if (entry.isDirectory()) files.push(...await list(join(path, entry.name), `${relative}/`))
    else if (/\.(html|js|css|png|svg|webmanifest)$/.test(entry.name) && entry.name !== 'sw.js') files.push(relative)
  }
  return files.sort()
}
const files = await list(directory)
const hash = createHash('sha256')
for (const file of files) hash.update(await readFile(join(directory, file)))
const version = hash.digest('hex').slice(0, 16)
const assets = files.map(file => `/${file}`)
const worker = `
const CACHE = 'biteday-static-${version}';
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('biteday-static-') && key !== CACHE).map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache => cache.match('/index.html')).then(cached => cached || fetch(event.request)));
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(cached => cached || fetch(event.request)));
  }
});
`
await writeFile(join(directory, 'sw.js'), worker)
console.log(`PWA: ${assets.length} static assets, version ${version}`)
