import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { completePasswordChange, signOut, useCurrentUser } from "@/lib/session";

import { ChangePasswordForm } from "../settings/components/change-password-form";
import { AuthBrand, AuthLayout } from "./auth-layout";
import { offerBiometricSetup } from "./offer-biometric";

// The first sign-in with a temporary password, like the required change-password modal
// on the web login. The API allows only a few routes until the password is replaced,
// so the only other way out is to sign out.
export function TemporaryPasswordScreen() {
  const colors = useColors();
  const t = useT();
  const email = useCurrentUser()?.email;
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState("");

  function handleChanged() {
    completePasswordChange();
    // The temporary password skipped the offer at sign-in; the new one is the real one.
    if (email) void offerBiometricSetup(email);
  }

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
    <AuthLayout>
      <AuthBrand />

      <View style={styles.intro}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {t("auth.passwordChangeTitle")}
        </Text>
        <Text style={[styles.body, { color: colors.authMuted }]}>
          {t("auth.passwordChangeBody")}
        </Text>
      </View>

      <View style={styles.form}>
        <ChangePasswordForm
          currentLabel={t("changePassword.temporary")}
          tint={colors.authMuted}
          onSubmittingChange={setSubmitting}
          onChanged={handleChanged}
        />
        {notice ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.notice, { color: colors.critical }]}
          >
            {notice}
          </Text>
        ) : null}
        <Button
          label={t("common.signOut")}
          variant="secondary"
          loading={signingOut}
          disabled={submitting}
          onPress={() => void handleSignOut()}
        />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  intro: {
    gap: 8,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  form: {
    gap: 14,
  },
  notice: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
