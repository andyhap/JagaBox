import { useEffect, type ReactNode } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { OtpInput } from "@/components/otp-input";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { MIN_PASSWORD_LENGTH } from "@/features/settings/forms";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { AuthBrand, AuthLayout } from "./auth-layout";
import { CODE_LENGTH } from "./forgot-password-form";
import { useForgotPassword, useNewPassword } from "./use-forgot-password";

type Recovery = ReturnType<typeof useForgotPassword>;

const STEP_COUNT = 3;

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

  if (recovery.recoveryGrant) {
    return (
      <NewPasswordStep
        recoveryGrant={recovery.recoveryGrant}
        onBack={leaveNewPasswordStep}
        onDone={() => onDone(recovery.email)}
      />
    );
  }
  return recovery.step === "code" ? (
    <CodeStep recovery={recovery} />
  ) : (
    <DetailsStep recovery={recovery} onBack={onBack} />
  );
}

// The frame every page shares. The back button at the top does what the phone's back
// button does, so each page offers the same way out in the same place.
function RecoveryFrame({
  step,
  backLabel,
  onBack,
  backDisabled = false,
  title,
  subtitle,
  children,
}: {
  step: number;
  backLabel: string;
  onBack: () => void;
  backDisabled?: boolean;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const colors = useColors();

  return (
    <AuthLayout
      header={
        <BackButton label={backLabel} disabled={backDisabled} onPress={onBack} />
      }
    >
      <AuthBrand />

      <View style={styles.section}>
        <View style={styles.heading}>
          <StepProgress step={step} />
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: colors.authMuted }]}>
            {subtitle}
          </Text>
        </View>

        {children}
      </View>
    </AuthLayout>
  );
}

// The label carries the step for screen readers; the bar repeats it for the eye.
function StepProgress({ step }: { step: number }) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={styles.progress}>
      <Text style={[styles.progressLabel, { color: colors.authMuted }]}>
        {t("forgot.step", { n: step, total: STEP_COUNT })}
      </Text>
      <View aria-hidden style={styles.progressTrack}>
        {Array.from({ length: STEP_COUNT }, (_, index) => (
          <View
            key={index}
            style={[
              styles.progressSegment,
              { backgroundColor: index < step ? colors.brand : colors.surface },
            ]}
          />
        ))}
      </View>
    </View>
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
    <RecoveryFrame
      step={1}
      backLabel={t("forgot.backToSignIn")}
      onBack={onBack}
      title={t("auth.forgot")}
      subtitle={t("forgot.subtitle", { n: CODE_LENGTH })}
    >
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

      <Button
        label={t("forgot.send")}
        loading={recovery.isSending}
        onPress={() => void recovery.sendCode()}
      />

      <View style={styles.note}>
        <Icon name="info" color={colors.authMuted} size={16} />
        <Text style={[styles.noteText, { color: colors.authMuted }]}>
          {t("forgot.tempNote")}
        </Text>
      </View>
    </RecoveryFrame>
  );
}

// Page 2: the code, one digit per box. The wording stays the same whether or not an
// account matches, so this page never reveals which emails are registered.
function CodeStep({ recovery }: { recovery: Recovery }) {
  const colors = useColors();
  const t = useT();
  const waiting = recovery.cooldown > 0;

  return (
    <RecoveryFrame
      step={2}
      backLabel={t("common.back")}
      onBack={recovery.goToDetails}
      title={t("forgot.codeTitle")}
      subtitle={t("forgot.codeSubtitle", {
        email: recovery.email.trim(),
        n: CODE_LENGTH,
      })}
    >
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

      <Button
        label={t("forgot.verify")}
        loading={recovery.isVerifying}
        onPress={() => void recovery.verify()}
      />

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
    </RecoveryFrame>
  );
}

// Page 3: the recovery grant from the verified code allows one password reset.
function NewPasswordStep({
  recoveryGrant,
  onBack,
  onDone,
}: {
  recoveryGrant: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const form = useNewPassword(recoveryGrant, onDone);

  return (
    <RecoveryFrame
      step={3}
      backLabel={t("common.back")}
      onBack={onBack}
      backDisabled={form.isSaving}
      title={t("auth.passwordChangeTitle")}
      subtitle={t("forgot.newPasswordSubtitle")}
    >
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

      <Button
        label={t("forgot.save")}
        loading={form.isSaving}
        onPress={() => void form.submit()}
      />
    </RecoveryFrame>
  );
}

// A chevron in a white tile, like the fields below it, with the destination spelled out.
function BackButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const colors = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.back,
        { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
      ]}
    >
      <View
        style={[
          styles.backTile,
          { backgroundColor: colors.surface, boxShadow: colors.shadowSoft },
        ]}
      >
        <Icon name="chevronLeft" color={colors.brandDeep} size={16} weight="semibold" />
      </View>
      <Text style={[styles.backLabel, { color: colors.brandDeep }]}>{label}</Text>
    </Pressable>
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
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 10,
    minHeight: 44,
    paddingRight: 8,
  },
  backTile: {
    alignItems: "center",
    justifyContent: "center",
    width: 36,
    height: 36,
    borderRadius: 11,
    borderCurve: "continuous",
  },
  backLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  section: {
    gap: 18,
  },
  heading: {
    gap: 6,
  },
  progress: {
    gap: 8,
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  progressTrack: {
    flexDirection: "row",
    gap: 6,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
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
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
