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
  await page.setInputFiles("input[type=file]:not([data-testid=open-project-input])", C.file);
  // P2.1 job import: an unsupported link is refused; a real ATS link fills the box.
  const jobLink = page.getByLabel("Job link");
  const jdBox = page.getByPlaceholder("Paste the full job description here…");
  await say("Job import (new): paste a job link instead of the text. First, a site that isn't supported.", jobLink);
  await jobLink.fill("https://www.example.com/careers/123");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const importErr = page.getByRole("alert").filter({ hasText: "Greenhouse, Lever and Ashby" });
  await importErr.waitFor({ timeout: 10000 }).catch(() => {});
  check(await importErr.isVisible().catch(() => false), "unsupported job link not refused");
  // The browser logs the expected 400 as a console error; drop only that one.
  for (let i = errors.length - 1; i >= 0; i--) if (/status of 400/.test(errors[i])) errors.splice(i, 1);
  await say("Refused with a clear message. Now a real, live Greenhouse job link.", importErr);
  if (C.importUrl) {
    await jobLink.fill(C.importUrl);
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await page.waitForFunction(
      (t) => (document.querySelector('textarea[placeholder^="Paste the full job"]')?.value ?? "").startsWith(t),
      C.importTitle,
      { timeout: 20000 },
    ).catch(() => failures.push("job import did not fill the description"));
    const imported = await jdBox.inputValue();
    check(imported.includes("Company: ") && imported.length > 200 && !/<[a-z]/i.test(imported), "imported description malformed");
    await say("Imported: title, company, location and the full description, as plain text.", jdBox);
  }
  await jdBox.fill(C.jd);
  await say("For the rest of this run we use our test job description.", jdBox);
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
  // P2.2 interview prep: one on-demand AI call (mock in tests).
  const prepSection = page.locator('section[aria-labelledby="interview-prep"]');
  await say("Interview prep (new): one click generates the questions this job is likely to bring up.", prepSection);
  await prepSection.getByRole("button", { name: "Prepare interview questions" }).click();
  const prepList = prepSection.locator("[data-testid=interview-questions] > li");
  await prepList.first().waitFor({ timeout: 30000 }).catch(() => {});
  check((await prepList.count()) === 8, `expected 8 interview questions, got ${await prepList.count()}`);
  const prepText = await prepSection.innerText();
  check(/gap to prepare for/i.test(prepText) && prepText.includes("Playwright"), "gap question about Playwright missing"); // label is CSS-uppercased
  await say("8 questions: technical, experience, behavioral, and one gap (Playwright) with honest talking points.", prepList.last());
  // P2.3 outreach: one on-demand AI call (mock in tests).
  const reach = page.locator('section[aria-labelledby="outreach"]');
  await say("Reach out (new): a LinkedIn note and a short email to the hiring team.", reach);
  await reach.getByRole("button", { name: "Write outreach messages" }).click();
  const reachOut = reach.locator("[data-testid=outreach]");
  await reachOut.waitFor({ timeout: 30000 }).catch(() => {});
  const reachText = await reachOut.innerText().catch(() => "");
  const count = Number(reachText.match(/(\d+) \/ 300 characters/)?.[1] ?? 999);
  check(count <= 300, `LinkedIn note over 300 characters: ${count}`);
  check(reachText.includes("Senior Frontend Engineer") && reachText.includes("Acme Corp"), "outreach does not name the role and employer");
  check(!/[[\]]/.test(reachText), "outreach contains a placeholder");
  await say(`LinkedIn note within the 300-character limit (${count}), and an email signed with the candidate's name.`, reachOut);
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
  if (C.paper === "a4") {
    const a4 = page.getByRole("button", { name: "A4", exact: true });
    await say("A4 (new): switch the page size. The preview, the one-page fit and both exports follow it.", a4);
    await a4.click();
    check((await a4.getAttribute("aria-pressed")) === "true", "A4 toggle not pressed");
    await page.waitForTimeout(800); // debounced live re-fit
    await say("Now on A4: a narrower, taller page. Exporting checks the PDF is 595 x 842 pt.");
  }
  for (const fmt of ["pdf", "docx"]) {
    const [dl] = await Promise.all([
      page.waitForEvent("download", { timeout: 30000 }),
      page.getByRole("button", { name: `Export ${fmt.toUpperCase()}` }).click(),
    ]);
    await dl.saveAs(`${C.out}/${C.name}-export.${fmt}`);
  }

  // 4. Feature 4: save the project, start a fresh session, open it again.
  // A real edit first, so the reopened editor must show it.
  await page.getByRole("button", { name: "form", exact: true }).click();
  const summaryBox = page.locator("textarea").first();
  await summaryBox.fill("Saved-project check: frontend engineer who ships accessible React apps.");
  await page.getByRole("button", { name: "preview", exact: true }).click();
  await say("Feature 4 (new): Save project. Edited the summary, now downloading the whole run as a JSON file.", page.getByRole("button", { name: "Save project" }));
  const [proj] = await Promise.all([
    page.waitForEvent("download", { timeout: 15000 }),
    page.getByRole("button", { name: "Save project" }).click(),
  ]);
  await proj.saveAs(`${C.out}/${C.name}-project.json`);
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(`${C.base}/upload`);
  await say("Fresh session: everything cleared. Opening a file that is NOT a project first - it must be rejected.", page.getByRole("button", { name: "Open saved project" }));
  await page.setInputFiles("[data-testid=open-project-input]", C.badProject);
  const bad = page.getByText("isn't a Resume Copilot project");
  await bad.first().waitFor({ timeout: 5000 }).catch(() => {});
  check(await bad.first().isVisible().catch(() => false), "bad project file not rejected");
  check(page.url().endsWith("/upload"), "bad project file navigated away");
  await say("Rejected with a clear message. Now opening the saved project.");
  await page.setInputFiles("[data-testid=open-project-input]", `${C.out}/${C.name}-project.json`);
  await page.waitForURL("**/editor", { timeout: 15000 }).catch(() => failures.push("opening the project did not reach the editor"));
  await page.getByRole("button", { name: "preview", exact: true }).click(); // mobile opens in form view
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    "editor scrolls horizontally",
  );
  const preview = page.getByText("Saved-project check: frontend engineer", { exact: false }).first();
  await preview.waitFor({ timeout: 10000 }).catch(() => {});
  check(await preview.isVisible().catch(() => false), "reopened project lost the edited summary");
  check((await page.locator("[data-testid=keyword-strip]").getAttribute("data-missing").catch(() => "")) === missingAttr, "keywords differ after reopening");
  await say("Back in the editor with the edited summary and the same keywords - the run was restored.", preview);
  await page.screenshot({ path: `${C.out}/${C.name}-reopened.png` });

  await say(failures.length ? "Checks FAILED: " + failures.join("; ") : "All checks passed. End of workflow.");
  return JSON.stringify({ failures, errors });
}
