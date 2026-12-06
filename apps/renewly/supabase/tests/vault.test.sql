begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public,extensions;
select no_plan();

insert into auth.users(id,email) values ('33333333-3333-4333-8333-333333333333','vault@example.invalid');

select lives_ok($$select * from public.reserve_document('33333333-3333-4333-8333-333333333333','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','text/plain',12,'33333333-3333-4333-8333-333333333333/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.txt','ephemeral')$$,'server can reserve a document');
select is((select count(*)::integer from public.documents where user_id='33333333-3333-4333-8333-333333333333'),1,'document metadata is stored under the authenticated UUID');
select is((select retention_mode from public.documents where user_id='33333333-3333-4333-8333-333333333333'),'ephemeral','default capture is extract and delete');
select is((select content_hash from public.documents where user_id='33333333-3333-4333-8333-333333333333'),'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','content hash is persisted');
select is((select created from public.reserve_document('33333333-3333-4333-8333-333333333333','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','text/plain',12,'33333333-3333-4333-8333-333333333333/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.txt','retained') limit 1),false,'same-user content hash deduplicates before another reservation');
update public.profiles set deleting=true where id='33333333-3333-4333-8333-333333333333';
select throws_ok($$select * from public.reserve_document('33333333-3333-4333-8333-333333333333','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','text/plain',12,'33333333-3333-4333-8333-333333333333/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.txt','ephemeral')$$,'P0001','account unavailable','deleting accounts cannot reserve new documents');
select * from finish();
rollback;
