import { build } from "esbuild";
import { createHash } from "node:crypto";
import fs from "node:fs";
const hash = (text) =>
  createHash("sha256").update(text).digest("hex").slice(0, 10);
const font = fs.readFileSync(
  "node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2",
);
const client = (
  await build({
    stdin: {
      contents:
        "import {render} from 'preact';import Home from './app/page.jsx';render(<Home/>,document.querySelector('#root'))",
      loader: "jsx",
      resolveDir: process.cwd(),
    },
    bundle: true,
    minify: true,
    write: false,
    jsx: "automatic",
    jsxImportSource: "preact",
    target: ["safari16.4", "chrome110"],
  })
).outputFiles[0].text;
const face = "/schibsted.woff2?v=" + hash(font);
const css = (
  await build({
    stdin: {
      contents:
        `@font-face{font-family:Schibsted;src:url(${face}) format("woff2");font-weight:400 900;font-display:swap}` +
        fs.readFileSync("app/style.css", "utf8"),
      loader: "css",
    },
    bundle: true,
    external: ["/*"],
    minify: true,
    write: false,
    target: ["safari16.4", "chrome110"],
  })
).outputFiles[0].text;
const js = "/client.js?v=" + hash(client),
  style = "/style.css?v=" + hash(css);
// Set the saved theme before the first paint, so a dark page never flashes white.
const early =
  "try{var t=localStorage.theme;if(t?t=='dark':matchMedia('(prefers-color-scheme:dark)').matches)document.body.classList.add('dark')}catch(e){}";
const files = {
  "/": [
    "text/html; charset=utf-8",
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>NewsX</title><meta name="description" content="The news in short: a headline, a summary and what to do about it."><meta name="theme-color" content="#f2f3f5"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="NewsX"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/192.png"><link rel="preload" href="${face}" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${style}"></head><body><script src="/theme.js?v=${hash(early)}"></script><div id="root"></div><script src="${js}"></script></body></html>`,
  ],
  "/theme.js": ["application/javascript", early],
  "/client.js": ["application/javascript", client],
  "/style.css": ["text/css", css],
  "/schibsted.woff2": ["font/woff2", font.toString("base64")],
};
const shell = [
  "/",
  js,
  style,
  face,
  "/theme.js?v=" + hash(early),
  "/manifest.webmanifest",
  "/192.png",
];
for (const name of fs.readdirSync("public"))
  files["/" + name] = [
    name.endsWith("png")
      ? "image/png"
      : name === "sw.js"
        ? "application/javascript"
        : "application/manifest+json",
    name === "sw.js"
      ? fs
          .readFileSync("public/sw.js", "utf8")
          .replace("__BUILD__", hash(JSON.stringify([shell, files["/"]])))
          .replace('["__SHELL__"]', JSON.stringify(shell))
      : fs.readFileSync(
          "public/" + name,
          name.endsWith("png") ? "base64" : "utf8",
        ),
  ];
await build({
  entryPoints: ["worker.mjs"],
  bundle: true,
  platform: "browser",
  format: "esm",
  minify: true,
  outfile: "dist/server/index.js",
  define: { FILES: JSON.stringify(files) },
});
console.log(
  `client ${(client.length / 1024).toFixed(0)} KB, style ${(css.length / 1024).toFixed(0)} KB, font ${(font.length / 1024).toFixed(0)} KB`,
);
