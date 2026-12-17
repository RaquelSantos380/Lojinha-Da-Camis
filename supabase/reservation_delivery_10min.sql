-- Reserva de 10 minutos ligada ao pedido; baixa definitiva somente na entrega.
-- Execute este arquivo UMA vez no SQL Editor do projeto vcmpxujybffopcomgyca.

alter table public.camis_pet_reservations
  add column if not exists order_id uuid references public.camis_orders(id) on delete cascade;

create index if not exists camis_reservations_order_idx
  on public.camis_pet_reservations(order_id);

create or replace function public.camis_expire_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  -- Se qualquer pet do pedido expirou, cancela a reserva do pedido inteiro.
  update public.camis_orders o
     set status = 'cancelled'
   where o.status = 'received'
     and exists (
       select 1 from public.camis_pet_reservations r
        where r.order_id = o.id and r.expires_at <= now()
     );

  delete from public.camis_pet_reservations r
   where r.expires_at <= now()
      or exists (
        select 1 from public.camis_orders o
         where o.id = r.order_id and o.status = 'cancelled'
      );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.camis_expire_reservations() from public;
grant execute on function public.camis_expire_reservations() to anon, authenticated;

-- A vitrine limpa reservas vencidas antes de montar a lista.
create or replace function public.camis_list_available_pets()
returns table (
  id uuid, name text, variation text, price numeric, image_path text, category text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.camis_expire_reservations();
  return query
    select p.id, p.name, p.variation, p.price, p.image_path, p.category
      from public.camis_pets p
     where p.available = true
       and not exists (
         select 1 from public.camis_pet_reservations r
          where r.pet_id = p.id and r.expires_at > now()
       )
     order by p.created_at desc;
end;
$$;
revoke all on function public.camis_list_available_pets() from public;
grant execute on function public.camis_list_available_pets() to anon, authenticated;

-- Cria pedido e mantém os pets reservados até a entrega ou o vencimento.
create or replace function public.camis_create_order(
 p_reservation_tokens uuid[],
 p_customer_name text,
 p_roblox_username text
) returns json
language plpgsql
security definer
set search_path = public
as $$
declare
 v_order public.camis_orders%rowtype;
 v_total numeric(10,2);
 v_count integer;
 v_uid uuid := auth.uid();
begin
 if v_uid is null then raise exception 'Entre com sua conta Google para registrar o pedido.'; end if;
 if length(trim(coalesce(p_customer_name,''))) < 2 or length(trim(coalesce(p_roblox_username,''))) < 2 then
   raise exception 'Informe seu nome e seu nick do Roblox.';
 end if;
 if p_reservation_tokens is null or cardinality(p_reservation_tokens) = 0 or cardinality(p_reservation_tokens) > 20 then
   raise exception 'Não há pets reservados para este pedido.';
 end if;

 perform 1 from public.camis_pet_reservations
  where reservation_token = any(p_reservation_tokens) and expires_at > now()
  for update;
 select count(*) into v_count from public.camis_pet_reservations
  where reservation_token = any(p_reservation_tokens) and expires_at > now();
 if v_count <> cardinality(p_reservation_tokens) then
   raise exception 'A reserva expirou. Volte à loja e tente novamente.';
 end if;

 select coalesce(sum(p.price),0) into v_total
   from public.camis_pet_reservations r
   join public.camis_pets p on p.id = r.pet_id
  where r.reservation_token = any(p_reservation_tokens) and r.expires_at > now();

 insert into public.camis_orders(customer_user_id,customer_name,roblox_username,total)
 values(v_uid,trim(p_customer_name),trim(p_roblox_username),v_total)
 returning * into v_order;

 insert into public.camis_order_items(order_id,pet_id,pet_name,pet_variation,unit_price)
 select v_order.id,p.id,p.name,coalesce(p.variation,'Normal'),p.price
   from public.camis_pet_reservations r
   join public.camis_pets p on p.id = r.pet_id
  where r.reservation_token = any(p_reservation_tokens) and r.expires_at > now();

 update public.camis_pet_reservations
    set order_id = v_order.id
  where reservation_token = any(p_reservation_tokens) and expires_at > now();

 return json_build_object('id',v_order.id,'order_code',v_order.order_code,'total',v_order.total,'status',v_order.status);
end;
$$;
revoke all on function public.camis_create_order(uuid[],text,text) from public;
grant execute on function public.camis_create_order(uuid[],text,text) to authenticated;

-- A entrega baixa definitivamente os pets; o histórico permanece intacto.
create or replace function public.camis_complete_order_delivery(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
 if not public.is_camis_admin() then raise exception 'Acesso negado.'; end if;

 perform 1 from public.camis_orders
  where id = p_order_id and status = 'received'
  for update;
 if not found then raise exception 'Pedido expirado, não encontrado ou já finalizado.'; end if;

 update public.camis_pets p
    set available = false, updated_at = now()
   from public.camis_order_items i
  where i.order_id = p_order_id and i.pet_id = p.id;

 update public.camis_orders
    set status = 'delivered', delivered_at = now()
  where id = p_order_id and status = 'received';

 if not found then raise exception 'Pedido expirado ou já finalizado.'; end if;
 delete from public.camis_pet_reservations where order_id = p_order_id;
end;
$$;
revoke all on function public.camis_complete_order_delivery(uuid) from public;
grant execute on function public.camis_complete_order_delivery(uuid) to authenticated;

notify pgrst, 'reload schema';
