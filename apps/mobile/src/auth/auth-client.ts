import type { Language } from "@hayattasim/i18n";

/** Oyuncunun kendi (özel) hesap bilgisi; yalnızca kendisine gösterilir. */
export interface Account {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  language: Language;
  /** Misafir hesap: çıkışta silinir, sosyal özellikler kapalıdır. */
  isGuest: boolean;
}

interface AuthResult {
  account: Account;
  accessToken: string;
  refreshToken: string;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  ageConfirmed: boolean;
  language: Language;
}

/** Yenileme belirtecinin saklandığı yer (iOS'ta şifreli cihaz deposu, web'de tarayıcı deposu). */
export interface TokenStorage {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

/** API'nin döndürdüğü hata. `code` ekranda dile çevrilir; `status` 0 ise sunucuya ulaşılamamıştır. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(code);
  }
}

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Sunucuyla kimlik doğrulamalı konuşmayı yönetir (React'ten bağımsız, test edilebilir).
 * Erişim belirteci yalnızca bellekte tutulur; süresi dolunca (401) yenileme belirteciyle
 * bir kez sessizce yenilenir ve istek tekrarlanır.
 */
export class AuthClient {
  private accessToken: string | null = null;
  private refreshing: Promise<boolean> | null = null;
  /** Oturum sunucu tarafında düştüğünde (ör. 30 gün kullanılmadı) çağrılır. */
  onSignedOut: (() => void) | undefined;

  constructor(
    private readonly baseUrl: string,
    private readonly storage: TokenStorage,
    private readonly fetchFn: FetchFn = (input, init) => fetch(input, init),
  ) {}

  /** Açılışta kayıtlı oturumu geri yükler; oturum yoksa ya da geçersizse null. */
  async restore(): Promise<Account | null> {
    const refreshToken = await this.storage.get();
    if (!refreshToken) return null;
    try {
      return await this.accept(await this.send("POST", "/auth/refresh", { refreshToken }));
    } catch (err) {
      // Sunucuya ulaşılamadıysa belirteç saklı kalır; bir sonraki açılışta yeniden denenir.
      if (err instanceof ApiError && err.status === 401) await this.storage.clear();
      return null;
    }
  }

  async register(input: RegisterInput): Promise<Account> {
    return this.accept(await this.send("POST", "/auth/register", input));
  }

  /** Misafir girişi: yalnızca karakter adı; hesap çıkışta silinir. */
  async guest(name: string, language: Language): Promise<Account> {
    return this.accept(
      await this.send("POST", "/auth/guest", { name, ageConfirmed: true, language }),
    );
  }

  /** Kullanıcı adı + şifre: hesap yoksa açılır, varsa giriş yapılır. */
  async enter(username: string, password: string, language: Language): Promise<Account> {
    return this.accept(
      await this.send("POST", "/auth/enter", { username, password, ageConfirmed: true, language }),
    );
  }

  async login(email: string, password: string): Promise<Account> {
    return this.accept(await this.send("POST", "/auth/login", { email, password }));
  }

  /** Şifre sıfırlama bağlantısını e-postaya gönderir (e-posta kayıtlı olmasa da hata vermez). */
  async requestPasswordReset(email: string): Promise<void> {
    await this.send("POST", "/auth/password-reset/request", { email });
  }

  /** E-postadaki bağlantının belirteciyle yeni şifreyi kaydeder ve oturum açar. */
  async resetPassword(token: string, password: string): Promise<Account> {
    return this.accept(
      await this.send("POST", "/auth/password-reset/confirm", { token, password }),
    );
  }

  /** Bu cihazdaki oturumu kapatır; sunucuya ulaşılamasa bile cihazdan silinir. */
  async logout(): Promise<void> {
    const refreshToken = await this.storage.get();
    this.accessToken = null;
    await this.storage.clear();
    if (refreshToken) await this.send("POST", "/auth/logout", { refreshToken }).catch(() => {});
  }

  /**
   * Hesabı şifreyle onaylayıp kalıcı olarak siler; başarılıysa cihazdaki oturum da silinir.
   * Şifre yanlışsa `WRONG_PASSWORD` hatası verir ve oturum sürer.
   */
  async deleteAccount(password: string): Promise<void> {
    await this.request("POST", "/me/delete", { password });
    this.accessToken = null;
    await this.storage.clear();
  }

  updateLanguage(language: Language): Promise<Account> {
    return this.request("PATCH", "/me", { language });
  }

  /** Giriş gerektiren bir uç noktayı çağırır. */
  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    try {
      return await this.send<T>(method, path, body, this.accessToken);
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      if (!(await this.refreshOnce())) {
        this.onSignedOut?.();
        throw err;
      }
      return this.send<T>(method, path, body, this.accessToken);
    }
  }

  /** Anlık bildirim bağlantısı için bellekteki erişim belirteci. */
  currentAccessToken(): string | null {
    return this.accessToken;
  }

  /** Bildirim bağlantısı belirteç süresi dolduğu için reddedildiyse belirteci yeniler. */
  async refreshAccess(): Promise<boolean> {
    const ok = await this.refreshOnce();
    if (!ok) this.onSignedOut?.();
    return ok;
  }

  /** Aynı anda birden çok istek 401 alırsa yenileme yalnızca bir kez yapılır. */
  private refreshOnce(): Promise<boolean> {
    this.refreshing ??= (async () => {
      try {
        const refreshToken = await this.storage.get();
        if (!refreshToken) return false;
        await this.accept(await this.send("POST", "/auth/refresh", { refreshToken }));
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          this.accessToken = null;
          await this.storage.clear();
        }
        return false;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private async accept(result: AuthResult): Promise<Account> {
    this.accessToken = result.accessToken;
    await this.storage.set(result.refreshToken);
    return result.account;
  }

  private async send<T = AuthResult>(
    method: string,
    path: string,
    body?: unknown,
    accessToken?: string | null,
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ApiError(0, "NETWORK");
    }

    if (response.status === 204) return undefined as T;
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = (data ?? {}) as { code?: unknown; fields?: unknown };
      throw new ApiError(
        response.status,
        typeof error.code === "string" ? error.code : "UNKNOWN",
        (error.fields as Record<string, string> | undefined) ?? {},
      );
    }
    return data as T;
  }
}
