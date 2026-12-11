// Sets up this copy of the register for a parish, before the first deploy.
//
//   node scripts/set-parish.mjs --owner parishoffice@gmail.com --name "St. Mary's Church"
//
// --owner : the parish's Google account. It is always an admin (parish priest role) and signs in first.
// --name  : the church name shown on the sign-in page (the full details are set later in Church setup).
// Everything else (card prefix, UPI ID, address, Anbiyams, priest's name) is set by the admin
// in Church setup after signing in.
import { readFileSync, writeFileSync } from "node:fs";
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : ""]); return acc; }, []));
const owner = String(args.owner || "").trim().toLowerCase(), name = String(args.name || "").trim();
if (!/^[^@\s"'\\]+@[^@\s"'\\]+\.[^@\s"'\\]+$/.test(owner)) { console.error('Usage: node scripts/set-parish.mjs --owner parishoffice@gmail.com --name "St. Mary\'s Church"'); process.exit(1); }
const root = new URL("..", import.meta.url);

const rulesPath = new URL("firestore.rules", root);
let rules = readFileSync(rulesPath, "utf8");
if (!/function owner\(\) \{ return '[^']*'; \}/.test(rules)) { console.error("Couldn't find owner() in firestore.rules"); process.exit(1); }
rules = rules.replace(/function owner\(\) \{ return '[^']*'; \}/, `function owner() { return '${owner}'; }`);
writeFileSync(rulesPath, rules);

const cfgPath = new URL("public/firebase-config.js", root);
let cfg = readFileSync(cfgPath, "utf8");
cfg = cfg.replace(/ownerEmail:\s*"[^"]*"/, `ownerEmail: ${JSON.stringify(owner)}`);
if (name) cfg = cfg.replace(/window\.PARISH_NAME\s*=\s*"[^"]*";/, `window.PARISH_NAME = ${JSON.stringify(name)};`);
writeFileSync(cfgPath, cfg);

console.log(`Set up for ${name || "(name unchanged)"}; parish account ${owner}.`);
console.log("Next: paste the Firebase web settings into public/firebase-config.js, then deploy.");
