export interface LeadRecord {
  id: string;
  name: string;
  company: string;
  email: string;
  source: string;
  monthlyBudgetUsd: number;
  teamSize: number;
  notes: string[];
  lastActivityIso: string;
}

export interface CrmAdapter {
  getLeadById(leadId: string): Promise<LeadRecord | null>;
  saveDraftFollowup(leadId: string, subject: string, body: string): Promise<{ draftId: string; status: string }>;
}

const MOCK_LEADS: Record<string, LeadRecord> = {
  "lead-101": {
    id: "lead-101",
    name: "Sarah Jenkins",
    company: "Northstar RevOps",
    email: "sarah@northstar-example.io",
    source: "Inbound Demo Form",
    monthlyBudgetUsd: 4500,
    teamSize: 18,
    notes: [
      "Requested CRM lead-routing cleanup between HubSpot and Slack.",
      "Currently losing ~6 hours/week on manual qualification.",
      "Target rollout within 30 days."
    ],
    lastActivityIso: "2026-12-04T14:20:00Z"
  },
  "lead-102": {
    id: "lead-102",
    name: "David Chen",
    company: "LocalClicks Studio",
    email: "david@localclicks-example.co",
    source: "Organic Search",
    monthlyBudgetUsd: 800,
    teamSize: 3,
    notes: [
      "Asked about general pricing and free templates.",
      "No timeline specified."
    ],
    lastActivityIso: "2026-12-03T09:45:00Z"
  }
};

/**
 * Env-configurable CRM adapter that defaults to safe local mock records
 * when no external CRM_API_TOKEN is provided.
 */
export function createCrmAdapter(): CrmAdapter {
  const provider = process.env.CRM_PROVIDER ?? "mock";
  const apiBaseUrl = process.env.CRM_API_BASE_URL ?? "";
  const apiToken = process.env.CRM_API_TOKEN ?? "";

  return {
    async getLeadById(leadId: string): Promise<LeadRecord | null> {
      if (provider !== "mock" && apiBaseUrl && apiToken) {
        const res = await fetch(`${apiBaseUrl}/leads/${encodeURIComponent(leadId)}`, {
          headers: { Authorization: `Bearer ${apiToken}` }
        });
        if (!res.ok) return null;
        return (await res.json()) as LeadRecord;
      }
      return MOCK_LEADS[leadId] ?? null;
    },

    async saveDraftFollowup(leadId: string, subject: string, body: string) {
      if (provider !== "mock" && apiBaseUrl && apiToken) {
        const res = await fetch(`${apiBaseUrl}/leads/${encodeURIComponent(leadId)}/drafts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiToken}`
          },
          body: JSON.stringify({ subject, body })
        });
        if (!res.ok) {
          throw new Error(`CRM draft save failed with status ${res.status}`);
        }
        return (await res.json()) as { draftId: string; status: string };
      }

      return {
        draftId: `draft-${leadId}-${Date.now()}`,
        status: "queued_for_human_review"
      };
    }
  };
}
