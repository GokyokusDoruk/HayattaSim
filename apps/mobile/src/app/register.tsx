import {
  MINIMUM_AGE,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@hayattasim/shared";
import { Link } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { errorKey } from "@/auth/error-message";
import {
  type FieldError,
  type RegisterErrors,
  type RegisterForm,
  validateRegister,
} from "@/auth/validation";
import { Screen } from "@/layout/screen";
import { authStyles as styles } from "@/ui/auth-styles";
import { Button, Checkbox, FormError, TextField } from "@/ui/form";

const EMPTY: RegisterForm = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  ageConfirmed: false,
};

export default function RegisterScreen() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const [form, setForm] = useState<RegisterForm>(EMPTY);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<ReturnType<typeof errorKey> | null>(null);
  const [busy, setBusy] = useState(false);

  const set =
    <K extends keyof RegisterForm>(key: K) =>
    (value: RegisterForm[K]) =>
      setForm((current) => ({ ...current, [key]: value }));

  const message = (error: FieldError | undefined, max = NAME_MAX_LENGTH) =>
    error && t(`auth.errors.${error}`, { min: PASSWORD_MIN_LENGTH, max, age: MINIMUM_AGE });

  const submit = async () => {
    const found = validateRegister(form);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await register(form);
    } catch (err) {
      setFormError(errorKey(err));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Text style={styles.title} accessibilityRole="header">
          {t("auth.register.title")}
        </Text>
        {formError ? <FormError>{t(`auth.errors.${formError}`)}</FormError> : null}
        <TextField
          testID="register-first-name"
          label={t("auth.fields.firstName")}
          value={form.firstName}
          onChangeText={set("firstName")}
          autoComplete="given-name"
          maxLength={NAME_MAX_LENGTH}
          error={message(errors.firstName)}
        />
        <TextField
          testID="register-last-name"
          label={t("auth.fields.lastName")}
          value={form.lastName}
          onChangeText={set("lastName")}
          autoComplete="family-name"
          maxLength={NAME_MAX_LENGTH}
          error={message(errors.lastName)}
        />
        <TextField
          testID="register-email"
          label={t("auth.fields.email")}
          value={form.email}
          onChangeText={set("email")}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          error={message(errors.email)}
        />
        <TextField
          testID="register-password"
          label={t("auth.fields.password")}
          hint={t("auth.fields.passwordHint", { min: PASSWORD_MIN_LENGTH })}
          value={form.password}
          onChangeText={set("password")}
          secureTextEntry
          autoComplete="new-password"
          error={message(errors.password, PASSWORD_MAX_LENGTH)}
        />
        <Checkbox
          testID="register-age"
          label={t("auth.register.ageConfirm", { age: MINIMUM_AGE })}
          checked={form.ageConfirmed}
          onChange={set("ageConfirmed")}
          error={message(errors.ageConfirmed)}
        />
        <Text style={styles.note}>{t("auth.register.privacyNote")}</Text>
        <Button
          testID="register-submit"
          title={t("auth.register.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
        <Text style={styles.switch}>
          {t("auth.register.haveAccount")}{" "}
          <Link href="/login" replace style={styles.link} testID="to-login">
            {t("auth.register.toLogin")}
          </Link>
        </Text>
      </View>
    </Screen>
  );
}
