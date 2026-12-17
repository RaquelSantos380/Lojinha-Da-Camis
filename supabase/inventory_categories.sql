-- Categorias do inventário da Lojinha da Camis.
alter table public.camis_pets
  add column if not exists category text not null default 'pets'
  check (category in ('pets','toys','vehicles','stickers','other'));

drop function if exists public.camis_list_available_pets();
create function public.camis_list_available_pets()
returns table (
  id uuid, name text, variation text, price numeric, image_path text, category text
)
language sql stable security definer set search_path=public
as $$
  select p.id,p.name,p.variation,p.price,p.image_path,p.category
  from public.camis_pets p
  where p.available=true
    and not exists (
      select 1 from public.camis_pet_reservations r
      where r.pet_id=p.id and r.expires_at>now()
    )
  order by p.created_at desc;
$$;
revoke all on function public.camis_list_available_pets() from public;
grant execute on function public.camis_list_available_pets() to anon,authenticated;
notify pgrst,'reload schema';
