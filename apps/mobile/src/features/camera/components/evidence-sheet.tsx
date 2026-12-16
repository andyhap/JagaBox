import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { DetailRow } from "@/components/detail-row";
import { ListGroup } from "@/components/list-group";
import { Text } from "@/components/text";
import { ApiRequestError, errorMessage } from "@/lib/api/client";
import { useColors } from "@/lib/colors";
import { formatWibDateTime } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import {
  deleteEvidence,
  eventRef,
  eventTitle,
  evidenceRef,
  oldSafeLabel,
  reasonKey,
  type EvidenceItem,
} from "@/lib/smartsafe";

import { EvidencePhoto } from "./evidence-photo";

type CopyResult = { id: string; ok: boolean };

// One photo with its details. No storage key and no upload status: a photo is stored
// or it never arrived. Only the Master sees Delete, behind a confirmation.
export function EvidenceSheet({
  item,
  canDelete,
  onDeleted,
  onClose,
}: {
  item: EvidenceItem | null;
  canDelete: boolean;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useT();
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!copyResult) return;
    const timer = setTimeout(() => setCopyResult(null), 2000);
    return () => clearTimeout(timer);
  }, [copyResult]);

  // Feedback only belongs to the item it was produced for.
  const copyState = item && copyResult?.id === item.id ? (copyResult.ok ? "copied" : "failed") : "idle";
  const reference = item ? evidenceRef(item.ref) : "";

  async function copyReference(id: string) {
    try {
      await Clipboard.setStringAsync(reference);
      setCopyResult({ id, ok: true });
    } catch {
      setCopyResult({ id, ok: false });
    }
  }

  function confirmDelete(target: EvidenceItem) {
    Alert.alert(t("camera.deleteTitle"), t("camera.deleteText", { id: evidenceRef(target.ref) }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("camera.delete"),
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          setNotice("");
          try {
            await deleteEvidence(target.id);
            onDeleted();
          } catch (error) {
            // Already gone: the gallery should drop it too.
            if (error instanceof ApiRequestError && error.status === 404) onDeleted();
            else setNotice(errorMessage(error));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }

  return (
    <BottomSheet
      visible={item !== null}
      title={item ? t(reasonKey[item.reason]) : ""}
      // Beside the title, so the reference stays in view while the details scroll.
      headerAccessory={
        item ? (
          <View style={[styles.referencePill, { backgroundColor: colors.softStrong }]}>
            <Text selectable style={[styles.reference, { color: colors.textSecondary }]}>
              {reference}
            </Text>
          </View>
        ) : null
      }
      onClose={onClose}
    >
      {item && (
        <View style={styles.content}>
          <EvidencePhoto item={item} height={220} />

          <ListGroup>
            <DetailRow
              first
              label={t("camera.capturedAt")}
              value={item.captured_at ? formatWibDateTime(t, item.captured_at) : t("camera.clockNotSynced")}
            />
            <DetailRow label={t("camera.receivedAt")} value={formatWibDateTime(t, item.received_at)} />
            <DetailRow label={t("camera.trigger")} value={t(reasonKey[item.reason])} />
            <DetailRow
              label={t("camera.sourceDevice")}
              value={["ESP32-CAM", oldSafeLabel(item.smart_safe, t)].filter(Boolean).join(" · ")}
            />
            <DetailRow
              label={t("camera.relatedEvent")}
              value={item.event ? `${eventTitle(item.event.code, t)} · ${eventRef(item.event.ref)}` : t("camera.noneLinked")}
            />
            <DetailRow
              label={t("camera.size")}
              value={`${item.width} × ${item.height} · ${Math.round(item.byte_size / 1024)} KB`}
            />
          </ListGroup>

          <View style={styles.actions}>
            <Button
              label={t("camera.viewEvent")}
              disabled={!item.event}
              onPress={() => {
                if (!item.event) return;
                onClose();
                router.navigate({ pathname: "/alerts-events", params: { ref: item.event.ref } });
              }}
            />
            <Button
              variant="secondary"
              label={
                copyState === "copied" ? t("camera.copied") : copyState === "failed" ? t("camera.copyFailed") : t("camera.copy")
              }
              onPress={() => void copyReference(item.id)}
            />
            {canDelete ? (
              <Button
                variant="destructive"
                label={t("camera.delete")}
                loading={deleting}
                onPress={() => confirmDelete(item)}
              />
            ) : null}
            {notice ? <Text style={[styles.notice, { color: colors.textSecondary }]}>{notice}</Text> : null}
            <Text accessibilityLiveRegion="polite" style={styles.hidden}>
              {copyState === "copied" ? t("camera.copied") : copyState === "failed" ? t("camera.copyFailed") : ""}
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
    paddingTop: 4,
  },
  // Keeps its full width; a long title wraps instead.
  referencePill: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  reference: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  actions: {
    gap: 10,
  },
  notice: {
    marginHorizontal: 14,
    fontSize: 13,
    lineHeight: 18,
  },
  // Announced to screen readers; the button label already shows the result.
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
});
