import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import { Button } from "@/components/button";
import { ListGroup, ListRow } from "@/components/list-group";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";

import { accountService, type Account } from "./account-service";
import { AddAccountSheet } from "./components/add-account-sheet";
import { Avatar } from "./components/avatar";
import { RemoveAccountSheet } from "./components/remove-account-sheet";
import { PageError, PageLoading, SettingsPage } from "./components/settings-page";
import { errorMessage } from "./error-message";
import { accountStatus } from "./forms";

type Load =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; accounts: Account[] };

async function fetchAccounts(): Promise<Load> {
  try {
    return { status: "ready", accounts: await accountService.listAccounts() };
  } catch (failure) {
    return { status: "error", message: errorMessage(failure) };
  }
}

export function AccountsScreen() {
  const colors = useColors();
  const t = useT();
  const user = useCurrentUser();
  const isMaster = user?.role === "master";
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Account | null>(null);
  // A new key restarts a sheet's form from scratch on every open.
  const [sheetKey, setSheetKey] = useState(0);

  async function loadAccounts() {
    setLoad(await fetchAccounts());
  }

  // Runs once, when the page opens. Only the Master may list accounts; the API
  // refuses everyone else, so a Member is not asked at all. The state is set
  // only when the answer arrives, and never after the page has closed.
  useEffect(() => {
    if (!isMaster) return;
    let isCurrent = true;
    void fetchAccounts().then((next) => {
      if (isCurrent) setLoad(next);
    });
    return () => {
      isCurrent = false;
    };
  }, [isMaster]);

  async function refresh() {
    setRefreshing(true);
    await loadAccounts();
    setRefreshing(false);
  }

  function retry() {
    setLoad({ status: "loading" });
    void loadAccounts();
  }

  function openAdd() {
    setSheetKey((key) => key + 1);
    setAdding(true);
  }

  function openRemove(account: Account) {
    setSheetKey((key) => key + 1);
    setRemoving(account);
  }

  if (!isMaster) {
    return (
      <SettingsPage>
        <Text style={[styles.note, { color: colors.textSecondary }]}>
          {t("accounts.onlyMaster")}
        </Text>
      </SettingsPage>
    );
  }

  const accounts = load.status === "ready" ? load.accounts : [];
  const hasMembers = accounts.some((account) => account.role === "member");

  return (
    <SettingsPage
      refreshing={refreshing}
      onRefresh={load.status === "ready" ? refresh : undefined}
    >
      {load.status === "loading" && <PageLoading label={t("accounts.loading")} />}
      {load.status === "error" && (
        <PageError message={load.message} onRetry={retry} />
      )}

      {load.status === "ready" && (
        <>
          <Button label={t("accounts.add")} onPress={openAdd} />

          <ListGroup>
            {accounts.map((account, index) => {
              const isMember = account.role === "member";
              const isCurrent = account.id === user?.id;
              return (
                <ListRow
                  key={account.id}
                  first={index === 0}
                  leading={<Avatar name={account.name} size={40} />}
                  title={account.name}
                  subtitle={`${account.email} · ${accountStatus(account)}`}
                  value={
                    isMember
                      ? t("common.member")
                      : isCurrent
                        ? t("common.masterCurrent")
                        : t("common.master")
                  }
                  // Only a Member can be removed; the Master is protected.
                  showChevron={isMember}
                  accessibilityLabel={
                    isMember
                      ? t("accounts.removeA11y", { name: account.name, email: account.email })
                      : undefined
                  }
                  onPress={isMember ? () => openRemove(account) : undefined}
                />
              );
            })}
          </ListGroup>

          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {hasMembers ? "" : t("accounts.none")}
            {t("accounts.onlyMembers")}
          </Text>
        </>
      )}

      <AddAccountSheet
        key={`add-${sheetKey}`}
        visible={adding}
        onClose={() => setAdding(false)}
        // Refreshes behind the sheet, so the new account is listed once it closes.
        onCreated={() => void loadAccounts()}
      />
      <RemoveAccountSheet
        key={`remove-${sheetKey}`}
        account={removing}
        onClose={() => setRemoving(null)}
        onRemoved={() => {
          const removedId = removing?.id;
          setLoad((current) =>
            current.status === "ready"
              ? {
                  ...current,
                  accounts: current.accounts.filter(
                    (account) => account.id !== removedId,
                  ),
                }
              : current,
          );
          setRemoving(null);
        }}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  note: {
    marginLeft: 4,
    fontSize: 13,
    lineHeight: 18,
  },
});
