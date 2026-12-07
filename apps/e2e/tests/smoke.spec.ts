import { expect, test } from "@playwright/test";
import {
  befriend,
  closeReveal,
  createPlayer,
  dismissWelcome,
  login,
  PASSWORD,
  uniqueName,
} from "./helpers.js";

// Web smoke testleri (görev 8.2): oyunun ana yollarından her biri bir kez, gerçek API ve
// veritabanıyla uçtan uca denenir.

test("kullanıcı adıyla giriş, karakter, başlangıç puanı ve ana sayfa", async ({ page }) => {
  const name = uniqueName("Yeni");
  await page.goto("/login");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("login-username").fill(name);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-age").click();
  await page.getByTestId("login-submit").click();

  // Önce oyunu tanıtan ekran gelir; son sayfadaki düğme karakter oluşturmaya geçirir.
  await expect(page.getByTestId("intro-title")).toBeVisible();
  for (let i = 0; i < 4; i += 1) await page.getByTestId("intro-next").click();
  await page.getByTestId("intro-start").click();

  // Ad kullanıcı adıyla dolu gelir; avatar baştan seçilidir (önceden boştu, düğme işe yaramıyordu).
  await expect(page.getByTestId("character-name")).toHaveValue(name);
  await page.getByTestId("character-submit").click();

  // Puanlar bölünmeden önce yetenek ağaçları görünür (salt okunur, maliyetleriyle).
  await expect(page.getByText("Kaslı")).toBeVisible();
  await expect(page.getByTestId("unlock-strength")).toHaveCount(0);
  // İlk iki çubuğa sayı yazılır; Finansal kalanı (500) otomatik alır.
  await page.getByTestId("start-physical").fill("600");
  await page.getByTestId("start-mental").fill("400");
  await expect(page.getByTestId("start-financial")).toHaveValue("500");
  await page.getByTestId("start-submit").click();
  // Dağıtılan puan hemen yeteneklere harcanabilir görünür (önceden 0 yazıyordu).
  await expect(page.getByTestId("wallet-physical")).toHaveText("600");
  await page.getByTestId("start-game").click();

  // Oyun ana sayfada (İşler) açılır (T86); bekleyen seçimli olay Olaylar düğmesinden açılır.
  await closeReveal(page);
  await expect(page.getByTestId("events-pending")).toBeVisible();
  await page.getByTestId("open-events").click();
  await expect(page.getByTestId("personal-welcome")).toBeVisible();
  await page.getByTestId("personal-choose-1").click();
  await page.getByTestId("personal-welcome-close").click();
  // Ana ekran yalnızca işleri gösterir; profil sol üstteki düğmeden açılır.
  await page.goto("/");
  await closeReveal(page);
  await dismissWelcome(page);
  await expect(page.getByTestId("task-slots")).toBeVisible();
  await page.getByTestId("open-profile").click();
  await expect(page.getByTestId("greeting")).toContainText(name);
  await expect(page.getByTestId("personal-result").first()).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("points-strip")).toBeVisible();
  await expect(page.getByTestId("points-physical")).toHaveText("600");
  await expect(page.getByTestId("task-slots")).toBeVisible();
  await expect(page.getByTestId("task-slot-count")).toBeVisible();
});

test("seçimli event seçilmemişse oyun yine ana sayfada (İşler) açılır", async ({ page }) => {
  const player = await createPlayer("Kilit", { chooseEvent: false });
  await login(page, player);
  await expect(page.getByTestId("task-slots")).toBeVisible();
  await expect(page.getByTestId("events-pending")).toBeVisible();
  await page.getByTestId("open-events").click();
  await expect(page.getByTestId("personal-welcome")).toBeVisible();
  await page.getByTestId("personal-choose-0").click();
  await page.getByTestId("personal-welcome-close").click();
  await page.goto("/");
  await expect(page.getByTestId("task-slots")).toBeVisible();
});

test("yetenek ağacı sayfası: puan, ağaç, alt sekmeler, yetenek açma", async ({ page }) => {
  const player = await createPlayer("Agac");
  await login(page, player);
  await dismissWelcome(page);
  // Yetenek ağacı sekmesi yok: ana ekrandaki puan adına basınca açılır.
  await page.getByTestId("points-physical-open").click();

  // 1500 Fiziksel puan harcanmamış; ağaç ve Fiziksel/Zihinsel/Finansal sekmeleri görünür.
  await expect(page.getByTestId("wallet-physical")).toHaveText("1500");
  await expect(page.getByTestId("skills-tab-mental")).toBeVisible();
  // Çocuklukta Din, Takım ve İdeoloji ağaçları gösterilmez.
  await expect(page.getByTestId("skills-tab-religion")).toHaveCount(0);

  await page.getByTestId("unlock-strength").click();
  // Açmadan önce onay istenir; vazgeçince puan harcanmaz.
  await page.getByTestId("skill-confirm-no").click();
  await expect(page.getByTestId("wallet-physical")).toHaveText("1500");
  await page.getByTestId("unlock-strength").click();
  await page.getByTestId("skill-confirm-yes").click();
  await expect(page.getByTestId("wallet-physical")).toHaveText("1250");
  // Açılan yeteneğin sağında geliştirme düğümü belirir.
  await expect(page.getByText("Kaslı++")).toBeVisible();
  await page.getByTestId("skills-tab-mental").click();
  await expect(page.getByTestId("wallet-mental")).toHaveText("0");
});

test("puan şeridinden dokununca o yeteneğin ağacı açılır", async ({ page }) => {
  const player = await createPlayer("Serit");
  await login(page, player);
  await page.getByTestId("points-mental-open").click();
  await expect(page.getByTestId("wallet-mental")).toBeVisible();
  // Geri tuşuyla ana ekrana dönülür.
  await page.goBack();
  await expect(page.getByTestId("task-slots")).toBeVisible();
});

test("yaşam şeridi rozetleri dokununca açıklama pop-up'ı açar", async ({ page }) => {
  const player = await createPlayer("Rozet");
  await login(page, player);
  await dismissWelcome(page);
  // Yeni karakter 1. gündedir: çocukluk, 0 yaş; meslek rozeti henüz yoktur.
  await expect(page.getByTestId("strip-stage")).toContainText("0 yaş");
  await expect(page.getByTestId("strip-profession")).toHaveCount(0);

  await page.getByTestId("strip-stage").click();
  await expect(page.getByTestId("strip-popup-stages")).toBeVisible();
  await expect(page.getByTestId("stage-row-oldAge")).toBeVisible();
  await page.getByTestId("strip-popup-close").click();
  await expect(page.getByTestId("strip-popup-stages")).toHaveCount(0);

  await page.getByTestId("strip-bonus-categoryGain-mental").click();
  await expect(page.getByTestId("strip-popup-bonus")).toContainText("Zihni Açık");
  await page.getByTestId("strip-popup-close").click();

  await page.getByTestId("strip-season").click();
  await expect(page.getByTestId("strip-popup-season")).toContainText("pazartesi");
  await page.getByTestId("strip-popup-close").click();
  await expect(page.getByTestId("task-slots")).toBeVisible();
});

test("günün olayı ilk açılışta gösteriyle gelir, aynı gün tekrar çıkmaz", async ({ page }) => {
  const player = await createPlayer("Gosteri", { chooseEvent: false });
  await page.goto("/login");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("login-username").fill(player.name);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-age").click();
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("daily-event-reveal")).toBeVisible();
  await expect(page.getByTestId("daily-event-reveal-name")).not.toBeEmpty();
  // Gösteri bitmeden seçimli olay penceresi beklemede kalır.
  await expect(page.getByTestId("personal-welcome")).toHaveCount(0);
  await page.getByTestId("daily-event-reveal-close").click();
  // Gösteriden sonra ana sayfa açılır (T86); seçimli olay Olaylar düğmesinden açılır.
  await expect(page.getByTestId("events-pending")).toBeVisible();
  await page.getByTestId("open-events").click();
  await expect(page.getByTestId("personal-welcome")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("personal-welcome")).toBeVisible();
  await expect(page.getByTestId("daily-event-reveal")).toHaveCount(0);
});

test("hatalı şifre uyarısı, giriş ve çıkış", async ({ page }) => {
  const player = await createPlayer("Giris");
  await page.goto("/login");
  await page.getByTestId("language-tr").last().click();
  await page.getByTestId("login-username").fill(player.name);
  await page.getByTestId("login-password").fill("yanlis-sifre-1");
  await page.getByTestId("login-age").click();
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("form-error")).toContainText("şifre hatalı");

  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("task-slots")).toBeVisible();
  await closeReveal(page);
  await dismissWelcome(page);
  await page.getByTestId("open-profile").click();
  await expect(page.getByTestId("greeting")).toContainText(player.name);
  await page.getByTestId("logout").last().click();
  await expect(page.getByTestId("login-submit")).toBeVisible();
});

test("task başlatma", async ({ page }) => {
  const player = await createPlayer("Task");
  await login(page, player);
  await page.getByTestId("task-empty-slot").first().click();
  await page.getByTestId("task-category-physical").click();
  await page.getByTestId("task-difficulty-medium").click();
  await expect(page.getByTestId("task-card-medium").first()).toBeVisible();
  // Her kartta kategori fotoğrafı ve tür etiketi vardır (T52); sekmeler fotoğraflı gelir.
  await expect(page.getByTestId("card-photo").first()).toBeAttached();
  await expect(page.getByTestId("task-rarity-common").first()).toHaveText("Sıradan İş");
  // Kartta ve süren işte "Kazanılan yetenekler" yazısı görünür (T57).
  await expect(page.getByTestId("task-skills").first()).toContainText("Kazanılan yetenekler:");
  await page.getByTestId("task-start").first().click();
  await expect(page.getByTestId("task-run-running")).toBeVisible();
  await expect(page.getByTestId("run-skills")).toContainText("Kazanılan yetenekler:");
  await expect(page.getByTestId("task-remaining")).toBeVisible();
  // Süren işte kazanç ve kayıp görünür.
  await expect(page.getByTestId("task-pending")).toBeVisible();

  // İşi süren kategorinin sekmesi basılamaz; diğer kategoriler seçilebilir.
  await page.getByTestId("task-empty-slot").first().click();
  await expect(page.getByTestId("task-category-physical")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByTestId("task-category-busy-note")).toBeVisible();
  await page.getByTestId("task-category-physical").click({ force: true });
  await expect(page.getByTestId("task-category-physical")).not.toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByTestId("task-category-mental")).not.toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.goBack();
  await expect(page.getByTestId("task-run-running")).toBeVisible();

  // Süren işe dokununca "5 coin karşılığında işi bitirmek ister misin?" diye sorulur; giriş ödülü
  // (10 coin) yeter, iş hemen ve başarılı biter.
  await page.getByTestId("task-run-running").click();
  await expect(page.getByTestId("task-speed-up-dialog")).toBeVisible();
  await expect(page.getByTestId("task-speed-up-dialog")).toContainText(
    "5 coin karşılığında işi bitirmek ister misin?",
  );
  await expect(page.getByTestId("task-progress")).toBeAttached();
  await page.getByTestId("task-speed-up-yes").click();
  await expect(page.getByTestId("task-result")).toHaveText("Hemen bitirildi: başarılı");
  await expect(page.getByTestId("task-collect")).toBeVisible();

  // 4. slot kilitli görünür, fiyatı yazar; coin yokken dokunmak Kasa'yı açar.
  await expect(page.getByTestId("task-buy-slot")).toContainText("4. slot");
  await expect(page.getByTestId("task-buy-slot")).toContainText("5000");
  await page.getByTestId("task-buy-slot").click();
  await expect(page.getByTestId("coins-short")).toBeVisible();
});

test("gazete düğmesi: günün eventi ve seçimli event", async ({ page }) => {
  const player = await createPlayer("Event");
  await login(page, player);
  await page.getByTestId("open-events").click();
  await expect(page.getByTestId("daily-event").filter({ visible: true })).toBeVisible();
  await expect(page.getByTestId("personal-event")).toBeVisible();
});

test("arkadaşlık isteği ve mesaj", async ({ browser }) => {
  const ada = await createPlayer("Ada");
  const can = await createPlayer("Can");
  const adaPage = await (await browser.newContext({ locale: "tr-TR" })).newPage();
  const canPage = await (await browser.newContext({ locale: "tr-TR" })).newPage();
  await login(adaPage, ada);
  await login(canPage, can);

  await adaPage.getByTestId("open-messages").first().click();
  await adaPage.getByTestId("segment-messages-friends").click();
  await adaPage.getByTestId("friend-name").fill(can.name);
  await adaPage.getByTestId("friend-send").click();
  await expect(adaPage.getByTestId("friend-outgoing")).toBeVisible();

  await canPage.getByTestId("open-messages").first().click();
  await canPage.getByTestId("segment-messages-friends").click();
  await canPage.getByTestId("friends-tab-requests").click();
  await canPage.getByTestId(`friend-accept-${ada.name}`).click();

  await adaPage.reload();
  await adaPage.getByTestId("segment-messages-friends").click();
  await adaPage.getByTestId(`friend-profile-${can.name}`).click();
  // Arkadaş sayfası: ad, dönem; yetenek puanı yok.
  await expect(adaPage.getByTestId("friend-profile-name")).toHaveText(can.name);
  await expect(adaPage.getByTestId("friend-profile-stage")).toBeVisible();
  await adaPage.getByTestId("friend-profile-message").click();
  await adaPage.getByTestId("chat-input").fill("Selam, nasılsın?");
  await adaPage.getByTestId("chat-send").click();
  await expect(adaPage.getByTestId("chat-messages")).toContainText("Selam, nasılsın?");

  // Sağ üstteki mesaj simgesi mesajlar sayfasını açar.
  await canPage.goto("/");
  await canPage.getByTestId("open-messages").first().click();
  await canPage.getByTestId(`conversation-${ada.name}`).click();
  await expect(canPage.getByTestId("chat-messages")).toContainText("Selam, nasılsın?");

  // Arkadaş sayfasından çıkarma onay penceresiyle sorulur.
  await canPage.goto("/messages?segment=friends");
  await canPage.getByTestId(`friend-profile-${ada.name}`).click();
  await canPage.getByTestId("friend-profile-remove").click();
  await expect(canPage.getByTestId("friend-profile-dialog")).toBeVisible();
  await canPage.getByTestId("friend-profile-yes").click();
  await expect(canPage.getByTestId("friend-list").last()).toContainText("Henüz arkadaşın yok");
});

test("takaslar sekmesi: teklif penceresi, vergi, karşı teklif ve kabul", async ({ browser }) => {
  const ada = await createPlayer("Ada");
  const can = await createPlayer("Can", { points: { physical: 0, mental: 1500, financial: 0 } });
  await befriend(ada, can);
  const adaPage = await (await browser.newContext({ locale: "tr-TR" })).newPage();
  const canPage = await (await browser.newContext({ locale: "tr-TR" })).newPage();
  await login(adaPage, ada);
  await login(canPage, can);

  // Arkadaş profilinden "Takas": sohbet bölümünün Takaslar sekmesi açılır, teklif penceresi hazırdır.
  await adaPage.getByTestId("open-messages").first().click();
  await adaPage.getByTestId("segment-messages-friends").click();
  await adaPage.getByTestId(`friend-profile-${can.name}`).click();
  await adaPage.getByTestId("friend-profile-trade").click();
  await expect(adaPage.getByTestId("trade-form")).toBeVisible();
  await adaPage.getByTestId("trade-give-physical").click();
  await adaPage.getByTestId("trade-give-amount").fill("100");
  await adaPage.getByTestId("trade-want-mental").click();
  await adaPage.getByTestId("trade-want-amount").fill("100");
  await expect(adaPage.getByTestId("trade-tax-give")).toContainText("75");
  await expect(adaPage.getByTestId("trade-tax-want")).toContainText("75");
  await adaPage.getByTestId("trade-send").click();
  await expect(adaPage.getByTestId("trade-outgoing")).toBeVisible();

  // Can değerleri değiştirip karşı teklif verir; Ada'ya düşer.
  await canPage.getByTestId("open-messages").first().click();
  await canPage.getByTestId("segment-messages-trades").click();
  await canPage.getByTestId(`trade-counter-${ada.name}`).click();
  await canPage.getByTestId("trade-give-amount").fill("80");
  await canPage.getByTestId("trade-want-amount").fill("60");
  await canPage.getByTestId("trade-send").click();
  await expect(canPage.getByTestId("trade-outgoing")).toBeVisible();

  await adaPage.reload();
  await adaPage.getByTestId("segment-messages-trades").click();
  await adaPage.getByTestId(`trade-accept-${can.name}`).click();
  await expect(adaPage.getByTestId("trade-completed")).toBeVisible();
});

test("sıralama sayfası ve görevler sekmesi açılır", async ({ page }) => {
  const player = await createPlayer("Sira");
  await login(page, player);
  await page.getByTestId("open-profile").click();
  await page.getByTestId("open-leaderboard").click();
  await expect(page.getByTestId("leaderboard-me")).toBeVisible();
  await expect(page.getByTestId("leaderboard-me")).toContainText("sıra");
  await page.goto("/");
  await closeReveal(page);
  await dismissWelcome(page);
  await page.getByTestId("open-events").click();
  // Günün olayının ilk açılış gösterisi Olaylar sayfası açılınca çıkar.
  await closeReveal(page);
  await page.getByTestId("segment-events-quests").click();
  await expect(page.getByTestId("quests-coins").last()).toContainText("coin");
  await expect(page.getByTestId("quests-daily").last()).toBeVisible();
  await expect(page.getByTestId("quest-fill").first()).toBeAttached();
  await page.getByTestId("quests-tab-weekly").last().click();
  await expect(page.getByTestId("quests-weekly").last()).toBeVisible();
  // Sezonluk görevler kaldırıldı: sekmesi yoktur.
  await expect(page.getByTestId("quests-tab-seasonal")).toHaveCount(0);
});

test("hesap silme", async ({ page }) => {
  const player = await createPlayer("Sil");
  await login(page, player);
  await page.getByTestId("open-profile").click();
  await page.getByTestId("open-account").last().click();
  await page.getByTestId("delete-password").fill(PASSWORD);
  await page.getByTestId("delete-account").click();
  await page.getByTestId("delete-confirm-yes").click();
  await expect(page.getByTestId("login-submit")).toBeVisible();

  // Hesap silindi: aynı adla girince sıfırdan yeni hesap açılır (tanıtım ekranı gelir).
  await page.getByTestId("login-username").fill(player.name);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-age").click();
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("intro-title")).toBeVisible();
});
