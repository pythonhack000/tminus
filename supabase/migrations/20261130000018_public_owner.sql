-- Who the public record belongs to: profile.links.public = {"name": "...", "links": [{"label": "GitHub", "url": "https://..."}]}.
-- Empty until the owner sets it, so nothing personal is public by default.
create function public_owner()
returns jsonb
language sql stable security definer set search_path = public as $$
  select links -> 'public' from profile where links ? 'public' limit 1;
$$;
revoke execute on function public_owner() from public;
grant execute on function public_owner() to anon, authenticated, service_role;
