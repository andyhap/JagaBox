import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { DetailRow } from "@/components/detail-row";
import { ListGroup } from "@/components/list-group";
import { useColors } from "@/lib/colors";
import { formatWibDateTime } from "@/lib/dates";
import { useT } from "@/lib/i18n";

import type { DemoEvidence } from "../demo-data";
import { SampleFrame } from "./sample-frame";

type CopyResult = { id: string; ok: boolean };

// "View event" opens the related event on Alerts only when the sample event log really
// holds it; otherwise the button stays off and says why.
export function EvidenceSheet({
  item,
  onClose,
}: {
  item: DemoEvidence | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null);

  useEffect(() => {
    if (!copyResult) return;
    const timer = setTimeout(() => setCopyResult(null), 2000);
    return () => clearTimeout(timer);
  }, [copyResult]);

  // Feedback only belongs to the item it was produced for.
  const copyState =
    item && copyResult?.id === item.id ? (copyResult.ok ? "copied" : "failed") : "idle";

  async function copyReference(id: string) {
    try {
      await Clipboard.setStringAsync(id);
      setCopyResult({ id, ok: true });
    } catch {
      setCopyResult({ id, ok: false });
    }
  }

  return (
    <BottomSheet visible={item !== null} title={item ? t.text(item.title) : ""} onClose={onClose}>
      {item && (
        <View style={styles.content}>
          <Text style={[styles.reference, { color: colors.textSecondary }]}>
            {t("camera.reference", { id: item.id })}
          </Text>

          <SampleFrame scene={item.scene} height={200} caption={t("camera.frameCaption")} />

          <ListGroup>
            <DetailRow first label={t("camera.capturedAt")} value={formatWibDateTime(t, item.capturedAt)} />
            <DetailRow label={t("camera.trigger")} value={t(`camera.trigger.${item.trigger}`)} />
            <DetailRow label={t("camera.sourceDevice")} value={item.device} />
            <DetailRow
              label={t("camera.uploadStatus")}
              value={t("camera.statusSample", { status: t(`camera.status.${item.status}`) })}
            />
            <DetailRow
              label={t("camera.relatedEvent")}
              value={item.relatedEvent ? t.text(item.relatedEvent.label) : t("camera.noneLinked")}
            />
            <DetailRow
              label={t("camera.storageKey")}
              value={item.storageKey ?? t("camera.notStored")}
            />
          </ListGroup>

          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {t("camera.storageNote")}
          </Text>

          <View style={styles.actions}>
            <Button
              label={t("camera.viewEvent")}
              disabled={!item.relatedEvent?.logEventId}
              onPress={() => {
                const event = item.relatedEvent?.logEventId;
                if (!event) return;
                onClose();
                router.navigate({ pathname: "/alerts-events", params: { event } });
              }}
            />
            {!item.relatedEvent?.logEventId ? (
              <Text style={[styles.note, { color: colors.textSecondary }]}>
                {t("camera.eventMissing")}
              </Text>
            ) : null}
            <Button
              variant="secondary"
              label={
                copyState === "copied"
                  ? t("camera.copied")
                  : copyState === "failed"
                    ? t("camera.copyFailed")
                    : t("camera.copy")
              }
              onPress={() => void copyReference(item.id)}
            />
            <Text accessibilityLiveRegion="polite" style={styles.hidden}>
              {copyState === "copied"
                ? t("camera.copied")
                : copyState === "failed"
                  ? t("camera.copyFailed")
                  : ""}
            </Text>
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
  },
  reference: {
    marginHorizontal: 4,
    marginTop: -6,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  note: {
    marginHorizontal: 14,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    gap: 10,
  },
  // Announced to screen readers; the button label already shows the result.
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
});
