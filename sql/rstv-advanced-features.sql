-- RSTV 2.0 — ADVANCED FEATURES
-- Run once in Supabase SQL Editor after the data-management extension.
-- Safe to run again: existing RCP results are tracked by rcp_processed.

begin;

-- Unlimited team tags.
alter table public.teams
    alter column tag type text using tag::text;

-- Public season setting, editable only by RSTV admins.
create table if not exists public.rstv_settings (
    key text primary key,
    value text not null,
    updated_at timestamptz not null default now(),
    updated_by uuid references auth.users(id) on delete set null
);

alter table public.rstv_settings enable row level security;

drop policy if exists "RSTV public read settings" on public.rstv_settings;
drop policy if exists "RSTV admins manage settings" on public.rstv_settings;

create policy "RSTV public read settings"
on public.rstv_settings for select to anon, authenticated
using (true);

create policy "RSTV admins manage settings"
on public.rstv_settings for all to authenticated
using (public.is_rstv_admin())
with check (public.is_rstv_admin());

grant select on public.rstv_settings to anon, authenticated;
grant insert, update, delete on public.rstv_settings to authenticated;

insert into public.rstv_settings (key, value)
values ('season_name', 'SEASON 01')
on conflict (key) do nothing;

-- Role is already present in the original setup, but this keeps older databases compatible.
alter table public.rstv_admins
    add column if not exists role text not null default 'admin';

create unique index if not exists rstv_admins_user_id_uidx
    on public.rstv_admins(user_id);

-- Owner-only RPC: list existing administrators with their Auth email.
create or replace function public.rstv_list_admins()
returns table (
    user_id uuid,
    email text,
    role text,
    is_active boolean
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
    if not public.is_rstv_owner() then
        raise exception 'Недостаточно прав. Управлять администраторами может только владелец RSTV.';
    end if;

    return query
    select a.user_id, u.email::text, a.role::text, a.is_active
    from public.rstv_admins a
    left join auth.users u on u.id = a.user_id
    order by case when a.role = 'owner' then 0 else 1 end, u.email;
end;
$$;

-- Adds an already-created Supabase Auth account by email.
-- Auth users must first be created in Supabase Dashboard → Authentication → Users.
create or replace function public.rstv_add_admin_by_email(
    p_email text,
    p_role text default 'admin'
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
    target_user_id uuid;
begin
    if not public.is_rstv_owner() then
        raise exception 'Недостаточно прав. Добавлять администраторов может только владелец RSTV.';
    end if;

    if p_role is null or p_role not in ('admin', 'moderator') then
        raise exception 'Можно назначить только роль admin или moderator.';
    end if;

    select id into target_user_id
    from auth.users
    where lower(email) = lower(trim(p_email))
    limit 1;

    if target_user_id is null then
        raise exception 'Аккаунт с таким email не найден. Сначала создай пользователя в Supabase → Authentication → Users.';
    end if;

    insert into public.rstv_admins (user_id, role, is_active)
    values (target_user_id, p_role, true)
    on conflict (user_id) do update
        set role = excluded.role,
            is_active = true;

    return target_user_id;
end;
$$;

create or replace function public.rstv_remove_admin(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    if not public.is_rstv_owner() then
        raise exception 'Недостаточно прав. Отключать администраторов может только владелец RSTV.';
    end if;

    if exists (
        select 1 from public.rstv_admins
        where user_id = p_user_id and role = 'owner'
    ) then
        raise exception 'Нельзя отключить владельца RSTV.';
    end if;

    update public.rstv_admins
    set is_active = false
    where user_id = p_user_id;
end;
$$;

revoke all on function public.rstv_list_admins() from public, anon;
revoke all on function public.rstv_add_admin_by_email(text, text) from public, anon;
revoke all on function public.rstv_remove_admin(uuid) from public, anon;
grant execute on function public.rstv_list_admins() to authenticated;
grant execute on function public.rstv_add_admin_by_email(text, text) to authenticated;
grant execute on function public.rstv_remove_admin(uuid) to authenticated;

-- Prevent duplicate RCP awards and allow safe reversal when a result is edited/deleted.
alter table public.rstv_matches
    add column if not exists rcp_processed boolean not null default false;

create or replace function public.rstv_apply_match_rcp(
    p_team_one_id uuid,
    p_team_two_id uuid,
    p_score_one integer,
    p_score_two integer,
    p_reverse boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    points_for_winner integer;
    points_for_loser integer;
    team_one_delta integer;
    team_two_delta integer;
    team_one_wins integer := 0;
    team_one_losses integer := 0;
    team_two_wins integer := 0;
    team_two_losses integer := 0;
begin
    if p_team_one_id is null or p_team_two_id is null
       or p_team_one_id = p_team_two_id
       or p_score_one is null or p_score_two is null
       or p_score_one = p_score_two then
        return;
    end if;

    if abs(p_score_one - p_score_two) <= 2 then
        points_for_winner := 45;
        points_for_loser := 30;
    elsif abs(p_score_one - p_score_two) <= 5 then
        points_for_winner := 48;
        points_for_loser := 33;
    else
        points_for_winner := 50;
        points_for_loser := 35;
    end if;

    if p_score_one > p_score_two then
        team_one_delta := points_for_winner;
        team_two_delta := -points_for_loser;
        team_one_wins := 1;
        team_two_losses := 1;
    else
        team_one_delta := -points_for_loser;
        team_two_delta := points_for_winner;
        team_one_losses := 1;
        team_two_wins := 1;
    end if;

    if p_reverse then
        team_one_delta := -team_one_delta;
        team_two_delta := -team_two_delta;
        team_one_wins := -team_one_wins;
        team_one_losses := -team_one_losses;
        team_two_wins := -team_two_wins;
        team_two_losses := -team_two_losses;
    end if;

    update public.teams
    set pts = coalesce(pts, 1000) + team_one_delta,
        wins = greatest(0, coalesce(wins, 0) + team_one_wins),
        losses = greatest(0, coalesce(losses, 0) + team_one_losses)
    where id = p_team_one_id;

    update public.teams
    set pts = coalesce(pts, 1000) + team_two_delta,
        wins = greatest(0, coalesce(wins, 0) + team_two_wins),
        losses = greatest(0, coalesce(losses, 0) + team_two_losses)
    where id = p_team_two_id;
end;
$$;

create or replace function public.rstv_match_rcp_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if tg_op = 'DELETE' then
        if old.rcp_processed then
            perform public.rstv_apply_match_rcp(
                old.team_one_id, old.team_two_id,
                old.score_one, old.score_two, true
            );
        end if;
        return old;
    end if;

    if tg_op = 'UPDATE' and old.rcp_processed then
        perform public.rstv_apply_match_rcp(
            old.team_one_id, old.team_two_id,
            old.score_one, old.score_two, true
        );
    end if;

    new.rcp_processed := false;

    if lower(coalesce(new.status, '')) in ('completed', 'finished')
       and new.score_one is not null
       and new.score_two is not null
       and new.score_one <> new.score_two
       and new.team_one_id is not null
       and new.team_two_id is not null
       and new.team_one_id <> new.team_two_id then

        perform public.rstv_apply_match_rcp(
            new.team_one_id, new.team_two_id,
            new.score_one, new.score_two, false
        );
        new.rcp_processed := true;
    end if;

    return new;
end;
$$;

-- Existing completed matches are not retroactively scored.
-- New completions are processed, and processed results are safely reversed on edits/deletes.

revoke all on function public.rstv_apply_match_rcp(uuid, uuid, integer, integer, boolean) from public, anon, authenticated;
revoke all on function public.rstv_match_rcp_trigger() from public, anon, authenticated;

drop trigger if exists rstv_match_rcp_update on public.rstv_matches;
create trigger rstv_match_rcp_update
before insert or update or delete on public.rstv_matches
for each row execute function public.rstv_match_rcp_trigger();

notify pgrst, 'reload schema';

commit;
