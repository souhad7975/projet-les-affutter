# Projet Les affûtés

Site statique Netlify avec authentification Supabase et fonctions sécurisées pour la configuration initiale de l'administrateur et la gestion des comptes.

## Préparation de Supabase

1. Crée un projet Supabase.
2. Dans **SQL Editor**, exécute le fichier `supabase/schema.sql`.
3. Pour l'auto-inscription, associe à chaque personne autorisée son adresse e-mail réelle dans `public.allowed_registrations` (une seule personne peut réserver ce nom). Exemple à exécuter dans le SQL Editor, en remplaçant l'adresse :
   ```sql
   update public.allowed_registrations
   set email = 'adresse-reelle@example.com'
   where username = 'cocou';
   ```
   Sans adresse enregistrée, le nom n'apparaît pas dans l'inscription; l'administrateur peut toujours créer le compte.
4. Dans Supabase Auth, active la confirmation d'adresse e-mail, règle la longueur minimale des mots de passe à 12 caractères et configure l'URL du site et de redirection vers `https://<ton-site-netlify>.netlify.app/**`.
5. Dans Netlify, ajoute les variables d'environnement :
   - `SUPABASE_URL` : URL du projet Supabase.
   - `SUPABASE_ANON_KEY` : clé publique (publishable/anon) du projet.
   - `SUPABASE_SERVICE_ROLE_KEY` : clé secrète service-role du projet. Ne la publie jamais et ne la mets jamais dans le navigateur.
   - `ADMIN_BOOTSTRAP_TOKEN` : secret aléatoire long à usage unique pour créer le premier administrateur. Génère-le localement avec `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
6. Redéploie le site.
7. Ouvre `/admin-setup/` et crée le compte admin avec son e-mail, son mot de passe unique et le jeton de première configuration. Ensuite, connecte-toi par `/admin-login/`.

Le jeton de configuration n'autorise qu'une seule création. Le premier admin doit ensuite créer les comptes utilisateurs depuis **Comptes**; chaque personne se connecte avec son adresse e-mail et son mot de passe personnel.

## Local

```bash
npm install
netlify dev
```

Les mêmes variables Supabase doivent être définies dans l'environnement local ou dans un fichier `.env` non versionné.

## Déploiement

Netlify publie le dossier racine et les fonctions dans `netlify/functions`. Le fichier `netlify.toml` configure les deux.

## Limite restante

L'authentification et l'administration des comptes sont reliées à Supabase. Les preuves, l'historique et l'avancement des tâches sont encore conservés localement dans le navigateur; ils ne sont pas encore synchronisés entre utilisateurs.
