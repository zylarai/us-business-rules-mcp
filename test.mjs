// Smoke test: starts the server, runs every tool, checks the answers. Run: node test.mjs
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import assert from "node:assert/strict";

const srv = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")], { stdio: ["pipe", "pipe", "inherit"] });
const pending = new Map();
createInterface({ input: srv.stdout }).on("line", (l) => { const m = JSON.parse(l); pending.get(m.id)?.(m); pending.delete(m.id); });
let n = 0;
const call = (method, params) => new Promise((res) => { const id = ++n; pending.set(id, res); srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
const tool = async (name, args) => (await call("tools/call", { name, arguments: args })).result;

const init = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
assert.equal(init.result.serverInfo.name, "us-business-rules");
srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

const list = await call("tools/list", {});
const names = list.result.tools.map((t) => t.name);
assert.deepEqual(names, ["list_states", "llc_costs", "sellers_permit", "cottage_food", "workers_comp", "workplace_posters", "compare_llc_costs", "startup_checklist"]);

const states = await tool("list_states", {});
assert.equal(states.content[0].text.split("---")[0].trim().split("\n").length, 51);

for (const [name, args, expect] of [
  ["llc_costs", { state: "TX" }, /Texas LLC: filing fee \$300/],
  ["llc_costs", { state: "montana" }, /Montana LLC/],
  ["sellers_permit", { state: "Oregon" }, /no statewide sales tax/],
  ["sellers_permit", { state: "CA" }, /California/],
  ["cottage_food", { state: "Ohio" }, /Ohio/],
  ["workers_comp", { state: "Texas" }, /Texas: most private employers may choose not/],
  ["workers_comp", { state: "Alaska" }, /Alaska: workers. comp required from 1 employee\./],
  ["workplace_posters", { state: "dc" }, /District of Columbia workplace posters/],
  ["compare_llc_costs", { years: 3 }, /^LLC cost over 3 years/],
  ["compare_llc_costs", { states: ["TX", "Wyoming", "CA"], years: 1 }, /Wyoming/],
  ["startup_checklist", { state: "Georgia", will_hire: true, home_food: true }, /State filings checklist: Georgia/],
]) {
  const r = await tool(name, args);
  assert.ok(!r.isError, `${name} ${JSON.stringify(args)} returned an error: ${r.content[0].text}`);
  assert.match(r.content[0].text, expect, `${name} ${JSON.stringify(args)}`);
  assert.match(r.content[0].text, /not legal, tax or financial advice/);
  console.log("ok", name, JSON.stringify(args));
}
const bad = await tool("llc_costs", { state: "Atlantis" });
assert.equal(bad.isError, true);
const unknown = await call("tools/call", { name: "nope", arguments: {} });
assert.ok(unknown.error);
console.log("ok errors handled\nAll tests passed.");
srv.kill();
