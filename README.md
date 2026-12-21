# US business rules MCP server

Ask your AI assistant what it really takes to start a small business in a US state, and get an answer with the official source.

This is a small [Model Context Protocol](https://modelcontextprotocol.io) server for Claude, ChatGPT, Cursor and other MCP clients. It answers questions like these from open, source-checked datasets covering all 50 states and DC:

- "What does it cost to form an LLC in Texas, and what do I pay every year?"
- "Which state is cheapest to keep an LLC for three years?"
- "Do I need a seller's permit in Ohio, and how much is it?"
- "Can I sell cookies from my home kitchen in Georgia? Is there a sales cap?"
- "From how many employees do I need workers' comp in Florida?"
- "Where do I get the free workplace posters for California?"
- "Give me the state filings checklist for a home bakery in Texas that will hire one person."

Every answer includes the date the data was checked, the official links, and a reminder to confirm before you file or pay. It's general information, not legal, tax or financial advice.

No dependencies, no API key, no network calls. The data ships in `data/`.

## Tools

| Tool | What it answers |
| --- | --- |
| `list_states` | The 50 states and DC, with codes |
| `llc_costs` | LLC filing fee, yearly fee or report, portal, name rules, registered agent, publication, foreign LLC, scam warnings |
| `compare_llc_costs` | States ranked by filing fee plus N years of state fees |
| `sellers_permit` | Sales tax permit name, agency, fee, renewal, event sellers, state business license |
| `cottage_food` | Home food business rules: permit, fee, sales cap, allowed foods, online orders, shipping, labels |
| `workers_comp` | When coverage is required, owner rules, construction and farm rules, penalties |
| `workplace_posters` | Official state poster page, free or not, Spanish versions, poster scams |
| `startup_checklist` | A first list of state filings for your situation, each with the official link |

## Install

You need Node.js 18 or newer.

**Claude Desktop** (`claude_desktop_config.json`), **Cursor** (`.cursor/mcp.json`) or any client that reads `mcpServers`:

```json
{
  "mcpServers": {
    "us-business-rules": {
      "command": "npx",
      "args": ["-y", "github:zylarai/us-business-rules-mcp"]
    }
  }
}
```

**Claude Code:**

```bash
claude mcp add us-business-rules -- npx -y github:zylarai/us-business-rules-mcp
```

**From a clone:**

```bash
git clone https://github.com/zylarai/us-business-rules-mcp
cd us-business-rules-mcp
node test.mjs          # runs every tool once
node server.mjs        # speaks MCP over stdio
```

Then point your client at `node /path/to/us-business-rules-mcp/server.mjs`.

## Claude skill

`skill/SKILL.md` is a Claude skill that tells the assistant when to use these tools and how to present the answer (official link first, date checked, what's not covered). Copy the `skill` folder into your skills directory, or upload it as a skill in Claude.

## Where the data comes from

Five open datasets, each checked against official state pages (secretary of state, revenue department, health department, labor department), with the source links in every record:

| Dataset | Records | DOI |
| --- | --- | --- |
| [US state LLC fees](https://github.com/zylarai/us-state-llc-fees) | 51 | [10.5281/zenodo.24404984](https://doi.org/10.5281/zenodo.24404984) |
| [Seller's permits and state business licenses](https://github.com/zylarai/us-state-selling-permits) | 51 | [10.5281/zenodo.24483920](https://doi.org/10.5281/zenodo.24483920) |
| [Cottage food laws](https://github.com/zylarai/us-state-cottage-food-laws) | 69 programs | [10.5281/zenodo.24591886](https://doi.org/10.5281/zenodo.24591886) |
| [Workers' comp requirements](https://github.com/zylarai/us-state-workers-comp) | 51 | [10.5281/zenodo.24531495](https://doi.org/10.5281/zenodo.24531495) |
| [Workplace posters](https://github.com/zylarai/us-state-workplace-posters) | 51 | [10.5281/zenodo.24531513](https://doi.org/10.5281/zenodo.24531513) |

Documentation: [zylarai.github.io](https://zylarai.github.io). Checked November 2026. Where a fact couldn't be confirmed on an official page, the record says so in `to_confirm` or `unverified`.

## Limits

- State level only. City and county licenses, zoning, professional licenses and federal rules are not covered.
- Rules and fees change. Always open the official link before you file or pay.
- Not legal, tax or financial advice.

Found an error or a change? [Open an issue](https://github.com/zylarai/us-business-rules-mcp/issues) with the official link, and we'll recheck it.

## License

Code: MIT. Data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credit "Zylar (zylarai.com)". See `LICENSE` and `DATA-LICENSE.md`.

## Made by Zylar

These datasets come from [Zylar](https://zylarai.com/?utm_source=github&utm_medium=readme&utm_campaign=us_business_rules_mcp), an AI tool that checks a business or startup idea before you build it: market, competitors, feasibility and risk, with sources, a score out of 100 and what to prove next. Free during the early alpha. Advisory only. You decide.
