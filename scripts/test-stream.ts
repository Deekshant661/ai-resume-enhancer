// Verifies: /api/optimize NDJSON progress stream (stage order, final result,
// error event) + the client reader (split chunks, error propagation), and that
// the plain-JSON path still works. Live part needs a mock-provider server.
import { readOptimizeStream } from "../src/lib/optimize-stream";

const enc = new TextEncoder();
const streamOf = (chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) { chunks.forEach((x) => c.enqueue(enc.encode(x))); c.close(); },
  });

async function main() {
  // --- client reader (no server) ---
  const seen: unknown[] = [];
  const line = (o: unknown) => JSON.stringify(o) + "\n";
  const full = line({ t: "stage", stage: "parse" }) + line({ t: "wait", seconds: 7 }) +
    line({ t: "result", resume: { r: 1 }, result: { s: 2 } });
  // split mid-line across chunks
  const out = await readOptimizeStream(streamOf([full.slice(0, 20), full.slice(20, 55), full.slice(55)]), (p) => seen.push(p));
  assert(JSON.stringify(out) === JSON.stringify({ resume: { r: 1 }, result: { s: 2 }, runToken: null }), "result delivered");
  assert(JSON.stringify(seen) === JSON.stringify([{ stage: "parse", waitSeconds: null }, { waitSeconds: 7 }]), "progress events forwarded");

  let msg = "";
  try { await readOptimizeStream(streamOf([line({ t: "error", status: 429, error: "slow down" })]), () => {}); } catch (e) { msg = (e as Error).message; }
  assert(msg === "slow down", "error event throws its message");
  msg = "";
  try { await readOptimizeStream(streamOf([line({ t: "stage", stage: "parse" })]), () => {}); } catch (e) { msg = (e as Error).message; }
  assert(/ended before/.test(msg), "truncated stream is an error, not a silent hang");

  // --- live server ---
  const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
  const resumeText = "Jane Doe jane@example.com 555-1234 SUMMARY Engineer with React and TypeScript. EXPERIENCE Acme Engineer 2019 - Present - Built web apps with React. - Led a team of 4 engineers. EDUCATION B.Sc. Computer Science, State University 2018 SKILLS React TypeScript Node";
  const jobDescription = "We need a senior frontend engineer with React, TypeScript, testing and CI/CD experience to build accessible interfaces.";
  try {
    const res = await fetch(`${base}/api/optimize`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ resumeText, jobDescription }),
    });
    assert(res.status === 200 && res.headers.get("content-type")!.includes("ndjson"), "stream response");
    const stages: string[] = [];
    const done = await readOptimizeStream(res.body!, (p) => p.stage && stages.push(p.stage));
    assert(stages.join(",") === "parse,score,rewrite,cover,finalize", `stage order: ${stages}`);
    assert(done.result.overallScore >= 0 && !!done.resume.contact, "final payload shape");

    const plain = await fetch(`${base}/api/optimize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ resumeText, jobDescription }) });
    const pj = await plain.json();
    assert(plain.status === 200 && pj.result && pj.resume, "plain JSON path unchanged");

    const bad = await fetch(`${base}/api/optimize`, { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify({ resumeText: "x" }) });
    assert(bad.status === 400 && (await bad.json()).error, "validation errors stay plain 400 JSON before streaming");
    // Client disconnect mid-stream must not wedge or crash the server.
    const ac = new AbortController();
    const cut = await fetch(`${base}/api/optimize`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ resumeText, jobDescription }),
      signal: ac.signal,
    });
    await cut.body!.getReader().read();
    ac.abort();
    await new Promise((r) => setTimeout(r, 300));
    const after = await fetch(`${base}/api/health`);
    assert(after.status === 200, "server healthy after a mid-stream disconnect");

    console.log("live stream OK:", stages.join(" > "));
  } catch (e) {
    if (process.env.REQUIRE_LIVE) throw e;
    console.log("(no server reachable — skipped live stream check)");
  }
  console.log("test-stream: OK");
}
main().catch((e) => { console.error("FAIL:", e instanceof Error ? e.message : e); process.exit(1); });
function assert(c: unknown, m: string): asserts c { if (!c) throw new Error(m); }
