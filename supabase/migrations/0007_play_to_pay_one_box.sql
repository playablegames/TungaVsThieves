-- (2026-11-29, owner) PLAY TO PAY: ONE FREE BOX PER PERSON for the test.
-- An account with a box (requested or dispatched, not cancelled) stops earning and can't redeem again.
-- Also pp_status: one call for the home line (points, open request, already won, test over).
-- Run once in the Supabase SQL Editor of the Tunga project (wbidmtgnhiinvfnrsqkk), after 0006.

create or replace function public.pp_has_box(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pp_redemptions where user_id = p_user and status <> 'cancelled')
$$;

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
  from auth.users u where u.id = any (p_winners) and not public.pp_has_box(u.id)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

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
  if public.pp_has_box(p_user) then raise exception 'already_won'; end if;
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

-- everything the home line needs, in one call
create or replace function public.pp_status(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'points', public.pp_balance(p_user),
    'goal',   (select value::text::integer from public.pp_settings where key = 'redeem_at'),
    'won',    public.pp_has_box(p_user),
    'ended',  (select count(*) from public.pp_redemptions where status <> 'cancelled')
              >= (select value::text::integer from public.pp_settings where key = 'free_box_cap'))
$$;

-- the offer line for signed-out phones: is the test still open?
create or replace function public.pp_open() returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.pp_redemptions where status <> 'cancelled')
         < (select value::text::integer from public.pp_settings where key = 'free_box_cap')
$$;

revoke all on function public.pp_has_box(uuid) from public, anon, authenticated;
revoke all on function public.pp_status(uuid)  from public, anon, authenticated;
revoke all on function public.pp_open()        from public, anon, authenticated;
revoke all on function public.pp_award(text, text, integer, uuid[]) from public, anon, authenticated;
revoke all on function public.pp_redeem(uuid, text)                 from public, anon, authenticated;
grant execute on function public.pp_has_box(uuid) to service_role;
grant execute on function public.pp_status(uuid)  to service_role;
grant execute on function public.pp_open()        to service_role;
grant execute on function public.pp_award(text, text, integer, uuid[]) to service_role;
grant execute on function public.pp_redeem(uuid, text)                 to service_role;
