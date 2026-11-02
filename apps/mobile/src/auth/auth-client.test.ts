import { beforeEach, describe, expect, it } from "vitest";

import { ApiError, AuthClient, type TokenStorage } from "./auth-client";

const account = {
  id: "1",
  email: "ada@example.com",
  firstName: "Ada",
  lastName: "Yılmaz",
  language: "en",
  isGuest: false,
};

function memoryStorage(initial: string | null = null): TokenStorage & { token: string | null } {
  return {
    token: initial,
    async get() {
      return this.token;
    },
    async set(token) {
      this.token = token;
    },
    async clear() {
      this.token = null;
    },
  };
}

interface Call {
  method: string;
  path: string;
  body: unknown;
  auth: string | undefined;
}

/** Sahte sunucu: geçerli yenileme belirteci "r1"den başlar, her yenilemede değişir. */
function fakeServer() {
  const calls: Call[] = [];
  let validRefresh = "r1";
  let validAccess = "a1";
  let counter = 1;
  let down = false;

  const json = (status: number, data: unknown) =>
    new Response(status === 204 ? null : JSON.stringify(data), { status });
  const issue = () => {
    counter += 1;
    validRefresh = `r${counter}`;
    validAccess = `a${counter}`;
    return json(200, { account, accessToken: validAccess, refreshToken: validRefresh });
  };

  const fetchFn = async (url: string, init?: RequestInit) => {
    if (down) throw new TypeError("Failed to fetch");
    const path = url.replace("http://api.test", "");
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    const auth = (init?.headers as Record<string, string>).Authorization;
    calls.push({ method: init?.method ?? "GET", path, body, auth });

    switch (path) {
      case "/auth/login":
        return body.password === "dogru" ? issue() : json(401, { code: "INVALID_CREDENTIALS" });
      case "/auth/refresh":
        return body.refreshToken === validRefresh
          ? issue()
          : json(401, { code: "INVALID_SESSION" });
      case "/auth/logout":
        return json(204, null);
      case "/auth/password-reset/request":
        return json(204, null);
      case "/auth/password-reset/confirm":
        return body.token === "t1" ? issue() : json(400, { code: "INVALID_RESET_TOKEN" });
      case "/me/delete":
        if (auth !== `Bearer ${validAccess}`) return json(401, { code: "UNAUTHORIZED" });
        return body.password === "dogru" ? json(204, null) : json(403, { code: "WRONG_PASSWORD" });
      case "/me":
        return auth === `Bearer ${validAccess}`
          ? json(200, { ...account, language: body?.language ?? account.language })
          : json(401, { code: "UNAUTHORIZED" });
      default:
        return json(404, {});
    }
  };

  return {
    calls,
    fetchFn,
    expireAccess: () => (validAccess = "süresi-dolmuş"),
    killSession: () => (validRefresh = "yok"),
    setDown: (value: boolean) => (down = value),
  };
}

describe("AuthClient", () => {
  let server: ReturnType<typeof fakeServer>;
  let storage: ReturnType<typeof memoryStorage>;
  let client: AuthClient;

  beforeEach(() => {
    server = fakeServer();
    storage = memoryStorage();
    client = new AuthClient("http://api.test", storage, server.fetchFn);
  });

  it("giriş yenileme belirtecini saklar ve hesabı döner", async () => {
    expect(await client.login("ada@example.com", "dogru")).toEqual(account);
    expect(storage.token).toBe("r2");
  });

  it("hatalı girişte sunucunun hata kodunu verir, hiçbir şey saklamaz", async () => {
    await expect(client.login("ada@example.com", "yanlis")).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
    });
    expect(storage.token).toBeNull();
  });

  it("sunucuya ulaşılamazsa NETWORK hatası verir", async () => {
    server.setDown(true);
    const err = await client.login("a", "b").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0, code: "NETWORK" });
  });

  describe("açılışta oturumu geri yükleme", () => {
    it("kayıtlı belirteçle hesabı getirir ve belirteci yeniler", async () => {
      storage.token = "r1";
      expect(await client.restore()).toEqual(account);
      expect(storage.token).toBe("r2");
    });

    it("belirteç yoksa sunucuya hiç sormaz", async () => {
      expect(await client.restore()).toBeNull();
      expect(server.calls).toHaveLength(0);
    });

    it("oturum sunucuda düşmüşse belirteci siler", async () => {
      storage.token = "eski";
      expect(await client.restore()).toBeNull();
      expect(storage.token).toBeNull();
    });

    it("sunucuya ulaşılamazsa belirteci silmez (sonra yeniden denenir)", async () => {
      storage.token = "r1";
      server.setDown(true);
      expect(await client.restore()).toBeNull();
      expect(storage.token).toBe("r1");
    });
  });

  it("erişim belirtecinin süresi dolunca bir kez yeniler ve isteği tekrarlar", async () => {
    await client.login("ada@example.com", "dogru");
    server.expireAccess();
    const updated = await client.updateLanguage("tr");
    expect(updated.language).toBe("tr");
    expect(server.calls.map((c) => c.path)).toEqual(["/auth/login", "/me", "/auth/refresh", "/me"]);
  });

  it("aynı anda gelen 401'lerde tek yenileme yapılır", async () => {
    await client.login("ada@example.com", "dogru");
    server.expireAccess();
    await Promise.all([client.updateLanguage("tr"), client.updateLanguage("en")]);
    expect(server.calls.filter((c) => c.path === "/auth/refresh")).toHaveLength(1);
  });

  it("oturum düşmüşse çıkış bildirimi yapar ve belirteci siler", async () => {
    await client.login("ada@example.com", "dogru");
    let signedOut = false;
    client.onSignedOut = () => (signedOut = true);
    server.expireAccess();
    server.killSession();
    await expect(client.updateLanguage("tr")).rejects.toMatchObject({ status: 401 });
    expect(signedOut).toBe(true);
    expect(storage.token).toBeNull();
  });

  it("çıkış belirteci cihazdan siler, sunucu kapalı olsa bile", async () => {
    await client.login("ada@example.com", "dogru");
    server.setDown(true);
    await client.logout();
    expect(storage.token).toBeNull();
  });

  it("hesap silinince cihazdaki oturum da silinir; yanlış şifrede oturum sürer", async () => {
    await client.login("ada@example.com", "dogru");
    await expect(client.deleteAccount("yanlis")).rejects.toMatchObject({
      status: 403,
      code: "WRONG_PASSWORD",
    });
    expect(storage.token).toBe("r2");
    await client.deleteAccount("dogru");
    expect(storage.token).toBeNull();
    expect(client.currentAccessToken()).toBeNull();
  });

  it("şifre sıfırlama bağlantısıyla yeni şifre kaydedilince oturum açılır", async () => {
    await client.requestPasswordReset("ada@example.com");
    await expect(client.resetPassword("eski", "yeni-sifre-1")).rejects.toMatchObject({
      code: "INVALID_RESET_TOKEN",
    });
    expect(storage.token).toBeNull();
    expect(await client.resetPassword("t1", "yeni-sifre-1")).toEqual(account);
    expect(storage.token).toBe("r2");
  });
});
