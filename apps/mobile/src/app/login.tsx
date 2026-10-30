import { Link } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { errorKey } from "@/auth/error-message";
import { type LoginErrors, validateLogin } from "@/auth/validation";
import { Screen } from "@/layout/screen";
import { authStyles as styles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

export default function LoginScreen() {
  const { t } = useTranslation();
  const { login } = useAuth();
  // Yerel geliştirmede kolay giriş: bilgiler apps/mobile/.env'den (git'e girmez) gelir, yalnız geliştirme derlemesinde.
  const [email, setEmail] = useState(
    __DEV__ ? (process.env.EXPO_PUBLIC_DEV_LOGIN_EMAIL ?? "") : "",
  );
  const [password, setPassword] = useState(
    __DEV__ ? (process.env.EXPO_PUBLIC_DEV_LOGIN_PASSWORD ?? "") : "",
  );
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<ReturnType<typeof errorKey> | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const found = validateLogin({ email, password });
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setFormError(errorKey(err));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Text style={styles.title} accessibilityRole="header">
          {t("auth.login.title")}
        </Text>
        {formError ? <FormError>{t(`auth.errors.${formError}`)}</FormError> : null}
        <TextField
          testID="login-email"
          label={t("auth.fields.email")}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          error={errors.email && t(`auth.errors.${errors.email}`)}
        />
        <TextField
          testID="login-password"
          label={t("auth.fields.password")}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={() => void submit()}
          error={errors.password && t(`auth.errors.${errors.password}`)}
        />
        <Button
          testID="login-submit"
          title={t("auth.login.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
        <Link href="/forgot-password" style={[styles.link, styles.center]} testID="to-forgot">
          {t("auth.login.forgot")}
        </Link>
        <Text style={styles.switch}>
          {t("auth.login.noAccount")}{" "}
          <Link href="/register" replace style={styles.link} testID="to-register">
            {t("auth.login.toRegister")}
          </Link>
        </Text>
      </View>
    </Screen>
  );
}
