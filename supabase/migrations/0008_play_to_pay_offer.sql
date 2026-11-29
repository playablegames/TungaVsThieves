-- (2026-11-29, owner) PLAY TO PAY: the thank-you offer + a 3-month test window.
-- After "Bale is yours", ONE offer: + Tunga, same parcel, cash on delivery. Each winner's answer is recorded once.
-- ends_at: earning and redeeming stop at this time (set on launch day = launch + 3 months; null = not launched / open).
-- Run once in the Supabase SQL Editor of the Tunga project (wbidmtgnhiinvfnrsqkk), after 0007.

alter table public.pp_redemptions
  add column if not exists offer_choice text check (offer_choice in ('tunga', 'none', 'timeout')),
  add column if not exists offer_at timestamptz;

insert into public.pp_settings (key, value) values
  ('ends_at', 'null'),
  ('gift', '{"product_id": 1661, "name": "Bale"}'),
  ('offer', '{"product_id": 3783, "name": "Tunga vs Thieves", "price": 499}')
on conflict (key) do nothing;

create or replace function public.pp_live() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select now() < (value #>> '{}')::timestamptz from public.pp_settings
                   where key = 'ends_at' and jsonb_typeof(value) = 'string'), true)
$$;

-- earning stops when the test ends
create or replace function public.pp_award(p_game text, p_code text, p_real integer, p_winners uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_min integer := (select (value ->> p_game)::integer from public.pp_settings where key = 'min_real_players');
  v_pts integer := (select value::text::integer from public.pp_settings where key = 'points_per_win');
  v_n integer;
begin
  if not public.pp_live() then return 0; end if;
  if v_min is null or p_real < v_min or coalesce(array_length(p_winners, 1), 0) = 0 then return 0; end if;
  insert into public.pp_points (user_id, email, kind, game, game_code, points)
  select u.id, coalesce(u.email, ''), 'win', p_game, p_code, v_pts
  from auth.users u where u.id = any (p_winners) and not public.pp_has_box(u.id)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- redeeming also stops when the test ends
create or replace function public.pp_redeem(p_user uuid, p_product text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_bal integer; v_id bigint; v_email text;
  v_at  integer := (select value::text::integer from public.pp_settings where key = 'redeem_at');
  v_cap integer := (select value::text::integer from public.pp_settings where key = 'free_box_cap');
begin
  perform pg_advisory_xact_lock(hashtext('pp_user:' || p_user::text));
  perform pg_advisory_xact_lock(hashtext('pp_cap'));
  if not public.pp_live() then raise exception 'test_over'; end if;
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

-- the test is open: before the end date and boxes left
create or replace function public.pp_open() returns boolean
language sql stable security definer set search_path = public as $$
  select public.pp_live() and
    (select count(*) from public.pp_redemptions where status <> 'cancelled')
    < (select value::text::integer from public.pp_settings where key = 'free_box_cap')
$$;

create or replace function public.pp_status(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'points', public.pp_balance(p_user),
    'goal',   (select value::text::integer from public.pp_settings where key = 'redeem_at'),
    'won',    public.pp_has_box(p_user),
    'ended',  not public.pp_open(),
    -- a box claimed but the offer not answered yet: the sheet reopens on the offer
    'pending', (select jsonb_build_object('id', id, 'order', woo_order_id) from public.pp_redemptions
                where user_id = p_user and status <> 'cancelled' and woo_order_id is not null and offer_choice is null
                order by id desc limit 1),
    'offer',  (select value from public.pp_settings where key = 'offer'))
$$;

-- record the answer once (tunga / none / timeout); returns false if already answered
create or replace function public.pp_offer_answer(p_id bigint, p_user uuid, p_choice text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  update public.pp_redemptions set offer_choice = p_choice, offer_at = now(), updated_at = now()
  where id = p_id and (p_user is null or user_id = p_user) and offer_choice is null;
  get diagnostics v_n = row_count;
  return v_n = 1;
end $$;

revoke all on function public.pp_live()                             from public, anon, authenticated;
revoke all on function public.pp_redeem(uuid, text)                 from public, anon, authenticated;
revoke all on function public.pp_award(text, text, integer, uuid[]) from public, anon, authenticated;
revoke all on function public.pp_open()                             from public, anon, authenticated;
revoke all on function public.pp_status(uuid)                       from public, anon, authenticated;
revoke all on function public.pp_offer_answer(bigint, uuid, text)   from public, anon, authenticated;
grant execute on function public.pp_live()                             to service_role;
grant execute on function public.pp_redeem(uuid, text)                 to service_role;
grant execute on function public.pp_award(text, text, integer, uuid[]) to service_role;
grant execute on function public.pp_open()                             to service_role;
grant execute on function public.pp_status(uuid)                       to service_role;
grant execute on function public.pp_offer_answer(bigint, uuid, text)   to service_role;
