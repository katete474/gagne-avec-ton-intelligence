# ALBERT-KA — environnement de test PocketBase

Cette branche est isolée de la branche de production `Gagne-avec-ton-inteligence.com`.

## État
- Branche de test créée : `albert-ka-test-pocketbase`.
- Aucun fichier de production n'a été modifié.
- L'application actuelle dépend encore de Supabase dans `index.html` et `app.js`.
- Le remplacement du backend n'est pas encore activé : il faut d'abord disposer de l'URL d'une instance PocketBase de test.

## Services à migrer
Le code actuel utilise au minimum :
- Authentification anonyme des visiteurs et sessions administrateur.
- Collections/tables : `videos`, `createurs`, `admins`, `parametres_plateforme`, commentaires, réactions/likes, abonnements et événements.
- Fonctions serveur : `albertka-creator-space`, `albertka-feed` et `albertka-reco-pending-v1`.
- Stockage : bucket `albertka-videos` et `albertka-payment-proofs`.

## Plan de test sans toucher à la production
1. Créer une base PocketBase dédiée aux essais.
2. Créer les collections avec règles d'accès strictes et relations.
3. Ajouter une couche d'accès PocketBase dans cette branche, sans retirer le code Supabase de production.
4. Reproduire les opérations de profils, fil vidéo, publications, commentaires, likes et modération.
5. Tester les uploads et la lecture sur téléphone Android.
6. Ne migrer les données réelles et ne basculer la production qu'après validation et sauvegarde vérifiée.

## Limites du forfait gratuit à prendre en compte
L'offre Enzonic Free annonce 3 Go par base, 10 Go au total, 512 Mo de mémoire et une mise en veille après 5 minutes d'inactivité. Le premier accès après veille peut donc être plus lent. Cette offre convient à un prototype, pas à une promesse de disponibilité permanente.

## Blocage actuel
La création de l'instance PocketBase exige une action dans le compte Enzonic du propriétaire. Ne jamais inscrire de mot de passe, clé privée ou jeton administrateur dans le dépôt GitHub. Une fois l'URL publique de test fournie, poursuivre l'intégration dans cette branche uniquement.
