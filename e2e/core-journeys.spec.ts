import { test, expect, type Page } from "@playwright/test";

// Helper to log in as a demo user before each test
async function loginAs(page: Page, role: "csm" | "admin" | "data_scientist" | "revenue_leader") {
  const emails: Record<string, string> = {
    csm: "csm@churnshield.test",
    admin: "admin@churnshield.test",
    data_scientist: "data@churnshield.test",
    revenue_leader: "revenue@churnshield.test"
  };

  await page.goto("/login");
  await page.fill("#email", emails[role]);
  await page.fill("#password", "password123");
  await page.click('button[type="submit"]');
  await page.waitForURL("/dashboard");
}

async function registerAccount(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(16).slice(2)}@churnshield.test`;
  const organizationName = `E2E Org ${Date.now()}`;

  const response = await page.request.post("/api/auth/register", {
    data: {
      name: "E2E User",
      organizationName,
      email,
      password: "Password123!",
      confirmPassword: "Password123!"
    }
  });

  const responseBody = await response.json();
  expect(response.ok(), JSON.stringify(responseBody)).toBeTruthy();
  expect(responseBody.verificationToken).toBeUndefined();

  const mailResponse = await page.request.get(
    `http://127.0.0.1:2526/messages?to=${encodeURIComponent(email)}`
  );
  expect(mailResponse.ok()).toBeTruthy();
  const { message } = await mailResponse.json() as { message: string };
  const decodedMessage = message
    .replace(/=\r?\n/g, "")
    .replace(/=([a-f0-9]{2})/gi, (_match, byte: string) => String.fromCharCode(Number.parseInt(byte, 16)));
  const verificationUrl = decodedMessage.match(/https?:\/\/[^\s<>"']+/)?.[0];
  if (!verificationUrl) {
    throw new Error("Verification email did not contain a URL.");
  }
  const verificationToken = new URL(verificationUrl).searchParams.get("token");
  if (!verificationToken) {
    throw new Error("Verification email URL did not contain a token.");
  }

  return { email, organizationName, verificationToken };
}

test.describe("ChurnShield core journeys", () => {
  test("login page renders and allows sign-in", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Sign In/i })).toBeVisible();
    await expect(page.getByText("Quick Access Demo Portals")).toBeVisible();

    // Login with CSM
    await page.fill("#email", "csm@churnshield.test");
    await page.fill("#password", "password123");
    await page.click('button[type="submit"]');
    await page.waitForURL("/dashboard");
    await expect(page.getByText("ChurnShield", { exact: true })).toBeVisible();
  });

  test("unauthenticated access redirects to login", async ({ page }) => {
    // Clear all cookies first
    await page.context().clearCookies();
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/);
    await expect(page.getByRole("heading", { name: /Sign In/i })).toBeVisible();
  });

  test("dashboard loads seeded KPIs after login", async ({ page }) => {
    await loginAs(page, "csm");
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: /Stop churn/i })).toBeVisible();
    await expect(page.getByText("Tracked customers")).toBeVisible();
    await expect(page.getByText("Top 5% at risk")).toBeVisible();
  });

  test("customer queue links to account workbench", async ({ page }) => {
    await loginAs(page, "csm");
    await page.goto("/customers");
    await expect(page.getByRole("heading", { name: /Work the accounts/i })).toBeVisible();
    const firstLink = page.locator("table tbody tr a").first();
    await expect(firstLink).toBeVisible();
    await firstLink.click();
    await expect(page.getByText("Account workbench")).toBeVisible();
    await expect(page.getByText("Why this score moved")).toBeVisible();
  });

  test("retraining page shows run history", async ({ page }) => {
    await loginAs(page, "data_scientist");
    await page.goto("/retraining");
    await expect(page.getByRole("heading", { name: /Seasonality gets a vote/i })).toBeVisible();
    await expect(page.getByText("Run history")).toBeVisible();
  });

  test("datasets page shows upload form and history", async ({ page }) => {
    await loginAs(page, "data_scientist");
    await page.goto("/datasets");
    await expect(page.getByRole("heading", { name: /Upload customer-month data/i })).toBeVisible();
    await expect(page.getByText("CSV upload")).toBeVisible();
    await expect(page.getByText("Upload history")).toBeVisible();
  });

  test("actions board renders status columns", async ({ page }) => {
    await loginAs(page, "csm");
    await page.goto("/actions");
    await expect(page.getByRole("heading", { name: /Follow-through does/i })).toBeVisible();
    const columns = page.locator("section.actions-columns .panel h2 span").first();
    await expect(columns).toBeVisible();
    await expect(page.locator("section.actions-columns .panel")).toHaveCount(3);
  });

  test("settings page shows org and user", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByText("ChurnShield Demo")).toBeVisible();
  });

  test("logout clears session and redirects to login", async ({ page }) => {
    await loginAs(page, "csm");
    await page.goto("/dashboard");
    // Click sign out
    await page.click('button:has-text("Sign Out")');
    await page.waitForURL("/login");
    await expect(page.getByRole("heading", { name: /Sign In/i })).toBeVisible();
  });

  test("register verifies account and then allows login", async ({ page }) => {
    const { email, organizationName, verificationToken } = await registerAccount(page);

    await page.goto(`/verify-email?token=${verificationToken}`);
    await page.waitForURL(/\/login\?verified=1/);

    await page.goto("/login");
    await page.fill("#email", email);
    await page.fill("#password", "Password123!");
    await page.click('button[type="submit"]');
    await page.waitForURL("/dashboard");

    await page.goto("/settings");
    await expect(page.getByText(organizationName)).toBeVisible();
  });

  test("unverified password login is rejected", async ({ page }) => {
    const { email } = await registerAccount(page);

    await page.goto("/login");
    await page.fill("#email", email);
    await page.fill("#password", "Password123!");
    await page.click('button[type="submit"]');

    await expect(page.getByText(/verify your email before signing in/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
