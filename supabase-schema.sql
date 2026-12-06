-- ChequeBom — Schema Supabase (cole no SQL Editor do Supabase e clique em Run)
-- Ordem: 1º Supabase, 2º ligar o app, 3º Cloudflare Pages

-- Usuários (Administrador e Usuário/Cliente)
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password text not null, -- na migração final, usar Supabase Auth; aqui mantém o login atual do app
  role text not null check (role in ('admin','user')),
  cpf_cnpj text not null,
  phone text default '',
  code_used text,
  visibility jsonb default '{"dashboard":true,"myCheques":true,"showValues":true,"showRate":true,"showUpcoming":true,"showChart":true,"showIssuer":true,"showPhoto":true}'::jsonb,
  address jsonb default '{"cep":"","street":"","number":"","complement":"","neighborhood":"","city":"","state":""}'::jsonb,
  created_at date not null default current_date
);

-- Códigos de convite gerados pelo Administrador
create table if not exists public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at date not null default current_date,
  created_by uuid references public.app_users(id),
  used_by uuid references public.app_users(id),
  used_by_name text,
  used_at date
);

-- Clientes cadastrados pelo Administrador
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cpf_cnpj text not null,
  phone text default '',
  email text default '',
  address text default '',
  address_obj jsonb default '{"cep":"","street":"","number":"","complement":"","neighborhood":"","city":"","state":""}'::jsonb,
  "limit" numeric not null default 0,
  notes text default '',
  active boolean not null default true,
  user_id uuid references public.app_users(id),
  created_at date not null default current_date
);

-- Movimentações / trocas de cheque
create table if not exists public.movements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  bank text not null default '',
  agency text default '',
  account text default '',
  cheque_number text default '',
  issuer text default '',
  issuer_doc text default '',
  gross numeric not null default 0,
  rate numeric not null default 0,
  discount numeric not null default 0,
  net numeric not null default 0,
  trade_date date not null,
  due_date date not null,
  payment_method text not null default 'Pix' check (payment_method in ('Pix','TED','Dinheiro','Conta')),
  pix_key text default '',
  notes text default '',
  photo text, -- base64 / URL da foto do cheque
  photo_name text,
  status text not null default 'analise' check (status in ('analise','aprovado','pago','compensado','devolvido','cancelado')),
  created_at date not null default current_date,
  updated_at date not null default current_date
);

-- Segurança: ativa RLS. Para o teste inicial, libera acesso com a chave anon.
-- Depois apertamos: só admin vê tudo, usuário só vê os cheques dele.
alter table public.app_users enable row level security;
alter table public.invite_codes enable row level security;
alter table public.clients enable row level security;
alter table public.movements enable row level security;

create policy "acesso app" on public.app_users for all using (true) with check (true);
create policy "acesso app" on public.invite_codes for all using (true) with check (true);
create policy "acesso app" on public.clients for all using (true) with check (true);
create policy "acesso app" on public.movements for all using (true) with check (true);

-- Índices úteis
create index if not exists idx_clients_user on public.clients(user_id);
create index if not exists idx_movements_client on public.movements(client_id);
create index if not exists idx_movements_due on public.movements(due_date);
