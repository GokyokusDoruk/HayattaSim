import { PASSWORD_RESET_TTL_MINUTES } from "@hayattasim/shared";
import { Link } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { errorKey } from "@/auth/error-message";
import { type FieldError, validateResetEmail } from "@/auth/validation";
import { Screen } from "@/layout/screen";
import { authStyles as styles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

/** Şifremi unuttum (T33): e-postaya şifre sıfırlama bağlantısı gönderir. */
export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<FieldError | null>(null);
  const [formError, setFormError] = useState<ReturnType<typeof errorKey> | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const found = validateResetEmail(email);
    setError(found ?? null);
    setFormError(null);
    if (found) return;
    setBusy(true);
    try {
      await authClient.requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setFormError(errorKey(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Text style={styles.title} accessibilityRole="header">
          {t("auth.forgot.title")}
        </Text>
        <Text style={styles.note}>{t("auth.forgot.intro")}</Text>
        {formError ? <FormError>{t(`auth.errors.${formError}`)}</FormError> : null}
        {sent ? (
          <Text testID="forgot-sent" accessibilityRole="alert" style={styles.notice}>
            {t("auth.forgot.sent", { minutes: PASSWORD_RESET_TTL_MINUTES })}
          </Text>
        ) : null}
        <TextField
          testID="forgot-email"
          label={t("auth.fields.email")}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          onSubmitEditing={() => void submit()}
          error={error ? t(`auth.errors.${error}`) : undefined}
        />
        <Button
          testID="forgot-submit"
          title={t("auth.forgot.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
        <Link href="/login" replace style={[styles.link, styles.center]} testID="to-login">
          {t("auth.forgot.back")}
        </Link>
      </View>
    </Screen>
  );
}
