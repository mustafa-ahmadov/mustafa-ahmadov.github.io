/**
 * Dev-server helper (SOFAZ): marks ES module entry points in served HTML with "?module".
 *
 * The VFS middleware decides whether to serve a file as an ES module from request headers
 * (Origin / Sec-Fetch-*). Firefox and Safari only send those on secure origins such as
 * localhost, so when the site is opened via a LAN address (http://10.x.x.x) their module entry
 * points would be served raw and the page never loads. Marking entry points explicitly with
 * "?module" (which the middleware already understands, and propagates to every nested import)
 * makes loading independent of browser and origin.
 */

const fs = require('fs').promises;
const path = require('path');

const isLocalSpecifier = (spec) => /^(\.{1,2}\/|\/(?!\/))/.test(spec) && !spec.includes('?');

/**
 * @param {string} html
 * @return {string}
 */
function rewriteModuleHtml(html) {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (all, attrs, body) => {
    if (!/\btype\s*=\s*["']?module\b/i.test(attrs)) {
      return all;
    }
    const newAttrs = attrs.replace(/(\bsrc\s*=\s*)(["'])([^"']+)\2/i, (m, pre, q, src) => {
      return isLocalSpecifier(src) || /^[\w-][\w./-]*\.js$/.test(src) ? `${pre}${q}${src}?module${q}` : m;
    });
    const newBody = body.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"']+)\2/g, (m, pre, q, spec) => {
      return isLocalSpecifier(spec) ? `${pre}${q}${spec}?module${q}` : m;
    });
    return `<script${newAttrs}>${newBody}</script>`;
  });
}

/**
 * Polka/connect middleware serving rewritten HTML files from `root` (directory index -> index.html).
 *
 * @param {string} root
 */
function moduleHtmlMiddleware(root) {
  return async (req, res, next) => {
    let p = decodeURIComponent(req.path || '/');
    if (p.endsWith('/')) {
      p += 'index.html';
    }
    if (!p.endsWith('.html')) {
      return next();
    }
    const base = path.resolve(root);
    const file = path.resolve(base, '.' + path.posix.normalize(p));
    if (!file.startsWith(base + path.sep)) {
      return next();  // outside root: never serve
    }
    let html;
    try {
      html = await fs.readFile(file, 'utf-8');
    } catch (e) {
      return next();  // not a real file (or virtual): let the normal handlers deal with it
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    res.end(rewriteModuleHtml(html));
  };
}

module.exports = {rewriteModuleHtml, moduleHtmlMiddleware};
