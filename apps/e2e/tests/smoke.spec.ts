import { expect, test } from "@playwright/test";
import { createPlayer, dismissWelcome, login, PASSWORD, uniqueName } from "./helpers.js";

// Web smoke testleri (görev 8.2): oyunun ana yollarından her biri bir kez, gerçek API ve
// veritabanıyla uçtan uca denenir.

test("kayıt, karakter, başlangıç puanı ve ana sayfa", async ({ page }) => {
  const name = uniqueName("Yeni");
  await page.goto("/register");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("register-first-name").fill("Ada");
  await page.getByTestId("register-last-name").fill("Yılmaz");
  await page.getByTestId("register-email").fill(`${name.replace(/\s/g, "")}@example.com`);
  await page.getByTestId("register-password").fill(PASSWORD);
  await page.getByTestId("register-age").click();
  await page.getByTestId("register-submit").click();

  await page.getByTestId("character-name").fill(name);
  await page.getByTestId("avatar-owl").click();
  await page.getByTestId("character-submit").click();

  await page.getByTestId("start-physical").fill("1000");
  await page.getByTestId("start-mental").fill("500");
  await page.getByTestId("start-financial").fill("500");
  await page.getByTestId("start-submit").click();
  await page.getByTestId("start-game").click();

  await expect(page.getByTestId("greeting")).toContainText(name);
  await expect(page.getByTestId("task-slots")).toBeVisible();
  await expect(page.getByTestId("task-slot-count")).toBeVisible();
});

test("hatalı şifre uyarısı, giriş ve çıkış", async ({ page }) => {
  const player = await createPlayer("Giris");
  await page.goto("/login");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("login-email").fill(player.email);
  await page.getByTestId("login-password").fill("yanlis-sifre-1");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("form-error")).toHaveText("E-posta veya şifre hatalı.");

  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("greeting")).toContainText(player.name);
  await dismissWelcome(page);
  await page.getByTestId("logout").last().click();
  await expect(page.getByTestId("login-submit")).toBeVisible();
});

test("task başlatma", async ({ page }) => {
  const player = await createPlayer("Task");
  await login(page, player);
  await page.getByTestId("task-new").click();
  await page.getByTestId("task-category-physical").click();
  await page.getByTestId("task-difficulty-easy").click();
  await expect(page.getByTestId("task-card-easy").first()).toBeVisible();
  await page.getByTestId("task-start").first().click();
  await expect(page.getByTestId("task-run-running")).toBeVisible();
  await expect(page.getByTestId("task-remaining")).toBeVisible();
});

test("arkadaşlık isteği ve mesaj", async ({ browser }) => {
  const ada = await createPlayer("Ada");
  const can = await createPlayer("Can");
  const adaPage = await (await browser.newContext({ locale: "tr-TR" })).newPage();
  const canPage = await (await browser.newContext({ locale: "tr-TR" })).newPage();
  await login(adaPage, ada);
  await login(canPage, can);

  await adaPage.getByTestId("open-friends").click();
  await adaPage.getByTestId("friend-name").fill(can.name);
  await adaPage.getByTestId("friend-send").click();
  await expect(adaPage.getByTestId("friend-outgoing")).toBeVisible();

  await canPage.getByTestId("open-friends").click();
  await canPage.getByTestId("open-friend-requests").click();
  await canPage.getByTestId(`friend-accept-${ada.name}`).click();

  await adaPage.reload();
  await adaPage.getByTestId(`friend-message-${can.name}`).click();
  await adaPage.getByTestId("chat-input").fill("Selam, nasılsın?");
  await adaPage.getByTestId("chat-send").click();
  await expect(adaPage.getByTestId("chat-messages")).toContainText("Selam, nasılsın?");

  await canPage.goto("/messages");
  await canPage.getByTestId(`conversation-${ada.name}`).click();
  await expect(canPage.getByTestId("chat-messages")).toContainText("Selam, nasılsın?");
});

test("sıralama ve görevler sayfaları açılır", async ({ page }) => {
  const player = await createPlayer("Sira");
  await login(page, player);
  await page.getByTestId("open-leaderboard").click();
  await expect(page.getByTestId("leaderboard-me")).toBeVisible();
  await expect(page.getByTestId("leaderboard-list")).toContainText(player.name);
  await page.goto("/");
  await dismissWelcome(page);
  await page.getByTestId("open-quests").click();
  // Yığındaki önceki sayfalar da DOM'da kalır; son açılan sayfaya bakılır.
  await expect(page.getByTestId("quests-weekly").last()).toBeVisible();
  await expect(page.getByTestId("quests-seasonal").last()).toBeVisible();
});

test("şifremi unuttum ekranı ve bozuk bağlantı", async ({ page }) => {
  await page.goto("/login");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("to-forgot").click();
  await page.getByTestId("forgot-email").fill("kimse@example.com");
  await page.getByTestId("forgot-submit").click();
  await expect(page.getByTestId("forgot-sent")).toBeVisible();

  await page.goto("/reset-password?token=bozuk");
  await page.getByTestId("reset-password").fill("yeni-sifre-456");
  await page.getByTestId("reset-submit").click();
  await expect(page.getByTestId("form-error")).toContainText("Bu bağlantı geçersiz");
});

test("hesap silme", async ({ page }) => {
  const player = await createPlayer("Sil");
  await login(page, player);
  await page.getByTestId("open-account").last().click();
  await page.getByTestId("delete-password").fill(PASSWORD);
  await page.getByTestId("delete-account").click();
  await page.getByTestId("delete-confirm-yes").click();
  await expect(page.getByTestId("login-submit")).toBeVisible();

  await page.getByTestId("login-email").fill(player.email);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("form-error")).toHaveText("E-posta veya şifre hatalı.");
});
