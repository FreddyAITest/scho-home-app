-- Nerd-Terminal: Feed + Service-Status
-- Nur der service_role-Key (VPS-Collector) schreibt; angemeldete Nutzer lesen.

create table if not exists public.feed_items (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  external_id text not null,
  title text not null,
  url text,
  summary text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source, external_id)
);

create index if not exists feed_items_published_idx
  on public.feed_items (published_at desc nulls last, created_at desc);

alter table public.feed_items enable row level security;

drop policy if exists "feed_items_read_auth" on public.feed_items;
create policy "feed_items_read_auth"
  on public.feed_items for select
  to authenticated
  using (true);

create table if not exists public.service_status (
  name text primary key,
  ok boolean not null,
  latency_ms integer,
  detail text,
  checked_at timestamptz not null default now()
);

alter table public.service_status enable row level security;

drop policy if exists "service_status_read_auth" on public.service_status;
create policy "service_status_read_auth"
  on public.service_status for select
  to authenticated
  using (true);

-- Realtime für neue Feed-Einträge
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feed_items'
  ) then
    alter publication supabase_realtime add table public.feed_items;
  end if;
end $$;
