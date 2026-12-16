import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";
import { evidenceRef, photoSource, type EvidenceItem } from "@/lib/smartsafe";

// The photo from the authorized file route, with the session token. Kept in memory
// only, never written to the phone's disk cache. A spinner shows until it arrives.
export function EvidencePhoto({ item, height }: { item: EvidenceItem; height: number }) {
  const colors = useColors();
  const t = useT();
  const [failedId, setFailedId] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const source = photoSource(item);

  if (!source || failedId === item.id) {
    return (
      <View style={[styles.frame, styles.center, { height, backgroundColor: colors.softStrong }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>{t("camera.photoMissing")}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.frame, { height, backgroundColor: colors.softStrong }]}>
      <Image
        source={source}
        cachePolicy="memory"
        contentFit="cover"
        transition={200}
        accessibilityLabel={t("camera.photoA11y", { id: evidenceRef(item.ref) })}
        onLoad={() => setLoadedId(item.id)}
        onError={() => setFailedId(item.id)}
        style={StyleSheet.absoluteFill}
      />
      {loadedId !== item.id ? (
        <View
          accessibilityLabel={t("common.loading")}
          style={[StyleSheet.absoluteFill, styles.center]}
        >
          <ActivityIndicator color={colors.brandDeep} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    borderRadius: 12,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  missingText: {
    fontSize: 13,
  },
});
