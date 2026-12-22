document.getElementById("admin-login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  const message = document.getElementById("admin-login-message");
  button.disabled = true;
  message.textContent = "";
  try {
    const client = await createAffutesClient();
    const fields = new FormData(event.currentTarget);
    const { data, error } = await client.auth.signInWithPassword({
      email: String(fields.get("email")).trim(),
      password: String(fields.get("password"))
    });
    if (error) throw error;
    const { data: profile, error: profileError } = await client.from("profiles")
      .select("role, active")
      .eq("id", data.user.id)
      .single();
    if (profileError || profile?.role !== "admin" || !profile.active) {
      await client.auth.signOut();
      throw new Error("Ce compte n'a pas les droits administrateur.");
    }
    location.href = "/";
  } catch (error) {
    message.textContent = error.message || "Connexion impossible.";
    button.disabled = false;
  }
});
