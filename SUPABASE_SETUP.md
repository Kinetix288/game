# Pinpoint — Supabase Setup Guide

Pinpoint works out of the box with `localStorage` for multi-profile stats, personal rankings, JSON backups, and seeded challenge links. To enable **Global Leaderboards**, **Optional Profile Cloud Sync**, and **1v1 Live Race Rooms** (via Supabase Realtime Broadcast & Presence), connect a free Supabase project using the steps below.

## 1. Environment Variables

Create a `.env` file in the project root (or set these variables in your hosting provider) using your Supabase Project URL and Publishable/Anon Key:

```bash
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

## 2. Create the Leaderboards Table & Indexes

Open the **SQL Editor** in your Supabase dashboard and run:

```sql
create table if not exists public.leaderboards (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(trim(nickname)) between 1 and 20),
  mode text not null check (mode in (
    'map-countries',
    'map-capitals',
    'borders',
    'country-to-flag',
    'flag-to-country',
    'silhouette',
    'typed-capitals',
    'typed-countries',
    'sudden-death-map',
    'sudden-death-flags'
  )),
  region text not null check (region in ('World', 'Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania')),
  length text not null default 'full' check (length in ('full', 'sprint20')),
  accuracy integer not null check (accuracy between 0 and 100),
  time_ms integer not null check (time_ms > 0 and time_ms < 86400000),
  seed text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists leaderboards_ranking_idx
  on public.leaderboards (mode, region, length, accuracy desc, time_ms asc);
```

## 3. Optional Profile & Mastery Cloud Sync Tables

To sync player profiles and per-country mistake analytics to Supabase alongside localStorage:

```sql
create table if not exists public.profiles (
  id text primary key,
  nickname text not null check (char_length(trim(nickname)) between 1 and 20),
  avatar_iso2 text not null default 'ch',
  accent_key text not null default 'sky',
  xp integer not null default 0,
  total_rounds integer not null default 0,
  best_sudden_death integer not null default 0,
  best_daily_streak integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.country_stats (
  profile_id text not null references public.profiles(id) on delete cascade,
  country_id text not null,
  attempts integer not null default 0,
  first_try_hits integer not null default 0,
  misses integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (profile_id, country_id)
);
```

## 4. Configure Row Level Security (RLS)

Enable RLS and allow anonymous players to read rankings and submit validated scores/profiles:

```sql
alter table public.leaderboards enable row level security;
alter table public.profiles enable row level security;
alter table public.country_stats enable row level security;

create policy "Anyone can read leaderboards"
  on public.leaderboards for select to anon, authenticated using (true);

create policy "Anyone can submit a leaderboard score"
  on public.leaderboards for insert to anon, authenticated
  with check (
    char_length(trim(nickname)) between 1 and 20
    and accuracy between 0 and 100
    and time_ms > 0
  );

create policy "Allow profile upsert"
  on public.profiles for all to anon, authenticated using (true) with check (true);

create policy "Allow country stats upsert"
  on public.country_stats for all to anon, authenticated using (true) with check (true);
```

## 5. Verify Realtime Broadcast for 1v1 Race Rooms

Pinpoint's 1v1 Live Race Rooms use ephemeral **Supabase Realtime Broadcast & Presence** channels (`pinpoint-race-<ROOM_CODE>`). Realtime is enabled by default on new Supabase projects.
