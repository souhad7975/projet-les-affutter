# Projet Les affûtés

Programme de travail statique compatible GitHub et Netlify.

## Lancer en local

```bash
python -m http.server 4173
```

Ouvrir http://localhost:4173.

## Déployer sur Netlify

1. Pousser ce dossier sur GitHub.
2. Dans Netlify : **Add new site** → **Import an existing project**.
3. Choisir le dépôt GitHub.
4. Build command : laisser vide.
5. Publish directory : `.`.

## Limite actuelle

Cette version utilise `localStorage` : comptes, preuves et validations sont conservés seulement dans le navigateur de l'appareil. Pour un partage entre plusieurs utilisateurs, il faut ajouter Netlify Identity/Blobs ou une base de données.
