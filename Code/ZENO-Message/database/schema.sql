create extension if not exists pgcrypto;

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  token_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.devices(id) on delete cascade,
  recipient_id uuid not null references public.devices(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint messages_not_self check (sender_id <> recipient_id)
);

create index if not exists messages_recipient_created_idx
  on public.messages (recipient_id, created_at desc);

create index if not exists messages_expires_at_idx
  on public.messages (expires_at);

alter table public.devices enable row level security;
alter table public.messages enable row level security;

revoke all on public.devices from anon, authenticated;
revoke all on public.messages from anon, authenticated;

create or replace function public.delete_expired_messages()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count bigint;
begin
  delete from public.messages
  where expires_at <= now();

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.delete_expired_messages() from public, anon, authenticated;
