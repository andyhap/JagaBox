import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { errorMessage } from "@/lib/api/client";
import type { Gate } from "@/lib/auth-gate";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { loadSession, signOut } from "@/lib/session";

import { forgetBiometricSignInFor } from "@/lib/biometric-login";
import { translate } from "@/lib/i18n";

import { ForgotPasswordScreen } from "./forgot-password-screen";
import { LockScreen } from "./lock-screen";
import { LoginScreen } from "./login-screen";

// What the root layout shows instead of the tabs while the session does not allow them.
export function AuthGate({ gate }: { gate: Exclude<Gate, "app"> }) {
  switch (gate) {
    case "loading":
      return <Loading />;
    case "unavailable":
      return <Unavailable />;
    case "locked":
      return <LockScreen />;
    case "sign-in":
      return <SignedOut />;
    case "password-change":
      return <PasswordChangeRequired />;
  }
}

// Sign-in and password recovery replace each other while the user is signed out. They
// have no routes of their own, since the app has no URL to return to.
function SignedOut() {
  const [view, setView] = useState<"sign-in" | "recovery">("sign-in");
  const [message, setMessage] = useState("");

  if (view === "recovery") {
    return (
      <ForgotPasswordScreen
        onBack={() => setView("sign-in")}
        onDone={(email) => {
          // The saved biometric sign-in holds the old password, so it is dropped.
          void forgetBiometricSignInFor(email);
          setMessage(translate("auth.passwordReset"));
          setView("sign-in");
        }}
      />
    );
  }

  return (
    <LoginScreen
      message={message}
      onForgotPassword={() => {
        setMessage("");
        setView("recovery");
      }}
    />
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.centered, { backgroundColor: colors.canvas }]}>
      {children}
    </View>
  );
}

function Loading() {
  const colors = useColors();
  const t = useT();
  return (
    <Centered>
      <ActivityIndicator accessibilityLabel={t("common.loading")} color={colors.brand} />
    </Centered>
  );
}

// The stored token is kept, because an unreachable API says nothing about it.
function Unavailable() {
  const colors = useColors();
  const t = useT();
  return (
    <Centered>
      <Text style={[styles.title, { color: colors.text }]}>
        {t("auth.unavailableTitle")}
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        {t("error.network")}
      </Text>
      <View style={styles.action}>
        <Button label={t("common.tryAgain")} onPress={() => void loadSession()} />
      </View>
    </Centered>
  );
}

// The API allows only a few routes until the temporary password is replaced, and the
// mobile change-password step is not built yet, so the user can only sign out here.
function PasswordChangeRequired() {
  const colors = useColors();
  const t = useT();
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState("");

  async function handleSignOut() {
    setSigningOut(true);
    setNotice("");
    try {
      await signOut();
    } catch (error) {
      setNotice(errorMessage(error));
      setSigningOut(false);
    }
  }

  return (
    <Centered>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {t("auth.passwordChangeTitle")}
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        {t("auth.passwordChangeBody")}
      </Text>
      {notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.body, { color: colors.critical }]}
        >
          {notice}
        </Text>
      ) : null}
      <View style={styles.action}>
        <Button
          label={t("common.signOut")}
          variant="secondary"
          loading={signingOut}
          onPress={() => void handleSignOut()}
        />
      </View>
    </Centered>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  action: {
    alignSelf: "stretch",
    maxWidth: 320,
    width: "100%",
    marginTop: 8,
  },
});
