# ALBERT-KA — serveur Android central

Ce projet construit le serveur Android destiné à héberger les médias et les données d'ALBERT-KA. Il reste isolé de l'application web en production et de GESTION CRÉDIT PRO.

## Fonctionnalités présentes dans la version expérimentale 0.1.9
- Application Android native et service au premier plan.
- API HTTP locale sur le port 8080.
- `GET /health` : état du service, limite de taille, nombre de vidéos cataloguées et volume stocké.
- `POST /upload` : réception du corps brut d'une vidéo, avec refus au-delà de 50 Mio.
- Jumelage Chrome local : génération dans l'application propriétaire d'un code aléatoire à 8 chiffres, valable 2 minutes et à usage unique.
- `GET /` : page de jumelage servie directement par le serveur du téléphone ; ouvrir `http://127.0.0.1:<port>/` dans Chrome sur le même téléphone.
- `POST /pair` : échange du code temporaire contre un jeton de session limité à 15 minutes ; la clé API principale n'est jamais envoyée au navigateur.
- `GET /health` accepte le jeton de session temporaire pour le test ; `POST /upload` reste protégé par la clé principale et n'est pas exposé au navigateur dans cette étape.
- Clé API aléatoire de 256 bits ; la clé est chiffrée avec AES-GCM et protégée par une clé non exportable de l’Android Keystore ; chaque requête exige l’en-tête `Authorization: Bearer ...`.
- L’ancienne préférence contenant la clé en clair est supprimée lors de la mise à niveau ; aucune clé secrète n’est affichée dans l’interface ou les notifications.
- Le serveur écoute exclusivement sur `127.0.0.1` : aucune connexion depuis le Wi-Fi, le réseau mobile ou Internet.
- Fichiers enregistrés dans le répertoire privé de l'application, sans apparition automatique dans la galerie publique.
- Base SQLite persistante pour le catalogue des vidéos et le journal des événements du serveur.
- Notifications distinctes pour l'état du service et les événements importants (démarrage, arrêt demandé, vidéo reçue, refus et erreurs).

## Architecture cible
Le serveur complet est construit par étapes, sans migration destructive :
1. **Fondations locales** : service Android, stockage privé, base de données, catalogue et journal d'événements.
2. **API sécurisée** : authentification, rôles et autorisations, validation des entrées, limites de débit, HTTPS pour tout accès hors réseau local.
3. **Données applicatives** : profils, publications, commentaires, réactions, messages privés et états de modération.
4. **Administration** : tableau de bord, recherche, blocage, suppression contrôlée, audit et alertes.
5. **Accès distant** : tunnel ou relais sécurisé compatible avec les réseaux mobiles et le CGNAT.
6. **Fiabilité** : sauvegarde hors du téléphone, restauration vérifiée, contrôle de l'espace libre, reprise après redémarrage et supervision.
7. **Intégration ALBERT-KA** : adaptation du client et migration contrôlée seulement après tests de compatibilité, de sécurité et de restauration.

## Limites et sécurité
- La version expérimentale 0.1.9 reste une fondation locale, pas encore un serveur public de production. Ne pas exposer directement le port 8080 à Internet.
- La clé API principale reste protégée par Android Keystore. Le navigateur ne reçoit qu'un jeton de test temporaire, limité à la lecture de `/health`. Les routes restent accessibles uniquement depuis le téléphone (127.0.0.1). Aucun accès réseau distant n’est activé. Le relais HTTPS, l’authentification du propriétaire et la gestion sécurisée des clés restent à construire avant toute ouverture distante.
- Le téléphone doit rester alimenté et connecté. Android, la batterie, la mémoire (2 Go sur l'appareil cible) et le stockage disponible limitent le nombre de connexions simultanées et la capacité de service.
- Le stockage global dépend de l'espace réellement libre sur le téléphone ; 50 Mio est uniquement la taille maximale d'une vidéo individuelle.
- Un téléphone derrière le CGNAT d'un opérateur mobile n'est généralement pas directement joignable depuis Internet. Un relais/tunnel externe sera nécessaire pour l'accès distant.
- Les données ne doivent jamais exister uniquement sur ce téléphone. Une sauvegarde indépendante est obligatoire avant tout usage réel.
- Aucune publication existante n'est supprimée et aucune bascule de production n'est faite par ce projet.

## Compilation
Le workflow GitHub Actions `.github/workflows/android-server.yml` construit l'APK debug avec Java 17, Android SDK 35 et Gradle 8.9.
