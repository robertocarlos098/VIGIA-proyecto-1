-- VIGIA Mobile: pegar en Supabase > SQL Editor > Run
create table if not exists public.vigia_users(
  id uuid primary key,
  correo text unique not null,
  nombre text default '',
  rol text default 'usuario',
  plan text default 'Gratis',
  sal text not null,
  clave_hash text not null,
  creado timestamptz default now()
);
create table if not exists public.vigia_records(
  collection text not null,
  id text not null,
  owner_id uuid not null,
  data jsonb not null default '{}'::jsonb,
  actualizado timestamptz default now(),
  primary key(collection,id)
);
create index if not exists vigia_records_owner_idx on public.vigia_records(collection,owner_id);
alter table public.vigia_users enable row level security;
alter table public.vigia_records enable row level security;
-- Sin politicas publicas: solo entra el servidor de Render con service_role.
