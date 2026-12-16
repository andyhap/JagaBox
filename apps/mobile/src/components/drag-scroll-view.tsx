import { useRef } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";
import {
  GestureDetector,
  useNativeGesture,
  usePanGesture,
  useSimultaneousGestures,
} from "react-native-gesture-handler";

// Scrolls as usual, and reports a downward drag once its content is at the top. It needs a
// GestureHandlerRootView above it that does not move with the drag.
export function DragScrollView({
  onDrag,
  onRelease,
  ...props
}: ScrollViewProps & {
  onDrag: (distance: number) => void;
  // Velocity in points per millisecond, like PanResponder.
  onRelease: (distance: number, velocity: number) => void;
}) {
  const scrollY = useRef(0);
  // Where the drag took over from scrolling. Null while the content still scrolls.
  const start = useRef<number | null>(null);

  const scroll = useNativeGesture({});
  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetY: 8,
    failOffsetY: -5,
    failOffsetX: [-15, 15],
    onUpdate: ({ translationY }) => {
      if (start.current === null) {
        if (scrollY.current > 0) return;
        start.current = translationY;
      }
      onDrag(Math.max(0, translationY - start.current));
    },
    onDeactivate: ({ translationY, velocityY, canceled }) => {
      if (start.current === null) return;
      const distance = canceled ? 0 : translationY - start.current;
      start.current = null;
      onRelease(distance, distance > 0 ? velocityY / 1000 : 0);
    },
  });

  return (
    <GestureDetector gesture={useSimultaneousGestures(pan, scroll)}>
      <ScrollView
        {...props}
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          scrollY.current = nativeEvent.contentOffset.y;
        }}
      />
    </GestureDetector>
  );
}
