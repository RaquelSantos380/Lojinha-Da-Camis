-- Encomendas personalizadas da Lojinha da Camis (baseadas no fluxo do Raky Pets Manager).
create table if not exists public.camis_pet_requests (
 id uuid primary key default gen_random_uuid(),
 request_code text not null unique default ('ENC-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
 customer_user_id uuid not null references auth.users(id) on delete cascade,
 customer_name text not null check(char_length(trim(customer_name)) between 2 and 100),
 customer_email text not null,
 roblox_username text not null check(char_length(trim(roblox_username)) between 2 and 40),
 image_path text not null,
 offered_price numeric(10,2) not null check(offered_price>0),
 status text not null default 'pending' check(status in ('pending','countered','accepted','declined','counter_accepted','counter_rejected','completed','cancelled')),
 counter_price numeric(10,2),
 seller_message text,
 show_in_orders boolean not null default false,
 cancel_reason text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 responded_at timestamptz,
 completed_at timestamptz
);
create index if not exists camis_pet_requests_customer_idx on public.camis_pet_requests(customer_user_id,created_at desc);
create index if not exists camis_pet_requests_status_idx on public.camis_pet_requests(status,created_at desc);
alter table public.camis_pet_requests enable row level security;
drop policy if exists "Camis customers read own requests" on public.camis_pet_requests;
create policy "Camis customers read own requests" on public.camis_pet_requests for select to authenticated
 using(customer_user_id=auth.uid() or public.is_camis_admin());
drop policy if exists "Camis customers create own requests" on public.camis_pet_requests;
create policy "Camis customers create own requests" on public.camis_pet_requests for insert to authenticated
 with check(customer_user_id=auth.uid() and lower(customer_email)=lower(coalesce(auth.jwt()->>'email','')));
drop policy if exists "Camis admin manages requests" on public.camis_pet_requests;
create policy "Camis admin manages requests" on public.camis_pet_requests for all to authenticated
 using(public.is_camis_admin()) with check(public.is_camis_admin());
grant select,insert,update,delete on public.camis_pet_requests to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('camis-request-images','camis-request-images',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Camis customers upload own request images" on storage.objects;
create policy "Camis customers upload own request images" on storage.objects for insert to authenticated
 with check(bucket_id='camis-request-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Camis participants read request images" on storage.objects;
create policy "Camis participants read request images" on storage.objects for select to authenticated
 using(bucket_id='camis-request-images' and (
  public.is_camis_admin() or (storage.foldername(name))[1]=(select auth.uid())::text
 ));

create table if not exists public.camis_pet_request_messages (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.camis_pet_requests(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_role text not null check(sender_role in ('seller','customer')),
 message text not null check(char_length(trim(message)) between 1 and 2000),
 created_at timestamptz not null default now()
);
create index if not exists camis_pet_request_messages_idx on public.camis_pet_request_messages(request_id,created_at);
alter table public.camis_pet_request_messages enable row level security;
drop policy if exists "Camis participants read request messages" on public.camis_pet_request_messages;
create policy "Camis participants read request messages" on public.camis_pet_request_messages for select to authenticated
 using(public.is_camis_admin() or exists(select 1 from public.camis_pet_requests r where r.id=request_id and r.customer_user_id=auth.uid()));
drop policy if exists "Camis participants send request messages" on public.camis_pet_request_messages;
create policy "Camis participants send request messages" on public.camis_pet_request_messages for insert to authenticated
 with check(
  (sender_role='seller' and sender_id=auth.uid() and public.is_camis_admin())
  or (sender_role='customer' and sender_id=auth.uid() and exists(
   select 1 from public.camis_pet_requests r where r.id=request_id and r.customer_user_id=auth.uid() and r.status in ('accepted','counter_accepted')
  ))
 );
grant select,insert on public.camis_pet_request_messages to authenticated;

create or replace function public.camis_respond_to_pet_request(p_request_id uuid,p_response text)
returns void language plpgsql security definer set search_path=public as $$
declare v public.camis_pet_requests%rowtype;
begin
 select * into v from public.camis_pet_requests where id=p_request_id for update;
 if not found or v.customer_user_id<>auth.uid() then raise exception 'Encomenda não encontrada.'; end if;
 if v.status<>'countered' then raise exception 'Esta contraproposta não está mais aguardando resposta.'; end if;
 if p_response not in ('accept','reject') then raise exception 'Resposta inválida.'; end if;
 update public.camis_pet_requests set status=case when p_response='accept' then 'counter_accepted' else 'counter_rejected' end,updated_at=now() where id=p_request_id;
end; $$;
revoke all on function public.camis_respond_to_pet_request(uuid,text) from public;
grant execute on function public.camis_respond_to_pet_request(uuid,text) to authenticated;

create or replace function public.camis_raise_pet_request_offer(p_request_id uuid,p_new_price numeric)
returns void language plpgsql security definer set search_path=public as $$
declare v public.camis_pet_requests%rowtype;
begin
 if p_new_price is null or p_new_price<=0 then raise exception 'Informe um valor válido.'; end if;
 select * into v from public.camis_pet_requests where id=p_request_id for update;
 if not found or v.customer_user_id<>auth.uid() then raise exception 'Encomenda não encontrada.'; end if;
 if v.status in ('completed','cancelled','declined','counter_rejected') then raise exception 'Esta encomenda não aceita novos valores.'; end if;
 if p_new_price<=v.offered_price then raise exception 'O novo valor precisa ser maior que a oferta atual.'; end if;
 update public.camis_pet_requests set offered_price=p_new_price,status='pending',counter_price=null,seller_message=null,updated_at=now(),responded_at=null where id=p_request_id;
end; $$;
revoke all on function public.camis_raise_pet_request_offer(uuid,numeric) from public;
grant execute on function public.camis_raise_pet_request_offer(uuid,numeric) to authenticated;

create or replace function public.camis_cancel_pet_request(p_request_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare v public.camis_pet_requests%rowtype;
begin
 if not public.is_camis_admin() then raise exception 'Acesso negado.'; end if;
 if p_reason is null or char_length(trim(p_reason))<3 then raise exception 'O motivo do cancelamento é obrigatório.'; end if;
 select * into v from public.camis_pet_requests where id=p_request_id for update;
 if not found then raise exception 'Encomenda não encontrada.'; end if;
 if v.status in ('completed','cancelled') then raise exception 'Esta encomenda já foi finalizada.'; end if;
 update public.camis_pet_requests set status='cancelled',cancel_reason=trim(p_reason),updated_at=now(),responded_at=now() where id=p_request_id;
end; $$;
revoke all on function public.camis_cancel_pet_request(uuid,text) from public;
grant execute on function public.camis_cancel_pet_request(uuid,text) to authenticated;
notify pgrst,'reload schema';
