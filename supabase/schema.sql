create extension if not exists pgcrypto;

create table if not exists public.produtos (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  nome text not null,
  descricao text default '',
  preco numeric not null default 0,
  preco_promocional numeric,
  categoria text default 'Coleção Atual',
  status text default 'Disponível',
  estoque integer default 0,
  materiais text default '',
  dimensoes text default '',
  fotos text[] default '{}',
  destaque boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente text not null,
  whatsapp text,
  cep text,
  items jsonb not null,
  total numeric not null,
  status text default 'Pendente',
  created_at timestamptz default now()
);

create table if not exists public.configuracoes (
  id integer primary key,
  whatsapp text,
  mensagem_padrao text,
  checkout_url text,
  titulo_home text,
  texto_home text,
  banner text,
  updated_at timestamptz default now()
);

insert into public.configuracoes (id) values (1) on conflict do nothing;

alter table public.produtos enable row level security;
alter table public.pedidos enable row level security;
alter table public.configuracoes enable row level security;

create policy "vitrine le produtos" on public.produtos for select using (true);
create policy "admin gerencia produtos" on public.produtos for all to authenticated using (true) with check (true);

create policy "vitrine cria pedidos" on public.pedidos for insert to anon, authenticated with check (true);
create policy "admin le pedidos" on public.pedidos for select to authenticated using (true);
create policy "admin atualiza pedidos" on public.pedidos for update to authenticated using (true) with check (true);

create policy "vitrine le configuracoes" on public.configuracoes for select using (true);
create policy "admin gerencia configuracoes" on public.configuracoes for all to authenticated using (true) with check (true);

insert into storage.buckets (id, name, public) values ('pecas', 'pecas', true) on conflict do nothing;
create policy "fotos publicas" on storage.objects for select using (bucket_id = 'pecas');
create policy "admin envia fotos" on storage.objects for insert to authenticated with check (bucket_id = 'pecas');
create policy "admin remove fotos" on storage.objects for delete to authenticated using (bucket_id = 'pecas');
