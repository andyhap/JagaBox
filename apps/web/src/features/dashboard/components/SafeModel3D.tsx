import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, Html, OrbitControls } from '@react-three/drei'
import { hotspotIds, type HotspotHealth, type HotspotId } from './safeHotspots'

/*
 * Line-sketch SmartSafe. The top quarter is a fixed electronics compartment: its front
 * panel carries the parts people see or touch (camera, RFID, display, PIN buttons, LEDs)
 * and the boards sit behind it. Only the lower three quarters is the storage door, hinged
 * on the left and left ajar. Placement is illustrative, matching the dashboard's
 * "not a physical pinout" note.
 */

type Vec3 = [number, number, number]


// Body: width × height × depth, taller than it is wide.
const W = 1
const H = 1.6
const D = 0.9
const WALL = 0.04
const FRONT = D / 2
const TOP = H / 2
const BOTTOM = -H / 2
// Floor of the electronics compartment: the top quarter of the body.
const DIVIDER_Y = TOP - H / 4
const PANEL_Y = (TOP + DIVIDER_Y) / 2
const DOOR_GAP = 0.015
const DOOR_T = 0.05
const DOOR_W = W - WALL * 2
const DOOR_BOTTOM = BOTTOM + WALL
const DOOR_TOP = DIVIDER_Y - DOOR_GAP
const DOOR_H = DOOR_TOP - DOOR_BOTTOM
const DOOR_OPEN = -Math.PI / 5
const INSIDE_BACK = -FRONT + WALL

const hotspotPositions: Record<HotspotId, Vec3> = {
  cam: [-0.33, TOP - 0.1, FRONT + 0.04],
  display: [-0.05, PANEL_Y + 0.03, FRONT + 0.02],
  rfid: [0.3, PANEL_Y + 0.05, FRONT + 0.02],
  buttons: [-0.05, DIVIDER_Y + 0.08, FRONT + 0.03],
  leds: [0.3, DIVIDER_Y + 0.08, FRONT + 0.03],
  esp32: [0, DIVIDER_Y + 0.05, -0.05],
  sht: [W / 2 - WALL - 0.02, PANEL_Y + 0.04, -0.1],
  mpu: [-0.2, PANEL_Y, INSIDE_BACK + 0.02],
  reed: [W / 2 - WALL / 2, (DOOR_TOP + DOOR_BOTTOM) / 2, FRONT + 0.01],
}

type Palette = { line: string; face: string; accent: string; down: string }

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement)
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    line: value('--color-text', '#302d36'),
    face: value('--color-surface', '#ffffff'),
    accent: value('--color-brand', '#887ba6'),
    down: value('--color-danger', '#e60000'),
  }
}

// Re-read the CSS tokens when the header toggle flips <html data-theme>.
function usePalette(): Palette {
  const [palette, setPalette] = useState(readPalette)
  useEffect(() => {
    const observer = new MutationObserver(() => setPalette(readPalette()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
    return () => observer.disconnect()
  }, [])
  return palette
}

function SketchBox({
  size,
  position,
  palette,
  opacity = 0.05,
}: {
  size: Vec3
  position?: Vec3
  palette: Palette
  opacity?: number
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshBasicMaterial color={palette.face} transparent opacity={opacity} depthWrite={false} />
      <Edges color={palette.line} />
    </mesh>
  )
}

// A short cylinder facing the viewer (+z): camera lens, LEDs.
function SketchDisc({ radius, position, palette }: { radius: number; position: Vec3; palette: Palette }) {
  return (
    <mesh position={position} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[radius, radius, 0.03, 20]} />
      <meshBasicMaterial color={palette.face} transparent opacity={0.1} depthWrite={false} />
      <Edges color={palette.line} threshold={30} />
    </mesh>
  )
}

function Marker({
  id,
  label,
  palette,
  active,
  health,
  onSelect,
}: {
  id: HotspotId
  label: string
  palette: Palette
  active: boolean
  health: HotspotHealth
  onSelect: (id: HotspotId) => void
}) {
  // Selected reads purple, a part that stopped reporting red, the rest in the sketch line colour.
  const color = active ? palette.accent : health === 'down' ? palette.down : palette.line
  return (
    <group position={hotspotPositions[id]}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          onSelect(id)
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <sphereGeometry args={[active ? 0.032 : 0.024, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {active && (
        <Html center position={[0, 0.09, 0]} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className="safe3d__tag">{label}</span>
        </Html>
      )}
    </group>
  )
}

function SafeScene({
  palette,
  active,
  labels,
  health,
  onSelect,
}: {
  palette: Palette
  active: HotspotId | null
  labels: Record<HotspotId, string>
  health: Record<HotspotId, HotspotHealth>
  onSelect: (id: HotspotId) => void
}) {
  const innerW = W - WALL * 2
  const innerD = D - WALL

  return (
    <>
      {/* Body shell. */}
      <SketchBox size={[W, H, D]} palette={palette} opacity={0.04} />

      {/* Electronics compartment: divider floor and the fixed front panel. */}
      <SketchBox size={[innerW, 0.025, innerD]} position={[0, DIVIDER_Y, WALL / 2]} palette={palette} opacity={0.08} />
      <SketchBox size={[innerW, TOP - DIVIDER_Y - WALL, 0.02]} position={[0, PANEL_Y - WALL / 2, FRONT - 0.01]} palette={palette} opacity={0.08} />

      {/* Front-panel parts. */}
      <SketchDisc radius={0.045} position={[-0.33, TOP - 0.1, FRONT + 0.015]} palette={palette} />
      <SketchBox size={[0.3, 0.15, 0.015]} position={[-0.05, PANEL_Y + 0.03, FRONT + 0.008]} palette={palette} />
      <SketchBox size={[0.18, 0.14, 0.015]} position={[0.3, PANEL_Y + 0.05, FRONT + 0.008]} palette={palette} />
      {[-0.17, -0.09, -0.01, 0.07].map((x) => (
        <SketchBox key={x} size={[0.055, 0.04, 0.025]} position={[x, DIVIDER_Y + 0.05, FRONT + 0.012]} palette={palette} />
      ))}
      <SketchDisc radius={0.016} position={[0.26, DIVIDER_Y + 0.05, FRONT + 0.015]} palette={palette} />
      <SketchDisc radius={0.016} position={[0.34, DIVIDER_Y + 0.05, FRONT + 0.015]} palette={palette} />

      {/* Boards behind the panel. */}
      <SketchBox size={[0.34, 0.02, 0.2]} position={[0, DIVIDER_Y + 0.025, -0.05]} palette={palette} opacity={0.15} />
      <SketchBox size={[0.02, 0.1, 0.14]} position={[W / 2 - WALL - 0.01, PANEL_Y + 0.04, -0.1]} palette={palette} opacity={0.15} />
      <SketchBox size={[0.14, 0.1, 0.02]} position={[-0.2, PANEL_Y, INSIDE_BACK + 0.01]} palette={palette} opacity={0.15} />

      {/* Storage door: lower three quarters, hinged on the left and left ajar. */}
      <group position={[-W / 2 + WALL, (DOOR_TOP + DOOR_BOTTOM) / 2, FRONT]} rotation={[0, DOOR_OPEN, 0]}>
        <SketchBox size={[DOOR_W, DOOR_H, DOOR_T]} position={[DOOR_W / 2, 0, DOOR_T / 2]} palette={palette} opacity={0.08} />
        <mesh position={[DOOR_W - 0.16, 0, DOOR_T + 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.03, 24]} />
          <meshBasicMaterial color={palette.face} transparent opacity={0.1} depthWrite={false} />
          <Edges color={palette.line} threshold={30} />
        </mesh>
      </group>

      {hotspotIds.map((id) => (
        <Marker
          key={id}
          id={id}
          label={labels[id]}
          palette={palette}
          active={active === id}
          health={health[id]}
          onSelect={onSelect}
        />
      ))}
    </>
  )
}

export default function SafeModel3D({
  active,
  labels,
  health,
  onSelect,
  onShown,
}: {
  active: HotspotId | null
  labels: Record<HotspotId, string>
  health: Record<HotspotId, HotspotHealth>
  onSelect: (id: HotspotId) => void
  // Called after the first frame is drawn, so the panel can fade the canvas in.
  onShown: () => void
}) {
  const palette = usePalette()
  return (
    <Canvas
      className="safe3d__canvas"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [2.3, 1.2, 3.3], fov: 38 }}
      onCreated={() => requestAnimationFrame(onShown)}
    >
      <SafeScene palette={palette} active={active} labels={labels} health={health} onSelect={onSelect} />
      <OrbitControls makeDefault enablePan={false} minDistance={2} maxDistance={7} target={[0, 0, 0]} />
    </Canvas>
  )
}
