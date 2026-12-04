# Notifications des nouvelles inscriptions

Le script séparé `newsletter-notifications.gs` surveille le Google Sheet et envoie un courriel récapitulatif à l’association. Il n’envoie pas de message aux personnes inscrites et ne change pas le fonctionnement du formulaire.

## Installation

1. Ouvrez le Google Sheet des inscriptions, puis **Extensions → Apps Script** pour créer un projet lié à cette feuille.
2. Copiez le contenu de `docs/newsletter-notifications.gs` dans `Code.gs`.
3. En haut du script, renseignez `SPREADSHEET_ID`, `SHEET_NAME` et `RECIPIENT_EMAIL`. Gardez le Sheet privé. Ne placez pas ces paramètres dans le dépôt du site.
4. Laissez `INITIAL_SIGNUPS_NOTIFY_EACH` à `3` et `NOTIFY_EVERY_ADDITIONAL` à `5` pour recevoir une alerte aux inscriptions nº 1, 2 et 3, puis nº 8, 13, 18, etc. Ces seuils sont modifiables dans la configuration.
5. Laissez `CHECK_EVERY_WEEKS` à `1` pour une vérification hebdomadaire.
6. Dans l’éditeur, exécutez `authorizeNewsletterNotifications` et accordez les accès Google Sheets et envoi de courriels demandés.
7. Exécutez `setupNewsletterNotificationTrigger` une fois. Le script établit son point de départ à la dernière ligne existante, puis installe le déclencheur hebdomadaire. Les inscriptions déjà présentes ne déclenchent pas de notification.

Le déclencheur s’exécute sous le compte qui l’a créé. Comme le contrôle ne se fait qu’une fois par semaine, les notifications ne sont pas immédiates : les seuils atteints pendant la semaine sont signalés au prochain passage. Si plusieurs seuils sont franchis, un courriel distinct est envoyé pour chacun. Les déclencheurs Apps Script sont temporels et leur heure exacte peut varier ([documentation Google](https://developers.google.com/apps-script/guides/triggers/installable)).

## Réglages du courriel

Par défaut, le courriel contient le nombre d’inscriptions, leur date/heure et les UTM disponibles, mais pas les adresses des personnes inscrites. Pour inclure les adresses, passez `INCLUDE_SUBSCRIBER_EMAILS` à `true` ; elles seront alors copiées dans la boîte mail configurée.

Le comptage commence à zéro à l’installation et concerne seulement les nouvelles inscriptions ensuite. Par exemple, si 8 personnes s’inscrivent pendant la première semaine, les alertes pour les nº 1, 2, 3 et 8 partent ensemble au contrôle hebdomadaire.

Pour arrêter les notifications, ouvrez **Apps Script → Déclencheurs** et supprimez le déclencheur `checkNewsletterNotifications`. Pour changer les seuils ou la fréquence hebdomadaire, modifiez les constantes correspondantes, enregistrez, puis relancez `setupNewsletterNotificationTrigger`.

Le script utilise Google Sheets et `MailApp`. Google impose des quotas d’envoi qui dépendent du compte ; la notification peut échouer si ces quotas sont atteints ([documentation des quotas](https://developers.google.com/apps-script/guides/services/quotas)). Les alertes restent en attente et seront réessayées au prochain passage. Évitez de trier ou supprimer des lignes pendant qu’une alerte est en attente.

Si `INCLUDE_SUBSCRIBER_EMAILS` est activé, mettez aussi à jour la politique de confidentialité pour l’indiquer.
