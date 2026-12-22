-- Run on an isolated test database after the migrations, with at least one test user.
begin;
do $$
declare
  owner_id uuid := (select id from auth.users limit 1);
  pid uuid;
  old_token text;
  fresh_token text;
begin
  if owner_id is null then raise exception 'A test user is required'; end if;
  insert into public.projects(owner,name,data) values(owner_id,'Revocation test','{}')
    returning id,share_token into pid,old_token;
  perform public.add_shared_comment(old_token,'Test','Before','{}',null);
  if (select count(*) from public.list_shared_comments(old_token)) <> 1 then
    raise exception 'Missing comment';
  end if;
  update public.projects set share_enabled=false where id=pid;
  update public.projects set share_enabled=true where id=pid returning share_token into fresh_token;
  if old_token = fresh_token or exists(select from public.get_shared_project(old_token))
    or exists(select from public.list_shared_comments(old_token)) then
    raise exception 'Old token still active';
  end if;
  if not exists(select from public.get_shared_project(fresh_token)) then
    raise exception 'Replacement link failed';
  end if;
end;
$$;
rollback;
