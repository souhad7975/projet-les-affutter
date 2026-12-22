function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function adminRequest(method = "GET", body) {
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  if (!session) throw new Error("Connecte-toi comme administrateur.");
  const response = await fetch("/.netlify/functions/admin-users", {
    method,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "La demande a échoué.");
  return result;
}

let client;
let users = [];
const accountsMessage = document.getElementById("accounts-message");

async function loadUsers() {
  accountsMessage.textContent = "Chargement des comptes…";
  const result = await adminRequest();
  users = result.users;
  renderUsers();
  accountsMessage.textContent = `${users.filter(user => user.role !== "admin").length} compte(s) utilisateur(s).`;
}

function renderUsers() {
  const list = users.filter(user => user.role !== "admin");
  document.getElementById("accounts").innerHTML = list.length ? list.map(user => `
    <article class="panel account-entry">
      <div>
        <b>${escapeHtml(user.display_name)}</b> (@${escapeHtml(user.username)})<br>
        <span class="history-meta">${escapeHtml(user.email || "")} · ${escapeHtml(user.team)} · ${user.active ? "Actif" : "Désactivé"}</span>
      </div>
      <div class="account-actions">
        <button data-action="edit" data-id="${escapeHtml(user.id)}">Modifier</button>
        <button data-action="toggle" data-id="${escapeHtml(user.id)}">${user.active ? "Désactiver" : "Activer"}</button>
        <button class="danger" data-action="delete" data-id="${escapeHtml(user.id)}">Supprimer</button>
      </div>
    </article>`).join("") : '<div class="panel">Aucun compte utilisateur.</div>';
}

async function initializeAdminUsers() {
  try {
    client = await createAffutesClient();
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    if (!session) {
      location.replace("/admin-login/");
      return;
    }
    const { data: profile, error: profileError } = await client.from("profiles")
      .select("role, active")
      .eq("id", session.user.id)
      .single();
    if (profileError || profile?.role !== "admin" || !profile.active) {
      document.getElementById("access-message").textContent = "Cette page est réservée à l'administrateur.";
      return;
    }
    document.getElementById("admin-content").hidden = false;
    await loadUsers();
  } catch (error) {
    document.getElementById("access-message").textContent = error.message || "Impossible de charger la gestion des comptes.";
  }
}

document.getElementById("create-user").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  const fields = new FormData(event.currentTarget);
  button.disabled = true;
  accountsMessage.textContent = "Création du compte…";
  try {
    await adminRequest("POST", {
      displayName: String(fields.get("displayName")).trim(),
      username: String(fields.get("username")).trim().toLowerCase(),
      email: String(fields.get("email")).trim(),
      team: String(fields.get("team")),
      password: String(fields.get("password"))
    });
    event.currentTarget.reset();
    await loadUsers();
  } catch (error) {
    accountsMessage.textContent = error.message || "La création du compte a échoué.";
  } finally {
    button.disabled = false;
  }
});

document.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const user = users.find(item => item.id === button.dataset.id);
  if (!user) return;
  button.disabled = true;
  try {
    if (button.dataset.action === "toggle") {
      await adminRequest("PATCH", { id: user.id, active: !user.active });
    } else if (button.dataset.action === "delete") {
      if (!confirm(`Supprimer définitivement le compte de ${user.display_name} ?`)) return;
      await adminRequest("DELETE", { id: user.id });
    } else if (button.dataset.action === "edit") {
      const displayName = prompt("Nom affiché", user.display_name);
      if (displayName === null) return;
      const team = prompt("Équipe", user.team);
      if (team === null) return;
      const password = prompt("Nouveau mot de passe (12 caractères minimum), ou laisse vide pour ne pas le changer.");
      if (password === null) return;
      await adminRequest("PATCH", { id: user.id, displayName: displayName.trim(), team: team.trim(), password });
    }
    await loadUsers();
  } catch (error) {
    accountsMessage.textContent = error.message || "La modification du compte a échoué.";
  } finally {
    button.disabled = false;
  }
});

initializeAdminUsers();
