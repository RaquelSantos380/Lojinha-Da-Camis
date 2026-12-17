-- Atualização: login Google dos clientes e acompanhamento privado dos próprios pedidos.
-- Projeto Supabase: vcmpxujybffopcomgyca
alter table public.camis_orders
 add column if not exists customer_user_id uuid references auth.users(id) on delete set null;

create index if not exists camis_orders_customer_user_idx on public.camis_orders(customer_user_id,created_at desc);

alter table public.camis_orders enable row level security;
drop policy if exists "Camis admins read orders" on public.camis_orders;
create policy "Camis admins read orders" on public.camis_orders for select to authenticated
 using(public.is_camis_admin() or customer_user_id=auth.uid());

drop policy if exists "Camis admins update orders" on public.camis_orders;
create policy "Camis admins update orders" on public.camis_orders for update to authenticated
 using(public.is_camis_admin()) with check(public.is_camis_admin());

alter table public.camis_order_items enable row level security;
drop policy if exists "Camis admins read order items" on public.camis_order_items;
create policy "Camis admins and customers read order items" on public.camis_order_items for select to authenticated
 using(
  public.is_camis_admin()
  or exists(select 1 from public.camis_orders o where o.id=order_id and o.customer_user_id=auth.uid())
 );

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
 v_uid uuid := auth.uid();
begin
 if v_uid is null then raise exception 'Entre com sua conta Google para registrar o pedido.'; end if;
 if length(trim(coalesce(p_customer_name,'')))<2 or length(trim(coalesce(p_roblox_username,'')))<2 then
  raise exception 'Informe seu nome e seu nick do Roblox.';
 end if;
 if p_reservation_tokens is null or cardinality(p_reservation_tokens)=0 or cardinality(p_reservation_tokens)>20 then
  raise exception 'Não há pets reservados para este pedido.';
 end if;
 perform 1 from public.camis_pet_reservations
  where reservation_token=any(p_reservation_tokens) and expires_at>now() for update;
 select count(*) into v_count from public.camis_pet_reservations
  where reservation_token=any(p_reservation_tokens) and expires_at>now();
 if v_count<>cardinality(p_reservation_tokens) then
  raise exception 'A reserva expirou. Volte à loja e tente novamente.';
 end if;
 select coalesce(sum(p.price),0) into v_total
 from public.camis_pet_reservations r join public.camis_pets p on p.id=r.pet_id
 where r.reservation_token=any(p_reservation_tokens) and r.expires_at>now();
 insert into public.camis_orders(customer_user_id,customer_name,roblox_username,total)
 values(v_uid,trim(p_customer_name),trim(p_roblox_username),v_total) returning * into v_order;
 insert into public.camis_order_items(order_id,pet_id,pet_name,pet_variation,unit_price)
 select v_order.id,p.id,p.name,coalesce(p.variation,'Normal'),p.price
 from public.camis_pet_reservations r join public.camis_pets p on p.id=r.pet_id
 where r.reservation_token=any(p_reservation_tokens) and r.expires_at>now();
 delete from public.camis_pet_reservations where reservation_token=any(p_reservation_tokens);
 return json_build_object('id',v_order.id,'order_code',v_order.order_code,'total',v_order.total,'status',v_order.status);
end;
$$;
revoke all on function public.camis_create_order(uuid[],text,text) from public;
grant execute on function public.camis_create_order(uuid[],text,text) to authenticated;

-- Autorize a Camis somente depois que ela entrar uma primeira vez com Google.
insert into public.camis_admins(user_id)
select id from auth.users where lower(email)=lower('Camisvendasadoptme@gmail.com')
on conflict(user_id) do nothing;

notify pgrst,'reload schema';
