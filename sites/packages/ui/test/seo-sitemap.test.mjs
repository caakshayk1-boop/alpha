import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { auditSeo, collectIndexable, listSitemap, pageMeta, SITEMAP_ORIGINS, writePublicSitemap } from '../src/seo-sitemap.mjs';

test('collects self-canonical public pages only, even when tags have varied attribute order', () => {
  const root = mkdtempSync(join(tmpdir(), 'seo-pages-'));
  const origin = SITEMAP_ORIGINS.alpha;
  const fixture = (disk, head) => {
    const file = join(root,disk);
    mkdirSync(dirname(file),{recursive:true}); writeFileSync(file,'<!doctype html><head>'+head+'</head><main><h1>Test</h1></main>');
  };
  try {
    fixture('index.html','<link href="'+origin+'/" rel="canonical">');
    fixture('news/index.html','<link rel="canonical" href="'+origin+'/news/">');
    fixture('private/index.html','<meta content="NOINDEX, follow" name="robots"><link rel="canonical" href="'+origin+'/private/">');
    fixture('old/index.html','<meta http-equiv="refresh" content="0; url=/news/"><link rel="canonical" href="'+origin+'/old/">');
    fixture('duplicate/index.html','<link rel="canonical" href="'+origin+'/news/">');
    fixture('foreign/index.html','<link rel="canonical" href="https://others.example/foreign/">');
    fixture('data/index.html','<link rel="canonical" href="'+origin+'/data/">');
    assert.deepEqual(collectIndexable(root,origin,{skip:['data']}),[origin+'/',origin+'/news/']);
    assert.equal(writePublicSitemap(root,origin,{skip:['data']}),2);
    assert.deepEqual(listSitemap('<url><loc>'+origin+'/a&amp;b/</loc></url>'),[origin+'/a&b/']);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('extracts robots only from head, preserving inherited noindex and content entity parity',()=>{
  const a=pageMeta('<head><title>Alpha &amp; research</title><meta name="googlebot" content="none"><meta property="og:title" content="Alpha &amp; research"></head><body><meta name="robots" content="index,follow"></body>');
  assert.equal(a.title,'Alpha & research');
  assert.equal(a.fields.get('og:title'),a.title);
  assert.equal(a.noindex,true);
  assert.equal(a.redirect,false);
  assert.equal(pageMeta('<head><meta name="robots" content="index,follow"><script>window.x=1</script></head><body><meta name="robots" content="noindex"></body>').noindex,false);
});

test('rejects the public sitemap silently omitting its home and protected pages losing noindex',()=>{
  const root = mkdtempSync(join(tmpdir(),'seo-audit-'));
  const origin = SITEMAP_ORIGINS.rulebook;
  try {
    writeFileSync(join(root,'robots.txt'),'Sitemap: '+origin+'/sitemap.xml\n');
    writeFileSync(join(root,'sitemap.xml'),'<urlset/>');
    writeFileSync(join(root,'404.html'),'<head><meta name="robots" content="noindex"></head>');
    assert.throws(()=>auditSeo(root,origin,{protectedPaths:['/404.html']}),/does not include the public home/);
    assert.throws(()=>auditSeo(root,origin,{requiredPaths:['/record/']}),/sitemap is missing its required page: \/record\//);
    assert.equal(auditSeo(root,origin,{allowEmpty:true,protectedPaths:['/404.html'],requiredPaths:['/record/']}),0);
    assert.throws(()=>auditSeo(root,origin,{allowEmpty:true,protectedPaths:['/terminal/']}),/missing noindex/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
