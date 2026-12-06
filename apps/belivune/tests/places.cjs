/* Built-in birthplaces: valid coordinates and IANA zones; search behaves. */
const assert = require('node:assert/strict'), path = require('path');
const P = require(path.join(__dirname, '../dist/js/places-lite.js'));
const seen = new Set();
for (const [name, cc, lat, lon, tz] of P.cities) {
  assert.ok(Math.abs(lat) <= 90 && Math.abs(lon) <= 180, name); assert.match(cc, /^[A-Z]{2}$/); new Intl.DateTimeFormat('en', { timeZone: tz });
  assert.ok(!seen.has(name + cc), 'duplicate ' + name); seen.add(name + cc);
}
assert.equal(P.search('kolk')[0][0], 'Kolkata'); assert.equal(P.search('sao paulo')[0][0], 'São Paulo'); assert.equal(P.search('kuala', 'MY')[0][4], 'Asia/Kuala_Lumpur'); assert.equal(P.search('zzzz').length, 0);
console.log(`PASS places: ${P.cities.length} cities across ${new Set(P.cities.map(c => c[1])).size} countries, valid zones, accent-insensitive search`);
const fs=require('node:fs'),root=path.join(__dirname,'../dist/places'),meta=JSON.parse(fs.readFileSync(path.join(root,'mode.json')));
if(meta.mode==='full'){
 let count=0;const countries=JSON.parse(fs.readFileSync(path.join(root,'countries.json'))),zones=new Set();
 for(const [cc] of countries){const rows=JSON.parse(fs.readFileSync(path.join(root,cc+'.json')));for(const [name,,lat,lon,tz] of rows){assert.ok(name);assert.ok(Math.abs(lat)<=90&&Math.abs(lon)<=180,name);zones.add(tz);count++;}}
 for(const zone of zones)new Intl.DateTimeFormat('en',{timeZone:zone});
 assert.equal(count,meta.count);assert.equal(countries.length,meta.countries);
 console.log(`PASS GeoNames ${count} places, ${countries.length} countries, ${zones.size} valid zones, snapshot ${meta.datasetDate}`);
}
