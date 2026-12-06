import {describe,it,expect} from 'vitest';
import {extractCandidate,generateReminders,type Item} from '../src/index';
const fixture:Item={id:'11111111-1111-4111-8111-111111111111',title:'Policy',expiresAt:'2011-12-31',timezone:'Pacific/Apia',amountMinor:null,currency:null,category:null,provider:null,referenceNumber:null,renewalCycle:'annual',cycleMonths:null,anchorDay:31,reminderOffsets:[1,0],status:'active',source:'manual',notes:null,history:[]};
describe('review regressions',()=>{
  it('deduplicates local days collapsed by a skipped date',()=>{
    expect(generateReminders(fixture,{digestHour:8,quietStart:21,quietEnd:8},'2011-12-28T00:00:00Z')).toHaveLength(1);
  });
  it('never moves a pre-expiry reminder beyond the expiry calendar day',()=>{
    expect(generateReminders({...fixture,timezone:'Asia/Kuala_Lumpur',expiresAt:'2027-01-31',reminderOffsets:[0]},{digestHour:22,quietStart:21,quietEnd:8},'2027-01-29T00:00:00Z')).toEqual([]);
  });
  it('does not select between an issue and expiry date',()=>{
    const candidate=extractCandidate('Issued 2026-01-01. Expires 2027-01-01','MYR');
    expect(candidate.expiresAt).toBeNull();expect(candidate.ambiguousDate?.options).toEqual(['2026-01-01','2027-01-01']);
  });
  it('requires selection even if an ISO date accompanies an ambiguous numeric date',()=>{
    expect(extractCandidate('Issued 2026-01-01, ends 03/04/2027','MYR').expiresAt).toBeNull();
  });
});
