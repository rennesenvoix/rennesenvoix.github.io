/**
 * Notifications séparées pour les nouvelles inscriptions à Rennes en Voix.
 * À coller dans un nouveau projet Apps Script lié au Google Sheet.
 */
const NEWSLETTER_NOTIFICATION_CONFIG = Object.freeze({
  SPREADSHEET_ID: "REMPLACER_PAR_ID_DU_GOOGLE_SHEET",
  SHEET_NAME: "REMPLACER_PAR_NOM_D_ONGLET",
  RECIPIENT_EMAIL: "REMPLACER_PAR_VOTRE_ADRESSE_EMAIL",

  // Alertes individuelles pour les 3 premières inscriptions, puis toutes les 5 suivantes.
  INITIAL_SIGNUPS_NOTIFY_EACH: 3,
  NOTIFY_EVERY_ADDITIONAL: 5,
  CHECK_EVERY_WEEKS: 1,

  // Désactivé par défaut : les adresses restent dans le Sheet, pas dans la boîte mail.
  INCLUDE_SUBSCRIBER_EMAILS: false,
});

const NOTIFICATION_STATE_KEYS = Object.freeze({
  LAST_SCANNED_ROW: "newsletter_milestone_last_scanned_row",
  SIGNUP_COUNT: "newsletter_milestone_signup_count",
  PENDING_NOTIFICATIONS: "newsletter_milestone_pending_notifications",
});

/** À exécuter manuellement une fois pour demander les autorisations nécessaires. */
function authorizeNewsletterNotifications() {
  getNotificationSheet_();
  MailApp.getRemainingDailyQuota();
  return "Autorisations Google Sheets et envoi de courriels accordées.";
}

/**
 * À exécuter manuellement une fois après configuration.
 * Ignore les lignes déjà présentes et installe un contrôle périodique.
 */
function setupNewsletterNotificationTrigger() {
  validateNotificationConfig_();
  const sheet = getNotificationSheet_();
  getNotificationColumns_(sheet);
  const properties = PropertiesService.getScriptProperties();

  if (properties.getProperty(NOTIFICATION_STATE_KEYS.LAST_SCANNED_ROW) === null) {
    properties.setProperty(
      NOTIFICATION_STATE_KEYS.LAST_SCANNED_ROW,
      String(sheet.getLastRow()),
    );
    properties.setProperty(NOTIFICATION_STATE_KEYS.SIGNUP_COUNT, "0");
    properties.setProperty(NOTIFICATION_STATE_KEYS.PENDING_NOTIFICATIONS, "[]");
  }

  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === "checkNewsletterNotifications")
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));

  ScriptApp.newTrigger("checkNewsletterNotifications")
    .timeBased()
    .everyWeeks(NEWSLETTER_NOTIFICATION_CONFIG.CHECK_EVERY_WEEKS)
    .create();

  return "Surveillance des nouvelles inscriptions activée.";
}

/** Appelée automatiquement par le déclencheur temporel. */
function checkNewsletterNotifications() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;

  try {
    validateNotificationConfig_();
    const sheet = getNotificationSheet_();
    const columns = getNotificationColumns_(sheet);
    const properties = PropertiesService.getScriptProperties();
    const cursorValue = properties.getProperty(NOTIFICATION_STATE_KEYS.LAST_SCANNED_ROW);

    // Première exécution sans installation préalable : ne pas notifier l’historique.
    if (cursorValue === null) {
      properties.setProperty(NOTIFICATION_STATE_KEYS.LAST_SCANNED_ROW, String(sheet.getLastRow()));
      properties.setProperty(NOTIFICATION_STATE_KEYS.SIGNUP_COUNT, "0");
      properties.setProperty(NOTIFICATION_STATE_KEYS.PENDING_NOTIFICATIONS, "[]");
      return;
    }

    let lastScannedRow = Number(cursorValue);
    let signupCount = Number(properties.getProperty(NOTIFICATION_STATE_KEYS.SIGNUP_COUNT) || "0");
    let pendingNotifications = JSON.parse(
      properties.getProperty(NOTIFICATION_STATE_KEYS.PENDING_NOTIFICATIONS) || "[]",
    );
    const lastRow = sheet.getLastRow();

    if (lastRow > lastScannedRow) {
      const startRow = lastScannedRow + 1;
      const newRows = sheet
        .getRange(startRow, columns.email + 1, lastRow - lastScannedRow, 1)
        .getDisplayValues();

      newRows.forEach(([email], index) => {
        if (!String(email || "").trim()) return;
        signupCount += 1;
        if (shouldNotifyForSignupCount_(signupCount)) {
          pendingNotifications.push({ signupCount, rowNumber: startRow + index });
        }
      });

      lastScannedRow = lastRow;
      properties.setProperty(NOTIFICATION_STATE_KEYS.LAST_SCANNED_ROW, String(lastScannedRow));
      properties.setProperty(NOTIFICATION_STATE_KEYS.SIGNUP_COUNT, String(signupCount));
      properties.setProperty(
        NOTIFICATION_STATE_KEYS.PENDING_NOTIFICATIONS,
        JSON.stringify(pendingNotifications),
      );
    }

    while (pendingNotifications.length > 0) {
      const notification = pendingNotifications[0];
      const report = buildNotificationReport_(
        sheet,
        columns,
        notification.signupCount,
        notification.rowNumber,
      );
      MailApp.sendEmail(
        NEWSLETTER_NOTIFICATION_CONFIG.RECIPIENT_EMAIL,
        buildNotificationSubject_(notification.signupCount),
        report,
      );

      // Si l’envoi échoue, cette notification reste en attente pour la prochaine exécution.
      pendingNotifications = pendingNotifications.slice(1);
      properties.setProperty(
        NOTIFICATION_STATE_KEYS.PENDING_NOTIFICATIONS,
        JSON.stringify(pendingNotifications),
      );
    }
  } finally {
    lock.releaseLock();
  }
}

function getNotificationSheet_() {
  const config = NEWSLETTER_NOTIFICATION_CONFIG;
  if (
    !config.SPREADSHEET_ID ||
    config.SPREADSHEET_ID.indexOf("REMPLACER_") === 0 ||
    !config.SHEET_NAME ||
    config.SHEET_NAME.indexOf("REMPLACER_") === 0
  ) {
    throw new Error("Configurez l’ID du Google Sheet et le nom de l’onglet.");
  }

  const spreadsheet = SpreadsheetApp.openById(config.SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(config.SHEET_NAME);
  if (!sheet) throw new Error("Onglet configuré introuvable.");
  return sheet;
}

function getNotificationColumns_(sheet) {
  const lastColumn = sheet.getLastColumn();
  if (lastColumn < 1) throw new Error("La feuille ne contient pas de ligne d’en-têtes.");

  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getDisplayValues()[0]
    .map((header) => String(header).trim().toLowerCase());
  const email = headers.indexOf("email");
  if (email === -1) throw new Error("La colonne email est introuvable.");

  return {
    email,
    subscribedAt: headers.indexOf("subscribed_at"),
    utmSource: headers.indexOf("utm_source"),
    utmMedium: headers.indexOf("utm_medium"),
    utmCampaign: headers.indexOf("utm_campaign"),
  };
}

function buildNotificationReport_(sheet, columns, signupCount, rowNumber) {
  const includeEmails = NEWSLETTER_NOTIFICATION_CONFIG.INCLUDE_SUBSCRIBER_EMAILS;
  const values = sheet.getRange(rowNumber, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const details = [];
  const email = valueAt_(values, columns.email);
  const subscribedAt = valueAt_(values, columns.subscribedAt);
  const source = valueAt_(values, columns.utmSource);
  const medium = valueAt_(values, columns.utmMedium);
  const campaign = valueAt_(values, columns.utmCampaign);

  if (includeEmails && email) details.push(`Adresse : ${email}`);
  if (subscribedAt) details.push(`Inscription : ${subscribedAt}`);
  if (source) details.push(`Source : ${source}`);
  if (medium) details.push(`Support : ${medium}`);
  if (campaign) details.push(`Campagne : ${campaign}`);

  const lines = [
    `La ${formatSignupOrdinal_(signupCount)} inscription à la newsletter Rennes en Voix a été enregistrée.`,
    "",
    details.join(" — ") || "Nouvelle inscription",
  ];

  if (!includeEmails) {
    lines.push("", "Les adresses restent dans le Google Sheet et ne sont pas incluses dans cette notification.");
  }
  return lines.join("\n");
}

function valueAt_(row, index) {
  return index < 0 ? "" : String(row[index] || "").trim();
}

function buildNotificationSubject_(signupCount) {
  return `Inscription n°${signupCount} à la newsletter — Rennes en Voix`;
}

function formatSignupOrdinal_(signupCount) {
  return signupCount === 1 ? "1re" : `${signupCount}e`;
}

function shouldNotifyForSignupCount_(signupCount) {
  const initialCount = NEWSLETTER_NOTIFICATION_CONFIG.INITIAL_SIGNUPS_NOTIFY_EACH;
  const interval = NEWSLETTER_NOTIFICATION_CONFIG.NOTIFY_EVERY_ADDITIONAL;
  return signupCount <= initialCount || (signupCount - initialCount) % interval === 0;
}

function validateNotificationConfig_() {
  const config = NEWSLETTER_NOTIFICATION_CONFIG;
  if (!config.RECIPIENT_EMAIL || config.RECIPIENT_EMAIL.indexOf("REMPLACER_") === 0) {
    throw new Error("Configurez l’adresse qui recevra les notifications.");
  }
  if (!Number.isInteger(config.INITIAL_SIGNUPS_NOTIFY_EACH) || config.INITIAL_SIGNUPS_NOTIFY_EACH < 1) {
    throw new Error("INITIAL_SIGNUPS_NOTIFY_EACH doit être un entier positif.");
  }
  if (!Number.isInteger(config.NOTIFY_EVERY_ADDITIONAL) || config.NOTIFY_EVERY_ADDITIONAL < 1) {
    throw new Error("NOTIFY_EVERY_ADDITIONAL doit être un entier positif.");
  }
  if (!Number.isInteger(config.CHECK_EVERY_WEEKS) || config.CHECK_EVERY_WEEKS < 1) {
    throw new Error("CHECK_EVERY_WEEKS doit être un entier positif.");
  }
}
