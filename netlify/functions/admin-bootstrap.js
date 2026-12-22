import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function tokenMatches(candidate, expected) {
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async request => {
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_BOOTSTRAP_TOKEN } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !ADMIN_BOOTSTRAP_TOKEN) {
    return json({ error: "La configuration serveur de Supabase est incomplète." }, 503);
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Requête JSON invalide." }, 400);
  }

  const { email, password, displayName, setupToken } = input;
  if (![email, password, displayName, setupToken].every(value => typeof value === "string" && value.trim())) {
    return json({ error: "Tous les champs sont obligatoires." }, 400);
  }
  if (password.length < 12 || password.length > 128) {
    return json({ error: "Le mot de passe doit contenir entre 12 et 128 caractères." }, 400);
  }
  if (!tokenMatches(setupToken, ADMIN_BOOTSTRAP_TOKEN)) {
    return json({ error: "Code de première configuration incorrect." }, 403);
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { count, error: existingAdminError } = await admin.from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if (existingAdminError) return json({ error: "Impossible de vérifier les comptes administrateur." }, 500);
  if (count > 0) {
    await admin.from("system_state").update({ admin_setup_complete: true }).eq("id", 1);
    return json({ error: "Un compte administrateur existe déjà." }, 409);
  }

  const { data: claim, error: claimError } = await admin
    .from("system_state")
    .update({ admin_setup_complete: true })
    .eq("id", 1)
    .eq("admin_setup_complete", false)
    .select("id")
    .maybeSingle();

  if (claimError) return json({ error: "Impossible de vérifier l'état de première configuration." }, 500);
  if (!claim) return json({ error: "Le compte administrateur initial a déjà été créé." }, 409);

  let createdUserId;
  try {
    const { data, error } = await admin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName.trim() },
      app_metadata: { role: "admin" }
    });
    if (error) throw error;
    createdUserId = data.user.id;

    const { error: profileError } = await admin.from("profiles").upsert({
      id: createdUserId,
      username: `admin-${createdUserId.slice(0, 8)}`,
      display_name: displayName.trim(),
      team: "Administration",
      role: "admin",
      active: true
    });
    if (profileError) throw profileError;

    return json({ message: "Compte administrateur créé. Tu peux maintenant te connecter." }, 201);
  } catch (error) {
    if (createdUserId) await admin.auth.admin.deleteUser(createdUserId);
    await admin.from("system_state").update({ admin_setup_complete: false }).eq("id", 1);
    console.error("Admin bootstrap failed:", error.message);
    return json({ error: "La création du compte administrateur a échoué." }, 400);
  }
};
