import {MusicTrack} from './utils/helper';

/** Thematic visual palette and typography for Intendencia de Ramallo. */
export const THEME = {
  fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  monoFamily: "'JetBrains Mono', ui-monospace, monospace",
  primary: '#0ea5e9',
  accent: '#f59e0b',
  emerald: '#10b981',
  danger: '#ef4444',
  surface: '#0f172a',
  panelBg: 'rgba(15, 23, 42, 0.92)',
  borderRadius: '10px',
  palette: {
    sky: '#b6dbf2',
    paranaWater: '#2b6d8f',
    paranaShallow: '#4f9bb5',
    sandbar: '#d8c28e',
    arroyoWater: '#347c9c',
    pampaLight: '#7fa84f',
    pampaMid: '#6a9440',
    pampaCropA: '#99b04a',
    pampaCropB: '#b9aa54',
    pampaDark: '#557d34',
    barranca: '#8a6b48',
    wetland: '#3d6e4c',
    island: '#5e8844',
    roadAsphalt: '#334155',
    highwayAsphalt: '#1e293b',
    railBallast: '#6b655c',
    concrete: '#cbd5e1',
    terracotta: '#c85a32',
    industrialRed: '#b91c1c',
    industrialBlue: '#38bdf8',
    synergyCyan: '#06b6d4',
  },
} as const;

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Intendencia de Ramallo',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- Economy & Rules ---
  startingTreasury: {
    value: 2450,
    type: 'number',
    label: 'Tesorería Inicial (M CR)',
    group: 'Rules',
    min: 1200,
    max: 5000,
    step: 50,
  },
  coparticipationBase: {
    value: 1390,
    type: 'number',
    label: 'Coparticipación Mensual (M CR)',
    group: 'Rules',
    min: 800,
    max: 2400,
    step: 50,
  },
  floatingDebtInterestPct: {
    value: 4,
    type: 'number',
    label: 'Interés Deuda Flotante (%)',
    group: 'Rules',
    min: 1,
    max: 10,
    step: 1,
  },
  monthlyAutoIntervalSec: {
    value: 3.5,
    type: 'number',
    label: 'Intervalo Auto-Mes (seg)',
    group: 'Rules',
    min: 1.5,
    max: 8,
    step: 0.5,
  },

  // --- Camera ---
  fov: {
    value: 40,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 30,
    max: 75,
    step: 2,
  },
  cameraX: {
    value: 42,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 40,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 44,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },
  cameraPanSpeed: {
    value: 30,
    type: 'number',
    label: 'Velocidad Paneo Cámara',
    group: 'Camera',
    min: 10,
    max: 55,
    step: 2,
  },
  cameraZoomSpeed: {
    value: 1.0,
    type: 'number',
    label: 'Sensibilidad Zoom',
    group: 'Camera',
    min: 0.5,
    max: 2.0,
    step: 0.1,
  },

  // --- Visuals & Theme ---
  backgroundColor: {
    value: '#b6dbf2',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#0ea5e9',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Plus Jakarta Sans', system-ui, sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },
  ambientColor: {
    value: '#eef6ff',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.5,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.0,
    max: 3.5,
    step: 0.1,
  },
  sunColor: {
    value: '#fff7e4',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.4,
    type: 'number',
    label: 'Intensidad Solar',
    group: 'Visuals',
    min: 2.0,
    max: 6.0,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#87ceeb',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#5b6f42',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.1,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 2.0,
    step: 0.1,
  },

  // --- Physics ---
  gravity: {
    value: -9.81,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: 0,
    step: 0.5,
  },

  // --- Controls ---
  touchDeadZone: {
    value: 0.15,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.6,
    type: 'number',
    label: 'Touch Steer Expo',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 12,
    type: 'number',
    label: 'Steer Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 16,
    type: 'number',
    label: 'Steer Return Rate',
    group: 'CONTROLS',
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.16,
    type: 'number',
    label: 'Volumen Música',
    group: 'AUDIO',
    min: 0,
    max: 0.5,
    step: 0.02,
  },
  defaultSfxVolume: {
    value: 0.55,
    type: 'number',
    label: 'Volumen Efectos',
    group: 'AUDIO',
    min: 0,
    max: 1.0,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value:
      'https://storage.googleapis.com/assets-gen-playground/musiclibrary/automated_dream.mp3',
    type: 'string',
    label: 'Background Music URL',
    group: 'AUDIO',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/** Gets a configuration value by key. */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

/** Grid topology dimensions (168x168 high-resolution Partido de Ramallo diorama, 2x per axis). */
export const BASE_GRID_SIZE = 84;
export const GRID_SCALE = 2;
export const GRID_SIZE = BASE_GRID_SIZE * GRID_SCALE;
export const TILE_WORLD_SIZE = 1.2 / GRID_SCALE;
export const WORLD_SPAN = GRID_SIZE * TILE_WORLD_SIZE;
export const HALF_WORLD = WORLD_SPAN / 2;

/** Maps continuous base (84x84) coordinates to the exact same world position on the scaled grid. */
export function baseToGrid(b: number): number {
  return b * GRID_SCALE + (GRID_SCALE - 1) * 0.5;
}

/** Maps integer base (84x84) tile coordinates to integer tile coordinates on the scaled grid. */
export function baseToGridInt(b: number): number {
  return Math.round(b * GRID_SCALE);
}

export function gridToWorld(gx: number, gz: number): [number, number] {
  return [
    (gx - GRID_SIZE / 2 + 0.5) * TILE_WORLD_SIZE,
    (gz - GRID_SIZE / 2 + 0.5) * TILE_WORLD_SIZE,
  ];
}

export function worldToGrid(wx: number, wz: number): [number, number] {
  const gx = Math.floor(wx / TILE_WORLD_SIZE + GRID_SIZE / 2);
  const gz = Math.floor(wz / TILE_WORLD_SIZE + GRID_SIZE / 2);
  return [gx, gz];
}

/** Background music tracks available for the game to use. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    name: 'automated_dream',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/automated_dream.mp3',
    description:
      'An intellectually stimulating track with a concrete feel, but still peaceful. Good for strategy and construction sims.',
  },
  {
    name: 'verdant_bloom',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/verdant_bloom.mp3',
    description: 'Relaxing nature-inspired track for calm territorial planning.',
  },
  {
    name: 'chrome_cobblestone',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/chrome_cobblestone.mp3',
    description: 'Smooth jazz with a light industrial undertone.',
  },
];
