// Verifies: no API key (by pattern or by actual env value) is present in the
// client bundle (.next/static). Run after `npm run build`.
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const root = ".next/static";
if (!existsSync(root)) {
  if (process.env.REQUIRE_LIVE) { console.error("FAIL: no build output"); process.exit(1); }
  console.log("(no .next/static — build first; skipped)");
  process.exit(0);
}

const PATTERNS = [/gsk_[A-Za-z0-9]{20,}/, /AIza[0-9A-Za-z_-]{30,}/, /sk-[A-Za-z0-9]{32,}/];
const dotenv = existsSync(".env") ? readFileSync(".env", "utf8") : "";
const actual = ["GROQ_API_KEY", "GEMINI_API_KEY", "SUPABASE_ANON_KEY"]
  .map((k) => process.env[k] ?? dotenv.match(new RegExp(`^${k}=(.+)$`, "m"))?.[1]?.trim())
  .filter((v): v is string => !!v && v.length >= 12);

function* walk(dir: string): Generator<string> {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(js|css|html|json|map)$/.test(f)) yield p;
  }
}

let files = 0;
for (const f of walk(root)) {
  files++;
  const text = readFileSync(f, "utf8");
  for (const re of PATTERNS)
    if (re.test(text)) { console.error(`FAIL: key-like string in ${f}`); process.exit(1); }
  for (const v of actual)
    if (text.includes(v)) { console.error(`FAIL: a real env secret value is in ${f}`); process.exit(1); }
}
console.log(`test-secrets: OK (${files} client files scanned, ${actual.length} env values checked)`);
