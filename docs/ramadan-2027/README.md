# How to Win Ramadan 2027 — livraison

Recette actuelle : [optimisations locales du 18 décembre 2026](optimisations-2026-12-18.md), validées ensuite par le propriétaire avec sa demande de push.

La page est développée dans le dépôt `sdmimouni-prog/richmedia-website`, sur la branche locale `codex/ramadan-2027`, issue du commit `2b699cfc77675b355b4d89cd1f529ca4e4cb0dc5`. La première version a été publiée le 18 décembre 2026. Le propriétaire a ensuite validé le visuel ebook et demandé le push de ces optimisations. Aucun changement de campagne publicitaire n’est inclus.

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
| `private/ramadan-2027/guide.pdf` | Copie exacte du PDF fourni, hors du dossier public |
| `scripts/ramadan-2027/build-assets.py` | Régénération fidèle des visuels depuis le PDF |
| `scripts/ramadan-2027/verify-*.mjs` | Tests isolés backend/client et contrôle du build |
| `docs/ramadan-2027/` | Analyse PDF, recette, tracking, inventaire et captures |

Les modifications partagées sont limitées à : dispatch de campagne dans `api/contact.js`, ajout d’une écriture atomique dédupliquée dans `api/lead-store.js`, option de consentement GTM dans BaseLayout/CookieConsent, préremplissage Ramadan dans ContactFormHandler et insertion de la publication dans Insights. Le contenu et les fichiers de la page Baromètre restent inchangés.

## Relancer la prévisualisation isolée

```sh
npm ci
RAMADAN_TEST_MODE=1 CONTACT_LEADS_FILE=/tmp/richmedia-ramadan-optimisation-qa.ndjson RESEND_API_KEY='' PUBLIC_SITE_URL=https://www.richmedia.ma npm exec astro -- dev --host 127.0.0.1 --port 4327
```

Ce fichier de leads est réservé aux essais. Les tests automatisés simulent les appels email. Avec `RAMADAN_TEST_MODE=1` hors production, les notifications sont désactivées côté serveur, y compris pour les soumissions manuelles de l’aperçu. L’aperçu local reste accessible tant que ce serveur fonctionne.

## Remplacer le PDF sans reconstruire la page

1. Remplacer `private/ramadan-2027/guide.pdf` (exclu de Git), puis transférer directement par SSH dans `$VPS_WEBROOT/shared/private/ramadan-2027/guide.pdf` (variable `RAMADAN_PRIVATE_PDF`). Ne jamais le remettre sous `public/` ou `dist/`.
2. Modifier `public/assets/richmedia-ramadan-2027/study.json` : `slideCount`, `version`, `creativeConceptsAvailable`, éventuellement `pdfFilename` (aucune URL statique du PDF).
3. Ne passer `creativeConceptsAvailable` à `true` qu’après vérification des cinq concepts dans le PDF définitif.
4. Les six entrées `previews` permettent de remplacer les images, titres et alternatives des six emplacements de galerie. Fournir les variantes `-800.webp`, `-1600.webp` et `-1920.webp` correspondantes.
5. Après validation explicite, déployer le PDF privé et les ressources publiques et purger leur cache/CDN si nécessaire. Le navigateur relit le manifeste sans cache, et l’API le lit à chaque soumission. Aucun changement du code de la page n’est nécessaire.

`publishedAt` reste `null` tant qu’aucune date de publication n’a été décidée. Les métadonnées initiales et le sitemap sont générés par Astro : une modification de leur contenu nécessite le build normal. Le remplacement du document, de sa promesse visible et des six aperçus fonctionne indépendamment de ce build.

## Configuration externe avant lancement

- Les notifications Ramadan utilisent **FormSubmit**, sans clé API : destinataire principal `sd.mimouni@richmedia.ma`, copie `_cc` à `t.elabbadi@richmedia.ma`, réponse directe à l’adresse professionnelle du demandeur. Aucun autre destinataire n’est ajouté. Les autres formulaires conservent leur configuration existante.
- `CONTACT_LEADS_FILE` conserve chaque demande avant l’appel FormSubmit. L’API retourne les destinataires et champs validés ; le navigateur envoie directement à FormSubmit, comme les formulaires existants, avec `keepalive`. Un reçu lié au couple UUID demande/soumission conserve le statut `accepted_client`, `failed` ou `delivery_unknown`. Une réponse HTTP 200 sans `success: true` ne compte pas comme une acceptation.
- Le PDF est téléchargé immédiatement dans le navigateur. Aucun email de téléchargement au visiteur n’est annoncé : l’autoréponse FormSubmit n’est pas disponible en AJAX. En cas de panne FormSubmit, la demande reste sauvegardée et le téléchargement reste accessible. L’envoi navigateur ne bloque pas le téléchargement. Le serveur ne tente pas un deuxième envoi quand le navigateur a obtenu un succès ou une réponse incertaine. Les refus explicites sont retentés avec des délais croissants de 5 minutes à 6 heures. Une réponse perdue après transmission est marquée `delivery_unknown` pour vérification manuelle, sans renvois automatiques aveugles. Les reprises sont protégées contre deux workers concurrents. FormSubmit ne fournit pas de clé d’idempotence : une réponse perdue après un envoi accepté peut entraîner un email en double.
- WhatsApp utilise le numéro de la configuration Richmedia : `+212661172885`. Aucun message n’a été envoyé pendant la recette.
- Le rendez-vous mène au contact existant avec un message Ramadan et le sujet « Stratégie digitale » préremplis. Aucun calendrier de réservation n’était configuré dans ce parcours.
- Configurer et vérifier les conversions selon [tracking.md](tracking.md). Les tags et campagnes publicitaires externes n’ont pas été modifiés.
- **Publication autorisée par la demande de push du propriétaire.** Le workflow existant déploie automatiquement `main`. Il vérifie la sauvegarde et le PDF sous l’utilisateur de l’API, dans un stockage temporaire isolé, sans email ni lead commercial.

## Contrôles reproductibles

```sh
npm run check
npm run build
npm install --prefix /tmp/richmedia-ramadan-qa --ignore-scripts --no-audit --no-fund jsdom esbuild
node --test scripts/ramadan-2027/verify-leads.test.mjs scripts/ramadan-2027/verify-client.test.mjs scripts/ramadan-2027/verify-notifications.test.mjs scripts/ramadan-2027/verify-download.test.mjs
node scripts/ramadan-2027/verify-build.mjs
```

Les dépendances de recette DOM restent hors du projet, sans modification du package-lock. Voir [verification.md](verification.md) pour les résultats et leurs limites, et [pdf-review.md](pdf-review.md) pour les sources des chiffres.

## Autorisations temporaires du PDF

Le formulaire Ramadan exige uniquement nom, email professionnel et entreprise. Le secteur est facultatif ; le téléphone devient obligatoire en cas de rappel. `role` est ignoré, absent des nouveaux leads et des notifications. Aucun mapping CRM distinct n’existe pour cette campagne dans le dépôt.

Après sauvegarde durable, une capacité aléatoire de 256 bits est générée, son hash et son expiration sont enregistrés dans le lead avant réponse. Le lien `/api/ramadan-2027/download?token=…` expire après 30 minutes. Le serveur relit l’autorisation et sert le fichier privé avec `no-store`, `noindex` et `Referrer-Policy: no-referrer`. La session navigateur retient uniquement le reçu et le lien temporaire, sans informations personnelles. Le navigateur ne décide jamais de l’autorisation serveur. Les tentatives simultanées sont dédupliquées et leurs liens restent utilisables. Un accès expiré propose le formulaire ; aucune authentification supplémentaire n’est nécessaire. Aucun email PDF au visiteur n’existe dans cette intégration.

Le workflow préparé migre une fois le PDF déjà présent sur le VPS vers le stockage privé hors du webroot, configure le proxy et retire l’ancien chemin avec HTTP 410. Il tente une purge CDN ciblée si les identifiants existent et échoue si l’ancien PDF reste accessible ou si l’endpoint accepte un accès anonyme. Le contrôle final du workflow vérifie la révocation du lien public à chaque déploiement. Les copies déjà téléchargées ne peuvent pas être révoquées.

### Copie déjà publiée sur GitHub

Le dépôt `sdmimouni-prog/richmedia-website` est **public** (vérifié avec `gh repo view`). Le PDF était versionné avant ces optimisations. La suppression du fichier dans une prochaine révision ne supprime pas les copies accessibles dans les anciens commits. `private/` est maintenant exclu de Git. Il faudra décider, avant de présenter la protection comme complète, de rendre ce dépôt privé ou de retirer le fichier de son historique public avec les contraintes des forks/caches. Aucune visibilité ni aucun historique distant n’a été modifié. La protection locale et le futur endpoint contrôlent les nouvelles demandes sur le site ; ils ne révoquent pas les copies précédemment distribuées.

Le hero utilise désormais `public/assets/richmedia-ramadan-2027/hero-ebook.webp`, un mockup unique d’ebook généré à la demande du propriétaire, sans slides superposées. Le prompt et la provenance sont dans [ebook-image-prompt.txt](ebook-image-prompt.txt). Le PDF et les aperçus de la galerie restent inchangés. Le générateur d’extraits PDF conserve ses anciens fichiers hero mais ne remplace pas cet ebook.
