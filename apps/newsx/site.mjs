import { build } from "esbuild";
import fs from "node:fs";
const client = (
  await build({
    stdin: {
      contents:
        "import React from 'react';import {createRoot} from 'react-dom/client';import Home from './app/page.jsx';createRoot(document.querySelector('#root')).render(React.createElement(Home))",
      resolveDir: process.cwd(),
    },
    bundle: true,
    minify: true,
    write: false,
    jsx: "automatic",
  })
).outputFiles[0].text;
const files = {
  "/": [
    "text/html; charset=utf-8",
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>NewsX</title><meta name="description" content="A ranked brief that tells you what to act on, watch or just know."><meta name="theme-color" content="#f3f5f8"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="NewsX"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/192.png"><link rel="stylesheet" href="/style.css"><div id="root"></div><script src="/client.js"></script></html>',
  ],
  "/client.js": ["application/javascript", client],
  "/style.css": ["text/css", fs.readFileSync("app/style.css", "utf8")],
};
for (const name of fs.readdirSync("public"))
  files["/" + name] = [
    name.endsWith("png")
      ? "image/png"
      : name === "sw.js"
        ? "application/javascript"
        : "application/manifest+json",
    fs.readFileSync("public/" + name, name.endsWith("png") ? "base64" : "utf8"),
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
