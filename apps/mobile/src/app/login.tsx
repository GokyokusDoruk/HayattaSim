import {
  CHARACTER_NAME_MAX_LENGTH,
  CHARACTER_NAME_MIN_LENGTH,
  MINIMUM_AGE,
  PLAYER_PASSWORD_MIN_LENGTH,
  validateCharacterName,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { errorKey } from "@/auth/error-message";
import { Screen } from "@/layout/screen";
import { authStyles as styles } from "@/ui/auth-styles";
import { Button, Checkbox, FormError, TextField } from "@/ui/form";

/**
 * Tek giriş ekranı (Doruk, 2026-11-30): kayıt, e-posta ve şifre sıfırlama yok. Kullanıcı adı ve şifre
 * yazılır; bu adla hesap yoksa açılır, varsa şifreyle girilir ve oyuncu doğrudan oyuna geçer.
 */
export default function LoginScreen() {
  const { t } = useTranslation();
  const { enter } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [age, setAge] = useState(false);
  const [nameError, setNameError] = useState<ReturnType<typeof validateCharacterName> | null>(null);
  const [passwordError, setPasswordError] = useState(false);
  const [ageError, setAgeError] = useState(false);
  const [formError, setFormError] = useState<ReturnType<typeof errorKey> | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const invalidName = validateCharacterName(username) ?? null;
    const shortPassword = password.length < PLAYER_PASSWORD_MIN_LENGTH;
    setNameError(invalidName);
    setPasswordError(shortPassword);
    setAgeError(!age);
    setFormError(null);
    if (invalidName || shortPassword || !age) return;
    setBusy(true);
    try {
      await enter(username, password);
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
        <Text style={styles.note}>{t("auth.login.intro")}</Text>
        {formError ? <FormError>{t(`auth.errors.${formError}`)}</FormError> : null}
        <TextField
          testID="login-username"
          label={t("auth.login.username")}
          hint={t("auth.login.usernameHint", {
            min: CHARACTER_NAME_MIN_LENGTH,
            max: CHARACTER_NAME_MAX_LENGTH,
          })}
          value={username}
          onChangeText={(v) => {
            setUsername(v);
            setNameError(null);
          }}
          autoCapitalize="none"
          autoComplete="username"
          autoCorrect={false}
          maxLength={CHARACTER_NAME_MAX_LENGTH + 10}
          error={
            nameError
              ? t(`character.errors.${nameError}`, {
                  min: CHARACTER_NAME_MIN_LENGTH,
                  max: CHARACTER_NAME_MAX_LENGTH,
                })
              : undefined
          }
        />
        <TextField
          testID="login-password"
          label={t("auth.fields.password")}
          hint={t("auth.fields.passwordHint", { min: PLAYER_PASSWORD_MIN_LENGTH })}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setPasswordError(false);
          }}
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={() => void submit()}
          error={
            passwordError
              ? t("auth.errors.passwordTooShort", { min: PLAYER_PASSWORD_MIN_LENGTH })
              : undefined
          }
        />
        <Checkbox
          testID="login-age"
          label={t("auth.guest.ageConfirm", { age: MINIMUM_AGE })}
          checked={age}
          onChange={(v) => {
            setAge(v);
            setAgeError(false);
          }}
          error={ageError ? t("auth.errors.ageRequired", { age: MINIMUM_AGE }) : undefined}
        />
        <Button
          testID="login-submit"
          title={t("auth.login.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
      </View>
    </Screen>
  );
}
