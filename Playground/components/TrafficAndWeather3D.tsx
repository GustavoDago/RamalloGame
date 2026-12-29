import {useFrame} from '@react-three/fiber';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {HALF_WORLD, THEME, gridToWorld} from '../constants';
import {
  LogisticsRuntime,
  createLogisticsRuntime,
  getLogisticsSnapshot,
  getVehicleAgent,
  getVehicleWorldPosition,
  stepLogistics,
} from '../logisticsEngine';
import type {
  LogisticsSnapshot,
  LogisticsVehicleAgent,
  VehicleKind,
  VehiclePhase,
} from '../logisticsTypes';
import {ARROYO_HERMANAS_POINTS, ARROYO_RAMALLO_POINTS} from '../simulation';
import {
  LayerMode,
  ModularAttachment,
  ModularLoopCategory,
  ModularModuleDef,
  RamalloSimState,
  SynergyProject,
} from '../types';
import {VehicleLoadBar3D, VehicleModel3D} from './SpecializedVehicles3D';

export type SimSpeed = 0 | 1 | 2 | 3;

export type SelectedVehicleInfo = LogisticsVehicleAgent;

// ============================================================================
// SURROUNDING CONTINUOUS PAMPA TERRAIN (Eliminates ocean look on West/South)
// ============================================================================

export const SurroundingPampaTerrain = React.memo(
  function SurroundingPampaTerrain({dimmed = false}: {dimmed?: boolean}) {
    const {mainlandGeo, islandsGeo, pampaTex} = useMemo(() => {
      const H = HALF_WORLD - 0.15;
      const R = 240;

      // 2D shape coordinates map via rotation [-PI/2, 0, 0] as: shapeX = wx, shapeY = -wz
      const toShapePt = (wx: number, wz: number): [number, number] => [wx, -wz];

      // 1. Continuous mainland pampa surrounding West, South, NW & SE outside the 84x84 grid
      // Stops strictly at the Paraná mainland bank (wx - wz = 28.5)
      const mainlandPts: [number, number][] = [
        toShapePt(-H + 28.5, -H),
        toShapePt(-R + 28.5, -R),
        toShapePt(-R, -R),
        toShapePt(-R, R),
        toShapePt(R, R),
        toShapePt(R, R - 28.5),
        toShapePt(H, H - 28.5),
        toShapePt(H, H),
        toShapePt(-H, H),
        toShapePt(-H, -H),
      ];
      const mainShape = new THREE.Shape();
      mainShape.moveTo(mainlandPts[0][0], mainlandPts[0][1]);
      for (let i = 1; i < mainlandPts.length; i++) {
        mainShape.lineTo(mainlandPts[i][0], mainlandPts[i][1]);
      }
      mainShape.closePath();

      // 2. Continuous Entre Ríos / Islas delta plain on the far NE bank (wx - wz >= 48.8)
      const islandPts: [number, number][] = [
        toShapePt(-H + 48.8, -H),
        toShapePt(H, -H),
        toShapePt(H, H - 48.8),
        toShapePt(R, R - 48.8),
        toShapePt(R, -R),
        toShapePt(-R + 48.8, -R),
      ];
      const islShape = new THREE.Shape();
      islShape.moveTo(islandPts[0][0], islandPts[0][1]);
      for (let i = 1; i < islandPts.length; i++) {
        islShape.lineTo(islandPts[i][0], islandPts[i][1]);
      }
      islShape.closePath();

      // Soft patchwork countryside texture for the distant neighboring partidos
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#7b8f64';
        ctx.fillRect(0, 0, 256, 256);
        const colors = ['#74895d', '#829568', '#8c9967', '#6f8459'];
        for (let gy = 0; gy < 4; gy++) {
          for (let gx = 0; gx < 4; gx++) {
            ctx.fillStyle = colors[(gx * 3 + gy * 5) % colors.length];
            ctx.fillRect(gx * 64, gy * 64, 62, 62);
          }
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(0.035, 0.035);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      return {
        mainlandGeo: new THREE.ShapeGeometry(mainShape),
        islandsGeo: new THREE.ShapeGeometry(islShape),
        pampaTex: tex,
      };
    }, []);

    useEffect(() => {
      return () => {
        mainlandGeo.dispose();
        islandsGeo.dispose();
        pampaTex.dispose();
      };
    }, [mainlandGeo, islandsGeo, pampaTex]);

    return (
      <group>
        {/* Neighboring Partidos (San Nicolás, Pergamino, Arrecifes, San Pedro) — safely above max flood */}
        <mesh
          geometry={mainlandGeo}
          position={[0, 0.4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <meshStandardMaterial
            map={pampaTex}
            color={dimmed ? '#6e766b' : '#d8e0cf'}
            roughness={0.94}
            metalness={0.01}
          />
        </mesh>

        {/* Entre Ríos / Islas Lechiguanas Delta Horizon (NE bank) */}
        <mesh
          geometry={islandsGeo}
          position={[0, 0.36, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <meshStandardMaterial
            map={pampaTex}
            color={dimmed ? '#5e6b5c' : '#bdd0a8'}
            roughness={0.94}
            metalness={0.01}
          />
        </mesh>

        {/* Deep Riverbed floor strictly underneath the Paraná diagonal corridor (NW-to-SE) */}
        <group position={[19.8, -0.55, -19.8]} rotation={[0, Math.PI / 4, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[32, 460]} />
            <meshStandardMaterial color="#163b4f" roughness={0.98} />
          </mesh>
        </group>
      </group>
    );
  },
);

// ============================================================================
// DYNAMIC PARANÁ RIVER & ARROYO WATER (Strictly confined to river & creeks!)
// ============================================================================

export function DynamicParanaWater({
  paranaLevel,
  isPaused,
}: {
  paranaLevel: number;
  isPaused: boolean;
}) {
  const riverRef = useRef<THREE.Mesh>(null);
  const arroyoGroupRef = useRef<THREE.Group>(null);
  // Map river height (0.9m bajante .. 4.7m evacuación) into physical world Y
  const targetY = -0.34 + (paranaLevel / 4.5) * 0.58;

  const waterTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let y = 8; y < 256; y += 16) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4 + y) * 3;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 48);
    t.needsUpdate = true;
    return t;
  }, []);

  useEffect(() => {
    return () => {
      waterTex.dispose();
    };
  }, [waterTex]);

  // Build sinuous continuous water ribbons strictly inside Arroyo Ramallo & Arroyo Las Hermanas
  const arroyoSegs = useMemo(() => {
    const segs: Array<{
      key: string;
      mx: number;
      mz: number;
      len: number;
      rotY: number;
      width: number;
    }> = [];

    const addCreek = (
      id: string,
      pts: ReadonlyArray<[number, number]>,
      width: number,
    ) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = gridToWorld(pts[i][0], pts[i][1]);
        const [bx, bz] = gridToWorld(pts[i + 1][0], pts[i + 1][1]);
        const dx = bx - ax;
        const dz = bz - az;
        segs.push({
          key: `${id}_${i}`,
          mx: (ax + bx) / 2,
          mz: (az + bz) / 2,
          len: Math.hypot(dx, dz) + width * 0.45,
          rotY: Math.atan2(dx, dz),
          width,
        });
      }
    };

    addCreek('arroyo_ramallo', ARROYO_RAMALLO_POINTS, 1.55);
    addCreek('arroyo_hermanas', ARROYO_HERMANAS_POINTS, 0.96);
    return segs;
  }, []);

  useFrame(({clock}, delta) => {
    if (isPaused) return;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.1);
    const waveOffset = Math.sin(t * 1.4) * 0.022;
    if (riverRef.current) {
      riverRef.current.position.y = THREE.MathUtils.lerp(
        riverRef.current.position.y,
        targetY + waveOffset,
        Math.min(1, dt * 2.5),
      );
    }
    if (arroyoGroupRef.current) {
      const arroyoY = Math.min(0.08, Math.max(-0.08, targetY * 0.45));
      arroyoGroupRef.current.position.y = THREE.MathUtils.lerp(
        arroyoGroupRef.current.position.y,
        arroyoY + waveOffset * 0.5,
        Math.min(1, dt * 2.5),
      );
    }
    waterTex.offset.set(0, -t * 0.035);
  });

  const waterColor =
    paranaLevel >= 3.8
      ? '#3d6e7d'
      : paranaLevel < 1.8
        ? '#2e7d9b'
        : THEME.palette.paranaWater;

  return (
    <group>
      {/* Paraná River Channel Strip (strictly NW-to-SE along NE diagonal corridor, never on West/South!) */}
      <group position={[19.8, 0, -19.8]} rotation={[0, Math.PI / 4, 0]}>
        <mesh
          ref={riverRef}
          position={[0, targetY, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <planeGeometry args={[25, 460]} />
          <meshStandardMaterial
            color={waterColor}
            map={waterTex}
            roughness={0.2}
            metalness={0.38}
            transparent
            opacity={0.87}
          />
        </mesh>
      </group>

      {/* Narrow Sinuous Arroyo Water Ribbons (Arroyo Ramallo & Arroyo Las Hermanas) */}
      <group ref={arroyoGroupRef} position={[0, 0.0, 0]}>
        {arroyoSegs.map((seg) => (
          <group
            key={seg.key}
            position={[seg.mx, 0, seg.mz]}
            rotation={[0, seg.rotY, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[seg.width, seg.len]} />
              <meshStandardMaterial
                color={THEME.palette.arroyoWater}
                roughness={0.24}
                metalness={0.32}
                transparent
                opacity={0.9}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

// ============================================================================
// HORIZON HAZE WALL (Wide atmospheric dissolve far beyond max zoom-out)
// ============================================================================

export function HorizonHazeWall({color}: {color: string}) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const col = new THREE.Color(color);
      const r = Math.round(col.r * 255);
      const g = Math.round(col.g * 255);
      const b = Math.round(col.b * 255);
      const grad = ctx.createLinearGradient(0, 128, 0, 0);
      grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
      grad.addColorStop(0.5, `rgba(${r},${g},${b},0.22)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, 128);
    }
    const texture = new THREE.CanvasTexture(c);
    texture.needsUpdate = true;
    return texture;
  }, [color]);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  return (
    <mesh position={[0, 28, 0]}>
      <cylinderGeometry args={[195, 195, 78, 64, 1, true]} />
      <meshBasicMaterial
        map={tex}
        transparent
        side={THREE.DoubleSide}
        fog={false}
        depthWrite={false}
      />
    </mesh>
  );
}

// ============================================================================
// LIVE MULTI-MODAL LOGISTICS FLEET (All 24 Ramallo Vehicles + Real Supply Chains)
// ============================================================================

interface VehicleRosterItem {
  id: string;
  kind: VehicleKind;
}

function getVehicleHitSize(kind: VehicleKind): [number, number, number] {
  if (kind === 'panamax') return [1.1, 1.1, 3.0];
  if (kind === 'train' || kind === 'metro_tram') return [0.75, 0.8, 3.2];
  if (kind === 'drone_port') return [0.95, 1.8, 0.95];
  return [0.8, 0.85, 1.65];
}

function getVehicleLoadBarHeight(kind: VehicleKind): number {
  if (kind === 'panamax') return 1.48;
  if (kind === 'drone_port') return 1.88;
  if (kind === 'train' || kind === 'metro_tram' || kind === 'barge') {
    return 0.98;
  }
  return 0.94;
}

const LogisticsVehicleMesh = React.memo(function LogisticsVehicleMesh({
  vehicleId,
  kind,
  logisticsRuntimeRef,
  isSelected,
  onSelect,
}: {
  vehicleId: string;
  kind: VehicleKind;
  logisticsRuntimeRef: React.MutableRefObject<LogisticsRuntime | null>;
  isSelected: boolean;
  onSelect: (vehicleId: string) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const hoveredRef = useRef(false);

  const [visualState, setVisualState] = useState<{
    loadRatio: number;
    phase: VehiclePhase;
  }>(() => {
    const agent = logisticsRuntimeRef.current
      ? getVehicleAgent(logisticsRuntimeRef.current, vehicleId)
      : null;
    return {
      loadRatio: agent?.loadRatio ?? 1,
      phase: agent?.phase ?? 'en_route_to_dropoff',
    };
  });
  const lastVisualRef = useRef(visualState);

  useEffect(() => {
    return () => {
      if (hoveredRef.current) {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  // Position immediately on mount so paused vehicles never spawn at (0,0,0)
  useLayoutEffect(() => {
    const runtime = logisticsRuntimeRef.current;
    const grp = groupRef.current;
    if (!runtime || !grp) return;
    const pose = getVehicleWorldPosition(runtime, vehicleId);
    if (pose) {
      grp.position.set(pose.x, pose.y, pose.z);
      grp.rotation.y = pose.heading;
    }
  }, [logisticsRuntimeRef, vehicleId]);

  useFrame(() => {
    const runtime = logisticsRuntimeRef.current;
    const grp = groupRef.current;
    if (!runtime || !grp) return;

    const pose = getVehicleWorldPosition(runtime, vehicleId);
    if (pose) {
      grp.position.set(pose.x, pose.y, pose.z);
      grp.rotation.y = pose.heading;
    }

    const agent = getVehicleAgent(runtime, vehicleId);
    if (agent) {
      const prev = lastVisualRef.current;
      const nextLoad = agent.loadRatio;
      const nextPhase = agent.phase;
      const hitEndpoint =
        (nextLoad <= 0.001 && prev.loadRatio > 0.001) ||
        (nextLoad >= 0.999 && prev.loadRatio < 0.999);
      if (
        nextPhase !== prev.phase ||
        hitEndpoint ||
        Math.abs(nextLoad - prev.loadRatio) >= 0.04
      ) {
        const next = {loadRatio: nextLoad, phase: nextPhase};
        lastVisualRef.current = next;
        setVisualState(next);
      }
    }
  });

  const hitSize = getVehicleHitSize(kind);
  const largeRing =
    kind === 'panamax' || kind === 'train' || kind === 'metro_tram';

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(vehicleId);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        hoveredRef.current = true;
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        hoveredRef.current = false;
        document.body.style.cursor = 'auto';
      }}>
      {/* Generous invisible click hitbox so moving or paused vehicles are effortless to select */}
      <mesh position={[0, hitSize[1] * 0.5, 0]} visible={false}>
        <boxGeometry args={hitSize} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* Glowing cyan selection ring when selected */}
      {isSelected && (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[largeRing ? 1.35 : 0.72, largeRing ? 1.62 : 0.94, 28]}
          />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Load-aware 3D vehicle model across all 24 Ramallo vehicle classes */}
      <VehicleModel3D
        kind={kind}
        loadRatio={visualState.loadRatio}
        phase={visualState.phase}
      />

      {/* Crisp pure-Three.js floating billboard load bar (only when loading/unloading/selected) */}
      <VehicleLoadBar3D
        loadRatio={visualState.loadRatio}
        phase={visualState.phase}
        isSelected={isSelected}
        heightOffset={getVehicleLoadBarHeight(kind)}
      />
    </group>
  );
});

export function TransitFleet({
  visible,
  paranaLevel,
  isPaused,
  simSpeed,
  simState,
  logisticsRuntimeRef,
  selectedVehicleId,
  onVehicleClick,
  onLogisticsSnapshot,
}: {
  visible: boolean;
  paranaLevel: number;
  isPaused: boolean;
  simSpeed: SimSpeed;
  simState: RamalloSimState;
  logisticsRuntimeRef: React.MutableRefObject<LogisticsRuntime | null>;
  selectedVehicleId: string | null;
  onVehicleClick: (vehicle: LogisticsVehicleAgent) => void;
  onLogisticsSnapshot?: (snapshot: LogisticsSnapshot) => void;
}) {
  // Lazily create runtime once so children immediately resolve initial world poses
  if (!logisticsRuntimeRef.current) {
    logisticsRuntimeRef.current = createLogisticsRuntime(simState);
  }

  const latestSimStateRef = useRef(simState);
  latestSimStateRef.current = simState;
  const paranaLevelRef = useRef(paranaLevel);
  paranaLevelRef.current = paranaLevel;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const simSpeedRef = useRef(simSpeed);
  simSpeedRef.current = simSpeed;
  const onVehicleClickRef = useRef(onVehicleClick);
  onVehicleClickRef.current = onVehicleClick;
  const onSnapshotRef = useRef(onLogisticsSnapshot);
  onSnapshotRef.current = onLogisticsSnapshot;

  const [roster, setRoster] = useState<VehicleRosterItem[]>(() => {
    const rt = logisticsRuntimeRef.current!;
    return rt.vehicles.map((v) => ({id: v.agent.id, kind: v.agent.kind}));
  });
  const rosterKeyRef = useRef<string>(roster.map((r) => r.id).join('|'));
  const lastGraphRevRef = useRef<number>(
    logisticsRuntimeRef.current.graphRevision,
  );
  const snapshotAccumRef = useRef<number>(0);
  const prevPausedEffectiveRef = useRef<boolean>(isPaused || simSpeed === 0);

  const syncRosterAndEmit = useCallback(
    (runtime: LogisticsRuntime, forceEmit: boolean) => {
      let nextKey = '';
      for (let i = 0; i < runtime.vehicles.length; i++) {
        if (i > 0) nextKey += '|';
        nextKey += runtime.vehicles[i].agent.id;
      }

      const rosterChanged = nextKey !== rosterKeyRef.current;
      if (rosterChanged) {
        rosterKeyRef.current = nextKey;
        setRoster(
          runtime.vehicles.map((v) => ({id: v.agent.id, kind: v.agent.kind})),
        );
      }

      const graphRevChanged = runtime.graphRevision !== lastGraphRevRef.current;
      if (graphRevChanged) {
        lastGraphRevRef.current = runtime.graphRevision;
      }

      if (forceEmit || rosterChanged || graphRevChanged) {
        snapshotAccumRef.current = 0;
        onSnapshotRef.current?.(getLogisticsSnapshot(runtime));
      }
    },
    [],
  );

  // Emit initial logistics snapshot immediately on mount so UI panels populate even if paused
  useEffect(() => {
    const runtime = logisticsRuntimeRef.current;
    if (!runtime) return;
    onSnapshotRef.current?.(getLogisticsSnapshot(runtime));
  }, [logisticsRuntimeRef]);

  // Keep dynamic fleet, player-built infra, and water levels synced when paused or transitioning to pause
  useEffect(() => {
    const runtime = logisticsRuntimeRef.current;
    if (!runtime) return;
    const pausedNow = isPaused || simSpeed === 0;
    const justPaused = pausedNow && !prevPausedEffectiveRef.current;
    prevPausedEffectiveRef.current = pausedNow;

    if (pausedNow) {
      stepLogistics(runtime, simState, 0, 0, paranaLevel);
      syncRosterAndEmit(runtime, justPaused);
    }
  }, [
    simState,
    paranaLevel,
    isPaused,
    simSpeed,
    logisticsRuntimeRef,
    syncRosterAndEmit,
  ]);

  // Single manager frame loop stepping the live logistics simulation even when traffic meshes are hidden
  useFrame((_, delta) => {
    let runtime = logisticsRuntimeRef.current;
    if (!runtime) {
      runtime = createLogisticsRuntime(latestSimStateRef.current);
      logisticsRuntimeRef.current = runtime;
    }

    if (isPausedRef.current || simSpeedRef.current === 0) return;

    const dt = Math.min(delta, 0.1);
    stepLogistics(
      runtime,
      latestSimStateRef.current,
      dt,
      simSpeedRef.current,
      paranaLevelRef.current,
    );

    snapshotAccumRef.current += dt;
    const shouldEmit = snapshotAccumRef.current >= 0.35;
    syncRosterAndEmit(runtime, shouldEmit);
  });

  const handleSelectVehicle = useCallback(
    (vehicleId: string) => {
      const runtime = logisticsRuntimeRef.current;
      if (!runtime) return;
      const agent = getVehicleAgent(runtime, vehicleId);
      if (!agent) return;
      snapshotAccumRef.current = 0;
      onSnapshotRef.current?.(getLogisticsSnapshot(runtime));
      onVehicleClickRef.current({...agent});
    },
    [logisticsRuntimeRef],
  );

  return (
    <group visible={visible}>
      {visible &&
        roster.map((item) => (
          <LogisticsVehicleMesh
            key={item.id}
            vehicleId={item.id}
            kind={item.kind}
            logisticsRuntimeRef={logisticsRuntimeRef}
            isSelected={selectedVehicleId === item.id}
            onSelect={handleSelectVehicle}
          />
        ))}
    </group>
  );
}

// ============================================================================
// WEATHER EFFECTS (Diagonal Rain in El Niño & Translucent Island Smoke in La Niña)
// ============================================================================

export function WeatherOverlay3D({
  visible,
  isRaining,
  islandSmokeLevel,
  isPaused,
}: {
  visible: boolean;
  isRaining: boolean;
  islandSmokeLevel: number;
  isPaused: boolean;
}) {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const smokeRef = useRef<THREE.Group>(null);
  const rainCount = 340;
  const rainSpan = 104; // Covers the full 84x84 (100.8x100.8) diorama map cleanly

  const rainSeeds = useMemo(() => {
    const arr = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      arr[i * 4] = (Math.random() - 0.5) * rainSpan;
      arr[i * 4 + 1] = Math.random() * 24 + 2;
      arr[i * 4 + 2] = (Math.random() - 0.5) * rainSpan;
      arr[i * 4 + 3] = 18 + Math.random() * 10;
    }
    return arr;
  }, []);

  const dummyMat = useMemo(() => new THREE.Matrix4(), []);
  const dummyPos = useMemo(() => new THREE.Vector3(), []);
  const dummyQuat = useMemo(
    () => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.22)),
    [],
  );
  const dummyScale = useMemo(() => new THREE.Vector3(0.05, 1.35, 0.05), []);

  useFrame(({clock}, delta) => {
    if (isPaused || !visible) return;
    const dt = Math.min(delta, 0.1);
    if (isRaining && rainRef.current) {
      for (let i = 0; i < rainCount; i++) {
        let x = rainSeeds[i * 4];
        let y = rainSeeds[i * 4 + 1];
        const z = rainSeeds[i * 4 + 2];
        const spd = rainSeeds[i * 4 + 3];
        y -= spd * dt;
        x -= spd * 0.22 * dt;
        if (y < 0.5) {
          y = 24;
          x = (Math.random() - 0.5) * rainSpan;
        }
        rainSeeds[i * 4] = x;
        rainSeeds[i * 4 + 1] = y;
        dummyPos.set(x, y, z);
        dummyMat.compose(dummyPos, dummyQuat, dummyScale);
        rainRef.current.setMatrixAt(i, dummyMat);
      }
      rainRef.current.instanceMatrix.needsUpdate = true;
    }

    if (islandSmokeLevel > 0.1 && smokeRef.current) {
      const t = clock.getElapsedTime();
      for (let i = 0; i < smokeRef.current.children.length; i++) {
        const puff = smokeRef.current.children[i];
        const drift = ((t * 0.12 + i * 0.17) % 1) * 14;
        puff.position.x = 24 - drift;
        puff.position.z = -18 + i * 5.2 + Math.sin(t * 0.4 + i) * 1.4;
      }
    }
  });

  if (!visible) return null;

  return (
    <group>
      {isRaining && (
        <instancedMesh
          ref={rainRef}
          args={[undefined, undefined, rainCount]}
          frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color="#bae6fd"
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {islandSmokeLevel > 0.1 && (
        <group ref={smokeRef}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} position={[22, 3.2 + (i % 2) * 1.2, -16 + i * 5]}>
              <sphereGeometry args={[4.4 + (i % 3) * 1.1, 12, 10]} />
              <meshStandardMaterial
                color="#cbd5e1"
                transparent
                opacity={0.22 * islandSmokeLevel}
                roughness={1}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

// ============================================================================
// ANIMATED GLOWING SYNERGY FLOW ARCS (1st-Order Cyan + 2nd/3rd-Order Loops)
// ============================================================================

const LOOP_CATEGORY_COLORS: Record<
  ModularLoopCategory,
  {tube: string; pulse: string}
> = {
  energy: {tube: '#f59e0b', pulse: '#fde68a'}, // 500 kV / H2 / RNG / Microgrid
  water: {tube: '#0ea5e9', pulse: '#7dd3fc'}, // COOSPRAL Water Loop
  bio_circular: {tube: '#10b981', pulse: '#6ee7b7'}, // Bio-CO2 Belgrano->Zino->Mitre->Acería & CLT
  audit: {tube: '#a855f7', pulse: '#d8b4fe'}, // EEST/UTN SCADA Audit & Doble Llave
  geopark: {tube: '#14b8a6', pulse: '#5eead4'}, // Geopark / Closed-Loop Thermal
};

export function SynergyFlowLines({
  synergies,
  modularAttachments = [],
  modularDefs = [],
  layerMode,
  isPaused,
}: {
  synergies: SynergyProject[];
  modularAttachments?: ModularAttachment[];
  modularDefs?: readonly ModularModuleDef[];
  layerMode: LayerMode;
  isPaused: boolean;
}) {
  const activeSynergies = useMemo(
    () => synergies.filter((s) => s.unlocked || layerMode === 'synergies'),
    [synergies, layerMode],
  );

  const arcs = useMemo(() => {
    const result: Array<{
      key: string;
      curve: THREE.QuadraticBezierCurve3;
      tubeGeom: THREE.TubeGeometry;
      animated: boolean;
      tubeColor: string;
      pulseColor: string;
      opacity: number;
    }> = [];

    // 1. First-order base synergy arcs (Cyan #22d3ee)
    for (const syn of activeSynergies) {
      const [tx, tz] = gridToWorld(syn.gx, syn.gz);
      const end = new THREE.Vector3(tx, 1.4, tz);
      for (let i = 0; i < syn.fromCoords.length; i++) {
        const [fx, fz] = gridToWorld(syn.fromCoords[i][0], syn.fromCoords[i][1]);
        const start = new THREE.Vector3(fx, 1.4, fz);
        const mid = new THREE.Vector3(
          (start.x + end.x) / 2,
          5.2 + (syn.number % 3) * 1.1,
          (start.z + end.z) / 2,
        );
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const tubeGeom = new THREE.TubeGeometry(
          curve,
          24,
          syn.unlocked ? 0.14 : 0.08,
          6,
          false,
        );
        result.push({
          key: `syn_${syn.id}_${i}`,
          curve,
          tubeGeom,
          animated: syn.unlocked,
          tubeColor: syn.unlocked ? '#22d3ee' : '#94a3b8',
          pulseColor: '#67e8f9',
          opacity: syn.unlocked ? 0.8 : 0.32,
        });
      }
    }

    // 2. Second/Third-order SimCity 5 modular loop arcs (color-coded by loopCategory)
    const attachmentById = new Map<string, ModularAttachment>();
    for (const att of modularAttachments) {
      attachmentById.set(att.moduleId, att);
    }

    for (let mIdx = 0; mIdx < modularDefs.length; mIdx++) {
      const def = modularDefs[mIdx];
      const att = attachmentById.get(def.id);
      const isActive = att?.status === 'active';
      const isBuilding = att?.status === 'building';
      const showPreview = layerMode === 'synergies' && !isActive && !isBuilding;
      if (!isActive && !isBuilding && !showPreview) continue;

      const srcGx = att?.placedGx ?? def.gx;
      const srcGz = att?.placedGz ?? def.gz;
      const [sx, sz] = gridToWorld(srcGx, srcGz);
      const start = new THREE.Vector3(sx, 1.65, sz);
      const palette = LOOP_CATEGORY_COLORS[def.loopCategory];

      for (let ti = 0; ti < def.flowTargets.length; ti++) {
        const [tgx, tgz] = def.flowTargets[ti];
        const [ex, ez] = gridToWorld(tgx, tgz);
        const end = new THREE.Vector3(ex, 1.65, ez);
        const dist = start.distanceTo(end);
        if (dist < 0.8) continue;

        const peakY = Math.min(13.5, 6.4 + dist * 0.14 + (mIdx % 4) * 0.75);
        const mid = new THREE.Vector3(
          (start.x + end.x) / 2,
          peakY,
          (start.z + end.z) / 2,
        );
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const radius = isActive ? 0.16 : isBuilding ? 0.1 : 0.075;
        const tubeGeom = new THREE.TubeGeometry(curve, 26, radius, 6, false);

        result.push({
          key: `mod_${def.id}_${ti}`,
          curve,
          tubeGeom,
          animated: isActive,
          tubeColor: palette.tube,
          pulseColor: palette.pulse,
          opacity: isActive ? 0.88 : isBuilding ? 0.48 : 0.24,
        });
      }
    }

    return result;
  }, [activeSynergies, modularAttachments, modularDefs, layerMode]);

  // Dispose generated TubeGeometries whenever arcs change or unmount
  useEffect(() => {
    return () => {
      for (const arc of arcs) {
        arc.tubeGeom.dispose();
      }
    };
  }, [arcs]);

  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const pulsePos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({clock}) => {
    if (isPaused) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < arcs.length; i++) {
      const mesh = pulseRefs.current[i];
      if (!mesh || !arcs[i].animated) continue;
      const u = (t * 0.34 + i * 0.19) % 1;
      arcs[i].curve.getPoint(u, pulsePos);
      mesh.position.copy(pulsePos);
    }
  });

  if (arcs.length === 0) return null;

  return (
    <group>
      {arcs.map((arc, i) => (
        <group key={arc.key}>
          <mesh geometry={arc.tubeGeom}>
            <meshBasicMaterial
              color={arc.tubeColor}
              transparent
              opacity={arc.opacity}
            />
          </mesh>
          {arc.animated && (
            <mesh
              ref={(el) => {
                pulseRefs.current[i] = el;
              }}>
              <sphereGeometry args={[0.34, 10, 10]} />
              <meshBasicMaterial color={arc.pulseColor} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

// ============================================================================
// 3D PULSING BEACON FOR PENDING EXPEDIENTES ON THE AFFECTED LOCALITY
// ============================================================================

export function ExpedienteBeacon3D({
  gx,
  gz,
  isPaused,
  onClick,
}: {
  gx: number;
  gz: number;
  isPaused: boolean;
  onClick: () => void;
}) {
  const [wx, wz] = gridToWorld(gx, gz);
  const diamondRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    if (isPaused) return;
    const t = clock.getElapsedTime();
    if (diamondRef.current) {
      diamondRef.current.rotation.y = t * 1.9;
      diamondRef.current.position.y = 4.6 + Math.sin(t * 3.5) * 0.4;
    }
    if (ringRef.current) {
      const s = 1 + ((t * 0.9) % 1) * 1.8;
      ringRef.current.scale.set(s, s, 1);
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      if (mat) mat.opacity = (1 - ((t * 0.9) % 1)) * 0.75;
    }
  });

  return (
    <group
      position={[wx, 0.65, wz]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}>
      {/* Soft vertical amber beacon beam */}
      <mesh position={[0, 3.0, 0]}>
        <cylinderGeometry args={[0.24, 0.52, 6.0, 12, 1, true]} />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Expanding ground pulse ring */}
      <mesh ref={ringRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.25, 24]} />
        <meshBasicMaterial
          color="#fbbf24"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Floating spinning octahedron alert gem */}
      <mesh ref={diamondRef} position={[0, 4.6, 0]}>
        <octahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.5}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}
