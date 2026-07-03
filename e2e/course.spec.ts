import { test, expect } from "@playwright/test";

const SOLUTION = [
  'function greet(name = "world") {',
  "  return `Hello, ${name}!`;",
  "}",
  "",
  "module.exports = { greet };",
  "",
].join("\n");

test("learner can fail, fix, and pass a step end to end", async ({ page }) => {
  // Home: the registered fixture course shows up as a card.
  await page.goto("/");
  await expect(page.getByText("Build a Greeter CLI in JavaScript")).toBeVisible();

  await page.getByRole("link", { name: "Continue" }).click();

  // Course page: jump into the first (current, unlocked) step.
  await page.getByRole("link", { name: /Continue →/ }).click();

  await expect(page).toHaveURL(/\/workspace\//);

  // Run tests against the untouched starter file: should fail.
  await page.getByRole("button", { name: "▶ run tests" }).click();
  await expect(page.getByText("✗ checks failed")).toBeVisible({ timeout: 15_000 });

  // Wait for Monaco to be ready, then write the solution directly into the model.
  await page.waitForFunction(() => Boolean((window as unknown as { monaco?: unknown }).monaco));
  await page.evaluate((solution) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const monaco = (window as any).monaco;
    monaco.editor.getModels()[0].setValue(solution);
  }, SOLUTION);

  // Run tests again: should pass and offer a next-step link.
  await page.getByRole("button", { name: "▶ run tests" }).click();
  await expect(page.getByText("✓ all checks passed")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: "next step →" })).toBeVisible();
});
