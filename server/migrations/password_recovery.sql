-- Apply once as the database owner in Supabase. No raw OTPs or new user columns.
begin;
create schema if not exists devsearch_private;
revoke all on schema devsearch_private from public, anon, authenticated;
create table if not exists devsearch_private.recovery (
    email text primary key,
    proof text,
    issued_at timestamptz not null,
    attempts integer not null default 0,
    window_start timestamptz not null,
    sends integer not null default 1
);
revoke all on devsearch_private.recovery from public, anon, authenticated;

-- Serialize all operations on an account, including concurrent serverless requests.
create or replace function public.devsearch_password(
    action_name text, account_email text, proof_value text, replacement text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
    entry devsearch_private.recovery%rowtype;
    account public.users%rowtype;
    stamp timestamptz;
begin
    if account_email is null or proof_value is null then return false; end if;
    begin
        select * into strict account from public.users where lower(email) = account_email for update;
    exception when no_data_found or too_many_rows then return false;
    end;
    stamp := clock_timestamp();
    select * into entry from devsearch_private.recovery where email = account_email;
    if action_name = 'issue' then
        if account.email_verified is not true or entry.issued_at > stamp - interval '60 seconds' then return false; end if;
        if entry.window_start is null or entry.window_start <= stamp - interval '15 minutes' then
            entry.window_start := stamp;
            entry.sends := 0;
        end if;
        if entry.sends >= 5 then return false; end if;
        insert into devsearch_private.recovery(email,proof,issued_at,attempts,window_start,sends)
        values(account_email,proof_value,stamp,0,entry.window_start,entry.sends + 1)
        on conflict (email) do update set proof = excluded.proof, issued_at = stamp,
            attempts = 0, window_start = excluded.window_start, sends = excluded.sends;
        return true;
    end if;
    if replacement is null or replacement not like 'scrypt:%' then return false; end if;
    if action_name = 'reset' then
        if account.email_verified is not true or entry.proof is null or entry.attempts >= 5
           or entry.issued_at <= stamp - interval '10 minutes' then return false; end if;
        if entry.proof <> proof_value then
            update devsearch_private.recovery set attempts = attempts + 1,
                proof = case when attempts >= 4 then null else proof end where email = account_email;
            return false;
        end if;
    elsif action_name = 'change' then
        if account.password_hash is distinct from proof_value then return false; end if;
    else return false;
    end if;
    update public.users set password_hash = replacement where email = account.email;
    if not found then return false; end if;
    update devsearch_private.recovery set proof = null where email = account_email;
    return true;
end;
$$;
revoke all on function public.devsearch_password(text,text,text,text) from public, anon, authenticated;
grant execute on function public.devsearch_password(text,text,text,text) to service_role;
commit;
