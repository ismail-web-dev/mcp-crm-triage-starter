# MCP CRM Triage Starter

Lightweight **Model Context Protocol (MCP)** starter server in Node.js and TypeScript for B2B CRM lead qualification, context summarization, and human-in-the-loop follow-up drafting.

Built by **Rao Ismail** | [ismailspace.cloud](https://ismailspace.cloud)

## Problem Solved for B2B Agencies & SaaS Ops

B2B agencies and RevOps teams lose hours every week copying inbound lead notes between forms, Slack, and CRMs like HubSpot or GoHighLevel. Brittle webhook chains break silently when fields change, and unguarded AI bots risk sending off-brand replies.

This starter demonstrates a clean, typed MCP pattern where AI assistants read structured CRM state, score leads deterministically, and queue follow-up drafts for human approval.

## Architecture

```text
MCP Client (Claude / Cursor / Custom Agent)
   │  stdio (JSON-RPC)
   ▼
mcp-crm-triage-starter (src/index.ts)
   ├── qualify_lead             -> Deterministic scoring + tier routing
   ├── summarize_lead_context   -> Structured signals + handoff readiness
   └── draft_crm_followup       -> Queues draft for human review (no auto-send)
   │
   ▼
CRM Adapter (src/crm-adapter.ts)
   ├── mock mode (default, zero secrets)
   └── REST adapter via CRM_API_BASE_URL + CRM_API_TOKEN
```

## Example Agency Workflow (HubSpot / GoHighLevel)

- **Trigger:** An inbound form submission or email inquiry lands in your agency intake queue (HubSpot form or GoHighLevel webhook).
- **MCP Tool Call (`qualify_lead`):** The agent calls `qualify_lead` with the lead ID to score intent, budget signals, and company fit against `MIN_QUALIFIED_SCORE`.
- **Context Summary (`summarize_lead_context`):** For qualified leads, the agent pulls recent notes and produces a concise handoff brief for the account owner.
- **Draft Generation (`draft_crm_followup`):** Instead of auto-sending, the agent queues a tailored follow-up draft with a deterministic status payload.
- **Human Approval:** A team member reviews the Slack/inbox summary and clicks approve before any external email or SMS goes out.
- **CRM Update:** Once approved, the CRM adapter logs the note and moves the HubSpot or GoHighLevel deal stage cleanly with full auditability.

## Quick Start

```bash
git clone https://github.com/ismail-web-dev/mcp-crm-triage-starter.git
cd mcp-crm-triage-starter
npm install
npm run build
```

Run the MCP server over `stdio`:

```bash
npm start
```

## Environment Variables

Copy `.env.example` to `.env` if connecting a live CRM endpoint. By default, the server runs in safe `mock` mode with sample leads (`lead-101`, `lead-102`) and zero external credentials.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `CRM_PROVIDER` | `mock` | Adapter mode (`mock`, `hubspot`, or `gohighlevel`) |
| `CRM_API_BASE_URL` | `https://api.example-crm.local/v1` | Base URL for live CRM REST endpoint |
| `CRM_API_TOKEN` | _(empty)_ | Bearer token for live CRM requests |
| `MIN_QUALIFIED_SCORE` | `70` | Minimum score required to mark a lead qualified |

## Security & Human-Approval Guardrails

- **Read/Write Scoping:** Separate read-only triage tools (`qualify_lead`, `summarize_lead_context`) from write-capable operations, restricting CRM adapter tokens to the minimum required scopes.
- **Human Approval Before CRM Mutations:** `draft_crm_followup` queues drafts for explicit human review rather than auto-sending messages or mutating live deal stages without approval.
- **Idempotency Keys:** Attach deterministic idempotency keys (for example, derived from `leadId` and action type) to CRM write requests so retries never create duplicate notes or follow-ups.
- **Secret Redaction:** Keep `CRM_API_TOKEN` and `.env` credentials out of logs, tool responses, and error payloads; default to `mock` mode when no live token is configured.
- **Input & Payload Validation:** Validate tool arguments and sanitize outbound CRM payloads with typed schemas before dispatching any external REST call.

## License

MIT
