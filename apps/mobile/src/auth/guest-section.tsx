import {
  CHARACTER_NAME_MAX_LENGTH,
  CHARACTER_NAME_MIN_LENGTH,
  GUEST_IDLE_HOURS,
  MINIMUM_AGE,
  validateCharacterName,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { errorKey } from "@/auth/error-message";
import { authStyles } from "@/ui/auth-styles";
import { Button, Checkbox, FormError, TextField } from "@/ui/form";

/**
 * Giriş ekranındaki misafir girişi: yalnızca karakter adı. Hesap ve şifre yoktur; karakter çıkışta
 * ya da `GUEST_IDLE_HOURS` saat girilmezse silinir. Uyarı, kayıt olmaya teşvik eder.
 */
export function GuestSection() {
  const { t } = useTranslation();
  const { guest } = useAuth();
  const [name, setName] = useState("");
  const [age, setAge] = useState(false);
  const [nameError, setNameError] = useState<ReturnType<typeof validateCharacterName> | null>(null);
  const [ageError, setAgeError] = useState(false);
  const [formError, setFormError] = useState<ReturnType<typeof errorKey> | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const invalid = validateCharacterName(name);
    setNameError(invalid ?? null);
    setAgeError(!age);
    setFormError(null);
    if (invalid || !age) return;
    setBusy(true);
    try {
      await guest(name);
    } catch (err) {
      setFormError(errorKey(err));
      setBusy(false);
    }
  };

  return (
    <View style={styles.box} testID="guest-section">
      <Text style={authStyles.title} accessibilityRole="header">
        {t("auth.guest.title")}
      </Text>
      <Text style={authStyles.note}>{t("auth.guest.intro")}</Text>
      <View style={styles.warning} accessibilityRole="alert">
        <Text style={styles.warningTitle}>⚠️ {t("auth.guest.warningTitle")}</Text>
        <Text style={styles.warningText}>
          {t("auth.guest.warning", { hours: GUEST_IDLE_HOURS })}
        </Text>
      </View>
      {formError ? <FormError>{t(`auth.errors.${formError}`)}</FormError> : null}
      <TextField
        testID="guest-name"
        label={t("auth.guest.name")}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="off"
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
        onSubmitEditing={() => void submit()}
      />
      <Checkbox
        testID="guest-age"
        label={t("auth.guest.ageConfirm", { age: MINIMUM_AGE })}
        checked={age}
        onChange={(v) => {
          setAge(v);
          setAgeError(false);
        }}
        error={ageError ? t("auth.errors.ageRequired", { age: MINIMUM_AGE }) : undefined}
      />
      <Button
        testID="guest-submit"
        title={t("auth.guest.submit")}
        variant="secondary"
        busy={busy}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12, marginTop: 24, paddingTop: 24, borderTopWidth: 1, borderTopColor: "#e0e1e6" },
  warning: {
    padding: 12,
    gap: 4,
    borderRadius: 10,
    backgroundColor: "#fff4e0",
    borderWidth: 1,
    borderColor: "#f5a623",
  },
  warningTitle: { fontSize: 15, fontWeight: "700", color: "#7a4a00" },
  warningText: { fontSize: 14, lineHeight: 20, color: "#5c3a00" },
});
