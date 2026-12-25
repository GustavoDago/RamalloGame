import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HALF_WORLD, THEME, gridToWorld} from '../constants';
import {ARROYO_HERMANAS_POINTS, ARROYO_RAMALLO_POINTS} from '../simulation';
import {
  LayerMode,
  ModularAttachment,
  ModularLoopCategory,
  ModularModuleDef,
  SynergyProject,
} from '../types';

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
// HIGH-DEFINITION ANIMATED VEHICLES IN TRANSIT (Ships, Barges, Trains, Buses, Trucks)
// ============================================================================

interface RouteDef {
  id: string;
  kind:
    | 'panamax'
    | 'barge'
    | 'train'
    | 'bus'
    | 'truck_grain'
    | 'truck_reefer'
    | 'truck_rn9';
  points: [number, number][];
  speed: number;
  offset: number;
  yOffset: number;
}

const TRANSIT_ROUTES: RouteDef[] = [
  // Panamax bulk carriers sailing cleanly through center of Paraná channel (84x84, clear of Port at 52,27)
  {
    id: 'ship_1',
    kind: 'panamax',
    points: [
      [44.5, 8.0],
      [62.5, 26.0],
      [79.5, 43.0],
    ],
    speed: 0.028,
    offset: 0.1,
    yOffset: 0.14,
  },
  {
    id: 'ship_2',
    kind: 'panamax',
    points: [
      [77.5, 44.0],
      [60.0, 26.5],
      [42.5, 9.0],
    ],
    speed: 0.025,
    offset: 0.58,
    yOffset: 0.14,
  },
  // Cattle barge crossing between Ramallo north coast & Islas de las Lechiguanas (clear of grain port cranes)
  {
    id: 'barge_1',
    kind: 'barge',
    points: [
      [51.5, 19.5],
      [65.5, 16.5],
      [51.5, 19.5],
    ],
    speed: 0.05,
    offset: 0.2,
    yOffset: 0.12,
  },
  // FC Mitre Train (paralelo a RN 9, 7 cuadros al NE: Savio -> Villa Ramallo -> El Paraíso)
  {
    id: 'train_mitre',
    kind: 'train',
    points: [
      [19.9, 13.0],
      [28.9, 21.8],
      [42.4, 35.0],
      [58.1, 50.4],
      [64.9, 57.0],
      [58.1, 50.4],
      [42.4, 35.0],
      [28.9, 21.8],
      [19.9, 13.0],
    ],
    speed: 0.038,
    offset: 0.05,
    yOffset: 0.58,
  },
  // FC Belgrano Cargas Freight Train (de límite oeste a límite sur pasando por Estación Pérez Millán 37,66)
  {
    id: 'train_belgrano',
    kind: 'train',
    points: [
      [3.6, 34.1],
      [37, 66],
      [46.9, 75.5],
      [37, 66],
      [3.6, 34.1],
    ],
    speed: 0.036,
    offset: 0.4,
    yOffset: 0.58,
  },
  // Line 342 Worker Bus crossing Arroyo Ramallo bridge from San Nicolás -> Steelworks
  {
    id: 'bus_342',
    kind: 'bus',
    points: [
      [24, 10],
      [33, 15],
      [24, 10],
    ],
    speed: 0.1,
    offset: 0.3,
    yOffset: 0.6,
  },
  // Grain Trucks on RP 51 (Arrecifes -> Paraje Zino -> Ramallo Cabecera, separada de Villa Ramallo)
  {
    id: 'truck_rp51_1',
    kind: 'truck_grain',
    points: [
      [21, 69],
      [31, 50],
      [56, 36],
      [31, 50],
      [21, 69],
    ],
    speed: 0.046,
    offset: 0.15,
    yOffset: 0.56,
  },
  // Refrigerated Truck from Frigorífico Pérez Millán -> Camino Secundario 087-08 -> Paraje Zino -> RP 51 -> Ramallo Cabecera
  {
    id: 'truck_reefer_1',
    kind: 'truck_reefer',
    points: [
      [41.0, 67.4],
      [38.2, 64.8],
      [28.2, 55.3],
      [31, 50],
      [56, 36],
      [31, 50],
      [28.2, 55.3],
      [38.2, 64.8],
      [41.0, 67.4],
    ],
    speed: 0.05,
    offset: 0.5,
    yOffset: 0.56,
  },
  // Truck running the extended Secondary Road 087-08 from the SE border through Pérez Millán to RP 51
  {
    id: 'truck_087_se',
    kind: 'truck_grain',
    points: [
      [56.5, 74.8],
      [41.0, 67.4],
      [38.2, 64.8],
      [28.2, 55.3],
      [38.2, 64.8],
      [41.0, 67.4],
      [56.5, 74.8],
    ],
    speed: 0.044,
    offset: 0.12,
    yOffset: 0.56,
  },
  // Rural grain truck taking the angular unpaved dirt section of RP 51 between Paraje Zino and Pérez Millán
  {
    id: 'truck_dirt_zino',
    kind: 'truck_grain',
    points: [
      [31, 50],
      [36, 50],
      [36, 54],
      [40, 54],
      [40, 58],
      [38, 58],
      [38, 62],
      [38, 58],
      [40, 58],
      [40, 54],
      [36, 54],
      [36, 50],
      [31, 50],
    ],
    speed: 0.036,
    offset: 0.25,
    yOffset: 0.54,
  },
  // Rural grain truck along the dirt road hugging the right side of FC Mitre from edge to edge
  {
    id: 'truck_dirt_mitre',
    kind: 'truck_grain',
    points: [
      [7.9, 0.0],
      [20.55, 12.35],
      [29.55, 21.15],
      [43.05, 34.35],
      [58.75, 49.75],
      [65.55, 56.35],
      [83.0, 73.4],
      [65.55, 56.35],
      [58.75, 49.75],
      [43.05, 34.35],
      [29.55, 21.15],
      [20.55, 12.35],
      [7.9, 0.0],
    ],
    speed: 0.026,
    offset: 0.35,
    yOffset: 0.54,
  },
  // Logistics Trucks on Autopista RN 9 (desplazada 3 cuadros al sur y extendida de borde a borde)
  {
    id: 'truck_rn9_1',
    kind: 'truck_rn9',
    points: [
      [-0.5, 5.84],
      [78.92, 83.5],
    ],
    speed: 0.036,
    offset: 0.0,
    yOffset: 0.56,
  },
  {
    id: 'truck_rn9_2',
    kind: 'truck_rn9',
    points: [
      [78.92, 83.5],
      [-0.5, 5.84],
    ],
    speed: 0.034,
    offset: 0.48,
    yOffset: 0.56,
  },
  // Secondary paved access connectors linking Savio, Villa Ramallo & El Paraíso to RN 9
  {
    id: 'bus_savio_rn9',
    kind: 'bus',
    points: [
      [24.13, 29.92],
      [30.52, 23.38],
      [24.13, 29.92],
    ],
    speed: 0.09,
    offset: 0.15,
    yOffset: 0.58,
  },
  {
    id: 'truck_vr_rn9',
    kind: 'truck_rn9',
    points: [
      [35.8, 41.34],
      [42.4, 35.0],
      [35.8, 41.34],
    ],
    speed: 0.085,
    offset: 0.52,
    yOffset: 0.56,
  },
  {
    id: 'truck_paraiso_rn9',
    kind: 'truck_grain',
    points: [
      [51.73, 56.91],
      [58.1, 50.4],
      [51.73, 56.91],
    ],
    speed: 0.082,
    offset: 0.28,
    yOffset: 0.56,
  },
];

function samplePath(
  worldPts: [number, number][],
  u: number,
  outPos: THREE.Vector3,
): number {
  const segs = worldPts.length - 1;
  const scaled = (((u % 1) + 1) % 1) * segs;
  const idx = Math.min(segs - 1, Math.floor(scaled));
  const f = scaled - idx;
  const [ax, az] = worldPts[idx];
  const [bx, bz] = worldPts[idx + 1];
  outPos.x = ax + (bx - ax) * f;
  outPos.z = az + (bz - az) * f;
  // Entities authored facing -Z -> heading via Math.atan2(-dx, -dz)
  return Math.atan2(-(bx - ax), -(bz - az));
}

const vehicleScratch = new THREE.Vector3();

function AnimatedVehicle({
  route,
  paranaLevel,
  isPaused,
}: {
  route: RouteDef;
  paranaLevel: number;
  isPaused: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(route.offset);
  const worldPts = useMemo(
    () => route.points.map(([gx, gz]) => gridToWorld(gx, gz)),
    [route.points],
  );

  useFrame((_, delta) => {
    if (isPaused || !groupRef.current) return;
    const dt = Math.min(delta, 0.1);
    progressRef.current = (progressRef.current + route.speed * dt) % 1;
    const heading = samplePath(worldPts, progressRef.current, vehicleScratch);
    const isWater = route.kind === 'panamax' || route.kind === 'barge';
    const waterY = -0.34 + (paranaLevel / 4.5) * 0.58 + 0.05;
    groupRef.current.position.set(
      vehicleScratch.x,
      isWater ? waterY : route.yOffset,
      vehicleScratch.z,
    );
    groupRef.current.rotation.y = heading;
  });

  // All vehicles authored strictly facing -Z and resting cleanly on Y = 0
  return (
    <group ref={groupRef}>
      {/* HIGH-DEFINITION PANAMAX BULK CARRIER */}
      {route.kind === 'panamax' && (
        <group>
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
          {/* Weather Deck + 4 Raised Grain Cargo Hold Hatches */}
          <mesh position={[0, 0.38, -0.05]}>
            <boxGeometry args={[0.68, 0.03, 2.1]} />
            <meshStandardMaterial color="#64748b" roughness={0.75} />
          </mesh>
          {[-0.88, -0.44, 0.0, 0.44].map((hz, i) => (
            <mesh key={i} position={[0, 0.44, hz]} castShadow>
              <boxGeometry args={[0.52, 0.1, 0.34]} />
              <meshStandardMaterial color="#ca8a04" roughness={0.62} />
            </mesh>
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
          {/* Foam wake behind stern */}
          <mesh position={[0, 0.02, 1.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.56, 0.75]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.45} />
          </mesh>
        </group>
      )}

      {/* DETAILED CATTLE BARGE + PUSHER TUG */}
      {route.kind === 'barge' && (
        <group>
          <mesh position={[0, 0.11, -0.08]} castShadow>
            <boxGeometry args={[0.66, 0.22, 1.15]} />
            <meshStandardMaterial color="#475569" roughness={0.7} />
          </mesh>
          {/* Slatted Livestock Pen Enclosure */}
          <mesh position={[0, 0.3, -0.14]} castShadow>
            <boxGeometry args={[0.56, 0.22, 0.86]} />
            <meshStandardMaterial color="#a16207" roughness={0.82} />
          </mesh>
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
      )}

      {/* HIGH-DEFINITION LOCOMOTIVE + 3 RAIL CARS */}
      {route.kind === 'train' && (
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
            {/* Yellow front safety nose stripe + Headlight + Windshield */}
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
            {/* Roof exhaust fans */}
            <mesh position={[0, 0.43, 0.12]}>
              <boxGeometry args={[0.24, 0.05, 0.38]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          </group>

          {/* 3 Articulated Passenger / Grain Hopper Cars */}
          {[-0.14, 0.68, 1.5].map((cz, i) => (
            <group key={i} position={[0, 0, cz]}>
              <mesh position={[0, 0.07, 0]}>
                <boxGeometry args={[0.32, 0.1, 0.66]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <mesh position={[0, 0.24, 0]} castShadow>
                <boxGeometry args={[0.38, 0.28, 0.72]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#f1f5f9' : '#e2e8f0'}
                  roughness={0.48}
                />
              </mesh>
              <mesh position={[0, 0.27, 0]}>
                <boxGeometry args={[0.395, 0.1, 0.58]} />
                <meshStandardMaterial color="#0284c7" roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* DETAILED COMMUTER BUS (LINEA 342) */}
      {route.kind === 'bus' && (
        <group>
          {/* Wheels */}
          {[
            [-0.15, -0.26],
            [0.15, -0.26],
            [-0.15, 0.26],
            [0.15, 0.26],
          ].map(([wx, wz], i) => (
            <mesh
              key={i}
              position={[wx, 0.07, wz]}
              rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.05, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 0.23, 0]} castShadow>
            <boxGeometry args={[0.34, 0.32, 0.92]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
          {/* Side windows & windshield */}
          <mesh position={[0, 0.28, -0.02]}>
            <boxGeometry args={[0.35, 0.12, 0.78]} />
            <meshStandardMaterial color="#bae6fd" metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.41, 0.05]}>
            <boxGeometry args={[0.2, 0.05, 0.36]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        </group>
      )}

      {/* HIGH-DEFINITION ARTICULATED TRUCKS (Grain / Reefer / RN9 Logistics) */}
      {(route.kind === 'truck_grain' ||
        route.kind === 'truck_reefer' ||
        route.kind === 'truck_rn9') && (
        <group>
          {/* Dark Chassis & 3 Axle Pairs */}
          <mesh position={[0, 0.08, 0.02]}>
            <boxGeometry args={[0.26, 0.06, 1.15]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {[-0.4, 0.02, 0.38].map((wz, wi) => (
            <group key={wi}>
              <mesh
                position={[-0.15, 0.07, wz]}
                rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.07, 0.07, 0.05, 10]} />
                <meshStandardMaterial color="#0f172a" roughness={0.9} />
              </mesh>
              <mesh
                position={[0.15, 0.07, wz]}
                rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.07, 0.07, 0.05, 10]} />
                <meshStandardMaterial color="#0f172a" roughness={0.9} />
              </mesh>
            </group>
          ))}
          {/* Tractor Cab at -Z with Windshield & Headlights */}
          <mesh position={[0, 0.24, -0.44]} castShadow>
            <boxGeometry args={[0.32, 0.3, 0.32]} />
            <meshStandardMaterial
              color={
                route.kind === 'truck_grain'
                  ? '#dc2626'
                  : route.kind === 'truck_reefer'
                    ? '#1d4ed8'
                    : '#0f172a'
              }
              roughness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.29, -0.605]}>
            <boxGeometry args={[0.27, 0.11, 0.02]} />
            <meshStandardMaterial color="#bae6fd" metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.14, -0.61]}>
            <boxGeometry args={[0.3, 0.05, 0.03]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          {/* Detailed Articulated Trailer at +Z */}
          <mesh position={[0, 0.28, 0.22]} castShadow>
            <boxGeometry args={[0.34, 0.36, 0.86]} />
            <meshStandardMaterial
              color={
                route.kind === 'truck_reefer'
                  ? '#ffffff'
                  : route.kind === 'truck_grain'
                    ? '#f59e0b'
                    : '#0ea5e9'
              }
              roughness={0.45}
            />
          </mesh>
          {/* Reefer Front Cooling Unit / Grain Canvas Top */}
          {route.kind === 'truck_reefer' && (
            <mesh position={[0, 0.36, -0.22]}>
              <boxGeometry args={[0.24, 0.14, 0.07]} />
              <meshStandardMaterial color="#1d4ed8" />
            </mesh>
          )}
          {route.kind === 'truck_grain' && (
            <mesh position={[0, 0.48, 0.22]}>
              <boxGeometry args={[0.32, 0.05, 0.82]} />
              <meshStandardMaterial color="#15803d" roughness={0.8} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}

export function TransitFleet({
  visible,
  paranaLevel,
  isPaused,
}: {
  visible: boolean;
  paranaLevel: number;
  isPaused: boolean;
}) {
  if (!visible) return null;
  return (
    <group>
      {TRANSIT_ROUTES.map((route) => (
        <AnimatedVehicle
          key={route.id}
          route={route}
          paranaLevel={paranaLevel}
          isPaused={isPaused}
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
