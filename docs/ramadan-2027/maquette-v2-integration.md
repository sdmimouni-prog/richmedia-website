# Intégration de la maquette V2 — 18 décembre 2026

Source fournie : `Richmedia-Ramadan-2027-Maquette-V2.html`.
Route conservée : `/insights/how-to-win-ramadan-2027/`.

Le contenu a été remplacé par les trois blocs de la maquette : présentation et formulaire blanc, trois extraits avec arguments associés, puis appel au téléchargement. Le header, le footer et le layout partagés n'ont pas été modifiés. Les styles de la maquette sont limités à `#ramadan-page` ; les polices Inter fournies et leur licence OFL sont servies localement. Les images intégrées au HTML ont été extraites et optimisées en WebP.

Le formulaire de démonstration a été remplacé par le flux existant : enregistrement durable, validation de l'email professionnel, notifications FormSubmit vers les deux destinataires configurés, accès PDF de 30 minutes, redownload et renouvellement. Il comporte les trois champs obligatoires de la maquette. Le téléphone apparaît et devient obligatoire uniquement si un rappel est demandé. Les données UTM et le consentement de mesure sont conservés. Le PDF et les services backend restent inchangés.

Les extraits disposent de flèches, navigation clavier, balayage horizontal, agrandissement, zoom et déplacement. Fermer l'aperçu synchronise la carte. Le bouton Recevoir le guide ferme l'aperçu puis place le focus dans le formulaire.

Contrôles effectués :

- Build Astro de 279 pages ; vérification TypeScript sans erreur.
- 33 tests de formulaire, notifications, accès PDF, consentement et interactions.
- Vérification des métadonnées SEO, du sitemap et de 62 liens/assets internes.
- Rendu à 320, 360, 390, 820, 1280 et 1512 pixels de largeur ; aucun débordement horizontal.
- Agrandissement mobile, swipe, zoom et rotation paysage 844 × 390.
- Téléchargement navigateur d'un PDF de même SHA-256 que l'original : `a3a770d67f0cc75d914b6bb4974866d6ea787041ef6c75231ca4a039be071ca4`.
- Un prospect de recette dans un fichier temporaire local isolé ; notifications désactivées (`disabled_test`). Aucun email ni prospect commercial créé par cette recette.
- Hauteur mobile 390 px : 3 106 px, header et footer inclus, contre 9 397 px pour la version précédente.

Les captures de revue sont enregistrées hors du dépôt, dans `Documents/New project/ramadan-v2-captures`.
