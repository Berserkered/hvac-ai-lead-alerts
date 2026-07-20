# AI Lead Triage — Form → Sheet → Tagged Slack Alert

**Demo project.** Built for a fictional Toronto HVAC company ("North Star Heating & Cooling") to show how a small service business can have every website lead classified by AI and posted to Slack within seconds — no one watching an inbox.

## What it does

A customer fills out the contact form. Within seconds, the team's Slack channel gets a message tagged:

- 🚨 **URGENT** — no heat/AC, gas smell, water leak, vulnerable occupants
- 💰 **SALES LEAD** — quote requests, new installs, replacements
- ℹ️ **GENERAL** — maintenance bookings, questions, everything else

Each alert includes a one-line AI reason and the full submission, quoted.

## How it works

```mermaid
flowchart LR
    A[Google Form] --> B[Google Sheet]
    B -- Apps Script webhook<br>(instant, not polling) --> C[Node.js service on Railway]
    C -- classify --> D[Claude Haiku]
    C -- tagged alert --> E[Slack channel]
```

1. Google Form feeds its linked Sheet natively.
2. A 30-line Apps Script fires **on form submit** (webhook, not polling — instant delivery) and POSTs the submission to this service with a shared-secret header.
3. The service verifies the secret, asks Claude Haiku to classify the lead, and posts a formatted alert via a Slack incoming webhook.

## Built-in reliability

- **No lead is ever dropped:** if the AI call fails for any reason, the alert still posts, tagged GENERAL with a "review manually" note.
- **Auth on the webhook:** requests without the shared secret are rejected (401) and logged.
- **Boot-time config check:** the service refuses to start with missing environment variables instead of failing silently later.
- **Structured logging** on every request, classification, and Slack post — visible in Railway logs.
- **Secrets in environment variables only** — nothing sensitive in this repo (see `.env.example`).

## Stack

Node.js (Express) · Anthropic Claude Haiku · Google Forms/Sheets + Apps Script · Slack Incoming Webhooks · Railway

## Running cost

Claude Haiku classification costs a fraction of a cent per lead — a few hundred leads per month runs well under $1, plus ~$5/mo hosting.
