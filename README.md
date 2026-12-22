# ALBERT-KA — Reconstruction

Cette branche contient la reconstruction de l’interface web ALBERT-KA.

## Architecture
- `index.html` : shell de l’application et vues fonctionnelles.
- `app.css` : feuille de style unique, sans couches d’introduction fixes au-dessus des vidéos.
- `app.js` : logique d’application et appels aux fonctions Edge Supabase existantes.
- `sw.js` : cache du shell et des modules, sans mettre en cache les vidéos Supabase.

## Données
Le projet Supabase existant est conservé tel quel. Aucune table, vidéo, ligne, fonction Edge, politique RLS ou bucket n’est supprimé ou recréé pendant cette reconstruction.

## Déploiement
Cette branche est une branche de reconstruction et de validation. La branche publiée reste inchangée tant que la reconstruction n’a pas passé les vérifications.
