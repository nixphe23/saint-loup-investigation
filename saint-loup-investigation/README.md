# SAINT-LOUP INVESTIGATION

Application web mobile-first pour un jeu d'enquête grandeur nature. Interface en français, thème polar sombre.

## Ce qui est inclus

- Écran de connexion pseudo / code de partie / équipe.
- Limite de 5 joueurs par équipe dans le flux de connexion.
- Navigation Accueil, Carte, Indices, Réponses, Classement et Admin.
- Demande de géolocalisation explicite, avec bouton d'arrêt.
- Préparation Supabase pour synchronisation temps réel des joueurs et équipes.
- Schéma SQL initial et données de démonstration `LOUP2026`.

## Important : état du projet

Le projet est un **socle de développement**, pas un service déjà hébergé.
Sans configuration Supabase, l'application tourne en mode aperçu local. Les marqueurs de carte sont schématiques. Le vrai QR code par équipe, les comptes administrateurs, la sécurisation des joueurs et la carte géographique réelle restent à finaliser avant une partie publique.

Le SQL fourni contient des politiques RLS permissives de prototype. **Ne pas publier ce projet tel quel avec des données personnelles ou GPS réelles.** Il faut d'abord sécuriser l'accès, créer une authentification administrateur, limiter chaque joueur à sa propre ligne, vérifier les codes d'invitation côté serveur et appliquer une durée de conservation courte aux positions.

## Lancer en local

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Ouvrir http://localhost:3000

Sans variables Supabase, l'interface fonctionne en mode aperçu.

## Connecter Supabase

1. Créer un projet sur https://supabase.com/.
2. Dans SQL Editor, exécuter `supabase/schema.sql`.
3. Dans Project Settings > API, copier l'URL et la clé `anon`.
4. Renseigner `.env.local` :

```env
NEXT_PUBLIC_SUPABASE_URL=https://VOTRE_PROJET.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=VOTRE_CLE_ANON
```

5. Dans Database > Replication, activer Realtime pour `players` et `teams`.
6. Redémarrer `npm run dev`.

## Avant une vraie partie

À finaliser avant toute utilisation avec des joueurs :
- authentification sécurisée et rôle administrateur côté serveur ;
- validation serveur du code de partie et des invitations QR ;
- vraie carte OpenStreetMap/MapLibre centrée sur la zone autorisée ;
- partage GPS volontaire, visible uniquement pendant la partie, arrêt automatique en fin de jeu ;
- suppression des positions à la fin de l'événement ou après une courte durée définie ;
- règles RLS strictes et tests de charge ;
- autorisations d'accès aux lieux et consignes de sécurité pour les mineurs.

## Architecture recommandée

- Next.js : application web mobile.
- Supabase : PostgreSQL, Realtime et authentification.
- MapLibre + OpenStreetMap : carte.
- Vercel : hébergement.

Le jeu doit afficher clairement qu'il s'agit d'une fiction. Ne jamais présenter les personnages, suspects ou événements fictifs comme réels.


## Installation sur iPhone après mise en ligne

1. Ouvrir l'adresse publiée dans Safari.
2. Appuyer sur le bouton Partager.
3. Choisir « Sur l'écran d'accueil ».
4. Activer « Ouvrir comme app » si l'option apparaît, puis Ajouter.

Le manifeste PWA et l'icône ont été ajoutés. L'installation sur l'écran d'accueil sera disponible une fois le site publié en HTTPS.

## Adresse souhaitée

`saint-loup-investigation.vercel.app`

Cette adresse est un nom souhaité, pas encore réservé ni déployé. Sa disponibilité devra être vérifiée dans Vercel au moment de la publication.
