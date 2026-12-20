const HEADERS = ['created_at','email','beta','page','path','utm_source','utm_medium','utm_campaign','utm_content','utm_term','ttclid','referrer'];

function response_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return response_({ok: true, service: 'casefold-waitlist'});
}

function cell_(value) {
  const s = String(value == null ? '' : value).slice(0, 200);
  return /^[\s\u200B\uFEFF]*[=+@-]|^[\t\r\n]/.test(s) ? "'" + s : s;
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return response_({ok: true, ignored: true});

  const email = String(p.email || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response_({ok: false, error: 'invalid_email'});
  }

  let lock;
  let acquired = false;
  try {
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    acquired = true;
    const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    if (!id) throw new Error('Missing SHEET_ID');
    const book = SpreadsheetApp.openById(id);
    const sheet = book.getSheetByName('signups') || book.insertSheet('signups');
    const last = sheet.getLastRow();
    if (last === 0) sheet.appendRow(HEADERS);
    if (last > 1 && sheet.getRange(2, 2, last - 1, 1).getDisplayValues()
      .some(row => row[0].trim().toLowerCase() === email)) {
      return response_({ok: true, duplicate: true});
    }

    // Do not truncate valid addresses. Escape a leading spreadsheet formula marker.
    const safeEmail = /^[=+@-]/.test(email) ? "'" + email : email;
    const page = p.page === 'caregiver' ? 'caregiver' : 'chronic';
    const path = page === 'caregiver' ? '/c/' : '/';
    const beta = /^(true|on|1)$/i.test(String(p.beta || ''));
    // Store only the referring origin, never paths or query data from another site.
    const ref = (/^https?:\/\/[^/?#\s]+/i.exec(String(p.referrer || '')) || [''])[0];
    sheet.appendRow([new Date().toISOString(), safeEmail, beta, page, path,
      ...HEADERS.slice(5, 11).map(name => cell_(p[name])), cell_(ref)]);
    SpreadsheetApp.flush();
  } catch (_) {
    return response_({ok: false, error: 'server'});
  } finally {
    if (acquired) lock.releaseLock();
  }

  try {
    const recipient = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
    if (recipient) {
      MailApp.sendEmail(recipient, 'New CaseFold waitlist signup',
        'A new signup was added to the CaseFold waitlist.');
    }
  } catch (error) {
    // The signup is already stored. A mail delivery error must not undo it.
    console.error('CaseFold signup notification failed', error);
  }
  return response_({ok: true});
}
