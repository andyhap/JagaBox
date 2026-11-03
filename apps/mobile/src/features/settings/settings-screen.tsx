import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { useColors } from "@/lib/colors";

import { accountService, type Account } from "./account-service";
import { Avatar } from "./components/avatar";
import { ChangePasswordSheet } from "./components/change-password-sheet";
import { ProfileSheet } from "./components/profile-sheet";
import { errorMessage } from "./error-message";

type Load =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; profile: Account };

type SheetName = "profile" | "password";

async function fetchAll() {
  return { profile: await accountService.getProfile() };
}

export function SettingsScreen() {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  // A new key restarts a sheet's form from scratch on every open.
  const [sheetKey, setSheetKey] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAll()
      .then((data) => active && setLoad({ status: "ready", ...data }))
      .catch(
        (failure) =>
          active &&
          setLoad({ status: "error", message: errorMessage(failure) }),
      );
    return () => {
      active = false;
    };
  }, []);

  async function reload() {
    try {
      setLoad({ status: "ready", ...(await fetchAll()) });
    } catch (failure) {
      setLoad({ status: "error", message: errorMessage(failure) });
    }
  }

  async function refresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  function retry() {
    setLoad({ status: "loading" });
    reload();
  }

  function open(name: SheetName) {
    setSheetKey((key) => key + 1);
    setSheet(name);
  }

  function confirmSignOut() {
    Alert.alert("Sign out?", "You will be signed out on this device.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await accountService.signOut();
      Alert.alert(
        "Signed out (demo)",
        "Sign-in is not built into the mobile app yet, so the app stays open.",
      );
    } catch {
      // Do not claim the session ended when the backend did not confirm it.
      Alert.alert(
        "Could not sign out",
        "We could not confirm that your session ended. Check your connection and try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }

  const ready = load.status === "ready" ? load : null;
  const isMaster = ready?.profile.role === "master";

  return (
    // The tab bar sits below the screen, so only the top inset is applied here.
    <View
      collapsable={false}
      style={[styles.screen, { backgroundColor: colors.canvas, paddingTop: top }]}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        refreshControl={
          ready ? (
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          ) : undefined
        }
      >
        <View style={styles.inner}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            Settings
          </Text>

          {accountService.isDemo && (
            <View style={[styles.demo, { backgroundColor: colors.infoSoft }]}>
              <Text style={[styles.demoText, { color: colors.text }]}>
                Demo data · Settings is not connected to the SmartSafe backend
                yet, so nothing is saved.
              </Text>
            </View>
          )}

          {load.status === "loading" && (
            <View accessibilityLabel="Loading settings" style={styles.state}>
              <ActivityIndicator color={colors.brandDeep} />
            </View>
          )}

          {load.status === "error" && (
            <View accessibilityLiveRegion="polite" style={styles.state}>
              <Text style={[styles.stateText, { color: colors.critical }]}>
                {load.message}
              </Text>
              <Button variant="secondary" label="Try again" onPress={retry} />
            </View>
          )}

          {ready && (
            <>
              <View style={styles.inset}>
                <ListGroup>
                  <ListRow
                    first
                    leading={<Avatar name={ready.profile.name} size={48} />}
                    title={ready.profile.name}
                    subtitle={ready.profile.email}
                    value={isMaster ? "Master" : "Member"}
                    accessibilityLabel={`${ready.profile.name}, ${
                      isMaster ? "Master" : "Member"
                    }, ${ready.profile.email}. Open profile`}
                    onPress={() => open("profile")}
                  />
                </ListGroup>
              </View>

              <Section title="Account security">
                <View style={styles.inset}>
                  <ListGroup>
                    <ListRow
                      first
                      leading={<IconTile name="key" tone="brand" />}
                      title="Change password"
                      subtitle="The password used to sign in to SmartSafe"
                      onPress={() => open("password")}
                    />
                    <ListRow
                      destructive
                      showChevron={false}
                      leading={<IconTile name="signOut" tone="critical" />}
                      title={signingOut ? "Signing out…" : "Sign out"}
                      subtitle="Signed in on this device"
                      accessibilityLabel="Sign out of this device"
                      onPress={signingOut ? undefined : confirmSignOut}
                    />
                  </ListGroup>
                </View>
              </Section>
            </>
          )}

          <Section title="More">
            <View style={styles.inset}>
              <ListGroup>
                <ListRow
                  first
                  showChevron={false}
                  leading={<IconTile name="bell" tone="neutral" />}
                  title="Notifications"
                  value="Not available yet"
                />
                <ListRow
                  showChevron={false}
                  leading={<IconTile name="components" tone="neutral" />}
                  title="Device connection"
                  value="Not available yet"
                />
              </ListGroup>
            </View>
          </Section>

          <Text style={[styles.footer, { color: colors.textSecondary }]}>
            SmartSafe · Settings
          </Text>
        </View>
      </ScrollView>

      {ready && (
        <>
          <ProfileSheet
            key={`profile-${sheetKey}`}
            visible={sheet === "profile"}
            profile={ready.profile}
            canEdit={isMaster === true}
            onClose={() => setSheet(null)}
            onSaved={(profile) =>
              setLoad((current) =>
                current.status === "ready" ? { ...current, profile } : current,
              )
            }
          />
          <ChangePasswordSheet
            key={`password-${sheetKey}`}
            visible={sheet === "password"}
            onClose={() => setSheet(null)}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: 24,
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
  demo: {
    marginHorizontal: 16,
    padding: 12,
    borderRadius: 12,
  },
  demoText: {
    fontSize: 13,
    lineHeight: 18,
  },
  state: {
    alignItems: "stretch",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  stateText: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  footer: {
    fontSize: 12,
    textAlign: "center",
  },
});
