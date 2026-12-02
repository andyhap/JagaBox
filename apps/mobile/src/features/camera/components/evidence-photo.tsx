import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { evidenceRef, photoSource, type EvidenceItem } from "@/lib/smartsafe";

// The photo from the authorized file route, with the session token (JB-018). Kept in memory
// only, never written to the phone's disk cache.
export function EvidencePhoto({ item, height }: { item: EvidenceItem; height: number }) {
  const colors = useColors();
  const t = useT();
  const [failedId, setFailedId] = useState<string | null>(null);

  if (failedId === item.id) {
    return (
      <View style={[styles.frame, styles.missing, { height, backgroundColor: colors.softStrong }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>{t("camera.photoMissing")}</Text>
      </View>
    );
  }

  return (
    <Image
      source={photoSource(item)}
      cachePolicy="memory"
      contentFit="cover"
      accessibilityLabel={t("camera.photoA11y", { id: evidenceRef(item.ref) })}
      onError={() => setFailedId(item.id)}
      style={[styles.frame, { height, backgroundColor: colors.softStrong }]}
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    borderRadius: 12,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  missing: {
    alignItems: "center",
    justifyContent: "center",
  },
  missingText: {
    fontSize: 13,
  },
});
