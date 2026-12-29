import {useFrame} from '@react-three/fiber';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  GRID_SCALE,
  TILE_WORLD_SIZE,
  THEME,
  baseToGrid,
  gridToWorld,
  worldToGrid,
} from '../constants';
import {
  COUT_ZONE_DEFS,
  HERMANAS_EXCLUSION_BOUNDS,
  THERMAL_RECOMMENDED_COORDS,
  TRUNK_RAIL_POLYLINES,
  TRUNK_ROAD_POLYLINES,
  getTile,
} from '../simulation';
import {
  BuildableKind,
  CoutCompliance,
  LandmarkKind,
  LayerMode,
  ModularAttachment,
  ModularLoopCategory,
  ModuleId,
  SynergyProject,
  TileData,
} from '../types';
import {createSeededRandom} from '../utils';

// ============================================================================
// HIGH-DEFINITION PROCEDURAL CANVAS TEXTURES (Crisp HiDPI architectural detail)
// ============================================================================

function makeCanvasTexture(
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  size = 256,
  repeatX = 1,
  repeatY = repeatX,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface DioramaTextures {
  terrainTex: THREE.CanvasTexture;
  roofTileTex: THREE.CanvasTexture;
  corrugatedTex: THREE.CanvasTexture;
  brickTex: THREE.CanvasTexture;
  windowFacadeTex: THREE.CanvasTexture;
  roadTex: THREE.CanvasTexture;
  highwayTex: THREE.CanvasTexture;
  secondaryRoadTex: THREE.CanvasTexture;
  dirtTex: THREE.CanvasTexture;
  ballastTex: THREE.CanvasTexture;
}

// Module-level singleton cache so all 10 procedural textures are allocated ONCE
// and shared across every building, landmark, corridor, and terrain instance.
let cachedDioramaTextures: DioramaTextures | null = null;

function createDioramaTextures(): DioramaTextures {
  const terrainTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      // Clean agricultural crop furrows + crisp plot borders
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
      ctx.lineWidth = 2;
      for (let y = 5; y < s; y += 11) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let y = 7; y < s; y += 11) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      // Subtle fine organic soil grain
      for (let i = 0; i < 850; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(x, y, 2, 2);
      }
    },
    256,
    1,
  );

  const roofTileTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#c85a32';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? '#b94e28' : '#d2673d';
        ctx.fillRect(0, y, s, 14);
        ctx.fillStyle = 'rgba(55, 16, 4, 0.35)';
        ctx.fillRect(0, y + 14, s, 2);
        for (let x = (y % 32 === 0 ? 0 : 8); x < s; x += 16) {
          ctx.fillStyle = 'rgba(60, 18, 5, 0.25)';
          ctx.fillRect(x, y, 2, 14);
        }
      }
    },
    256,
    2,
  );

  const corrugatedTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#d4dde7';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 8) {
        ctx.fillStyle = '#e8eff6';
        ctx.fillRect(x, 0, 3, s);
        ctx.fillStyle = '#9aa8b8';
        ctx.fillRect(x + 4, 0, 2, s);
        ctx.fillStyle = '#7c8b9c';
        ctx.fillRect(x + 6, 0, 1, s);
      }
    },
    256,
    2,
  );

  const brickTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#b9a896'; // mortar
      ctx.fillRect(0, 0, s, s);
      const bh = 16;
      const bw = 32;
      for (let row = 0; row < s / bh; row++) {
        const offset = (row % 2) * (bw / 2);
        for (let col = -1; col <= s / bw; col++) {
          const shade = (row * 7 + col * 13) % 3;
          ctx.fillStyle =
            shade === 0 ? '#9a3412' : shade === 1 ? '#a83c18' : '#8a2d0f';
          ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 3, bh - 3);
        }
      }
    },
    256,
    2,
  );

  const windowFacadeTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, s, s);
      // Horizontal architectural floor bands & crisp blue-glass window panes
      for (let row = 0; row < 4; row++) {
        const y = 14 + row * 60;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, y - 6, s, 4);
        for (let col = 0; col < 4; col++) {
          const x = 14 + col * 60;
          ctx.fillStyle = '#1e3a5f';
          ctx.fillRect(x, y, 42, 34);
          // Glass sky reflection gradient
          const grad = ctx.createLinearGradient(x, y, x + 42, y + 34);
          grad.addColorStop(0, '#38bdf8');
          grad.addColorStop(0.45, '#0284c7');
          grad.addColorStop(1, '#0f2942');
          ctx.fillStyle = grad;
          ctx.fillRect(x + 3, y + 3, 36, 28);
          // Mullion divider
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(x + 20, y, 2, 34);
        }
      }
    },
    256,
    1,
  );

  const roadTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, s, s);
      // Subtle asphalt aggregate
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect((i * 59) % s, (i * 97) % s, 2, 2);
      }
      // Crisp white edge shoulder lines
      ctx.fillStyle = 'rgba(241,245,249,0.68)';
      ctx.fillRect(14, 0, 5, s);
      ctx.fillRect(s - 19, 0, 5, s);
      // Center yellow dashes along travel axis (V / local Z)
      ctx.fillStyle = '#facc15';
      ctx.fillRect(s / 2 - 4, 16, 8, 52);
      ctx.fillRect(s / 2 - 4, 144, 8, 52);
    },
    256,
    1,
  );

  const highwayTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#253142';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect((i * 61) % s, (i * 103) % s, 2, 2);
      }
      // Outer shoulders
      ctx.fillStyle = 'rgba(241,245,249,0.75)';
      ctx.fillRect(10, 0, 5, s);
      ctx.fillRect(s - 15, 0, 5, s);
      // Dual carriageway white lane dividers (left & right bounds)
      ctx.fillStyle = 'rgba(248,250,252,0.72)';
      const lx = Math.round(s * 0.27);
      const rx = Math.round(s * 0.73);
      ctx.fillRect(lx - 2, 16, 4, 52);
      ctx.fillRect(lx - 2, 144, 4, 52);
      ctx.fillRect(rx - 2, 16, 4, 52);
      ctx.fillRect(rx - 2, 144, 4, 52);
      // Central double yellow lines flanking jersey barrier
      ctx.fillStyle = '#facc15';
      ctx.fillRect(s / 2 - 12, 0, 4, s);
      ctx.fillRect(s / 2 + 8, 0, 4, s);
    },
    256,
    1,
  );

  const ballastTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#6f675d';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const x = (i * 47) % s;
        const y = (i * 89) % s;
        ctx.fillStyle =
          i % 3 === 0 ? '#857d72' : i % 3 === 1 ? '#59524a' : '#7c7469';
        ctx.fillRect(x, y, 4, 4);
      }
    },
    256,
    1,
  );

  const secondaryRoadTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 380; i++) {
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect((i * 53) % s, (i * 101) % s, 3, 3);
      }
      // Soft white edge lines (secondary rural paved road 087-08)
      ctx.fillStyle = 'rgba(226,232,240,0.52)';
      ctx.fillRect(16, 0, 4, s);
      ctx.fillRect(s - 20, 0, 4, s);
      // Subtle dashed centerline
      ctx.fillStyle = 'rgba(241,245,249,0.55)';
      ctx.fillRect(s / 2 - 3, 24, 6, 48);
      ctx.fillRect(s / 2 - 3, 152, 6, 48);
    },
    256,
    1,
  );

  const dirtTex = makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = '#9b764c';
      ctx.fillRect(0, 0, s, s);
      // Grassy rural shoulder strips
      ctx.fillStyle = '#6c7c48';
      ctx.fillRect(0, 0, 18, s);
      ctx.fillRect(s - 18, 0, 18, s);
      // Packed dust tire ruts along the road
      ctx.fillStyle = '#b48d5e';
      ctx.fillRect(58, 0, 34, s);
      ctx.fillRect(s - 92, 0, 34, s);
      // Loose earth & gravel speckles
      for (let i = 0; i < 650; i++) {
        const x = 18 + ((i * 67) % (s - 36));
        const y = (i * 97) % s;
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(255,235,205,0.16)'
            : i % 3 === 1
              ? 'rgba(92,62,34,0.22)'
              : 'rgba(130,96,58,0.18)';
        ctx.fillRect(x, y, 4, 4);
      }
    },
    256,
    1,
  );

  return {
    terrainTex,
    roofTileTex,
    corrugatedTex,
    brickTex,
    windowFacadeTex,
    roadTex,
    highwayTex,
    secondaryRoadTex,
    dirtTex,
    ballastTex,
  };
}

export function useDioramaTextures(): DioramaTextures {
  if (!cachedDioramaTextures) {
    cachedDioramaTextures = createDioramaTextures();
  }
  return cachedDioramaTextures;
}

/** Creates a box ribbon geometry whose top-face V UVs repeat evenly along its Z length. */
function createTiledRibbonGeometry(
  width: number,
  height: number,
  length: number,
  uvTileLength: number,
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(width, height, length);
  const uv = geo.attributes.uv;
  const repeats = Math.max(1, length / uvTileLength);
  // BoxGeometry face order: +x (0..3), -x (4..7), +y (8..11), -y (12..15), +z (16..19), -z (20..23)
  for (let i = 8; i < 16; i++) {
    uv.setY(i, uv.getY(i) * repeats);
  }
  uv.needsUpdate = true;
  return geo;
}

// ============================================================================
// CONTINUOUS 3D CORRIDORS (RN 9, RP 51, Bridges, FC Mitre, FC Belgrano)
// ============================================================================

interface RibbonSeg {
  key: string;
  kind:
    | 'rn9'
    | 'rp51'
    | 'sec_087_08'
    | 'sec_paved'
    | 'dirt'
    | 'mitre'
    | 'belgrano';
  mx: number;
  mz: number;
  len: number;
  rotY: number;
  width: number;
  geo: THREE.BoxGeometry;
}

interface BridgeSpan {
  key: string;
  mx: number;
  mz: number;
  len: number;
  rotY: number;
  width: number;
  isRail: boolean;
}

const ContinuousCorridors = React.memo(function ContinuousCorridors({
  tiles,
  layerMode,
}: {
  tiles: TileData[];
  layerMode: LayerMode;
}) {
  const {roadTex, highwayTex, secondaryRoadTex, dirtTex, ballastTex} =
    useDioramaTextures();
  const sleepersRef = useRef<THREE.InstancedMesh>(null);

  const {roadSegs, railSegs, bridges, junctions, sleepers} = useMemo(() => {
    const rSegs: RibbonSeg[] = [];
    const rlSegs: RibbonSeg[] = [];
    const brSpans: BridgeSpan[] = [];
    const juncs: Array<{
      key: string;
      x: number;
      z: number;
      radius: number;
      kind: 'rn9' | 'rp51' | 'sec_087_08' | 'sec_paved' | 'dirt';
    }> = [];
    const ties: Array<{x: number; y: number; z: number; rotY: number}> = [];

    const collectBridgeSpans = (
      id: string,
      ax: number,
      az: number,
      bx: number,
      bz: number,
      width: number,
      isRail: boolean,
    ) => {
      const dx = bx - ax;
      const dz = bz - az;
      const segLen = Math.hypot(dx, dz);
      const rotY = Math.atan2(dx, dz);
      const steps = Math.max(8, Math.ceil(segLen / 0.4));
      let inSpan = false;
      let startT = 0;

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const wx = ax + dx * t;
        const wz = az + dz * t;
        const [gx, gz] = worldToGrid(wx, wz);
        const tile = getTile(tiles, gx, gz);
        const overArroyo = tile?.terrain === 'arroyo';

        if (overArroyo && !inSpan) {
          inSpan = true;
          startT = Math.max(0, t - 0.5 / steps);
        } else if ((!overArroyo || s === steps) && inSpan) {
          inSpan = false;
          const endT = Math.min(1, t + 0.5 / steps);
          const spanLen = Math.max(1.85, (endT - startT) * segLen + 0.9);
          const midT = (startT + endT) * 0.5;
          brSpans.push({
            key: `br_${id}_${s}`,
            mx: ax + dx * midT,
            mz: az + dz * midT,
            len: spanLen,
            rotY,
            width: width + 0.16,
            isRail,
          });
        }
      }
    };

    // Build continuous road segments (RN 9, RP 51, Camino 087-08, Accesos asfaltados, Tramo de Tierra) proportioned to 1.2-unit tiles
    for (const road of TRUNK_ROAD_POLYLINES) {
      const width =
        road.kind === 'rn9'
          ? 1.38
          : road.kind === 'rp51'
            ? 0.92
            : road.kind === 'sec_087_08' || road.kind === 'sec_paved'
              ? 0.78
              : 0.74;
      for (let i = 0; i < road.points.length - 1; i++) {
        const [ax, az] = gridToWorld(road.points[i][0], road.points[i][1]);
        const [bx, bz] = gridToWorld(
          road.points[i + 1][0],
          road.points[i + 1][1],
        );
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        const rotY = Math.atan2(dx, dz);
        rSegs.push({
          key: `${road.id}_${i}`,
          kind: road.kind,
          mx: (ax + bx) / 2,
          mz: (az + bz) / 2,
          len,
          rotY,
          width,
          geo: createTiledRibbonGeometry(
            width,
            road.kind === 'dirt' ? 0.055 : 0.08,
            len + (road.kind === 'dirt' ? 0.08 : 0.2),
            road.kind === 'dirt' ? 1.8 : 2.3,
          ),
        });
        collectBridgeSpans(`${road.id}_${i}`, ax, az, bx, bz, width, false);

        if (i > 0) {
          juncs.push({
            key: `j_${road.id}_${i}`,
            x: ax,
            z: az,
            radius: width * 0.51,
            kind: road.kind,
          });
        }
        // Close visual corner seam at the Camino de la Costa / RP 51 junction
        if (
          road.id === 'camino_de_la_costa' &&
          i === road.points.length - 2
        ) {
          juncs.push({
            key: `j_${road.id}_end`,
            x: bx,
            z: bz,
            radius: width * 0.52,
            kind: road.kind,
          });
        }
      }
    }

    // Build continuous rail segments (FC Mitre & FC Belgrano) + sleeper transforms
    for (const rail of TRUNK_RAIL_POLYLINES) {
      const width = 0.8;
      for (let i = 0; i < rail.points.length - 1; i++) {
        const [ax, az] = gridToWorld(rail.points[i][0], rail.points[i][1]);
        const [bx, bz] = gridToWorld(
          rail.points[i + 1][0],
          rail.points[i + 1][1],
        );
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        const rotY = Math.atan2(dx, dz);
        rlSegs.push({
          key: `${rail.id}_${i}`,
          kind: rail.kind,
          mx: (ax + bx) / 2,
          mz: (az + bz) / 2,
          len,
          rotY,
          width,
          geo: createTiledRibbonGeometry(width, 0.07, len + 0.12, 2.0),
        });
        collectBridgeSpans(`${rail.id}_${i}`, ax, az, bx, bz, width, true);

        const sleeperSpacing = 0.42;
        const nTies = Math.floor(len / sleeperSpacing);
        for (let k = 0; k <= nTies; k++) {
          const u = (k + 0.5) / Math.max(1, nTies + 1);
          ties.push({
            x: ax + dx * u,
            y: 0.56,
            z: az + dz * u,
            rotY,
          });
        }
      }
    }

    return {
      roadSegs: rSegs,
      railSegs: rlSegs,
      bridges: brSpans,
      junctions: juncs,
      sleepers: ties,
    };
  }, [tiles]);

  // Dispose custom BufferGeometries cleanly on unmount / rebuild
  useEffect(() => {
    return () => {
      for (const s of roadSegs) s.geo.dispose();
      for (const s of railSegs) s.geo.dispose();
    };
  }, [roadSegs, railSegs]);

  // Populate continuous wooden sleepers along FC Mitre & FC Belgrano
  React.useLayoutEffect(() => {
    const mesh = sleepersRef.current;
    if (!mesh) return;
    for (let i = 0; i < sleepers.length; i++) {
      const tie = sleepers[i];
      tempPos.set(tie.x, tie.y, tie.z);
      tempEuler.set(0, tie.rotY, 0);
      tempQuat.setFromEuler(tempEuler);
      tempScale.set(0.62, 0.04, 0.11);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      mesh.setMatrixAt(i, tempMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [sleepers]);

  const corridorsLayer = layerMode === 'corridors';

  return (
    <group>
      {/* Continuous Road Ribbons (RN 9 + RP 51 + Camino 087-08 + Accesos asfaltados + Camino de Tierra) */}
      {roadSegs.map((seg) => {
        const isHighway = seg.kind === 'rn9';
        const isDirt = seg.kind === 'dirt';
        const isSec = seg.kind === 'sec_087_08' || seg.kind === 'sec_paved';
        const roadY = isHighway ? 0.545 : isDirt ? 0.518 : isSec ? 0.526 : 0.53;
        const mapTex = isHighway
          ? highwayTex
          : isDirt
            ? dirtTex
            : isSec
              ? secondaryRoadTex
              : roadTex;
        const segColor = corridorsLayer
          ? isHighway
            ? '#fbbf24'
            : isDirt
              ? '#c08457'
              : isSec
                ? '#2dd4bf'
                : '#38bdf8'
          : '#ffffff';
        return (
          <group
            key={seg.key}
            position={[seg.mx, roadY, seg.mz]}
            rotation={[0, seg.rotY, 0]}>
            <mesh geometry={seg.geo} receiveShadow>
              <meshStandardMaterial
                map={mapTex}
                color={segColor}
                roughness={isDirt ? 0.96 : 0.78}
                metalness={isDirt ? 0.0 : 0.05}
              />
            </mesh>
            {/* Concrete Jersey Median Divider on Autopista RN 9 */}
            {isHighway && (
              <mesh position={[0, 0.065, 0]} castShadow>
                <boxGeometry args={[0.1, 0.09, seg.len]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Seamless Joint Discs at Road Bends (earth-colored on dirt road, slate on paved roads) */}
      {junctions.map((j) => {
        const isDirt = j.kind === 'dirt';
        const isSec = j.kind === 'sec_087_08' || j.kind === 'sec_paved';
        return (
          <mesh
            key={j.key}
            position={[j.x, isDirt ? 0.517 : isSec ? 0.525 : 0.528, j.z]}
            receiveShadow>
            <cylinderGeometry
              args={[j.radius, j.radius, isDirt ? 0.052 : 0.075, 16]}
            />
            <meshStandardMaterial
              color={
                corridorsLayer
                  ? isDirt
                    ? '#c08457'
                    : isSec
                      ? '#2dd4bf'
                      : '#38bdf8'
                  : isDirt
                    ? '#9b764c'
                    : isSec
                      ? '#475569'
                      : '#334155'
              }
              roughness={isDirt ? 0.96 : 0.8}
            />
          </mesh>
        );
      })}

      {/* Continuous Railway Corridors (FC Mitre & FC Belgrano: Ballast + Twin Steel Rails) */}
      {railSegs.map((seg) => (
        <group
          key={seg.key}
          position={[seg.mx, 0.52, seg.mz]}
          rotation={[0, seg.rotY, 0]}>
          {/* Continuous Gravel Ballast Bed */}
          <mesh geometry={seg.geo} receiveShadow>
            <meshStandardMaterial
              map={ballastTex}
              color={
                corridorsLayer
                  ? seg.kind === 'mitre'
                    ? '#eab308'
                    : '#f97316'
                  : '#ffffff'
              }
              roughness={0.92}
            />
          </mesh>
          {/* Continuous Parallel Steel Rails */}
          <mesh position={[-0.22, 0.07, 0]}>
            <boxGeometry args={[0.055, 0.05, seg.len]} />
            <meshStandardMaterial
              color="#e2e8f0"
              metalness={0.82}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0.22, 0.07, 0]}>
            <boxGeometry args={[0.055, 0.05, seg.len]} />
            <meshStandardMaterial
              color="#e2e8f0"
              metalness={0.82}
              roughness={0.28}
            />
          </mesh>
        </group>
      ))}

      {/* Instanced Wooden Sleepers along all Railway Segments */}
      {sleepers.length > 0 && (
        <instancedMesh
          ref={sleepersRef}
          args={[undefined, undefined, sleepers.length]}
          receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#5c4033" roughness={0.9} />
        </instancedMesh>
      )}

      {/* Aligned Continuous Bridges over Arroyo Crossings */}
      {bridges.map((br) => (
        <group
          key={br.key}
          position={[br.mx, 0.58, br.mz]}
          rotation={[0, br.rotY, 0]}>
          {/* Reinforced concrete deck */}
          <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[br.width, 0.14, br.len]} />
            <meshStandardMaterial
              color={br.isRail ? '#78716c' : '#475569'}
              roughness={0.75}
            />
          </mesh>
          {/* Steel Guardrails / Side Trusses */}
          {[-br.width / 2 + 0.06, br.width / 2 - 0.06].map((rx, idx) => (
            <group key={idx} position={[rx, 0.22, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.08, 0.08, br.len]} />
                <meshStandardMaterial
                  color={br.isRail ? '#64748b' : '#cbd5e1'}
                  metalness={0.45}
                  roughness={0.5}
                />
              </mesh>
              {[-br.len * 0.4, 0, br.len * 0.4].map((pz, pi) => (
                <mesh key={pi} position={[0, -0.09, pz]}>
                  <boxGeometry args={[0.08, 0.22, 0.08]} />
                  <meshStandardMaterial color="#94a3b8" />
                </mesh>
              ))}
            </group>
          ))}
          {/* Concrete Abutment Piers Descending into Arroyo Bed */}
          {[-br.len * 0.34, br.len * 0.34].map((pz, pi) => (
            <mesh key={pi} position={[0, -0.35, pz]} castShadow>
              <boxGeometry args={[br.width * 0.86, 0.72, 0.24]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
});

// ============================================================================
// TERRAIN INSTANCED DIORAMA GRID + CORRIDORS + MULTI-TIER INSTANCED TREES
// ============================================================================

const tempMatrix = new THREE.Matrix4();
const tempPos = new THREE.Vector3();
const tempQuat = new THREE.Quaternion();
const tempScale = new THREE.Vector3();
const tempColor = new THREE.Color();
const tempEuler = new THREE.Euler();

export const TerrainDiorama = React.memo(function TerrainDiorama({
  tiles,
  layerMode,
  paranaLevel,
}: {
  tiles: TileData[];
  layerMode: LayerMode;
  paranaLevel: number;
}) {
  const {terrainTex} = useDioramaTextures();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunksRef = useRef<THREE.InstancedMesh>(null);
  const treeLowerCrownsRef = useRef<THREE.InstancedMesh>(null);
  const treeUpperCrownsRef = useRef<THREE.InstancedMesh>(null);
  const treeAccentCrownsRef = useRef<THREE.InstancedMesh>(null);

  const count = tiles.length;

  // Populate lush multi-tier diorama trees (including light groves in urban edges & neighboring plains)
  const treeSpots = useMemo(() => {
    const trees: Array<{
      x: number;
      y: number;
      z: number;
      scale: number;
      baseColor: string;
      topColor: string;
      rotY: number;
    }> = [];
    const rng = createSeededRandom(994411);
    const areaFactor = 1 / (GRID_SCALE * GRID_SCALE);

    for (const t of tiles) {
      if (
        t.landmark ||
        t.building ||
        t.trunkRoad !== 'none' ||
        t.trunkRail !== 'none'
      ) {
        continue;
      }
      const [wx, wz] = gridToWorld(t.gx, t.gz);
      if (t.terrain === 'wetland') {
        if (rng() < 2 * areaFactor) {
          trees.push({
            x: wx + (rng() - 0.5) * 0.9,
            y: Math.max(0.36, t.elevation),
            z: wz + (rng() - 0.5) * 0.9,
            scale: 0.78 + rng() * 0.52,
            baseColor: rng() < 0.5 ? '#245832' : '#2f6a3b',
            topColor: rng() < 0.5 ? '#448c49' : '#529b50',
            rotY: rng() * Math.PI * 2,
          });
        }
      } else if (t.terrain === 'barranca' && rng() < 0.7 * areaFactor) {
        trees.push({
          x: wx + (rng() - 0.5) * 0.72,
          y: t.elevation,
          z: wz + (rng() - 0.5) * 0.72,
          scale: 0.68 + rng() * 0.45,
          baseColor: '#2d6334',
          topColor: '#569748',
          rotY: rng() * Math.PI * 2,
        });
      } else if (t.terrain === 'island' && rng() < 0.46 * areaFactor) {
        trees.push({
          x: wx + (rng() - 0.5) * 0.85,
          y: t.elevation,
          z: wz + (rng() - 0.5) * 0.85,
          scale: 0.72 + rng() * 0.48,
          baseColor: '#366832',
          topColor: '#5c9442',
          rotY: rng() * Math.PI * 2,
        });
      } else if (t.terrain === 'urban_ground' && rng() < 0.24 * areaFactor) {
        trees.push({
          x: wx + (rng() - 0.5) * 0.75,
          y: t.elevation,
          z: wz + (rng() - 0.5) * 0.75,
          scale: 0.54 + rng() * 0.3,
          baseColor: '#2e6e36',
          topColor: '#53a34e',
          rotY: rng() * Math.PI * 2,
        });
      } else if (
        (t.terrain === 'pampa' ||
          t.terrain === 'crop_a' ||
          t.terrain === 'crop_b') &&
        rng() < 0.095 * areaFactor
      ) {
        trees.push({
          x: wx + (rng() - 0.5) * 0.65,
          y: t.elevation,
          z: wz + (rng() - 0.5) * 0.65,
          scale: 0.62 + rng() * 0.42,
          baseColor: rng() < 0.5 ? '#35692b' : '#2d5c26',
          topColor: rng() < 0.5 ? '#5e9b43' : '#4f8c39',
          rotY: rng() * Math.PI * 2,
        });
      } else if (t.terrain === 'outside' && rng() < 0.04 * areaFactor) {
        trees.push({
          x: wx + (rng() - 0.5) * 0.65,
          y: t.elevation,
          z: wz + (rng() - 0.5) * 0.65,
          scale: 0.56 + rng() * 0.34,
          baseColor: '#486a3d',
          topColor: '#668854',
          rotY: rng() * Math.PI * 2,
        });
      }
    }
    return trees;
  }, [tiles]);

  // Populate terrain tile blocks (high contrast diorama reliefs + soft neighbor pampa)
  React.useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const isBajante = paranaLevel < 1.8;

    for (let i = 0; i < count; i++) {
      const t = tiles[i];
      const [wx, wz] = gridToWorld(t.gx, t.gz);
      const topY = t.elevation;
      const height = Math.max(0.25, topY + 1.2);
      const centerY = topY - height / 2;

      tempPos.set(wx, centerY, wz);
      tempQuat.identity();
      tempScale.set(TILE_WORLD_SIZE * 0.998, height, TILE_WORLD_SIZE * 0.998);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      mesh.setMatrixAt(i, tempMatrix);

      let hex: string = THEME.palette.pampaMid;
      if (layerMode === 'cout') {
        if (t.coutZone) {
          hex = COUT_ZONE_DEFS[t.coutZone].color;
        } else if (t.terrain === 'parana' || t.terrain === 'arroyo') {
          hex = '#1a4259';
        } else if (t.terrain === 'island') {
          hex = '#495848';
        } else {
          // Attenuated neighboring partidos outside Ramallo
          hex = '#4c544b';
        }
      } else {
        switch (t.terrain) {
          case 'outside': {
            const patch =
              (Math.floor(t.gx / (5 * GRID_SCALE)) * 19 +
                Math.floor(t.gz / (5 * GRID_SCALE)) * 13) %
              3;
            hex =
              patch === 0 ? '#798d62' : patch === 1 ? '#849669' : '#73875d';
            break;
          }
          case 'parana':
            hex = isBajante && (t.gx + t.gz) % 5 === 0 ? '#b7a574' : '#1e5472';
            break;
          case 'beach':
            hex = isBajante ? '#e7d29e' : '#d6c18d';
            break;
          case 'island':
            hex = '#5c8542';
            break;
          case 'arroyo':
            hex = '#265c78';
            break;
          case 'wetland':
            hex = layerMode === 'corridors' ? '#10b981' : '#3a6f4b';
            break;
          case 'barranca':
            hex = layerMode === 'corridors' ? '#b45309' : '#8d6e4c';
            break;
          case 'crop_a':
            hex = '#8ca644';
            break;
          case 'crop_b':
            hex = '#b9aa52';
            break;
          case 'pampa':
            hex = '#6d9641';
            break;
          case 'urban_ground':
            hex = '#a4b2a4';
            break;
        }
      }

      if (layerMode === 'synergies' && t.terrain !== 'parana') {
        tempColor.set(hex).multiplyScalar(0.74);
      } else {
        tempColor.set(hex);
      }
      mesh.setColorAt(i, tempColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [tiles, count, layerMode, paranaLevel]);

  // Non-conforming parcels to highlight with orange borders in COUT layer
  const coutExceptionTiles = useMemo(() => {
    if (layerMode !== 'cout') return [];
    return tiles.filter((t) => Boolean(t.building?.coutException));
  }, [tiles, layerMode]);

  // Populate detailed multi-tier instanced trees (trunk + 3 sculpted foliage lobes)
  React.useLayoutEffect(() => {
    const trunks = treeTrunksRef.current;
    const lower = treeLowerCrownsRef.current;
    const upper = treeUpperCrownsRef.current;
    const accent = treeAccentCrownsRef.current;
    if (!trunks || !lower || !upper || !accent) return;

    for (let i = 0; i < treeSpots.length; i++) {
      const tr = treeSpots[i];
      const s = tr.scale;
      const cosR = Math.cos(tr.rotY);
      const sinR = Math.sin(tr.rotY);

      // Trunk rests strictly at terrain surface y
      tempPos.set(tr.x, tr.y + 0.28 * s, tr.z);
      tempEuler.set(0, tr.rotY, 0);
      tempQuat.setFromEuler(tempEuler);
      tempScale.set(0.13 * s, 0.56 * s, 0.13 * s);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      trunks.setMatrixAt(i, tempMatrix);

      // Wide shaded lower canopy
      tempPos.set(tr.x, tr.y + 0.66 * s, tr.z);
      tempScale.set(0.46 * s, 0.36 * s, 0.46 * s);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      lower.setMatrixAt(i, tempMatrix);
      tempColor.set(tr.baseColor);
      lower.setColorAt(i, tempColor);

      // Sunlit upper crown offset slightly
      tempPos.set(tr.x + cosR * 0.1 * s, tr.y + 0.94 * s, tr.z + sinR * 0.1 * s);
      tempScale.set(0.36 * s, 0.34 * s, 0.36 * s);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      upper.setMatrixAt(i, tempMatrix);
      tempColor.set(tr.topColor);
      upper.setColorAt(i, tempColor);

      // Side branch lobe for organic silhouette
      tempPos.set(tr.x - cosR * 0.2 * s, tr.y + 0.72 * s, tr.z - sinR * 0.2 * s);
      tempScale.set(0.28 * s, 0.26 * s, 0.28 * s);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      accent.setMatrixAt(i, tempMatrix);
      tempColor.set(tr.topColor).multiplyScalar(0.92);
      accent.setColorAt(i, tempColor);
    }
    trunks.instanceMatrix.needsUpdate = true;
    lower.instanceMatrix.needsUpdate = true;
    upper.instanceMatrix.needsUpdate = true;
    accent.instanceMatrix.needsUpdate = true;
    if (lower.instanceColor) lower.instanceColor.needsUpdate = true;
    if (upper.instanceColor) upper.instanceColor.needsUpdate = true;
    if (accent.instanceColor) accent.instanceColor.needsUpdate = true;
  }, [treeSpots]);

  return (
    <group>
      {/* Terrain Blocks */}
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, count]}
        receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={terrainTex}
          roughness={0.86}
          metalness={0.02}
        />
      </instancedMesh>

      {/* Continuous 3D Highways, Roads, Railways & Bridges */}
      <ContinuousCorridors tiles={tiles} layerMode={layerMode} />

      {/* Orange Parcel Borders for Out-of-Norm COUT Exceptions */}
      {layerMode === 'cout' &&
        coutExceptionTiles.map((t) => {
          const [wx, wz] = gridToWorld(t.gx, t.gz);
          const half = TILE_WORLD_SIZE * 0.48;
          const barLen = TILE_WORLD_SIZE * 0.98;
          const y = t.elevation + 0.095;
          return (
            <group key={`cout_ex_${t.gx}_${t.gz}`} position={[wx, y, wz]}>
              <mesh position={[0, 0, -half]}>
                <boxGeometry args={[barLen, 0.06, 0.11]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
              <mesh position={[0, 0, half]}>
                <boxGeometry args={[barLen, 0.06, 0.11]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
              <mesh position={[-half, 0, 0]}>
                <boxGeometry args={[0.11, 0.06, barLen]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
              <mesh position={[half, 0, 0]}>
                <boxGeometry args={[0.11, 0.06, barLen]} />
                <meshBasicMaterial color="#f97316" />
              </mesh>
            </group>
          );
        })}

      {/* COUT Strategic Environmental Safeguard Overlays (Eje 7) */}
      {layerMode === 'cout' && (() => {
        // 1. Inviolable Camping Club Independiente / A° Las Hermanas exclusion box (gx 60..65, gz 35..39)
        const [minX, minZ] = gridToWorld(
          HERMANAS_EXCLUSION_BOUNDS.minGx,
          HERMANAS_EXCLUSION_BOUNDS.minGz,
        );
        const [maxX, maxZ] = gridToWorld(
          HERMANAS_EXCLUSION_BOUNDS.maxGx,
          HERMANAS_EXCLUSION_BOUNDS.maxGz,
        );
        const exCx = (minX + maxX) / 2;
        const exCz = (minZ + maxZ) / 2;
        const exW =
          (HERMANAS_EXCLUSION_BOUNDS.maxGx - HERMANAS_EXCLUSION_BOUNDS.minGx + 1) *
          TILE_WORLD_SIZE;
        const exD =
          (HERMANAS_EXCLUSION_BOUNDS.maxGz - HERMANAS_EXCLUSION_BOUNDS.minGz + 1) *
          TILE_WORLD_SIZE;

        // 2. Protected PA Paso El Tonelero zone centered at (40.5, 17.5) (compacto sobre la costa, radius 2.7 base tiles)
        const [tonX, tonZ] = gridToWorld(baseToGrid(40.5), baseToGrid(17.5));
        const tonRadius = 2.7 * GRID_SCALE * TILE_WORLD_SIZE;

        // 3. Dry C/U thermal candidate parcel at (58, 46) for closed-loop M7.2-TER
        const [terGx, terGz] = THERMAL_RECOMMENDED_COORDS;
        const [terX, terZ] = gridToWorld(terGx, terGz);
        const terTile = getTile(tiles, terGx, terGz);
        const terY = (terTile?.elevation ?? 0.5) + 0.12;
        const terBox = TILE_WORLD_SIZE * 1.4;

        return (
          <group>
            {/* Camping Club Independiente / A° Las Hermanas Exclusion Zone (Translucent Rose/Red) */}
            <group position={[exCx, 0.62, exCz]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[exW, exD]} />
                <meshBasicMaterial
                  color="#f43f5e"
                  transparent
                  opacity={0.28}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              {/* Crisp Rose/Red Perimeter Border Rails */}
              <mesh position={[0, 0.08, -exD / 2]}>
                <boxGeometry args={[exW + 0.16, 0.16, 0.16]} />
                <meshBasicMaterial color="#fb7185" />
              </mesh>
              <mesh position={[0, 0.08, exD / 2]}>
                <boxGeometry args={[exW + 0.16, 0.16, 0.16]} />
                <meshBasicMaterial color="#fb7185" />
              </mesh>
              <mesh position={[-exW / 2, 0.08, 0]}>
                <boxGeometry args={[0.16, 0.16, exD + 0.16]} />
                <meshBasicMaterial color="#fb7185" />
              </mesh>
              <mesh position={[exW / 2, 0.08, 0]}>
                <boxGeometry args={[0.16, 0.16, exD + 0.16]} />
                <meshBasicMaterial color="#fb7185" />
              </mesh>
              {/* 4 Corner Marker Posts */}
              {[
                [-exW / 2, -exD / 2],
                [exW / 2, -exD / 2],
                [-exW / 2, exD / 2],
                [exW / 2, exD / 2],
              ].map(([px, pz], idx) => (
                <mesh key={idx} position={[px, 0.45, pz]}>
                  <cylinderGeometry args={[0.1, 0.12, 0.9, 8]} />
                  <meshStandardMaterial
                    color="#f43f5e"
                    emissive="#e11d48"
                    emissiveIntensity={0.9}
                  />
                </mesh>
              ))}
            </group>

            {/* PA Paso El Tonelero Geopark Sanctuary Perimeter (Emerald/Green Ring) */}
            <group position={[tonX, 0.72, tonZ]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[tonRadius, 40]} />
                <meshBasicMaterial
                  color="#10b981"
                  transparent
                  opacity={0.14}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <ringGeometry args={[tonRadius - 0.18, tonRadius, 48]} />
                <meshBasicMaterial
                  color="#34d399"
                  transparent
                  opacity={0.85}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            </group>

            {/* Safe Dry C/U Thermal Complex Candidate Parcel (58, 46) (Teal Marker Frame) */}
            <group position={[terX, terY, terZ]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[terBox, terBox]} />
                <meshBasicMaterial
                  color="#14b8a6"
                  transparent
                  opacity={0.34}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <ringGeometry args={[terBox * 0.56, terBox * 0.68, 28]} />
                <meshBasicMaterial
                  color="#2dd4bf"
                  transparent
                  opacity={0.9}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[0, 0.55, 0]}>
                <octahedronGeometry args={[0.28, 0]} />
                <meshStandardMaterial
                  color="#2dd4bf"
                  emissive="#14b8a6"
                  emissiveIntensity={1.2}
                />
              </mesh>
            </group>
          </group>
        );
      })()}

      {/* Multi-Tier Sculpted Instanced Foliage */}
      {treeSpots.length > 0 && (
        <>
          <instancedMesh
            ref={treeTrunksRef}
            args={[undefined, undefined, treeSpots.length]}
            castShadow>
            <cylinderGeometry args={[0.32, 0.55, 1, 7]} />
            <meshStandardMaterial color="#5c422c" roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            ref={treeLowerCrownsRef}
            args={[undefined, undefined, treeSpots.length]}
            castShadow
            receiveShadow>
            <icosahedronGeometry args={[0.88, 1]} />
            <meshStandardMaterial roughness={0.82} flatShading />
          </instancedMesh>
          <instancedMesh
            ref={treeUpperCrownsRef}
            args={[undefined, undefined, treeSpots.length]}
            castShadow
            receiveShadow>
            <icosahedronGeometry args={[0.85, 1]} />
            <meshStandardMaterial roughness={0.78} flatShading />
          </instancedMesh>
          <instancedMesh
            ref={treeAccentCrownsRef}
            args={[undefined, undefined, treeSpots.length]}
            castShadow
            receiveShadow>
            <icosahedronGeometry args={[0.8, 1]} />
            <meshStandardMaterial roughness={0.8} flatShading />
          </instancedMesh>
        </>
      )}
    </group>
  );
});

// ============================================================================
// ANIMATED CHIMNEY SMOKE PLUMES (Smooth multi-puff industrial steam/smoke)
// ============================================================================

function SmokestackPlume({
  position,
  color = '#f1f5f9',
  scale = 1,
}: {
  position: [number, number, number];
  color?: string;
  scale?: number;
}) {
  const puffsRef = useRef<THREE.Group>(null);
  useFrame(({clock}) => {
    const g = puffsRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const n = g.children.length;
    for (let i = 0; i < n; i++) {
      const child = g.children[i] as THREE.Mesh;
      const phase = (t * 0.42 + i / n) % 1;
      child.position.set(
        Math.sin(t * 1.1 + i * 1.4) * 0.14 + phase * 1.05,
        phase * 2.8 * scale,
        Math.cos(t * 0.8 + i) * 0.12 - phase * 0.35,
      );
      const s = (0.3 + phase * 1.1) * scale;
      child.scale.setScalar(s);
      const mat = child.material as THREE.MeshStandardMaterial;
      if (mat) {
        mat.opacity = Math.sin(phase * Math.PI) * 0.58;
      }
    }
  });

  return (
    <group ref={puffsRef} position={position}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i}>
          <dodecahedronGeometry args={[0.26, 1]} />
          <meshStandardMaterial
            color={color}
            transparent
            opacity={0.48}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// REUSABLE DETAILED MINI TREE FOR COURTYARDS & PARKS
// ============================================================================

function SculptedTree({
  position,
  scale = 1,
  baseColor = '#2d6a36',
  topColor = '#4fa04c',
  ghost = false,
  ghostMat = {},
}: {
  position: [number, number, number];
  scale?: number;
  baseColor?: string;
  topColor?: string;
  ghost?: boolean;
  ghostMat?: Record<string, unknown>;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.18, 0]} castShadow={!ghost}>
        <cylinderGeometry args={[0.04, 0.065, 0.36, 7]} />
        <meshStandardMaterial color="#5c422c" roughness={0.92} {...ghostMat} />
      </mesh>
      <mesh position={[0, 0.44, 0]} castShadow={!ghost} receiveShadow>
        <icosahedronGeometry args={[0.26, 1]} />
        <meshStandardMaterial color={baseColor} flatShading {...ghostMat} />
      </mesh>
      <mesh position={[0.06, 0.62, -0.04]} castShadow={!ghost} receiveShadow>
        <icosahedronGeometry args={[0.2, 1]} />
        <meshStandardMaterial color={topColor} flatShading {...ghostMat} />
      </mesh>
      <mesh position={[-0.12, 0.5, 0.08]} castShadow={!ghost}>
        <icosahedronGeometry args={[0.16, 1]} />
        <meshStandardMaterial color={topColor} flatShading {...ghostMat} />
      </mesh>
    </group>
  );
}

// ============================================================================
// 9+ ICONIC HIGH-DEFINITION PRE-EXISTING LANDMARKS (Resting strictly at Y = 0)
// ============================================================================

export const LandmarkModel = React.memo(function LandmarkModel({
  kind,
  position,
  rotation = 0,
  showWeather = true,
}: {
  kind: LandmarkKind;
  position: [number, number, number];
  rotation?: number;
  showWeather?: boolean;
}) {
  const {roofTileTex, corrugatedTex, brickTex, windowFacadeTex} =
    useDioramaTextures();

  return (
    <group position={position} rotation={[0, rotation, 0]} scale={0.94}>
      {/* 1. ACERÍA RIBEREÑA DEL NORTE: 2 Blast Furnaces + Yellow Walkways + Red Mill + Striped Stacks + Smoke */}
      {kind === 'steelworks' && (
        <group>
          {/* Heavy industrial concrete foundation with safety yellow edge */}
          <mesh position={[0.45, 0.08, 0.45]} receiveShadow castShadow>
            <boxGeometry args={[3.25, 0.16, 3.15]} />
            <meshStandardMaterial color="#64748b" roughness={0.88} />
          </mesh>
          <mesh position={[0.45, 0.165, 2.0]}>
            <boxGeometry args={[3.2, 0.02, 0.08]} />
            <meshStandardMaterial color="#facc15" roughness={0.5} />
          </mesh>

          {/* 2 Detailed Dark Metallic Blast Furnaces with Bustle Pipes, Ribs & Glowing Hearth */}
          {[-0.4, 0.72].map((bx, idx) => (
            <group key={idx} position={[bx, 0.16, -0.35]}>
              {/* Lower hearth & glowing slag tap slit */}
              <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.45, 0.5, 0.9, 16]} />
                <meshStandardMaterial
                  color="#1e293b"
                  metalness={0.72}
                  roughness={0.35}
                />
              </mesh>
              <mesh position={[0, 0.34, 0.47]}>
                <boxGeometry args={[0.26, 0.12, 0.04]} />
                <meshStandardMaterial
                  color="#f97316"
                  emissive="#fb923c"
                  emissiveIntensity={1.6}
                />
              </mesh>
              {/* Steel bustle pipe ring */}
              <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.48, 0.075, 8, 18]} />
                <meshStandardMaterial
                  color="#475569"
                  metalness={0.78}
                  roughness={0.3}
                />
              </mesh>
              {/* Upper furnace shaft */}
              <mesh position={[0, 1.72, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.35, 0.44, 1.52, 16]} />
                <meshStandardMaterial
                  color="#334155"
                  metalness={0.7}
                  roughness={0.36}
                />
              </mesh>
              {/* Exterior steel support columns */}
              {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, ci) => (
                <mesh
                  key={ci}
                  position={[Math.cos(ang) * 0.44, 1.25, Math.sin(ang) * 0.44]}
                  castShadow>
                  <boxGeometry args={[0.06, 2.45, 0.06]} />
                  <meshStandardMaterial color="#64748b" metalness={0.75} />
                </mesh>
              ))}
              {/* Top furnace dome & bleeder pipes */}
              <mesh position={[0, 2.66, 0]} castShadow>
                <coneGeometry args={[0.38, 0.44, 16]} />
                <meshStandardMaterial
                  color="#475569"
                  metalness={0.75}
                  roughness={0.32}
                />
              </mesh>
              <mesh position={[0, 3.04, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.1, 0.42, 10]} />
                <meshStandardMaterial color="#64748b" metalness={0.7} />
              </mesh>
              {/* Upper platform ring */}
              <mesh position={[0, 2.38, 0]} castShadow>
                <cylinderGeometry args={[0.49, 0.49, 0.06, 16]} />
                <meshStandardMaterial color="#facc15" roughness={0.45} />
              </mesh>
            </group>
          ))}

          {/* Elevated Yellow Steel Truss Catwalk Bridging Both Blast Furnaces */}
          <group position={[0.16, 2.24, -0.35]}>
            <mesh castShadow>
              <boxGeometry args={[1.38, 0.14, 0.28]} />
              <meshStandardMaterial color="#facc15" roughness={0.42} />
            </mesh>
            {/* Upper truss safety railings */}
            <mesh position={[0, 0.16, 0.13]}>
              <boxGeometry args={[1.36, 0.05, 0.03]} />
              <meshStandardMaterial color="#eab308" />
            </mesh>
            <mesh position={[0, 0.16, -0.13]}>
              <boxGeometry args={[1.36, 0.05, 0.03]} />
              <meshStandardMaterial color="#eab308" />
            </mesh>
          </group>

          {/* Inclined Yellow Skip-Hoist Ore Conveyor Ramp */}
          <mesh
            position={[-0.95, 1.38, 0.05]}
            rotation={[0, -0.3, -0.82]}
            castShadow>
            <boxGeometry args={[2.1, 0.14, 0.22]} />
            <meshStandardMaterial color="#facc15" roughness={0.45} />
          </mesh>

          {/* Raw Ore / Coal Stockpile Mounds */}
          <mesh position={[-0.9, 0.36, 0.85]} castShadow>
            <coneGeometry args={[0.38, 0.42, 7]} />
            <meshStandardMaterial color="#27272a" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[-0.95, 0.32, 1.35]} castShadow>
            <coneGeometry args={[0.32, 0.34, 7]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.95} flatShading />
          </mesh>

          {/* Red Corrugated Rolling Mill Hall with Clerestory Monitor Windows & Doors */}
          <group position={[0.52, 0.16, 1.05]}>
            <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.35, 1.12, 1.18]} />
              <meshStandardMaterial
                color="#b91c1c"
                map={corrugatedTex}
                roughness={0.55}
              />
            </mesh>
            {/* Pitched metal roof slopes */}
            <mesh
              position={[0, 1.26, -0.3]}
              rotation={[0.34, 0, 0]}
              castShadow>
              <boxGeometry args={[2.42, 0.08, 0.66]} />
              <meshStandardMaterial color="#7f1d1d" roughness={0.55} />
            </mesh>
            <mesh
              position={[0, 1.26, 0.3]}
              rotation={[-0.34, 0, 0]}
              castShadow>
              <boxGeometry args={[2.42, 0.08, 0.66]} />
              <meshStandardMaterial color="#991b1b" roughness={0.55} />
            </mesh>
            {/* Raised rooftop clerestory window monitor */}
            <mesh position={[0, 1.44, 0]} castShadow>
              <boxGeometry args={[2.1, 0.24, 0.32]} />
              <meshStandardMaterial color="#475569" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.44, 0.165]}>
              <boxGeometry args={[1.95, 0.13, 0.02]} />
              <meshStandardMaterial
                color="#fde68a"
                emissive="#f59e0b"
                emissiveIntensity={0.45}
              />
            </mesh>
            {/* Industrial windows & dark steel roller loading bays */}
            {[-0.75, 0, 0.75].map((dx, i) => (
              <group key={i} position={[dx, 0, 0.6]}>
                <mesh position={[0, 0.32, 0]}>
                  <boxGeometry args={[0.42, 0.54, 0.04]} />
                  <meshStandardMaterial color="#1e293b" roughness={0.65} />
                </mesh>
                <mesh position={[0, 0.84, 0]}>
                  <boxGeometry args={[0.46, 0.2, 0.03]} />
                  <meshStandardMaterial
                    color="#7dd3fc"
                    metalness={0.55}
                    roughness={0.2}
                  />
                </mesh>
              </group>
            ))}
          </group>

          {/* 2 Tall Red-and-White Safety-Striped Smokestacks with Animated Plumes */}
          {[
            [1.68, 0.15],
            [1.68, 1.12],
          ].map(([sx, sz], idx) => (
            <group key={idx} position={[sx, 0.16, sz]}>
              {/* Concrete stack pedestal */}
              <mesh position={[0, 0.22, 0]} castShadow>
                <cylinderGeometry args={[0.24, 0.28, 0.44, 12]} />
                <meshStandardMaterial color="#64748b" roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.85, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.2, 3.3, 14]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.45} />
              </mesh>
              {/* Red safety bands */}
              <mesh position={[0, 2.35, 0]} castShadow>
                <cylinderGeometry args={[0.148, 0.158, 0.36, 14]} />
                <meshStandardMaterial color="#dc2626" roughness={0.42} />
              </mesh>
              <mesh position={[0, 3.0, 0]} castShadow>
                <cylinderGeometry args={[0.132, 0.142, 0.36, 14]} />
                <meshStandardMaterial color="#dc2626" roughness={0.42} />
              </mesh>
              {/* Aviation beacon rim */}
              <mesh position={[0, 3.52, 0]}>
                <torusGeometry args={[0.13, 0.025, 6, 12]} />
                <meshStandardMaterial
                  color="#ef4444"
                  emissive="#ef4444"
                  emissiveIntensity={1.2}
                />
              </mesh>
              {showWeather && (
                <SmokestackPlume
                  position={[0, 3.58, 0]}
                  color="#e2e8f0"
                  scale={1.2}
                />
              )}
            </group>
          ))}
        </group>
      )}

      {/* 2. PARQUE INDUSTRIAL RIBEREÑO: Detailed Sky-Blue Warehouses + 500 kV Lattice Tower */}
      {kind === 'industrial_park' && (
        <group>
          <mesh position={[-0.35, 0.06, 0.35]} receiveShadow>
            <boxGeometry args={[2.95, 0.12, 2.75]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {[
            [-0.92, -0.28],
            [0.32, -0.28],
            [-0.35, 0.92],
          ].map(([wx, wz], idx) => (
            <group key={idx} position={[wx, 0.12, wz]}>
              <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.08, 0.76, 0.88]} />
                <meshStandardMaterial
                  color="#f1f5f9"
                  map={corrugatedTex}
                  roughness={0.5}
                />
              </mesh>
              {/* Two-slope pitched sky-blue steel roof */}
              <mesh
                position={[0, 0.86, -0.24]}
                rotation={[0.32, 0, 0]}
                castShadow>
                <boxGeometry args={[1.14, 0.07, 0.5]} />
                <meshStandardMaterial color="#38bdf8" roughness={0.42} />
              </mesh>
              <mesh
                position={[0, 0.86, 0.24]}
                rotation={[-0.32, 0, 0]}
                castShadow>
                <boxGeometry args={[1.14, 0.07, 0.5]} />
                <meshStandardMaterial color="#0284c7" roughness={0.42} />
              </mesh>
              {/* Skylight strip */}
              <mesh position={[0, 0.95, 0]}>
                <boxGeometry args={[0.92, 0.04, 0.14]} />
                <meshStandardMaterial color="#e0f2fe" roughness={0.2} />
              </mesh>
              {/* Glazed office windows & loading dock shutter */}
              <mesh position={[-0.26, 0.45, 0.45]}>
                <boxGeometry args={[0.38, 0.22, 0.02]} />
                <meshStandardMaterial
                  color="#0ea5e9"
                  metalness={0.6}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0.25, 0.26, 0.45]}>
                <boxGeometry args={[0.34, 0.48, 0.03]} />
                <meshStandardMaterial color="#334155" roughness={0.65} />
              </mesh>
            </group>
          ))}

          {/* 500 kV High-Voltage Lattice Tower + Substation Transformers */}
          <group position={[0.78, 0.12, 0.95]}>
            {/* 4 Corner Steel Legs */}
            {[
              [-0.22, -0.22],
              [0.22, -0.22],
              [-0.22, 0.22],
              [0.22, 0.22],
            ].map(([lx, lz], i) => (
              <mesh
                key={i}
                position={[lx * 0.55, 1.45, lz * 0.55]}
                rotation={[lz * 0.38, 0, -lx * 0.38]}
                castShadow>
                <boxGeometry args={[0.055, 2.95, 0.055]} />
                <meshStandardMaterial
                  color="#cbd5e1"
                  metalness={0.75}
                  roughness={0.32}
                />
              </mesh>
            ))}
            {/* Horizontal Braces & 3 High-Voltage Cross-Arms with Insulators */}
            {[0.8, 1.45, 2.05, 2.55].map((hy, i) => (
              <mesh key={i} position={[0, hy, 0]} castShadow>
                <boxGeometry
                  args={[i >= 2 ? 1.45 - (i - 2) * 0.35 : 0.38 - i * 0.06, 0.06, 0.12]}
                />
                <meshStandardMaterial color="#94a3b8" metalness={0.78} />
              </mesh>
            ))}
            {[-0.64, 0.64].map((ix, i) => (
              <mesh key={i} position={[ix, 1.92, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 0.24, 6]} />
                <meshStandardMaterial color="#38bdf8" roughness={0.3} />
              </mesh>
            ))}
            {/* Substation transformer box */}
            <mesh position={[-0.45, 0.22, 0.22]} castShadow>
              <boxGeometry args={[0.36, 0.44, 0.3]} />
              <meshStandardMaterial color="#475569" metalness={0.5} />
            </mesh>
          </group>
        </group>
      )}

      {/* 3. TERMINAL PORTUARIA CEREALERA: 4 Ribbed White Silos + Headhouse + Yellow Gantry Port Cranes */}
      {kind === 'grain_port' && (
        <group>
          {/* Heavy reinforced concrete quay with safety edge & rubber fenders */}
          <mesh position={[0.68, 0.2, 0]} receiveShadow castShadow>
            <boxGeometry args={[3.2, 0.4, 1.72]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          <mesh position={[2.24, 0.41, 0]}>
            <boxGeometry args={[0.08, 0.03, 1.68]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          {[-0.6, 0, 0.6].map((fz, i) => (
            <mesh key={i} position={[2.29, 0.2, fz]}>
              <boxGeometry args={[0.08, 0.24, 0.18]} />
              <meshStandardMaterial color="#1e293b" roughness={0.9} />
            </mesh>
          ))}

          {/* Battery of 4 Tall White Cylindrical Silos with Conical Roofs & Rings */}
          {[-0.55, -0.1, 0.35, 0.8].map((sx, i) => (
            <group key={i} position={[sx, 0.4, -0.3]}>
              <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.21, 0.22, 2.4, 18]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.38} />
              </mesh>
              {/* Rib bands */}
              {[0.6, 1.2, 1.8].map((ry, ri) => (
                <mesh key={ri} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.218, 0.014, 6, 18]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
                </mesh>
              ))}
              <mesh position={[0, 2.52, 0]} castShadow>
                <coneGeometry args={[0.23, 0.26, 18]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.42} />
              </mesh>
            </group>
          ))}

          {/* Silo Headhouse Elevator Tower with Windows */}
          <group position={[-0.86, 0.4, -0.3]}>
            <mesh position={[0, 1.45, 0]} castShadow>
              <boxGeometry args={[0.34, 2.9, 0.36]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
            </mesh>
            <mesh position={[0, 2.55, 0.19]}>
              <boxGeometry args={[0.24, 0.22, 0.02]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.6} />
            </mesh>
          </group>

          {/* Elevated Yellow Steel Transfer Gallery Spanning Silos */}
          <mesh position={[0.1, 2.7, -0.3]} castShadow>
            <boxGeometry args={[1.95, 0.2, 0.26]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} />
          </mesh>

          {/* PRIMARY PORT GANTRY SHIP-LOADER CRANE (Reaching directly over Paraná) */}
          <group position={[1.42, 0.4, -0.18]}>
            {/* Portal A-frame legs */}
            {[
              [-0.24, -0.28],
              [0.24, -0.28],
              [-0.24, 0.28],
              [0.24, 0.28],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.85, lz]} castShadow>
                <boxGeometry args={[0.09, 1.7, 0.09]} />
                <meshStandardMaterial color="#facc15" roughness={0.42} />
              </mesh>
            ))}
            {/* Crane Crossbeam & Glazed Operator Cab */}
            <mesh position={[0, 1.68, 0]} castShadow>
              <boxGeometry args={[0.62, 0.18, 0.68]} />
              <meshStandardMaterial color="#eab308" roughness={0.42} />
            </mesh>
            <mesh position={[0.18, 1.92, 0.2]} castShadow>
              <boxGeometry args={[0.32, 0.28, 0.28]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
            <mesh position={[0.35, 1.93, 0.2]}>
              <boxGeometry args={[0.03, 0.16, 0.22]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.6} />
            </mesh>
            {/* Long Ship-Loading Lattice Boom + Counterweight + Telescoping Spout */}
            <mesh
              position={[0.72, 1.92, 0]}
              rotation={[0, 0, 0.16]}
              castShadow>
              <boxGeometry args={[2.15, 0.16, 0.22]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} />
            </mesh>
            {/* Steel support cables from tower apex */}
            <mesh position={[0, 2.25, 0]} castShadow>
              <boxGeometry args={[0.16, 0.95, 0.56]} />
              <meshStandardMaterial color="#eab308" />
            </mesh>
            {/* Telescoping grain spout lowering to ships */}
            <mesh position={[1.55, 1.32, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.11, 1.35, 10]} />
              <meshStandardMaterial color="#475569" metalness={0.65} />
            </mesh>
          </group>

          {/* SECONDARY HARBOR PORTAL JIB CRANE + Containers on South Apron */}
          <group position={[1.38, 0.4, 0.52]}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.24, 0.84, 8]} />
              <meshStandardMaterial color="#0284c7" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.96, 0]} castShadow>
              <boxGeometry args={[0.32, 0.26, 0.32]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} />
            </mesh>
            <mesh
              position={[0.45, 1.38, 0.08]}
              rotation={[0, -0.2, 0.58]}
              castShadow>
              <boxGeometry args={[1.25, 0.1, 0.12]} />
              <meshStandardMaterial color="#eab308" roughness={0.45} />
            </mesh>
            <mesh position={[0.92, 1.05, 0.14]}>
              <cylinderGeometry args={[0.015, 0.015, 0.82, 6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          </group>

          {/* Quay Containers */}
          <mesh position={[-0.2, 0.58, 0.52]} castShadow>
            <boxGeometry args={[0.58, 0.34, 0.28]} />
            <meshStandardMaterial color="#0284c7" roughness={0.48} />
          </mesh>
          <mesh position={[0.42, 0.58, 0.52]} castShadow>
            <boxGeometry args={[0.58, 0.34, 0.28]} />
            <meshStandardMaterial color="#dc2626" roughness={0.48} />
          </mesh>
        </group>
      )}

      {/* 4. PLANTA MADERERA DEL LITORAL: Corrugated Hall + White Stack + Smoke + Eucalyptus Logs */}
      {kind === 'wood_plant' && (
        <group>
          <mesh position={[0.52, 0.06, 0]} receiveShadow>
            <boxGeometry args={[2.75, 0.12, 1.52]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.88} />
          </mesh>
          {/* Corrugated steel hall with gabled roof & windows */}
          <group position={[0.06, 0.12, 0]}>
            <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.48, 0.88, 1.08]} />
              <meshStandardMaterial
                color="#dbe4ee"
                map={corrugatedTex}
                metalness={0.3}
                roughness={0.48}
              />
            </mesh>
            <mesh position={[0, 1.0, -0.28]} rotation={[0.35, 0, 0]} castShadow>
              <boxGeometry args={[1.54, 0.07, 0.6]} />
              <meshStandardMaterial color="#64748b" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.0, 0.28]} rotation={[-0.35, 0, 0]} castShadow>
              <boxGeometry args={[1.54, 0.07, 0.6]} />
              <meshStandardMaterial color="#475569" roughness={0.5} />
            </mesh>
            {/* Windows & bay doors */}
            <mesh position={[-0.32, 0.56, 0.55]}>
              <boxGeometry args={[0.56, 0.22, 0.02]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.5} />
            </mesh>
            <mesh position={[0.36, 0.32, 0.55]}>
              <boxGeometry args={[0.42, 0.62, 0.03]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          </group>
          {/* Wood-chip silo & tall white smokestack */}
          <mesh position={[-0.7, 0.52, 0.32]} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 0.84, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.55} />
          </mesh>
          <mesh position={[-0.68, 1.48, -0.36]} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 2.75, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.38} />
          </mesh>
          <mesh position={[-0.68, 2.52, -0.36]}>
            <cylinderGeometry args={[0.11, 0.12, 0.22, 12]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          {showWeather && (
            <SmokestackPlume
              position={[-0.68, 2.9, -0.36]}
              color="#f1f5f9"
              scale={0.95}
            />
          )}
          {/* Ordered Eucalyptus Log Stacks */}
          {[0.96, 1.32, 1.66].map((lx, idx) => (
            <group key={idx} position={[lx, 0.12, 0.08]}>
              {[0, 0.16].map((ox, oi) => (
                <mesh
                  key={oi}
                  position={[ox, 0.1, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  castShadow>
                  <cylinderGeometry args={[0.08, 0.08, 0.96, 8]} />
                  <meshStandardMaterial
                    color={oi === 0 ? '#8b5a2b' : '#7a4b24'}
                    roughness={0.9}
                  />
                </mesh>
              ))}
              <mesh
                position={[0.08, 0.23, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow>
                <cylinderGeometry args={[0.08, 0.08, 0.96, 8]} />
                <meshStandardMaterial color="#a16c3b" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 5. HOSPITAL REGIONAL CENTRAL: Crisp L-Shaped Windows + Bold Red Cross + Helipad + Ambulance Bay */}
      {kind === 'hospital' && (
        <group>
          {/* Clean clinical courtyard base */}
          <mesh position={[0, 0.05, 0.05]} receiveShadow>
            <boxGeometry args={[1.5, 0.1, 1.45]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          {/* Main North Clinical Wing */}
          <mesh position={[-0.08, 0.56, -0.2]} castShadow receiveShadow>
            <boxGeometry args={[1.22, 0.94, 0.58]} />
            <meshStandardMaterial
              color="#ffffff"
              map={windowFacadeTex}
              roughness={0.38}
            />
          </mesh>
          {/* West Wing forming authentic L-shape */}
          <mesh position={[-0.4, 0.5, 0.26]} castShadow receiveShadow>
            <boxGeometry args={[0.58, 0.82, 0.66]} />
            <meshStandardMaterial
              color="#f8fafc"
              map={windowFacadeTex}
              roughness={0.38}
            />
          </mesh>
          {/* Crisp Roof Parapet Trim */}
          <mesh position={[-0.08, 1.05, -0.2]} castShadow>
            <boxGeometry args={[1.26, 0.07, 0.62]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
          </mesh>
          <mesh position={[-0.4, 0.93, 0.26]} castShadow>
            <boxGeometry args={[0.62, 0.06, 0.7]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
          </mesh>

          {/* BOLD HIGH-CONTRAST RED CROSS ON ROOFTOP HELIPAD */}
          <mesh position={[-0.08, 1.1, -0.2]} receiveShadow>
            <cylinderGeometry args={[0.27, 0.28, 0.03, 24]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
          <mesh position={[-0.08, 1.125, -0.2]}>
            <boxGeometry args={[0.38, 0.035, 0.12]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={0.35}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[-0.08, 1.125, -0.2]}>
            <boxGeometry args={[0.12, 0.035, 0.38]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={0.35}
              roughness={0.3}
            />
          </mesh>

          {/* Front Facade Illuminated Red Emergency Cross Sign */}
          <mesh position={[0.28, 0.82, 0.11]}>
            <boxGeometry args={[0.26, 0.26, 0.04]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.28, 0.82, 0.135]}>
            <boxGeometry args={[0.18, 0.055, 0.02]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={0.6}
            />
          </mesh>
          <mesh position={[0.28, 0.82, 0.135]}>
            <boxGeometry args={[0.055, 0.18, 0.02]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={0.6}
            />
          </mesh>

          {/* Sky-Blue Covered Ambulance Bay + Parked Miniature Ambulance */}
          <group position={[0.32, 0.1, 0.36]}>
            <mesh position={[0, 0.32, 0]} castShadow>
              <boxGeometry args={[0.58, 0.07, 0.48]} />
              <meshStandardMaterial color="#0ea5e9" roughness={0.38} />
            </mesh>
            {[
              [-0.25, -0.2],
              [0.25, -0.2],
              [-0.25, 0.2],
              [0.25, 0.2],
            ].map(([px, pz], i) => (
              <mesh key={i} position={[px, 0.16, pz]}>
                <cylinderGeometry args={[0.02, 0.02, 0.32, 6]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
            ))}
            {/* Parked Ambulance */}
            <mesh position={[0, 0.11, 0]} castShadow>
              <boxGeometry args={[0.2, 0.16, 0.36]} />
              <meshStandardMaterial color="#ffffff" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.11, 0]}>
              <boxGeometry args={[0.21, 0.04, 0.37]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <mesh position={[0, 0.2, -0.08]}>
              <boxGeometry args={[0.1, 0.03, 0.05]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#38bdf8"
                emissiveIntensity={1.5}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* 5b. PALACIO MUNICIPAL: Neoclassical Facade, Columns, Windows & Clock Tower */}
      {kind === 'city_hall' && (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1.45, 0.12, 1.25]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.28, 0.78, 0.92]} />
            <meshStandardMaterial
              color="#fef3c7"
              map={windowFacadeTex}
              roughness={0.55}
            />
          </mesh>
          {/* Front entrance portico columns */}
          {[-0.28, -0.1, 0.1, 0.28].map((cx, i) => (
            <mesh key={i} position={[cx, 0.38, 0.52]} castShadow>
              <cylinderGeometry args={[0.032, 0.038, 0.54, 8]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 0.68, 0.52]} castShadow>
            <boxGeometry args={[0.74, 0.1, 0.22]} />
            <meshStandardMaterial color="#fde68a" roughness={0.55} />
          </mesh>
          {/* Slate mansard cornice */}
          <mesh position={[0, 0.96, 0]} castShadow>
            <boxGeometry args={[1.34, 0.16, 0.98]} />
            <meshStandardMaterial color="#334155" roughness={0.52} />
          </mesh>
          {/* Central Clock Tower with bright clock face */}
          <mesh position={[0, 1.32, -0.08]} castShadow>
            <boxGeometry args={[0.42, 0.68, 0.42]} />
            <meshStandardMaterial color="#fde68a" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.4, 0.14]}>
            <circleGeometry args={[0.12, 16]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0, 1.84, -0.08]} castShadow>
            <coneGeometry args={[0.31, 0.42, 4]} />
            <meshStandardMaterial color="#0284c7" roughness={0.4} />
          </mesh>
          {/* Flagpole */}
          <mesh position={[0.52, 0.72, 0.54]} castShadow>
            <cylinderGeometry args={[0.02, 0.025, 1.32, 6]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.65} />
          </mesh>
          <mesh position={[0.66, 1.24, 0.54]}>
            <boxGeometry args={[0.28, 0.17, 0.02]} />
            <meshStandardMaterial color="#38bdf8" />
          </mesh>
        </group>
      )}

      {/* 6. FRIGORÍFICO PAMPEANO + BIOENERGÍA: Refrigerated Bays + Bright Glowing Green Megabiodigester Dome */}
      {kind === 'meat_biogas' && (
        <group>
          <mesh position={[0.45, 0.06, -0.25]} receiveShadow>
            <boxGeometry args={[2.95, 0.12, 2.55]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          {/* White Refrigerated Processing Plant with Signature Royal-Blue Band */}
          <group position={[0.02, 0.12, 0.18]}>
            <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.62, 0.92, 1.12]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[1.65, 0.15, 1.15]} />
              <meshStandardMaterial color="#1d4ed8" roughness={0.35} />
            </mesh>
            {/* Glazed office windows */}
            <mesh position={[-0.45, 0.44, 0.57]}>
              <boxGeometry args={[0.56, 0.22, 0.02]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.55} />
            </mesh>
            {/* 3 Refrigerated Loading Bays with Roll-up Doors & Bumpers */}
            {[0.12, 0.42, 0.68].map((bx, i) => (
              <mesh key={i} position={[bx, 0.25, 0.57]}>
                <boxGeometry args={[0.22, 0.46, 0.04]} />
                <meshStandardMaterial color="#1e293b" roughness={0.65} />
              </mesh>
            ))}
            {/* Rooftop refrigeration chiller condensers */}
            {[-0.45, 0, 0.45].map((cx, i) => (
              <mesh key={i} position={[cx, 1.0, -0.15]} castShadow>
                <boxGeometry args={[0.32, 0.18, 0.44]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.55} />
              </mesh>
            ))}
          </group>

          {/* ICONIC BRIGHT GREEN MEGABIODIGESTER DOME + Tension Ribs + Biogas Pipe */}
          <group position={[1.18, 0.12, -0.68]}>
            {/* Concrete ribbed cylindrical digester tank */}
            <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.64, 0.68, 0.8, 22]} />
              <meshStandardMaterial color="#475569" roughness={0.62} />
            </mesh>
            <mesh position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.65, 0.035, 8, 24]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.6} />
            </mesh>
            {/* Vibrant Bright Green Membrane Dome with Subtle Bioenergy Glow */}
            <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
              <sphereGeometry
                args={[0.63, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
              <meshStandardMaterial
                color="#22c55e"
                emissive="#16a34a"
                emissiveIntensity={0.42}
                roughness={0.28}
                metalness={0.12}
              />
            </mesh>
            {/* Secondary gas-storage dome beside main digester */}
            <group position={[-0.92, 0, -0.22]}>
              <mesh position={[0, 0.24, 0]} castShadow>
                <cylinderGeometry args={[0.34, 0.36, 0.48, 16]} />
                <meshStandardMaterial color="#64748b" roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.48, 0]} castShadow>
                <sphereGeometry
                  args={[0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
                />
                <meshStandardMaterial
                  color="#4ade80"
                  emissive="#15803d"
                  emissiveIntensity={0.32}
                  roughness={0.3}
                />
              </mesh>
            </group>
            {/* Yellow Biogas Pipeline + Cogeneration Power Container */}
            <mesh position={[-0.45, 0.42, 0.5]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.95, 8]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} />
            </mesh>
            <mesh position={[0.12, 0.24, 0.88]} castShadow>
              <boxGeometry args={[0.62, 0.48, 0.36]} />
              <meshStandardMaterial color="#15803d" roughness={0.5} />
            </mesh>
          </group>
        </group>
      )}

      {/* 7. COOPERATIVA AGRARIA CENTRAL: 3 Metallic Conical Silos + Noria + Green Warehouse */}
      {kind === 'coop_silos' && (
        <group>
          <mesh position={[-0.36, 0.05, 0]} receiveShadow>
            <boxGeometry args={[2.55, 0.1, 1.42]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.88} />
          </mesh>
          {[-1.12, -0.6, -0.08].map((sx, idx) => (
            <group key={idx} position={[sx, 0.1, -0.16]}>
              <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.23, 0.23, 1.36, 18]} />
                <meshStandardMaterial
                  color="#d8e1eb"
                  map={corrugatedTex}
                  metalness={0.72}
                  roughness={0.26}
                />
              </mesh>
              <mesh position={[0, 1.54, 0]} castShadow>
                <coneGeometry args={[0.26, 0.38, 18]} />
                <meshStandardMaterial
                  color="#e2e8f0"
                  metalness={0.78}
                  roughness={0.22}
                />
              </mesh>
            </group>
          ))}
          {/* Overhead galvanized transfer bridge + grain elevator leg */}
          <mesh position={[-0.6, 1.72, -0.16]} castShadow>
            <boxGeometry args={[1.35, 0.12, 0.16]} />
            <meshStandardMaterial color="#facc15" roughness={0.45} />
          </mesh>
          <mesh position={[-0.6, 1.18, 0.28]} castShadow>
            <boxGeometry args={[0.22, 2.18, 0.22]} />
            <meshStandardMaterial color="#64748b" metalness={0.62} />
          </mesh>
          {/* Green-roofed warehouse with pitched roof */}
          <group position={[0.48, 0.1, 0.04]}>
            <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.82, 0.76, 0.96]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.86, -0.25]} rotation={[0.32, 0, 0]} castShadow>
              <boxGeometry args={[0.88, 0.07, 0.54]} />
              <meshStandardMaterial color="#15803d" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.86, 0.25]} rotation={[-0.32, 0, 0]} castShadow>
              <boxGeometry args={[0.88, 0.07, 0.54]} />
              <meshStandardMaterial color="#166534" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.26, 0.49]}>
              <boxGeometry args={[0.38, 0.48, 0.03]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          </group>
        </group>
      )}

      {/* 8. ESTACIONES FERROVIARIAS HISTÓRICAS (English Brick, Glazed Windows, Terracotta Roof) */}
      {kind === 'rail_station' && (
        <group>
          {/* Raised stone-trimmed platform */}
          <mesh position={[0, 0.12, 0.2]} receiveShadow castShadow>
            <boxGeometry args={[1.45, 0.24, 1.12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.245, 0.72]}>
            <boxGeometry args={[1.45, 0.02, 0.06]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          {/* Brick station house */}
          <mesh position={[0, 0.58, -0.06]} castShadow receiveShadow>
            <boxGeometry args={[1.18, 0.72, 0.62]} />
            <meshStandardMaterial
              color="#c86848"
              map={brickTex}
              roughness={0.78}
            />
          </mesh>
          {/* Arched dark windows with cream stone sills */}
          {[-0.36, 0, 0.36].map((wx, i) => (
            <group key={i} position={[wx, 0.58, 0.26]}>
              <mesh>
                <boxGeometry args={[0.18, 0.28, 0.03]} />
                <meshStandardMaterial color="#1e3a5f" metalness={0.45} />
              </mesh>
              <mesh position={[0, -0.15, 0.01]}>
                <boxGeometry args={[0.22, 0.04, 0.04]} />
                <meshStandardMaterial color="#f5f5f4" />
              </mesh>
            </group>
          ))}
          {/* Detailed sloped red terracotta tile roof */}
          <mesh
            position={[0, 1.06, -0.24]}
            rotation={[0.45, 0, 0]}
            castShadow>
            <boxGeometry args={[1.3, 0.08, 0.48]} />
            <meshStandardMaterial map={roofTileTex} roughness={0.68} />
          </mesh>
          <mesh
            position={[0, 1.06, 0.12]}
            rotation={[-0.45, 0, 0]}
            castShadow>
            <boxGeometry args={[1.3, 0.08, 0.48]} />
            <meshStandardMaterial map={roofTileTex} roughness={0.68} />
          </mesh>
          {/* Platform canopy with columns */}
          <mesh position={[0, 0.68, 0.42]} rotation={[0.16, 0, 0]} castShadow>
            <boxGeometry args={[1.24, 0.05, 0.42]} />
            <meshStandardMaterial color="#334155" roughness={0.55} />
          </mesh>
          {[-0.48, 0.48].map((px, i) => (
            <mesh key={i} position={[px, 0.44, 0.56]} castShadow>
              <cylinderGeometry args={[0.022, 0.025, 0.42, 6]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          ))}
        </group>
      )}

      {/* 9. ESCUELAS RURALES Y PARAJES */}
      {kind === 'rural_school' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.32, 0.08, 1.24]} />
            <meshStandardMaterial color="#a3b18a" roughness={0.9} />
          </mesh>
          {/* White schoolhouse with windows, door & pitched red roof */}
          <group position={[-0.16, 0.08, 0.02]}>
            <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.84, 0.68, 0.62]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.62} />
            </mesh>
            {[-0.24, 0.24].map((wx, i) => (
              <mesh key={i} position={[wx, 0.38, 0.32]}>
                <boxGeometry args={[0.16, 0.22, 0.02]} />
                <meshStandardMaterial color="#38bdf8" metalness={0.45} />
              </mesh>
            ))}
            <mesh position={[0, 0.22, 0.32]}>
              <boxGeometry args={[0.16, 0.38, 0.03]} />
              <meshStandardMaterial color="#78350f" />
            </mesh>
            <mesh position={[0, 0.78, -0.18]} rotation={[0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.92, 0.07, 0.44]} />
              <meshStandardMaterial map={roofTileTex} roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.78, 0.18]} rotation={[-0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.92, 0.07, 0.44]} />
              <meshStandardMaterial map={roofTileTex} roughness={0.65} />
            </mesh>
          </group>
          {/* Flagpole */}
          <mesh position={[0.42, 0.56, 0.28]} castShadow>
            <cylinderGeometry args={[0.02, 0.025, 1.08, 6]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0.53, 0.98, 0.28]}>
            <boxGeometry args={[0.22, 0.13, 0.02]} />
            <meshStandardMaterial color="#38bdf8" />
          </mesh>
          <SculptedTree position={[0.4, 0.08, -0.32]} scale={1.1} />
        </group>
      )}

      {/* 9b. BARRANCA HISTÓRICA PASO EL TONELERO */}
      {kind === 'tonelero_mirador' && (
        <group>
          {/* Stone parapet bastion & wooden viewing deck */}
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.66, 0.78, 0.44, 10]} />
            <meshStandardMaterial color="#78716c" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.45, 0]} receiveShadow>
            <cylinderGeometry args={[0.58, 0.58, 0.04, 10]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.8} />
          </mesh>
          {/* Historic obelisk & commemorative plaque */}
          <mesh position={[0, 1.0, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.17, 1.08, 4]} />
            <meshStandardMaterial color="#f5f5f4" roughness={0.58} />
          </mesh>
          <SculptedTree
            position={[-0.56, 0, 0.36]}
            scale={1.15}
            baseColor="#245832"
            topColor="#458e49"
          />
          <SculptedTree
            position={[0.54, 0, -0.34]}
            scale={1.08}
            baseColor="#2b6436"
            topColor="#4e9a50"
          />
        </group>
      )}

      {/* 10. COOSPRAL: Water Treatment Clarifiers, Elevated Municipal Tank & Solar Control House */}
      {kind === 'coospral_water' && (
        <group>
          {/* Clean hydraulic plant concrete apron */}
          <mesh position={[0.04, 0.06, 0.04]} receiveShadow castShadow>
            <boxGeometry args={[2.15, 0.12, 1.85]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          {/* Twin Circular Water Treatment Clarifier Basins with Skimmer Bridges */}
          {[
            [-0.48, 0.36],
            [0.34, 0.36],
          ].map(([cx, cz], i) => (
            <group key={i} position={[cx, 0.12, cz]}>
              {/* Concrete basin rim */}
              <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.38, 0.41, 0.36, 22]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.78} />
              </mesh>
              {/* Clean treated water mirror */}
              <mesh position={[0, 0.34, 0]}>
                <cylinderGeometry args={[0.33, 0.33, 0.03, 22]} />
                <meshStandardMaterial
                  color="#0ea5e9"
                  emissive="#0284c7"
                  emissiveIntensity={0.28}
                  roughness={0.18}
                  metalness={0.35}
                />
              </mesh>
              {/* Central clarifier hub & rotating steel skimmer walkway */}
              <mesh position={[0, 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.07, 0.16, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.6} />
              </mesh>
              <mesh
                position={[0.14, 0.41, 0]}
                rotation={[0, i === 0 ? 0.35 : -0.5, 0]}
                castShadow>
                <boxGeometry args={[0.34, 0.04, 0.07]} />
                <meshStandardMaterial color="#f8fafc" metalness={0.5} />
              </mesh>
            </group>
          ))}

          {/* Control & Pumping Building with Tilted Solar Roof Panels */}
          <group position={[-0.38, 0.12, -0.44]}>
            <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.08, 0.64, 0.68]} />
              <meshStandardMaterial
                color="#f8fafc"
                map={windowFacadeTex}
                roughness={0.42}
              />
            </mesh>
            {/* Cyan COOSPRAL architectural trim band */}
            <mesh position={[0, 0.54, 0]}>
              <boxGeometry args={[1.11, 0.09, 0.71]} />
              <meshStandardMaterial color="#0284c7" roughness={0.35} />
            </mesh>
            {/* Rooftop Solar Photovoltaic Array */}
            {[-0.28, 0.24].map((sx, si) => (
              <group key={si} position={[sx, 0.72, 0]}>
                <mesh rotation={[-0.32, 0, 0]} castShadow>
                  <boxGeometry args={[0.42, 0.04, 0.52]} />
                  <meshStandardMaterial
                    color="#0f172a"
                    metalness={0.82}
                    roughness={0.16}
                  />
                </mesh>
                <mesh position={[0, 0.015, 0]} rotation={[-0.32, 0, 0]}>
                  <boxGeometry args={[0.44, 0.015, 0.54]} />
                  <meshStandardMaterial color="#38bdf8" wireframe />
                </mesh>
              </group>
            ))}
          </group>

          {/* Elevated Municipal Water Tower Tank */}
          <group position={[0.64, 0.12, -0.4]}>
            {/* Reinforced pedestal & tapered column */}
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.28, 0.28, 14]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.78, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.18, 1.08, 14]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
            </mesh>
            {/* Elevated cylindrical water reservoir with sky-blue COOSPRAL stripe */}
            <mesh position={[0, 1.56, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.38, 0.34, 0.56, 18]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.58, 0]}>
              <cylinderGeometry args={[0.39, 0.37, 0.14, 18]} />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive="#0284c7"
                emissiveIntensity={0.25}
                roughness={0.3}
              />
            </mesh>
            {/* Conical tank roof + telemetry antenna */}
            <mesh position={[0, 1.96, 0]} castShadow>
              <coneGeometry args={[0.4, 0.24, 18]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
            </mesh>
            <mesh position={[0, 2.22, 0]}>
              <cylinderGeometry args={[0.015, 0.02, 0.32, 6]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.7} />
            </mesh>
            <mesh position={[0, 2.4, 0]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#38bdf8"
                emissiveIntensity={1.6}
              />
            </mesh>
          </group>

          {/* Connecting Azure Process Pipeline between Clarifiers and Tower */}
          <mesh position={[0.48, 0.26, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.72, 8]} />
            <meshStandardMaterial color="#0284c7" metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
      )}
    </group>
  );
});

// ============================================================================
// 8 HIGH-DEFINITION PLAYER-BUILDABLE MODELS (Resting strictly at Y = 0)
// ============================================================================

export const BuildableModel = React.memo(function BuildableModel({
  kind,
  position,
  isBridge = false,
  ghost = false,
  ghostStatus = 'conforme',
}: {
  kind: BuildableKind;
  position: [number, number, number];
  isBridge?: boolean;
  ghost?: boolean;
  ghostStatus?: CoutCompliance;
}) {
  const {roofTileTex, corrugatedTex, windowFacadeTex} = useDioramaTextures();

  const ghostEmissive =
    ghostStatus === 'conforme'
      ? '#10b981'
      : ghostStatus === 'excepcion'
        ? '#f59e0b'
        : '#ef4444';

  const ghostMat = ghost
    ? {
        transparent: true,
        opacity: 0.62,
        emissive: ghostEmissive,
        emissiveIntensity: 0.5,
      }
    : {};

  return (
    <group position={position} scale={0.85}>
      {/* 1. LOTEO RESIDENCIAL: 2 Suburban Houses with Terracotta Roofs, Windows, Yard & Tree */}
      {kind === 'residential' && (
        <group>
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <boxGeometry args={[1.32, 0.06, 1.32]} />
            <meshStandardMaterial color="#84a957" roughness={0.9} {...ghostMat} />
          </mesh>
          {[
            [-0.28, -0.24, '#fef3c7'],
            [0.26, 0.24, '#f8fafc'],
          ].map(([hx, hz, wallColor], i) => (
            <group key={i} position={[hx as number, 0.06, hz as number]}>
              <mesh position={[0, 0.24, 0]} castShadow={!ghost} receiveShadow>
                <boxGeometry args={[0.56, 0.48, 0.48]} />
                <meshStandardMaterial
                  color={wallColor as string}
                  roughness={0.7}
                  {...ghostMat}
                />
              </mesh>
              {/* Windows & front door */}
              <mesh position={[-0.14, 0.28, 0.248]}>
                <boxGeometry args={[0.14, 0.16, 0.02]} />
                <meshStandardMaterial color="#38bdf8" metalness={0.4} {...ghostMat} />
              </mesh>
              <mesh position={[0.12, 0.18, 0.248]}>
                <boxGeometry args={[0.12, 0.28, 0.02]} />
                <meshStandardMaterial color="#78350f" {...ghostMat} />
              </mesh>
              {/* Two-slope pitched terracotta roof */}
              <mesh
                position={[0, 0.57, -0.14]}
                rotation={[0.48, 0, 0]}
                castShadow={!ghost}>
                <boxGeometry args={[0.64, 0.06, 0.34]} />
                <meshStandardMaterial map={roofTileTex} roughness={0.68} {...ghostMat} />
              </mesh>
              <mesh
                position={[0, 0.57, 0.14]}
                rotation={[-0.48, 0, 0]}
                castShadow={!ghost}>
                <boxGeometry args={[0.64, 0.06, 0.34]} />
                <meshStandardMaterial map={roofTileTex} roughness={0.68} {...ghostMat} />
              </mesh>
            </group>
          ))}
          <SculptedTree
            position={[0.34, 0.06, -0.3]}
            scale={0.78}
            ghost={ghost}
            ghostMat={ghostMat}
          />
        </group>
      )}

      {/* 2. CORREDOR COMERCIAL: Modern 2-Story Shopfronts, Windows, Awning & Glowing Sign */}
      {kind === 'commercial' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.34, 0.08, 1.34]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.5, 0]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[1.1, 0.88, 0.94]} />
            <meshStandardMaterial
              color="#f1f5f9"
              map={windowFacadeTex}
              roughness={0.45}
              {...ghostMat}
            />
          </mesh>
          {/* Roof parapet & AC unit */}
          <mesh position={[0, 0.96, 0]} castShadow={!ghost}>
            <boxGeometry args={[1.14, 0.08, 0.98]} />
            <meshStandardMaterial color="#334155" roughness={0.5} {...ghostMat} />
          </mesh>
          <mesh position={[-0.25, 1.06, -0.15]} castShadow={!ghost}>
            <boxGeometry args={[0.26, 0.14, 0.24]} />
            <meshStandardMaterial color="#94a3b8" {...ghostMat} />
          </mesh>
          {/* Ground storefront glass + striped awning + glowing fascia */}
          <mesh position={[0, 0.28, 0.48]}>
            <boxGeometry args={[0.92, 0.36, 0.04]} />
            <meshStandardMaterial
              color="#38bdf8"
              metalness={0.5}
              roughness={0.18}
              {...ghostMat}
            />
          </mesh>
          <mesh
            position={[0, 0.5, 0.56]}
            rotation={[0.32, 0, 0]}
            castShadow={!ghost}>
            <boxGeometry args={[0.98, 0.06, 0.24]} />
            <meshStandardMaterial color="#0284c7" roughness={0.45} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.78, 0.49]}>
            <boxGeometry args={[0.82, 0.15, 0.05]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
              emissiveIntensity={0.4}
              {...ghostMat}
            />
          </mesh>
        </group>
      )}

      {/* 3A. IND. CAT. 1 — LIVIANA (NCA BAJO): Clean light-blue & steel-grey modern hall, NO chimney */}
      {kind === 'ind_cat1' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.32, 0.08, 1.32]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} {...ghostMat} />
          </mesh>
          {/* Main light-grey modern warehouse body */}
          <mesh position={[0, 0.38, -0.04]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[1.08, 0.6, 0.92]} />
            <meshStandardMaterial
              color="#e2e8f0"
              map={corrugatedTex}
              roughness={0.45}
              {...ghostMat}
            />
          </mesh>
          {/* Sky-blue low-pitched contemporary roof + glazed skylight ridge */}
          <mesh position={[0, 0.74, -0.26]} rotation={[0.24, 0, 0]} castShadow={!ghost}>
            <boxGeometry args={[1.14, 0.06, 0.52]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.38} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.74, 0.18]} rotation={[-0.24, 0, 0]} castShadow={!ghost}>
            <boxGeometry args={[1.14, 0.06, 0.52]} />
            <meshStandardMaterial color="#7dd3fc" roughness={0.38} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.82, -0.04]}>
            <boxGeometry args={[0.88, 0.05, 0.14]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.2} {...ghostMat} />
          </mesh>
          {/* Clean glass office band & loading shutter */}
          <mesh position={[-0.24, 0.44, 0.43]}>
            <boxGeometry args={[0.46, 0.22, 0.025]} />
            <meshStandardMaterial
              color="#0ea5e9"
              metalness={0.55}
              roughness={0.2}
              {...ghostMat}
            />
          </mesh>
          <mesh position={[0.28, 0.26, 0.43]}>
            <boxGeometry args={[0.34, 0.42, 0.03]} />
            <meshStandardMaterial color="#475569" roughness={0.6} {...ghostMat} />
          </mesh>
          {/* Accent cyan-blue trim stripe */}
          <mesh position={[0, 0.62, 0.43]}>
            <boxGeometry args={[1.08, 0.06, 0.02]} />
            <meshStandardMaterial color="#38bdf8" {...ghostMat} />
          </mesh>
        </group>
      )}

      {/* 3B. IND. CAT. 2 — MEDIANA (NCA MEDIO): Corrugated warehouse with 1 chimney */}
      {kind === 'ind_cat2' && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.32, 0.1, 1.32]} />
            <meshStandardMaterial color="#64748b" roughness={0.9} {...ghostMat} />
          </mesh>
          <mesh position={[-0.08, 0.39, 0]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[0.96, 0.58, 0.96]} />
            <meshStandardMaterial
              color="#dbe4ee"
              map={corrugatedTex}
              roughness={0.5}
              {...ghostMat}
            />
          </mesh>
          <mesh
            position={[-0.08, 0.68, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow={!ghost}>
            <cylinderGeometry
              args={[0.48, 0.48, 0.96, 14, 1, false, 0, Math.PI]}
            />
            <meshStandardMaterial color="#f59e0b" roughness={0.45} {...ghostMat} />
          </mesh>
          <mesh position={[-0.08, 0.29, 0.49]}>
            <boxGeometry args={[0.44, 0.44, 0.04]} />
            <meshStandardMaterial color="#1e293b" {...ghostMat} />
          </mesh>
          {/* Single tall industrial smokestack */}
          <mesh position={[0.48, 0.78, -0.35]} castShadow={!ghost}>
            <cylinderGeometry args={[0.07, 0.1, 1.42, 10]} />
            <meshStandardMaterial color="#475569" metalness={0.65} {...ghostMat} />
          </mesh>
          <mesh position={[0.48, 1.36, -0.35]}>
            <cylinderGeometry args={[0.078, 0.082, 0.16, 10]} />
            <meshStandardMaterial color="#f59e0b" {...ghostMat} />
          </mesh>
        </group>
      )}

      {/* 3C. IND. CAT. 3 — PESADA (NCA ALTO): Large dark-red & graphite plant, 2 smokestacks & cylindrical tank */}
      {kind === 'ind_cat3' && (
        <group>
          {/* Reinforced concrete heavy base */}
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1.38, 0.12, 1.38]} />
            <meshStandardMaterial color="#475569" roughness={0.9} {...ghostMat} />
          </mesh>
          {/* Main heavy graphite-and-dark-red plant hall */}
          <mesh position={[-0.14, 0.48, 0.12]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[1.02, 0.74, 0.96]} />
            <meshStandardMaterial
              color="#7f1d1d"
              map={corrugatedTex}
              roughness={0.55}
              {...ghostMat}
            />
          </mesh>
          {/* Graphite steel roof & raised clerestory monitor */}
          <mesh position={[-0.14, 0.9, 0.12]} castShadow={!ghost}>
            <boxGeometry args={[1.08, 0.1, 1.02]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} {...ghostMat} />
          </mesh>
          <mesh position={[-0.14, 1.04, 0.12]} castShadow={!ghost}>
            <boxGeometry args={[0.84, 0.18, 0.34]} />
            <meshStandardMaterial color="#334155" roughness={0.48} {...ghostMat} />
          </mesh>
          <mesh position={[-0.14, 1.04, 0.295]}>
            <boxGeometry args={[0.74, 0.08, 0.02]} />
            <meshStandardMaterial
              color="#fb923c"
              emissive="#f97316"
              emissiveIntensity={0.6}
              {...ghostMat}
            />
          </mesh>
          {/* Dark steel heavy loading bay doors */}
          <mesh position={[-0.32, 0.32, 0.61]}>
            <boxGeometry args={[0.32, 0.48, 0.04]} />
            <meshStandardMaterial color="#0f172a" {...ghostMat} />
          </mesh>
          <mesh position={[0.08, 0.32, 0.61]}>
            <boxGeometry args={[0.32, 0.48, 0.04]} />
            <meshStandardMaterial color="#0f172a" {...ghostMat} />
          </mesh>
          {/* Large Cylindrical Storage Tank + Feed Pipe */}
          <group position={[0.45, 0.12, 0.24]}>
            <mesh position={[0, 0.42, 0]} castShadow={!ghost} receiveShadow>
              <cylinderGeometry args={[0.24, 0.25, 0.84, 16]} />
              <meshStandardMaterial
                color="#94a3b8"
                metalness={0.68}
                roughness={0.32}
                {...ghostMat}
              />
            </mesh>
            <mesh position={[0, 0.86, 0]} castShadow={!ghost}>
              <sphereGeometry
                args={[0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
              <meshStandardMaterial
                color="#cbd5e1"
                metalness={0.72}
                roughness={0.28}
                {...ghostMat}
              />
            </mesh>
            <mesh position={[-0.2, 0.54, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.035, 0.035, 0.24, 8]} />
              <meshStandardMaterial color="#facc15" {...ghostMat} />
            </mesh>
          </group>
          {/* 2 Tall Safety-Striped Heavy Smokestacks */}
          {[
            [0.48, -0.44],
            [0.14, -0.48],
          ].map(([sx, sz], i) => (
            <group key={i} position={[sx, 0.12, sz]}>
              <mesh position={[0, 0.92, 0]} castShadow={!ghost}>
                <cylinderGeometry args={[0.068, 0.105, 1.84, 12]} />
                <meshStandardMaterial
                  color="#334155"
                  metalness={0.62}
                  roughness={0.4}
                  {...ghostMat}
                />
              </mesh>
              <mesh position={[0, 1.54, 0]}>
                <cylinderGeometry args={[0.076, 0.082, 0.2, 12]} />
                <meshStandardMaterial color="#dc2626" {...ghostMat} />
              </mesh>
              <mesh position={[0, 1.74, 0]}>
                <cylinderGeometry args={[0.072, 0.076, 0.14, 12]} />
                <meshStandardMaterial color="#f8fafc" {...ghostMat} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 4. CAMINO CONSOLIDADO / PUENTE DETALLADO */}
      {kind === 'road' && (
        <group>
          {isBridge ? (
            <group>
              <mesh position={[0, 0.42, 0]} castShadow={!ghost} receiveShadow>
                <boxGeometry args={[1.4, 0.14, 1.4]} />
                <meshStandardMaterial color="#475569" roughness={0.78} {...ghostMat} />
              </mesh>
              <mesh position={[0, 0.5, 0]}>
                <boxGeometry args={[0.5, 0.02, 0.08]} />
                <meshStandardMaterial color="#facc15" {...ghostMat} />
              </mesh>
              {/* Steel truss side rails */}
              {[-0.6, 0.6].map((rz, i) => (
                <group key={i} position={[0, 0.64, rz]}>
                  <mesh castShadow={!ghost}>
                    <boxGeometry args={[1.4, 0.07, 0.07]} />
                    <meshStandardMaterial color="#cbd5e1" {...ghostMat} />
                  </mesh>
                  {[-0.5, 0, 0.5].map((px, pi) => (
                    <mesh key={pi} position={[px, -0.1, 0]}>
                      <boxGeometry args={[0.07, 0.26, 0.07]} />
                      <meshStandardMaterial color="#94a3b8" {...ghostMat} />
                    </mesh>
                  ))}
                </group>
              ))}
              <mesh position={[-0.42, 0.15, 0]} castShadow={!ghost}>
                <boxGeometry args={[0.22, 0.56, 1.12]} />
                <meshStandardMaterial color="#94a3b8" {...ghostMat} />
              </mesh>
              <mesh position={[0.42, 0.15, 0]} castShadow={!ghost}>
                <boxGeometry args={[0.22, 0.56, 1.12]} />
                <meshStandardMaterial color="#94a3b8" {...ghostMat} />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh position={[0, 0.04, 0]} receiveShadow>
                <boxGeometry args={[1.34, 0.08, 1.34]} />
                <meshStandardMaterial color="#334155" roughness={0.82} {...ghostMat} />
              </mesh>
              <mesh position={[0, 0.085, 0]}>
                <boxGeometry args={[0.46, 0.015, 0.09]} />
                <meshStandardMaterial color="#facc15" {...ghostMat} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* 5. DESVÍO FERROVIARIO */}
      {kind === 'rail_spur' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.34, 0.08, 0.86]} />
            <meshStandardMaterial color="#78716c" roughness={0.92} {...ghostMat} />
          </mesh>
          {[-0.5, -0.25, 0, 0.25, 0.5].map((tx, i) => (
            <mesh key={i} position={[tx, 0.09, 0]}>
              <boxGeometry args={[0.1, 0.04, 0.72]} />
              <meshStandardMaterial color="#5c4033" {...ghostMat} />
            </mesh>
          ))}
          {[-0.22, 0.22].map((rz, i) => (
            <mesh key={i} position={[0, 0.125, rz]}>
              <boxGeometry args={[1.34, 0.05, 0.06]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.82} {...ghostMat} />
            </mesh>
          ))}
          <mesh position={[0, 0.24, -0.46]} castShadow={!ghost}>
            <boxGeometry args={[0.64, 0.3, 0.28]} />
            <meshStandardMaterial color="#d97706" {...ghostMat} />
          </mesh>
        </group>
      )}

      {/* 6. MUELLE FLUVIAL: Wharf + Containers + Detailed Yellow Gantry Crane */}
      {kind === 'river_dock' && (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[1.44, 0.4, 1.44]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.8} {...ghostMat} />
          </mesh>
          <mesh position={[-0.36, 0.56, 0.26]} castShadow={!ghost}>
            <boxGeometry args={[0.52, 0.32, 0.26]} />
            <meshStandardMaterial color="#0284c7" roughness={0.48} {...ghostMat} />
          </mesh>
          <mesh position={[-0.36, 0.56, -0.08]} castShadow={!ghost}>
            <boxGeometry args={[0.52, 0.32, 0.26]} />
            <meshStandardMaterial color="#ea580c" roughness={0.48} {...ghostMat} />
          </mesh>
          <mesh position={[-0.36, 0.88, 0.09]} castShadow={!ghost}>
            <boxGeometry args={[0.52, 0.32, 0.26]} />
            <meshStandardMaterial color="#dc2626" roughness={0.48} {...ghostMat} />
          </mesh>
          {/* Yellow Ship-to-Shore Gantry Crane */}
          <group position={[0.32, 0.4, 0]}>
            {[
              [-0.14, -0.34],
              [0.14, -0.34],
              [-0.14, 0.34],
              [0.14, 0.34],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.68, lz]} castShadow={!ghost}>
                <boxGeometry args={[0.08, 1.36, 0.08]} />
                <meshStandardMaterial color="#facc15" {...ghostMat} />
              </mesh>
            ))}
            <mesh position={[0.22, 1.36, 0]} castShadow={!ghost}>
              <boxGeometry args={[1.45, 0.14, 0.78]} />
              <meshStandardMaterial color="#eab308" {...ghostMat} />
            </mesh>
            {/* Crane trolley cab & hoist cables */}
            <mesh position={[0.58, 1.18, 0]} castShadow={!ghost}>
              <boxGeometry args={[0.24, 0.2, 0.28]} />
              <meshStandardMaterial color="#f8fafc" {...ghostMat} />
            </mesh>
            <mesh position={[0.58, 0.86, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.52, 6]} />
              <meshStandardMaterial color="#1e293b" {...ghostMat} />
            </mesh>
          </group>
        </group>
      )}

      {/* 7. CAPS / ESCUELA RURAL */}
      {kind === 'caps_school' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.32, 0.08, 1.32]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow={!ghost} receiveShadow>
            <boxGeometry args={[1.04, 0.66, 0.86]} />
            <meshStandardMaterial color="#ffffff" roughness={0.45} {...ghostMat} />
          </mesh>
          {[-0.28, 0.28].map((wx, i) => (
            <mesh key={i} position={[wx, 0.42, 0.44]}>
              <boxGeometry args={[0.22, 0.22, 0.02]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.5} {...ghostMat} />
            </mesh>
          ))}
          <mesh position={[0, 0.82, -0.24]} rotation={[0.42, 0, 0]} castShadow={!ghost}>
            <boxGeometry args={[1.14, 0.07, 0.52]} />
            <meshStandardMaterial color="#dc2626" roughness={0.55} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.82, 0.24]} rotation={[-0.42, 0, 0]} castShadow={!ghost}>
            <boxGeometry args={[1.14, 0.07, 0.52]} />
            <meshStandardMaterial color="#ef4444" roughness={0.55} {...ghostMat} />
          </mesh>
          <mesh position={[0.46, 0.54, 0.48]}>
            <cylinderGeometry args={[0.02, 0.02, 1.0, 6]} />
            <meshStandardMaterial color="#e2e8f0" {...ghostMat} />
          </mesh>
          <mesh position={[0.57, 0.94, 0.48]}>
            <boxGeometry args={[0.22, 0.13, 0.02]} />
            <meshStandardMaterial color="#38bdf8" {...ghostMat} />
          </mesh>
        </group>
      )}

      {/* 8. PARQUE / CORTINA FORESTAL */}
      {kind === 'park_forest' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.34, 0.08, 1.34]} />
            <meshStandardMaterial color="#3da35d" roughness={0.88} {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <boxGeometry args={[0.26, 0.02, 1.28]} />
            <meshStandardMaterial color="#d6d3d1" {...ghostMat} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <boxGeometry args={[1.28, 0.02, 0.26]} />
            <meshStandardMaterial color="#d6d3d1" {...ghostMat} />
          </mesh>
          {[
            [-0.38, -0.36, 1.05],
            [0.36, -0.32, 0.95],
            [-0.36, 0.36, 0.9],
            [0.36, 0.34, 1.02],
          ].map(([tx, tz, sc], idx) => (
            <SculptedTree
              key={idx}
              position={[tx, 0.08, tz]}
              scale={sc}
              baseColor={idx % 2 === 0 ? '#246331' : '#2f7a3c'}
              topColor={idx % 2 === 0 ? '#4aa34f' : '#58b35a'}
              ghost={ghost}
              ghostMat={ghostMat}
            />
          ))}
        </group>
      )}
    </group>
  );
});

// ============================================================================
// SYNERGY PLANTS & CAMPUS DATA CENTER 500 kV
// ============================================================================

export const SynergyBuildingModel = React.memo(function SynergyBuildingModel({
  synergy,
  position,
}: {
  synergy: SynergyProject;
  position: [number, number, number];
}) {
  const {windowFacadeTex} = useDioramaTextures();
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({clock}) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3.2) * 0.08;
      ringRef.current.scale.set(s, 1, s);
    }
  });

  if (synergy.isDataCenter) {
    return (
      <group position={position} scale={0.88}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 0.96, 1.2]} />
          <meshStandardMaterial
            color="#f8fafc"
            map={windowFacadeTex}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[1.44, 0.12, 1.24]} />
          <meshStandardMaterial
            color="#06b6d4"
            emissive="#22d3ee"
            emissiveIntensity={1.4}
          />
        </mesh>
        {[-0.38, 0, 0.38].map((cx, i) => (
          <mesh key={i} position={[cx, 1.06, -0.15]} castShadow>
            <boxGeometry args={[0.26, 0.22, 0.48]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.55} />
          </mesh>
        ))}
        <mesh position={[0.48, 1.72, 0.32]} castShadow>
          <cylinderGeometry args={[0.04, 0.11, 1.9, 8]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.75} />
        </mesh>
        <mesh position={[0.48, 2.7, 0.32]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial
            color="#22d3ee"
            emissive="#22d3ee"
            emissiveIntensity={2.2}
          />
        </mesh>
        <mesh
          ref={ringRef}
          position={[0, 0.06, 0]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1.02, 24]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.65} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={position} scale={0.88}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.28, 0.8, 1.06]} />
        <meshStandardMaterial
          color="#dbe4ee"
          metalness={0.45}
          roughness={0.34}
        />
      </mesh>
      <mesh position={[0, 0.58, 0]}>
        <boxGeometry args={[1.31, 0.12, 1.09]} />
        <meshStandardMaterial
          color="#06b6d4"
          emissive="#06b6d4"
          emissiveIntensity={1.2}
        />
      </mesh>
      {[-0.32, 0.28].map((px, i) => (
        <mesh
          key={i}
          position={[px, 0.9, 0]}
          rotation={[-0.35, 0, 0]}
          castShadow>
          <boxGeometry args={[0.48, 0.04, 0.68]} />
          <meshStandardMaterial
            color="#0f172a"
            metalness={0.85}
            roughness={0.18}
          />
        </mesh>
      ))}
      <mesh position={[0.54, 0.56, -0.35]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 1.12, 14]} />
        <meshStandardMaterial color="#0ea5e9" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh
        ref={ringRef}
        position={[0, 0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 0.94, 24]} />
        <meshBasicMaterial color="#06b6d4" transparent opacity={0.55} />
      </mesh>
    </group>
  );
});

// ============================================================================
// BESPOKE 3D MODELS FOR INAUGURATED LOCAL PUBLIC WORKS (Resting strictly Y = 0)
// ============================================================================

export const LocalWorkModel = React.memo(function LocalWorkModel({
  workId,
  position,
}: {
  workId: string;
  position: [number, number, number];
}) {
  const {windowFacadeTex, roofTileTex} = useDioramaTextures();

  return (
    <group position={position} scale={0.9}>
      {/* Guardia Hospital Regional: Modern Emergency Wing + Red Cross Helipad */}
      {workId === 'w_hospital_guardia' && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.4, 0.1, 1.35]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.46, -0.08]} castShadow receiveShadow>
            <boxGeometry args={[1.18, 0.72, 0.84]} />
            <meshStandardMaterial
              color="#ffffff"
              map={windowFacadeTex}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 0.85, -0.08]}>
            <cylinderGeometry args={[0.26, 0.27, 0.03, 20]} />
            <meshStandardMaterial color="#0ea5e9" />
          </mesh>
          <mesh position={[0, 0.875, -0.08]}>
            <boxGeometry args={[0.34, 0.03, 0.1]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, 0.875, -0.08]}>
            <boxGeometry args={[0.1, 0.03, 0.34]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.4} />
          </mesh>
        </group>
      )}

      {/* Dragado Caleta y Paseo Costero: Wooden Marina Pier + Fishing Boats + Promenade */}
      {workId === 'w_dragado_caleta' && (
        <group rotation={[0, Math.PI / 4, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.9, 0.12, 0.72]} />
            <meshStandardMaterial color="#b48352" roughness={0.8} />
          </mesh>
          {[-0.7, 0, 0.7].map((px, i) => (
            <mesh key={i} position={[px, 0.32, -0.3]}>
              <cylinderGeometry args={[0.025, 0.03, 0.48, 6]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          ))}
          {/* Two moored artisanal fishing boats */}
          {[-0.35, 0.45].map((bx, i) => (
            <mesh key={i} position={[bx, 0.08, 0.62]} castShadow>
              <boxGeometry args={[0.56, 0.14, 0.24]} />
              <meshStandardMaterial color={i === 0 ? '#0284c7' : '#f59e0b'} roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {/* Defensas Costeras y Playas: Reinforced Concrete Seawall + Riprap + Walk */}
      {workId === 'w_defensas_costeras' && (
        <group rotation={[0, -Math.PI / 4, 0]}>
          <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.5, 0.52, 0.45]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.54, -0.14]}>
            <boxGeometry args={[2.5, 0.06, 0.1]} />
            <meshStandardMaterial color="#0ea5e9" />
          </mesh>
          {[-0.95, -0.45, 0.05, 0.55, 1.0].map((rx, i) => (
            <mesh key={i} position={[rx, 0.16, 0.34]} castShadow>
              <dodecahedronGeometry args={[0.2, 0]} />
              <meshStandardMaterial color="#78716c" flatShading />
            </mesh>
          ))}
        </group>
      )}

      {/* Playa Logística de Camiones: Paved Yard + Weighbridge Portal + Parked Trucks */}
      {workId === 'w_playa_camiones' && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.95, 0.1, 1.65]} />
            <meshStandardMaterial color="#475569" roughness={0.88} />
          </mesh>
          {/* Weighbridge canopy & control cabin */}
          <mesh position={[0, 0.58, -0.5]} castShadow>
            <boxGeometry args={[1.35, 0.1, 0.44]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.45} />
          </mesh>
          {[-0.56, 0.56].map((lx, i) => (
            <mesh key={i} position={[lx, 0.3, -0.5]}>
              <boxGeometry args={[0.09, 0.52, 0.09]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
          ))}
          {/* 3 Parked Cereal Trucks */}
          {[-0.54, 0, 0.54].map((tx, i) => (
            <group key={i} position={[tx, 0.1, 0.25]}>
              <mesh position={[0, 0.16, 0.12]} castShadow>
                <boxGeometry args={[0.26, 0.26, 0.62]} />
                <meshStandardMaterial color={i === 1 ? '#0ea5e9' : '#eab308'} />
              </mesh>
              <mesh position={[0, 0.14, -0.28]} castShadow>
                <boxGeometry args={[0.24, 0.22, 0.22]} />
                <meshStandardMaterial color="#dc2626" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Paseo Estación y Digitalización: Urban Plaza + Pergolas + Fiber Mast */}
      {workId === 'w_paseo_estacion' && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.42, 0.1, 1.42]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.52, -0.2]} castShadow>
            <boxGeometry args={[0.92, 0.07, 0.42]} />
            <meshStandardMaterial color="#0284c7" />
          </mesh>
          <mesh position={[0.42, 0.72, 0.34]} castShadow>
            <cylinderGeometry args={[0.03, 0.06, 1.38, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.7} />
          </mesh>
          <mesh position={[0.42, 1.44, 0.34]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.8} />
          </mesh>
          <SculptedTree position={[-0.45, 0.1, 0.38]} scale={0.8} />
        </group>
      )}

      {/* Repavimentación Acceso Norte: Concrete Portal Arch + Commuter Bus Shelter */}
      {workId === 'w_acceso_sanchez' && (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1.55, 0.12, 1.35]} />
            <meshStandardMaterial color="#64748b" roughness={0.82} />
          </mesh>
          <mesh position={[-0.58, 0.48, 0]} castShadow>
            <boxGeometry args={[0.14, 0.88, 0.18]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0.58, 0.48, 0]} castShadow>
            <boxGeometry args={[0.14, 0.88, 0.18]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, 0.92, 0]} castShadow>
            <boxGeometry args={[1.38, 0.18, 0.24]} />
            <meshStandardMaterial color="#0284c7" />
          </mesh>
        </group>
      )}

      {/* Agua, Gas y Alta Tensión 500 kV: Spherical Gas Tank + Water Tower + Substation */}
      {workId === 'w_servicios_parque' && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.6, 0.1, 1.5]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {/* Blue pressurized gas sphere */}
          <mesh position={[-0.36, 0.56, -0.18]} castShadow>
            <sphereGeometry args={[0.38, 16, 12]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.55} roughness={0.28} />
          </mesh>
          {/* Elevated water tower */}
          <mesh position={[0.42, 0.65, 0.12]} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 1.15, 10]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[0.42, 1.34, 0.12]} castShadow>
            <cylinderGeometry args={[0.32, 0.3, 0.42, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Cloacas y Agua Potable (Pérez Millán): Twin Circular Treatment Clarifiers + Water Tank */}
      {workId === 'w_cloacas_pm' && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.65, 0.1, 1.4]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
          {[-0.4, 0.4].map((cx, i) => (
            <group key={i} position={[cx, 0.1, 0.08]}>
              <mesh position={[0, 0.16, 0]} castShadow>
                <cylinderGeometry args={[0.34, 0.36, 0.32, 18]} />
                <meshStandardMaterial color="#94a3b8" />
              </mesh>
              <mesh position={[0, 0.33, 0]}>
                <cylinderGeometry args={[0.3, 0.3, 0.02, 18]} />
                <meshStandardMaterial color="#0ea5e9" roughness={0.2} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.42, -0.45]} castShadow>
            <boxGeometry args={[0.72, 0.64, 0.36]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        </group>
      )}

      {/* Corrales de Emergencia Isleños (Pérez Millán): Wooden Livestock Pens + Hay Barn */}
      {workId === 'w_corrales_emergencia' && (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.75, 0.08, 1.55]} />
            <meshStandardMaterial color="#a38b5d" roughness={0.94} />
          </mesh>
          {/* Wooden Perimeter Corral Fences */}
          {[-0.72, 0.72].map((fz, i) => (
            <mesh key={i} position={[0, 0.19, fz]} castShadow>
              <boxGeometry args={[1.64, 0.22, 0.05]} />
              <meshStandardMaterial color="#8b5a2b" roughness={0.9} />
            </mesh>
          ))}
          {[-0.8, 0, 0.8].map((fx, i) => (
            <mesh key={i} position={[fx, 0.19, 0]} castShadow>
              <boxGeometry args={[0.05, 0.22, 1.46]} />
              <meshStandardMaterial color="#8b5a2b" roughness={0.9} />
            </mesh>
          ))}
          {/* Shelter Barn + Water Trough */}
          <mesh position={[-0.42, 0.3, -0.35]} castShadow>
            <boxGeometry args={[0.64, 0.44, 0.5]} />
            <meshStandardMaterial color="#fef3c7" />
          </mesh>
          <mesh position={[-0.42, 0.58, -0.35]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.48, 0.22, 4]} />
            <meshStandardMaterial map={roofTileTex} />
          </mesh>
          <mesh position={[0.38, 0.14, 0.22]}>
            <boxGeometry args={[0.42, 0.12, 0.16]} />
            <meshStandardMaterial color="#38bdf8" />
          </mesh>
        </group>
      )}

      {/* Reserva Natural y Parque Histórico (Paso El Tonelero): Eco-Boardwalk + Wooden Watchtower */}
      {workId === 'w_reserva_tonelero' && (
        <group>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[1.55, 0.08, 0.42]} />
            <meshStandardMaterial color="#a16c3b" roughness={0.88} />
          </mesh>
          {/* Observation Watchtower */}
          <group position={[0.25, 0.08, -0.15]}>
            {[
              [-0.22, -0.22],
              [0.22, -0.22],
              [-0.22, 0.22],
              [0.22, 0.22],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.52, lz]} castShadow>
                <boxGeometry args={[0.06, 1.04, 0.06]} />
                <meshStandardMaterial color="#78350f" />
              </mesh>
            ))}
            <mesh position={[0, 1.02, 0]} castShadow>
              <boxGeometry args={[0.62, 0.08, 0.62]} />
              <meshStandardMaterial color="#b48352" />
            </mesh>
            <mesh position={[0, 1.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <cylinderGeometry args={[0.05, 0.48, 0.26, 4]} />
              <meshStandardMaterial color="#15803d" />
            </mesh>
          </group>
          <SculptedTree position={[-0.5, 0, -0.35]} scale={1.1} />
          <SculptedTree position={[-0.45, 0, 0.4]} scale={0.95} />
        </group>
      )}

      {/* Generic high-detail civic/infrastructure model for remaining 6 regional works */}
      {![
        'w_hospital_guardia',
        'w_dragado_caleta',
        'w_defensas_costeras',
        'w_playa_camiones',
        'w_paseo_estacion',
        'w_acceso_sanchez',
        'w_servicios_parque',
        'w_cloacas_pm',
        'w_corrales_emergencia',
        'w_reserva_tonelero',
      ].includes(workId) && (
        <group>
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[1.45, 0.1, 1.35]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          <mesh position={[-0.12, 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.56, 0.78]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.48} />
          </mesh>
          <mesh position={[-0.12, 0.74, 0]} castShadow>
            <boxGeometry args={[0.98, 0.12, 0.84]} />
            <meshStandardMaterial
              color={
                workId === 'w_circuito_paraiso'
                  ? '#d97706'
                  : workId === 'w_acceso_el_jupiter'
                    ? '#0284c7'
                    : '#f59e0b'
              }
            />
          </mesh>
          <mesh position={[0.48, 0.64, -0.22]} castShadow>
            <cylinderGeometry args={[0.04, 0.08, 1.18, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.65} />
          </mesh>
          <mesh position={[0.48, 1.26, -0.22]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={1.6} />
          </mesh>
        </group>
      )}
    </group>
  );
});

// ============================================================================
// SIMCITY 5 MODULAR ATTACHMENTS (24 Modules across 11 Anchors, P1-P7 & COOSPRAL)
// ============================================================================

const MODULE_LOOP_COLORS: Record<ModularLoopCategory, string> = {
  energy: '#f59e0b',
  water: '#0ea5e9',
  bio_circular: '#10b981',
  audit: '#a855f7',
  geopark: '#14b8a6',
};

function getModuleLoopCategory(moduleId: ModuleId): ModularLoopCategory {
  switch (moduleId) {
    case 'M1.1-PRK':
    case 'M1.2-PRK':
    case 'M1.3-PRK':
    case 'M2.2-ACE':
    case 'M3.2-FRG':
    case 'M6.1-TRN':
      return 'energy';
    case 'MC.1-COO':
    case 'MC.2-COO':
    case 'MC.3-COO':
    case 'M5.2-HOS':
      return 'water';
    case 'M2.1-ACE':
    case 'M2.3-PRT':
    case 'M2.4-MAD':
    case 'M3.1-FRG':
    case 'M3.3-COP':
      return 'bio_circular';
    case 'M4.1-E1':
    case 'M4.2-E2':
    case 'M4.3-E3':
    case 'M5.3-PAL':
    case 'M6.2-ZEE':
      return 'audit';
    case 'M5.1-FER':
    case 'M7.1-GEO':
    case 'M7.2-TER':
    case 'M7.3-PAT':
      return 'geopark';
  }
}

export const ModularAttachmentModel = React.memo(
  function ModularAttachmentModel({
    attachment,
    position,
    loopCategory,
    perimeterOffset = [0, 0],
    isPaused = false,
  }: {
    attachment: ModularAttachment;
    position: [number, number, number];
    loopCategory?: ModularLoopCategory;
    perimeterOffset?: [number, number];
    isPaused?: boolean;
  }) {
    const {corrugatedTex, windowFacadeTex} = useDioramaTextures();
    const ringRef = useRef<THREE.Mesh>(null);
    const scaffoldRef = useRef<THREE.Group>(null);

    const cat = loopCategory ?? getModuleLoopCategory(attachment.moduleId);
    const accentColor =
      attachment.dualMode === 'K'
        ? '#f59e0b'
        : attachment.dualMode === 'r'
          ? '#10b981'
          : MODULE_LOOP_COLORS[cat];
    const isBuilding = attachment.status === 'building';
    const isSuspended = attachment.status === 'suspended';

    useFrame(({clock}) => {
      if (isPaused) return;
      const t = clock.getElapsedTime();
      if (ringRef.current) {
        const pulse = isSuspended
          ? 1 + Math.sin(t * 5.2) * 0.1
          : 1 + Math.sin(t * 2.6 + attachment.slotIndex) * 0.05;
        ringRef.current.scale.set(pulse, pulse, 1);
      }
      if (scaffoldRef.current && isBuilding) {
        scaffoldRef.current.position.y = Math.sin(t * 3.0) * 0.04;
      }
    });

    if (attachment.status === 'locked') return null;

    const buildMat = isBuilding
      ? {transparent: true, opacity: 0.72}
      : isSuspended
        ? {transparent: true, opacity: 0.55}
        : {};

    const id = attachment.moduleId;
    const finalX = position[0] + perimeterOffset[0];
    const finalY = position[1];
    const finalZ = position[2] + perimeterOffset[1];
    const ringColor = isSuspended
      ? '#f43f5e'
      : isBuilding
        ? '#fbbf24'
        : accentColor;

    return (
      <group position={[finalX, finalY, finalZ]} scale={0.78}>
        {/* Crisp SimCity 5 Module Pedestal Pad */}
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[1.38, 0.08, 1.38]} />
          <meshStandardMaterial
            color={isSuspended ? '#451a24' : '#334155'}
            roughness={0.85}
          />
        </mesh>

        {/* Color-Coded Status Glow Ring */}
        <mesh
          ref={ringRef}
          position={[0, 0.09, 0]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.74, 0.88, 28]} />
          <meshBasicMaterial
            color={ringColor}
            transparent
            opacity={isSuspended ? 0.9 : isBuilding ? 0.7 : 0.78}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* === COMIRSA 500 kV MODULES (M1.1, M1.2, M1.3) === */}
        {id === 'M1.1-PRK' && (
          <group>
            {/* Thermal Recovery Finned Heat-Exchanger Bank & Desalination Vessels */}
            <mesh position={[-0.24, 0.36, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.64, 0.56, 0.94]} />
              <meshStandardMaterial
                color="#e2e8f0"
                map={corrugatedTex}
                roughness={0.42}
                {...buildMat}
              />
            </mesh>
            {[-0.28, 0, 0.28].map((fz, i) => (
              <mesh key={i} position={[-0.24, 0.7, fz]} castShadow>
                <cylinderGeometry args={[0.12, 0.12, 0.14, 12]} />
                <meshStandardMaterial color="#0ea5e9" metalness={0.6} {...buildMat} />
              </mesh>
            ))}
            {[0.32, 0.32].map((vx, i) => (
              <mesh
                key={i}
                position={[vx, 0.34, i === 0 ? -0.24 : 0.24]}
                castShadow>
                <cylinderGeometry args={[0.18, 0.18, 0.52, 14]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.55} {...buildMat} />
              </mesh>
            ))}
          </group>
        )}

        {id === 'M1.2-PRK' && (
          <group>
            {/* H2 Green Electrolyzer Hall + Pressurized H2 Tanks + BESS Containers */}
            <mesh position={[-0.26, 0.34, -0.22]} castShadow>
              <boxGeometry args={[0.72, 0.52, 0.54]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.38} {...buildMat} />
            </mesh>
            <mesh position={[-0.26, 0.52, -0.22]}>
              <boxGeometry args={[0.75, 0.08, 0.57]} />
              <meshStandardMaterial
                color="#10b981"
                emissive="#10b981"
                emissiveIntensity={0.6}
                {...buildMat}
              />
            </mesh>
            {/* Twin horizontal pressurized green-H2 cylindrical tanks */}
            {[-0.24, 0.22].map((tx, i) => (
              <mesh
                key={i}
                position={[tx, 0.28, 0.34]}
                rotation={[0, 0, Math.PI / 2]}
                castShadow>
                <cylinderGeometry args={[0.16, 0.16, 0.56, 14]} />
                <meshStandardMaterial
                  color="#e2e8f0"
                  metalness={0.72}
                  roughness={0.25}
                  {...buildMat}
                />
              </mesh>
            ))}
            {/* Grid-Forming BESS Battery Container */}
            <mesh position={[0.4, 0.28, -0.18]} castShadow>
              <boxGeometry args={[0.34, 0.4, 0.64]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.42} {...buildMat} />
            </mesh>
          </group>
        )}

        {id === 'M1.3-PRK' && (
          <group>
            {/* 500 kV Dual PPA Telemetry Switchgear & Dispatch Mast */}
            <mesh position={[-0.14, 0.34, 0.06]} castShadow>
              <boxGeometry args={[0.88, 0.52, 0.72]} />
              <meshStandardMaterial
                color="#1e293b"
                map={windowFacadeTex}
                roughness={0.35}
                {...buildMat}
              />
            </mesh>
            <mesh position={[-0.14, 0.62, 0.06]}>
              <boxGeometry args={[0.92, 0.08, 0.76]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#f59e0b"
                emissiveIntensity={0.8}
                {...buildMat}
              />
            </mesh>
            <mesh position={[0.42, 0.88, -0.26]} castShadow>
              <cylinderGeometry args={[0.04, 0.1, 1.6, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.75} {...buildMat} />
            </mesh>
            <mesh position={[0.42, 1.72, -0.26]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#f59e0b"
                emissiveIntensity={1.8}
              />
            </mesh>
          </group>
        )}

        {/* === ACERÍA MODULES (M2.1 EAF/H2-DRI, M2.2 ORC/CNC) === */}
        {id === 'M2.1-ACE' && (
          <group>
            {/* Modular EAF / H2-DRI Furnace Core + Bio-CO2 Carbonation Silos */}
            <mesh position={[-0.18, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.44, 0.84, 16]} />
              <meshStandardMaterial
                color="#334155"
                metalness={0.75}
                roughness={0.32}
                {...buildMat}
              />
            </mesh>
            <mesh position={[-0.18, 0.46, 0.4]}>
              <boxGeometry args={[0.34, 0.16, 0.05]} />
              <meshStandardMaterial
                color="#10b981"
                emissive="#10b981"
                emissiveIntensity={1.2}
              />
            </mesh>
            <mesh position={[0.42, 0.56, -0.22]} castShadow>
              <cylinderGeometry args={[0.18, 0.2, 0.96, 14]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.65} {...buildMat} />
            </mesh>
            <mesh position={[0.42, 0.42, 0.26]} castShadow>
              <cylinderGeometry args={[0.16, 0.18, 0.68, 14]} />
              <meshStandardMaterial color="#10b981" roughness={0.4} {...buildMat} />
            </mesh>
          </group>
        )}

        {id === 'M2.2-ACE' && (
          <group>
            {/* ORC Waste-Heat Turbine Hall + Structural Profile Racks */}
            <mesh position={[-0.12, 0.36, -0.14]} castShadow>
              <boxGeometry args={[0.96, 0.56, 0.68]} />
              <meshStandardMaterial
                color="#475569"
                map={corrugatedTex}
                roughness={0.48}
                {...buildMat}
              />
            </mesh>
            <mesh position={[-0.12, 0.68, -0.14]}>
              <boxGeometry args={[0.98, 0.08, 0.7]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.4} {...buildMat} />
            </mesh>
            <mesh position={[0, 0.22, 0.4]} castShadow>
              <boxGeometry args={[0.95, 0.22, 0.24]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.7} {...buildMat} />
            </mesh>
          </group>
        )}

        {/* === PUERTO COLD-IRONING & RAIL GANTRY (M2.3) === */}
        {id === 'M2.3-PRT' && (
          <group>
            {/* Automated Cold-Ironing Portal Crane + Shore Power Cabinet */}
            {[
              [-0.36, -0.28],
              [0.36, -0.28],
              [-0.36, 0.28],
              [0.36, 0.28],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.56, lz]} castShadow>
                <boxGeometry args={[0.08, 0.96, 0.08]} />
                <meshStandardMaterial color="#10b981" {...buildMat} />
              </mesh>
            ))}
            <mesh position={[0.16, 1.06, 0]} castShadow>
              <boxGeometry args={[1.45, 0.14, 0.64]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} {...buildMat} />
            </mesh>
            <mesh position={[-0.34, 0.26, 0]} castShadow>
              <boxGeometry args={[0.38, 0.36, 0.44]} />
              <meshStandardMaterial color="#0ea5e9" roughness={0.35} {...buildMat} />
            </mesh>
          </group>
        )}

        {/* === MADERERA CLT TIMBER HALL (M2.4) === */}
        {id === 'M2.4-MAD' && (
          <group>
            {/* Modern Cross-Laminated Timber Hall + Stacked CLT Panels */}
            <mesh position={[-0.14, 0.38, -0.06]} castShadow>
              <boxGeometry args={[0.88, 0.6, 0.86]} />
              <meshStandardMaterial color="#d97706" roughness={0.72} {...buildMat} />
            </mesh>
            <mesh
              position={[-0.14, 0.76, -0.06]}
              rotation={[0, 0, -0.18]}
              castShadow>
              <boxGeometry args={[0.98, 0.08, 0.94]} />
              <meshStandardMaterial color="#10b981" roughness={0.48} {...buildMat} />
            </mesh>
            <mesh position={[0.45, 0.24, 0.1]} castShadow>
              <boxGeometry args={[0.28, 0.32, 0.76]} />
              <meshStandardMaterial color="#b45309" roughness={0.8} {...buildMat} />
            </mesh>
          </group>
        )}

        {/* === FRIGORÍFICO / BIOENERGÍA MODULES (M3.1, M3.2) === */}
        {id === 'M3.1-FRG' && (
          <group>
            {/* Biogas Upgrading Towers + Bio-CO2 Tank */}
            {[-0.32, 0.0, 0.32].map((tx, i) => (
              <mesh key={i} position={[tx, 0.56 + (i === 1 ? 0.16 : 0), -0.16]} castShadow>
                <cylinderGeometry args={[0.14, 0.16, 0.96 + (i === 1 ? 0.32 : 0), 14]} />
                <meshStandardMaterial
                  color={i === 1 ? '#10b981' : '#e2e8f0'}
                  metalness={0.62}
                  roughness={0.28}
                  {...buildMat}
                />
              </mesh>
            ))}
            <mesh position={[0, 0.28, 0.34]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.17, 0.17, 0.88, 14]} />
              <meshStandardMaterial color="#34d399" metalness={0.4} {...buildMat} />
            </mesh>
          </group>
        )}

        {id === 'M3.2-FRG' && (
          <group>
            {/* Firm Bio-Thermal Microgrid Generator Hall + BESS */}
            <mesh position={[-0.16, 0.36, 0]} castShadow>
              <boxGeometry args={[0.84, 0.56, 0.78]} />
              <meshStandardMaterial
                color="#15803d"
                map={corrugatedTex}
                roughness={0.48}
                {...buildMat}
              />
            </mesh>
            <mesh position={[0.42, 0.28, 0]} castShadow>
              <boxGeometry args={[0.3, 0.4, 0.76]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.4} {...buildMat} />
            </mesh>
            <mesh position={[-0.36, 0.82, -0.22]} castShadow>
              <cylinderGeometry args={[0.07, 0.09, 0.6, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.65} {...buildMat} />
            </mesh>
          </group>
        )}

        {/* === COOPERATIVA AGRO-ROBOTICS CHARGING BAYS (M3.3) === */}
        {id === 'M3.3-COP' && (
          <group>
            {/* Solar Canopy Charging Bay + Mini Electric Agri-Rovers + Data Vault */}
            <mesh position={[0, 0.62, 0.08]} rotation={[-0.18, 0, 0]} castShadow>
              <boxGeometry args={[1.18, 0.06, 0.76]} />
              <meshStandardMaterial
                color="#0f172a"
                metalness={0.85}
                roughness={0.18}
                {...buildMat}
              />
            </mesh>
            {[-0.48, 0.48].map((px, i) => (
              <mesh key={i} position={[px, 0.34, 0.08]} castShadow>
                <cylinderGeometry args={[0.04, 0.05, 0.52, 8]} />
                <meshStandardMaterial color="#cbd5e1" {...buildMat} />
              </mesh>
            ))}
            {[-0.26, 0.22].map((rx, i) => (
              <mesh key={i} position={[rx, 0.19, 0.16]} castShadow>
                <boxGeometry args={[0.24, 0.16, 0.34]} />
                <meshStandardMaterial color="#10b981" roughness={0.4} {...buildMat} />
              </mesh>
            ))}
            <mesh position={[0, 0.32, -0.44]} castShadow>
              <boxGeometry args={[0.56, 0.48, 0.28]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.35} {...buildMat} />
            </mesh>
          </group>
        )}

        {/* === COOSPRAL WATER MODULES (MC.1, MC.2, MC.3) === */}
        {id === 'MC.1-COO' && (
          <group>
            {/* Tertiary Ultrafiltration Membrane Hall + Biofiltration Basin */}
            <mesh position={[-0.24, 0.34, -0.14]} castShadow>
              <boxGeometry args={[0.68, 0.52, 0.72]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.38} {...buildMat} />
            </mesh>
            <mesh position={[-0.24, 0.54, -0.14]}>
              <boxGeometry args={[0.71, 0.08, 0.75]} />
              <meshStandardMaterial color="#0ea5e9" {...buildMat} />
            </mesh>
            <mesh position={[0.34, 0.2, 0.12]} castShadow>
              <cylinderGeometry args={[0.32, 0.34, 0.24, 18]} />
              <meshStandardMaterial color="#94a3b8" {...buildMat} />
            </mesh>
            <mesh position={[0.34, 0.33, 0.12]}>
              <cylinderGeometry args={[0.27, 0.27, 0.02, 18]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0ea5e9"
                emissiveIntensity={0.45}
              />
            </mesh>
          </group>
        )}

        {id === 'MC.2-COO' && (
          <group>
            {/* Industrial Reclaimed Water Ring Pumping Station + Twin Pressure Tanks */}
            {[-0.28, 0.28].map((tx, i) => (
              <mesh key={i} position={[tx, 0.44, -0.12]} castShadow>
                <cylinderGeometry args={[0.24, 0.24, 0.72, 16]} />
                <meshStandardMaterial
                  color="#0ea5e9"
                  metalness={0.45}
                  roughness={0.28}
                  {...buildMat}
                />
              </mesh>
            ))}
            <mesh position={[0, 0.24, 0.34]} castShadow>
              <boxGeometry args={[0.92, 0.32, 0.34]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.45} {...buildMat} />
            </mesh>
          </group>
        )}

        {id === 'MC.3-COO' && (
          <group>
            {/* Hermetic Sludge Biogas Dome + Solar-BESS Pump Microgrid */}
            <mesh position={[-0.24, 0.26, 0]} castShadow>
              <cylinderGeometry args={[0.34, 0.36, 0.36, 16]} />
              <meshStandardMaterial color="#64748b" {...buildMat} />
            </mesh>
            <mesh position={[-0.24, 0.44, 0]} castShadow>
              <sphereGeometry
                args={[0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive="#0284c7"
                emissiveIntensity={0.35}
                {...buildMat}
              />
            </mesh>
            <mesh position={[0.36, 0.32, 0]} castShadow>
              <boxGeometry args={[0.42, 0.48, 0.68]} />
              <meshStandardMaterial color="#f8fafc" {...buildMat} />
            </mesh>
            <mesh position={[0.36, 0.6, 0]} rotation={[-0.28, 0, 0]} castShadow>
              <boxGeometry args={[0.44, 0.04, 0.64]} />
              <meshStandardMaterial color="#0f172a" metalness={0.85} {...buildMat} />
            </mesh>
          </group>
        )}

        {/* === EEST / GAETO / UTN TECH LABS (M4.1, M4.2, M4.3) === */}
        {(id === 'M4.1-E1' || id === 'M4.2-E2' || id === 'M4.3-E3') && (
          <group>
            <mesh position={[-0.08, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.02, 0.68, 0.84]} />
              <meshStandardMaterial
                color="#f8fafc"
                map={windowFacadeTex}
                roughness={0.35}
                {...buildMat}
              />
            </mesh>
            <mesh position={[-0.08, 0.78, 0]}>
              <boxGeometry args={[1.06, 0.08, 0.88]} />
              <meshStandardMaterial
                color={id === 'M4.2-E2' ? '#10b981' : '#a855f7'}
                emissive={id === 'M4.2-E2' ? '#059669' : '#9333ea'}
                emissiveIntensity={0.65}
                {...buildMat}
              />
            </mesh>
            {/* SCADA / Metrology Dome or Solar Rig */}
            {id === 'M4.3-E3' ? (
              <group position={[0.36, 0.82, -0.22]}>
                <mesh position={[0, 0.45, 0]} castShadow>
                  <cylinderGeometry args={[0.04, 0.09, 0.9, 8]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.75} {...buildMat} />
                </mesh>
                <mesh position={[0, 0.95, 0]}>
                  <octahedronGeometry args={[0.14, 0]} />
                  <meshStandardMaterial
                    color="#c084fc"
                    emissive="#a855f7"
                    emissiveIntensity={1.8}
                  />
                </mesh>
              </group>
            ) : (
              <mesh position={[0, 0.88, 0]} rotation={[-0.25, 0, 0]} castShadow>
                <boxGeometry args={[0.74, 0.04, 0.56]} />
                <meshStandardMaterial color="#0f172a" metalness={0.85} {...buildMat} />
              </mesh>
            )}
          </group>
        )}

        {/* === FERRO-URBANISMO, SALUD & GOBERNANZA (M5.1, M5.2, M5.3) === */}
        {id === 'M5.1-FER' && (
          <group>
            {/* Light-Rail Autonomous Tram Hub & Fast-Charge Canopy */}
            <mesh position={[0, 0.56, 0]} castShadow>
              <boxGeometry args={[1.22, 0.08, 0.68]} />
              <meshStandardMaterial color="#14b8a6" roughness={0.38} {...buildMat} />
            </mesh>
            {[-0.48, 0.48].map((px, i) => (
              <mesh key={i} position={[px, 0.3, 0]}>
                <boxGeometry args={[0.08, 0.48, 0.08]} />
                <meshStandardMaterial color="#e2e8f0" {...buildMat} />
              </mesh>
            ))}
            <mesh position={[0, 0.24, 0]} castShadow>
              <boxGeometry args={[0.88, 0.26, 0.3]} />
              <meshStandardMaterial color="#f8fafc" {...buildMat} />
            </mesh>
          </group>
        )}

        {id === 'M5.2-HOS' && (
          <group>
            {/* Hospital Tier-0 Bunker & Clinical Hydrotherapy Pavilion */}
            <mesh position={[0, 0.36, 0]} castShadow>
              <boxGeometry args={[1.08, 0.56, 0.86]} />
              <meshStandardMaterial
                color="#ffffff"
                map={windowFacadeTex}
                roughness={0.35}
                {...buildMat}
              />
            </mesh>
            <mesh position={[0, 0.66, 0]}>
              <boxGeometry args={[1.12, 0.07, 0.9]} />
              <meshStandardMaterial color="#0ea5e9" {...buildMat} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[0.32, 0.04, 0.1]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.7} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[0.1, 0.04, 0.32]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.7} />
            </mesh>
          </group>
        )}

        {id === 'M5.3-PAL' && (
          <group>
            {/* Municipal Sovereign Fund & Double-Key Governance Pavilion */}
            <mesh position={[0, 0.36, 0]} castShadow>
              <cylinderGeometry args={[0.48, 0.54, 0.56, 8]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.48} {...buildMat} />
            </mesh>
            <mesh position={[0, 0.72, 0]} castShadow>
              <sphereGeometry
                args={[0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
              <meshStandardMaterial
                color="#a855f7"
                emissive="#9333ea"
                emissiveIntensity={0.6}
                roughness={0.28}
                {...buildMat}
              />
            </mesh>
          </group>
        )}

        {/* === DUAL r/K GLOBAL LINKS (M6.1-TRN, M6.2-ZEE) === */}
        {(id === 'M6.1-TRN' || id === 'M6.2-ZEE') && (
          <group>
            <mesh position={[0, 0.38, 0]} castShadow>
              <boxGeometry args={[1.14, 0.6, 0.88]} />
              <meshStandardMaterial
                color={id === 'M6.1-TRN' ? '#475569' : '#f8fafc'}
                map={id === 'M6.1-TRN' ? corrugatedTex : windowFacadeTex}
                roughness={0.36}
                {...buildMat}
              />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[1.18, 0.1, 0.92]} />
              <meshStandardMaterial
                color={accentColor}
                emissive={accentColor}
                emissiveIntensity={0.8}
                {...buildMat}
              />
            </mesh>
            <mesh position={[0.38, 1.12, -0.26]} castShadow>
              <cylinderGeometry args={[0.04, 0.08, 0.82, 8]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.7} {...buildMat} />
            </mesh>
            <mesh position={[0.38, 1.56, -0.26]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial
                color={accentColor}
                emissive={accentColor}
                emissiveIntensity={1.9}
              />
            </mesh>
          </group>
        )}

        {/* === EJE 7 GEOPARQUE & COMPLEJO TERMAL CERRADO (M7.1, M7.2, M7.3) === */}
        {id === 'M7.1-GEO' && (
          <group>
            {/* Elevated CLT Geopark Boardwalks + Paleontologic Watchtower */}
            <mesh position={[0, 0.16, 0.24]} castShadow receiveShadow>
              <boxGeometry args={[1.28, 0.07, 0.34]} />
              <meshStandardMaterial color="#b48352" roughness={0.85} {...buildMat} />
            </mesh>
            <mesh position={[-0.24, 0.16, -0.2]} castShadow receiveShadow>
              <boxGeometry args={[0.34, 0.07, 0.86]} />
              <meshStandardMaterial color="#b48352" roughness={0.85} {...buildMat} />
            </mesh>
            {/* Timber Eco-Watchtower */}
            <group position={[0.28, 0.08, -0.22]}>
              <mesh position={[0, 0.42, 0]} castShadow>
                <boxGeometry args={[0.42, 0.76, 0.42]} />
                <meshStandardMaterial color="#92400e" roughness={0.85} {...buildMat} />
              </mesh>
              <mesh position={[0, 0.92, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.4, 0.26, 4]} />
                <meshStandardMaterial color="#14b8a6" roughness={0.5} {...buildMat} />
              </mesh>
            </group>
            <SculptedTree position={[-0.46, 0.08, 0.42]} scale={0.75} />
          </group>
        )}

        {id === 'M7.2-TER' && (
          <group>
            {/* Closed-Loop Geothermal Complex at dry C/U (58,46) — Zero Effluent */}
            {/* Steaming Teal Thermal Pools */}
            <mesh position={[-0.22, 0.14, 0.18]} receiveShadow>
              <cylinderGeometry args={[0.38, 0.42, 0.12, 20]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.75} {...buildMat} />
            </mesh>
            <mesh position={[-0.22, 0.21, 0.18]}>
              <cylinderGeometry args={[0.32, 0.32, 0.03, 20]} />
              <meshStandardMaterial
                color="#2dd4bf"
                emissive="#14b8a6"
                emissiveIntensity={0.65}
                roughness={0.18}
                metalness={0.3}
              />
            </mesh>
            {/* CLT & Glass Wellness Pavilion */}
            <mesh position={[0.24, 0.36, -0.22]} castShadow>
              <boxGeometry args={[0.74, 0.52, 0.54]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.5} {...buildMat} />
            </mesh>
            <mesh position={[0.24, 0.66, -0.22]} rotation={[0.16, 0, 0]} castShadow>
              <boxGeometry args={[0.84, 0.07, 0.64]} />
              <meshStandardMaterial color="#0d9488" roughness={0.42} {...buildMat} />
            </mesh>
            {/* Closed Doublet Geothermal Reinjection Wellhead */}
            <mesh position={[-0.44, 0.4, -0.34]} castShadow>
              <cylinderGeometry args={[0.12, 0.14, 0.64, 12]} />
              <meshStandardMaterial color="#0ea5e9" metalness={0.6} {...buildMat} />
            </mesh>
          </group>
        )}

        {id === 'M7.3-PAT' && (
          <group>
            {/* Sustainable Coastal Hospitality & Bio-Acoustic CLT Screen */}
            <mesh position={[0, 0.3, -0.36]} castShadow>
              <boxGeometry args={[1.18, 0.48, 0.12]} />
              <meshStandardMaterial color="#15803d" roughness={0.85} {...buildMat} />
            </mesh>
            <mesh position={[-0.14, 0.32, 0.16]} castShadow>
              <boxGeometry args={[0.72, 0.44, 0.52]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.55} {...buildMat} />
            </mesh>
            <mesh position={[-0.14, 0.58, 0.16]} castShadow>
              <boxGeometry args={[0.8, 0.08, 0.58]} />
              <meshStandardMaterial color="#14b8a6" roughness={0.45} {...buildMat} />
            </mesh>
            <SculptedTree position={[0.42, 0.08, 0.22]} scale={0.78} />
          </group>
        )}

        {/* Animated Construction Scaffolding Cage when status === 'building' */}
        {isBuilding && (
          <group ref={scaffoldRef}>
            {[
              [-0.62, -0.62],
              [0.62, -0.62],
              [-0.62, 0.62],
              [0.62, 0.62],
            ].map(([sx, sz], i) => (
              <mesh key={i} position={[sx, 0.58, sz]}>
                <boxGeometry args={[0.05, 1.08, 0.05]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#f59e0b"
                  emissiveIntensity={0.6}
                />
              </mesh>
            ))}
            {/* Horizontal top scaffolding rails */}
            <mesh position={[0, 1.08, -0.62]}>
              <boxGeometry args={[1.28, 0.05, 0.05]} />
              <meshStandardMaterial color="#f59e0b" />
            </mesh>
            <mesh position={[0, 1.08, 0.62]}>
              <boxGeometry args={[1.28, 0.05, 0.05]} />
              <meshStandardMaterial color="#f59e0b" />
            </mesh>
            <mesh position={[-0.62, 1.08, 0]}>
              <boxGeometry args={[0.05, 0.05, 1.28]} />
              <meshStandardMaterial color="#f59e0b" />
            </mesh>
            <mesh position={[0.62, 1.08, 0]}>
              <boxGeometry args={[0.05, 0.05, 1.28]} />
              <meshStandardMaterial color="#f59e0b" />
            </mesh>
          </group>
        )}
      </group>
    );
  },
);
