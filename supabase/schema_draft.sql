-- Lojinha da Camis — banco de dados inicial.
-- NÃO EXECUTE antes de criarmos o projeto Supabase e revisarmos as credenciais.
-- A reserva é feita no servidor em uma única transação; nunca apenas no navegador.

create extension if not exists pgcrypto;

create table if not exists public.camis_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.camis_pets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  variation text not null default 'Normal',
  price numeric(10,2) not null check (price >= 0),
  image_path text,
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.camis_pet_reservations (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null unique references public.camis_pets(id) on delete cascade,
  reservation_token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists camis_reservations_expiry_idx
  on public.camis_pet_reservations(expires_at);

alter table public.camis_admins enable row level security;
alter table public.camis_pets enable row level security;
alter table public.camis_pet_reservations enable row level security;

-- Permissões explícitas para as operações usadas pelo painel.
grant select, insert, update, delete on public.camis_pets to authenticated;
grant select, insert, update, delete on public.camis_pet_reservations to authenticated;
revoke all on public.camis_admins from anon, authenticated;


create or replace function public.is_camis_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.camis_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_camis_admin() from public;
grant execute on function public.is_camis_admin() to anon, authenticated;

-- Visitantes não consultam a tabela diretamente. A vitrine usa uma função
-- que também oculta pets com reserva ainda válida.
drop policy if exists "Public sees available Camis pets" on public.camis_pets;

create or replace function public.camis_list_available_pets()
returns table (
  id uuid, name text, variation text, price numeric, image_path text
)
language sql
stable
security definer
set search_path = public
as $
  select p.id, p.name, p.variation, p.price, p.image_path
    from public.camis_pets p
   where p.available = true
     and not exists (
       select 1 from public.camis_pet_reservations r
        where r.pet_id = p.id and r.expires_at > now()
     )
   order by p.created_at desc;
$;

revoke all on function public.camis_list_available_pets() from public;
grant execute on function public.camis_list_available_pets() to anon, authenticated;

drop policy if exists "Camis admins manage pets" on public.camis_pets;
create policy "Camis admins manage pets"
on public.camis_pets for all to authenticated
using (public.is_camis_admin())
with check (public.is_camis_admin());

drop policy if exists "Camis admins manage reservations" on public.camis_pet_reservations;
create policy "Camis admins manage reservations"
on public.camis_pet_reservations for all to authenticated
using (public.is_camis_admin())
with check (public.is_camis_admin());

-- Não há política pública de leitura ou escrita direta nas reservas.
-- O visitante só pode reservar por esta função, que devolve token e validade.
create or replace function public.camis_reserve_pets(p_pet_ids uuid[])
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pet_id uuid;
  v_token uuid;
  v_expires timestamptz;
  v_result jsonb := '[]'::jsonb;
  v_count integer := 0;
begin
  if p_pet_ids is null or cardinality(p_pet_ids) = 0 then
    raise exception 'Selecione pelo menos um pet.';
  end if;
  if cardinality(p_pet_ids) > 20 then
    raise exception 'Você pode reservar até 20 pets por vez.';
  end if;

  -- Bloqueia os pets em ordem fixa para evitar deadlocks e reservas duplicadas.
  for v_pet_id in
    select distinct unnest(p_pet_ids) order by 1
  loop
    perform 1 from public.camis_pets
      where id = v_pet_id and available = true
      for update;
    if not found then
      raise exception 'Um dos pets não está mais disponível. Atualize a loja.';
    end if;

    delete from public.camis_pet_reservations
      where pet_id = v_pet_id and expires_at <= now();

    if exists (
      select 1 from public.camis_pet_reservations
      where pet_id = v_pet_id and expires_at > now()
    ) then
      raise exception 'Um dos pets acabou de ser reservado por outra pessoa.';
    end if;

    v_expires := now() + interval '10 minutes';
    insert into public.camis_pet_reservations(pet_id, expires_at)
    values (v_pet_id, v_expires)
    returning reservation_token into v_token;

    v_result := v_result || jsonb_build_array(jsonb_build_object(
      'pet_id', v_pet_id,
      'reservation_token', v_token,
      'expires_at', v_expires
    ));
    v_count := v_count + 1;
  end loop;

  return json_build_object(
    'success', true,
    'reserved_count', v_count,
    'expires_in_seconds', 600,
    'reservations', v_result
  );
end;
$$;

revoke all on function public.camis_reserve_pets(uuid[]) from public;
grant execute on function public.camis_reserve_pets(uuid[]) to anon, authenticated;

-- Cancelamento voluntário da reserva pelo próprio fluxo de checkout.
create or replace function public.camis_release_reservations(p_tokens uuid[])
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  if p_tokens is null or cardinality(p_tokens) = 0 then
    return json_build_object('success', true, 'released', 0);
  end if;
  delete from public.camis_pet_reservations
   where reservation_token = any(p_tokens);
  get diagnostics v_deleted = row_count;
  return json_build_object('success', true, 'released', v_deleted);
end;
$$;

revoke all on function public.camis_release_reservations(uuid[]) from public;
grant execute on function public.camis_release_reservations(uuid[]) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('camis-pet-images', 'camis-pet-images', true, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Public reads Camis pet images" on storage.objects;
create policy "Public reads Camis pet images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'camis-pet-images');

drop policy if exists "Camis admins upload pet images" on storage.objects;
create policy "Camis admins upload pet images"
on storage.objects for insert to authenticated
with check (bucket_id = 'camis-pet-images' and public.is_camis_admin());

drop policy if exists "Camis admins update pet images" on storage.objects;
create policy "Camis admins update pet images"
on storage.objects for update to authenticated
using (bucket_id = 'camis-pet-images' and public.is_camis_admin())
with check (bucket_id = 'camis-pet-images' and public.is_camis_admin());

drop policy if exists "Camis admins delete pet images" on storage.objects;
create policy "Camis admins delete pet images"
on storage.objects for delete to authenticated
using (bucket_id = 'camis-pet-images' and public.is_camis_admin());

notify pgrst, 'reload schema';


-- PRIMEIRO ACESSO ADMINISTRATIVO
-- Depois que a Camis criar a conta pelo Supabase Auth, copie o UUID dela
-- em Authentication > Users e execute no SQL Editor:
-- insert into public.camis_admins(user_id) values ('UUID-DA-CAMIS');
-- Não crie uma política pública de auto-cadastro de administradores.
