import { expect, type Page } from "@playwright/test";

export const API = "http://localhost:3000";
export const PASSWORD = "gizli-sifre-123";

let counter = 0;
/** Her test kendi oyuncularını açar; ad ve e-posta çalıştırmalar arasında çakışmaz. */
export function uniqueName(prefix: string): string {
  counter += 1;
  const stamp = `${Date.now() % 1_000_000}${counter}`;
  return `${prefix} ${stamp}`.slice(0, 20);
}

export interface Player {
  email: string;
  name: string;
  token: string;
}

async function post(path: string, body: unknown, token?: string) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : ((await res.json()) as Record<string, unknown>);
}

/** Arayüzü kullanmadan, API ile oyuna başlamış bir oyuncu açar. */
export async function createPlayer(
  prefix: string,
  {
    chooseEvent = true,
    points = { physical: 1500, mental: 0, financial: 0 },
  }: {
    chooseEvent?: boolean;
    points?: { physical: number; mental: number; financial: number };
  } = {},
): Promise<Player> {
  const name = uniqueName(prefix);
  const email = `${name.replace(/\s/g, "").toLowerCase()}@example.com`;
  const auth = await post("/auth/register", {
    firstName: "Deneme",
    lastName: "Oyuncu",
    email,
    password: PASSWORD,
    ageConfirmed: true,
  });
  const token = auth?.accessToken as string;
  await post("/characters", { name, avatarId: "fox", gender: "male", skinTone: "tone3" }, token);
  await post("/skills/start", points, token);
  // Bugünün seçimli eventi seçilmeden diğer sekmeler kilitlidir; çoğu test için baştan seçilir.
  if (chooseEvent) {
    const res = await fetch(`${API}/events/personal/today`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const { event } = (await res.json()) as { event: { id: string } };
    await post(`/events/personal/${event.id}/choose`, { choice: 1 }, token);
  }
  return { email, name, token };
}

/** İki oyuncuyu API ile arkadaş yapar (istek gönderir, öteki kabul eder). */
export async function befriend(from: Player, to: Player): Promise<void> {
  await post("/friends/requests", { name: to.name }, from.token);
  const res = await fetch(`${API}/friends`, { headers: { authorization: `Bearer ${to.token}` } });
  const { incoming } = (await res.json()) as { incoming: { id: string }[] };
  const request = incoming[0];
  if (!request) throw new Error("arkadaşlık isteği gelmedi");
  await post(`/friends/requests/${request.id}/accept`, {}, to.token);
}

/** Günün olayının ilk açılış gösterisi çıkarsa kapatır (seçimli olay penceresi onu bekler). */
export async function closeReveal(page: Page): Promise<void> {
  await page
    .getByTestId("daily-event-reveal-close")
    .click({ timeout: 8000 })
    .catch(() => {});
}

/** Günün seçimli event karşılaması açılırsa kapatır. */
export async function dismissWelcome(page: Page): Promise<void> {
  await page
    .getByTestId("personal-welcome-close")
    .click({ timeout: 3000 })
    .catch(() => {});
}

export async function login(
  page: Page,
  player: Pick<Player, "email">,
  { landing = "home" }: { landing?: "home" | "events" } = {},
): Promise<void> {
  await page.goto("/login");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("login-email").fill(player.email);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  if (landing === "events") {
    await closeReveal(page);
    await expect(page.getByTestId("personal-welcome")).toBeVisible();
    return;
  }
  // Ana ekran yalnızca işleri gösterir (Doruk, 2026-11-04).
  await expect(page.getByTestId("task-slots")).toBeVisible();
  await closeReveal(page);
  await dismissWelcome(page);
}
