-- Optimization history (optional feature, enabled via ENABLE_HISTORY=true).
-- Run this in the Supabase SQL editor (free tier) before enabling the flag.

create extension if not exists pgcrypto;

create table if not exists public.optimization_history (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  job_title text not null default '',
  company text not null default '',
  overall_score integer not null check (overall_score between 0 and 100),
  sub_scores jsonb not null default '{}'::jsonb,
  gap_count integer not null default 0,
  change_count integer not null default 0
);

comment on table public.optimization_history is
  'Lightweight run history: scores and counts only — resume/JD content is intentionally never stored.';

create index if not exists optimization_history_created_at_idx
  on public.optimization_history (created_at desc);

-- The app uses the anon key server-side only. Allow inserts and reads for
-- anon; tighten this if you add auth.
alter table public.optimization_history enable row level security;

create policy "anon can insert history"
  on public.optimization_history for insert
  to anon
  with check (true);

create policy "anon can read history"
  on public.optimization_history for select
  to anon
  using (true);
