-- Lojinha da Camis — estrutura inicial do banco (ainda não executar).
-- Vamos revisar e configurar autenticação antes de aplicar esta migração.

create table if not exists public.camis_pets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  variation text not null default 'Normal',
  price numeric(10,2) not null check (price >= 0),
  image_path text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.camis_pet_reservations (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.camis_pets(id) on delete cascade,
  reservation_token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  created_at timestamptz not null default now()
);

create index if not exists camis_reservations_pet_expiry_idx
  on public.camis_pet_reservations(pet_id, expires_at);

-- IMPORTANTE:
-- A reserva deve ser feita por uma função transacional que bloqueia a linha
-- do pet (SELECT ... FOR UPDATE), verifica reservas não expiradas e cria
-- expires_at = now() + interval '10 minutes'. Não liberar reserva apenas
-- com JavaScript no navegador. RLS e funções seguras serão adicionadas após
-- definir a conta administradora da Camis e o fluxo de checkout.
