import {
  AVATAR_IDS,
  type AvatarId,
  CHARACTER_NAME_MAX_LENGTH,
  CHARACTER_NAME_MIN_LENGTH,
  DEFAULT_GENDER,
  DEFAULT_SKIN_TONE,
  type Gender,
  type SkinTone,
  validateCharacterName,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { AppearancePicker } from "@/character/appearance-picker";
import { AVATAR_EMOJI } from "@/character/avatars";
import { Character3D } from "@/character/character-3d";
import { type CreateErrorKey, createErrorKey } from "@/character/character-client";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { LastSeasonCard } from "@/leaderboard/last-season";
import { authStyles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

type ErrorKey = CreateErrorKey | "avatarRequired";

export default function CreateCharacterScreen() {
  const { t } = useTranslation();
  const { logout, state } = useAuth();
  const { create } = useCharacter();
  // Giriş ekranında yazdığı kullanıcı adı (ya da eski misafir adı) burada hazır gelir; değiştirebilir.
  const [name, setName] = useState(
    state.status === "signedIn" &&
      (state.account.isGuest || state.account.email.endsWith(".invalid"))
      ? state.account.firstName
      : "",
  );
  // Avatar baştan seçili gelir: önceden boştu ve uyarı 3B önizlemenin üstünde, ekran dışında
  // kaldığı için "Karakteri oluştur" hiçbir şey yapmıyor gibi görünüyordu.
  const [avatarId, setAvatarId] = useState<AvatarId | null>(AVATAR_IDS[0] ?? null);
  const [look, setLook] = useState<{ gender: Gender; skinTone: SkinTone }>({
    gender: DEFAULT_GENDER,
    skinTone: DEFAULT_SKIN_TONE,
  });
  const [nameError, setNameError] = useState<ErrorKey | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [formError, setFormError] = useState<ErrorKey | null>(null);
  const [busy, setBusy] = useState(false);

  const message = (key: ErrorKey) =>
    t(`character.errors.${key}`, {
      min: CHARACTER_NAME_MIN_LENGTH,
      max: CHARACTER_NAME_MAX_LENGTH,
    });

  const submit = async () => {
    const localError = validateCharacterName(name) ?? null;
    setNameError(localError);
    setAvatarError(!avatarId);
    setFormError(null);
    if (localError || !avatarId) {
      // Uyarı yukarıda kalabilir; düğmenin hemen üstünde de gösterilir.
      setFormError(localError ?? "avatarRequired");
      return;
    }
    setBusy(true);
    try {
      await create({ name, avatarId, ...look });
    } catch (err) {
      const { field, key } = createErrorKey(err);
      if (field) setNameError(key);
      else setFormError(key);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={authStyles.form}>
        <LastSeasonCard />
        <Text style={authStyles.title} accessibilityRole="header">
          {t("character.create.title")}
        </Text>
        <Text style={authStyles.note}>{t("character.create.intro")}</Text>
        <TextField
          testID="character-name"
          label={t("character.create.name")}
          hint={t("character.create.nameHint", {
            min: CHARACTER_NAME_MIN_LENGTH,
            max: CHARACTER_NAME_MAX_LENGTH,
          })}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoComplete="off"
          autoCorrect={false}
          maxLength={CHARACTER_NAME_MAX_LENGTH + 10}
          error={nameError ? message(nameError) : undefined}
        />
        <View style={styles.field}>
          <Text style={styles.label}>{t("character.create.avatar")}</Text>
          <View style={styles.avatars} accessibilityRole="radiogroup">
            {AVATAR_IDS.map((id) => {
              const selected = id === avatarId;
              return (
                <Pressable
                  key={id}
                  testID={`avatar-${id}`}
                  accessibilityRole="radio"
                  accessibilityLabel={t(`character.avatars.${id}`)}
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    setAvatarId(id);
                    setAvatarError(false);
                  }}
                  style={[styles.avatar, selected && styles.avatarSelected]}
                >
                  <Text style={styles.avatarEmoji}>{AVATAR_EMOJI[id]}</Text>
                </Pressable>
              );
            })}
          </View>
          {avatarError ? (
            <Text testID="avatar-error" style={styles.error}>
              {message("avatarRequired")}
            </Text>
          ) : null}
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t("character.appearance.title")}</Text>
          <Text style={styles.note}>{t("character.appearance.fixedNote")}</Text>
          <Character3D
            gender={look.gender}
            skinTone={look.skinTone}
            stage="childhood"
            height={260}
          />
          <AppearancePicker gender={look.gender} skinTone={look.skinTone} onChange={setLook} />
        </View>
        {formError ? <FormError>{message(formError)}</FormError> : null}
        <Button
          testID="character-submit"
          title={t("character.create.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
        <Button
          testID="logout"
          title={t("auth.logout")}
          variant="secondary"
          onPress={() => void logout()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  note: { fontSize: 13, color: "#60646c" },
  avatars: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarSelected: { borderColor: "#11181c", backgroundColor: "#eef1f4" },
  avatarEmoji: { fontSize: 32 },
  error: { fontSize: 13, color: "#ce2c31" },
});
