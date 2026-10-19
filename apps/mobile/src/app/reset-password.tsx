import { MINIMUM_AGE, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@hayattasim/shared";
import { Link, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { errorKey } from "@/auth/error-message";
import { type FieldError, validateNewPassword } from "@/auth/validation";
import { Screen } from "@/layout/screen";
import { authStyles as styles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

/**
 * E-postadaki şifre sıfırlama bağlantısı buraya açılır (`/reset-password?token=…`). Yeni şifre
 * kaydedilince oyuncu giriş yapmış olur (T33).
 */
export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const { resetPassword } = useAuth();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<FieldError | null>(null);
  const [formError, setFormError] = useState<ReturnType<typeof errorKey> | null>(
    token ? null : "invalidResetToken",
  );
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const found = validateNewPassword(password);
    setError(found ?? null);
    if (found || !token) return;
    setFormError(null);
    setBusy(true);
    try {
      // Başarılıysa oturum açılır ve ana sayfaya geçilir.
      await resetPassword(token, password);
    } catch (err) {
      setFormError(errorKey(err));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Text style={styles.title} accessibilityRole="header">
          {t("auth.reset.title")}
        </Text>
        <Text style={styles.note}>{t("auth.reset.intro")}</Text>
        {formError ? <FormError>{t(`auth.errors.${formError}`)}</FormError> : null}
        <TextField
          testID="reset-password"
          label={t("auth.reset.password")}
          hint={t("auth.fields.passwordHint", { min: PASSWORD_MIN_LENGTH })}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={() => void submit()}
          error={
            error
              ? t(`auth.errors.${error}`, {
                  min: PASSWORD_MIN_LENGTH,
                  max: PASSWORD_MAX_LENGTH,
                  age: MINIMUM_AGE,
                })
              : undefined
          }
        />
        <Button
          testID="reset-submit"
          title={t("auth.reset.submit")}
          busy={busy}
          disabled={!token}
          onPress={() => void submit()}
        />
        {formError === "invalidResetToken" ? (
          <Link
            href="/forgot-password"
            replace
            style={[styles.link, styles.center]}
            testID="to-forgot"
          >
            {t("auth.reset.requestNew")}
          </Link>
        ) : null}
      </View>
    </Screen>
  );
}
