import { useEffect, useState } from "react";

import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";

import { accountService, type Account } from "./account-service";
import { PageError, PageLoading, SettingsPage } from "./components/settings-page";
import { ProfileForm } from "./components/profile-form";
import { errorMessage } from "./error-message";

type Load =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; profile: Account };

export function ProfileScreen() {
  const t = useT();
  const user = useCurrentUser();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);

  async function loadProfile() {
    try {
      setLoad({ status: "ready", profile: await accountService.getProfile() });
    } catch (failure) {
      setLoad({ status: "error", message: errorMessage(failure) });
    }
  }

  // Runs once, when the page opens.
  useEffect(() => {
    void loadProfile();
  }, []);

  async function refresh() {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  }

  function retry() {
    setLoad({ status: "loading" });
    void loadProfile();
  }

  return (
    <SettingsPage
      refreshing={refreshing}
      onRefresh={load.status === "ready" ? refresh : undefined}
    >
      {load.status === "loading" && <PageLoading label={t("profile.loading")} />}
      {load.status === "error" && (
        <PageError message={load.message} onRetry={retry} />
      )}
      {load.status === "ready" && (
        <ProfileForm
          profile={load.profile}
          // Hiding the control is only a usability choice; the API enforces the role.
          canEdit={user?.role === "master"}
          onSaved={(profile) => setLoad({ status: "ready", profile })}
        />
      )}
    </SettingsPage>
  );
}
