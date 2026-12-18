# Tracking Ramadan 2027

La landing utilise le conteneur existant `GTM-PZMG94FV` et le composant CookieConsent du site. Sur cette page, l’ancien chargement inconditionnel GTM et son iframe noscript sont désactivés : le composant consentement charge le conteneur une seule fois après accord analytics ou marketing. GA4 direct exige analytics ; LinkedIn et Meta directs exigent marketing. Les autres pages conservent leurs options précédentes.

Les événements sont envoyés uniquement après consentement analytics ou marketing. Chaque événement contient `consent_analytics` et `consent_marketing`, à utiliser pour conditionner les destinations dans GTM. Aucun événement passé sans accord n’est rejoué ultérieurement. La page vue est émise lors du premier accord si nécessaire.

## Contrat dataLayer

| Événement | Déclencheur | Déduplication |
| --- | --- | --- |
| `ramadan_2027_page_view` | Consultation autorisée | Une fois par édition/session |
| `ramadan_2027_form_start` | Première interaction avec un champ | Une fois par édition/session |
| `ramadan_2027_lead` | Réponse API confirmant `leadSaved: true` | Une fois par lead/session |
| `ramadan_2027_download` | Déclenchement du téléchargement du PDF | Une fois par lead/session, même au retéléchargement |
| `ramadan_2027_callback_request` | Lead enregistré avec rappel explicitement demandé | Une fois par lead/session |
| `ramadan_2027_whatsapp_click` | Clic WhatsApp après téléchargement | Chaque clic |
| `ramadan_2027_meeting_click` | Clic sur l’échange stratégique | Chaque clic |
| `ramadan_2027_sample_view` | Slide visible dans la galerie ou agrandie | Une fois par aperçu/édition/session |
| `ramadan_2027_contact_click` | CTA commercial final | Chaque clic |

Propriétés communes : `campaign_id`, `document_version`, `page_path`, `consent_analytics`, `consent_marketing`. L’aperçu ajoute `sample_number`. Aucun nom, email, téléphone, société, secteur, identifiant de lead ou paramètre UTM n’est envoyé par ces événements. Les UTM restent dans le stockage des leads et les notifications internes.

Les marqueurs de session évitent les doublons après rafraîchissement. Ils ne constituent pas une identification persistante entre appareils ou nouvelles sessions. L’API déduplique durablement les retries d’une même soumission UUID.

## Configuration GTM à effectuer

1. Vérifier le conteneur existant et ses tags publiés, sans ajouter de deuxième script GTM/GA4/Insight Tag.
2. Créer les variables dataLayer ci-dessus.
3. Créer un déclencheur d’événement personnalisé pour chaque nom exact, ou une expression strictement limitée à ces neuf événements.
4. Pour GA4, utiliser la balise Google existante et ajouter la condition `consent_analytics = true` ainsi que la vérification de consentement `analytics_storage`. Mapper le nom de l’événement et les propriétés non personnelles. Marquer `ramadan_2027_lead` comme événement clé selon la convention du compte.
5. Pour les tags publicitaires, imposer `consent_marketing = true` et les contrôles de consentement appropriés. Vérifier aussi les tags existants qui se déclenchent sur toutes les pages : le code local ne peut pas certifier les réglages internes du conteneur publié.
6. Éviter toute collecte automatique de valeurs du formulaire, de données fournies par l’utilisateur ou de données personnelles via les URLs. Désactiver un éventuel suivi automatique de formulaire qui compterait déjà ce parcours.
7. Effectuer le contrôle Tag Assistant sur un environnement de recette avec refus, analytics seul, marketing seul, acceptation et retrait du consentement. Vérifier une seule conversion malgré rafraîchissement et retéléchargement.

Les [déclencheurs personnalisés GTM](https://support.google.com/tagmanager/answer/7679219?hl=fr) traitent les événements envoyés à dataLayer, y compris pour un formulaire asynchrone.

## Configuration LinkedIn Campaign Manager à effectuer

Créer une conversion de site Web basée sur un événement spécifique, correspondant au **lead enregistré**. Récupérer son Conversion ID et le Partner ID du compte, puis utiliser le dispositif Insight Tag existant via GTM, avec le déclencheur exact `ramadan_2027_lead` et le consentement marketing. Ne pas déclencher la conversion sur un simple clic de soumission, une visite ou un téléchargement répété.

Les identifiants réels sont à récupérer dans le compte ; aucun identifiant n’a été inventé. Ne pas activer un second Insight Tag si celui-ci est déjà géré par `PUBLIC_LINKEDIN_PARTNER_ID` ou par le conteneur. Vérifier l’unicité dans Tag Assistant. La liaison à la campagne et la publication des tags restent à effectuer par le gestionnaire publicitaire, après validation de la page.

Références officielles : [conversion événementielle avec GTM](https://www.linkedin.com/help/lms/answer/a417886), [récupération du Conversion ID](https://www.linkedin.com/help/lms/answer/a1481240).

Aucune campagne, audience, dépense, conversion externe ou configuration GTM publiée n’a été modifiée pendant le développement. La présence de balises dans le code n’équivaut pas à une conversion déjà configurée dans les comptes publicitaires.
