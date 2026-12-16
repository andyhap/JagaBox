import { useEffect, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, Html, Line, OrbitControls } from '@react-three/drei'
import { useT } from '../../../lib/i18n'

/*
 * Line-sketch SmartSafe: a tall box with the door hinged on the left and left
 * ajar, so the sensors mounted inside stay visible while orbiting. Placement is
 * illustrative, matching the dashboard's "not a physical pinout" note.
 */

type Vec3 = [number, number, number]

export type HotspotId = 'cam' | 'rfid' | 'reed' | 'sht' | 'mpu'

type Hotspot = {
  id: HotspotId
  label: string
  position: Vec3
}

// Body: width × height × depth, taller than it is wide.
const W = 1
const H = 1.6
const D = 0.9
const WALL = 0.05
const DOOR_T = 0.06
const DOOR_OPEN = -Math.PI / 5

type Palette = { line: string; face: string; accent: string; accentActive: string }

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement)
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    line: value('--color-text', '#302d36'),
    face: value('--color-surface', '#ffffff'),
    accent: value('--color-brand', '#887ba6'),
    accentActive: value('--color-critical', '#9c5565'),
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
  opacity = 0.06,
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

function Marker({
  hotspot,
  palette,
  active,
  onSelect,
  children,
}: {
  hotspot: Hotspot
  palette: Palette
  active: boolean
  onSelect: (id: HotspotId) => void
  children: ReactNode
}) {
  const color = active ? palette.accentActive : palette.accent
  return (
    <group position={hotspot.position}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          onSelect(hotspot.id)
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <sphereGeometry args={[active ? 0.045 : 0.035, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <Html center distanceFactor={4} zIndexRange={[20, 0]} position={[0, 0.11, 0]}>
        <button
          type="button"
          className={`safe3d__label${active ? ' safe3d__label--active' : ''}`}
          aria-pressed={active}
          onClick={() => onSelect(hotspot.id)}
        >
          {children}
        </button>
      </Html>
    </group>
  )
}

function SafeScene({
  palette,
  active,
  onSelect,
}: {
  palette: Palette
  active: HotspotId | null
  onSelect: (id: HotspotId) => void
}) {
  const t = useT()
  const front = D / 2
  const doorW = W - WALL * 2
  const doorH = H - WALL * 2

  // Door-local positions are relative to the hinge line (left edge, front face).
  const doorHotspots: Hotspot[] = [
    { id: 'cam', label: 'ESP32-CAM', position: [doorW / 2, doorH / 2 - 0.12, DOOR_T + 0.01] },
    { id: 'rfid', label: 'RFID', position: [doorW - 0.2, 0.02, DOOR_T + 0.01] },
  ]
  const bodyHotspots: Hotspot[] = [
    { id: 'reed', label: t('component.reedSwitch'), position: [W / 2 - WALL / 2, 0.15, front + 0.005] },
    { id: 'sht', label: 'SHT31', position: [W / 2 - WALL - 0.01, H / 2 - 0.35, 0] },
    { id: 'mpu', label: 'MPU6050', position: [0, -H / 2 + 0.35, -front + WALL + 0.01] },
  ]

  const opening: Vec3[] = [
    [-W / 2 + WALL, -H / 2 + WALL, front],
    [W / 2 - WALL, -H / 2 + WALL, front],
    [W / 2 - WALL, H / 2 - WALL, front],
    [-W / 2 + WALL, H / 2 - WALL, front],
    [-W / 2 + WALL, -H / 2 + WALL, front],
  ]

  return (
    <>
      {/* Body shell, plus the inner outline of the front opening. */}
      <SketchBox size={[W, H, D]} palette={palette} />
      <Line points={opening} color={palette.line} lineWidth={1} />
      <SketchBox size={[W - WALL * 2, H - WALL * 2, D - WALL]} position={[0, 0, WALL / 2]} palette={palette} opacity={0} />

      {/* Sensor boards on the inside walls. */}
      <SketchBox size={[0.02, 0.12, 0.16]} position={[W / 2 - WALL - 0.01, H / 2 - 0.35, 0]} palette={palette} opacity={0.2} />
      <SketchBox size={[0.18, 0.12, 0.02]} position={[0, -H / 2 + 0.35, -front + WALL + 0.01]} palette={palette} opacity={0.2} />

      {bodyHotspots.map((hotspot) => (
        <Marker key={hotspot.id} hotspot={hotspot} palette={palette} active={active === hotspot.id} onSelect={onSelect}>
          {hotspot.label}
        </Marker>
      ))}

      {/* Door: pivots on the left hinge line and stands ajar. */}
      <group position={[-W / 2 + WALL, 0, front]} rotation={[0, DOOR_OPEN, 0]}>
        <SketchBox size={[doorW, doorH, DOOR_T]} position={[doorW / 2, 0, DOOR_T / 2]} palette={palette} opacity={0.1} />
        {/* Keypad and handle, sketched flat on the outer face. */}
        <SketchBox size={[0.18, 0.24, 0.01]} position={[doorW - 0.2, -0.22, DOOR_T + 0.005]} palette={palette} />
        <mesh position={[doorW / 2 - 0.05, -0.05, DOOR_T + 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.03, 24]} />
          <meshBasicMaterial color={palette.face} transparent opacity={0.1} depthWrite={false} />
          <Edges color={palette.line} threshold={30} />
        </mesh>
        {doorHotspots.map((hotspot) => (
          <Marker key={hotspot.id} hotspot={hotspot} palette={palette} active={active === hotspot.id} onSelect={onSelect}>
            {hotspot.label}
          </Marker>
        ))}
      </group>
    </>
  )
}

export default function SafeModel3D({
  active,
  onSelect,
}: {
  active: HotspotId | null
  onSelect: (id: HotspotId) => void
}) {
  const palette = usePalette()
  return (
    <Canvas
      className="safe3d__canvas"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [1.9, 1.1, 2.6], fov: 40 }}
    >
      <SafeScene palette={palette} active={active} onSelect={onSelect} />
      <OrbitControls makeDefault enablePan={false} minDistance={1.8} maxDistance={6} target={[0, 0, 0]} />
    </Canvas>
  )
}
