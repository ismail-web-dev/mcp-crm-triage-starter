import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createCrmAdapter } from "./crm-adapter.js";

const crm = createCrmAdapter();
const minQualifiedScore = Number(process.env.MIN_QUALIFIED_SCORE ?? "70");

const server = new McpServer({
  name: "mcp-crm-triage-starter",
  version: "1.0.0"
});

server.tool(
  "qualify_lead",
  "Score and qualify an inbound B2B lead using budget, team size, and intent signals.",
  {
    leadId: z.string().min(1).describe("CRM lead identifier (e.g. lead-101)"),
    monthlyBudgetUsd: z.number().nonnegative().optional().describe("Override monthly budget in USD"),
    urgencyDays: z.number().int().positive().optional().describe("Expected implementation timeline in days")
  },
  async ({ leadId, monthlyBudgetUsd, urgencyDays }) => {
    const lead = await crm.getLeadById(leadId);
    if (!lead) {
      return {
        content: [{ type: "text", text: JSON.stringify({ error: `Lead ${leadId} not found.` }) }],
        isError: true
      };
    }

    const budget = monthlyBudgetUsd ?? lead.monthlyBudgetUsd;
    let score = 0;
    if (budget >= 3000) score += 45;
    else if (budget >= 1500) score += 25;
    else score += 10;

    if (lead.teamSize >= 10) score += 25;
    else if (lead.teamSize >= 5) score += 15;
    else score += 5;

    if ((urgencyDays ?? 30) <= 30) score += 20;
    if (lead.notes.length >= 2) score += 10;

    const qualified = score >= minQualifiedScore;
    const tier = score >= 80 ? "hot" : qualified ? "warm" : "nurture";

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              leadId: lead.id,
              company: lead.company,
              score,
              qualified,
              tier,
              recommendedAction: qualified
                ? "Route to account owner and queue personalized follow-up draft."
                : "Assign to automated nurture sequence."
            },
            null,
            2
          )
        }
      ]
    };
  }
);

server.tool(
  "summarize_lead_context",
  "Summarize a CRM lead's recent notes, source, and handoff readiness for sales or ops.",
  {
    leadId: z.string().min(1).describe("CRM lead identifier (e.g. lead-101)")
  },
  async ({ leadId }) => {
    const lead = await crm.getLeadById(leadId);
    if (!lead) {
      return {
        content: [{ type: "text", text: JSON.stringify({ error: `Lead ${leadId} not found.` }) }],
        isError: true
      };
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              leadId: lead.id,
              contact: `${lead.name} (${lead.company})`,
              source: lead.source,
              lastActivityIso: lead.lastActivityIso,
              keySignals: lead.notes,
              handoffReady: lead.notes.length > 0 && lead.monthlyBudgetUsd > 0
            },
            null,
            2
          )
        }
      ]
    };
  }
);

server.tool(
  "draft_crm_followup",
  "Create a human-in-the-loop follow-up draft in the CRM without auto-sending.",
  {
    leadId: z.string().min(1).describe("CRM lead identifier"),
    nextStep: z.string().min(3).max(240).describe("Proposed next step or discovery topic"),
    tone: z.enum(["concise", "consultative"]).default("concise")
  },
  async ({ leadId, nextStep, tone }) => {
    const lead = await crm.getLeadById(leadId);
    if (!lead) {
      return {
        content: [{ type: "text", text: JSON.stringify({ error: `Lead ${leadId} not found.` }) }],
        isError: true
      };
    }

    const subject = `Next steps for ${lead.company}`;
    const greeting = `Hi ${lead.name.split(" ")[0]},`;
    const body =
      tone === "concise"
        ? `${greeting}\n\nThanks for reaching out via ${lead.source}. Based on your notes, I put together a quick plan for ${nextStep}.\n\nWould Tuesday or Thursday work for a brief 15-minute walkthrough?\n\nBest,\nRao Ismail`
        : `${greeting}\n\nAppreciate you sharing context on ${lead.company}. To make sure we focus on the highest-leverage workflow first, I would love to cover ${nextStep}.\n\nLet me know what time works best this week.\n\nBest,\nRao Ismail`;

    const result = await crm.saveDraftFollowup(lead.id, subject, body);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ...result,
              leadId: lead.id,
              subject,
              preview: body
            },
            null,
            2
          )
        }
      ]
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal MCP server error:", err);
  process.exit(1);
});
