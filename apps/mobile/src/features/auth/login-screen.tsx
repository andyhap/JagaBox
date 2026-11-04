import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { TextField } from "@/components/text-field";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { AuthBrand, AuthLayout } from "./auth-layout";
import { useLogin } from "./use-login";

// Follows the web login (docs/design/handoffs/login-design-handoff.md): the brand and
// headline, then the form straight on the backdrop. The mobile screen itself has no
// Figma frame yet, and Remember me is left out until its mobile behavior is decided.
export function LoginScreen({
  message,
  onForgotPassword,
}: {
  // A neutral note from the screen that led here, such as after a password reset.
  message?: string;
  onForgotPassword: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const login = useLogin();

  const faceId = login.biometricIcon === "face";

  return (
    <AuthLayout>
      <AuthBrand headline />

      <View style={styles.form}>
        <TextField
          label={t("auth.email")}
          icon="mail"
          tint={colors.authMuted}
          value={login.email}
          onChangeText={login.setEmail}
          error={login.errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
        />
        <View style={styles.passwordBlock}>
          <TextField
            label={t("auth.password")}
            icon="lock"
            tint={colors.authMuted}
            value={login.password}
            onChangeText={login.setPassword}
            error={login.errors.password}
            secure
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => void login.submit()}
          />
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t("auth.forgotLink")}
            hitSlop={10}
            onPress={onForgotPassword}
            style={({ pressed }) => [
              styles.forgot,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.forgotLabel, { color: colors.brandDeep }]}>
              {t("auth.forgot")}
            </Text>
          </Pressable>
        </View>

        {login.notice ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.notice, { color: colors.critical }]}
          >
            {login.notice}
          </Text>
        ) : message ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.notice, { color: colors.brandDeep }]}
          >
            {message}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <View style={styles.signIn}>
            <Button
              label={t("auth.signIn")}
              loading={login.isSigningIn}
              onPress={() => void login.submit()}
            />
          </View>
          {login.biometricEmail ? (
            <IconButton
              icon={faceId ? "faceId" : "fingerprint"}
              accessibilityLabel={
                faceId ? t("auth.signInFace") : t("auth.signInFingerprint")
              }
              accessibilityHint={t("auth.signsInAs", { email: login.biometricEmail })}
              disabled={login.isSigningIn}
              onPress={() => void login.submitWithBiometrics()}
            />
          ) : null}
        </View>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  passwordBlock: {
    gap: 8,
  },
  forgot: {
    alignSelf: "flex-end",
    minHeight: 32,
    justifyContent: "center",
  },
  forgotLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  notice: {
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  signIn: {
    flex: 1,
  },
});
