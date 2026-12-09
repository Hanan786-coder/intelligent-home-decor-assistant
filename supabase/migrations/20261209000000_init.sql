-- Home Décor Assistant: projects shared by link, and clients' pinned comments.
--
-- Designers sign in (anonymously for the MVP) and own their projects.
-- Clients never touch the tables: they only call the three functions at the
-- bottom, which need the project's share token and respect the on/off switch.

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) <= 200),
  -- The design: room outline, openings and furniture. Room geometry only; never camera images.
  data jsonb not null,
  -- 32 hex characters (122 random bits): hard to guess.
  share_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  share_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author text not null check (char_length(author) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  point jsonb not null,
  item_id text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index comments_project_id_idx on public.comments (project_id);
create index projects_owner_idx on public.projects (owner);

alter table public.projects enable row level security;
alter table public.comments enable row level security;

create policy "owners manage their projects" on public.projects
  for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));

create policy "owners read comments on their projects" on public.comments
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner = (select auth.uid())));

create policy "owners resolve comments on their projects" on public.comments
  for update to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner = (select auth.uid())));

create policy "owners delete comments on their projects" on public.comments
  for delete to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner = (select auth.uid())));

revoke all on public.projects from anon;
revoke all on public.comments from anon;

-- ---------- Share-link access (clients, no account) ----------

create function public.get_shared_project(p_token text)
returns table (name text, data jsonb)
language sql stable security definer set search_path = ''
as $$
  select p.name, p.data from public.projects p
  where p.share_token = p_token and p.share_enabled;
$$;

create function public.list_shared_comments(p_token text)
returns table (id uuid, author text, body text, point jsonb, item_id text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.author, c.body, c.point, c.item_id, c.created_at
  from public.comments c join public.projects p on p.id = c.project_id
  where p.share_token = p_token and p.share_enabled
  order by c.created_at;
$$;

create function public.add_shared_comment(p_token text, p_author text, p_body text, p_point jsonb, p_item_id text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  pid uuid;
  cid uuid;
begin
  select p.id into pid from public.projects p where p.share_token = p_token and p.share_enabled;
  if pid is null then
    raise exception 'Design not found or sharing is off';
  end if;
  if (select count(*) from public.comments c where c.project_id = pid) >= 500 then
    raise exception 'Too many comments on this design';
  end if;
  insert into public.comments (project_id, author, body, point, item_id)
  values (pid, left(coalesce(nullif(trim(p_author), ''), 'Client'), 80), left(trim(p_body), 2000), p_point, left(p_item_id, 64))
  returning id into cid;
  return cid;
end;
$$;

revoke execute on function public.get_shared_project(text) from public;
revoke execute on function public.list_shared_comments(text) from public;
revoke execute on function public.add_shared_comment(text, text, text, jsonb, text) from public;
grant execute on function public.get_shared_project(text) to anon, authenticated;
grant execute on function public.list_shared_comments(text) to anon, authenticated;
grant execute on function public.add_shared_comment(text, text, text, jsonb, text) to anon, authenticated;
