/* Translation coverage: every language has every English key, placeholders intact, RTL declared for Arabic. */
const assert = require('node:assert/strict'), path = require('path');
const I = require(path.join(__dirname, '../dist/js/i18n.js'));
const en = Object.keys(I.S.en);
for (const [lang, strings] of Object.entries(I.S)) {
  const missing = en.filter(k => !(k in strings)), extra = Object.keys(strings).filter(k => !(k in I.S.en));
  assert.deepEqual(missing, [], lang + ' missing ' + missing.join(',')); assert.deepEqual(extra, [], lang + ' extra ' + extra.join(','));
  for (const k of en) { const ph = (I.S.en[k].match(/\{\w+\}/g) || []).sort().join(); assert.equal((strings[k].match(/\{\w+\}/g) || []).sort().join(), ph, `${lang}.${k} placeholders`); assert.ok(strings[k].trim().length, `${lang}.${k} empty`); }
}
I.set('ar'); assert.equal(I.dir, 'rtl'); assert.equal(I.t('today.moonIn', { sign: 'Leo' }), 'القمر في Leo');
I.set('zz'); assert.equal(I.lang, 'en'); assert.equal(I.detect(['ms-MY', 'en']), 'ms'); assert.equal(I.detect(['fr-FR']), 'en');
console.log(`PASS i18n: ${Object.keys(I.S).length} languages × ${en.length} keys complete, placeholders intact, RTL + fallback`);
