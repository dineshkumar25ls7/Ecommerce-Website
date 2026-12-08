import { build } from "esbuild";
import fs from "node:fs/promises";
import path from "node:path";
const web = "frontend/build";
await fs.mkdir(web, { recursive: true });
await build({
  entryPoints: ["frontend/src/index.js"],
  bundle: true,
  jsx: "automatic",
  loader: { ".js": "jsx", ".woff2": "dataurl" },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.REACT_APP_API_URL": '"/api/v1"',
    "process.env.REACT_APP_CURRENCY": '"INR"',
  },
  minify: true,
  outfile: web + "/app.js",
  legalComments: "none",
});
const page = (await fs.readFile("frontend/public/index.html", "utf8")).replace(
  "</head>",
  '<link rel="stylesheet" href="/app.css"><script defer src="/app.js"></script></head>',
);
await fs.writeFile(web + "/index.html", page);
for (const name of ["art", "images", "brand.svg"])
  await fs.cp("frontend/public/" + name, web + "/" + name, { recursive: true });
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};
const assets = {};
async function gather(dir) {
  for (const item of await fs.readdir(dir, { withFileTypes: true })) {
    const name = path.join(dir, item.name);
    if (item.isDirectory()) await gather(name);
    else if (types[path.extname(name)])
      assets["/" + path.relative(web, name)] = [
        types[path.extname(name)],
        (await fs.readFile(name)).toString("base64"),
      ];
  }
}
await gather(web);
await fs.mkdir("dist/server", { recursive: true });
await build({
  stdin: {
    contents: `import {api} from './server/api.mjs';const assets=${JSON.stringify(assets)};export default {async fetch(req,env){const p=new URL(req.url).pathname;if(p.startsWith('/api/v1/'))return api(req,env);if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405});const item=assets[p]||(!p.split('/').pop().includes('.')&&assets['/index.html']);if(!item)return new Response('Not found',{status:404});const [type,bytes]=item;return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)),{headers:{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}})}}`,
    resolveDir: process.cwd(),
  },
  platform: "browser",
  format: "esm",
  bundle: true,
  target: "es2022",
  outfile: "dist/server/index.js",
});
console.log("Storefront and API built.");
