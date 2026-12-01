import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

import type { SampleScene } from "../demo-data";

// A drawn stand-in for a camera frame, the same three scenes as the web page. It is
// never a real photo, and says so: in its caption and to screen readers.
export function SampleFrame({
  scene,
  height,
  caption,
}: {
  scene: SampleScene;
  height: number;
  caption: string;
}) {
  const colors = useColors();
  const t = useT();

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("camera.frameA11y")}
      style={[styles.frame, { height, backgroundColor: colors.softStrong }]}
    >
      <View style={[styles.canvas, { backgroundColor: colors.frame }]}>
        {scene === "motion" ? (
          <>
            <View style={[styles.marker, styles.markerMotion, { backgroundColor: colors.surface }]}>
              <View style={[styles.markerCore, { backgroundColor: colors.critical }]} />
            </View>
            <View style={[styles.object, { backgroundColor: colors.surface }]}>
              <View style={[styles.detail, { backgroundColor: colors.soft }]}>
                <View style={[styles.motionBar, { backgroundColor: colors.brand }]} />
              </View>
            </View>
          </>
        ) : scene === "door" ? (
          <>
            <View style={[styles.doorLamp, { backgroundColor: colors.warning }]} />
            <View style={[styles.object, styles.doorPanel, { backgroundColor: colors.surface }]}>
              <View style={[styles.detail, { backgroundColor: colors.soft }]}>
                <View style={[styles.hinge, { backgroundColor: colors.textSecondary }]} />
                <View style={[styles.handle, { backgroundColor: colors.brand }]} />
              </View>
            </View>
          </>
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <View style={[styles.cardDot, { backgroundColor: colors.criticalSoft }]} />
              <View style={[styles.cardLine, styles.cardLineOne, { backgroundColor: colors.textSecondary }]} />
              <View style={[styles.cardLine, styles.cardLineTwo, { backgroundColor: colors.textSecondary }]} />
            </View>
            <View style={[styles.object, styles.reader, { backgroundColor: colors.surface }]}>
              <View style={[styles.detail, styles.centred, { backgroundColor: colors.soft }]}>
                <View style={[styles.readerLight, { backgroundColor: colors.critical }]} />
              </View>
            </View>
          </>
        )}
        <Text numberOfLines={1} style={[styles.caption, { color: colors.brandDeep }]}>
          {caption}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    padding: 8,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  canvas: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 8,
  },
  caption: {
    position: "absolute",
    bottom: 5,
    left: 6,
    right: 6,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  object: {
    position: "absolute",
    top: "18%",
    left: "32%",
    width: "34%",
    height: "74%",
    padding: 5,
    borderRadius: 6,
  },
  detail: {
    flex: 1,
    borderRadius: 4,
  },
  centred: {
    alignItems: "center",
    justifyContent: "center",
  },
  marker: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    width: 15,
    height: 15,
    borderRadius: 7.5,
  },
  markerCore: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  markerMotion: {
    top: "38%",
    left: "13%",
  },
  motionBar: {
    position: "absolute",
    top: "45%",
    right: "22%",
    width: "40%",
    height: 4,
    borderRadius: 2,
  },
  doorLamp: {
    position: "absolute",
    top: "16%",
    left: "8%",
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  doorPanel: {
    top: "8%",
    left: "31%",
    width: "41%",
    height: "100%",
  },
  hinge: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "45%",
    width: 1,
  },
  handle: {
    position: "absolute",
    top: "40%",
    right: "22%",
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  card: {
    position: "absolute",
    top: "14%",
    left: "20%",
    width: "16%",
    height: "72%",
    borderRadius: 6,
  },
  cardDot: {
    position: "absolute",
    top: "18%",
    alignSelf: "center",
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  cardLine: {
    position: "absolute",
    left: "30%",
    width: "40%",
    height: 2,
    borderRadius: 1,
  },
  cardLineOne: {
    top: "54%",
  },
  cardLineTwo: {
    top: "64%",
  },
  reader: {
    left: "54%",
    width: "33%",
  },
  readerLight: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
