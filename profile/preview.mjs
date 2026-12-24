// Local preview: the README in light and dark, as it is on a computer and below that on a phone. Nothing is written to disk,
// and every reload draws the cards again, so edits to config.json show up straight away.
// http://localhost:4321 uses the fetched data, http://localhost:4321/?sample the labelled sample data.
import http from 'node:http';
import { COMPUTER, PHONE } from './posters/kit.mjs';
import { renderAll } from './render.mjs';

const port = Number(process.env.PORT ?? 4321), drawn = Object.create(null);
const pane = (key, mode) => {
  const view = ({ suffix, phone }) => `<article${phone ? ' class="phone"' : ''}>${drawn[key].readme.replace(/<source[^>]*>/g, '')
    .replace(/\.\/profile\/cards\/([\w-]+)-light\.svg/g, `/${key}/$1${suffix}-${mode}.svg`)}</article>`;
  return `<section class="${mode}"><h2>${mode}</h2>${view(COMPUTER)}${view(PHONE)}</section>`;
};
const page = key => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Profile preview</title><style>
body{margin:0;font:14px system-ui;background:#2b2f36;color:#fff}nav{padding:12px 24px}nav a{color:#fff;margin-right:16px}nav a[aria-current]{font-weight:700}main{display:flex;flex-wrap:wrap}
section{flex:1 0 896px;box-sizing:border-box;padding:16px 0 40px;display:flex;flex-direction:column;align-items:center}.light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#f0f6fc}h2{font-size:14px;font-weight:600}
article{width:846px;padding:24px;border:1px solid #d1d9e0;border-radius:6px;font-size:16px;line-height:1.5}.dark article{border-color:#3d444d}img{max-width:100%;box-sizing:content-box}
.phone{width:330px;margin-top:32px}.phone img[width^="33"]{width:50%}</style>
<nav>${['real', 'sample'].map(k => `<a href="/${k === 'sample' ? '?sample' : ''}"${k === key ? ' aria-current="page"' : ''}>${k} data</a>`).join('')}</nav><main>${pane(key, 'light')}${pane(key, 'dark')}</main></html>`;

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost'), [, key, file] = url.pathname.split('/'), svg = drawn[key]?.files.get(file);
    if (svg) return res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }).end(svg);
    if (url.pathname !== '/') return res.writeHead(404).end();
    const want = url.searchParams.has('sample') ? 'sample' : 'real';
    drawn[want] = await renderAll({ sample: want === 'sample' });
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(page(want));
  } catch (error) {
    console.error(error);
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end(`Could not draw the preview: ${error.message}`);
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
