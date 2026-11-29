-- (2026-11-29, owner approved) PLAY TO PAY ANTI-FRAUD. Run once in the Supabase SQL Editor of the Tunga project
-- (wbidmtgnhiinvfnrsqkk), after 0008. Replaces pp_award / pp_redeem (dropped) with pp_award_game / pp_redeem_box.
--
-- EARNING (every table that ends with >= 4 counted signed-in players is recorded in pp_plays, won or lost):
--   * the game lasted at least min_game_secs from the deal (scripts finish a table in 15 seconds)
--     (the server only counts a player who made their own moves and missed at most one timer: src/server/points.ts)
--   * an account earns at most max_wins_per_day counted wins a day (India time)
--   * the same group of accounts earns together at most max_group_wins_per_day tables a day
-- CLAIMING:
--   * at most max_boxes_per_week boxes in any 7 days, on top of the 20-box cap and the end date
--   * one box per phone number and one per address (across all accounts)
--   * HELD for the owner (order stays on-hold in WooCommerce, owner emailed) when: the account is younger than
--     new_account_days, or flag_group_share of its wins came from one group, or it wins flag_win_rate of its
--     games over flag_min_games or more (honest players win about half), or its median winning game is shorter
--     than flag_short_secs
-- OFF SWITCH: update pp_settings set value = 'true' where key = 'paused';   (and 'false' to switch back on)

insert into public.pp_settings (key, value) values
  ('paused', 'false'),
  ('min_game_secs', '480'),
  ('max_wins_per_day', '5'),
  ('max_group_wins_per_day', '3'),
  ('max_boxes_per_week', '3'),
  ('new_account_days', '7'),
  ('flag_group_share', '0.6'),
  ('flag_win_rate', '0.7'),
  ('flag_min_games', '20'),
  ('flag_short_secs', '600')
on conflict (key) do nothing;

create or replace function public.pp_num(p_key text) returns numeric
language sql stable security definer set search_path = public as $$
  select (value #>> '{}')::numeric from public.pp_settings where key = p_key
$$;

-- every counted table, for each counted player: won or lost, how long, with whom
create table if not exists public.pp_plays (
  game        text not null,
  game_code   text not null,
  user_id     uuid not null references auth.users(id) on delete cascade,
  won         boolean not null,
  secs        integer not null,
  group_key   text not null,
  earned      boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (game, game_code, user_id)
);
create index if not exists pp_plays_user on public.pp_plays (user_id, created_at);
create index if not exists pp_plays_group on public.pp_plays (group_key, created_at);
alter table public.pp_plays enable row level security;

alter table public.pp_redemptions
  add column if not exists phone        text,
  add column if not exists address_key  text,
  add column if not exists held_reasons text[];

-- the off switch joins the end date
create or replace function public.pp_live() returns boolean
language sql stable security definer set search_path = public as $$
  select not coalesce((select (value #>> '{}')::boolean from public.pp_settings where key = 'paused'), false)
     and coalesce((select now() < (value #>> '{}')::timestamptz from public.pp_settings
                   where key = 'ends_at' and jsonb_typeof(value) = 'string'), true)
$$;

drop function if exists public.pp_award(text, text, integer, uuid[]);
drop function if exists public.pp_redeem(uuid, text);

-- p_players: [{"uid": "...", "won": true}, ...] = the counted players (the server already left out bots, guests,
-- stand-ins and players who didn't play); p_secs = seconds from the deal to the end. Returns points rows added.
create or replace function public.pp_award_game(p_game text, p_code text, p_players jsonb, p_secs integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_min   integer := (select (value ->> p_game)::integer from public.pp_settings where key = 'min_real_players');
  v_pts   integer := public.pp_num('points_per_win');
  v_real  integer := coalesce(jsonb_array_length(p_players), 0);
  v_group text;
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_n     integer := 0;
  w       record;
begin
  if not public.pp_live() or v_min is null or v_real < v_min then return 0; end if;
  select md5(string_agg(x->>'uid', ',' order by x->>'uid')) into v_group from jsonb_array_elements(p_players) x;
  perform pg_advisory_xact_lock(hashtext('pp_group:' || v_group));

  insert into public.pp_plays (game, game_code, user_id, won, secs, group_key)
  select p_game, p_code, u.id, coalesce((x->>'won')::boolean, false), greatest(coalesce(p_secs, 0), 0), v_group
  from jsonb_array_elements(p_players) x join auth.users u on u.id = (x->>'uid')::uuid
  on conflict do nothing;
  if not found then return 0; end if;                                   -- this table was already counted

  if coalesce(p_secs, 0) < public.pp_num('min_game_secs') then return 0; end if;
  if (select count(distinct game_code) from public.pp_plays
       where group_key = v_group and earned and created_at >= v_today and game_code <> p_code)
     >= public.pp_num('max_group_wins_per_day') then return 0; end if;

  for w in select u.id, coalesce(u.email, '') email from jsonb_array_elements(p_players) x
           join auth.users u on u.id = (x->>'uid')::uuid
           where coalesce((x->>'won')::boolean, false) loop
    continue when public.pp_has_box(w.id);
    continue when (select count(*) from public.pp_points
                    where user_id = w.id and kind = 'win' and created_at >= v_today) >= public.pp_num('max_wins_per_day');
    insert into public.pp_points (user_id, email, kind, game, game_code, points)
    values (w.id, w.email, 'win', p_game, p_code, v_pts) on conflict do nothing;
    if found then v_n := v_n + 1; end if;
  end loop;
  if v_n > 0 then
    update public.pp_plays set earned = true where game = p_game and game_code = p_code;
  end if;
  return v_n;
end $$;

-- the claim: returns {"id": ..., "held": [...reasons]}; raises a code the server turns into words
create or replace function public.pp_redeem_box(p_user uuid, p_product text, p_phone text, p_address_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_bal integer; v_id bigint; v_email text; v_made timestamptz;
  v_held text[] := '{}';
  v_share numeric; v_games integer; v_rate numeric; v_median numeric;
begin
  perform pg_advisory_xact_lock(hashtext('pp_user:' || p_user::text));
  perform pg_advisory_xact_lock(hashtext('pp_cap'));
  if not public.pp_live() then raise exception 'test_over'; end if;
  if not exists (select 1 from public.pp_settings s, jsonb_array_elements_text(s.value) p
                 where s.key = 'reward_products' and p = p_product) then raise exception 'product_not_offered'; end if;
  if public.pp_has_box(p_user) then raise exception 'already_won'; end if;
  v_bal := public.pp_balance(p_user);
  if v_bal < public.pp_num('redeem_at') then raise exception 'not_enough_points'; end if;
  if (select count(*) from public.pp_redemptions where status <> 'cancelled') >= public.pp_num('free_box_cap') then
    raise exception 'test_full';
  end if;
  if (select count(*) from public.pp_redemptions where status <> 'cancelled' and created_at > now() - interval '7 days')
     >= public.pp_num('max_boxes_per_week') then raise exception 'week_full'; end if;
  if exists (select 1 from public.pp_redemptions where status <> 'cancelled'
             and (phone = p_phone or address_key = p_address_key)) then raise exception 'already_sent_here'; end if;

  select email, created_at into v_email, v_made from auth.users where id = p_user;
  if v_made > now() - make_interval(days => public.pp_num('new_account_days')::integer) then
    v_held := v_held || format('account made %s days ago', floor(extract(epoch from now() - v_made) / 86400));
  end if;
  select max(n)::numeric / nullif(sum(n), 0) into v_share
    from (select count(*) n from public.pp_points pt
            join public.pp_plays pl on pl.game = pt.game and pl.game_code = pt.game_code and pl.user_id = pt.user_id
           where pt.user_id = p_user and pt.kind = 'win' group by pl.group_key) g;
  if v_share >= public.pp_num('flag_group_share') then
    v_held := v_held || format('%s%% of the wins with the same group of accounts', round(v_share * 100));
  end if;
  select count(*), avg(won::int) into v_games, v_rate from public.pp_plays where user_id = p_user;
  if v_games >= public.pp_num('flag_min_games') and v_rate >= public.pp_num('flag_win_rate') then
    v_held := v_held || format('wins %s%% of %s games (honest players win about half)', round(v_rate * 100), v_games);
  end if;
  select percentile_cont(0.5) within group (order by secs) into v_median
    from public.pp_plays where user_id = p_user and won and earned;
  if v_median < public.pp_num('flag_short_secs') then
    v_held := v_held || format('winning games last %s min (median)', round(v_median / 60.0, 1));
  end if;

  insert into public.pp_redemptions (user_id, email, product, points, phone, address_key, held_reasons)
  values (p_user, coalesce(v_email, ''), p_product, v_bal, p_phone, p_address_key,
          case when cardinality(v_held) > 0 then v_held end) returning id into v_id;
  insert into public.pp_points (user_id, email, kind, redemption_id, points)
  values (p_user, coalesce(v_email, ''), 'redeem', v_id, -v_bal);
  return jsonb_build_object('id', v_id, 'held', to_jsonb(v_held));
end $$;

revoke all on table public.pp_plays from public, anon, authenticated;
revoke all on function public.pp_num(text)                                   from public, anon, authenticated;
revoke all on function public.pp_live()                                      from public, anon, authenticated;
revoke all on function public.pp_award_game(text, text, jsonb, integer)      from public, anon, authenticated;
revoke all on function public.pp_redeem_box(uuid, text, text, text)          from public, anon, authenticated;
grant execute on function public.pp_num(text)                                to service_role;
grant execute on function public.pp_live()                                   to service_role;
grant execute on function public.pp_award_game(text, text, jsonb, integer)  to service_role;
grant execute on function public.pp_redeem_box(uuid, text, text, text)      to service_role;

-- RATE LIMITER: fixed windows per key (ip:create, user:redeem, ...). rl_hit counts one request and says whether it
-- is still within p_max for this window. Old windows are swept by the server once a day.
create table if not exists public.rl_hits (
  key          text not null,
  window_start timestamptz not null,
  n            integer not null default 0,
  primary key (key, window_start)
);
alter table public.rl_hits enable row level security;
revoke all on table public.rl_hits from public, anon, authenticated;

create or replace function public.rl_hit(p_key text, p_window_secs integer, p_max integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_secs) * p_window_secs);
  v_n integer;
begin
  insert into public.rl_hits (key, window_start, n) values (p_key, v_start, 1)
  on conflict (key, window_start) do update set n = rl_hits.n + 1
  returning n into v_n;
  return v_n <= p_max;
end $$;
revoke all on function public.rl_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rl_hit(text, integer, integer) to service_role;
