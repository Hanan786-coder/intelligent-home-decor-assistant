-- The old URL must never come back to life when sharing resumes.
create or replace function public.rotate_revoked_link() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.share_enabled and not new.share_enabled then
    new.share_token := replace(gen_random_uuid()::text, '-', '');
  end if;
  return new;
end;
$$;
create trigger rotate_revoked_link before update of share_enabled on public.projects
for each row execute function public.rotate_revoked_link();

-- Invalidate previously disabled links too.
update public.projects set share_token = replace(gen_random_uuid()::text, '-', '')
where not share_enabled;
grant select, insert, update, delete on public.projects to authenticated;
grant select, update, delete on public.comments to authenticated;
