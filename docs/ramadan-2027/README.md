# How to Win Ramadan 2027 — livraison

La page est développée dans le dépôt `sdmimouni-prog/richmedia-website`, sur la branche locale `codex/ramadan-2027`, issue du commit `2b699cfc77675b355b4d89cd1f529ca4e4cb0dc5`. La publication en production a été autorisée par le propriétaire le 18 décembre 2026. Aucun changement de campagne publicitaire n’est inclus.

- Prévisualisation locale : http://127.0.0.1:4327/insights/how-to-win-ramadan-2027/
- Route finale : `/insights/how-to-win-ramadan-2027/`
- Référence réutilisée : Astro, BaseLayout, header, footer, Manrope, boutons violets, consentement, métadonnées et sitemap existants.
- Le PDF livré contient **25 slides**. Les cinq pistes créatives sont annoncées, mais les concepts détaillés ne sont pas présents : les promesses ont été adaptées à cette édition.

## Fichiers et responsabilités

| Fichiers | Rôle |
| --- | --- |
| `src/pages/insights/how-to-win-ramadan-2027.astro` | Page complète, contenu, SEO et schéma Report/BreadcrumbList |
| `src/components/ramadan/` | Formulaire, images responsives, galerie et publication Insights |
| `src/styles/ramadan-2027.css` | Styles limités à cette landing page |
| `src/scripts/ramadan-2027.ts` | Validation, sauvegarde, envoi FormSubmit navigateur, téléchargement, UTM, galerie et neuf événements |
| `api/ramadan-2027.js` | Enregistrement confirmé, notifications FormSubmit et déduplication |
| `api/ramadan-notification-queue.js` | Reprise persistante des refus explicites FormSubmit |
| `api/ramadan-validation.js` | Validation partagée client/serveur, listes et attribution |
| `public/assets/richmedia-ramadan-2027/` | Images WebP, Open Graph et manifeste central `study.json` |
| `public/downloads/how-to-win-ramadan-2027-richmedia.pdf` | Copie exacte du PDF fourni |
| `scripts/ramadan-2027/build-assets.py` | Régénération fidèle des visuels depuis le PDF |
| `scripts/ramadan-2027/verify-*.mjs` | Tests isolés backend/client et contrôle du build |
| `docs/ramadan-2027/` | Analyse PDF, recette, tracking, inventaire et captures |

Les modifications partagées sont limitées à : dispatch de campagne dans `api/contact.js`, ajout d’une écriture atomique dédupliquée dans `api/lead-store.js`, option de consentement GTM dans BaseLayout/CookieConsent, préremplissage Ramadan dans ContactFormHandler et insertion de la publication dans Insights. Le contenu et les fichiers de la page Baromètre restent inchangés.

## Relancer la prévisualisation isolée

```sh
npm ci
CONTACT_LEADS_FILE=/tmp/richmedia-ramadan-preview-leads.ndjson RESEND_API_KEY='' PUBLIC_SITE_URL=https://www.richmedia.ma npm exec astro -- dev --host 127.0.0.1 --port 4327
```

Ce fichier de leads est réservé aux essais. Les tests automatisés simulent les appels email. Les soumissions manuelles de l’aperçu utilisent désormais FormSubmit depuis le navigateur et peuvent envoyer un email technique aux deux destinataires. Les tests automatisés simulent cet envoi. L’aperçu local reste accessible tant que ce serveur fonctionne.

## Remplacer le PDF sans reconstruire la page

1. Remplacer le fichier PDF au même chemin public.
2. Modifier `public/assets/richmedia-ramadan-2027/study.json` : `slideCount`, `version`, `creativeConceptsAvailable`, éventuellement `pdfUrl` et `pdfFilename`.
3. Ne passer `creativeConceptsAvailable` à `true` qu’après vérification des cinq concepts dans le PDF définitif.
4. Les six entrées `previews` permettent de remplacer les images, titres et alternatives des six emplacements de galerie. Fournir les variantes `-800.webp`, `-1600.webp` et `-1920.webp` correspondantes.
5. Déployer ces fichiers statiques et purger leur cache/CDN si nécessaire. Le navigateur relit le manifeste sans cache, et l’API le lit à chaque soumission. Aucun changement du code de la page n’est nécessaire.

`publishedAt` reste `null` tant qu’aucune date de publication n’a été décidée. Les métadonnées initiales et le sitemap sont générés par Astro : une modification de leur contenu nécessite le build normal. Le remplacement du document, de sa promesse visible et des six aperçus fonctionne indépendamment de ce build.

## Configuration externe avant lancement

- Les notifications Ramadan utilisent **FormSubmit**, sans clé API : destinataire principal `sd.mimouni@richmedia.ma`, copie `_cc` à `t.elabbadi@richmedia.ma`, réponse directe à l’adresse professionnelle du demandeur. Aucun autre destinataire n’est ajouté. Les autres formulaires conservent leur configuration existante.
- `CONTACT_LEADS_FILE` conserve chaque demande avant l’appel FormSubmit. L’API retourne les destinataires et champs validés ; le navigateur envoie directement à FormSubmit, comme les formulaires existants, avec `keepalive`. Un reçu lié au couple UUID demande/soumission conserve le statut `accepted_client`, `failed` ou `delivery_unknown`. Une réponse HTTP 200 sans `success: true` ne compte pas comme une acceptation.
- Le PDF est téléchargé immédiatement dans le navigateur. Aucun email de téléchargement au visiteur n’est annoncé : l’autoréponse FormSubmit n’est pas disponible en AJAX. En cas de panne FormSubmit, la demande reste sauvegardée et le téléchargement reste accessible. L’envoi navigateur ne bloque pas le téléchargement. Le serveur ne tente pas un deuxième envoi quand le navigateur a obtenu un succès ou une réponse incertaine. Les refus explicites sont retentés avec des délais croissants de 5 minutes à 6 heures. Une réponse perdue après transmission est marquée `delivery_unknown` pour vérification manuelle, sans renvois automatiques aveugles. Les reprises sont protégées contre deux workers concurrents. FormSubmit ne fournit pas de clé d’idempotence : une réponse perdue après un envoi accepté peut entraîner un email en double.
- WhatsApp utilise le numéro de la configuration Richmedia : `+212661172885`. Aucun message n’a été envoyé pendant la recette.
- Le rendez-vous mène au contact existant avec un message Ramadan et le sujet « Stratégie digitale » préremplis. Aucun calendrier de réservation n’était configuré dans ce parcours.
- Configurer et vérifier les conversions selon [tracking.md](tracking.md). Les tags et campagnes publicitaires externes n’ont pas été modifiés.
- La validation de publication a été donnée. Le workflow existant déploie automatiquement `main`.

## Contrôles reproductibles

```sh
npm run check
npm run build
npm install --prefix /tmp/richmedia-ramadan-qa --ignore-scripts --no-audit --no-fund jsdom esbuild
node --test scripts/ramadan-2027/verify-leads.test.mjs scripts/ramadan-2027/verify-client.test.mjs scripts/ramadan-2027/verify-notifications.test.mjs
node scripts/ramadan-2027/verify-build.mjs
```

Les dépendances de recette DOM restent hors du projet, sans modification du package-lock. Voir [verification.md](verification.md) pour les résultats et leurs limites, et [pdf-review.md](pdf-review.md) pour les sources des chiffres.
