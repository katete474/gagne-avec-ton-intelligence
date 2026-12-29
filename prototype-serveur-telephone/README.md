# Prototype ALBERT-KA — serveur sur téléphone

## Statut
Prototype isolé, non publié. Cette branche ne modifie pas la branche publique `Gagne-avec-ton-inteligence.com`. Aucun fichier de production, aucune donnée Supabase et aucune publication existante ne sont déplacés ou supprimés.

## Objectif
Évaluer si un téléphone Android peut héberger temporairement les données et les fichiers d'ALBERT-KA, avant toute décision de migration.

## Architecture envisagée
- Application Android native dédiée, avec un service au premier plan (notification permanente) pour éviter que le système arrête silencieusement le serveur.
- API HTTP locale pour les opérations des clients : profils, publications, commentaires, réactions et consultation.
- SQLite pour les métadonnées et relations ; fichiers vidéo/photos stockés dans un répertoire privé ou un emplacement choisi par le propriétaire.
- Limite de téléversement initiale : 50 Mo par vidéo, durée contrôlée séparément ; miniatures et images redimensionnées.
- Téléversements en flux, sans charger toute la vidéo en mémoire vive.
- Export de sauvegarde chiffré, vérification d'intégrité et restauration testée.
- Interface d'administration locale protégée, journaux et indicateur d'espace disque.
- Adaptateur API séparé pour permettre plus tard de déplacer le serveur vers un appareil Android plus puissant ou un serveur distant.

## Étapes de validation
1. Prototype hors ligne sur le téléphone serveur : créer/lire des profils et enregistrer des fichiers de test.
2. Test sur le même réseau Wi-Fi avec un deuxième téléphone : consulter le fil et téléverser une vidéo de test.
3. Tester interruption électrique, redémarrage, perte de réseau, stockage presque plein et restauration d'une sauvegarde.
4. Mesurer la vitesse, la température, la consommation de batterie, la mémoire vive et les limites réelles du téléphone.
5. Seulement après réussite, étudier l'accès depuis Internet.

## Limite réseau à résoudre avant l'accès public
Un téléphone connecté au réseau mobile n'est généralement pas directement joignable depuis Internet (NAT opérateur / absence d'adresse IP publique et de redirection de ports). Le test Wi-Fi local ne prouve donc pas que des utilisateurs éloignés pourront se connecter. Un accès public nécessitera une connexion entrante réellement disponible ou un tunnel/relais sécurisé. Ce point doit être vérifié avant de promettre un accès mondial.

## Contraintes de sécurité
- Ne jamais exposer directement SQLite ou le stockage de fichiers sur Internet.
- API authentifiée, autorisations par profil, limitation des requêtes et protection contre les téléversements abusifs.
- Chiffrement du transport dès qu'un accès sort du réseau local.
- Sauvegardes indépendantes du téléphone ; le téléphone unique ne doit pas être l'unique copie des publications.
- Ne pas placer de clés, mots de passe, jetons ou données personnelles dans GitHub.

## Critères de réussite
- Un second téléphone peut publier et lire une vidéo de test via le réseau local.
- Les données survivent à un redémarrage.
- Une sauvegarde peut être restaurée sur un autre appareil.
- Les vidéos ne sont pas chargées entièrement en RAM.
- Les fonctions publiques existantes d'ALBERT-KA restent inchangées tant que le prototype n'a pas été validé.

## Décision actuelle
Aucune migration de production n'est autorisée par ce prototype. Les publications actuelles restent sur leur stockage actuel jusqu'à validation complète d'une solution de remplacement et d'un plan de migration réversible.
