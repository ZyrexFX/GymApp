import { useFocusEffect, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { MessageSquare, ShieldCheck } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { ProfileCard } from "@/features/profile/components/ProfileCard";
import { RewardSummary } from "@/features/profile/components/RewardSummary";
import { usePublicProfileCard } from "@/features/profile/hooks/usePublicProfileCard";
import { useAuth } from "@/shared/auth/AuthProvider";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { uploadAvatar } from "@/shared/lib/image";
import { supabase } from "@/shared/supabase/client";
import { colors, spacing } from "@/shared/theme/tokens";
import { AppText } from "@/shared/ui/AppText";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { InlineNotice } from "@/shared/ui/InlineNotice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Screen, useResponsive } from "@/shared/ui/Screen";
import { SectionHeader } from "@/shared/ui/SectionHeader";

export default function ProfileScreen() {
  const { t, locale } = useI18n();
  const { profile, updateProfile } = useAuth();
  const { card, avatarUrl, loading, error, refresh } = usePublicProfileCard(profile?.id);
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const id = locale === "id";
  const [items, setItems] = useState<{ kind: string; item: string }[]>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);
  const cosmetics = card?.cosmetics as Record<string, string> | undefined;
  const reloadItems = useCallback(async (signal?: AbortSignal) => {
    const query = supabase?.rpc("get_my_profile_items");
    const result = await (signal ? query?.abortSignal(signal) : query);
    if (signal?.aborted) return;
    if (!result?.data || result.error) return setFailed(true);
    setItems(result.data);
    setFailed(false);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void reloadItems(controller.signal);
      return () => controller.abort();
    }, [reloadItems]),
  );

  async function change(slot?: string, item?: string) {
    if (!supabase || !profile || acting.current) return;
    acting.current = true;
    setBusy(true);
    setFailed(false);
    try {
      if (slot) {
        const { data, error: slotError } = await supabase.rpc("set_my_profile_slot", {
          p_slot: slot,
          p_item: item ?? "",
        });
        if (slotError || !data) throw new Error("loadout_rejected");
      } else {
        const selected = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          exif: false,
        });
        if (selected.canceled) return;
        const { path } = await uploadAvatar(supabase, profile.id, selected.assets[0]);
        const { error: updateError } = await updateProfile({ avatar_url: path });
        if (updateError) throw updateError;
      }
      await refresh();
    } catch {
      setFailed(true);
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen>
      <PageHeader
        eyebrow={t("profile.eyebrow")}
        title={t("profile.title")}
        subtitle={t("profile.description")}
        action={
          <Button
            label={t("profile.public.viewProfile")}
            variant="secondary"
            size="sm"
            disabled={!profile}
            onPress={() => profile && router.push(`/u/${profile.id}`)}
          />
        }
      />

      <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
        <View style={styles.main}>
          <View style={styles.section}>
            <SectionHeader title={t("profile.yourCard")} />
            {loading ? (
              <Card>
                <AppText variant="small" tone="dim">
                  {t("profile.public.loading")}
                </AppText>
              </Card>
            ) : card ? (
              <ProfileCard card={card} avatarUrl={avatarUrl} />
            ) : (
              <Card>
                <AppText variant="small">{t("profile.statusBody")}</AppText>
              </Card>
            )}
          </View>

          {error ? <InlineNotice tone="danger" body={t("errors.generic")} /> : null}
          <Card style={styles.section}>
            <SectionHeader title={id ? "Dekorasi profil" : "Profile decorations"} />
            <Button
              label={id ? "Ganti foto profil" : "Change profile photo"}
              disabled={busy}
              onPress={() => void change()}
            />
            {failed && (
              <>
                <InlineNotice
                  tone="danger"
                  body={
                    id
                      ? "Perubahan gagal. Coba lagi. Foto harus JPG, PNG, atau WebP maksimal 5 MB."
                      : "Could not complete the request. Try again. Photos must be JPG, PNG, or WebP up to 5 MB."
                  }
                />
                <Button
                  label={id ? "Muat ulang koleksi" : "Reload collection"}
                  onPress={() => void reloadItems()}
                />
              </>
            )}
            {!items && !failed && (
              <AppText accessibilityLiveRegion="polite">
                {id ? "Memuat koleksi…" : "Loading collection…"}
              </AppText>
            )}
            {items?.length === 0 && (
              <AppText tone="muted">
                {id ? "Belum punya dekorasi untuk dipasang." : "No decorations to equip yet."}
              </AppText>
            )}
            {(
              [
                "title",
                "frame",
                "banner",
                "name_color",
                "background",
                "sticker_1",
                "sticker_2",
                "sticker_3",
              ] as const
            ).map((slot, index) => {
              const options = items?.filter(({ kind }) => kind === (index >= 5 ? "sticker" : slot));
              if (!options?.length) return null;
              const label = (
                id
                  ? [
                      "Title",
                      "Bingkai",
                      "Banner",
                      "Warna nama",
                      "Latar",
                      "Stiker 1",
                      "Stiker 2",
                      "Stiker 3",
                    ]
                  : [
                      "Title",
                      "Frame",
                      "Banner",
                      "Name color",
                      "Background",
                      "Sticker 1",
                      "Sticker 2",
                      "Sticker 3",
                    ]
              )[index];
              return (
                <View key={slot} style={{ gap: spacing.xs }}>
                  <AppText variant="smallStrong">{label}</AppText>
                  {options.map(({ item }) => {
                    const equipped = cosmetics?.[slot] === item;
                    const name =
                      (
                        {
                          skill_strength: "Ironclad",
                          skill_endurance: "Marathoner",
                          skill_nutrition: "Macro Master",
                          skill_discipline: "Unbroken",
                        } as Record<string, string>
                      )[item] ??
                      (
                        {
                          common: id ? "Umum" : "Common",
                          rare: id ? "Langka" : "Rare",
                          epic: id ? "Epik" : "Epic",
                        } as Record<string, string>
                      )[item.split("_").at(-1) ?? ""] ??
                      item;
                    return (
                      <Button
                        key={item}
                        variant="secondary"
                        disabled={
                          busy ||
                          (!equipped &&
                            index >= 5 &&
                            Object.entries(cosmetics ?? {}).some(
                              ([key, value]) => key.startsWith("sticker_") && value === item,
                            ))
                        }
                        label={`${equipped ? (id ? "Lepas" : "Remove") : id ? "Pasang" : "Equip"} ${label}: ${name}`}
                        onPress={() => void change(slot, equipped ? undefined : item)}
                      />
                    );
                  })}
                </View>
              );
            })}
          </Card>

          <View style={styles.section}>
            <SectionHeader title={t("profile.postsTitle")} />
            <EmptyState
              icon={<MessageSquare size={26} color={colors.textMuted} strokeWidth={2} />}
              title={t("profile.postsTitle")}
              body={t("profile.postsEmpty")}
            />
          </View>
        </View>

        <View style={[styles.side, isDesktop && styles.sideDesktop]}>
          <RewardSummary />
          <Card tone="sunken" style={styles.privacyCard}>
            <View style={styles.privacyHead}>
              <ShieldCheck size={18} color={colors.accent} strokeWidth={2} />
              <AppText variant="smallStrong">{t("settings.privacy.title")}</AppText>
            </View>
            <AppText variant="tiny" style={styles.privacyBody}>
              {t("profile.publicNote")}
            </AppText>
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: {
    gap: spacing.lg,
  },
  columnsDesktop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  main: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  side: {
    width: "100%",
    gap: spacing.lg,
  },
  sideDesktop: {
    width: 360,
    flexShrink: 0,
  },
  section: {
    gap: spacing.sm,
  },
  privacyCard: {
    gap: spacing.sm,
  },
  privacyHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  privacyBody: {
    color: colors.textMuted,
    lineHeight: 19,
  },
});
