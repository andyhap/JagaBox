import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";

/*
 * The web dashboard's line-sketch SmartSafe, drawn with SVG so the app needs no 3D engine.
 * The top quarter is the electronics compartment. Its front panel carries, left to right, the
 * display, the RFID reader lying landscape in the middle, and the camera; the PIN buttons sit
 * above the reader but are left out of the sketch. The ESP32, SHT31 and MPU6050 sit on the
 * compartment floor behind the panel. The lower three quarters is the storage door, hinged on
 * the left and left ajar; the reed switch is at its edge. Placement is illustrative.
 */

type Vec3 = [number, number, number];

const W = 1;
const H = 1.6;
const D = 0.9;
const WALL = 0.04;
const FRONT = D / 2;
const TOP = H / 2;
const BOTTOM = -H / 2;
const DIVIDER_Y = TOP - H / 4;
const PANEL_Y = (TOP + DIVIDER_Y) / 2;
const DOOR_GAP = 0.015;
const DOOR_T = 0.05;
const DOOR_W = W - WALL * 2;
const DOOR_BOTTOM = BOTTOM + WALL;
const DOOR_TOP = DIVIDER_Y - DOOR_GAP;
const DOOR_H = DOOR_TOP - DOOR_BOTTOM;
const DOOR_OPEN = -Math.PI / 5;
const INSIDE_BACK = -FRONT + WALL;
// The front panel's row of display, RFID reader and camera, a little below its middle.
const PANEL_ROW_Y = PANEL_Y - 0.05;

export type SafePart = "cam" | "esp32" | "rfid" | "sht31" | "reed" | "mpu6050";

const partPositions: Record<SafePart, Vec3> = {
  cam: [0.33, PANEL_ROW_Y, FRONT + 0.04],
  rfid: [0, PANEL_ROW_Y, FRONT + 0.03],
  esp32: [0, DIVIDER_Y + 0.05, -0.05],
  sht31: [0.38, DIVIDER_Y + 0.07, -0.25],
  mpu6050: [-0.25, DIVIDER_Y + 0.04, INSIDE_BACK + 0.1],
  reed: [W / 2 - WALL / 2, (DOOR_TOP + DOOR_BOTTOM) / 2, FRONT + 0.01],
};
const parts = Object.keys(partPositions) as SafePart[];

// Where the camera swings to when a part is chosen, so that part faces the user.
// Parts behind the front panel are seen from above or from behind, through the sketch.
const partViews: Record<SafePart, { yaw: number; pitch: number }> = {
  cam: { yaw: 0.3, pitch: 0.15 },
  rfid: { yaw: 0, pitch: 0.12 },
  reed: { yaw: 0.85, pitch: 0.1 },
  sht31: { yaw: 1.2, pitch: 0.75 },
  esp32: { yaw: 0.35, pitch: 0.95 },
  mpu6050: { yaw: -2.5, pitch: 0.75 },
};
const FOCUS_DISTANCE = 3.3;
// The camera looks at a point between the safe's centre and the part: the part comes
// forward without the rest of the safe leaving the frame.
const FOCUS_PULL = 0.6;
const focusTiming = { duration: 750, easing: Easing.inOut(Easing.cubic) };

// The web model's starting camera: position [2.3, 1.2, 3.3], 38° vertical field of view.
const START_YAW = Math.atan2(2.3, 3.3);
const START_PITCH = Math.atan2(1.2, Math.hypot(2.3, 3.3));
const START_DISTANCE = Math.hypot(2.3, 1.2, 3.3);
const MIN_DISTANCE = 2.6;
const MAX_DISTANCE = 7;
const MIN_PITCH = -0.4;
const MAX_PITCH = 1.3;
const HALF_FOV = (19 * Math.PI) / 180;
const DRAG_SPEED = 0.008;
const TAG_WIDTH = 140;
const TAP_RADIUS = 28;
const HEIGHT = 300;

type Transform = (point: Vec3) => Vec3;
const identity: Transform = (point) => point;

// The door turns about its hinge, the left edge of the opening.
const doorHinge: Vec3 = [-W / 2 + WALL, (DOOR_TOP + DOOR_BOTTOM) / 2, FRONT];
const onDoor: Transform = ([x, y, z]) => {
  const cos = Math.cos(DOOR_OPEN);
  const sin = Math.sin(DOOR_OPEN);
  return [doorHinge[0] + x * cos + z * sin, doorHinge[1] + y, doorHinge[2] - x * sin + z * cos];
};

// Every line of the sketch as [x1, y1, z1, x2, y2, z2, ...], built once.
const lines: number[] = [];

function line(a: Vec3, b: Vec3) {
  lines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
}

function box(size: Vec3, center: Vec3 = [0, 0, 0], place: Transform = identity) {
  const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const corner = (sx: number, sy: number, sz: number) =>
    place([center[0] + sx * hx, center[1] + sy * hy, center[2] + sz * hz]);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      line(corner(-1, s, t), corner(1, s, t));
      line(corner(s, -1, t), corner(s, 1, t));
      line(corner(s, t, -1), corner(s, t, 1));
    }
  }
}

// A short cylinder facing the viewer (+z): its two rims, like the web's edge outline.
function disc(radius: number, center: Vec3, place: Transform = identity, steps = 20) {
  for (const dz of [-0.015, 0.015]) {
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const b = ((i + 1) / steps) * Math.PI * 2;
      line(
        place([center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius, center[2] + dz]),
        place([center[0] + Math.cos(b) * radius, center[1] + Math.sin(b) * radius, center[2] + dz]),
      );
    }
  }
}

box([W, H, D]);
// Electronics compartment: divider floor and the fixed front panel.
box([W - WALL * 2, 0.025, D - WALL], [0, DIVIDER_Y, WALL / 2]);
box([W - WALL * 2, TOP - DIVIDER_Y - WALL, 0.02], [0, PANEL_Y - WALL / 2, FRONT - 0.01]);
// Front panel, left to right: display, RFID reader (landscape), camera. Then the LEDs.
box([0.2, 0.14, 0.015], [-0.3, PANEL_ROW_Y, FRONT + 0.008]);
box([0.26, 0.14, 0.015], [0, PANEL_ROW_Y, FRONT + 0.008]);
disc(0.045, [0.33, PANEL_ROW_Y, FRONT + 0.015]);
disc(0.016, [0.26, DIVIDER_Y + 0.05, FRONT + 0.015], identity, 12);
disc(0.016, [0.34, DIVIDER_Y + 0.05, FRONT + 0.015], identity, 12);
// On the compartment floor, behind the panel: ESP32, SHT31, MPU6050.
box([0.34, 0.02, 0.2], [0, DIVIDER_Y + 0.025, -0.05]);
box([0.1, 0.06, 0.1], [0.38, DIVIDER_Y + 0.04, -0.25]);
box([0.14, 0.015, 0.1], [-0.25, DIVIDER_Y + 0.02, INSIDE_BACK + 0.1]);
// Storage door and its handle.
box([DOOR_W, DOOR_H, DOOR_T], [DOOR_W / 2, 0, DOOR_T / 2], onDoor);
disc(0.07, [DOOR_W - 0.16, 0, DOOR_T + 0.02], onDoor, 24);

const markerPoints = parts.flatMap((part) => partPositions[part]);

type View3D = {
  yaw: number;
  pitch: number;
  distance: number;
  width: number;
  tx: number;
  ty: number;
  tz: number;
};

// Orbit camera around the target point, then a perspective divide. Returns screen x, y.
function project(view: View3D, px: number, py: number, pz: number): [number, number] {
  "worklet";
  const x = px - view.tx;
  const y = py - view.ty;
  const z = pz - view.tz;
  const cosYaw = Math.cos(view.yaw);
  const sinYaw = Math.sin(view.yaw);
  const cosPitch = Math.cos(view.pitch);
  const sinPitch = Math.sin(view.pitch);
  const x1 = x * cosYaw - z * sinYaw;
  const z1 = x * sinYaw + z * cosYaw;
  const y2 = y * cosPitch - z1 * sinPitch;
  const z2 = y * sinPitch + z1 * cosPitch;
  const focal = HEIGHT / 2 / Math.tan(HALF_FOV);
  const depth = view.distance - z2;
  return [view.width / 2 + (focal * x1) / depth, HEIGHT / 2 - (focal * y2) / depth];
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Marker({
  index,
  screen,
  color,
  selected,
}: {
  index: number;
  screen: { value: number[] };
  color: string;
  selected: boolean;
}) {
  const animatedProps = useAnimatedProps(() => ({
    cx: screen.value[index * 2],
    cy: screen.value[index * 2 + 1],
  }));
  return (
    <>
      {selected ? (
        <AnimatedCircle animatedProps={animatedProps} r={13} fill={color} opacity={0.22} />
      ) : null}
      <AnimatedCircle animatedProps={animatedProps} r={selected ? 7 : 5} fill={color} />
    </>
  );
}

export function SafeModel3D({
  selected,
  selectedLabel,
  colorOf,
  onSelect,
  accessibilityLabel,
}: {
  selected: SafePart | null;
  selectedLabel: string;
  colorOf: (part: SafePart) => string;
  onSelect: (part: SafePart) => void;
  accessibilityLabel: string;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const yaw = useSharedValue(START_YAW);
  const pitch = useSharedValue(START_PITCH);
  const distance = useSharedValue(START_DISTANCE);
  const pinchStart = useSharedValue(START_DISTANCE);
  const widthValue = useSharedValue(0);
  const targetX = useSharedValue(0);
  const targetY = useSharedValue(0);
  const targetZ = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const shown = useRef(selected);

  // A chosen part turns to face the user; clearing the choice goes back to the start view.
  useEffect(() => {
    if (shown.current === selected) return;
    shown.current = selected;
    const view = selected ? partViews[selected] : { yaw: START_YAW, pitch: START_PITCH };
    const [px, py, pz] = selected ? partPositions[selected] : [0, 0, 0];
    const pull = selected ? FOCUS_PULL : 0;
    // Turn the short way round.
    const from = yaw.get();
    const turn =
      ((((view.yaw - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    const go = (value: typeof yaw, to: number) =>
      value.set(reduceMotion ? to : withTiming(to, focusTiming));
    go(yaw, from + turn);
    go(pitch, view.pitch);
    go(distance, selected ? FOCUS_DISTANCE : START_DISTANCE);
    go(targetX, px * pull);
    go(targetY, py * pull);
    go(targetZ, pz * pull);
  }, [selected, reduceMotion, yaw, pitch, distance, targetX, targetY, targetZ]);

  const screen = useDerivedValue(() => {
    const view = {
      yaw: yaw.value,
      pitch: pitch.value,
      distance: distance.value,
      width: widthValue.value,
      tx: targetX.value,
      ty: targetY.value,
      tz: targetZ.value,
    };
    const points: number[] = [];
    for (let i = 0; i < markerPoints.length; i += 3) {
      const [sx, sy] = project(view, markerPoints[i], markerPoints[i + 1], markerPoints[i + 2]);
      points.push(sx, sy);
    }
    return points;
  });

  const pathProps = useAnimatedProps(() => {
    const view = {
      yaw: yaw.value,
      pitch: pitch.value,
      distance: distance.value,
      width: widthValue.value,
      tx: targetX.value,
      ty: targetY.value,
      tz: targetZ.value,
    };
    let d = "";
    for (let i = 0; i < lines.length; i += 6) {
      const [ax, ay] = project(view, lines[i], lines[i + 1], lines[i + 2]);
      const [bx, by] = project(view, lines[i + 3], lines[i + 4], lines[i + 5]);
      d += `M${ax.toFixed(1)} ${ay.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
    }
    return { d };
  });

  const selectedIndex = selected ? parts.indexOf(selected) : -1;
  const tagStyle = useAnimatedStyle(() => {
    if (selectedIndex < 0) return { opacity: 0 };
    return {
      opacity: 1,
      transform: [
        { translateX: screen.value[selectedIndex * 2] - TAG_WIDTH / 2 },
        { translateY: screen.value[selectedIndex * 2 + 1] - 44 },
      ],
    };
  });

  // Sideways drags turn the safe; a drag that starts vertical scrolls the sheet instead.
  const pan = usePanGesture({
    activeOffsetX: [-8, 8],
    failOffsetY: [-12, 12],
    onUpdate: ({ changeX, changeY }) => {
      yaw.set(yaw.get() - changeX * DRAG_SPEED);
      pitch.set(Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch.get() + changeY * DRAG_SPEED)));
    },
  });
  const pinch = usePinchGesture({
    onActivate: () => {
      pinchStart.set(distance.get());
    },
    onUpdate: ({ scale }) => {
      distance.set(Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, pinchStart.get() / scale)));
    },
  });
  const tap = useTapGesture({
    onActivate: ({ x, y }) => {
      let nearest = -1;
      let best = TAP_RADIUS * TAP_RADIUS;
      for (let i = 0; i < parts.length; i += 1) {
        const dx = screen.value[i * 2] - x;
        const dy = screen.value[i * 2 + 1] - y;
        if (dx * dx + dy * dy <= best) {
          best = dx * dx + dy * dy;
          nearest = i;
        }
      }
      if (nearest >= 0) scheduleOnRN(onSelect, parts[nearest]);
    },
  });
  const gesture = useCompetingGestures(useSimultaneousGestures(pan, pinch), tap);

  function onLayout(event: LayoutChangeEvent) {
    const next = event.nativeEvent.layout.width;
    widthValue.set(next);
    setWidth(next);
  }

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        onLayout={onLayout}
        style={styles.stage}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <AnimatedPath
              animatedProps={pathProps}
              stroke={colors.text}
              strokeOpacity={0.7}
              strokeWidth={1}
              strokeLinejoin="round"
              fill="none"
            />
            {parts.map((part, index) => (
              <Marker
                key={part}
                index={index}
                screen={screen}
                color={part === selected ? colors.brand : colorOf(part)}
                selected={part === selected}
              />
            ))}
          </Svg>
        ) : null}
        <Animated.View style={[styles.tagWrap, tagStyle]}>
          <View style={[styles.tag, { backgroundColor: colors.brandFill }]}>
            <Text numberOfLines={1} style={styles.tagText}>
              {selectedLabel}
            </Text>
          </View>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: HEIGHT,
    alignSelf: "stretch",
    overflow: "hidden",
  },
  tagWrap: {
    position: "absolute",
    pointerEvents: "none",
    top: 0,
    left: 0,
    width: TAG_WIDTH,
    alignItems: "center",
  },
  tag: {
    maxWidth: TAG_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
});
