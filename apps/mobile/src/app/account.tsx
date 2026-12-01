import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { type AccountErrorKey, accountErrorKey } from "@/auth/account-errors";
import { useAuth } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { authStyles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

/**
 * Hesap sayfası (görev 8.1): hesap bilgisi, çıkış ve hesabı kalıcı olarak silme. Silmek için şifre
 * ve ayrıca onay istenir (T33).
 */
export default function AccountScreen() {
  const { t } = useTranslation();
  const { state, logout, deleteAccount } = useAuth();
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountErrorKey | "required" | null>(null);
  const account = state.status === "signedIn" ? state.account : null;

  const ask = () => {
    if (!password) {
      setError("required");
      return;
    }
    setError(null);
    setConfirming(true);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      // Başarılıysa oturum kapanır ve giriş ekranına dönülür.
      await deleteAccount(password);
    } catch (err) {
      setError(accountErrorKey(err));
      setConfirming(false);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={authStyles.form}>
        <Text style={authStyles.title} accessibilityRole="header">
          {t("account.title")}
        </Text>
        {account?.isGuest ? (
          <View style={styles.info}>
            <Text style={styles.infoText}>{t("auth.guest.accountNote")}</Text>
          </View>
        ) : null}
        {account && !account.isGuest ? (
          <View style={styles.info}>
            {account.email.endsWith(".invalid") ? (
              // Kullanıcı adıyla açılan hesap: e-posta yoktur, soyad yer tutucudur.
              <Text style={styles.infoText}>
                {t("account.username", { name: account.firstName })}
              </Text>
            ) : (
              <>
                <Text style={styles.infoText}>
                  {t("account.name", { name: `${account.firstName} ${account.lastName}` })}
                </Text>
                <Text style={styles.infoText}>{t("account.email", { email: account.email })}</Text>
              </>
            )}
          </View>
        ) : null}
        <Button
          testID="logout"
          title={account?.isGuest ? t("auth.guest.logout") : t("auth.logout")}
          variant="secondary"
          onPress={() => void logout()}
        />

        {account?.isGuest ? null : (
          <View style={styles.danger}>
            <Text style={styles.dangerTitle} accessibilityRole="header">
              {t("account.deleteTitle")}
            </Text>
            <Text style={styles.dangerText}>{t("account.deleteInfo")}</Text>
            {error ? <FormError>{t(`account.errors.${error}`)}</FormError> : null}
            <TextField
              testID="delete-password"
              label={t("account.password")}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setConfirming(false);
              }}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
            />
            {confirming ? (
              <View testID="delete-confirm" style={styles.confirm}>
                <Text style={styles.confirmText} accessibilityRole="alert">
                  {t("account.confirm")}
                </Text>
                <Button
                  testID="delete-confirm-yes"
                  title={t("account.confirmYes")}
                  variant="danger"
                  busy={busy}
                  onPress={() => void submit()}
                />
                <Button
                  testID="delete-confirm-no"
                  title={t("account.confirmNo")}
                  variant="secondary"
                  onPress={() => setConfirming(false)}
                />
              </View>
            ) : (
              <Button
                testID="delete-account"
                title={t("account.deleteSubmit")}
                variant="danger"
                onPress={ask}
              />
            )}
          </View>
        )}
        {/* CC BY lisanslı aksesuar modellerinin atfı (assets/accessories/LICENSE.txt). */}
        <Text testID="model-credits" style={styles.credits}>
          {t("account.credits")}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  credits: { fontSize: 12, color: "#60646c" },
  info: { gap: 4 },
  infoText: { fontSize: 15, color: "#11181c" },
  danger: {
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#f4a9aa",
    backgroundColor: "#fffcfc",
  },
  dangerTitle: { fontSize: 18, fontWeight: "700", color: "#ce2c31" },
  dangerText: { fontSize: 14, color: "#11181c" },
  confirm: { gap: 10 },
  confirmText: { fontSize: 15, fontWeight: "600", color: "#11181c" },
});
