import { useEffect, useRef, useState } from "react";
import { StyleSheet, Switch, View } from "react-native";

import { Button } from "@/components/button";
import { IconTile } from "@/components/icon";
import { ListGroup, ListRow } from "@/components/list-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { apiRequest, ApiRequestError, errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import { categoryKey, reasonKey } from "../notification-labels";
import type { DeliveryStatus } from "../notifications-service";
import { PageError, PageLoading } from "./settings-page";

type Telegram = {
  configured: boolean;
  enabled: boolean;
  token_readable: boolean;
  bot_token_hint: string | null;
  bot_username: string | null;
  chat_id: string | null;
};
type Route = { category: string; telegram_enabled: boolean };
type Settings = { telegram: Telegram; routes: Route[] };

const PATH = "/settings/notifications";

// Master only, like the web's Telegram and routing cards. The API never sends the Bot Token
// back, so its field starts empty and an empty field keeps the saved one.
export function TelegramSettings({ onTested }: { onTested: () => void }) {
  const colors = useColors();
  const t = useT();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState("");
  // Null until the user changes the saved value.
  const [chatDraft, setChatDraft] = useState<string | null>(null);
  const [enabledDraft, setEnabledDraft] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The outcome of the last action, shown beside what was pressed.
  const [notice, setNotice] = useState<{ name: string; text: string }>();
  // What is being sent: "save", "test", or a routed category.
  const [busy, setBusy] = useState<string | null>(null);
  // Set at once, unlike state, so a double tap sends one message.
  const sending = useRef(false);

  useEffect(() => {
    let active = true;
    apiRequest<Settings>("GET", PATH).then(
      (next) => active && setSettings(next),
      (error) => active && setLoadError(errorMessage(error)),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  if (!settings) {
    return loadError ? (
      <PageError
        message={loadError}
        onRetry={() => {
          setLoadError(undefined);
          setAttempt(attempt + 1);
        }}
      />
    ) : (
      <PageLoading label={t("common.loading")} />
    );
  }

  const { telegram, routes } = settings;
  const tokenSaved = telegram.configured && telegram.token_readable;
  const chatId = chatDraft ?? telegram.chat_id ?? "";
  // A first setup is meant to be switched on.
  const enabled = enabledDraft ?? (telegram.configured ? telegram.enabled : true);
  const state = !telegram.configured
    ? "notConfigured"
    : !telegram.token_readable
      ? "tokenNeeded"
      : telegram.enabled
        ? "active"
        : "paused";

  async function run(name: string, work: () => Promise<string | undefined>) {
    if (sending.current) return;
    sending.current = true;
    setBusy(name);
    setErrors({});
    setNotice(undefined);
    try {
      const text = await work();
      if (text) setNotice({ name, text });
    } catch (error) {
      const fields = error instanceof ApiRequestError ? error.fields : {};
      setErrors(fields);
      if (!fields.bot_token && !fields.chat_id) setNotice({ name, text: errorMessage(error) });
    }
    sending.current = false;
    setBusy(null);
  }

  const merge = (patch: Partial<Settings>) =>
    setSettings((current) => current && { ...current, ...patch });

  const save = () =>
    run("save", async () => {
      merge(
        await apiRequest<Pick<Settings, "telegram">>("PUT", `${PATH}/destinations/telegram`, {
          ...(token.trim() && { bot_token: token.trim() }),
          chat_id: chatId.trim(),
          enabled,
        }),
      );
      setToken("");
      setChatDraft(null);
      setEnabledDraft(null);
      return t("telegram.saved");
    });

  const test = () =>
    run("test", async () => {
      const { delivery } = await apiRequest<{
        delivery: { status: DeliveryStatus; error_code: string | null };
      }>("POST", `${PATH}/destinations/telegram/test`);
      onTested();
      return delivery.status === "delivered"
        ? t("telegram.testDelivered")
        : t("telegram.testFailed", {
            reason: t(reasonKey(delivery.error_code) ?? "notifications.reason.unknown"),
          });
    });

  const toggle = ({ category, telegram_enabled }: Route) =>
    run(category, async () => {
      merge(
        await apiRequest<Pick<Settings, "routes">>("PUT", `${PATH}/routing`, {
          routes: [{ category, telegram_enabled: !telegram_enabled }],
        }),
      );
      return undefined;
    });

  const aboutForm = notice?.name === "save" || notice?.name === "test";
  const noticeText = notice && (
    <Text accessibilityLiveRegion="polite" style={[styles.note, { color: colors.text }]}>
      {notice.text}
    </Text>
  );

  return (
    <>
      <Section title="Telegram">
        <View style={styles.form}>
          <ListGroup>
            <ListRow
              first
              showChevron={false}
              leading={<IconTile name="bell" tone={state === "active" ? "success" : "neutral"} />}
              title={t(`telegram.state.${state}`)}
              subtitle={telegram.bot_username ? `@${telegram.bot_username}` : undefined}
            />
            <SwitchRow
              label={t("telegram.enabled")}
              accessibilityLabel={t("telegram.enabled")}
              value={enabled}
              disabled={busy !== null}
              onChange={setEnabledDraft}
            />
          </ListGroup>
          <TextField
            label={t("telegram.botToken")}
            value={token}
            onChangeText={setToken}
            error={errors.bot_token}
            hint={
              tokenSaved
                ? t("telegram.tokenSaved", { hint: telegram.bot_token_hint ?? "" })
                : t(telegram.configured ? "telegram.tokenUnreadable" : "telegram.tokenHelp")
            }
            secure
            autoCapitalize="none"
            autoComplete="off"
          />
          <TextField
            label={t("telegram.chatId")}
            value={chatId}
            onChangeText={setChatDraft}
            error={errors.chat_id}
            autoCapitalize="none"
            autoComplete="off"
          />
          {aboutForm && noticeText}
          <Button
            label={t("telegram.configure")}
            loading={busy === "save"}
            disabled={busy !== null}
            onPress={() => void save()}
          />
          <Button
            variant="secondary"
            label={t("telegram.test")}
            loading={busy === "test"}
            disabled={!tokenSaved || busy !== null}
            onPress={() => void test()}
          />
        </View>
      </Section>

      <Section title={t("routing.title")}>
        <ListGroup>
          {routes.map((route, i) => {
            const key = categoryKey(route.category);
            const label = key ? t(key) : route.category;
            return (
              <SwitchRow
                key={route.category}
                first={i === 0}
                label={label}
                subtitle={key && t.text(key.replace("category", "rule"))}
                accessibilityLabel={t("routing.sendTo", { label })}
                value={route.telegram_enabled}
                disabled={busy !== null}
                onChange={() => void toggle(route)}
              />
            );
          })}
        </ListGroup>
        {!aboutForm && noticeText}
        <Text style={[styles.note, { color: colors.textSecondary }]}>{t("routing.note")}</Text>
      </Section>
    </>
  );
}

function SwitchRow({
  first,
  label,
  subtitle,
  accessibilityLabel,
  value,
  disabled,
  onChange,
}: {
  first?: boolean;
  label: string;
  subtitle?: string;
  accessibilityLabel: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  const colors = useColors();
  return (
    <ListRow
      first={first}
      leading={<IconTile name="bell" tone="brand" />}
      title={label}
      subtitle={subtitle}
      trailing={
        <Switch
          accessibilityLabel={accessibilityLabel}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: colors.brandFill }}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
  note: {
    margin: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
