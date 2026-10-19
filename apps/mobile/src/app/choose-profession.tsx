import { PROFESSION_ATTRIBUTE, type Profession, PROFESSIONS } from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import {
  chooseProfession,
  type ProfessionErrorKey,
  professionErrorKey,
} from "@/character/character-client";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { authStyles } from "@/ui/auth-styles";
import { Button, FormError } from "@/ui/form";

/**
 * Zorunlu meslek seçimi (game-rules §5, §7): 11. gün ve sonrasında meslek seçmemiş oyuncu ilk
 * girişte bu ekranı görür. Meslek sezon sonuna kadar değişmez.
 */
export default function ChooseProfessionScreen() {
  const { t } = useTranslation();
  const { replace, reload } = useCharacter();
  const [profession, setProfession] = useState<Profession | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ProfessionErrorKey | "pickOne" | null>(null);

  const ask = () => {
    if (!profession) setError("pickOne");
    else setConfirming(true);
  };

  const submit = async () => {
    if (!profession) return;
    setBusy(true);
    setError(null);
    try {
      replace(await chooseProfession(authClient, profession));
    } catch (err) {
      const key = professionErrorKey(err);
      // Başka bir cihazda zaten seçildiyse sunucudaki mesleği yükle.
      if (key === "PROFESSION_ALREADY_CHOSEN") reload();
      else setError(key);
      setConfirming(false);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={authStyles.form}>
        <Text style={authStyles.title} accessibilityRole="header">
          {t("profession.title")}
        </Text>
        <Text style={authStyles.note}>{t("profession.intro")}</Text>
        {error ? <FormError>{t(`profession.errors.${error}`)}</FormError> : null}
        <View style={styles.options} accessibilityRole="radiogroup">
          {PROFESSIONS.map((id) => {
            const selected = id === profession;
            return (
              <Pressable
                key={id}
                testID={`profession-${id}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                disabled={confirming}
                onPress={() => {
                  setError(null);
                  setProfession(id);
                }}
                style={[styles.option, selected && styles.optionSelected]}
              >
                <Text style={styles.name}>{t(`profession.names.${id}`)}</Text>
                <Text style={styles.detail}>{t(`profession.bonus.${id}`)}</Text>
                <Text style={styles.detail}>
                  {t("profession.happiness", {
                    category: t(`categories.${PROFESSION_ATTRIBUTE[id]}`),
                  })}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={authStyles.note}>{t("profession.note")}</Text>
        {confirming && profession ? (
          // Meslek sezon sonuna kadar değişmediği için seçimden önce onay istenir (Doruk, T14).
          <View testID="profession-confirm" style={styles.confirm}>
            <Text style={styles.confirmText}>
              {t("profession.confirm", { name: t(`profession.names.${profession}`) })}
            </Text>
            <Button
              testID="profession-confirm-yes"
              title={t("profession.confirmYes")}
              busy={busy}
              onPress={() => void submit()}
            />
            <Button
              testID="profession-confirm-no"
              title={t("profession.confirmNo")}
              variant="secondary"
              onPress={() => setConfirming(false)}
            />
          </View>
        ) : (
          <Button testID="profession-submit" title={t("profession.submit")} onPress={ask} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: 10 },
  option: {
    gap: 4,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  optionSelected: { borderColor: "#11181c", backgroundColor: "#eef1f4" },
  name: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  detail: { fontSize: 14, color: "#60646c" },
  confirm: {
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#11181c",
    backgroundColor: "#ffffff",
  },
  confirmText: { fontSize: 15, fontWeight: "600", color: "#11181c" },
});
