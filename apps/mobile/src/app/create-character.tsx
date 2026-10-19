import {
  AVATAR_IDS,
  type AvatarId,
  CHARACTER_NAME_MAX_LENGTH,
  CHARACTER_NAME_MIN_LENGTH,
  validateCharacterName,
} from "@hayattasim/shared";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { type CreateErrorKey, createErrorKey } from "@/character/character-client";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { LastSeasonCard } from "@/leaderboard/last-season";
import { authStyles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

type ErrorKey = CreateErrorKey | "avatarRequired";

export default function CreateCharacterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { logout } = useAuth();
  const { create } = useCharacter();
  const [name, setName] = useState("");
  const [avatarId, setAvatarId] = useState<AvatarId | null>(null);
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
    if (localError || !avatarId) return;
    setBusy(true);
    try {
      await create({ name, avatarId });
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
        {formError ? <FormError>{message(formError)}</FormError> : null}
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
        <Button
          testID="character-submit"
          title={t("character.create.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
        <Button
          testID="open-account"
          title={t("account.open")}
          variant="secondary"
          onPress={() => router.push("/account")}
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
