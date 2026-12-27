// Установленное приложение открывается сразу, даже без интернета и без запущенного сервера.
// Всё приложение лежит в одном файле tazy.html, его имя в manifest.webmanifest, а рядом значок. Больше ничего не храним:
// таблицы, которые открывает человек, браузер читает прямо с диска, а не по сети.
const CACHE = 'tazy-app', at = path => new URL(path, self.location).href;
const OURS = { // файл и слова, по которым видно, что он наш
  [at('tazy.html')]: '<title>Тазы</title>',
  [at('manifest.webmanifest')]: '"name": "Тазы"',
  [at('icons/icon.svg')]: '<title>Тазы</title>',
};
const HOME = self.location.hostname === 'localhost'; // здесь приложение правят, поэтому сначала спрашиваем сервер
const FRONT = self.location.protocol === 'https:' ? [at('./'), at('index.html')] : []; // на сайте главный адрес ведёт на сборку, как и в index.html

self.addEventListener('install', event => event.waitUntil(Promise.all(Object.keys(OURS).map(refresh)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { method, url } = event.request, file = url.split(/[?#]/)[0];
  if (FRONT.includes(file)) event.respondWith(Response.redirect(at('tazy.html')));
  if (method === 'GET' && OURS[file]) event.respondWith(answer(event, file));
});

/** Отдаём сохранённое, а свежее берём из сети к следующему запуску. */
async function answer(event, file) {
  const saved = await (await caches.open(CACHE)).match(file), fresh = refresh(file);
  if (HOME || !saved) return fresh.catch(() => saved ?? Response.error());
  event.waitUntil(fresh.catch(() => {}));
  return saved;
}

/** На localhost по этому же адресу может ответить чужая программа, поэтому сохраняем только своё. */
async function refresh(file) {
  const page = await fetch(file, { cache: 'no-cache' });
  if (!page.ok || !(await page.clone().text()).includes(OURS[file])) throw new Error('По этому адресу не наше приложение');
  await (await caches.open(CACHE)).put(file, page.clone());
  return page;
}
