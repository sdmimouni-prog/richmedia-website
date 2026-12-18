# Recette — 18 décembre 2026

## Résultats

- `npm run check` : 0 erreur, 0 avertissement ; une indication de dépréciation Zod préexistante dans `src/content.config.ts`.
- `npm run build` : succès, 279 pages générées, sitemap inclus.
- 23 tests automatisés réussis : 11 backend, 8 client/consentement et 4 de reprise des notifications.
- Contrôle du build : title/description exacts, un seul H1, canonical, Open Graph, Twitter Card, Report/BreadcrumbList, absence de date inventée, sitemap, six aperçus, 85 liens/ressources internes présents.
- `git diff --check` : succès. Les fichiers de contenu du Baromètre n’ont pas été modifiés.

## Navigateur réel

Recette effectuée dans Chrome sur la page locale, avec 1920, 1440, 1366, 768, 430, 390 et 375 pixels de largeur. La largeur du document est égale à celle du viewport dans chaque cas, sans débordement horizontal. Les images et les sections ont été inspectées, ainsi que la mise en page du formulaire et le header/footer réutilisés.

Le premier écran a été compacté pour tenir entièrement dans la fenêtre sur ordinateur : formulaire sur trois rangées de deux champs, espacements réduits et visuel qui s’adapte à la hauteur disponible sans recadrage. Dans la fenêtre réelle de 1512 × 805, le formulaire se termine à 709 px et le visuel avec sa légende à 780 px. Vérification réussie également en 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720 et 1100 × 700, sans débordement horizontal. Les mesures figurent dans `screenshots/first-screen-checks.json`. Les messages de validation peuvent naturellement agrandir le formulaire pour rester lisibles.

Sur mobile, le premier CTA apparaît après l’accroche. Le sticky apparaît après passage du CTA et disparition du formulaire ; il se masque quand le formulaire revient à l’écran. Après téléchargement, il reste masqué. Les titres ne perdent plus d’espaces aux changements de ligne responsive.

La galerie permet le défilement horizontal natif, les boutons, les points, les touches End/ArrowLeft/ArrowRight et l’agrandissement. La fermeture par Échap fonctionne. Une instruction de défilement reste visible dans le lecteur mobile. Les préférences de réduction des animations sont prévues dans le CSS/JavaScript ; cette recette n’est pas un test sur un appareil iOS ou Android physique.

Aucune erreur ni aucun avertissement JavaScript n’a été retourné par les logs du navigateur lors de la recette finale.

## Formulaire et téléchargement

Les champs obligatoires vides, Gmail et l’absence de téléphone avec demande de rappel ont été rejetés dans le navigateur. Une soumission valide a créé exactement un lead dans `/tmp/richmedia-ramadan-preview-leads.ndjson`, avec une adresse de recette `example.com` et une entreprise explicitement marquée comme test. Aucun lead commercial réel n’a été créé.

Résultats observés :

- Campagne `ramadan_2027_playbook`.
- UTM conservés : `linkedin`, `paid_social`, `ramadan_2027`, `cover`, `fmcg`.
- Qualification `FMCG` et `RAPPEL_DEMANDE`.
- Confirmation « Bonne lecture, Camille ! » et vrai téléchargement automatique.
- Nouveau téléchargement fonctionnel ; rechargement sans nouveau lead ni téléchargement automatique.
- PDF téléchargé identique au fichier fourni et au fichier public (SHA-256 dans `pdf-review.md`).
- Aucun envoi réel : `RESEND_API_KEY` était vide ; l’interface n’a pas prétendu qu’un email avait été envoyé.
- Le lien de rendez-vous préremplit le message Ramadan et le sujet du contact existant.
- Le lien WhatsApp correspond au numéro de configuration et au texte demandé ; aucun message WhatsApp n’a été envoyé.
- La publication apparaît dans Insights avec la vraie couverture.

Les tests isolés couvrent aussi l’écriture concurrente, les retries, la panne de stockage, les échecs de notification, la protection antispam, les origins, les domaines email personnels, le refus/retrait de consentement, les conversions uniques, le changement de manifeste et la compatibilité du contact/Baromètre existants. Les appels email sont simulés dans ces tests.

## Performances et limites de mesure

Le hero mobile pèse 81 632 octets ; la variante desktop 178 422 octets. Les images disposent de dimensions, de variantes adaptées et de textes alternatifs. Le hero est prioritaire ; les images secondaires sont différées. La galerie utilise le défilement natif, sans bibliothèque supplémentaire. Le PDF de 9,86 Mo ne fait pas partie du chargement initial.

Aucun audit Lighthouse ni score chiffré de LCP/CLS n’a été exécuté dans cette recette. Les seuils Performance >90, SEO/Accessibility >95, CLS <0,1 et LCP <2,5 s restent à mesurer sur la préproduction ou la version servie par le VPS. Le résultat local ne permet pas de certifier les performances réseau ni les tags externes du conteneur de production.

## Captures

- `screenshots/first-screen-current.jpg` : premier écran corrigé dans la fenêtre réelle, guide et formulaire complets.
- `screenshots/first-screen-1280x720.jpg` : même vérification sur petit laptop.
- Les autres captures ci-dessous documentent la recette initiale, avant cette réduction du premier écran.
- `screenshots/laptop-1366x768.jpg` : premier écran laptop initial.
- `screenshots/viewport-1440.jpg` : premier écran desktop.
- `screenshots/desktop-1440.jpg` : page entière desktop.
- `screenshots/viewport-390.jpg` : premier écran mobile.
- `screenshots/mobile-390.jpg` : page entière mobile.
- `screenshots/mobile-form.jpg`, `mobile-sticky.jpg` : états mobiles.
- `screenshots/desktop-creativity.jpg`, `desktop-founder.jpg` : détails éditoriaux.
- `screenshots/viewport-{1920,1440,1366,768,430,390,375}.jpg` et `responsive-checks.json` : contrôle des sept largeurs.

Les captures sont issues du navigateur réel. Le test du parcours commercial est resté isolé de la production. La publication en production a ensuite été autorisée le 18 décembre 2026.

## Notifications de production

Après confirmation du service utilisé, le formulaire Ramadan a été raccordé à FormSubmit : `sd.mimouni@richmedia.ma` avec copie à `t.elabbadi@richmedia.ma`. Les tests vérifient les deux destinataires, les données et UTM, la déduplication et les refus du fournisseur, sans envoi réel. La recette locale décrite plus haut précède ce raccordement.

## Publication et contrôle externe

- Déploiement `f0939c8` réussi : https://github.com/sdmimouni-prog/richmedia-website/actions/runs/50317366770 . L’étape de configuration de l’API a également réussi.
- Page publique et PDF : HTTP 200, aucun renvoi à l’accueil ; titre et formulaire présents. PDF servi en `application/pdf`, 9 861 676 octets et SHA-256 identique à l’original.
- Manifeste de 25 slides et sept images vérifiés sur le domaine public. L’API rejette les données incomplètes avec HTTP 422 et les cinq erreurs attendues, sans créer de lead.
- Rendu Chrome vérifié en production : guide et formulaire complets dans le premier écran.
- Les essais d’envoi FormSubmit depuis le VPS et le poste local ont expiré sans réponse, y compris avec un délai de 45 secondes. Un message de test encodé comme les formulaires existants est ensuite arrivé à `sd.mimouni@richmedia.ma`, avec `t.elabbadi@richmedia.ma` en copie (18 décembre, 14:42:58 UTC). Le fournisseur peut donc envoyer le message malgré une réponse HTTP tardive. Les tests VPS utilisent un fichier temporaire supprimé après essai ; ils n’ajoutent aucun prospect au fichier commercial.
- Une reprise persistante des notifications en échec a été ajoutée. Les tests simulent une panne puis un rétablissement et vérifient l’envoi différé, la concurrence et la reprise après redémarrage.

Le transport final utilise `application/x-www-form-urlencoded`, comme le Baromètre. L’envoi est traité après la réponse de téléchargement, avec un délai fournisseur maximal de trois minutes. Les réponses perdues ne déclenchent pas de renvois automatiques ; les tests couvrent ce cas pour éviter des emails répétés.

## Transport navigateur

Les essais depuis le VPS ont ensuite renvoyé HTTP 500, en URL-encoded et en JSON, tandis que le message du poste local était bien reçu. Le parcours final utilise donc FormSubmit directement depuis le navigateur, comme les formulaires existants du site. La demande est toujours sauvegardée avant cet envoi et le PDF démarre immédiatement. Le statut d’acceptation est rapporté au serveur avec les deux UUID de la soumission ; un reçu ne peut pas modifier une autre demande. Les tests couvrent ce transport, le téléchargement avant réponse du fournisseur, les deux destinataires fixes et la reprise des seuls refus explicites.
