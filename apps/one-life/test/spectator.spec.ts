import { test, expect } from "@playwright/test";
for (const theme of ["dark", "light"])
  test(`${theme}: spectator entry, replay, responsive state and keyboard`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(
      (theme) => localStorage.setItem("one-life-theme", theme),
      theme,
    );
    await page.goto("/");
    if (test.info().project.name === "phone") {
      const jump = page.getByRole("button", { name: "Jump to expedition ↓" });
      await expect(jump).toBeVisible();
      expect((await jump.boundingBox())!.y).toBeLessThan(844);
      await jump.click();
    }

    await expect(
      page.getByRole("button", { name: "Watch expedition" }),
    ).toBeVisible();
    await expect(
      page.getByText("Six adventurers. Four seats.", { exact: false }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Next event" }).click();
    await expect(
      page.getByRole("heading", { name: "Juno", exact: true }),
    ).toBeVisible();
    await page.getByRole("slider", { name: "Replay event" }).focus();
    await page.getByRole("slider").press("End");
    await expect(
      page.getByText("Campaign conquered", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Outcome: success", { exact: false }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Rewind", exact: true }).click();
    await expect(
      page.getByText("The controller has not hired anyone yet."),
    ).toBeVisible();
    await page.getByRole("slider").focus();
    await page.getByRole("slider").press("ArrowRight");
    await expect(
      page.getByRole("heading", { name: "Juno", exact: true }),
    ).toBeVisible();
    const fixture = await (await page.request.get("/demo.json")).json();
    const boss = fixture.events.findIndex((e: any) =>
      e.observation.room?.enemies.some((m: any) => m.boss),
    );
    await page.getByRole("slider").fill(String(boss + 1));
    await expect(
      page.getByRole("heading", { name: "Bone Warden", exact: true, level: 3 }),
    ).toBeVisible();
    await expect(page.getByText(/Raises its hammer/)).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const targets = await page.locator("button,select").evaluateAll((nodes) =>
      nodes.map((n) => ({
        w: n.getBoundingClientRect().width,
        h: n.getBoundingClientRect().height,
      })),
    );
    expect(
      targets
        .filter((t) => t.w > 0 || t.h > 0)
        .every((t) => t.w >= 44 && t.h >= 44),
    ).toBe(true);
    await page.screenshot({
      path: `apps/one-life/generated/review/${test.info().project.name}-${theme}.png`,
      fullPage: true,
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Rewind", exact: true }).click();
    await page.keyboard.press("Tab");
    expect(errors).toEqual([]);
  });
test("fixture exposes neither hidden seed nor canonical private states", async ({
  request,
}) => {
  const r = await request.get("/demo.json");
  const text = await r.text();
  expect(text).not.toContain("lantern-01");
  expect(text).not.toContain('"pre"');
  expect(text).not.toContain('"seed"');
});
