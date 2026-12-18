# Intégration mobile V3 — 18 décembre 2026

Source : `Richmedia-Ramadan-2027-Mobile-V3 (1).html`, SHA-256 `c6720153036dbb41b9fcd8a42afb0d301e9c30923ae9c6e4f936b00353f5f4dc`.
Route : `/insights/how-to-win-ramadan-2027/`.

La V3 conserve les trois blocs de la V2 et ajoute le ciel animé, les transitions graphiques et la pellicule au défilement, les reflets et les changements de carte animés. Les illustrations et les fonctions de dessin proviennent du fichier fourni. Les nouveaux styles, les animations et leur bouton de pause sont limités à la landing page ; les composants Header, Footer et BaseLayout restent identiques.

Les gestes horizontaux suivent le doigt puis changent d’extrait, sans intercepter le défilement vertical. Un glissement ne déclenche pas l’agrandissement. Le clavier, le zoom, l’agrandissement et le retour au formulaire restent disponibles. Le réglage système de réduction des animations est respecté ; le choix explicite du visiteur est mémorisé pour sa session. Les dessins s’arrêtent quand l’onglet est masqué, quand la page sort de l’écran ou quand l’aperçu est ouvert. Les animations du header et du footer ne sont pas affectées.

Le formulaire réel, les destinataires FormSubmit, le PDF privé et son accès de 30 minutes restent inchangés. Le formulaire de simulation et le `noindex` de la maquette ne sont pas repris.

Vérifications avant publication :

- Build Astro de 279 pages ; vérification TypeScript sans erreur ni avertissement (un ancien indice de dépréciation Zod hors périmètre).
- 35 tests : formulaire, consentement, notifications, téléchargement, zoom, retour au formulaire, réduction des animations et gestes horizontaux/verticaux.
- 62 liens et assets internes, métadonnées SEO et sitemap valides.
- Rendu navigateur à 320, 390, 820 et 1280 pixels ; aucun débordement horizontal. Vérification visuelle des trois sections et du header/footer.
- Balayage, agrandissement, retour au champ nom, pause/reprise et téléphone conditionnel testés dans Chrome. Aucune erreur console sur la page finale.
- Téléchargement réel en recette locale isolée : PDF identique à l’original, SHA-256 `a3a770d67f0cc75d914b6bb4974866d6ea787041ef6c75231ca4a039be071ca4`. Un enregistrement de test local, notifications `disabled_test`, aucun email ni prospect commercial.
