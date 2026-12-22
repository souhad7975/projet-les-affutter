const loginCard = document.getElementById("login-card");
const createCard = document.getElementById("create-card");
document.getElementById("show-create").addEventListener("click", async () => {
  loginCard.hidden = true;
  createCard.hidden = false;
  await loadAvailableRegistrations();
});
document.getElementById("show-login").addEventListener("click", () => {
  createCard.hidden = true;
  loginCard.hidden = false;
});

async function loadAvailableRegistrations() {
  const select = document.getElementById("assigned-select");
  const message = document.getElementById("create-message");
  select.innerHTML = "";
  try {
    const client = await createAffutesClient();
    const { data, error } = await client.from("allowed_registrations")
      .select("username, display_name")
      .order("display_name");
    if (error) throw error;
    select.innerHTML = data.length
      ? data.map(item => `<option value="${escapeHtml(item.username)}">${escapeHtml(item.display_name)}</option>`).join("")
      : '<option value="">Aucune inscription disponible</option>';
    select.disabled = !data.length;
    document.querySelector('#create-form button[type="submit"]').disabled = !data.length;
    message.textContent = data.length ? "" : "Tous les comptes autorisés ont déjà été créés.";
  } catch (error) {
    message.textContent = error.message || "Impossible de charger les inscriptions disponibles.";
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

document.getElementById("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  const message = document.getElementById("login-message");
  const fields = new FormData(event.currentTarget);
  button.disabled = true;
  message.textContent = "";
  try {
    const client = await createAffutesClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: String(fields.get("email")).trim(),
      password: String(fields.get("password"))
    });
    if (error) throw error;
    const { data: profile, error: profileError } = await client.from("profiles")
      .select("active")
      .eq("id", data.user.id)
      .single();
    if (profileError || !profile?.active) {
      await client.auth.signOut();
      throw new Error("Compte désactivé ou profil non configuré. Contacte l'administrateur.");
    }
    location.href = "/";
  } catch (error) {
    message.textContent = error.message || "Connexion impossible.";
    button.disabled = false;
  }
});

document.getElementById("create-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  const message = document.getElementById("create-message");
  const fields = new FormData(event.currentTarget);
  const username = String(fields.get("username"));
  const selected = document.getElementById("assigned-select").selectedOptions[0];
  if (!selected || !username) {
    message.textContent = "Sélectionne une personne autorisée.";
    return;
  }
  button.disabled = true;
  message.textContent = "";
  try {
    const client = await createAffutesClient();
    const { data, error } = await client.auth.signUp({
      email: String(fields.get("email")).trim(),
      password: String(fields.get("password")),
      options: {
        data: {
          username,
          display_name: selected.textContent.trim()
        }
      }
    });
    if (error) throw error;
    if (data.session) {
      location.href = "/";
      return;
    }
    message.textContent = "Compte créé. Vérifie ton e-mail pour confirmer l'inscription avant de te connecter.";
    event.currentTarget.reset();
    await loadAvailableRegistrations();
  } catch (error) {
    message.textContent = error.message || "La création du compte a échoué.";
  } finally {
    button.disabled = false;
  }
});
