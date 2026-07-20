/**
 * Paste this into the Google Sheet's Apps Script editor (Extensions -> Apps Script).
 * Fires the instant a form submission lands in the Sheet and pings our Railway service.
 *
 * FILL IN THE TWO VALUES BELOW before saving.
 */

var WEBHOOK_URL = "PASTE_YOUR_RAILWAY_URL_HERE/webhook"; // e.g. https://hvac-ai-lead-alerts-production.up.railway.app/webhook
var SHARED_SECRET = "PASTE_THE_SAME_SECRET_AS_RAILWAY_HERE";

function onFormSubmit(e) {
  try {
    var values = e.namedValues; // { "Question title": ["answer"], ... }
    var payload = {};
    for (var key in values) {
      payload[key] = values[key][0];
    }

    var options = {
      method: "post",
      contentType: "application/json",
      headers: { "x-shared-secret": SHARED_SECRET },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    var resp = UrlFetchApp.fetch(WEBHOOK_URL, options);
    console.log("Webhook response: " + resp.getResponseCode() + " " + resp.getContentText());
  } catch (err) {
    console.error("onFormSubmit failed: " + err);
  }
}
