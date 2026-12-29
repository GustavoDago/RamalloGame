import {useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import * as THREE from 'three';

export type ClassicVehicleKind =
  | 'panamax'
  | 'barge'
  | 'train'
  | 'bus'
  | 'truck_grain'
  | 'truck_reefer'
  | 'truck_rn9';

export type SpecializedVehicleKind =
  | 'truck_coil'
  | 'truck_timber'
  | 'truck_cattle'
  | 'truck_vactor'
  | 'ambulance'
  | 'patrol_rural'
  | 'truck_mixer'
  | 'truck_modular'
  | 'tanker_bio'
  | 'drone_port'
  | 'tanker_h2'
  | 'tanker_rng'
  | 'agrobot_rtk'
  | 'metro_tram'
  | 'ecoshuttle'
  | 'grader_vial'
  | 'fire_truck';

export type AllVehicleKind = ClassicVehicleKind | SpecializedVehicleKind;

export type VehicleLoadPhase =
  | 'en_route_to_pickup'
  | 'loading'
  | 'en_route_to_dropoff'
  | 'unloading';

const _tmpParentQuat = new THREE.Quaternion();
const _tmpCamQuat = new THREE.Quaternion();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

function AxleWheels({zPositions}: {zPositions: number[]}) {
  return (
    <>
      {zPositions.map((wz, i) => (
        <group key={i}>
          <mesh position={[-0.15, 0.07, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.05, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.9} />
          </mesh>
          <mesh position={[0.15, 0.07, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.05, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function TruckCab({color}: {color: string}) {
  return (
    <>
      <mesh position={[0, 0.08, 0.02]}>
        <boxGeometry args={[0.26, 0.06, 1.15]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <AxleWheels zPositions={[-0.4, 0.02, 0.38]} />
      <mesh position={[0, 0.24, -0.44]} castShadow>
        <boxGeometry args={[0.32, 0.3, 0.32]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.29, -0.605]}>
        <boxGeometry args={[0.27, 0.11, 0.02]} />
        <meshStandardMaterial color="#bae6fd" metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.14, -0.61]}>
        <boxGeometry args={[0.3, 0.05, 0.03]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
    </>
  );
}

function CattleFigure({
  position,
  coatColor,
  headColor,
  scale = 1,
}: {
  position: [number, number, number];
  coatColor: string;
  headColor?: string;
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.055, 0]} castShadow>
        <boxGeometry args={[0.1, 0.09, 0.16]} />
        <meshStandardMaterial color={coatColor} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.08, -0.095]}>
        <boxGeometry args={[0.06, 0.06, 0.06]} />
        <meshStandardMaterial color={headColor ?? coatColor} roughness={0.85} />
      </mesh>
    </group>
  );
}

function TankLevelGauge({
  loadRatio,
  y,
  z,
  halfWidth,
  length,
  color,
  emissive,
  height = 0.048,
  showTop = false,
  topY = 0.47,
}: {
  loadRatio: number;
  y: number;
  z: number;
  halfWidth: number;
  length: number;
  color: string;
  emissive: string;
  height?: number;
  showTop?: boolean;
  topY?: number;
}) {
  const r = clamp01(loadRatio);
  const fillLen = length * r;
  const fillZ = z + length * 0.5 - fillLen * 0.5;
  const glow = 0.25 + r * 1.45;

  return (
    <>
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          {/* Dark recessed gauge channel */}
          <mesh position={[side * halfWidth, y, z]}>
            <boxGeometry args={[0.016, height + 0.016, length + 0.02]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>
          {/* Active glowing level bar */}
          {r > 0.02 && (
            <mesh position={[side * (halfWidth + 0.005), y, fillZ]}>
              <boxGeometry args={[0.014, height, fillLen]} />
              <meshStandardMaterial
                color={color}
                emissive={emissive}
                emissiveIntensity={glow}
                roughness={0.25}
              />
            </mesh>
          )}
        </group>
      ))}
      {showTop && (
        <group>
          <mesh position={[0, topY, z]}>
            <boxGeometry args={[0.065, 0.016, length + 0.02]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>
          {r > 0.02 && (
            <mesh position={[0, topY + 0.007, fillZ]}>
              <boxGeometry args={[0.045, 0.014, fillLen]} />
              <meshStandardMaterial
                color={color}
                emissive={emissive}
                emissiveIntensity={glow}
                roughness={0.25}
              />
            </mesh>
          )}
        </group>
      )}
    </>
  );
}

function TopLoadStrip({
  loadRatio,
  position,
  width,
  length,
  color,
  emissive,
}: {
  loadRatio: number;
  position: [number, number, number];
  width: number;
  length: number;
  color: string;
  emissive: string;
}) {
  const r = clamp01(loadRatio);
  const fillLen = length * r;
  const [px, py, pz] = position;
  const fillZ = pz + length * 0.5 - fillLen * 0.5;
  return (
    <group>
      <mesh position={[px, py, pz]}>
        <boxGeometry args={[width + 0.02, 0.014, length + 0.02]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} />
      </mesh>
      {r > 0.02 && (
        <mesh position={[px, py + 0.006, fillZ]}>
          <boxGeometry args={[width, 0.014, fillLen]} />
          <meshStandardMaterial
            color={color}
            emissive={emissive}
            emissiveIntensity={0.35 + r * 1.15}
            roughness={0.25}
          />
        </mesh>
      )}
    </group>
  );
}

function EmergencyLightbar({
  active,
  position,
  colorA,
  emissiveA,
  colorB,
  emissiveB,
  barWidth = 0.095,
  gap = 0.065,
}: {
  active: boolean;
  position: [number, number, number];
  colorA: string;
  emissiveA: string;
  colorB: string;
  emissiveB: string;
  barWidth?: number;
  gap?: number;
}) {
  const matARef = useRef<THREE.MeshStandardMaterial>(null);
  const matBRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({clock}) => {
    if (!matARef.current || !matBRef.current) return;
    if (!active) {
      matARef.current.emissiveIntensity = 0.04;
      matBRef.current.emissiveIntensity = 0.04;
      return;
    }
    const pulse = Math.sin(clock.getElapsedTime() * 11);
    matARef.current.emissiveIntensity = pulse >= 0 ? 2.3 : 0.35;
    matBRef.current.emissiveIntensity = pulse < 0 ? 2.3 : 0.35;
  });

  return (
    <group position={position}>
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[gap * 2 + barWidth + 0.02, 0.02, 0.07]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>
      <mesh position={[-gap, 0.015, 0]}>
        <boxGeometry args={[barWidth, 0.048, 0.06]} />
        <meshStandardMaterial
          ref={matARef}
          color={active ? colorA : '#334155'}
          emissive={emissiveA}
          emissiveIntensity={active ? 1.8 : 0.04}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[gap, 0.015, 0]}>
        <boxGeometry args={[barWidth, 0.048, 0.06]} />
        <meshStandardMaterial
          ref={matBRef}
          color={active ? colorB : '#334155'}
          emissive={emissiveB}
          emissiveIntensity={active ? 1.8 : 0.04}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/**
 * Crisp, zero-DOM 3D floating billboard progress bar above a vehicle.
 * Renders ONLY when `phase === 'loading' || phase === 'unloading' || isSelected`.
 */
export function VehicleLoadBar3D({
  loadRatio,
  phase = 'en_route_to_dropoff',
  isSelected = false,
  heightOffset = 0.92,
}: {
  loadRatio: number;
  phase?: VehicleLoadPhase;
  isSelected?: boolean;
  heightOffset?: number;
}) {
  const barRef = useRef<THREE.Group>(null);
  const visible =
    phase === 'loading' || phase === 'unloading' || isSelected;

  useFrame(({camera}) => {
    if (!visible || !barRef.current) return;
    const parent = barRef.current.parent;
    camera.getWorldQuaternion(_tmpCamQuat);
    if (parent) {
      parent.getWorldQuaternion(_tmpParentQuat);
      barRef.current.quaternion
        .copy(_tmpParentQuat)
        .invert()
        .multiply(_tmpCamQuat);
    } else {
      barRef.current.quaternion.copy(_tmpCamQuat);
    }
  });

  if (!visible) return null;

  const r = clamp01(loadRatio);
  const trackW = 0.64;
  const trackH = 0.075;
  const fillW = trackW * r;

  const isLoading = phase === 'loading';
  const isUnloading = phase === 'unloading';
  const fillColor = isLoading
    ? '#22d3ee'
    : isUnloading
      ? '#f59e0b'
      : '#38bdf8';
  const borderColor = isLoading
    ? '#10b981'
    : isUnloading
      ? '#fbbf24'
      : '#7dd3fc';

  return (
    <group ref={barRef} position={[0, heightOffset, 0]} renderOrder={18}>
      {/* Accent outer rim */}
      <mesh position={[0, 0, -0.004]}>
        <planeGeometry args={[trackW + 0.09, trackH + 0.07]} />
        <meshBasicMaterial
          color={borderColor}
          transparent
          opacity={0.9}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Dark chassis plate */}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[trackW + 0.04, trackH + 0.032]} />
        <meshBasicMaterial
          color="#070d19"
          transparent
          opacity={0.94}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Empty inner track */}
      <mesh position={[0, 0, 0.003]}>
        <planeGeometry args={[trackW, trackH]} />
        <meshBasicMaterial
          color="#1e293b"
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Dynamic progress fill */}
      {r > 0.01 && (
        <mesh position={[-trackW * 0.5 + fillW * 0.5, 0, 0.006]}>
          <planeGeometry args={[fillW, trackH]} />
          <meshBasicMaterial
            color={fillColor}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {/* Subtle 50% center tick */}
      <mesh position={[0, 0, 0.009]}>
        <planeGeometry args={[0.012, trackH + 0.01]} />
        <meshBasicMaterial
          color="#0f172a"
          transparent
          opacity={0.65}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/**
 * Unified procedural 3D model for all 24 Ramallo fleet vehicles (7 classic + 17 specialized)
 * with unmistakable visual feedback for empty (0), partial (0.3..0.7), and full (1) cargo states.
 */
export function VehicleModel3D({
  kind,
  loadRatio = 1,
  phase = 'en_route_to_dropoff',
}: {
  kind: AllVehicleKind;
  loadRatio?: number;
  phase?: VehicleLoadPhase;
}) {
  const r = clamp01(loadRatio);
  const isAtBay = phase === 'loading' || phase === 'unloading';

  switch (kind) {
    /* ===================================================================== */
    /* CLASSIC 7 RAMALLO FLEET MODELS                                        */
    /* ===================================================================== */

    /* 1. Buque Granelero Panamax (Hidrovía / Puerto Bunge) */
    case 'panamax': {
      // Hull rides noticeably lower in water when heavily laden
      const draftDrop = -0.068 * r;
      const grainHeight = 0.025 + r * 0.125;
      return (
        <group position={[0, draftDrop, 0]}>
          {/* Red lower waterline hull */}
          <mesh position={[0, 0.1, 0.05]} castShadow>
            <boxGeometry args={[0.76, 0.2, 2.45]} />
            <meshStandardMaterial color="#991b1b" roughness={0.6} />
          </mesh>
          {/* Dark slate upper hull freeboard */}
          <mesh position={[0, 0.28, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.18, 2.42]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          {/* Tapered Pointed Ship Bow at -Z */}
          <mesh
            position={[0, 0.2, -1.36]}
            rotation={[Math.PI / 2, Math.PI / 4, 0]}
            castShadow>
            <coneGeometry args={[0.54, 0.52, 4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.55} />
          </mesh>
          {/* Weather Deck */}
          <mesh position={[0, 0.38, -0.05]}>
            <boxGeometry args={[0.68, 0.03, 2.1]} />
            <meshStandardMaterial color="#64748b" roughness={0.75} />
          </mesh>
          {/* 4 Cargo Holds: dark empty sunken cavities at 0 -> rising golden grain mounds */}
          {[-0.88, -0.44, 0.0, 0.44].map((hz, i) => (
            <group key={i} position={[0, 0.4, hz]}>
              {/* Steel hatch coaming frame */}
              <mesh position={[0, 0.025, 0]} castShadow>
                <boxGeometry args={[0.54, 0.055, 0.36]} />
                <meshStandardMaterial color="#334155" roughness={0.7} />
              </mesh>
              {/* Dark empty hold interior cavity */}
              <mesh position={[0, 0.034, 0]}>
                <boxGeometry args={[0.46, 0.044, 0.28]} />
                <meshStandardMaterial color="#0f172a" roughness={0.95} />
              </mesh>
              {/* Rising golden grain cargo mound */}
              {r > 0.04 && (
                <>
                  <mesh
                    position={[0, 0.02 + grainHeight * 0.5, 0]}
                    castShadow>
                    <boxGeometry args={[0.46, grainHeight, 0.28]} />
                    <meshStandardMaterial color="#ca8a04" roughness={0.68} />
                  </mesh>
                  {r > 0.35 && (
                    <mesh position={[0, 0.02 + grainHeight + 0.02 * r, 0]}>
                      <boxGeometry
                        args={[0.36, 0.045 * r, 0.2]}
                      />
                      <meshStandardMaterial color="#facc15" roughness={0.6} />
                    </mesh>
                  )}
                </>
              )}
            </group>
          ))}
          {/* 3 Deck Cargo Cranes between hatches */}
          {[-0.66, -0.22, 0.22].map((cz, i) => (
            <group key={i} position={[0, 0.4, cz]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.055, 0.36, 8]} />
                <meshStandardMaterial color="#facc15" />
              </mesh>
              <mesh position={[0, 0.32, -0.14]} rotation={[0.45, 0, 0]}>
                <boxGeometry args={[0.04, 0.04, 0.34]} />
                <meshStandardMaterial color="#eab308" />
              </mesh>
            </group>
          ))}
          {/* Multi-tier White Aft Bridge Superstructure at +Z */}
          <mesh position={[0, 0.62, 0.94]} castShadow>
            <boxGeometry args={[0.64, 0.48, 0.5]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.38} />
          </mesh>
          {/* Bridge Wings + Wraparound Dark Glass Windows */}
          <mesh position={[0, 0.78, 0.86]} castShadow>
            <boxGeometry args={[0.82, 0.14, 0.24]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.78, 0.73]}>
            <boxGeometry args={[0.76, 0.07, 0.03]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} />
          </mesh>
          {/* Funnel Smokestack + Radar Mast */}
          <mesh position={[0, 0.96, 1.06]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.26, 8]} />
            <meshStandardMaterial color="#dc2626" roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.02, 0.86]}>
            <cylinderGeometry args={[0.015, 0.02, 0.34, 6]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
          {/* Foam wake behind stern (stays on water surface) */}
          <mesh
            position={[0, 0.02 - draftDrop, 1.55]}
            rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.56, 0.75]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.45} />
          </mesh>
        </group>
      );
    }

    /* 2. Barcaza Ganadera + Remolcador (Islas Lechiguanas <-> Costa Ramallo) */
    case 'barge': {
      // 0 when empty, 3 at partial (~0.5), 6 at full (1.0)
      const cattleCount =
        r < 0.12
          ? 0
          : r < 0.28
            ? 1
            : r < 0.42
              ? 2
              : r < 0.68
                ? 3
                : r < 0.84
                  ? 4
                  : r < 0.94
                    ? 5
                    : 6;
      const cattleSlots: Array<{
        pos: [number, number, number];
        coat: string;
        head: string;
      }> = [
        {pos: [-0.12, 0.23, -0.36], coat: '#7c2d12', head: '#451a03'},
        {pos: [0.12, 0.23, -0.14], coat: '#f5f5f4', head: '#78350f'},
        {pos: [-0.12, 0.23, 0.08], coat: '#9a3412', head: '#f5f5f4'},
        {pos: [0.12, 0.23, -0.36], coat: '#451a03', head: '#f5f5f4'},
        {pos: [-0.12, 0.23, -0.14], coat: '#e7e5e4', head: '#451a03'},
        {pos: [0.12, 0.23, 0.08], coat: '#b45309', head: '#78350f'},
      ];

      return (
        <group position={[0, -0.03 * r, 0]}>
          {/* Steel barge hull */}
          <mesh position={[0, 0.11, -0.08]} castShadow>
            <boxGeometry args={[0.66, 0.22, 1.15]} />
            <meshStandardMaterial color="#475569" roughness={0.7} />
          </mesh>
          {/* Open-top slatted livestock pen floor + perimeter wooden rails */}
          <mesh position={[0, 0.225, -0.14]}>
            <boxGeometry args={[0.54, 0.02, 0.84]} />
            <meshStandardMaterial color="#5c3317" roughness={0.92} />
          </mesh>
          {/* Left & right fence rails (two tiers so interior cattle are clearly visible) */}
          {([-0.27, 0.27] as const).map((fx, si) => (
            <group key={si}>
              <mesh position={[fx, 0.28, -0.14]} castShadow>
                <boxGeometry args={[0.035, 0.04, 0.86]} />
                <meshStandardMaterial color="#a16207" roughness={0.82} />
              </mesh>
              <mesh position={[fx, 0.37, -0.14]} castShadow>
                <boxGeometry args={[0.035, 0.04, 0.86]} />
                <meshStandardMaterial color="#b45309" roughness={0.82} />
              </mesh>
            </group>
          ))}
          {/* Front & rear pen walls */}
          {([-0.56, 0.28] as const).map((fz, fi) => (
            <mesh key={fi} position={[0, 0.32, fz]} castShadow>
              <boxGeometry args={[0.56, 0.18, 0.035]} />
              <meshStandardMaterial color="#a16207" roughness={0.82} />
            </mesh>
          ))}
          {/* Visible brown/white cattle figures inside pen */}
          {cattleSlots.slice(0, cattleCount).map((cow, i) => (
            <CattleFigure
              key={i}
              position={cow.pos}
              coatColor={cow.coat}
              headColor={cow.head}
            />
          ))}
          {/* Pusher Tug Wheelhouse at Stern (+Z) */}
          <mesh position={[0, 0.32, 0.44]} castShadow>
            <boxGeometry args={[0.42, 0.34, 0.3]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.38, 0.285]}>
            <boxGeometry args={[0.34, 0.1, 0.02]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.5} />
          </mesh>
        </group>
      );
    }

    /* 3. Tren de Carga (FC Mitre / Belgrano Cargas) */
    case 'train': {
      const moundH = 0.03 + r * 0.12;
      return (
        <group>
          {/* Diesel Locomotive at -Z */}
          <group position={[0, 0, -1.0]}>
            <mesh position={[0, 0.08, 0]}>
              <boxGeometry args={[0.34, 0.12, 0.74]} />
              <meshStandardMaterial color="#1e293b" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.26, 0]} castShadow>
              <boxGeometry args={[0.4, 0.3, 0.78]} />
              <meshStandardMaterial color="#0284c7" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.18, -0.4]}>
              <boxGeometry args={[0.41, 0.1, 0.03]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0, 0.31, -0.395]}>
              <boxGeometry args={[0.32, 0.11, 0.02]} />
              <meshStandardMaterial color="#bae6fd" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.22, -0.41]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#facc15"
                emissiveIntensity={1.6}
              />
            </mesh>
            <mesh position={[0, 0.43, 0.12]}>
              <boxGeometry args={[0.24, 0.05, 0.38]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          </group>

          {/* 3 Grain Hopper Cars: empty dark cavities when 0 -> golden mounds rising with loadRatio */}
          {[-0.14, 0.68, 1.5].map((cz, i) => (
            <group key={i} position={[0, 0, cz]}>
              <mesh position={[0, 0.07, 0]}>
                <boxGeometry args={[0.32, 0.1, 0.66]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              {/* Lower car hull */}
              <mesh position={[0, 0.2, 0]} castShadow>
                <boxGeometry args={[0.38, 0.18, 0.72]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#f1f5f9' : '#e2e8f0'}
                  roughness={0.48}
                />
              </mesh>
              {/* Open hopper top side walls + end bulkheads framing dark cavity */}
              {([-0.17, 0.17] as const).map((wx, wi) => (
                <mesh key={wi} position={[wx, 0.335, 0]} castShadow>
                  <boxGeometry args={[0.04, 0.11, 0.72]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? '#f1f5f9' : '#e2e8f0'}
                    roughness={0.48}
                  />
                </mesh>
              ))}
              {([-0.34, 0.34] as const).map((ez, ei) => (
                <mesh key={ei} position={[0, 0.335, ez]}>
                  <boxGeometry args={[0.38, 0.11, 0.04]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
                </mesh>
              ))}
              {/* Blue livery stripe */}
              <mesh position={[0, 0.25, 0]}>
                <boxGeometry args={[0.395, 0.09, 0.58]} />
                <meshStandardMaterial color="#0284c7" roughness={0.3} />
              </mesh>
              {/* Empty dark hopper cavity bottom */}
              <mesh position={[0, 0.295, 0]}>
                <boxGeometry args={[0.3, 0.02, 0.64]} />
                <meshStandardMaterial color="#0f172a" roughness={0.95} />
              </mesh>
              {/* Rising golden grain cargo mound */}
              {r > 0.04 && (
                <>
                  <mesh
                    position={[0, 0.3 + moundH * 0.5, 0]}
                    castShadow>
                    <boxGeometry args={[0.29, moundH, 0.62]} />
                    <meshStandardMaterial color="#eab308" roughness={0.68} />
                  </mesh>
                  {r > 0.4 && (
                    <mesh position={[0, 0.3 + moundH + 0.018 * r, 0]}>
                      <boxGeometry args={[0.21, 0.04 * r, 0.48]} />
                      <meshStandardMaterial color="#fde047" roughness={0.58} />
                    </mesh>
                  )}
                </>
              )}
            </group>
          ))}
        </group>
      );
    }

    /* 4. Colectivo Interurbano / Shuttle Planta (Línea 342) */
    case 'bus': {
      const paxCount = r < 0.12 ? 0 : Math.min(6, Math.max(1, Math.round(r * 6)));
      const paxSlots: Array<[number, number, string]> = [
        [-0.08, -0.24, '#1e293b'],
        [0.08, -0.14, '#7c2d12'],
        [-0.08, -0.02, '#1e3a8a'],
        [0.08, 0.08, '#334155'],
        [-0.08, 0.2, '#991b1b'],
        [0.08, 0.28, '#0f172a'],
      ];
      return (
        <group>
          <AxleWheels zPositions={[-0.26, 0.26]} />
          {/* Lower blue coach body */}
          <mesh position={[0, 0.15, 0]} castShadow>
            <boxGeometry args={[0.34, 0.16, 0.92]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
          {/* Upper roof & front/rear pillars */}
          <mesh position={[0, 0.37, 0]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.92]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
          {([-0.43, 0.43] as const).map((pz, i) => (
            <mesh key={i} position={[0, 0.28, pz]}>
              <boxGeometry args={[0.33, 0.14, 0.06]} />
              <meshStandardMaterial color="#1d4ed8" roughness={0.4} />
            </mesh>
          ))}
          {/* Warm glowing cabin interior core scaling with occupancy */}
          <mesh position={[0, 0.26, 0]}>
            <boxGeometry args={[0.22, 0.12, 0.74]} />
            <meshStandardMaterial
              color={r > 0.1 ? '#fef08a' : '#1e293b'}
              emissive="#f59e0b"
              emissiveIntensity={r > 0.1 ? 0.2 + r * 0.95 : 0}
              roughness={0.6}
            />
          </mesh>
          {/* Passenger silhouettes inside cabin */}
          {paxSlots.slice(0, paxCount).map(([px, pz, col], i) => (
            <mesh key={i} position={[px, 0.275, pz]}>
              <boxGeometry args={[0.075, 0.105, 0.075]} />
              <meshStandardMaterial color={col} roughness={0.8} />
            </mesh>
          ))}
          {/* Translucent glazed window band */}
          <mesh position={[0, 0.28, -0.02]}>
            <boxGeometry args={[0.352, 0.13, 0.78]} />
            <meshStandardMaterial
              color={r > 0.15 ? '#fde68a' : '#64748b'}
              emissive="#f59e0b"
              emissiveIntensity={r * 0.48}
              metalness={0.45}
              roughness={0.2}
              transparent
              opacity={0.46}
            />
          </mesh>
          {/* Roof AC unit + occupancy indicator strip */}
          <mesh position={[0, 0.415, 0.08]}>
            <boxGeometry args={[0.2, 0.045, 0.34]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.405, -0.24]}
            width={0.1}
            length={0.26}
            color="#fde047"
            emissive="#f59e0b"
          />
        </group>
      );
    }

    /* 5. Camión Cerealero Tolva */
    case 'truck_grain': {
      const coveredByTarp = r >= 0.85;
      const grainH = 0.03 + Math.min(1, r) * 0.27;
      return (
        <group>
          <TruckCab color="#dc2626" />
          {/* Open hopper floor + outer amber walls (hollow when empty!) */}
          <mesh position={[0, 0.13, 0.22]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.86]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.16, 0.22]}>
            <boxGeometry args={[0.28, 0.02, 0.8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.95} />
          </mesh>
          {([-0.155, 0.155] as const).map((wx, i) => (
            <mesh key={i} position={[wx, 0.31, 0.22]} castShadow>
              <boxGeometry args={[0.032, 0.32, 0.86]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.48} />
            </mesh>
          ))}
          {([-0.195, 0.635] as const).map((wz, i) => (
            <mesh key={i} position={[0, 0.31, wz]} castShadow>
              <boxGeometry args={[0.34, 0.32, 0.032]} />
              <meshStandardMaterial color="#d97706" roughness={0.48} />
            </mesh>
          ))}
          {/* Rising golden grain heap inside open hopper bed */}
          {r > 0.04 && (
            <>
              <mesh position={[0, 0.165 + grainH * 0.5, 0.22]} castShadow>
                <boxGeometry args={[0.275, grainH, 0.79]} />
                <meshStandardMaterial color="#eab308" roughness={0.68} />
              </mesh>
              {!coveredByTarp && r > 0.35 && (
                <mesh position={[0, 0.165 + grainH + 0.025 * r, 0.22]}>
                  <boxGeometry args={[0.2, 0.05 * r, 0.66]} />
                  <meshStandardMaterial color="#fde047" roughness={0.6} />
                </mesh>
              )}
            </>
          )}
          {/* Iconic green canvas tarp covers hopper when >= 85%, rolled at front when open */}
          {coveredByTarp ? (
            <mesh position={[0, 0.485, 0.22]} castShadow>
              <boxGeometry args={[0.33, 0.055, 0.84]} />
              <meshStandardMaterial color="#15803d" roughness={0.78} />
            </mesh>
          ) : (
            <mesh
              position={[0, 0.485, -0.17]}
              rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.032, 0.032, 0.32, 8]} />
              <meshStandardMaterial color="#15803d" roughness={0.8} />
            </mesh>
          )}
        </group>
      );
    }

    /* 6. Camión Frigorífico Térmico (Reefer — ArreBeef) */
    case 'truck_reefer': {
      const palletCount = r < 0.12 ? 0 : Math.min(4, Math.max(1, Math.round(r * 4)));
      const showInterior = r < 0.9 || isAtBay;
      return (
        <group>
          <TruckCab color="#1d4ed8" />
          {/* Insulated white reefer box */}
          <mesh position={[0, 0.28, 0.19]} castShadow>
            <boxGeometry args={[0.34, 0.36, 0.8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          {/* Front Thermo King cooling unit + active chill LED */}
          <mesh position={[0, 0.36, -0.225]}>
            <boxGeometry args={[0.24, 0.14, 0.07]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.4} />
          </mesh>
          <mesh position={[0.08, 0.4, -0.262]}>
            <boxGeometry args={[0.04, 0.03, 0.015]} />
            <meshStandardMaterial
              color={r > 0.15 ? '#22d3ee' : '#475569'}
              emissive="#06b6d4"
              emissiveIntensity={r > 0.15 ? 1.5 : 0}
            />
          </mesh>
          {/* Rear cargo bay & pallets fullness indicator */}
          <mesh position={[0, 0.28, 0.61]}>
            <boxGeometry args={[0.3, 0.3, 0.07]} />
            <meshStandardMaterial
              color={showInterior ? '#0f172a' : '#e2e8f0'}
              roughness={0.85}
            />
          </mesh>
          {showInterior &&
            Array.from({length: palletCount}).map((_, i) => {
              const col = i % 2 === 0 ? -0.065 : 0.065;
              const row = i < 2 ? 0.21 : 0.33;
              return (
                <group key={i} position={[col, row, 0.63]}>
                  <mesh position={[0, -0.04, 0]}>
                    <boxGeometry args={[0.11, 0.02, 0.06]} />
                    <meshStandardMaterial color="#a16207" />
                  </mesh>
                  <mesh>
                    <boxGeometry args={[0.105, 0.075, 0.055]} />
                    <meshStandardMaterial
                      color={i % 2 === 0 ? '#bfdbfe' : '#fca5a5'}
                      roughness={0.45}
                    />
                  </mesh>
                </group>
              );
            })}
          {/* Rear door vertical fullness bar */}
          <mesh position={[0.155, 0.28, 0.655]}>
            <boxGeometry args={[0.025, 0.26, 0.015]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {r > 0.03 && (
            <mesh position={[0.155, 0.15 + 0.13 * r, 0.662]}>
              <boxGeometry args={[0.02, 0.26 * r, 0.015]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0284c7"
                emissiveIntensity={0.9}
              />
            </mesh>
          )}
          {/* Subtle top roof load strip (0..100%) */}
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.468, 0.2]}
            width={0.1}
            length={0.7}
            color="#38bdf8"
            emissive="#0284c7"
          />
        </group>
      );
    }

    /* 7. Camión Logístico Troncal RN 9 */
    case 'truck_rn9': {
      const palletCount = r < 0.12 ? 0 : Math.min(4, Math.max(1, Math.round(r * 4)));
      const showInterior = r < 0.9 || isAtBay;
      return (
        <group>
          <TruckCab color="#0f172a" />
          {/* Sky-blue logistics container trailer */}
          <mesh position={[0, 0.28, 0.19]} castShadow>
            <boxGeometry args={[0.34, 0.36, 0.8]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.45} />
          </mesh>
          {/* Rear cargo recess with visible pallets */}
          <mesh position={[0, 0.28, 0.61]}>
            <boxGeometry args={[0.3, 0.3, 0.07]} />
            <meshStandardMaterial
              color={showInterior ? '#0f172a' : '#0284c7'}
              roughness={0.85}
            />
          </mesh>
          {showInterior &&
            Array.from({length: palletCount}).map((_, i) => {
              const col = i % 2 === 0 ? -0.065 : 0.065;
              const row = i < 2 ? 0.21 : 0.33;
              return (
                <group key={i} position={[col, row, 0.63]}>
                  <mesh position={[0, -0.04, 0]}>
                    <boxGeometry args={[0.11, 0.02, 0.06]} />
                    <meshStandardMaterial color="#92400e" />
                  </mesh>
                  <mesh>
                    <boxGeometry args={[0.105, 0.075, 0.055]} />
                    <meshStandardMaterial
                      color={i % 2 === 0 ? '#f59e0b' : '#e2e8f0'}
                      roughness={0.5}
                    />
                  </mesh>
                </group>
              );
            })}
          {/* Rear door fullness indicator */}
          <mesh position={[0.155, 0.28, 0.655]}>
            <boxGeometry args={[0.025, 0.26, 0.015]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {r > 0.03 && (
            <mesh position={[0.155, 0.15 + 0.13 * r, 0.662]}>
              <boxGeometry args={[0.02, 0.26 * r, 0.015]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#eab308"
                emissiveIntensity={0.85}
              />
            </mesh>
          )}
          {/* Top roof load strip (0..100%) */}
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.468, 0.2]}
            width={0.1}
            length={0.7}
            color="#facc15"
            emissive="#eab308"
          />
        </group>
      );
    }

    /* ===================================================================== */
    /* 17 SPECIALIZED RAMALLO FLEET MODELS                                   */
    /* ===================================================================== */

    /* 8. Camión Porta-Bobinas de Acero (Acería Ternium) */
    case 'truck_coil': {
      // 0 coils when < 0.25, 1 coil at 0.25..0.74, 2 coils when >= 0.75
      const coilCount = r < 0.25 ? 0 : r < 0.75 ? 1 : 2;
      const coilPositions = [-0.02, 0.42];
      return (
        <group>
          <TruckCab color="#b91c1c" />
          {/* Heavy steel flatbed deck */}
          <mesh position={[0, 0.14, 0.22]} castShadow>
            <boxGeometry args={[0.34, 0.06, 0.88]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
          {/* Steel cradle chocks (visible even when flatbed is empty) */}
          {coilPositions.map((cz, i) => (
            <mesh key={i} position={[0, 0.18, cz]}>
              <boxGeometry args={[0.28, 0.03, 0.18]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
          {/* 0, 1, or 2 Giant Steel Coils */}
          {coilPositions.slice(0, coilCount).map((cz, i) => (
            <group key={i} position={[0, 0.3, cz]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.15, 0.15, 0.24, 14]} />
                <meshStandardMaterial
                  color={i === 0 ? '#94a3b8' : '#cbd5e1'}
                  metalness={0.78}
                  roughness={0.28}
                />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.055, 0.255, 10]} />
                <meshStandardMaterial color="#1e293b" roughness={0.8} />
              </mesh>
            </group>
          ))}
        </group>
      );
    }

    /* 9. Camión Forestal Rollizero (Maderera Fiplasto) */
    case 'truck_timber': {
      // 0 logs < 0.2, 1 log 0.2..0.49, 2 logs 0.5..0.79, 3 logs >= 0.8
      const logCount = r < 0.2 ? 0 : r < 0.5 ? 1 : r < 0.8 ? 2 : 3;
      const logSlots: Array<[number, number, string]> = [
        [-0.08, 0.23, '#92400e'],
        [0.08, 0.23, '#78350f'],
        [0, 0.33, '#a16207'],
      ];
      return (
        <group>
          <TruckCab color="#15803d" />
          <mesh position={[0, 0.14, 0.22]} castShadow>
            <boxGeometry args={[0.32, 0.06, 0.88]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          {/* Steel log-bunk stanchions (empty stakes unmistakable at 0 logs) */}
          {([-0.155, 0.155] as const).map((sx, si) =>
            ([-0.08, 0.22, 0.52] as const).map((sz, zi) => (
              <mesh key={`${si}_${zi}`} position={[sx, 0.28, sz]}>
                <boxGeometry args={[0.022, 0.24, 0.025]} />
                <meshStandardMaterial color="#475569" metalness={0.5} />
              </mesh>
            )),
          )}
          {/* Stacked Eucalyptus Logs */}
          {logSlots.slice(0, logCount).map(([lx, ly, col], i) => (
            <mesh
              key={i}
              position={[lx, ly, 0.22]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow>
              <cylinderGeometry args={[0.075, 0.075, 0.84, 8]} />
              <meshStandardMaterial color={col} roughness={0.85} />
            </mesh>
          ))}
        </group>
      );
    }

    /* 10. Camión Jaula de Hacienda (ArreBeef / Ganadería) */
    case 'truck_cattle': {
      const cattleCount =
        r < 0.12 ? 0 : Math.min(6, Math.max(1, Math.round(r * 6)));
      const cageSlots: Array<{
        pos: [number, number, number];
        coat: string;
        head: string;
      }> = [
        {pos: [-0.07, 0.16, -0.06], coat: '#f5f5f4', head: '#78350f'},
        {pos: [0.07, 0.16, 0.16], coat: '#7c2d12', head: '#451a03'},
        {pos: [-0.07, 0.16, 0.38], coat: '#9a3412', head: '#f5f5f4'},
        {pos: [0.07, 0.16, -0.06], coat: '#451a03', head: '#f5f5f4'},
        {pos: [-0.07, 0.16, 0.16], coat: '#e7e5e4', head: '#451a03'},
        {pos: [0.07, 0.16, 0.38], coat: '#b45309', head: '#78350f'},
      ];
      return (
        <group>
          <TruckCab color="#78350f" />
          {/* Open slatted livestock cage floor */}
          <mesh position={[0, 0.14, 0.22]} castShadow>
            <boxGeometry args={[0.34, 0.04, 0.86]} />
            <meshStandardMaterial color="#451a03" roughness={0.9} />
          </mesh>
          {/* Front & rear wooden bulkheads */}
          {([-0.195, 0.635] as const).map((ez, i) => (
            <mesh key={i} position={[0, 0.3, ez]} castShadow>
              <boxGeometry args={[0.34, 0.32, 0.032]} />
              <meshStandardMaterial color="#b45309" roughness={0.78} />
            </mesh>
          ))}
          {/* Horizontal wooden slats along both sides with open gaps */}
          {([-0.162, 0.162] as const).map((sx, si) =>
            ([0.2, 0.31, 0.42] as const).map((sy, yi) => (
              <mesh key={`${si}_${yi}`} position={[sx, sy, 0.22]} castShadow>
                <boxGeometry args={[0.022, 0.045, 0.86]} />
                <meshStandardMaterial color="#b45309" roughness={0.75} />
              </mesh>
            )),
          )}
          {/* Vertical corner posts */}
          {([-0.162, 0.162] as const).map((sx, si) =>
            ([-0.02, 0.22, 0.46] as const).map((sz, zi) => (
              <mesh key={`p_${si}_${zi}`} position={[sx, 0.3, sz]}>
                <boxGeometry args={[0.024, 0.32, 0.024]} />
                <meshStandardMaterial color="#78350f" />
              </mesh>
            )),
          )}
          {/* Livestock silhouettes clearly visible inside slatted trailer */}
          {cageSlots.slice(0, cattleCount).map((cow, i) => (
            <CattleFigure
              key={i}
              position={cow.pos}
              coatColor={cow.coat}
              headColor={cow.head}
              scale={0.85}
            />
          ))}
        </group>
      );
    }

    /* 11. Camión Atmosférico / Desobstructor Vactor (COOSPRAL) */
    case 'truck_vactor':
      return (
        <group>
          <TruckCab color="#0284c7" />
          <mesh
            position={[0, 0.3, 0.2]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.82, 12]} />
            <meshStandardMaterial
              color="#38bdf8"
              metalness={0.45}
              roughness={0.35}
            />
          </mesh>
          {/* Glowing cyan level-gauge strip along tank */}
          <TankLevelGauge
            loadRatio={r}
            y={0.3}
            z={0.2}
            halfWidth={0.164}
            length={0.7}
            color="#22d3ee"
            emissive="#06b6d4"
            showTop
            topY={0.468}
          />
          {/* Suction boom arm */}
          <mesh position={[0, 0.48, -0.08]} rotation={[0.35, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.42, 8]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
        </group>
      );

    /* 12. Ambulancia UTIM Tier 0 (Hospital Gomendio / M5.2-HOS) */
    case 'ambulance': {
      const onMission = r > 0.2 || isAtBay;
      return (
        <group>
          <AxleWheels zPositions={[-0.22, 0.22]} />
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.32, 0.28, 0.72]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          {/* Red emergency stripe & medical roof cross */}
          <mesh position={[0, 0.22, 0.04]}>
            <boxGeometry args={[0.335, 0.06, 0.56]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          <mesh position={[0, 0.365, 0.1]}>
            <boxGeometry args={[0.16, 0.012, 0.05]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          <mesh position={[0, 0.365, 0.1]}>
            <boxGeometry args={[0.05, 0.012, 0.16]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          {/* Active pulsing Blue/Red Roof Lightbar when on mission */}
          <EmergencyLightbar
            active={onMission}
            position={[0, 0.38, -0.18]}
            colorA="#38bdf8"
            emissiveA="#0284c7"
            colorB="#f87171"
            emissiveB="#dc2626"
          />
        </group>
      );
    }

    /* 13. Móvil 4x4 Patrulla Rural / Municipal */
    case 'patrol_rural': {
      const onMission = r > 0.2 || isAtBay;
      return (
        <group>
          <AxleWheels zPositions={[-0.2, 0.2]} />
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.28, 0.16, 0.64]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.3, -0.05]} castShadow>
            <boxGeometry args={[0.26, 0.12, 0.28]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          {/* Field supply crate in pickup bed when on mission */}
          {r > 0.35 && (
            <mesh position={[0, 0.28, 0.2]} castShadow>
              <boxGeometry args={[0.2, 0.08, 0.16]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.5} />
            </mesh>
          )}
          {/* Active pulsing Blue Roof Lightbar when on mission */}
          <EmergencyLightbar
            active={onMission}
            position={[0, 0.38, -0.05]}
            colorA="#38bdf8"
            emissiveA="#0284c7"
            colorB="#93c5fd"
            emissiveB="#2563eb"
            barWidth={0.08}
            gap={0.052}
          />
        </group>
      );
    }

    /* 14. Hormigonera / Batea de Escoria (syn_escoria) */
    case 'truck_mixer': {
      const fillBandLen = 0.08 + r * 0.54;
      return (
        <group>
          <TruckCab color="#ea580c" />
          {/* Inclined white mixer drum */}
          <group position={[0, 0.32, 0.2]} rotation={[Math.PI / 2 - 0.18, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.14, 0.2, 0.78, 12]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.45} />
            </mesh>
            {/* Rotating-look spiral/diagonal drum accent stripes */}
            {([-0.24, 0.24] as const).map((sy, i) => (
              <mesh key={i} position={[0, sy, 0]} rotation={[0, 0, 0.22]}>
                <cylinderGeometry args={[0.182, 0.182, 0.045, 12]} />
                <meshStandardMaterial color="#334155" roughness={0.5} />
              </mesh>
            ))}
            {/* Dynamic bright orange fill band scaling with loadRatio */}
            {r > 0.04 && (
              <mesh position={[0, 0, 0]}>
                <cylinderGeometry
                  args={[0.186, 0.194, fillBandLen, 12]}
                />
                <meshStandardMaterial
                  color="#f97316"
                  emissive="#ea580c"
                  emissiveIntensity={0.18 + r * 0.65}
                  roughness={0.35}
                />
              </mesh>
            )}
          </group>
          {/* Rear discharge hopper chute */}
          <mesh position={[0, 0.22, 0.62]} rotation={[0.4, 0, 0]}>
            <boxGeometry args={[0.14, 0.08, 0.16]} />
            <meshStandardMaterial
              color={r > 0.25 ? '#94a3b8' : '#334155'}
              roughness={0.7}
            />
          </mesh>
        </group>
      );
    }

    /* 15. Carretón de Vivienda Modular / Silos (syn_metalmecanica) */
    case 'truck_modular': {
      // Empty flatbed < 0.35, partial steel frame 0.35..0.79, full modular house >= 0.8
      const stage = r < 0.35 ? 'empty' : r < 0.8 ? 'frame' : 'full';
      return (
        <group>
          <TruckCab color="#0f766e" />
          {/* Wide flatbed trailer deck */}
          <mesh position={[0, 0.13, 0.24]} castShadow>
            <boxGeometry args={[0.4, 0.06, 0.94]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          {/* Amber wide-load safety corner markers */}
          {([-0.19, 0.19] as const).map((mx, i) => (
            <mesh key={i} position={[mx, 0.165, 0.69]}>
              <boxGeometry args={[0.04, 0.03, 0.04]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#d97706"
                emissiveIntensity={0.6}
              />
            </mesh>
          ))}
          {stage === 'frame' && (
            /* Partial open steel-framing skeleton */
            <group position={[0, 0.16, 0.24]}>
              <mesh position={[0, 0.015, 0]}>
                <boxGeometry args={[0.4, 0.03, 0.82]} />
                <meshStandardMaterial
                  color="#64748b"
                  metalness={0.65}
                  roughness={0.35}
                />
              </mesh>
              {/* 6 Vertical steel posts */}
              {([-0.19, 0.19] as const).map((px, pi) =>
                ([-0.38, 0, 0.38] as const).map((pz, zi) => (
                  <mesh key={`${pi}_${zi}`} position={[px, 0.16, pz]} castShadow>
                    <boxGeometry args={[0.03, 0.3, 0.03]} />
                    <meshStandardMaterial
                      color="#cbd5e1"
                      metalness={0.75}
                      roughness={0.3}
                    />
                  </mesh>
                )),
              )}
              {/* Top perimeter frame beams */}
              {([-0.19, 0.19] as const).map((px, i) => (
                <mesh key={`tb_${i}`} position={[px, 0.31, 0]}>
                  <boxGeometry args={[0.03, 0.03, 0.82]} />
                  <meshStandardMaterial
                    color="#cbd5e1"
                    metalness={0.75}
                    roughness={0.3}
                  />
                </mesh>
              ))}
              {([-0.38, 0.38] as const).map((pz, i) => (
                <mesh key={`cb_${i}`} position={[0, 0.31, pz]}>
                  <boxGeometry args={[0.41, 0.03, 0.03]} />
                  <meshStandardMaterial
                    color="#14b8a6"
                    metalness={0.5}
                    roughness={0.35}
                  />
                </mesh>
              ))}
            </group>
          )}
          {stage === 'full' && (
            /* Full enclosed modular house unit */
            <group>
              <mesh position={[0, 0.32, 0.24]} castShadow>
                <boxGeometry args={[0.42, 0.34, 0.84]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.34, 0.24]}>
                <boxGeometry args={[0.435, 0.12, 0.54]} />
                <meshStandardMaterial color="#14b8a6" />
              </mesh>
              <mesh position={[0, 0.505, 0.24]} castShadow>
                <boxGeometry args={[0.44, 0.035, 0.86]} />
                <meshStandardMaterial color="#0f766e" roughness={0.45} />
              </mesh>
            </group>
          )}
        </group>
      );
    }

    /* 16. Cisterna Biodiésel / Fertilizante Líquido (syn_biodiesel / syn_fertilizantes) */
    case 'tanker_bio':
      return (
        <group>
          <TruckCab color="#65a30d" />
          <mesh
            position={[0, 0.3, 0.22]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow>
            <cylinderGeometry args={[0.165, 0.165, 0.86, 14]} />
            <meshStandardMaterial
              color="#eab308"
              metalness={0.55}
              roughness={0.28}
            />
          </mesh>
          <TankLevelGauge
            loadRatio={r}
            y={0.3}
            z={0.22}
            halfWidth={0.17}
            length={0.74}
            color="#a3e635"
            emissive="#65a30d"
          />
          <mesh position={[0, 0.47, 0.22]}>
            <boxGeometry args={[0.1, 0.04, 0.56]} />
            <meshStandardMaterial color="#15803d" />
          </mesh>
        </group>
      );

    /* 17. Dron / AGV Smart Port (syn_indtech / syn_datacenter) */
    case 'drone_port':
      return (
        <group position={[0, 1.35, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.26, 0.08, 0.26]} />
            <meshStandardMaterial
              color="#06b6d4"
              emissive="#0891b2"
              emissiveIntensity={0.3 + r * 1.4}
              metalness={0.6}
            />
          </mesh>
          {/* Work/telemetry fill strip atop chassis */}
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.05, 0]}
            width={0.12}
            length={0.2}
            color="#67e8f9"
            emissive="#06b6d4"
          />
          {/* Active underside optical/LiDAR telemetry beacon */}
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial
              color={r > 0.15 ? '#67e8f9' : '#334155'}
              emissive="#22d3ee"
              emissiveIntensity={0.15 + r * 2.1}
            />
          </mesh>
          {/* Subtle downward scan cone when actively collecting telemetry */}
          {r > 0.25 && (
            <mesh position={[0, -0.34, 0]}>
              <coneGeometry args={[0.22, 0.5, 12, 1, true]} />
              <meshBasicMaterial
                color="#22d3ee"
                transparent
                opacity={0.12 + r * 0.14}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}
          {[
            [-0.22, -0.22],
            [0.22, -0.22],
            [-0.22, 0.22],
            [0.22, 0.22],
          ].map(([rx, rz], i) => (
            <mesh key={i} position={[rx, 0.05, rz]}>
              <cylinderGeometry args={[0.11, 0.11, 0.015, 10]} />
              <meshStandardMaterial
                color="#e0f2fe"
                transparent
                opacity={0.75}
              />
            </mesh>
          ))}
        </group>
      );

    /* 18. Tubo-Remolque de Hidrógeno Verde H2 (M1.2-PRK) */
    case 'tanker_h2': {
      // H2 cryogenic tubes light up 1, 2, 3 as loadRatio rises!
      const litTubes = r < 0.2 ? 0 : r < 0.55 ? 1 : r < 0.85 ? 2 : 3;
      return (
        <group>
          <TruckCab color="#0891b2" />
          <mesh position={[0, 0.14, 0.22]}>
            <boxGeometry args={[0.34, 0.06, 0.88]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* 3 Pressurized Cryogenic H2 Tubes lighting up progressively */}
          {[-0.1, 0, 0.1].map((tx, i) => {
            const lit = i < litTubes;
            return (
              <mesh
                key={i}
                position={[tx, 0.3, 0.22]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow>
                <cylinderGeometry args={[0.055, 0.055, 0.86, 10]} />
                <meshStandardMaterial
                  color={lit ? '#22d3ee' : '#475569'}
                  emissive="#06b6d4"
                  emissiveIntensity={lit ? 0.9 + r * 0.75 : 0.02}
                  metalness={0.6}
                  roughness={0.25}
                />
              </mesh>
            );
          })}
          {/* Continuous side level-gauge strip along flatbed rail */}
          <TankLevelGauge
            loadRatio={r}
            y={0.165}
            z={0.22}
            halfWidth={0.175}
            length={0.76}
            color="#67e8f9"
            emissive="#06b6d4"
            height={0.036}
          />
        </group>
      );
    }

    /* 19. Cisterna Presurizada RNG / Bio-CO2 / SAF (M3.1-FRG) */
    case 'tanker_rng':
      return (
        <group>
          <TruckCab color="#059669" />
          <mesh
            position={[0, 0.3, 0.22]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow>
            <cylinderGeometry args={[0.165, 0.165, 0.86, 14]} />
            <meshStandardMaterial
              color="#ecfdf5"
              metalness={0.5}
              roughness={0.25}
            />
          </mesh>
          {/* Glowing emerald side & top level-gauge strip */}
          <TankLevelGauge
            loadRatio={r}
            y={0.3}
            z={0.22}
            halfWidth={0.17}
            length={0.74}
            color="#34d399"
            emissive="#10b981"
            showTop
            topY={0.47}
          />
        </group>
      );

    /* 20. Unidad Agro-Robótica Eléctrica RTK (M3.3-COP) */
    case 'agrobot_rtk':
      return (
        <group>
          <AxleWheels zPositions={[-0.18, 0.18]} />
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.38, 0.1, 0.44]} />
            <meshStandardMaterial color="#10b981" roughness={0.4} />
          </mesh>
          {/* Active front multispectral sensor bar */}
          <mesh position={[0, 0.18, -0.228]}>
            <boxGeometry args={[0.3, 0.04, 0.02]} />
            <meshStandardMaterial
              color={r > 0.15 ? '#4ade80' : '#334155'}
              emissive="#22c55e"
              emissiveIntensity={0.15 + r * 1.6}
            />
          </mesh>
          {/* Solar Canopy */}
          <mesh position={[0, 0.34, 0]} castShadow>
            <boxGeometry args={[0.42, 0.03, 0.48]} />
            <meshStandardMaterial
              color="#1e3a8a"
              metalness={0.65}
              roughness={0.22}
            />
          </mesh>
          {/* Work fill indicator on canopy */}
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.362, 0.04]}
            width={0.14}
            length={0.34}
            color="#4ade80"
            emissive="#16a34a"
          />
          {/* RTK GPS Mast + Active Glowing Beacon Dome */}
          <mesh position={[0, 0.46, -0.14]}>
            <cylinderGeometry args={[0.02, 0.02, 0.22, 6]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          <mesh position={[0, 0.585, -0.14]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial
              color={r > 0.15 ? '#fef08a' : '#475569'}
              emissive="#eab308"
              emissiveIntensity={0.2 + r * 1.9}
            />
          </mesh>
        </group>
      );

    /* 21. Metro-Tranvía Eléctrico Autónomo Mitre (M5.1-FER) */
    case 'metro_tram': {
      const paxPerCar = r < 0.15 ? 0 : r < 0.55 ? 1 : r < 0.85 ? 2 : 3;
      const carPaxZ = [-0.15, 0.0, 0.15];
      return (
        <group>
          {[-0.65, 0.0, 0.65].map((cz, ci) => (
            <group key={ci} position={[0, 0, cz]}>
              {/* Lower white skirt */}
              <mesh position={[0, 0.135, 0]} castShadow>
                <boxGeometry args={[0.38, 0.13, 0.58]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.25} />
              </mesh>
              {/* Roof shell */}
              <mesh position={[0, 0.34, 0]} castShadow>
                <boxGeometry args={[0.38, 0.06, 0.58]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.25} />
              </mesh>
              {/* Warm cabin interior core */}
              <mesh position={[0, 0.245, 0]}>
                <boxGeometry args={[0.24, 0.11, 0.48]} />
                <meshStandardMaterial
                  color={r > 0.12 ? '#fef08a' : '#1e293b'}
                  emissive="#f59e0b"
                  emissiveIntensity={r > 0.12 ? 0.25 + r * 0.9 : 0}
                  roughness={0.5}
                />
              </mesh>
              {/* Passenger silhouettes scaling with occupancy */}
              {carPaxZ.slice(0, paxPerCar).map((pz, pi) => (
                <mesh
                  key={pi}
                  position={[(pi % 2 === 0 ? -1 : 1) * 0.08, 0.25, pz]}>
                  <boxGeometry args={[0.07, 0.095, 0.07]} />
                  <meshStandardMaterial
                    color={pi === 0 ? '#0f172a' : '#334155'}
                    roughness={0.8}
                  />
                </mesh>
              ))}
              {/* Glazed side window ribbon */}
              <mesh position={[0, 0.25, 0]}>
                <boxGeometry args={[0.395, 0.115, 0.5]} />
                <meshStandardMaterial
                  color={r > 0.15 ? '#bae6fd' : '#475569'}
                  emissive={r > 0.15 ? '#f59e0b' : '#0ea5e9'}
                  emissiveIntensity={r > 0.15 ? 0.25 + r * 0.55 : 0.05}
                  metalness={0.65}
                  transparent
                  opacity={0.48}
                />
              </mesh>
              {/* Roof teal stripe + occupancy bar */}
              <mesh position={[0, 0.385, 0]}>
                <boxGeometry args={[0.26, 0.035, 0.44]} />
                <meshStandardMaterial color="#14b8a6" />
              </mesh>
              <TopLoadStrip
                loadRatio={r}
                position={[0, 0.408, 0]}
                width={0.09}
                length={0.34}
                color="#fde047"
                emissive="#f59e0b"
              />
            </group>
          ))}
        </group>
      );
    }

    /* 22. Lanzadera Eléctrica Turística (M7.1-M7.3 Geoparque & Termas) */
    case 'ecoshuttle': {
      const paxCount = r < 0.14 ? 0 : Math.min(4, Math.max(1, Math.round(r * 4)));
      const paxSlots: Array<[number, number, string]> = [
        [-0.08, -0.18, '#0f172a'],
        [0.08, -0.06, '#7c2d12'],
        [-0.08, 0.08, '#1e3a8a'],
        [0.08, 0.2, '#334155'],
      ];
      return (
        <group>
          <AxleWheels zPositions={[-0.24, 0.24]} />
          <mesh position={[0, 0.15, 0]} castShadow>
            <boxGeometry args={[0.34, 0.14, 0.78]} />
            <meshStandardMaterial color="#14b8a6" roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.365, 0]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.78]} />
            <meshStandardMaterial color="#14b8a6" roughness={0.32} />
          </mesh>
          {/* Warm cabin glow core */}
          <mesh position={[0, 0.26, 0]}>
            <boxGeometry args={[0.22, 0.12, 0.62]} />
            <meshStandardMaterial
              color={r > 0.12 ? '#fef08a' : '#1e293b'}
              emissive="#f59e0b"
              emissiveIntensity={r > 0.12 ? 0.25 + r * 0.9 : 0}
              roughness={0.55}
            />
          </mesh>
          {/* Tourist passenger silhouettes */}
          {paxSlots.slice(0, paxCount).map(([px, pz, col], i) => (
            <mesh key={i} position={[px, 0.265, pz]}>
              <boxGeometry args={[0.075, 0.1, 0.075]} />
              <meshStandardMaterial color={col} roughness={0.8} />
            </mesh>
          ))}
          {/* Panoramic glazed wrap */}
          <mesh position={[0, 0.27, 0]}>
            <boxGeometry args={[0.355, 0.135, 0.68]} />
            <meshStandardMaterial
              color={r > 0.15 ? '#fef3c7' : '#64748b'}
              emissive="#f59e0b"
              emissiveIntensity={r * 0.5}
              metalness={0.5}
              transparent
              opacity={0.45}
            />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <boxGeometry args={[0.28, 0.03, 0.64]} />
            <meshStandardMaterial color="#0f766e" />
          </mesh>
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.422, 0]}
            width={0.1}
            length={0.44}
            color="#fde047"
            emissive="#f59e0b"
          />
        </group>
      );
    }

    /* 23. Motoniveladora / Maquinaria Vial (w_base_vial / obras rurales) */
    case 'grader_vial': {
      const working = r > 0.2 || isAtBay;
      return (
        <group>
          <AxleWheels zPositions={[-0.32, 0.16, 0.34]} />
          {/* Long yellow front beam */}
          <mesh position={[0, 0.2, -0.05]} castShadow>
            <boxGeometry args={[0.16, 0.1, 0.68]} />
            <meshStandardMaterial color="#eab308" roughness={0.45} />
          </mesh>
          {/* Rear engine & cab */}
          <mesh position={[0, 0.32, 0.24]} castShadow>
            <boxGeometry args={[0.28, 0.28, 0.34]} />
            <meshStandardMaterial color="#facc15" roughness={0.42} />
          </mesh>
          {/* Active amber roof work beacon */}
          <mesh position={[0, 0.485, 0.24]}>
            <cylinderGeometry args={[0.04, 0.045, 0.055, 8]} />
            <meshStandardMaterial
              color={working ? '#fef08a' : '#475569'}
              emissive="#f59e0b"
              emissiveIntensity={working ? 0.5 + r * 1.7 : 0.05}
            />
          </mesh>
          {/* Work-fill progress strip on front beam */}
          <TopLoadStrip
            loadRatio={r}
            position={[0, 0.26, -0.14]}
            width={0.09}
            length={0.36}
            color="#fbbf24"
            emissive="#f59e0b"
          />
          {/* Angled steel grading blade (drops closer to road when actively grading) */}
          <mesh
            position={[0, working ? 0.08 : 0.125, -0.06]}
            rotation={[0, 0.45, 0]}
            castShadow>
            <boxGeometry args={[0.42, 0.1, 0.06]} />
            <meshStandardMaterial color="#475569" metalness={0.65} />
          </mesh>
        </group>
      );
    }

    /* 24. Autobomba / Brigada Forestal (Emergencia Humo / Defensa Civil) */
    case 'fire_truck': {
      const onMission = r > 0.2 || isAtBay;
      return (
        <group>
          <TruckCab color="#dc2626" />
          <mesh position={[0, 0.28, 0.18]} castShadow>
            <boxGeometry args={[0.34, 0.34, 0.78]} />
            <meshStandardMaterial color="#dc2626" roughness={0.35} />
          </mesh>
          {/* Water tank fullness side indicator */}
          <TankLevelGauge
            loadRatio={r}
            y={0.28}
            z={0.18}
            halfWidth={0.174}
            length={0.62}
            color="#38bdf8"
            emissive="#0284c7"
            height={0.045}
          />
          {/* Silver ladder on roof */}
          <mesh position={[0, 0.47, 0.16]}>
            <boxGeometry args={[0.14, 0.04, 0.76]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.7} />
          </mesh>
          {/* Active pulsing Emergency Red/Amber Roof Lightbar */}
          <EmergencyLightbar
            active={onMission}
            position={[0, 0.42, -0.44]}
            colorA="#f87171"
            emissiveA="#dc2626"
            colorB="#fef08a"
            emissiveB="#f59e0b"
            barWidth={0.1}
            gap={0.068}
          />
        </group>
      );
    }
  }
}

/**
 * Backward-compatible wrapper for the 17 specialized Ramallo vehicles.
 * Delegates directly to `VehicleModel3D`.
 */
export function SpecializedVehicleMesh({
  kind,
  loadRatio = 1,
  phase = 'en_route_to_dropoff',
}: {
  kind: SpecializedVehicleKind;
  loadRatio?: number;
  phase?: VehicleLoadPhase;
}) {
  return <VehicleModel3D kind={kind} loadRatio={loadRatio} phase={phase} />;
}
