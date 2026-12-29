import {Html} from '@react-three/drei';
import {Canvas, ThreeEvent, useFrame, useThree} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  BuildableModel,
  LandmarkModel,
  LocalWorkModel,
  ModularAttachmentModel,
  SynergyBuildingModel,
  TerrainDiorama,
} from './components/Buildings3D';
import {
  DynamicParanaWater,
  ExpedienteBeacon3D,
  HorizonHazeWall,
  SimSpeed,
  SurroundingPampaTerrain,
  SynergyFlowLines,
  TransitFleet,
  WeatherOverlay3D,
} from './components/TrafficAndWeather3D';
import {
  GRID_SIZE,
  TILE_WORLD_SIZE,
  WORLD_SPAN,
  getConfig,
  gridToWorld,
  worldToGrid,
} from './constants';
import {InputSnapshot, useInput} from './input';
import {
  type LogisticsRuntime,
  getVehicleWorldPosition,
} from './logisticsEngine';
import type {
  LogisticsSnapshot,
  LogisticsVehicleAgent,
} from './logisticsTypes';
import {
  MODULAR_MODULES,
  evaluatePlacement,
  getModuleDef,
  getTile,
} from './simulation';
import {
  BuildableKind,
  CameraTargetRequest,
  LayerMode,
  RamalloSimState,
  ToolId,
} from './types';
import {GameState, clamp} from './utils/helper';

export interface GameProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  exitChat: (payload: Record<string, unknown>) => Promise<void>;
  gameStateRef: MutableRefObject<GameState>;
  externalInputRef?: MutableRefObject<InputSnapshot>;
  simState: RamalloSimState;
  activeTool: ToolId;
  layerMode: LayerMode;
  showTraffic: boolean;
  showWeather: boolean;
  showLabels: boolean;
  isPaused: boolean;
  simSpeed: SimSpeed;
  selectedLocalityId: string | null;
  selectedVehicleId: string | null;
  followVehicleId: string | null;
  cameraRequest: CameraTargetRequest | null;
  zoomCommandRef: MutableRefObject<number>;
  onTileHover: (gx: number | null, gz: number | null) => void;
  onTileClick: (gx: number, gz: number) => void;
  onVehicleClick: (vehicle: LogisticsVehicleAgent) => void;
  onLogisticsSnapshot: (snapshot: LogisticsSnapshot) => void;
  onCancelFollowVehicle: () => void;
  onOpenExpediente: () => void;
  onRightClickCancel: () => void;
  onToggleMenu: () => void;
}

// Static initial camera config (never inline on <Canvas> to prevent re-render resets)
const INITIAL_CAMERA_CONFIG = {
  fov: getConfig('fov'),
  near: 0.5,
  far: 520,
  position: [34, 34, 36] as [number, number, number],
};

// Pre-allocated scratch vectors for allocation-free useFrame loops
const camDesiredPos = new THREE.Vector3();
const camDesiredLook = new THREE.Vector3();
const sunFocus = new THREE.Vector3();
const sunForward = new THREE.Vector3();

const SUN_OFFSET: readonly [number, number, number] = [30, 54, 26];
const SUN_SHADOW_EXTENT = 46;

interface IsometricCameraRigProps {
  inputRef: MutableRefObject<InputSnapshot>;
  isPaused: boolean;
  cameraRequest: CameraTargetRequest | null;
  zoomCommandRef: MutableRefObject<number>;
  dragDeltaRef: MutableRefObject<{dx: number; dz: number; wheel: number}>;
  logisticsRuntimeRef: MutableRefObject<LogisticsRuntime | null>;
  followVehicleId: string | null;
  onCancelFollowVehicle: () => void;
}

function IsometricCameraRig({
  inputRef,
  isPaused,
  cameraRequest,
  zoomCommandRef,
  dragDeltaRef,
  logisticsRuntimeRef,
  followVehicleId,
  onCancelFollowVehicle,
}: IsometricCameraRigProps): null {
  const {camera, size} = useThree();
  const targetRef = useRef(new THREE.Vector3(2, 0.5, -4));
  const desiredTargetRef = useRef(new THREE.Vector3(2, 0.5, -4));
  const zoomDistRef = useRef(56);
  const desiredZoomRef = useRef(56);
  const lastNonceRef = useRef(-1);
  const followVehicleIdRef = useRef<string | null>(followVehicleId);
  followVehicleIdRef.current = followVehicleId;
  const onCancelFollowVehicleRef = useRef(onCancelFollowVehicle);
  onCancelFollowVehicleRef.current = onCancelFollowVehicle;

  // Sync portrait aspect < 1 FOV compensation cleanly when viewport changes
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const baseFov = getConfig('fov');
    const aspect = size.width / Math.max(1, size.height);
    const nextFov =
      aspect < 1
        ? Math.min(72, baseFov / Math.pow(Math.max(aspect, 0.45), 0.36))
        : baseFov;
    if (Math.abs(camera.fov - nextFov) > 0.2) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);

  // Handle jump-to-locality camera requests
  useEffect(() => {
    if (!cameraRequest || cameraRequest.nonce === lastNonceRef.current) return;
    lastNonceRef.current = cameraRequest.nonce;
    if (followVehicleIdRef.current) {
      onCancelFollowVehicleRef.current();
    }
    const [wx, wz] = gridToWorld(cameraRequest.gx, cameraRequest.gz);
    desiredTargetRef.current.set(wx, 0.5, wz);
    if (typeof cameraRequest.zoom === 'number') {
      desiredZoomRef.current = clamp(cameraRequest.zoom, 9, 108);
    }
  }, [cameraRequest]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const panSpeed = getConfig('cameraPanSpeed') * (zoomDistRef.current / 42);
    const zoomSpeed = getConfig('cameraZoomSpeed');
    let userPanned = false;

    if (!isPaused) {
      const actions = inputRef.current?.actions;
      // Isometric view sits at (+X, +Y, +Z) looking toward (0,0,0), so screen-up is (-X,-Z) and screen-right is (+X,-Z)
      let fwd = 0;
      let strafe = 0;
      if (actions) {
        if (actions.up) fwd += 1;
        if (actions.down) fwd -= 1;
        if (actions.right) strafe += 1;
        if (actions.left) strafe -= 1;
      }
      if (fwd !== 0 || strafe !== 0) {
        userPanned = true;
        const inv = 0.7071;
        // Forward moves along -Z/-X diagonal (negative Z forward convention)
        desiredTargetRef.current.x += (strafe - fwd) * inv * panSpeed * dt;
        desiredTargetRef.current.z += (-strafe - fwd) * inv * panSpeed * dt;
      }

      // Consume pointer drag & wheel deltas
      if (
        dragDeltaRef.current.dx !== 0 ||
        dragDeltaRef.current.dz !== 0
      ) {
        userPanned = true;
        const scale = zoomDistRef.current * 0.0022;
        const dx = dragDeltaRef.current.dx;
        const dz = dragDeltaRef.current.dz;
        const inv = 0.7071;
        desiredTargetRef.current.x -= (dx + dz) * inv * scale;
        desiredTargetRef.current.z -= (dz - dx) * inv * scale;
        dragDeltaRef.current.dx = 0;
        dragDeltaRef.current.dz = 0;
      }

      if (dragDeltaRef.current.wheel !== 0) {
        desiredZoomRef.current = clamp(
          desiredZoomRef.current + dragDeltaRef.current.wheel * 0.038 * zoomSpeed,
          9,
          108,
        );
        dragDeltaRef.current.wheel = 0;
      }

      if (zoomCommandRef.current !== 0) {
        if (zoomCommandRef.current === 999) {
          if (followVehicleIdRef.current) {
            onCancelFollowVehicleRef.current();
          }
          // Re-center whole expanded Partido de Ramallo
          desiredTargetRef.current.set(2, 0.5, -2);
          desiredZoomRef.current = 66;
        } else {
          desiredZoomRef.current = clamp(
            desiredZoomRef.current + zoomCommandRef.current * 8 * zoomSpeed,
            9,
            108,
          );
        }
        zoomCommandRef.current = 0;
      }

      if (userPanned && followVehicleIdRef.current) {
        onCancelFollowVehicleRef.current();
      }
    }

    // Smooth live camera follow (works both running and paused at simSpeed === 0)
    const activeFollowId = followVehicleIdRef.current;
    if (!userPanned && activeFollowId && logisticsRuntimeRef.current) {
      const pose = getVehicleWorldPosition(
        logisticsRuntimeRef.current,
        activeFollowId,
      );
      if (pose) {
        const followLerp = 1 - Math.exp(-8 * dt);
        desiredTargetRef.current.x = THREE.MathUtils.lerp(
          desiredTargetRef.current.x,
          pose.x,
          followLerp,
        );
        desiredTargetRef.current.z = THREE.MathUtils.lerp(
          desiredTargetRef.current.z,
          pose.z,
          followLerp,
        );
      }
    }

    // Clamp camera target within Partido bounds
    const maxBound = WORLD_SPAN * 0.46;
    desiredTargetRef.current.x = clamp(
      desiredTargetRef.current.x,
      -maxBound,
      maxBound,
    );
    desiredTargetRef.current.z = clamp(
      desiredTargetRef.current.z,
      -maxBound,
      maxBound,
    );

    // Smooth critically-damped lerp
    const smooth = 1 - Math.exp(-9 * dt);
    targetRef.current.lerp(desiredTargetRef.current, smooth);
    zoomDistRef.current = THREE.MathUtils.lerp(
      zoomDistRef.current,
      desiredZoomRef.current,
      smooth,
    );

    const aspect = size.width / Math.max(1, size.height);
    const portraitPull =
      aspect < 1 ? Math.min(1.4, 1 / Math.sqrt(Math.max(aspect, 0.48))) : 1;
    const dist = zoomDistRef.current * portraitPull;

    // 45-degree isometric azimuth, ~42-degree elevation
    const horiz = dist * 0.72;
    const elev = dist * 0.69;
    camDesiredPos.set(
      targetRef.current.x + horiz * 0.7071,
      elev,
      targetRef.current.z + horiz * 0.7071,
    );
    camera.position.copy(camDesiredPos);
    camDesiredLook.copy(targetRef.current);
    camera.lookAt(camDesiredLook);
  });

  return null;
}

/** Directional sun following camera view center for crisp, artifact-free shadows. */
function SunLight({
  isRaining,
  islandSmokeLevel,
}: {
  isRaining: boolean;
  islandSmokeLevel: number;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const {camera} = useThree();

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;
    camera.getWorldDirection(sunForward);
    sunFocus.copy(camera.position).addScaledVector(sunForward, 36);
    sunFocus.y = 0;
    light.position.set(
      sunFocus.x + SUN_OFFSET[0],
      sunFocus.y + SUN_OFFSET[1],
      sunFocus.z + SUN_OFFSET[2],
    );
    light.target.position.copy(sunFocus);
    light.target.updateMatrixWorld();
  });

  const baseIntensity = getConfig('sunIntensity');
  const intensity = isRaining
    ? baseIntensity * 0.68
    : islandSmokeLevel > 0.4
      ? baseIntensity * 0.82
      : baseIntensity;

  return (
    <directionalLight
      ref={lightRef}
      intensity={intensity}
      color={isRaining ? '#dbeafe' : getConfig('sunColor')}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={5}
      shadow-camera-far={160}
      shadow-camera-left={-SUN_SHADOW_EXTENT}
      shadow-camera-right={SUN_SHADOW_EXTENT}
      shadow-camera-top={SUN_SHADOW_EXTENT}
      shadow-camera-bottom={-SUN_SHADOW_EXTENT}
      shadow-bias={-0.00035}
      shadow-normalBias={0.025}
    />
  );
}

interface SceneInnerProps {
  gameState: GameState;
  inputRef: MutableRefObject<InputSnapshot>;
  simState: RamalloSimState;
  activeTool: ToolId;
  layerMode: LayerMode;
  showTraffic: boolean;
  showWeather: boolean;
  showLabels: boolean;
  isPaused: boolean;
  simSpeed: SimSpeed;
  selectedLocalityId: string | null;
  selectedVehicleId: string | null;
  followVehicleId: string | null;
  cameraRequest: CameraTargetRequest | null;
  zoomCommandRef: MutableRefObject<number>;
  dragDeltaRef: MutableRefObject<{dx: number; dz: number; wheel: number}>;
  isDraggingRef: MutableRefObject<boolean>;
  onTileHover: (gx: number | null, gz: number | null) => void;
  onTileClick: (gx: number, gz: number) => void;
  onVehicleClick: (vehicle: LogisticsVehicleAgent) => void;
  onLogisticsSnapshot: (snapshot: LogisticsSnapshot) => void;
  onCancelFollowVehicle: () => void;
  onOpenExpediente: () => void;
  onToggleMenu: () => void;
}

function SceneInner({
  gameState,
  inputRef,
  simState,
  activeTool,
  layerMode,
  showTraffic,
  showWeather,
  showLabels,
  isPaused,
  simSpeed,
  selectedLocalityId,
  selectedVehicleId,
  followVehicleId,
  cameraRequest,
  zoomCommandRef,
  dragDeltaRef,
  isDraggingRef,
  onTileHover,
  onTileClick,
  onVehicleClick,
  onLogisticsSnapshot,
  onCancelFollowVehicle,
  onOpenExpediente,
  onToggleMenu,
}: SceneInnerProps) {
  const [hoveredCell, setHoveredCell] = useState<[number, number] | null>(null);
  const lastCancelRef = useRef(false);
  const logisticsRuntimeRef = useRef<LogisticsRuntime | null>(null);

  // Handle Escape key via useInput snapshot
  useFrame(() => {
    const cancelNow = Boolean(inputRef.current?.actions.cancel);
    if (cancelNow && !lastCancelRef.current) {
      if (gameState.status === 'PLAYING') {
        onToggleMenu();
      }
    }
    lastCancelRef.current = cancelNow;
  });

  // Extract root landmarks & built structures efficiently
  const {landmarkRoots, builtTiles, unlockedSynergies} = useMemo(() => {
    const lms: Array<{
      id: string;
      gx: number;
      gz: number;
      elevation: number;
      kind: NonNullable<RamalloSimState['tiles'][number]['landmark']>['kind'];
      rotation: number;
    }> = [];
    const blds: Array<{
      key: string;
      gx: number;
      gz: number;
      elevation: number;
      kind: BuildableKind;
      isBridge: boolean;
    }> = [];

    for (const t of simState.tiles) {
      if (t.landmark && t.landmark.isRoot) {
        lms.push({
          id: t.landmark.id,
          gx: t.gx,
          gz: t.gz,
          elevation: t.elevation,
          kind: t.landmark.kind,
          rotation: t.landmark.rotation ?? 0,
        });
      }
      if (t.building) {
        blds.push({
          key: `b_${t.gx}_${t.gz}_${t.building.kind}`,
          gx: t.gx,
          gz: t.gz,
          elevation: t.building.isBridge ? 0.15 : t.elevation,
          kind: t.building.kind,
          isBridge: Boolean(t.building.isBridge),
        });
      }
    }
    const syns = simState.synergies.filter((s) => s.unlocked);
    return {landmarkRoots: lms, builtTiles: blds, unlockedSynergies: syns};
  }, [simState.tiles, simState.synergies]);

  // Inaugurated Local Works to render physically on the 3D diorama
  const completedLocalWorks = useMemo(() => {
    const items: Array<{id: string; gx: number; gz: number; elevation: number}> =
      [];
    for (const loc of simState.localities) {
      for (const w of loc.works) {
        if (!w.completed) continue;
        const t = getTile(simState.tiles, w.gx, w.gz);
        items.push({
          id: w.id,
          gx: w.gx,
          gz: w.gz,
          elevation: Math.max(0.24, t?.elevation ?? 0.48),
        });
      }
    }
    return items;
  }, [simState.localities, simState.tiles]);

  // Affected locality coords for active pending Expediente 3D beacon
  const expedienteBeaconLoc = useMemo(() => {
    if (!simState.pendingExpediente) return null;
    const loc = simState.localities.find(
      (l) => l.id === simState.pendingExpediente?.targetLocalityId,
    );
    return loc ? {gx: loc.gx, gz: loc.gz} : {gx: 56, gz: 36};
  }, [simState.pendingExpediente, simState.localities]);

  const handlePlaneMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (isPaused || gameState.status !== 'PLAYING') return;
      const [gx, gz] = worldToGrid(e.point.x, e.point.z);
      if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
        setHoveredCell((prev) =>
          prev && prev[0] === gx && prev[1] === gz ? prev : [gx, gz],
        );
        onTileHover(gx, gz);
      } else {
        setHoveredCell(null);
        onTileHover(null, null);
      }
    },
    [isPaused, gameState.status, onTileHover],
  );

  const handlePlaneOut = useCallback(() => {
    setHoveredCell(null);
    onTileHover(null, null);
  }, [onTileHover]);

  const handlePlaneClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (isPaused || gameState.status !== 'PLAYING') return;
      if (isDraggingRef.current) return;
      e.stopPropagation();
      const [gx, gz] = worldToGrid(e.point.x, e.point.z);
      if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
        onTileClick(gx, gz);
      }
    },
    [isPaused, gameState.status, isDraggingRef, onTileClick],
  );

  // Hover placement preview check
  const hoverCheck = useMemo(() => {
    if (!hoveredCell) return null;
    const [gx, gz] = hoveredCell;
    const tile = getTile(simState.tiles, gx, gz);
    if (!tile) return null;
    const evalRes = evaluatePlacement(simState, gx, gz, activeTool);
    return {gx, gz, tile, evalRes};
  }, [hoveredCell, simState, activeTool]);

  const skyColor = simState.isRaining
    ? '#8fa9be'
    : simState.islandSmokeLevel > 0.45
      ? '#c6c9c2'
      : getConfig('backgroundColor');

  const canRenderWorldLabels =
    showLabels && gameState.status === 'PLAYING' && !isPaused;

  return (
    <>
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[skyColor, 125, 285]} />

      {/* 3-Point Physically-Scaled Daylight Rig */}
      <ambientLight
        color={getConfig('ambientColor')}
        intensity={getConfig('ambientIntensity')}
      />
      <SunLight
        isRaining={simState.isRaining}
        islandSmokeLevel={simState.islandSmokeLevel}
      />
      <hemisphereLight
        color={getConfig('hemiSkyColor')}
        groundColor={getConfig('hemiGroundColor')}
        intensity={getConfig('hemiIntensity')}
      />

      <IsometricCameraRig
        inputRef={inputRef}
        isPaused={isPaused || gameState.status !== 'PLAYING'}
        cameraRequest={cameraRequest}
        zoomCommandRef={zoomCommandRef}
        dragDeltaRef={dragDeltaRef}
        logisticsRuntimeRef={logisticsRuntimeRef}
        followVehicleId={followVehicleId}
        onCancelFollowVehicle={onCancelFollowVehicle}
      />

      {/* Horizon Atmospheric Dissolve */}
      <HorizonHazeWall color={skyColor} />

      {/* Invisible Raycast Ground Plane for Crisp Tile Selection */}
      <mesh
        position={[0, 0.46, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={handlePlaneMove}
        onPointerOut={handlePlaneOut}
        onClick={handlePlaneClick}>
        <planeGeometry args={[WORLD_SPAN, WORLD_SPAN]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Continuous Surrounding Pampa Countryside & Delta Horizon (no ocean outside river) */}
      <SurroundingPampaTerrain dimmed={layerMode === 'cout'} />

      {/* 84x84 Relief Terrain, Continuous Corridors & Instanced Foliage */}
      <TerrainDiorama
        tiles={simState.tiles}
        layerMode={layerMode}
        paranaLevel={simState.paranaLevel}
      />

      {/* Dynamic Paraná Water Level */}
      <DynamicParanaWater
        paranaLevel={simState.paranaLevel}
        isPaused={isPaused || simSpeed === 0}
      />

      {/* 9+ Pre-existing Architectural Landmarks */}
      {landmarkRoots.map((lm) => {
        const [wx, wz] = gridToWorld(lm.gx, lm.gz);
        return (
          <LandmarkModel
            key={lm.id}
            kind={lm.kind}
            position={[wx, lm.elevation, wz]}
            rotation={lm.rotation}
            showWeather={showWeather}
          />
        );
      })}

      {/* Player-Constructed Buildings & Bridges */}
      {builtTiles.map((b) => {
        const [wx, wz] = gridToWorld(b.gx, b.gz);
        return (
          <BuildableModel
            key={b.key}
            kind={b.kind}
            position={[wx, b.elevation, wz]}
            isBridge={b.isBridge}
          />
        );
      })}

      {/* Inaugurated Local Public Works (Physically materialized on map) */}
      {completedLocalWorks.map((w) => {
        const [wx, wz] = gridToWorld(w.gx, w.gz);
        return (
          <LocalWorkModel
            key={w.id}
            workId={w.id}
            position={[wx, w.elevation, wz]}
          />
        );
      })}

      {/* Unlocked Synergy Plants & Data Center 500 kV */}
      {unlockedSynergies.map((syn) => {
        const t = getTile(simState.tiles, syn.gx, syn.gz);
        const [wx, wz] = gridToWorld(syn.gx, syn.gz);
        return (
          <SynergyBuildingModel
            key={syn.id}
            synergy={syn}
            position={[wx, t?.elevation ?? 0.5, wz]}
          />
        );
      })}

      {/* SimCity 5 Modular Attachments Clustered Around Parent Anchors */}
      {simState.modularAttachments.map((att) => {
        if (att.status === 'locked') return null;
        const tile = getTile(simState.tiles, att.placedGx, att.placedGz);
        const [wx, wz] = gridToWorld(att.placedGx, att.placedGz);
        const def = getModuleDef(att.moduleId);
        // Offset cleanly around the perimeter if sharing the exact tile of a parent landmark
        let perimeterOffset: [number, number] = [0, 0];
        if (tile?.landmark) {
          const angle = (att.slotIndex - 1) * ((Math.PI * 2) / 3) + 0.65;
          perimeterOffset = [Math.cos(angle) * 0.96, Math.sin(angle) * 0.96];
        }
        return (
          <ModularAttachmentModel
            key={att.moduleId}
            attachment={att}
            position={[wx, Math.max(0.24, tile?.elevation ?? 0.5), wz]}
            loopCategory={def?.loopCategory}
            perimeterOffset={perimeterOffset}
            isPaused={isPaused}
          />
        );
      })}

      {/* 3D Pulsing Beacon on Locality Affected by Pending Expediente */}
      {expedienteBeaconLoc && gameState.status === 'PLAYING' && (
        <ExpedienteBeacon3D
          gx={expedienteBeaconLoc.gx}
          gz={expedienteBeaconLoc.gz}
          isPaused={isPaused}
          onClick={onOpenExpediente}
        />
      )}

      {/* Glowing Synergy Flow Connections (1st-Order Cyan + 2nd/3rd-Order Loops) */}
      <SynergyFlowLines
        synergies={simState.synergies}
        modularAttachments={simState.modularAttachments}
        modularDefs={MODULAR_MODULES}
        layerMode={layerMode}
        isPaused={isPaused}
      />

      {/* Animated Transit Fleet (Panamax, Barges, Trains, Buses, Trucks + Specialized Dynamic Fleet) */}
      <TransitFleet
        visible={showTraffic}
        paranaLevel={simState.paranaLevel}
        isPaused={isPaused || gameState.status !== 'PLAYING'}
        simSpeed={simSpeed}
        simState={simState}
        logisticsRuntimeRef={logisticsRuntimeRef}
        selectedVehicleId={selectedVehicleId}
        onVehicleClick={onVehicleClick}
        onLogisticsSnapshot={onLogisticsSnapshot}
      />

      {/* Weather Effects (Rain Streaks & Island Smoke Banks) */}
      <WeatherOverlay3D
        visible={showWeather}
        isRaining={simState.isRaining}
        islandSmokeLevel={simState.islandSmokeLevel}
        isPaused={isPaused || simSpeed === 0}
      />

      {/* Tile Hover Cursor & Ghost Building Preview */}
      {hoverCheck && gameState.status === 'PLAYING' && !isPaused && (
        <group
          position={[
            gridToWorld(hoverCheck.gx, hoverCheck.gz)[0],
            hoverCheck.tile.elevation + 0.06,
            gridToWorld(hoverCheck.gx, hoverCheck.gz)[1],
          ]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry
              args={[TILE_WORLD_SIZE * 0.38, TILE_WORLD_SIZE * 0.52, 4]}
            />
            <meshBasicMaterial
              color={
                activeTool === 'inspect'
                  ? '#38bdf8'
                  : hoverCheck.evalRes.compliance === 'conforme'
                    ? '#22c55e'
                    : hoverCheck.evalRes.compliance === 'excepcion'
                      ? '#f59e0b'
                      : '#ef4444'
              }
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* 3D Radius-of-Influence Aura Ring for Forest Buffer / Industries / Housing / CAPS */}
          {(activeTool === 'park_forest' ||
            activeTool === 'ind_cat2' ||
            activeTool === 'ind_cat3' ||
            activeTool === 'residential' ||
            activeTool === 'caps_school') && (() => {
            const radiusWorld = 2.3 * TILE_WORLD_SIZE;
            const ringColor =
              activeTool === 'park_forest'
                ? '#10b981'
                : activeTool === 'ind_cat3'
                  ? '#ef4444'
                  : activeTool === 'ind_cat2'
                    ? '#f59e0b'
                    : '#38bdf8';
            return (
              <group position={[0, 0.04, 0]}>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[radiusWorld, 36]} />
                  <meshBasicMaterial
                    color={ringColor}
                    transparent
                    opacity={0.14}
                    depthWrite={false}
                  />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[radiusWorld - 0.12, radiusWorld, 40]} />
                  <meshBasicMaterial
                    color={ringColor}
                    transparent
                    opacity={0.78}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
              </group>
            );
          })()}

          {activeTool !== 'inspect' && activeTool !== 'demolish' && (
            <BuildableModel
              kind={activeTool}
              position={[0, 0, 0]}
              isBridge={hoverCheck.evalRes.isBridge}
              ghost
              ghostStatus={hoverCheck.evalRes.compliance}
            />
          )}
        </group>
      )}

      {/* World-Space Locality Labels (fixed screen-space size, crisp opaque pills, zIndexRange={[10, 0]}) */}
      {canRenderWorldLabels &&
        simState.localities.map((loc) => {
          const [wx, wz] = gridToWorld(loc.gx, loc.gz);
          const isSelected = selectedLocalityId === loc.id;
          return (
            <Html
              key={loc.id}
              position={[wx, loc.category === 'localidad' ? 2.5 : 1.85, wz]}
              center
              zIndexRange={[10, 0]}>
              <div
                style={{
                  backgroundColor: isSelected
                    ? 'rgba(2, 132, 199, 0.96)'
                    : loc.category === 'localidad'
                      ? 'rgba(2, 6, 23, 0.92)'
                      : 'rgba(15, 23, 42, 0.88)',
                  borderColor: isSelected
                    ? '#bae6fd'
                    : loc.category === 'localidad'
                      ? '#fbbf24'
                      : '#34d399',
                  color: isSelected
                    ? '#ffffff'
                    : loc.category === 'localidad'
                      ? '#fde68a'
                      : '#a7f3d0',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.5)',
                }}
                className={`pointer-events-none px-2 py-0.5 rounded-full whitespace-nowrap font-bold border leading-tight ${
                  isSelected
                    ? 'text-[11px]'
                    : loc.category === 'localidad'
                      ? 'text-[10px]'
                      : 'text-[9px]'
                }`}>
                {loc.name}
              </div>
            </Html>
          );
        })}
    </>
  );
}

// WebGL2 probe + Error Boundary (from base3d template)
function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probeCanvas.width = 0;
    probeCanvas.height = 0;
    return true;
  } catch {
    return false;
  }
}

function WebGlUnavailableFallback() {
  return (
    <div
      role="alert"
      className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-300 p-6 text-center text-sm">
      Gráficos 3D WebGL2 no disponibles en este dispositivo o pestaña.
    </div>
  );
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i;

class CanvasErrorBoundary extends Component<
  {readonly children: React.ReactNode},
  {readonly error: Error | null}
> {
  state: {readonly error: Error | null} = {error: null};

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  componentDidCatch(error: Error): void {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error);
    }
  }

  render() {
    if (this.state.error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(this.state.error.message ?? '')) {
        throw this.state.error;
      }
      return <WebGlUnavailableFallback />;
    }
    return this.props.children;
  }
}

export function Game({
  gameState,
  externalInputRef,
  simState,
  activeTool,
  layerMode,
  showTraffic,
  showWeather,
  showLabels,
  isPaused,
  simSpeed,
  selectedLocalityId,
  selectedVehicleId,
  followVehicleId,
  cameraRequest,
  zoomCommandRef,
  onTileHover,
  onTileClick,
  onVehicleClick,
  onLogisticsSnapshot,
  onCancelFollowVehicle,
  onOpenExpediente,
  onRightClickCancel,
  onToggleMenu,
}: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Preserve base3d useInput binding so desktop WASD/Arrows/Esc stay bound every frame
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);

  // Direct pointer drag-pan & two-finger pinch-zoom refs
  const dragDeltaRef = useRef({dx: 0, dz: 0, wheel: 0});
  const isDraggingRef = useRef(false);
  const pointersRef = useRef(new Map<number, {x: number; y: number}>());
  const dragOriginRef = useRef<{x: number; y: number} | null>(null);
  const lastPinchDistRef = useRef<number | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      onRightClickCancel();
      return;
    }
    pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pointersRef.current.size === 1) {
      dragOriginRef.current = {x: e.clientX, y: e.clientY};
      isDraggingRef.current = false;
      lastPinchDistRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(
        pts[0].x - pts[1].x,
        pts[0].y - pts[1].y,
      );
      isDraggingRef.current = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDistRef.current !== null) {
        dragDeltaRef.current.wheel += (lastPinchDistRef.current - dist) * 2.2;
      }
      lastPinchDistRef.current = dist;
      isDraggingRef.current = true;
      return;
    }

    if (dragOriginRef.current) {
      const totalMoved = Math.hypot(
        e.clientX - dragOriginRef.current.x,
        e.clientY - dragOriginRef.current.y,
      );
      if (totalMoved > 7) {
        isDraggingRef.current = true;
      }
    }

    if (isDraggingRef.current) {
      dragDeltaRef.current.dx += dx;
      dragDeltaRef.current.dz += dy;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragOriginRef.current = null;
      // Clear drag flag after click event finishes in same tick
      window.setTimeout(() => {
        isDraggingRef.current = false;
      }, 20);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    dragDeltaRef.current.wheel += e.deltaY;
  };

  const createGlRenderer = useCallback(
    (
      canvasOrProps:
        | HTMLCanvasElement
        | OffscreenCanvas
        | Record<string, unknown>,
    ): THREE.WebGLRenderer => {
      try {
        const isCanvas =
          (typeof HTMLCanvasElement !== 'undefined' &&
            canvasOrProps instanceof HTMLCanvasElement) ||
          (typeof OffscreenCanvas !== 'undefined' &&
            canvasOrProps instanceof OffscreenCanvas);
        const defaultProps: Record<string, unknown> = isCanvas
          ? {canvas: canvasOrProps}
          : (canvasOrProps as Record<string, unknown>);
        const canvasEl = defaultProps.canvas;
        const context =
          !defaultProps.context && canvasEl instanceof HTMLCanvasElement
            ? (canvasEl.getContext('webgl2', {
                alpha: false,
                antialias: true,
                powerPreference: 'high-performance',
                preserveDrawingBuffer: false,
              }) ?? undefined)
            : undefined;
        const renderer = new THREE.WebGLRenderer({
          ...defaultProps,
          ...(context ? {context} : {}),
          alpha: false,
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        return renderer;
      } catch (err) {
        console.error(err);
        setWebGlAvailable(false);
        throw err;
      }
    },
    [],
  );

  return (
    <div
      ref={containerRef}
      className="w-full h-full canvas-wrapper touch-none select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onContextMenu={(e) => {
        e.preventDefault();
        onRightClickCancel();
      }}>
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            shadows="soft"
            dpr={[1, 2]}
            camera={INITIAL_CAMERA_CONFIG}
            gl={createGlRenderer}
            style={{width: '100%', height: '100%', display: 'block'}}>
            <Suspense fallback={null}>
              <SceneInner
                gameState={gameState}
                inputRef={inputRef}
                simState={simState}
                activeTool={activeTool}
                layerMode={layerMode}
                showTraffic={showTraffic}
                showWeather={showWeather}
                showLabels={showLabels}
                isPaused={isPaused}
                simSpeed={simSpeed}
                selectedLocalityId={selectedLocalityId}
                selectedVehicleId={selectedVehicleId}
                followVehicleId={followVehicleId}
                cameraRequest={cameraRequest}
                zoomCommandRef={zoomCommandRef}
                dragDeltaRef={dragDeltaRef}
                isDraggingRef={isDraggingRef}
                onTileHover={onTileHover}
                onTileClick={onTileClick}
                onVehicleClick={onVehicleClick}
                onLogisticsSnapshot={onLogisticsSnapshot}
                onCancelFollowVehicle={onCancelFollowVehicle}
                onOpenExpediente={onOpenExpediente}
                onToggleMenu={onToggleMenu}
              />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
    </div>
  );
}
