document.getElementById("admin-setup-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  const message = document.getElementById("admin-setup-message");
  const fields = new FormData(event.currentTarget);
  button.disabled = true;
  message.textContent = "Création du compte en cours…";
  try {
    const response = await fetch("/.netlify/functions/admin-bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: String(fields.get("displayName")).trim(),
        email: String(fields.get("email")).trim(),
        password: String(fields.get("password")),
        setupToken: String(fields.get("setupToken"))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "La création a échoué.");
    event.currentTarget.reset();
    message.textContent = `${result.message} Redirection vers la connexion…`;
    setTimeout(() => { location.href = "/admin-login/"; }, 1200);
  } catch (error) {
    message.textContent = error.message || "La création du compte a échoué.";
    button.disabled = false;
  }
});
