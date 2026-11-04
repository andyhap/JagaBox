import { useEffect } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { OtpInput } from "@/components/otp-input";
import { TextField } from "@/components/text-field";
import { MIN_PASSWORD_LENGTH } from "@/features/settings/forms";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { AuthBrand, AuthLayout } from "./auth-layout";
import { CODE_LENGTH } from "./forgot-password-form";
import { useForgotPassword, useNewPassword } from "./use-forgot-password";

type Recovery = ReturnType<typeof useForgotPassword>;

// Recovery has no route of its own: it replaces the sign-in screen while the user is
// signed out, so this screen reports back through its two callbacks. It shows one of
// three pages: name and email, then the code, then the new password.
export function ForgotPasswordScreen({
  onBack,
  onDone,
}: {
  onBack: () => void;
  // Called with the email that was reset, once the new password is saved.
  onDone: (email: string) => void;
}) {
  const recovery = useForgotPassword();
  const view = recovery.recoveryGrant ? "password" : recovery.step;
  const { goToDetails, leaveNewPasswordStep } = recovery;

  // The phone's back button steps back one page, and only the first page leaves.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (view === "password") leaveNewPasswordStep();
      else if (view === "code") goToDetails();
      else onBack();
      return true;
    });
    return () => subscription.remove();
  }, [view, goToDetails, leaveNewPasswordStep, onBack]);

  return (
    <AuthLayout>
      <AuthBrand />

      {recovery.recoveryGrant ? (
        <NewPasswordStep
          recoveryGrant={recovery.recoveryGrant}
          onCancel={leaveNewPasswordStep}
          onDone={() => onDone(recovery.email)}
        />
      ) : recovery.step === "code" ? (
        <CodeStep recovery={recovery} />
      ) : (
        <DetailsStep recovery={recovery} onBack={onBack} />
      )}
    </AuthLayout>
  );
}

// Page 1: who is asking. Sending the request opens the code page.
function DetailsStep({
  recovery,
  onBack,
}: {
  recovery: Recovery;
  onBack: () => void;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={[styles.eyebrow, { color: colors.authMuted }]}>
          {t("forgot.eyebrow")}
        </Text>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {t("auth.forgot")}
        </Text>
        <Text style={[styles.subtitle, { color: colors.authMuted }]}>
          {t("forgot.subtitle", { n: CODE_LENGTH })}
        </Text>
      </View>

      <View style={styles.fields}>
        <TextField
          label={t("forgot.fullName")}
          icon="person"
          tint={colors.authMuted}
          value={recovery.name}
          onChangeText={recovery.setName}
          error={recovery.errors.name}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
        />
        <TextField
          label={t("auth.email")}
          icon="mail"
          tint={colors.authMuted}
          value={recovery.email}
          onChangeText={recovery.setEmail}
          error={recovery.errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="done"
          onSubmitEditing={() => void recovery.sendCode()}
        />
      </View>

      {recovery.notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.notice, { color: colors.critical }]}
        >
          {recovery.notice}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={t("forgot.send")}
          loading={recovery.isSending}
          onPress={() => void recovery.sendCode()}
        />
        <Button variant="secondary" label={t("forgot.backToSignIn")} onPress={onBack} />
      </View>

      <Text style={[styles.note, { color: colors.authMuted }]}>
        {t("forgot.tempNote")}
      </Text>
    </View>
  );
}

// Page 2: the code, one digit per box. The wording stays the same whether or not an
// account matches, so this page never reveals which emails are registered.
function CodeStep({ recovery }: { recovery: Recovery }) {
  const colors = useColors();
  const t = useT();
  const waiting = recovery.cooldown > 0;

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={[styles.eyebrow, { color: colors.authMuted }]}>
          {t("forgot.eyebrow")}
        </Text>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {t("forgot.codeTitle")}
        </Text>
        <Text style={[styles.subtitle, { color: colors.authMuted }]}>
          {t("forgot.codeSubtitle", { email: recovery.email.trim(), n: CODE_LENGTH })}
        </Text>
      </View>

      <OtpInput
        label={t("forgot.codeLabel")}
        value={recovery.code}
        onChangeText={recovery.setCode}
        error={recovery.errors.code}
        length={CODE_LENGTH}
        autoFocus
        onSubmitEditing={() => void recovery.verify()}
      />

      {recovery.notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.notice, { color: colors.authMuted }]}
        >
          {recovery.notice}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={t("forgot.verify")}
          loading={recovery.isVerifying}
          onPress={() => void recovery.verify()}
        />
      </View>

      <View style={styles.links}>
        <TextButton
          label={
            waiting
              ? t("forgot.resendIn", { n: recovery.cooldown })
              : t("forgot.resend")
          }
          disabled={waiting || recovery.isSending}
          onPress={() => void recovery.resendCode()}
        />
        <TextButton
          label={t("forgot.differentEmail")}
          onPress={recovery.goToDetails}
        />
      </View>
    </View>
  );
}

// Page 3: the recovery grant from the verified code allows one password reset.
function NewPasswordStep({
  recoveryGrant,
  onCancel,
  onDone,
}: {
  recoveryGrant: string;
  onCancel: () => void;
  onDone: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const form = useNewPassword(recoveryGrant, onDone);

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          {t("auth.passwordChangeTitle")}
        </Text>
        <Text style={[styles.subtitle, { color: colors.authMuted }]}>
          {t("forgot.newPasswordSubtitle")}
        </Text>
      </View>

      <View style={styles.fields}>
        <TextField
          label={t("forgot.newPassword")}
          icon="lock"
          tint={colors.authMuted}
          value={form.newPassword}
          onChangeText={form.setNewPassword}
          error={form.errors.newPassword}
          hint={t("forgot.atLeast", { n: MIN_PASSWORD_LENGTH })}
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
        />
        <TextField
          label={t("forgot.confirmPassword")}
          icon="lock"
          tint={colors.authMuted}
          value={form.confirmPassword}
          onChangeText={form.setConfirmPassword}
          error={form.errors.confirmPassword}
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={() => void form.submit()}
        />
      </View>

      {form.notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.notice, { color: colors.critical }]}
        >
          {form.notice}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={t("forgot.save")}
          loading={form.isSaving}
          onPress={() => void form.submit()}
        />
        <Button
          variant="secondary"
          label={t("common.cancel")}
          disabled={form.isSaving}
          onPress={onCancel}
        />
      </View>
    </View>
  );
}

function TextButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.textButton,
        { opacity: disabled ? 0.55 : pressed ? 0.6 : 1 },
      ]}
    >
      <Text
        style={[
          styles.textButtonLabel,
          { color: disabled ? colors.authMuted : colors.brandDeep },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 18,
  },
  heading: {
    gap: 6,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  fields: {
    gap: 16,
  },
  actions: {
    gap: 12,
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 4,
  },
  textButton: {
    minHeight: 44,
    justifyContent: "center",
  },
  textButtonLabel: {
    fontSize: 14,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  notice: {
    fontSize: 14,
    lineHeight: 20,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});
