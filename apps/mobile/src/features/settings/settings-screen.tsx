import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { languages, useLanguage, useT } from "@/lib/i18n";
import { signOut as endSession, useCurrentUser } from "@/lib/session";
import { useTabBarInset, useTabBarScroll } from "@/lib/tab-bar-inset";
import { textSizes, useTextSize } from "@/lib/text-size";

import { Avatar } from "./components/avatar";
import { LanguageFlag } from "./components/language-flag";

// The signed-in user and the list of Settings categories. Each category opens its
// own page, and the user comes from the session, so this screen makes no request
// of its own.
export function SettingsScreen() {
  const colors = useColors();
  const tabBarInset = useTabBarInset();
  const onTabScroll = useTabBarScroll();
  const t = useT();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const user = useCurrentUser();
  const [signingOut, setSigningOut] = useState(false);
  const currentLanguage = useLanguage();
  const language = languages.find(({ code }) => code === currentLanguage);
  const currentTextSize = useTextSize();
  const textSize = textSizes.find(({ code }) => code === currentTextSize);

  // Hiding a row is only a usability choice; the API enforces the role.
  const isMaster = user?.role === "master";
  const role = isMaster ? t("common.master") : t("common.member");

  function confirmSignOut() {
    Alert.alert(t("settings.signOutTitle"), t("settings.signOutBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.signOut"), style: "destructive", onPress: signOut },
    ]);
  }

  async function signOut() {
    setSigningOut(true);
    try {
      // On success the root layout swaps the tabs for the sign-in screen.
      await endSession();
    } catch {
      // Do not claim the session ended when the backend did not confirm it.
      Alert.alert(t("settings.signOutFailedTitle"), t("settings.signOutFailedBody"));
    } finally {
      setSigningOut(false);
    }
  }

  return (
    // The tab bar floats over the bottom, so the content is padded by it instead.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.scroll, { paddingBottom: tabBarInset + 24 }]}
        showsVerticalScrollIndicator={false}
        onScroll={onTabScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.inner}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {t("settings.title")}
          </Text>

          {user && (
            <View style={styles.inset}>
              <ListGroup>
                <ListRow
                  first
                  showChevron={false}
                  leading={<Avatar name={user.name} size={48} />}
                  title={user.name}
                  subtitle={user.email}
                  value={role}
                  accessibilityLabel={t("settings.signedInAs", {
                    name: user.name,
                    role,
                    email: user.email,
                  })}
                />
              </ListGroup>
            </View>
          )}

          <View style={styles.inset}>
            <ListGroup>
              <ListRow
                first
                leading={<IconTile name="person" tone="brand" />}
                title={t("settings.profile")}
                subtitle={t("settings.profileSub")}
                onPress={() => router.push("/settings/profile")}
              />
              {isMaster && (
                <ListRow
                  leading={<IconTile name="personAdd" tone="brand" />}
                  title={t("settings.accounts")}
                  subtitle={t("settings.accountsSub")}
                  onPress={() => router.push("/settings/accounts")}
                />
              )}
              <ListRow
                leading={<IconTile name="key" tone="brand" />}
                title={t("settings.security")}
                subtitle={t("settings.securitySub")}
                onPress={() => router.push("/settings/security")}
              />
              <ListRow
                leading={language ? <LanguageFlag flag={language.flag} /> : undefined}
                title={t("settings.language")}
                value={language?.name}
                onPress={() => router.push("/settings/language")}
              />
              <ListRow
                leading={<IconTile name="textSize" tone="brand" />}
                title={t("settings.textSize")}
                value={textSize && t(textSize.label)}
                onPress={() => router.push("/settings/text-size")}
              />
            </ListGroup>
          </View>

          <Section title={t("settings.more")}>
            <View style={styles.inset}>
              <ListGroup>
                {/* Both roles: the delivery history is readable by a Member too. */}
                <ListRow
                  first
                  leading={<IconTile name="bell" tone="brand" />}
                  title={t("settings.notifications")}
                  subtitle={t("settings.notificationsSub")}
                  onPress={() => router.push("/settings/notifications")}
                />
                <ListRow
                  leading={<IconTile name="components" tone="brand" />}
                  title={t("settings.device")}
                  subtitle={t(isMaster ? "settings.deviceSub" : "device.status")}
                  onPress={() => router.push("/settings/device")}
                />
              </ListGroup>
            </View>
          </Section>

          <View style={styles.inset}>
            <ListGroup>
              <ListRow
                first
                destructive
                showChevron={false}
                leading={<IconTile name="signOut" tone="critical" />}
                title={signingOut ? t("settings.signingOut") : t("common.signOut")}
                subtitle={t("settings.signOutSub")}
                accessibilityLabel={t("settings.signOutA11y")}
                onPress={signingOut ? undefined : confirmSignOut}
              />
            </ListGroup>
          </View>

          <Text style={[styles.footer, { color: colors.textSecondary }]}>
            {t("settings.footer")}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  inner: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
    gap: 22,
    paddingTop: 8,
  },
  title: {
    paddingHorizontal: 16,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  inset: {
    paddingHorizontal: 16,
  },
  footer: {
    fontSize: 12,
    textAlign: "center",
  },
});
