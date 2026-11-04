import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useT } from "@/lib/i18n";

export default function CameraEvidence() {
  const t = useT();
  return <PlaceholderScreen title={t("screen.cameraEvidence")} />;
}
