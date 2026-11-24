// Browser half of the e2e run, executed by `playwright-cli run-code`. It runs
// inside Playwright's sandbox (no require/fs), so e2e/run.ts injects the
// scenario config (see C below) and checks the files this saves.
async (page) => {
  const C = __CONFIG__;
  const failures = [];
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.emulateMedia({ colorScheme: C.dark ? "dark" : "light" });

  // Full-page shots resize the viewport, which garbles a recorded video.
  const shot = (n) => C.record ? Promise.resolve() : page.screenshot({ path: `${C.out}/${C.name}-${n}.png`, fullPage: true });
  const check = (ok, msg) => ok || failures.push(msg);
  // Recording mode: a caption bar on screen, and a pause so a viewer can read it.
  const say = async (text, target) => {
    if (!C.record) return;
    if (target) await target.scrollIntoViewIfNeeded().catch(() => {});
    await page.evaluate((t) => {
      let el = document.getElementById("e2e-caption");
      if (!el) {
        el = document.createElement("div");
        el.id = "e2e-caption";
        el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;max-width:90%;padding:12px 20px;border-radius:8px;background:rgba(0,0,0,.85);color:#fff;font:600 20px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none";
        document.body.appendChild(el);
      }
      el.textContent = t;
    }, text);
    await page.waitForTimeout(2800);
  };
  const enabled = (name) => page.locator(`button:has-text("${name}"):not([disabled])`).first();

  // 1. Upload a real file + paste the JD.
  await page.goto(`${C.base}/upload`);
  await say("Step 1: Upload page. We upload a real PDF resume and paste a job description.");
  await page.setInputFiles("input[type=file]", C.file);
  await page.getByPlaceholder("Paste the full job description here…").fill(C.jd);
  await enabled("Optimize my resume").waitFor({ timeout: 30000 });
  await say("Resume parsed in the browser. Clicking 'Optimize my resume'.");
  await shot("upload");
  await enabled("Optimize my resume").click();
  await page.waitForURL("**/analysis", { timeout: 90000 });

  // 2. Analysis: recruiter review, job requirements, platform scores.
  await page.getByText("First impression").first().waitFor({ timeout: 60000 });
  const req = page.locator('section[aria-labelledby="job-requirements"]');
  await req.waitFor();
  await say("Step 2: Analysis page loaded with the recruiter review.");
  await say("Feature 1: Job requirements - experience, seniority, salary, work mode and location vs your resume.", req);
  const reqText = await req.innerText();
  for (const t of C.expectRequirements) check(reqText.includes(t), `job requirements missing "${t}"`);
  check(await page.getByText("Workday").first().isVisible(), "platform scores missing");
  check(
    (await page.evaluate(() => document.documentElement.classList.contains("dark"))) === C.dark,
    "theme did not follow the color scheme",
  );
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    "page scrolls horizontally",
  );
  await say("Per-platform ATS scores (Workday, Taleo, iCIMS...).", page.getByText("Workday").first());
  // Compare jobs: a data-engineering posting must rank below the current job.
  const cmp = page.locator('section[aria-labelledby="compare-jobs"]');
  await cmp.locator("textarea").first().fill("Data Engineer\nExperience with Spark, Scala, Airflow and Snowflake.");
  await say("Feature 3 (new): Compare jobs. Pasting a second posting - a Data Engineer role.", cmp);
  const ranking = cmp.locator("[data-testid=compare-ranking] li");
  await ranking.nth(1).waitFor({ timeout: 5000 }).catch(() => {});
  check((await ranking.count()) === 2, "compare ranking did not show two jobs");
  check((await ranking.first().getAttribute("data-job")) === "1", "current job should rank first");
  check((await ranking.nth(1).innerText()).includes("Spark"), "compare row missing Spark gap");
  await say("Ranked by the deterministic ATS score: current job first, Data Engineer second, with its missing keywords.", cmp);
  await cmp.screenshot({ path: `${C.out}/${C.name}-compare.png` });
  await req.scrollIntoViewIfNeeded();
  await req.screenshot({ path: `${C.out}/${C.name}-requirements.png` });
  await shot("analysis");

  // 3. Editor: edit + undo, then export both formats.
  await say("Step 3: Opening the editor.");
  await page.getByRole("link", { name: "Edit & export" }).first().click();
  await page.waitForURL("**/editor");
  await page.getByRole("button", { name: "form", exact: true }).click();
  await say("Form view: adding a bullet, then undoing it.");
  await page.getByRole("button", { name: "Add bullet" }).first().click();
  await enabled("Undo").waitFor({ timeout: 5000 });
  await enabled("Undo").click();
  await page.locator('button:has-text("Undo")[disabled]').first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "preview", exact: true }).click();
  await page.locator("mark[data-keyword]").first().waitFor({ timeout: 10000 }).catch(() => {});
  check((await page.locator("mark[data-keyword]").count()) > 0, "no job keywords highlighted in the preview");
  // The full list: the strip only shows the first dozen.
  const strip = page.locator("[data-testid=keyword-strip]");
  const missingAttr = (await strip.getAttribute("data-missing").catch(() => null)) ?? "";
  const missing = missingAttr.split("|");
  check(missing.includes("Playwright"), `Playwright should be a missing keyword: "${missingAttr}"`);
  check(!missing.includes("React"), `React listed as missing: "${missingAttr}"`);
  check(missing.every((k) => !/^\$?\d/.test(k)), `amount listed as a keyword: "${missingAttr}"`);
  check((await strip.innerText().catch(() => "")).includes("Playwright"), "strip doesn't show Playwright");
  await say("Feature 2: Job keywords highlighted in the preview. 'Missing: Playwright' shown above the page.", strip);
  await shot("editor");
  await say("Step 4: Exporting PDF and DOCX (one page, no placeholders - checked after the run).");
  for (const fmt of ["pdf", "docx"]) {
    const [dl] = await Promise.all([
      page.waitForEvent("download", { timeout: 30000 }),
      page.getByRole("button", { name: `Export ${fmt.toUpperCase()}` }).click(),
    ]);
    await dl.saveAs(`${C.out}/${C.name}-export.${fmt}`);
  }

  await say(failures.length ? "Checks FAILED: " + failures.join("; ") : "All checks passed. End of workflow.");
  return JSON.stringify({ failures, errors });
}
