// Only public client settings. The mobile app can pair with the same viewer after installation.
export function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Response.json({ viewer: 1, cloud: url && key ? { url, key } : null });
}
