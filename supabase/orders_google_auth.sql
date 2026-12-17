-- Lojinha da Camis: pedidos numerados, entrega e histórico permanente.
-- Execute no SQL Editor do projeto Supabase vcmpxujybffopcomgyca.

create table if not exists public.camis_orders (
 id uuid primary key default gen_random_uuid(),
 order_code text not null unique default ('CAM-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
 customer_name text not null,
 roblox_username text not null,
 total numeric(10,2) not null default 0 check(total >= 0),
 status text not null default 'received' check(status in ('received','delivered','cancelled')),
 created_at timestamptz not null default now(),
 delivered_at timestamptz
);
create table if not exists public.camis_order_items (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.camis_orders(id) on delete cascade,
 pet_id uuid references public.camis_pets(id) on delete set null,
 pet_name text not null,
 pet_variation text not null default 'Normal',
 unit_price numeric(10,2) not null check(unit_price >= 0),
 created_at timestamptz not null default now()
);
create index if not exists camis_orders_created_at_idx on public.camis_orders(created_at desc);
create index if not exists camis_orders_status_idx on public.camis_orders(status);
create index if not exists camis_order_items_order_id_idx on public.camis_order_items(order_id);

alter table public.camis_orders enable row level security;
alter table public.camis_order_items enable row level security;
drop policy if exists "Camis admins read orders" on public.camis_orders;
create policy "Camis admins read orders" on public.camis_orders for select to authenticated using(public.is_camis_admin());
drop policy if exists "Camis admins update orders" on public.camis_orders;
create policy "Camis admins update orders" on public.camis_orders for update to authenticated using(public.is_camis_admin()) with check(public.is_camis_admin());
drop policy if exists "Camis admins read order items" on public.camis_order_items;
create policy "Camis admins read order items" on public.camis_order_items for select to authenticated using(public.is_camis_admin());
grant select,update on public.camis_orders to authenticated;
grant select on public.camis_order_items to authenticated;
revoke insert,update,delete on public.camis_orders,public.camis_order_items from anon,authenticated;

create or replace function public.camis_create_order(
 p_reservation_tokens uuid[],
 p_customer_name text,
 p_roblox_username text
) returns json
language plpgsql security definer set search_path=public
as $$
declare
 v_order public.camis_orders%rowtype;
 v_total numeric(10,2);
 v_count integer;
begin
 if length(trim(coalesce(p_customer_name,'')))<2 or length(trim(coalesce(p_roblox_username,'')))<2 then
  raise exception 'Informe seu nome e seu nick do Roblox.';
 end if;
 if p_reservation_tokens is null or cardinality(p_reservation_tokens)=0 or cardinality(p_reservation_tokens)>20 then
  raise exception 'Não há pets reservados para este pedido.';
 end if;
 perform 1 from public.camis_pet_reservations
  where reservation_token=any(p_reservation_tokens) and expires_at>now()
  for update;
 select count(*) into v_count from public.camis_pet_reservations
  where reservation_token=any(p_reservation_tokens) and expires_at>now();
 if v_count<>cardinality(p_reservation_tokens) then
  raise exception 'A reserva expirou. Volte à loja e tente novamente.';
 end if;
 select coalesce(sum(p.price),0) into v_total
 from public.camis_pet_reservations r join public.camis_pets p on p.id=r.pet_id
 where r.reservation_token=any(p_reservation_tokens) and r.expires_at>now();
 insert into public.camis_orders(customer_name,roblox_username,total)
 values(trim(p_customer_name),trim(p_roblox_username),v_total) returning * into v_order;
 insert into public.camis_order_items(order_id,pet_id,pet_name,pet_variation,unit_price)
 select v_order.id,p.id,p.name,coalesce(p.variation,'Normal'),p.price
 from public.camis_pet_reservations r join public.camis_pets p on p.id=r.pet_id
 where r.reservation_token=any(p_reservation_tokens) and r.expires_at>now();
 delete from public.camis_pet_reservations where reservation_token=any(p_reservation_tokens);
 return json_build_object('id',v_order.id,'order_code',v_order.order_code,'total',v_order.total,'status',v_order.status);
end;
$$;
revoke all on function public.camis_create_order(uuid[],text,text) from public;
grant execute on function public.camis_create_order(uuid[],text,text) to anon,authenticated;

create or replace function public.camis_complete_order_delivery(p_order_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
 if not public.is_camis_admin() then raise exception 'Acesso negado.'; end if;
 update public.camis_orders set status='delivered',delivered_at=now()
 where id=p_order_id and status='received';
 if not found then raise exception 'Pedido não encontrado ou já finalizado.'; end if;
end;
$$;
revoke all on function public.camis_complete_order_delivery(uuid) from public;
grant execute on function public.camis_complete_order_delivery(uuid) to authenticated;

notify pgrst,'reload schema';

-- LOGIN GOOGLE:
-- Ative Google em Supabase > Authentication > Providers e configure Client ID/Secret.
-- Depois que a Camis entrar uma primeira vez com Google, execute este bloco
-- para autorizar somente a conta dela:
insert into public.camis_admins(user_id)
select id from auth.users
where lower(email)=lower('Camisvendasadoptme@gmail.com')
on conflict(user_id) do nothing;
