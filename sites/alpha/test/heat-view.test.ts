import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MAP_VIEW, parseMapLocation, parseSavedMapView, stringifyMapView } from '../src/lib/heat-view.ts';

test('saved view is versioned and contains preferences only',()=>{
  const v={...DEFAULT_MAP_VIEW,filters:{...DEFAULT_MAP_VIEW.filters,q:'TCS',order:'swing'},page:4,selected:'TCS'};
  const raw=stringifyMapView(v);
  assert.equal(raw.includes('selected'),false);
  assert.equal(raw.includes('"page"'),false);
  assert.deepEqual(parseSavedMapView(raw,[]),{filters:v.filters,source:v.source,view:v.view});
  assert.equal(parseSavedMapView(raw.replace('"version":1','"version":2'),[]),null);
  assert.equal(parseSavedMapView('{oops',[]),null);
});
test('URL fields are validated and take precedence over mismatched or legacy history',()=>{
  const search='?q=ABC&sector=Technology&size=nonsense&bands=d3,u2,bad&bands=d3&order=down&view=list&source=close&page=2';
  const explicit=parseMapLocation(search,{...DEFAULT_MAP_VIEW,search:'?q=XYZ',selected:'XYZ'},['Technology']);
  assert.deepEqual(explicit,{prefs:{filters:{q:'ABC',sector:'Technology',size:'',direction:'',floor:'0',order:'down',bands:['d3','u2']},source:'close',view:'list'},selected:null,page:1});
  assert.equal(parseMapLocation('?utm_source=alpha',null,[]),null);
});
test('history for the same entry preserves intentional edits and the inspection separately',()=>{
  const search='?q=ABC';
  assert.deepEqual(parseMapLocation(search,{...DEFAULT_MAP_VIEW,search,selected:'XYZ',page:2},[]),{prefs:DEFAULT_MAP_VIEW,selected:'XYZ',page:2});
});
