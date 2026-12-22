-- New Supabase projects can require explicit Data API grants. RLS limits these to the owner.
grant select, insert, update, delete on public.projects to authenticated;
grant select, update, delete on public.comments to authenticated;
