# AI Lead Triage — Form → Sheet → Tagged Slack Alert

**Demo project.** Built for a fictional Toronto HVAC company ("North Star Heating & Cooling") to show how a small service business can have website leads classified by AI and posted to Slack, without someone watching an inbox.

**Status:** the demo is not currently deployed. This repository holds the code; to try it, run your own copy (see [Setup](#setup)).

## What it does

When a customer fills out the contact form, the team's Slack channel gets a message tagged:

- 🚨 **URGENT** — no heat/AC, gas smell, water leak, vulnerable occupants
- 💰 **SALES LEAD** — quote requests, new installs, replacements
- ℹ️ **GENERAL** — maintenance bookings, questions, everything else

Each alert includes a one-line reason from the AI and the full submission, quoted.

## How it works

```mermaid
flowchart LR
    A[Google Form] --> B[Google Sheet]
    B -- Apps Script webhook<br>(on submit, not polling) --> C[Node.js service]
    C -- classify --> D[Claude Haiku]
    C -- tagged alert --> E[Slack channel]
```

1. Google Form feeds its linked Sheet natively.
2. A short Apps Script runs **on form submit** (a webhook, not polling) and POSTs the submission to this service with a shared-secret header.
3. The service verifies the secret, asks Claude Haiku to classify the lead, and posts a formatted alert via a Slack incoming webhook.

## Error handling

- **If the AI call fails:** when the Claude request returns an error or an unusable answer, the service still tries to post the alert, tagged GENERAL with a "review manually" note.
- **Auth on the webhook:** requests without the shared secret are rejected (401) and logged.
- **Boot-time config check:** the service refuses to start if a required environment variable is missing.
- **Logging:** submissions, classifications, Slack results and errors are written to the console. The logs include the full text of each submission.
- **Secrets stay out of the repo:** the service reads its secrets from environment variables. The Apps Script copy of the shared secret is pasted into the script editor, not committed.

## Known limitations

- **An alert can be missed.** If the Slack post fails, the service logs the error and returns a 502, and nothing retries it. The same is true if the Apps Script can't reach the service. The submission stays in the Google Sheet, but no one is notified.
- **No timeout on the AI call.** A slow Claude response delays the alert.
- **No automated tests.**
- **Speed and running cost have not been measured.** Each lead makes one Claude Haiku request, capped at 300 output tokens.

## Setup

Requires Node.js 18 or later.

1. Set the environment variables:

   | Variable | Purpose |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | Claude API key |
   | `SLACK_WEBHOOK_URL` | Slack incoming webhook for the alert channel |
   | `SHARED_SECRET` | Any long random string; must match the one in the Apps Script |
   | `PORT` | Optional, defaults to 3000 |

2. Run `npm install`, then `npm start`. `GET /health` confirms the service is up.
3. Host the service somewhere Google can reach it. It was built with Railway in mind.
4. In the form's linked Google Sheet, open Extensions → Apps Script, paste in `apps-script.gs`, and fill in the service URL and shared secret.
5. Add an installable trigger for `onFormSubmit` (From spreadsheet → On form submit).

## Stack

Node.js (Express) · Anthropic Claude Haiku · Google Forms/Sheets + Apps Script · Slack Incoming Webhooks · Railway (intended host)
