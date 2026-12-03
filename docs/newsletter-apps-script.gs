/**
 * Web App Google Apps Script pour les inscriptions à la newsletter Rennes en Voix.
 * Remplacer les deux valeurs ci-dessous dans l’éditeur Apps Script.
 * Ne jamais ajouter de données réelles d’abonnés à ce fichier.
 */
const NEWSLETTER_CONFIG = Object.freeze({
  SPREADSHEET_ID: "REMPLACER_PAR_ID_DU_GOOGLE_SHEET",
  SHEET_NAME: "REMPLACER_PAR_NOM_D_ONGLET",
});

const EMAIL_HEADER = "email";
const SUBSCRIBED_AT_HEADER = "subscribed_at";
const RESPONSE_MESSAGE_TYPE = "rennes-en-voix-newsletter-result";

/** Répond sans exposer de données lorsque l’URL est visitée directement. */
function doGet() {
  return HtmlService.createHtmlOutput("Point d’inscription à la newsletter actif.");
}

/** Traite les champs du formulaire HTML : email et honeypot website uniquement. */
function doPost(event) {
  const parameters = event && event.parameter ? event.parameter : {};

  // Répond comme pour un succès aux robots qui remplissent le honeypot, sans écrire la feuille.
  if (String(parameters.website || "").trim() !== "") {
    return createResponse_("success");
  }

  const email = normalizeEmail_(parameters.email);
  if (!isValidEmail_(email)) {
    return createResponse_("error");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return createResponse_("error");
  }

  try {
    const sheet = getNewsletterSheet_();
    const columns = getColumns_(sheet);
    const lastRow = sheet.getLastRow();

    if (lastRow >= 2) {
      const existingEmails = sheet
        .getRange(2, columns.email + 1, lastRow - 1, 1)
        .getDisplayValues()
        .flat()
        .map(normalizeEmail_);

      // Une adresse déjà inscrite reçoit la même réponse générique qu’une nouvelle inscription.
      if (existingEmails.includes(email)) {
        return createResponse_("success");
      }
    }

    const nextRow = sheet.getLastRow() + 1;
    const emailCell = sheet.getRange(nextRow, columns.email + 1);
    emailCell.setNumberFormat("@");
    // L’apostrophe force le stockage en texte, sans changer l’affichage de l’adresse dans Sheets.
    emailCell.setValue("'" + email);

    if (columns.subscribedAt !== -1) {
      sheet.getRange(nextRow, columns.subscribedAt + 1).setValue(new Date());
    }

    return createResponse_("success");
  } catch (_error) {
    // Ne jamais écrire l’adresse e-mail ni les paramètres de la requête dans les journaux.
    return createResponse_("error");
  } finally {
    lock.releaseLock();
  }
}

/** À exécuter manuellement une fois dans l’éditeur pour autoriser l’accès à la feuille. */
function authorizeNewsletterSheetAccess() {
  const sheet = getNewsletterSheet_();
  if (!sheet) throw new Error("Onglet introuvable. Vérifiez le nom configuré.");
  return "Accès à la feuille autorisé.";
}

function getNewsletterSheet_() {
  if (
    !NEWSLETTER_CONFIG.SPREADSHEET_ID ||
    NEWSLETTER_CONFIG.SPREADSHEET_ID.indexOf("REMPLACER_") === 0 ||
    !NEWSLETTER_CONFIG.SHEET_NAME ||
    NEWSLETTER_CONFIG.SHEET_NAME.indexOf("REMPLACER_") === 0
  ) {
    throw new Error("Configuration de la feuille manquante.");
  }

  const spreadsheet = SpreadsheetApp.openById(NEWSLETTER_CONFIG.SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(NEWSLETTER_CONFIG.SHEET_NAME);
  if (!sheet) throw new Error("Onglet introuvable.");
  return sheet;
}

function getColumns_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 2).setValues([[EMAIL_HEADER, SUBSCRIBED_AT_HEADER]]);
  }

  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getDisplayValues()[0]
    .map((header) => String(header).trim().toLowerCase());
  const email = headers.indexOf(EMAIL_HEADER);
  const subscribedAt = headers.indexOf(SUBSCRIBED_AT_HEADER);

  if (email === -1) throw new Error("La colonne email est absente.");
  return { email, subscribedAt };
}

function normalizeEmail_(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail_(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Retourne uniquement un résultat fixe, jamais la feuille ni l’adresse reçue. */
function createResponse_(status) {
  const payload = JSON.stringify({
    type: RESPONSE_MESSAGE_TYPE,
    status: status === "success" ? "success" : "error",
  });
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Inscription newsletter</title></head><body><script>window.parent.postMessage(${payload}, "*");</script></body></html>`;

  // Nécessaire pour que la réponse générique fonctionne dans l’iframe cachée du site.
  // Cette page ne contient aucune donnée sensible ni action ; elle ne lit jamais la feuille.
  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
