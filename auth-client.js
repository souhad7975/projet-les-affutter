async function createAffutesClient() {
  if (!window.supabase?.createClient) {
    throw new Error("Le module Supabase n'a pas pu être chargé. Vérifie ta connexion internet.");
  }
  const response = await fetch("/.netlify/functions/public-config", { cache: "no-store" });
  const config = await response.json();
  if (!response.ok) throw new Error(config.error || "Supabase n'est pas configuré.");
  return window.supabase.createClient(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
}

window.createAffutesClient = createAffutesClient;
