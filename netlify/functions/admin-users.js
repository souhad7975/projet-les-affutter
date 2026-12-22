import { createClient } from "@supabase/supabase-js";

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export default async request => {
  if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method)) {
    return json({ error: "Méthode non autorisée." }, 405);
  }
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ error: "La configuration serveur de Supabase est incomplète." }, 503);
  }
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Connexion administrateur requise." }, 401);

  const publicClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await publicClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Session invalide ou expirée." }, 401);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role, active")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) return json({ error: "Impossible de vérifier les droits administrateur." }, 500);
  if (profile?.role !== "admin" || !profile.active) return json({ error: "Accès réservé à l'administrateur." }, 403);

  if (request.method === "GET") {
    const { data: profiles, error } = await admin.from("profiles")
      .select("id, username, display_name, team, role, active, created_at")
      .order("created_at", { ascending: true });
    if (error) return json({ error: "Impossible de charger les comptes." }, 500);
    const { data: authUsers, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (usersError) return json({ error: "Impossible de charger les adresses e-mail des comptes." }, 500);
    const emailById = new Map(authUsers.users.map(user => [user.id, user.email]));
    return json({ users: profiles.map(profile => ({ ...profile, email: emailById.get(profile.id) || "" })) });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Requête JSON invalide." }, 400);
  }

  if (request.method === "POST") {
    const { email, password, username, displayName, team } = input;
    if (![email, password, username, displayName, team].every(v => typeof v === "string" && v.trim())) {
      return json({ error: "Tous les champs sont obligatoires." }, 400);
    }
    if (password.length < 12 || password.length > 128) return json({ error: "Mot de passe : 12 à 128 caractères." }, 400);
    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();
    const { data: registration, error: registrationLookupError } = await admin
      .from("allowed_registrations")
      .select("username, display_name, team, email, claimed_at")
      .eq("username", normalizedUsername)
      .maybeSingle();
    if (registrationLookupError) return json({ error: "Impossible de vérifier le nom d'utilisateur." }, 500);
    if (registration?.claimed_at) return json({ error: "Ce nom d'utilisateur a déjà été utilisé." }, 409);
    const priorRegistration = registration || null;
    const registrationWrite = registration
      ? await admin.from("allowed_registrations")
        .update({ email: normalizedEmail, display_name: displayName.trim(), team })
        .eq("username", normalizedUsername)
        .is("claimed_at", null)
        .select("username")
        .maybeSingle()
      : await admin.from("allowed_registrations").insert({
        username: normalizedUsername,
        display_name: displayName.trim(),
        team,
        email: normalizedEmail
      }).select("username").maybeSingle();
    if (registrationWrite.error) return json({ error: "Ce nom d'utilisateur est déjà réservé ou invalide." }, 409);
    if (!registrationWrite.data) return json({ error: "Ce nom d'utilisateur vient d'être utilisé." }, 409);
    const restoreRegistration = async () => {
      if (priorRegistration) {
        await admin.from("allowed_registrations").update({
          email: priorRegistration.email,
          display_name: priorRegistration.display_name,
          team: priorRegistration.team
        }).eq("username", normalizedUsername).is("claimed_at", null);
      } else {
        await admin.from("allowed_registrations").delete().eq("username", normalizedUsername);
      }
    };
    const { data, error } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { username: normalizedUsername, display_name: displayName.trim(), team },
      app_metadata: { role: "user" }
    });
    if (error) {
      await restoreRegistration();
      return json({ error: "Impossible de créer le compte. Vérifie l'adresse e-mail et le nom d'utilisateur." }, 400);
    }
    const { error: profileError } = await admin.from("profiles").upsert({
      id: data.user.id,
      username: username.trim().toLowerCase(),
      display_name: displayName.trim(),
      team,
      role: "user",
      active: true
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      await restoreRegistration();
      return json({ error: "Le profil du compte n'a pas pu être enregistré." }, 500);
    }
    return json({ message: "Compte créé." }, 201);
  }

  const { id } = input;
  if (typeof id !== "string" || id === authData.user.id) {
    return json({ error: "Compte invalide ou opération interdite sur ton propre compte admin." }, 400);
  }
  const { data: target, error: targetError } = await admin.from("profiles")
    .select("id, role")
    .eq("id", id)
    .maybeSingle();
  if (targetError) return json({ error: "Impossible de charger le compte." }, 500);
  if (!target || target.role === "admin") return json({ error: "Ce compte ne peut pas être modifié ici." }, 403);

  if (request.method === "DELETE") {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return json({ error: "La suppression du compte a échoué." }, 500);
    return json({ message: "Compte supprimé." });
  }

  const updates = {};
  if (typeof input.active === "boolean") {
    updates.ban_duration = input.active ? "none" : "876000h";
  }
  const metadata = {};
  if (typeof input.displayName === "string" && input.displayName.trim()) metadata.display_name = input.displayName.trim();
  if (typeof input.team === "string" && input.team.trim()) metadata.team = input.team.trim();
  if (typeof input.password === "string" && input.password) {
    if (input.password.length < 12 || input.password.length > 128) return json({ error: "Mot de passe : 12 à 128 caractères." }, 400);
    updates.password = input.password;
  }
  if (Object.keys(metadata).length) updates.user_metadata = metadata;
  if (!Object.keys(updates).length) return json({ error: "Aucune modification valide." }, 400);
  const { error: updateError } = await admin.auth.admin.updateUserById(id, updates);
  if (updateError) return json({ error: "La modification du compte a échoué." }, 400);

  const profileUpdates = {};
  if (metadata.display_name) profileUpdates.display_name = metadata.display_name;
  if (metadata.team) profileUpdates.team = metadata.team;
  if (typeof input.active === "boolean") profileUpdates.active = input.active;
  if (Object.keys(profileUpdates).length) {
    const { error } = await admin.from("profiles").update(profileUpdates).eq("id", id);
    if (error) return json({ error: "Compte modifié mais le profil n'a pas été synchronisé." }, 500);
  }
  return json({ message: "Compte modifié." });
};
