import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Text } from "@/components/text";
import type { Gate } from "@/lib/auth-gate";
import { useColors } from "@/lib/colors";
import { translate, useT } from "@/lib/i18n";
import { loadSession } from "@/lib/session";

import { ForgotPasswordScreen } from "./forgot-password-screen";
import { LockScreen } from "./lock-screen";
import { LoginScreen } from "./login-screen";
import { TemporaryPasswordScreen } from "./temporary-password-screen";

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
      return <TemporaryPasswordScreen />;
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
        onDone={() => {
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
    alignSelf: "center",
    maxWidth: 320,
    width: "100%",
    marginTop: 8,
  },
});
