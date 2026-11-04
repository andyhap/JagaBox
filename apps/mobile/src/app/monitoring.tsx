import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useT } from "@/lib/i18n";

export default function Monitoring() {
  const t = useT();
  return <PlaceholderScreen title={t("tab.monitoring")} />;
}
