/**
 * North Star Heating & Cooling (DEMO) — AI Lead Triage Service
 * Google Form submission -> Claude classification -> tagged Slack alert
 *
 * Demo project. Fictional business. Built to showcase form -> sheet -> AI -> Slack integration.
 */

const express = require("express");

const app = express();
app.use(express.json({ limit: "100kb" }));

// ---- Boot-time config check: fail loudly, immediately ----
const REQUIRED_ENV = ["ANTHROPIC_API_KEY", "SLACK_WEBHOOK_URL", "SHARED_SECRET"];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error(`[BOOT ERROR] Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const { ANTHROPIC_API_KEY, SLACK_WEBHOOK_URL, SHARED_SECRET } = process.env;
const PORT = process.env.PORT || 3000;

const CATEGORY_META = {
  "URGENT": { emoji: "🚨", label: "URGENT" },
  "SALES LEAD": { emoji: "💰", label: "SALES LEAD" },
  "GENERAL": { emoji: "ℹ️", label: "GENERAL" },
};

// ---- Helpers ----

function formatSubmission(payload) {
  return Object.entries(payload)
    .filter(([, v]) => v !== undefined && String(v).trim() !== "")
    .map(([k, v]) => `${k}: ${String(v).trim()}`)
    .join("\n");
}

async function classifyWithClaude(submissionText) {
  const body = {
    model: "claude-haiku-4-5-20251001",
    max_tokens: 300,
    system:
      'You classify inbound contact-form submissions for an HVAC (heating and cooling) company. ' +
      'Respond with ONLY a JSON object, no markdown fences, exactly in the form ' +
      '{"category": "URGENT" | "SALES LEAD" | "GENERAL", "reason": "<one short sentence>"}. ' +
      'URGENT = active loss of heating or cooling, safety issues (gas smell, CO alarm), water leaking from equipment, ' +
      'vulnerable occupants (infants, elderly), or explicit emergency language. ' +
      'SALES LEAD = quotes, new installations, replacements, upgrades, or clear buying interest. ' +
      'GENERAL = maintenance bookings, questions, and everything else. ' +
      'If in doubt between URGENT and anything else, choose URGENT.',
    messages: [{ role: "user", content: submissionText }],
  };

  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Anthropic API ${resp.status}: ${errText}`);
  }

  const data = await resp.json();
  const text = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  const clean = text.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(clean);

  if (!CATEGORY_META[parsed.category]) {
    throw new Error(`Unexpected category from model: ${parsed.category}`);
  }
  return { category: parsed.category, reason: parsed.reason || "" };
}

async function postToSlack(text) {
  const resp = await fetch(SLACK_WEBHOOK_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Slack webhook ${resp.status}: ${errText}`);
  }
}

// ---- Routes ----

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "hvac-ai-lead-alerts" });
});

app.post("/webhook", async (req, res) => {
  const receivedAt = new Date().toISOString();

  // Reject anything that doesn't carry our shared secret
  if (req.get("x-shared-secret") !== SHARED_SECRET) {
    console.warn(`[AUTH] Rejected request with bad/missing secret at ${receivedAt}`);
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }

  const payload = req.body || {};
  const submissionText = formatSubmission(payload);
  if (!submissionText) {
    console.warn("[WEBHOOK] Empty submission payload received");
    return res.status(400).json({ ok: false, error: "empty payload" });
  }

  console.log(`[WEBHOOK] New submission at ${receivedAt}:\n${submissionText}`);

  // Classify — with a safe fallback so a lead is NEVER dropped
  let classification;
  try {
    classification = await classifyWithClaude(submissionText);
    console.log(`[CLASSIFY] ${classification.category} — ${classification.reason}`);
  } catch (err) {
    console.error(`[CLASSIFY ERROR] Falling back to GENERAL. Details: ${err.message}`);
    classification = {
      category: "GENERAL",
      reason: "Auto-fallback: AI classification unavailable — please review manually.",
    };
  }

  const meta = CATEGORY_META[classification.category];
  const slackText =
    `${meta.emoji} *${meta.label}* — new website lead\n` +
    `_${classification.reason}_\n\n` +
    submissionText
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n");

  try {
    await postToSlack(slackText);
    console.log("[SLACK] Alert posted successfully");
    return res.json({ ok: true, category: classification.category });
  } catch (err) {
    console.error(`[SLACK ERROR] ${err.message}`);
    return res.status(502).json({ ok: false, error: "slack post failed" });
  }
});

// Catch-all error handler
app.use((err, _req, res, _next) => {
  console.error(`[UNHANDLED ERROR] ${err.stack || err.message}`);
  res.status(500).json({ ok: false, error: "internal error" });
});

app.listen(PORT, () => {
  console.log(`[BOOT] hvac-ai-lead-alerts listening on port ${PORT}`);
});
