-- (2026-11-29, owner) PLAY TO PAY — slim test.
-- Signed-in players (Google, optional) earn 10 points per win at a Tunga table with >= 4 real signed-in players.
-- 500 points = one free Bale box. Test capped at 20 boxes (pp_settings.free_box_cap).
-- Balance = SUM(points) of the ledger; there is no editable balance column.
-- Only the server (service role) touches these tables: RLS on, no policies, functions not callable by anon/authenticated.
-- Run once in the Supabase SQL Editor of the Tunga project (wbidmtgnhiinvfnrsqkk).

create table if not exists public.pp_points (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  email       text not null,
  kind        text not null check (kind in ('win', 'redeem', 'restore')),
  game        text check (game in ('tunga', 'bale')),
  game_code   text,                      -- table code the win came from
  redemption_id bigint,
  points      integer not null check (points <> 0),
  created_at  timestamptz not null default now(),
  check (kind <> 'win' or (game is not null and game_code is not null and points > 0))
);
-- one table result can award a player only once
create unique index if not exists pp_points_one_win on public.pp_points (game, game_code, user_id) where kind = 'win';
create index if not exists pp_points_user on public.pp_points (user_id);

create table if not exists public.pp_redemptions (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  email       text not null,
  product     text not null check (product in ('bale', 'tunga')),
  points      integer not null check (points >= 500),
  status      text not null default 'requested' check (status in ('requested', 'dispatched', 'cancelled')),
  woo_order_id bigint,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- one open request per player
create unique index if not exists pp_redemptions_one_open on public.pp_redemptions (user_id) where status = 'requested';

create table if not exists public.pp_settings (
  key   text primary key,
  value jsonb not null
);
insert into public.pp_settings (key, value) values
  ('free_box_cap', '20'), ('points_per_win', '10'), ('redeem_at', '500'),
  ('min_real_players', '{"tunga": 4, "bale": 2}'), ('reward_products', '["bale"]')
on conflict (key) do nothing;

alter table public.pp_points      enable row level security;
alter table public.pp_redemptions enable row level security;
alter table public.pp_settings    enable row level security;
-- (no policies on purpose)

create or replace function public.pp_balance(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(points), 0)::integer from public.pp_points where user_id = p_user
$$;

-- Award a finished table. p_winners = signed-in winners; p_real = number of real signed-in players at the table.
-- Returns how many rows were written (0 if the table did not qualify or was already awarded).
create or replace function public.pp_award(p_game text, p_code text, p_real integer, p_winners uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_min integer := (select (value ->> p_game)::integer from public.pp_settings where key = 'min_real_players');
  v_pts integer := (select value::text::integer from public.pp_settings where key = 'points_per_win');
  v_n integer;
begin
  if v_min is null or p_real < v_min or coalesce(array_length(p_winners, 1), 0) = 0 then return 0; end if;
  insert into public.pp_points (user_id, email, kind, game, game_code, points)
  select u.id, coalesce(u.email, ''), 'win', p_game, p_code, v_pts
  from auth.users u where u.id = any (p_winners)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Request the free box. Takes the WHOLE balance (owner rule: balance resets to zero).
-- Errors: not_enough_points, already_requested, product_not_offered, test_full.
create or replace function public.pp_redeem(p_user uuid, p_product text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_bal integer; v_id bigint; v_email text;
  v_at  integer := (select value::text::integer from public.pp_settings where key = 'redeem_at');
  v_cap integer := (select value::text::integer from public.pp_settings where key = 'free_box_cap');
begin
  perform pg_advisory_xact_lock(hashtext('pp_user:' || p_user::text));
  perform pg_advisory_xact_lock(hashtext('pp_cap'));
  if not exists (select 1 from public.pp_settings s, jsonb_array_elements_text(s.value) p
                 where s.key = 'reward_products' and p = p_product) then
    raise exception 'product_not_offered';
  end if;
  if exists (select 1 from public.pp_redemptions where user_id = p_user and status = 'requested') then
    raise exception 'already_requested';
  end if;
  v_bal := public.pp_balance(p_user);
  if v_bal < v_at then raise exception 'not_enough_points'; end if;
  if (select count(*) from public.pp_redemptions where status <> 'cancelled') >= v_cap then
    raise exception 'test_full';
  end if;
  select email into v_email from auth.users where id = p_user;
  insert into public.pp_redemptions (user_id, email, product, points)
  values (p_user, coalesce(v_email, ''), p_product, v_bal) returning id into v_id;
  insert into public.pp_points (user_id, email, kind, redemption_id, points)
  values (p_user, coalesce(v_email, ''), 'redeem', v_id, -v_bal);
  return v_id;
end $$;

-- Mark a request dispatched (woo order made) or cancelled (points come back).
create or replace function public.pp_settle(p_id bigint, p_status text, p_woo_order bigint default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.pp_redemptions;
begin
  if p_status not in ('dispatched', 'cancelled') then raise exception 'bad_status'; end if;
  select * into r from public.pp_redemptions where id = p_id for update;
  if r.id is null then raise exception 'not_found'; end if;
  if r.status <> 'requested' then raise exception 'already_settled'; end if;
  update public.pp_redemptions set status = p_status, woo_order_id = coalesce(p_woo_order, woo_order_id),
    updated_at = now() where id = p_id;
  if p_status = 'cancelled' then
    insert into public.pp_points (user_id, email, kind, redemption_id, points)
    values (r.user_id, r.email, 'restore', r.id, r.points);
  end if;
end $$;

revoke all on function public.pp_balance(uuid)                      from public, anon, authenticated;
revoke all on function public.pp_award(text, text, integer, uuid[])  from public, anon, authenticated;
revoke all on function public.pp_redeem(uuid, text)                  from public, anon, authenticated;
revoke all on function public.pp_settle(bigint, text, bigint)        from public, anon, authenticated;
grant execute on function public.pp_balance(uuid)                     to service_role;
grant execute on function public.pp_award(text, text, integer, uuid[]) to service_role;
grant execute on function public.pp_redeem(uuid, text)                to service_role;
grant execute on function public.pp_settle(bigint, text, bigint)      to service_role;
