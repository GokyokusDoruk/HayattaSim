import {
  isValidEmail,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@hayattasim/shared";

/** Alan hatası: ekranda `auth.errors.<kod>` metnine çevrilir. */
export type FieldError =
  "required" | "invalidEmail" | "passwordTooShort" | "tooLong" | "ageRequired";

export interface RegisterForm {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  ageConfirmed: boolean;
}

export type RegisterErrors = Partial<Record<keyof RegisterForm, FieldError>>;
export type LoginErrors = Partial<Record<"email" | "password", FieldError>>;

function nameError(value: string): FieldError | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "required";
  if (trimmed.length > NAME_MAX_LENGTH) return "tooLong";
  return undefined;
}

function emailError(value: string): FieldError | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "required";
  return isValidEmail(trimmed) ? undefined : "invalidEmail";
}

/** Sunucudaki kuralların aynısı; hatalar gönderilmeden önce ekranda gösterilir. */
export function validateRegister(form: RegisterForm): RegisterErrors {
  const errors: RegisterErrors = {
    firstName: nameError(form.firstName),
    lastName: nameError(form.lastName),
    email: emailError(form.email),
    password: !form.password
      ? "required"
      : form.password.length < PASSWORD_MIN_LENGTH
        ? "passwordTooShort"
        : form.password.length > PASSWORD_MAX_LENGTH
          ? "tooLong"
          : undefined,
    ageConfirmed: form.ageConfirmed ? undefined : "ageRequired",
  };
  return compact(errors);
}

export function validateLogin(form: { email: string; password: string }): LoginErrors {
  return compact({
    email: form.email.trim() ? undefined : "required",
    password: form.password ? undefined : "required",
  });
}

function compact<T extends object>(errors: T): T {
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v !== undefined)) as T;
}
