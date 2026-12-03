-- PLAY TO PAY: bot wins count (owner 2026-12-03: "yes let bot wins count").
-- Before: 10 points only at a Tunga table with >= 4 signed-in people. Now: one signed-in player is enough, bots fill
-- the rest. Guards that stay: game >= min_game_secs, own moves (server), 5 counted wins/day, one box per person,
-- phone and address, 3 boxes/week, 20 in all, held claims.
-- Two guards were built for groups of people and would wrongly hit a player alone with bots:
--   * "same group earns together max 3 tables/day"  -> only for tables with 2+ signed-in players
--   * claim flag "60%+ of wins with one group"       -> counts only wins at tables with 2+ signed-in players
-- Run in the Tunga Supabase SQL editor (project wbidmtgnhiinvfnrsqkk) BEFORE deploying the app change.

update public.pp_settings set value = jsonb_set(value, '{tunga}', '1') where key = 'min_real_players';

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
  if not public.pp_live() or v_min is null or v_real < greatest(v_min, 1) then return 0; end if;
  select md5(string_agg(x->>'uid', ',' order by x->>'uid')) into v_group from jsonb_array_elements(p_players) x;
  perform pg_advisory_xact_lock(hashtext('pp_group:' || v_group));

  insert into public.pp_plays (game, game_code, user_id, won, secs, group_key)
  select p_game, p_code, u.id, coalesce((x->>'won')::boolean, false), greatest(coalesce(p_secs, 0), 0), v_group
  from jsonb_array_elements(p_players) x join auth.users u on u.id = (x->>'uid')::uuid
  on conflict do nothing;
  if not found then return 0; end if;                                   -- this table was already counted

  if coalesce(p_secs, 0) < public.pp_num('min_game_secs') then return 0; end if;
  if v_real >= 2 and (select count(distinct game_code) from public.pp_plays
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

-- the claim, unchanged except the group-share flag (see top)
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
           where pt.user_id = p_user and pt.kind = 'win'
             and (select count(*) from public.pp_plays o where o.game = pl.game and o.game_code = pl.game_code) >= 2
           group by pl.group_key) g;                    -- wins alone with bots are not a "group" (0010)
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


revoke all on function public.pp_award_game(text, text, jsonb, integer) from public, anon, authenticated;
revoke all on function public.pp_redeem_box(uuid, text, text, text)     from public, anon, authenticated;
grant execute on function public.pp_award_game(text, text, jsonb, integer) to service_role;
grant execute on function public.pp_redeem_box(uuid, text, text, text)     to service_role;
