# Recette locale — optimisations Ramadan 2027

**Mise à jour du visuel après cette recette :** à la demande du propriétaire, le montage en éventail est remplacé par un ebook unique généré avec l’outil image intégré. [Capture desktop](screenshots/optimisations/ebook-desktop.jpg), [capture mobile](screenshots/optimisations/ebook-mobile.jpg), [prompt et provenance](ebook-image-prompt.txt). Affichage vérifié à 1512 × 861 et 390 × 844, sans débordement ; hauteur mobile conservée à 9 397 px, CTA desktop à 638 px. Build et contrôle des 83 liens/ressources de cette nouvelle version réussis. Les captures plus bas documentent le montage précédent. Aucune publication.

18 décembre 2026. Version locale uniquement, en attente de validation. Aucun push, aucun déploiement, aucune modification de visibilité GitHub. Aperçu : http://127.0.0.1:4327/insights/how-to-win-ramadan-2027/

Les six optimisations sont implémentées : formulaire sans Fonction, secteur facultatif, téléphone conditionnel ; sections et visuels plus compacts ; chapitres en accordéon mobile ; galerie cadrée avec zoom et déplacement ; mockup plus grand régénéré depuis le PDF à 3 200 px ; autorisations serveur temporaires du PDF ; formulation positive demandée. La direction artistique, les chiffres, le document de 25 pages, le header/footer, les liens, les métadonnées et les événements sont conservés. Aucun formulaire d’une autre page n’a été modifié.

**Hauteur avant/après** — hauteur totale de document, header/footer inclus, formulaire vide et premier chapitre ouvert sur mobile.

| Écran | Avant | Après | Réduction |
| --- | ---: | ---: | ---: |
| Desktop 1512 × 861 | 9 279 px | 6 928 px | 25,3 % |
| Mobile 390 × 844 | 12 536 px | 9 397 px | 25,0 % |

**Contrôle des huit résolutions dans Chrome**

La colonne « CTA / formulaire » indique la position de leur bord inférieur depuis le haut de la page, en pixels. Les quatre formats desktop les affichent dans le premier écran. Sur mobile, le CTA d’introduction mène au formulaire ; à 390 × 844, son bouton est visible à 816 px après cette navigation. Le bouton flottant se masque pendant que le formulaire est visible.

| Résolution | Hauteur totale | Bas CTA / formulaire | Aucun débordement horizontal | Slide entière, sans scroll |
| --- | ---: | ---: | --- | --- |
| 1920 × 1080 | 7 004 | 646 / 725 | Oui | Oui |
| 1512 × 861 | 6 928 | 638 / 716 | Oui | Oui |
| 1440 × 900 | 6 965 | 642 / 721 | Oui | Oui |
| 1366 × 768 | 7 350 | 626 / 705 | Oui | Oui |
| 768 × 1024 | 9 027 | 1495 / 1575 | Oui | Oui |
| 430 × 932 | 9 255 | 1495 / 1587 | Oui | Oui |
| 390 × 844 | 9 397 | 1509 / 1601 | Oui | Oui |
| 375 × 812 | 9 559 | 1506 / 1599 | Oui | Oui |

Mesures brutes : [avant](screenshots/optimisations/before.json), [après](screenshots/optimisations/after.json). Aux huit résolutions : flèche droite, Échap et synchronisation avec la galerie principale vérifiés. Sur mobile à 390 px, la slide mesure 372 × 209 px dans une zone de 372 × 654 px. Sur desktop 1512 px, elle mesure 1163 × 654 px dans une zone de 1450 × 654 px. Le ratio reste 16:9.

**Recette fonctionnelle**

- Soumission réelle desktop avec secteur/téléphone vides : acceptée, téléchargement effectué, nouveau téléchargement effectué puis reçu restauré après rechargement.
- Soumission réelle mobile avec demande de rappel et téléphone valide : acceptée, PDF téléchargé, confirmation automatiquement visible. Les soumissions trop rapides restent rejetées par l’anti-spam existant.
- Champs vides, email Gmail et rappel sans téléphone : refusés avec messages localisés. Trois champs obligatoires seulement. La case de rappel conserve son texte.
- Deux leads exclusivement dans `/tmp/richmedia-ramadan-optimisation-qa.ndjson`. `RAMADAN_TEST_MODE=1` désactive les notifications de ce serveur local ; aucun email réel ni aucune écriture dans la base commerciale. Les cinq UTM du test LinkedIn sont présents. Aucun champ `role` n’est enregistré. Les tests des notifications confirment l’absence de Fonction et « Non renseigné » lorsque le secteur est vide ; destinataire SD, copie Tarik conservés.
- Ancienne URL locale du PDF : HTTP 410 ; chemin privé local : HTTP 410 ; endpoint sans autorisation : HTTP 403. Lien accordé après enregistrement : PDF 200, réutilisable. Expiration testée avec une horloge avancée à 30 minutes : HTTP 410 avec explication et retour au formulaire. Échec d’écriture : aucun lien retourné. Deux requêtes simultanées : un seul lead, deux réponses utilisables.
- SHA-256 du fichier privé et du téléchargement réel : `a3a770d67f0cc75d914b6bb4974866d6ea787041ef6c75231ca4a039be071ca4`. Le PDF n’a pas été retouché.
- Glissement réel entre slides, zoom par double-clic, déplacement de 70 px après zoom, bouton Vue entière, flèches et Échap vérifiés dans Chrome. Rotation 390 × 844 vers 844 × 390 : retour automatique au cadrage intégral. Le pincement à deux contacts est couvert par les tests d’événements Pointer ; aucun téléphone physique n’était connecté pour le tester avec deux doigts.
- Accordéon : un chapitre ouvert à la fois sur mobile, tous visibles sur desktop. Le bouton flottant revient après le formulaire et se masque devant lui. Aucun avertissement ou erreur console observé à la fin de la recette.
- 32 tests automatisés réussis : validation, consentement et conversions uniques sans PII, UTM, déduplication, erreurs serveur, notifications/reprises, autorisations et expiration, gestes, bouton flottant, non-régression Contact/Baromètre.
- `npm run check` : 0 erreur, 0 avertissement ; une indication de dépréciation Zod préexistante. `npm run build` : 279 pages. Vérification SEO/sitemap et 86 liens/ressources internes : réussie. Workflow YAML et ses 8 étapes shell vérifiés syntaxiquement, sans exécution distante. `git diff --check` : réussi.

**Protection : état exact et limites**

Le fichier local est hors `public/` et `dist/`, dans `private/ramadan-2027/guide.pdf`, exclu de Git. Le serveur attribue une capacité aléatoire de 256 bits pour 30 minutes et conserve uniquement son hash avec le lead. Il relit cette autorisation à chaque téléchargement, sans dépendre du stockage navigateur. Les réponses portent `no-store`, `noindex` et une politique sans referrer. Le PDF n’a plus d’adresse permanente dans le HTML, le JavaScript, le manifeste public ou le sitemap de cette version.

Le workflow préparé migrera le PDF actuel du VPS vers `shared/private/ramadan-2027/guide.pdf`, préparera le proxy, révoquera l’ancienne route et contrôlera l’accès anonyme et le cache CDN. Les éditions futures seront transférées directement dans ce stockage privé, sans commit du document. Aucun email PDF au visiteur n’existait : aucune intégration transactionnelle de ce type n’a été retirée. Aucun mapping CRM supplémentaire propre à cette campagne n’existe dans le dépôt.

**La production reste inchangée et son PDF reste public. Le dépôt GitHub est également public et son historique contient déjà le PDF.** Une suppression dans une prochaine révision ne révoquera pas cette copie historique. Avant d’annoncer une protection complète, il faudra traiter l’accès à ce dépôt/historique public (par exemple le rendre privé), vérifier l’ancien lien en production et purger le cache si nécessaire. Les copies déjà téléchargées ne sont pas révocables. Aucun de ces changements externes n’a été effectué sans votre validation.

**Captures examinées**

Hero et formulaire desktop :

![Hero desktop](screenshots/optimisations/hero-1512.jpg)

Formulaire mobile, bouton dégagé :

![Formulaire mobile](screenshots/optimisations/form-390.jpg)

Chapitres repliables :

![Chapitres mobile](screenshots/optimisations/chapters-390.jpg)

Slide entièrement cadrée sur mobile :

![Galerie mobile](screenshots/optimisations/gallery-390.jpg)

[Page desktop complète](screenshots/optimisations/page-1512.jpg) · [Page mobile complète](screenshots/optimisations/page-390.jpg) · [Galerie desktop](screenshots/optimisations/gallery-1512.jpg) · [Confirmation mobile](screenshots/optimisations/success-390.jpg)
