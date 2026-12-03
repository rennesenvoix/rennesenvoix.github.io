# Inscription à la newsletter — configuration manuelle

## Ce qui est déjà préparé

- Le formulaire compact est intégré au pied de page de toutes les pages.
- Il ne comporte qu’un champ visible : l’adresse e-mail, et un bouton.
- Le formulaire envoie par POST uniquement `email` et le champ technique honeypot `website` à la Web App Apps Script.
- `src/config/newsletter.ts` contient l’emplacement de l’URL publique. Elle est vide tant que la Web App n’est pas déployée.
- `docs/newsletter-apps-script.gs` contient le code Apps Script avec des paramètres encore factices.
- Aucun identifiant de feuille, URL réelle, jeton ou clé n’est présent dans le dépôt.

## Informations nécessaires avant mise en service

1. L’URL de déploiement de la Web App Apps Script, qui se termine normalement par `/exec`.
2. L’ID du Google Sheet (la partie entre `/d/` et `/edit` dans son URL).
3. Le nom exact de l’onglet de destination.

Ne publiez pas de données de test réelles pendant cette configuration.

## Préparer le Google Sheet et Apps Script

1. Créez ou choisissez un Google Sheet. Gardez son partage restreint à vous et aux personnes de l’association qui doivent gérer les inscriptions. Ne rendez pas la feuille publique.
2. Créez un onglet et notez son nom exact. La première ligne peut être vide : le script y créera les colonnes `email` et `subscribed_at`.
3. Depuis `script.google.com`, créez un projet Apps Script et copiez le contenu de `docs/newsletter-apps-script.gs` dans `Code.gs`.
4. Remplacez `SPREADSHEET_ID` et `SHEET_NAME` en haut du script par les valeurs de votre feuille et de l’onglet.
5. Dans l’éditeur Apps Script, choisissez `authorizeNewsletterSheetAccess` et cliquez sur **Exécuter**. Examinez et acceptez l’autorisation d’accès à la feuille sous votre propre compte. Cette fonction ne lit ni n’affiche les inscriptions.
6. Dans **Déployer → Nouveau déploiement**, choisissez **Application Web**. Réglez **Exécuter en tant que** sur votre compte et **Qui a accès** sur **Tout le monde** afin que les visiteurs du site puissent envoyer le formulaire sans compte Google.
7. Copiez l’URL `/exec` affichée par le déploiement dans `src/config/newsletter.ts` :

   ```ts
   export const NEWSLETTER_APPS_SCRIPT_URL = "COLLER_ICI_L_URL_WEB_APP_EXEC";
   ```

   L’URL est publique dans le JavaScript compilé. Elle identifie le point d’entrée, mais n’est pas une clé secrète.
8. Après configuration, le site devra être publié par le processus GitHub Pages existant. Cette étape n’a pas été effectuée par Codex.

Si l’option **Tout le monde** n’est pas proposée, une règle Google Workspace peut interdire l’accès anonyme. Dans ce cas, le formulaire public ne pourra pas utiliser cette Web App sans modifier la politique du compte ou choisir un autre service.

## Fonctionnement et limites

- Le navigateur utilise un POST HTML vers une iframe cachée pour éviter une requête `fetch` cross-origin. La réponse Apps Script transmet seulement un état générique de succès ou d’échec avec `postMessage` ; elle ne retourne jamais le contenu de la feuille.
- Apps Script valide et normalise l’adresse, utilise un verrou pour éviter les doublons concurrents, ignore silencieusement le honeypot et traite une adresse déjà présente comme un succès.
- Aucun appel `console`, `Logger` ou `console.log` ne contient l’adresse ou les champs du formulaire.
- Le honeypot filtre les robots simples mais ne peut pas empêcher un spammeur déterminé de poster directement à l’URL publique. Si le volume de spam devient problématique, il faudra ajouter une limitation de débit ou un CAPTCHA côté serveur (avec sa configuration et son information de confidentialité).
- La désinscription n’est pas automatisée par ce script : pour l’instant, il faut supprimer manuellement la ligne concernée dans le Sheet à la demande.
- L’autorisation d’iframe (`ALLOWALL`) ne s’applique qu’à la page de réponse générique, qui n’expose aucun contenu de la feuille.
- La note du formulaire et cette page de confidentialité ne suffisent pas à elles seules à établir la conformité RGPD. Vérifiez notamment le partage du Sheet, la durée de conservation et le traitement des demandes de désinscription.
