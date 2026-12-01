import { test, expect } from "@playwright/test";
for (const theme of ["dark", "light"])
  test(`${theme}: real static Worker entry, measured leaderboard, controls, details and replay`, async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(
      (t) => localStorage.setItem("one-life-theme", t),
      theme,
    );
    await page.goto("/");
    const link = page.getByRole("link", { name: "View leaderboard" });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/leaderboard\/?$/);
    await expect(
      page.getByRole("heading", { name: "Leaderboard", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /No (ranked )?model runs yet/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Baselines", exact: true }),
    ).toBeVisible();
    const table = page.getByRole("table", {
      name: /Unranked offline baselines/,
    });
    await expect(table.getByRole("row")).toHaveCount(4);
    await page
      .getByRole("searchbox", { name: "Search controller or model" })
      .fill("Scripted");
    await expect(table.getByRole("row")).toHaveCount(2);
    await page.getByRole("searchbox").fill("");
    await page
      .getByRole("combobox", { name: "Sort by", exact: true })
      .selectOption("cleared");
    await expect(table.getByRole("row").last()).toContainText(
      "Random legal policy",
    );
    await page
      .getByRole("combobox", { name: "Difficulty", exact: true })
      .selectOption("story");
    await page
      .getByRole("combobox", { name: "Comparison group", exact: true })
      .selectOption({ index: 1 });
    await table
      .getByRole("link", { name: "Run details ↓", exact: true })
      .first()
      .click();
    const open = page.locator("details[open]").first();
    await expect(open).toBeVisible();
    await expect(
      open.getByText("Exact configuration", { exact: true }),
    ).toBeVisible();
    await expect(open).toContainText("accepted actions");
    await expect(open).toContainText("highest adventurer level");
    await open
      .getByRole("link", { name: "Watch this life’s replay →" })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "Next event", exact: true }),
    ).toBeVisible();
    await page.getByRole("slider").focus();
    await page.keyboard.press("End");
    await expect(page.getByText(/Outcome: success/)).toBeVisible();
    await page.goto("/leaderboard");
    await page.getByRole("searchbox").focus();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("combobox", { name: "Difficulty", exact: true }),
    ).toBeFocused();
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `apps/one-life/generated/leaderboard-review/${test.info().project.name}-${theme}.png`,
      fullPage: true,
    });
    expect((await request.get("/api/runs")).status()).toBe(404);
    expect((await request.post("/api/runs", { data: {} })).status()).toBe(404);
    const json = await (await request.get("/results.json")).json();
    expect(json.rankingEnabled).toBe(false);
    expect(json.ranked).toEqual([]);
    expect(json.runs.filter((r: any) => r.kind === "baseline").length).toBe(6);
    expect(errors).toEqual([]);
  });
