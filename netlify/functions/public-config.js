export default async () => {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return Response.json({ error: "Supabase n'est pas encore configuré sur Netlify." }, { status: 503 });
  }

  return Response.json(
    { url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY },
    { headers: { "Cache-Control": "no-store" } }
  );
};
