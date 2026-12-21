#!/usr/bin/env node
// US business rules MCP server. Zero dependencies, Node 18+.
// Answers questions about US state rules for starting a small business
// from Zylar's open datasets (CC BY 4.0), with the official source for each answer.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

const VERSION = "1.0.0";
const here = dirname(fileURLToPath(import.meta.url));
const load = (f) => JSON.parse(readFileSync(join(here, "data", f), "utf8"));
const rowsOf = (d) => (Array.isArray(d) ? d : Object.values(d.states));

const DATA = {
  llc: load("us-state-llc-details.json"),
  permits: load("us-state-selling-permits.json"),
  cottage: load("us-state-cottage-food-laws.json"),
  comp: load("us-state-workers-comp-requirements.json"),
  posters: load("us-state-workplace-posters.json"),
};
const ROWS = Object.fromEntries(Object.entries(DATA).map(([k, d]) => [k, rowsOf(d)]));

const STATES = ROWS.llc.map((r) => ({ code: r.code, name: r.state })).sort((a, b) => a.name.localeCompare(b.name));
const ALIASES = { "washington dc": "DC", "washington d.c.": "DC", "d.c.": "DC", "district of columbia": "DC" };

function resolveState(input) {
  if (typeof input !== "string" || !input.trim()) throw new Error("Give a US state name or two-letter code, for example \"Texas\" or \"TX\".");
  const s = input.trim().toLowerCase();
  if (ALIASES[s]) return ALIASES[s];
  const hit = STATES.find((x) => x.code.toLowerCase() === s || x.name.toLowerCase() === s);
  if (!hit) throw new Error(`Unknown state "${input}". Use list_states to see the 50 states and DC.`);
  return hit.code;
}
const byCode = (rows, code) => rows.filter((r) => r.code === code);

const FOOTER =
  "\n\n---\nSource: Zylar open data (CC BY 4.0), https://github.com/zylarai. " +
  "General information, not legal, tax or financial advice. Rules change; confirm on the official page linked above before you file or pay.\n" +
  "To check the business idea itself (market, competitors, feasibility, risk, with sources): https://zylarai.com/startup-idea-validator?utm_source=github&utm_medium=mcp&utm_campaign=us_business_rules_mcp";

const json = (o) => "```json\n" + JSON.stringify(o, null, 2) + "\n```";
const money = (n) => (typeof n === "number" ? `$${n.toLocaleString("en-US")}` : "not stated");

const TOOLS = [
  {
    name: "list_states",
    description: "List the 50 US states and DC covered by the datasets, with their two-letter codes.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: () => STATES.map((s) => `${s.code}  ${s.name}`).join("\n"),
  },
  {
    name: "llc_costs",
    description:
      "LLC formation rules and costs for one US state: filing fee, yearly state fee or report, filing office and portal, name rules, registered agent, publication requirement, foreign LLC registration, scam warnings, and official sources.",
    inputSchema: stateSchema(),
    run: ({ state }) => {
      const code = resolveState(state);
      const r = byCode(ROWS.llc, code)[0];
      const head = `${r.state} LLC: filing fee ${money(r.filing_fee_usd)}; yearly: ${r.yearly_cost?.text ?? "not stated"} (checked ${r.checked_on}).`;
      return head + "\n\n" + json(r);
    },
  },
  {
    name: "sellers_permit",
    description:
      "Seller's permit (sales tax registration) and statewide business license rules for one US state: whether the state has a sales tax, permit name, agency, fee, renewal, event and temporary sellers, registration link and official sources.",
    inputSchema: stateSchema(),
    run: ({ state }) => {
      const code = resolveState(state);
      const r = byCode(ROWS.permits, code)[0];
      const head = r.statewide_sales_tax === "no"
        ? `${r.state} has no statewide sales tax, so there is no state seller's permit. Local rules may apply.`
        : `${r.state}: ${r.permit_name ?? "seller's permit"} from ${r.agency ?? "the state revenue agency"}, fee ${money(r.permit_fee_usd)}.`;
      return head + ` (checked ${r.checked_on})\n\n` + json(r);
    },
  },
  {
    name: "cottage_food",
    description:
      "Cottage food (home food business) rules for one US state: program name, law, permit or registration, fee, yearly sales cap, allowed foods, online orders and shipping, labels, training, inspection, and official sources. Some states have more than one program.",
    inputSchema: stateSchema(),
    run: ({ state }) => {
      const code = resolveState(state);
      const rows = byCode(ROWS.cottage, code);
      const head = rows
        .map((r) => `${r.state}: ${r.program_name || "cottage food"}; sales cap ${r.annual_sales_cap_usd ? money(Number(r.annual_sales_cap_usd)) : "none or not stated"}; online orders: ${r.online_orders_allowed || "not stated"}.`)
        .join("\n");
      return head + "\n\n" + json(rows);
    },
  },
  {
    name: "workers_comp",
    description:
      "Workers' compensation rules for small businesses in one US state: from how many employees coverage is required, whether owners count, sole proprietor rules, construction and agriculture rules, penalties, and official links.",
    inputSchema: stateSchema(),
    run: ({ state }) => {
      const code = resolveState(state);
      const r = byCode(ROWS.comp, code)[0];
      const n = r.required_threshold_employees;
      const head = r.private_opt_out === "yes"
        ? `${r.state}: most private employers may choose not to carry workers' comp, with notice rules (see threshold_note). (checked ${r.checked_on})`
        : `${r.state}: workers' comp required from ${typeof n === "number" ? `${n} employee${n === 1 ? "" : "s"}` : "a number of employees our sources do not state as one figure (see threshold_note)"}. (checked ${r.checked_on})`;
      return head + "\n\n" + json(r);
    },
  },
  {
    name: "workplace_posters",
    description:
      "Required workplace posters for employers in one US state: the official state poster page, whether posters are free from the state, Spanish versions, electronic posting, and scam warnings about paid poster offers.",
    inputSchema: stateSchema(),
    run: ({ state }) => {
      const code = resolveState(state);
      const r = byCode(ROWS.posters, code)[0];
      const head = `${r.state} workplace posters: ${r.state_poster_page_url}. Free from the state: ${r.free_from_state === true ? "yes" : r.free_from_state === false ? "no" : "not stated"}.`;
      return head + ` (checked ${r.checked_on})\n\n` + json(r);
    },
  },
  {
    name: "compare_llc_costs",
    description:
      "Rank US states by the cost of forming an LLC and keeping it for a number of years (filing fee plus yearly state fees). Optionally limit to some states. Reminder: an LLC formed in another state usually also has to register and pay in the state where you do business.",
    inputSchema: {
      type: "object",
      properties: {
        states: { type: "array", items: { type: "string" }, description: "Optional list of state names or codes. Leave empty for all 50 states and DC." },
        years: { type: "integer", minimum: 1, maximum: 10, default: 3, description: "Years of yearly fees to include (default 3)." },
      },
      additionalProperties: false,
    },
    run: ({ states, years = 3 }) => {
      const codes = Array.isArray(states) && states.length ? states.map(resolveState) : null;
      const rows = ROWS.llc
        .filter((r) => !codes || codes.includes(r.code))
        .map((r) => {
          const y = r.yearly_cost?.usd_per_year;
          const total = typeof r.filing_fee_usd === "number" && typeof y === "number" ? r.filing_fee_usd + years * y : null;
          return { state: r.state, code: r.code, filing_fee_usd: r.filing_fee_usd, yearly_usd: y ?? null, total_usd: total, yearly_note: r.yearly_cost?.text ?? "" };
        })
        .sort((a, b) => (a.total_usd ?? Infinity) - (b.total_usd ?? Infinity));
      const lines = rows.map((r, i) => `${i + 1}. ${r.state}: ${r.total_usd === null ? "not comparable (see note)" : money(r.total_usd)} (filing ${money(r.filing_fee_usd)}, yearly ${money(r.yearly_usd)}). ${r.yearly_note}`);
      return `LLC cost over ${years} year${years === 1 ? "" : "s"}, state fees only (no registered agent, no local fees):\n\n` + lines.join("\n") +
        "\n\nIf you form the LLC in one state and operate in another, you usually also register as a foreign LLC and pay that state's fees. See https://zylarai.com/guides/cheapest-state-to-start-an-llc";
    },
  },
  {
    name: "startup_checklist",
    description:
      "A first checklist of state-level filings for starting a small business in one US state, from all five datasets: LLC filing, seller's permit, workers' comp, workplace posters and, for home food businesses, cottage food rules. Each item links to the official source.",
    inputSchema: {
      type: "object",
      properties: {
        state: { type: "string", description: "US state name or two-letter code, for example \"Ohio\" or \"OH\"." },
        forming_llc: { type: "boolean", default: true, description: "Will you form an LLC?" },
        sells_goods: { type: "boolean", default: true, description: "Will you sell goods or taxable services?" },
        will_hire: { type: "boolean", default: false, description: "Will you hire employees in the first year?" },
        home_food: { type: "boolean", default: false, description: "Will you make food at home to sell?" },
      },
      required: ["state"],
      additionalProperties: false,
    },
    run: ({ state, forming_llc = true, sells_goods = true, will_hire = false, home_food = false }) => {
      const code = resolveState(state);
      const llc = byCode(ROWS.llc, code)[0];
      const p = byCode(ROWS.permits, code)[0];
      const c = byCode(ROWS.comp, code)[0];
      const po = byCode(ROWS.posters, code)[0];
      const cf = byCode(ROWS.cottage, code);
      const out = [`State filings checklist: ${llc.state}`, ""];
      if (forming_llc) {
        out.push(`- LLC: ${llc.form_name}. Filing fee ${money(llc.filing_fee_usd)}. Yearly: ${llc.yearly_cost?.text ?? "not stated"}. File at ${llc.portal_url}`);
        if (llc.publication_requirement?.required) out.push(`  - Publication required: ${llc.publication_requirement.notes}`);
        if (Array.isArray(llc.watch_out) && llc.watch_out.length) out.push(`  - Watch out: ${llc.watch_out[0]}`);
      }
      if (sells_goods) {
        if (p.statewide_sales_tax === "no") out.push(`- Sales tax: ${p.state} has no statewide sales tax. ${p.permit_note ?? ""}`);
        else out.push(`- Seller's permit: ${p.permit_name} from ${p.agency}, fee ${money(p.permit_fee_usd)}. Register: ${p.registration_url ?? "see official sources"}`);
        if (p.state_business_license === "yes") out.push(`  - State business license: ${p.state_license_name}, fee ${money(p.state_license_fee_usd)}.`);
      }
      if (will_hire) {
        const n = c.required_threshold_employees;
        const rule = c.private_opt_out === "yes" ? "optional for most private employers, with notice rules." : typeof n === "number" ? `required from ${n} employee${n === 1 ? "" : "s"}.` : "threshold not stated as one number in our sources.";
        out.push(`- Workers' comp: ${rule} ${c.threshold_note ?? ""} Guide: ${c.employer_guide_url ?? c.official_sources?.[0] ?? ""}`);
        out.push(`- Workplace posters: ${po.state_poster_page_url}`);
        if (c.ui_registration_url) out.push(`- Unemployment insurance registration: ${c.ui_registration_url}`);
      }
      if (home_food) {
        for (const r of cf) out.push(`- Cottage food: ${r.program_name || "program"}; state permit: ${r.permit_type || "not stated"}; sales cap ${r.annual_sales_cap_usd ? money(Number(r.annual_sales_cap_usd)) : "none or not stated"}. Official page: ${r.official_page_url}`);
      }
      out.push("", "Not covered: city and county licenses, zoning, professional licenses, federal permits and taxes. Ask your city or county clerk and your state's small business office.");
      return out.join("\n");
    },
  },
];

function stateSchema() {
  return {
    type: "object",
    properties: { state: { type: "string", description: "US state name or two-letter code, for example \"Texas\" or \"TX\"." } },
    required: ["state"],
    additionalProperties: false,
  };
}

// ---- Minimal MCP over stdio (newline-delimited JSON-RPC 2.0) ----
const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");
const reply = (id, result) => send({ jsonrpc: "2.0", id, result });
const fail = (id, code, message) => send({ jsonrpc: "2.0", id, error: { code, message } });

function handle(msg) {
  const { id, method, params } = msg;
  const isRequest = id !== undefined && id !== null;
  try {
    switch (method) {
      case "initialize":
        return reply(id, {
          protocolVersion: params?.protocolVersion || "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "us-business-rules", version: VERSION },
          instructions:
            "Answers questions about US state rules for starting a small business (LLC fees, seller's permits, cottage food, workers' comp, workplace posters) from Zylar's open datasets. Always pass on the official source links and the not-legal-advice note.",
        });
      case "ping":
        return reply(id, {});
      case "tools/list":
        return reply(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
      case "tools/call": {
        const tool = TOOLS.find((t) => t.name === params?.name);
        if (!tool) return fail(id, -32602, `Unknown tool: ${params?.name}`);
        try {
          const text = tool.run(params.arguments || {}) + FOOTER;
          return reply(id, { content: [{ type: "text", text }] });
        } catch (e) {
          return reply(id, { content: [{ type: "text", text: String(e.message || e) }], isError: true });
        }
      }
      default:
        if (isRequest) return fail(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    if (isRequest) fail(id, -32603, String(e.message || e));
  }
}

createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
  if (Array.isArray(msg)) msg.forEach(handle); else handle(msg);
});
