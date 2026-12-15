import { HomeArticleRecord } from '../types/home';

export type FloorPlanRoomId =
  | 'camera_matrimoniale'
  | 'camera_maurizio'
  | 'corridoio'
  | 'bagno_1'
  | 'bagno_2'
  | 'camera_roberta'
  | 'soggiorno'
  | 'ripostiglio'
  | 'cucina'
  | 'terrazza_ovest'
  | 'terrazza_est';

export type FloorKind =
  | 'parquet'
  | 'corridor'
  | 'tile_bath'
  | 'tile_kitchen'
  | 'tile_utility'
  | 'terrace';

export interface FloorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FloorPoint {
  x: number;
  y: number;
}

export interface FloorDoorway {
  id: string;
  orientation: 'v' | 'h';
  /** Coordinate along perpendicular axis (x for vertical wall, y for horizontal wall) */
  pos: number;
  /** Start and end along the wall axis */
  start: number;
  end: number;
  isWidePassage?: boolean;
  isFrenchDoor?: boolean;
  isWindow?: boolean;
  sillHeightM?: number;
  swingDirection?: 'in' | 'out';
  /** Swing side in coordinate direction (-1 = west/north, +1 = east/south) */
  swingSide?: -1 | 1;
  isSliding?: boolean;
  slideDirection?: 'west' | 'east' | 'north' | 'south';
  heightM?: number;
  frameTopM?: number;
  frameSideM?: number;
  label?: string;
}

export interface FloorWallSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  exterior?: boolean;
  kind?: 'interior' | 'exterior' | 'parapet';
  roomIds: FloorPlanRoomId[];
  label?: string;
  /** Index of the edge in the source room's polygon when dynamically generated (e.g. terrace parapets) */
  polygonEdgeIndex?: number;
  /** Optional index inside TerraceEdgeRun.items when split by terrace columns/segments */
  runItemIndex?: number;
}

export interface ResolvedWallSegment extends FloorWallSegment {
  length: number;
  continuousLength: number;
  continuousSpanCount: number;
  orientation: 'h' | 'v' | 'diag';
  midX: number;
  midY: number;
  heightM: number;
}

export interface FloorPlanRoom {
  id: FloorPlanRoomId;
  name: string;
  shortName: string;
  zone: 'Zona Notte' | 'Zona Giorno' | 'Servizi' | 'Esterni';
  climateZone: 'notte' | 'giorno' | 'nessuna';
  isOutdoor?: boolean;
  /** Matches `HomeArticleRecord.room` / `HOME_ROOMS` identifiers (case-insensitive) */
  articleRoomKeys: string[];
  rects: FloorRect[];
  polygon?: FloorPoint[];
  defaultPolygon?: FloorPoint[];
  labelPos: { x: number; y: number };
  areaSqm: number;
  dimensionsLabel: string;
  fill2d: string;
  fill2dDark: string;
  stroke2d: string;
  accentColor: string;
  floorKind: FloorKind;
  description: string;
}

export interface ResolvedFloorPlanRoom extends FloorPlanRoom {
  /** Non-overlapping rects for Z-fight-free 3D floor rendering */
  clippedRects: FloorRect[];
  /** Ordered clockwise outer boundary polygon vertices */
  polygon: FloorPoint[];
  isOrthogonal: boolean;
  perimeterM: number;
  ceilingHeight: number;
  volumeMc: number;
  isCustomized: boolean;
  boundingBox: FloorRect;
}

export interface FloorFurnitureItem {
  id: string;
  roomId: FloorPlanRoomId;
  kind:
    | 'double_bed'
    | 'nightstand'
    | 'sofa_l'
    | 'sofa_2'
    | 'piano'
    | 'coffee_table'
    | 'desk_lamp'
    | 'toilet'
    | 'vanity'
    | 'kitchen_counter'
    | 'shelf';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Facing angle in radians around Y in 3D / orientation hint */
  facingDeg?: number;
}

export interface FloorNoGoZone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CustomMeasurementSegment {
  id: string;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TerraceRunItem {
  kind: 'segment' | 'column';
  /** Length along the terrace edge in meters (width for a column) */
  lengthM: number;
  /** Depth perpendicular to the edge in meters (columns only) */
  depthM?: number;
}

export interface TerraceEdgeRun {
  edgeIndex: number;
  anchor?: 'start' | 'end';
  items: TerraceRunItem[];
}

export interface ResolvedFloorColumn {
  id: string;
  roomId: FloorPlanRoomId;
  edgeIndex: number;
  x: number;
  y: number;
  widthM: number;
  depthM: number;
  angleRad: number;
  heightM: number;
  label: string;
}

export interface RoomOverride {
  name?: string;
  shortName?: string;
  rects?: FloorRect[];
  polygon?: FloorPoint[];
  description?: string;
  ceilingHeight?: number;
  edgeRuns?: TerraceEdgeRun[];
  openEdges?: number[];
}

export interface SnackDividerConfig {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
}

export interface DoorOverride {
  start: number;
  end: number;
  heightM?: number;
  frameTopM?: number;
  frameSideM?: number;
}

export interface HouseFloorplanCustomization {
  ceilingHeight: number;
  roomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>>;
  doorOverrides?: Record<string, DoorOverride>;
  hiddenWallIds?: string[];
  customSegments: CustomMeasurementSegment[];
  snackDivider: SnackDividerConfig | null;
}

export interface FloorPlanBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface ResolvedFloorPlanState {
  rooms: ResolvedFloorPlanRoom[];
  walls: ResolvedWallSegment[];
  openBoundaries: ResolvedWallSegment[];
  hiddenWallIds: string[];
  columns: ResolvedFloorColumn[];
  doors: FloorDoorway[];
  bounds: FloorPlanBounds;
  ceilingHeight: number;
  totalInteriorSqm: number;
  totalOutdoorSqm: number;
  totalSqm: number;
  snackDivider: SnackDividerConfig | null;
  customSegments: CustomMeasurementSegment[];
}

export const FLOORPLAN_CEILING_HEIGHT_M = 2.7;
export const FLOORPLAN_PARAPET_HEIGHT_M = 1.05;
export const HOUSE_FLOORPLAN_CUSTOM_STORAGE_KEY = 'myhome_house_floorplan_custom_v1';
export const HOUSE_FLOORPLAN_DOC_ID = 'house_floorplan_state';
export const SYSTEM_ROOM_MAPPA = '__mappa__';

/** Fixed 3D origin centered on main building footprint so adding/resizing terraces never jumps camera origin */
export const FLOORPLAN_3D_ORIGIN = {
  x: 4.35,
  y: 7.675,
};

export const FLOORPLAN_BOUNDS: FloorPlanBounds = {
  minX: -1.5,
  maxX: 10.15,
  minY: -1.45,
  maxY: 15.35,
  width: 11.65,
  height: 16.8,
  centerX: 4.325,
  centerY: 6.95,
};

export const ROBOT_ORIGINAL_MAP_IMAGE = '/assets/aistudio/IMG_7439_a346993a.jpg';

export function mapTo3dX(x: number): number {
  return x - FLOORPLAN_3D_ORIGIN.x;
}

export function mapTo3dZ(y: number): number {
  return y - FLOORPLAN_3D_ORIGIN.y;
}

export function formatMeters(meters: number, decimals = 2): string {
  return `${meters.toFixed(decimals).replace('.', ',')} m`;
}

export function formatCentimeters(meters: number): string {
  const cm = Math.round(meters * 1000) / 10;
  if (Math.abs(cm - Math.round(cm)) >= 0.05) {
    return `${cm.toFixed(1).replace('.', ',')} cm`;
  }
  return `${Math.round(cm)} cm`;
}

export function snapMetric(value: number, step = 0.05): number {
  return Math.round(value / step) * step;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export const FLOORPLAN_ROOMS: FloorPlanRoom[] = [
  {
    id: 'camera_matrimoniale',
    name: 'Camera Matrimoniale',
    shortName: 'Matrimoniale',
    zone: 'Zona Notte',
    climateZone: 'notte',
    articleRoomKeys: ['matrimoniale', 'camera matrimoniale', 'stanza_matrimoniale'],
    rects: [{ x: 0.0, y: 0.0, w: 4.3, h: 3.7 }],
    labelPos: { x: 2.15, y: 2.85 },
    areaSqm: 15.9,
    dimensionsLabel: '4,30 × 3,70 m',
    fill2d: '#c7d2fe',
    fill2dDark: '#4338ca',
    stroke2d: '#312e81',
    accentColor: '#6366f1',
    floorKind: 'parquet',
    description: 'Camera principale con letto matrimoniale orientato a nord-est e accesso sul corridoio.',
  },
  {
    id: 'camera_maurizio',
    name: 'Camera Maurizio',
    shortName: 'Maurizio',
    zone: 'Zona Notte',
    climateZone: 'notte',
    articleRoomKeys: ['maurizio', 'camera maurizio', 'stanza_maurizio'],
    rects: [
      { x: 4.3, y: 0.0, w: 4.4, h: 2.8 },
      { x: 5.55, y: 2.8, w: 3.15, h: 0.55 },
    ],
    labelPos: { x: 6.5, y: 1.55 },
    areaSqm: 14.1,
    dimensionsLabel: '4,40 × 3,35 m',
    fill2d: '#bae6fd',
    fill2dDark: '#0369a1',
    stroke2d: '#0c4a6e',
    accentColor: '#0ea5e9',
    floorKind: 'parquet',
    description: 'Stanza sul lato nord-est collegata alla testata superiore del corridoio.',
  },
  {
    id: 'corridoio',
    name: 'Corridoio',
    shortName: 'Corridoio',
    zone: 'Servizi',
    climateZone: 'nessuna',
    articleRoomKeys: ['corridoio'],
    rects: [{ x: 4.2, y: 2.8, w: 1.35, h: 4.2 }],
    labelPos: { x: 4.88, y: 4.9 },
    areaSqm: 5.7,
    dimensionsLabel: '1,35 × 4,20 m',
    fill2d: '#bfe8ff',
    fill2dDark: '#0284c7',
    stroke2d: '#075985',
    accentColor: '#38bdf8',
    floorKind: 'corridor',
    description: 'Disimpegno centrale che collega tutte le camere e i due bagni al soggiorno.',
  },
  {
    id: 'bagno_1',
    name: 'Bagno 1',
    shortName: 'Bagno 1',
    zone: 'Servizi',
    climateZone: 'notte',
    articleRoomKeys: ['bagno1', 'bagno 1'],
    rects: [{ x: 5.55, y: 3.35, w: 3.15, h: 1.8 }],
    labelPos: { x: 7.12, y: 4.15 },
    areaSqm: 5.7,
    dimensionsLabel: '3,15 × 1,80 m',
    fill2d: '#e9d5ff',
    fill2dDark: '#7e22ce',
    stroke2d: '#581c87',
    accentColor: '#a855f7',
    floorKind: 'tile_bath',
    description: 'Bagno principale nella zona notte superiore con accesso dal corridoio.',
  },
  {
    id: 'bagno_2',
    name: 'Bagno 2',
    shortName: 'Bagno 2',
    zone: 'Servizi',
    climateZone: 'notte',
    articleRoomKeys: ['bagno2', 'bagno 2'],
    rects: [{ x: 5.55, y: 5.15, w: 3.15, h: 1.85 }],
    labelPos: { x: 7.12, y: 6.18 },
    areaSqm: 5.8,
    dimensionsLabel: '3,15 × 1,85 m',
    fill2d: '#bae6e3',
    fill2dDark: '#0f766e',
    stroke2d: '#134e4a',
    accentColor: '#14b8a6',
    floorKind: 'tile_bath',
    description: 'Secondo bagno adiacente al soggiorno e al corridoio.',
  },
  {
    id: 'camera_roberta',
    name: 'Camera Roberta',
    shortName: 'Roberta',
    zone: 'Zona Notte',
    climateZone: 'notte',
    articleRoomKeys: ['roberta', 'camera roberta', 'stanza_roberta'],
    rects: [{ x: 0.0, y: 4.3, w: 4.2, h: 2.7 }],
    labelPos: { x: 2.05, y: 5.25 },
    areaSqm: 11.3,
    dimensionsLabel: '4,20 × 2,70 m',
    fill2d: '#bbf7d0',
    fill2dDark: '#15803d',
    stroke2d: '#14532d',
    accentColor: '#22c55e',
    floorKind: 'parquet',
    description: 'Stanza di Roberta con divano sulla parete sud e ingresso dal corridoio.',
  },
  {
    id: 'soggiorno',
    name: 'Soggiorno',
    shortName: 'Soggiorno',
    zone: 'Zona Giorno',
    climateZone: 'giorno',
    articleRoomKeys: ['salone', 'soggiorno'],
    rects: [
      { x: 0.9, y: 7.0, w: 6.85, h: 5.5 },
      { x: 3.5, y: 12.5, w: 4.25, h: 0.9 },
    ],
    defaultPolygon: [
      { x: 0.9, y: 7.0 },
      { x: 7.75, y: 7.0 },
      { x: 7.75, y: 13.4 },
      { x: 6.26, y: 13.4 },
      { x: 3.5, y: 13.4 },
      { x: 3.5, y: 12.5 },
      { x: 0.9, y: 12.5 },
    ],
    labelPos: { x: 4.55, y: 10.1 },
    areaSqm: 41.5,
    dimensionsLabel: '6,85 × 6,40 m',
    fill2d: '#b8c0ff',
    fill2dDark: '#3730a3',
    stroke2d: '#1e1b4b',
    accentColor: '#4f46e5',
    floorKind: 'parquet',
    description:
      'Ampio salone con divano ad L su tappeto, pianoforte, tavolo, base di ricarica del robottino e uscita sulle due terrazze est e ovest.',
  },
  {
    id: 'ripostiglio',
    name: 'Ripostiglio',
    shortName: 'Ripostiglio',
    zone: 'Servizi',
    climateZone: 'nessuna',
    articleRoomKeys: ['ripostiglio'],
    rects: [{ x: 0.9, y: 12.5, w: 2.6, h: 0.9 }],
    labelPos: { x: 2.2, y: 12.96 },
    areaSqm: 2.3,
    dimensionsLabel: '2,60 × 0,90 m',
    fill2d: '#ccfbf1',
    fill2dDark: '#0f766e',
    stroke2d: '#115e59',
    accentColor: '#0d9488',
    floorKind: 'tile_utility',
    description: 'Vano ripostiglio nell’angolo sud-ovest del soggiorno.',
  },
  {
    id: 'cucina',
    name: 'Cucina',
    shortName: 'Cucina',
    zone: 'Zona Giorno',
    climateZone: 'giorno',
    articleRoomKeys: ['cucina'],
    rects: [{ x: 6.15, y: 13.4, w: 1.6, h: 1.95 }],
    labelPos: { x: 6.95, y: 14.38 },
    areaSqm: 3.1,
    dimensionsLabel: '1,60 × 1,95 m',
    fill2d: '#ddd6fe',
    fill2dDark: '#6d28d9',
    stroke2d: '#4c1d95',
    accentColor: '#8b5cf6',
    floorKind: 'tile_kitchen',
    description:
      'Zona cucina collegata al soggiorno; puoi estenderne il perimetro fino al piano snack tramite "Definisci stanza".',
  },
  {
    id: 'terrazza_ovest',
    name: 'Terrazza Ovest',
    shortName: 'Terrazza O',
    zone: 'Esterni',
    climateZone: 'nessuna',
    isOutdoor: true,
    articleRoomKeys: ['terrazza_ovest', 'terrazza ovest', 'terrazzo ovest', 'balcone ovest'],
    rects: [
      { x: -1.5, y: 0.0, w: 1.5, h: 7.0 },
      { x: -1.5, y: 7.0, w: 2.4, h: 6.4 },
    ],
    labelPos: { x: -0.35, y: 10.1 },
    areaSqm: 25.9,
    dimensionsLabel: '2,40 × 13,40 m',
    fill2d: '#fde68a',
    fill2dDark: '#78350f',
    stroke2d: '#92400e',
    accentColor: '#d97706',
    floorKind: 'terrace',
    description:
      'Terrazza lunga sul lato ovest che costeggia soggiorno, camera Roberta e arriva fino a tutta la camera matrimoniale.',
  },
  {
    id: 'terrazza_est',
    name: 'Terrazza Est',
    shortName: 'Terrazza E',
    zone: 'Esterni',
    climateZone: 'nessuna',
    isOutdoor: true,
    articleRoomKeys: ['terrazza_est', 'terrazza est', 'terrazzo est', 'balcone est'],
    rects: [
      { x: 7.75, y: 7.0, w: 2.4, h: 8.35 },
      { x: 8.7, y: 0.0, w: 1.45, h: 7.0 },
      { x: 4.3, y: -1.45, w: 5.85, h: 1.45 },
    ],
    labelPos: { x: 8.95, y: 11.18 },
    areaSqm: 38.7,
    dimensionsLabel: '5,85 × 16,80 m',
    fill2d: '#fed7aa',
    fill2dDark: '#7c2d12',
    stroke2d: '#9a3412',
    accentColor: '#ea580c',
    floorKind: 'terrace',
    description:
      'Terrazza sul lato est adiacente a cucina, soggiorno e bagni che sale e gira sull’angolo nord fino a coprire tutta la camera di Maurizio.',
  },
];

export const FLOORPLAN_DOORS: FloorDoorway[] = [
  { id: 'd_matrimoniale', orientation: 'v', pos: 4.3, start: 2.88, end: 3.56, label: 'Porta Matrimoniale' },
  {
    id: 'd_maurizio',
    orientation: 'h',
    pos: 2.8,
    start: 4.46,
    end: 5.28,
    heightM: 2.1,
    frameTopM: 0.09,
    frameSideM: 0.085,
    label: 'Porta Maurizio',
  },
  {
    id: 'd_bagno1',
    orientation: 'v',
    pos: 5.55,
    start: 3.65,
    end: 4.35,
    isSliding: true,
    slideDirection: 'south',
    label: 'Porta scorrevole Bagno 1',
  },
  { id: 'd_roberta', orientation: 'v', pos: 4.2, start: 4.68, end: 5.44, label: 'Porta Roberta' },
  {
    id: 'd_bagno2',
    orientation: 'v',
    pos: 5.55,
    start: 5.65,
    end: 6.35,
    isSliding: true,
    slideDirection: 'north',
    label: 'Porta scorrevole Bagno 2',
  },
  {
    id: 'd_corridoio_soggiorno',
    orientation: 'h',
    pos: 7.0,
    start: 4.32,
    end: 5.44,
    isSliding: true,
    slideDirection: 'west',
    label: 'Porta scorrevole Corridoio',
  },
  {
    id: 'd_ripostiglio',
    orientation: 'v',
    pos: 3.5,
    start: 12.6,
    end: 13.25,
    swingDirection: 'out',
    swingSide: 1,
    label: 'Porta Ripostiglio',
  },
  {
    id: 'd_cucina',
    orientation: 'h',
    pos: 13.4,
    start: 6.26,
    end: 7.62,
    isWidePassage: true,
    label: 'Passaggio Cucina',
  },
  {
    id: 'd_ingresso',
    orientation: 'h',
    pos: 13.4,
    start: 4.32,
    end: 5.44,
    swingDirection: 'in',
    swingSide: -1,
    heightM: 2.15,
    label: 'Porta ingresso',
  },
  {
    id: 'd_terrazza_ovest',
    orientation: 'v',
    pos: 0.9,
    start: 8.35,
    end: 10.15,
    isWidePassage: true,
    isFrenchDoor: true,
    isSliding: true,
    heightM: 2.4,
    label: 'Vetrata Terrazza Ovest',
  },
  {
    id: 'd_terrazza_est',
    orientation: 'v',
    pos: 7.75,
    start: 8.35,
    end: 10.15,
    isWidePassage: true,
    isFrenchDoor: true,
    isSliding: true,
    heightM: 2.4,
    label: 'Vetrata Terrazza Est',
  },
  {
    id: 'd_vetrata_matrimoniale',
    orientation: 'v',
    pos: 0.0,
    start: 1.0,
    end: 2.6,
    isFrenchDoor: true,
    isSliding: true,
    slideDirection: 'south',
    heightM: 2.4,
    label: 'Vetrata scorrevole Matrimoniale',
  },
  {
    id: 'd_vetrata_roberta',
    orientation: 'v',
    pos: 0.0,
    start: 5.05,
    end: 6.25,
    isFrenchDoor: true,
    swingDirection: 'in',
    swingSide: 1,
    heightM: 2.4,
    label: 'Vetrata Camera Roberta',
  },
  {
    id: 'd_vetrata_maurizio',
    orientation: 'h',
    pos: 0.0,
    start: 5.9,
    end: 7.1,
    isFrenchDoor: true,
    swingDirection: 'in',
    swingSide: 1,
    heightM: 2.4,
    label: 'Vetrata Camera Maurizio',
  },
  {
    id: 'd_finestra_bagno1',
    orientation: 'v',
    pos: 8.7,
    start: 3.6,
    end: 4.35,
    isWindow: true,
    swingDirection: 'in',
    swingSide: -1,
    sillHeightM: 1.05,
    heightM: 2.25,
    label: 'Finestra Bagno 1',
  },
  {
    id: 'd_finestra_bagno2',
    orientation: 'v',
    pos: 8.7,
    start: 5.95,
    end: 6.7,
    isWindow: true,
    swingDirection: 'in',
    swingSide: -1,
    sillHeightM: 1.05,
    heightM: 2.25,
    label: 'Finestra Bagno 2',
  },
];

/** Wall segments already split around doorways so 2D lines and 3D extruded walls match cleanly */
export const FLOORPLAN_WALLS: FloorWallSegment[] = [
  // Camera Matrimoniale perimeter
  {
    id: 'w_matrimoniale_nord',
    x1: 0.0,
    y1: 0.0,
    x2: 4.3,
    y2: 0.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_matrimoniale'],
    label: 'Parete Nord Matrimoniale',
  },
  {
    id: 'w_matrimoniale_ovest_nord',
    x1: 0.0,
    y1: 0.0,
    x2: 0.0,
    y2: 1.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_matrimoniale', 'terrazza_ovest'],
    label: 'Parete Ovest Matrimoniale (nord)',
  },
  {
    id: 'w_matrimoniale_ovest_sud',
    x1: 0.0,
    y1: 2.6,
    x2: 0.0,
    y2: 3.7,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_matrimoniale', 'terrazza_ovest'],
    label: 'Parete Ovest Matrimoniale (sud)',
  },
  {
    id: 'w_matrimoniale_sud',
    x1: 0.0,
    y1: 3.7,
    x2: 4.2,
    y2: 3.7,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_matrimoniale'],
    label: 'Parete Sud Matrimoniale',
  },
  // Divider Matrimoniale / Maurizio & Corridoio (door at 2.88..3.56)
  {
    id: 'w_matrimoniale_maurizio',
    x1: 4.3,
    y1: 0.0,
    x2: 4.3,
    y2: 2.88,
    kind: 'interior',
    roomIds: ['camera_matrimoniale', 'camera_maurizio', 'corridoio'],
    label: 'Parete Matrimoniale / Maurizio',
  },
  {
    id: 'w_matrimoniale_corridoio_stub',
    x1: 4.3,
    y1: 3.56,
    x2: 4.3,
    y2: 3.7,
    kind: 'interior',
    roomIds: ['camera_matrimoniale', 'corridoio'],
    label: 'Spalla porta Matrimoniale',
  },

  // Camera Maurizio outer & internal walls (north vetrata at 5.90..7.10)
  {
    id: 'w_maurizio_nord_ovest',
    x1: 4.3,
    y1: 0.0,
    x2: 5.9,
    y2: 0.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_maurizio', 'terrazza_est'],
    label: 'Parete Nord Maurizio (ovest)',
  },
  {
    id: 'w_maurizio_nord_est',
    x1: 7.1,
    y1: 0.0,
    x2: 8.7,
    y2: 0.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_maurizio', 'terrazza_est'],
    label: 'Parete Nord Maurizio (est)',
  },
  {
    id: 'w_maurizio_est',
    x1: 8.7,
    y1: 0.0,
    x2: 8.7,
    y2: 3.35,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_maurizio'],
    label: 'Parete Est Maurizio',
  },
  // Maurizio / Corridoio top notch (door at 4.46..5.28)
  {
    id: 'w_maurizio_corridoio_sx',
    x1: 4.3,
    y1: 2.8,
    x2: 4.46,
    y2: 2.8,
    kind: 'interior',
    roomIds: ['camera_maurizio', 'corridoio'],
    label: 'Spalla sx porta Maurizio',
  },
  {
    id: 'w_maurizio_corridoio_dx',
    x1: 5.28,
    y1: 2.8,
    x2: 5.55,
    y2: 2.8,
    kind: 'interior',
    roomIds: ['camera_maurizio', 'corridoio'],
    label: 'Spalla dx porta Maurizio',
  },
  {
    id: 'w_maurizio_corridoio_vert',
    x1: 5.55,
    y1: 2.8,
    x2: 5.55,
    y2: 3.35,
    kind: 'interior',
    roomIds: ['camera_maurizio', 'corridoio'],
    label: 'Rientranza Maurizio / Corridoio',
  },
  // Maurizio / Bagno 1
  {
    id: 'w_maurizio_bagno1',
    x1: 5.55,
    y1: 3.35,
    x2: 8.7,
    y2: 3.35,
    kind: 'interior',
    roomIds: ['camera_maurizio', 'bagno_1'],
    label: 'Parete Maurizio / Bagno 1',
  },

  // Corridoio left wall above Roberta (3.7..4.3) and beside Roberta (door 4.68..5.44)
  {
    id: 'w_corridoio_ovest_nord',
    x1: 4.2,
    y1: 3.7,
    x2: 4.2,
    y2: 4.68,
    kind: 'interior',
    roomIds: ['corridoio', 'camera_roberta'],
    label: 'Parete Corridoio / Roberta (nord)',
  },
  {
    id: 'w_corridoio_ovest_sud',
    x1: 4.2,
    y1: 5.44,
    x2: 4.2,
    y2: 7.0,
    kind: 'interior',
    roomIds: ['corridoio', 'camera_roberta'],
    label: 'Parete Corridoio / Roberta (sud)',
  },

  // Corridoio right wall along Bagno 1 & Bagno 2
  {
    id: 'w_corridoio_bagno1_nord',
    x1: 5.55,
    y1: 3.35,
    x2: 5.55,
    y2: 3.65,
    kind: 'interior',
    roomIds: ['corridoio', 'bagno_1'],
    label: 'Spalla nord porta Bagno 1',
  },
  {
    id: 'w_corridoio_bagni_centro',
    x1: 5.55,
    y1: 4.35,
    x2: 5.55,
    y2: 5.65,
    kind: 'interior',
    roomIds: ['corridoio', 'bagno_1', 'bagno_2'],
    label: 'Parete Corridoio tra Bagno 1 e 2',
  },
  {
    id: 'w_corridoio_bagno2_sud',
    x1: 5.55,
    y1: 6.35,
    x2: 5.55,
    y2: 7.0,
    kind: 'interior',
    roomIds: ['corridoio', 'bagno_2'],
    label: 'Spalla sud porta Bagno 2',
  },

  // Bagno 1 outer (window at 3.60..4.35) + divider Bagno 1 / Bagno 2
  {
    id: 'w_bagno1_est_nord',
    x1: 8.7,
    y1: 3.35,
    x2: 8.7,
    y2: 3.6,
    exterior: true,
    kind: 'exterior',
    roomIds: ['bagno_1', 'terrazza_est'],
    label: 'Parete Est Bagno 1 (nord)',
  },
  {
    id: 'w_bagno1_est_sud',
    x1: 8.7,
    y1: 4.35,
    x2: 8.7,
    y2: 5.15,
    exterior: true,
    kind: 'exterior',
    roomIds: ['bagno_1', 'terrazza_est'],
    label: 'Parete Est Bagno 1 (sud)',
  },
  {
    id: 'w_bagno1_bagno2',
    x1: 5.55,
    y1: 5.15,
    x2: 8.7,
    y2: 5.15,
    kind: 'interior',
    roomIds: ['bagno_1', 'bagno_2'],
    label: 'Parete divisoria Bagno 1 / Bagno 2',
  },

  // Bagno 2 outer (window at 5.95..6.70) + bottom wall
  {
    id: 'w_bagno2_est_nord',
    x1: 8.7,
    y1: 5.15,
    x2: 8.7,
    y2: 5.95,
    exterior: true,
    kind: 'exterior',
    roomIds: ['bagno_2', 'terrazza_est'],
    label: 'Parete Est Bagno 2 (nord)',
  },
  {
    id: 'w_bagno2_est_sud',
    x1: 8.7,
    y1: 6.7,
    x2: 8.7,
    y2: 7.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['bagno_2', 'terrazza_est'],
    label: 'Parete Est Bagno 2 (sud)',
  },
  {
    id: 'w_bagno2_sud',
    x1: 5.55,
    y1: 7.0,
    x2: 8.7,
    y2: 7.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['bagno_2', 'soggiorno'],
    label: 'Parete Sud Bagno 2 / Nord Soggiorno',
  },

  // Camera Roberta outer walls (vetrata at 5.05..6.25)
  {
    id: 'w_roberta_nord',
    x1: 0.0,
    y1: 4.3,
    x2: 4.2,
    y2: 4.3,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_roberta'],
    label: 'Parete Nord Roberta',
  },
  {
    id: 'w_roberta_ovest_nord',
    x1: 0.0,
    y1: 4.3,
    x2: 0.0,
    y2: 5.05,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_roberta', 'terrazza_ovest'],
    label: 'Parete Ovest Roberta (nord)',
  },
  {
    id: 'w_roberta_ovest_sud',
    x1: 0.0,
    y1: 6.25,
    x2: 0.0,
    y2: 7.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_roberta', 'terrazza_ovest'],
    label: 'Parete Ovest Roberta (sud)',
  },
  {
    id: 'w_roberta_sud',
    x1: 0.0,
    y1: 7.0,
    x2: 4.32,
    y2: 7.0,
    exterior: true,
    kind: 'exterior',
    roomIds: ['camera_roberta', 'soggiorno'],
    label: 'Parete Sud Roberta / Nord Soggiorno',
  },

  // Corridoio -> Soggiorno bottom right corner
  {
    id: 'w_corridoio_soggiorno_dx',
    x1: 5.44,
    y1: 7.0,
    x2: 5.55,
    y2: 7.0,
    kind: 'interior',
    roomIds: ['corridoio', 'soggiorno'],
    label: 'Spalla est passaggio Corridoio',
  },

  // Soggiorno West outer wall (split around Terrazza Ovest French door 8.35..10.15)
  {
    id: 'w_soggiorno_ovest_nord',
    x1: 0.9,
    y1: 7.0,
    x2: 0.9,
    y2: 8.35,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno', 'terrazza_ovest'],
    label: 'Parete Ovest Soggiorno (nord)',
  },
  {
    id: 'w_soggiorno_ovest_sud',
    x1: 0.9,
    y1: 10.15,
    x2: 0.9,
    y2: 12.5,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno', 'terrazza_ovest'],
    label: 'Parete Ovest Soggiorno (sud)',
  },
  {
    id: 'w_ripostiglio_ovest',
    x1: 0.9,
    y1: 12.5,
    x2: 0.9,
    y2: 13.4,
    exterior: true,
    kind: 'exterior',
    roomIds: ['ripostiglio', 'terrazza_ovest'],
    label: 'Parete Ovest Ripostiglio',
  },

  // Soggiorno East outer wall (split around Terrazza Est French door 8.35..10.15)
  {
    id: 'w_soggiorno_est_nord',
    x1: 7.75,
    y1: 7.0,
    x2: 7.75,
    y2: 8.35,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno', 'terrazza_est'],
    label: 'Parete Est Soggiorno (nord)',
  },
  {
    id: 'w_soggiorno_est_sud',
    x1: 7.75,
    y1: 10.15,
    x2: 7.75,
    y2: 13.4,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno', 'terrazza_est'],
    label: 'Parete Est Soggiorno (sud)',
  },

  // Bottom of Ripostiglio & Soggiorno (open into Cucina at 6.26..7.62)
  {
    id: 'w_ripostiglio_sud',
    x1: 0.9,
    y1: 13.4,
    x2: 3.5,
    y2: 13.4,
    exterior: true,
    kind: 'exterior',
    roomIds: ['ripostiglio'],
    label: 'Parete Sud Ripostiglio',
  },
  {
    id: 'w_soggiorno_sud_sx',
    x1: 3.5,
    y1: 13.4,
    x2: 4.32,
    y2: 13.4,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno'],
    label: 'Parete Sud Soggiorno (ovest)',
  },
  {
    id: 'w_soggiorno_sud_centro',
    x1: 5.44,
    y1: 13.4,
    x2: 6.26,
    y2: 13.4,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno'],
    label: 'Parete Sud Soggiorno (est)',
  },
  {
    id: 'w_soggiorno_sud_dx',
    x1: 7.62,
    y1: 13.4,
    x2: 7.75,
    y2: 13.4,
    exterior: true,
    kind: 'exterior',
    roomIds: ['soggiorno', 'cucina'],
    label: 'Spalla est passaggio Cucina',
  },

  // Ripostiglio partition walls
  {
    id: 'w_ripostiglio_nord',
    x1: 0.9,
    y1: 12.5,
    x2: 3.5,
    y2: 12.5,
    kind: 'interior',
    roomIds: ['ripostiglio', 'soggiorno'],
    label: 'Parete Nord Ripostiglio',
  },
  {
    id: 'w_ripostiglio_est_nord',
    x1: 3.5,
    y1: 12.5,
    x2: 3.5,
    y2: 12.6,
    kind: 'interior',
    roomIds: ['ripostiglio', 'soggiorno'],
    label: 'Spalla nord porta Ripostiglio',
  },
  {
    id: 'w_ripostiglio_est_sud',
    x1: 3.5,
    y1: 13.25,
    x2: 3.5,
    y2: 13.4,
    kind: 'interior',
    roomIds: ['ripostiglio', 'soggiorno'],
    label: 'Spalla sud porta Ripostiglio',
  },

  // Cucina outer walls
  {
    id: 'w_cucina_ovest',
    x1: 6.15,
    y1: 13.4,
    x2: 6.15,
    y2: 15.35,
    exterior: true,
    kind: 'exterior',
    roomIds: ['cucina'],
    label: 'Parete Ovest Cucina',
  },
  {
    id: 'w_cucina_est',
    x1: 7.75,
    y1: 13.4,
    x2: 7.75,
    y2: 15.35,
    exterior: true,
    kind: 'exterior',
    roomIds: ['cucina', 'terrazza_est'],
    label: 'Parete Est Cucina / Terrazza Est',
  },
  {
    id: 'w_cucina_sud',
    x1: 6.15,
    y1: 15.35,
    x2: 7.75,
    y2: 15.35,
    exterior: true,
    kind: 'exterior',
    roomIds: ['cucina'],
    label: 'Parete Sud Cucina',
  },
];

export const FLOORPLAN_RUG: FloorRect = {
  x: 1.28,
  y: 7.55,
  w: 3.55,
  h: 1.85,
};

export const FLOORPLAN_NO_GO_ZONES: FloorNoGoZone[] = [
  { id: 'nogo_mobile_tv', label: 'Zona vietata (parete nord)', x: 6.0, y: 7.08, w: 1.65, h: 0.52 },
  { id: 'nogo_lampada', label: 'Zona vietata (zona sud-est)', x: 5.72, y: 11.15, w: 0.36, h: 0.85 },
];

export const FLOORPLAN_ROBOT_DOCK = {
  x: 5.55,
  y: 7.26,
  w: 0.44,
  h: 0.38,
};

export const FLOORPLAN_ROBOT_POSITION = {
  x: 4.15,
  y: 7.78,
  radius: 0.18,
};

export const FLOORPLAN_ROBOT_PATH: { x: number; y: number }[] = [
  { x: 4.15, y: 7.78 },
  { x: 4.88, y: 7.78 },
  { x: 4.88, y: 6.0 },
  { x: 6.4, y: 6.0 },
  { x: 4.88, y: 6.0 },
  { x: 4.88, y: 5.05 },
  { x: 2.3, y: 5.05 },
  { x: 4.88, y: 5.05 },
  { x: 4.88, y: 4.0 },
  { x: 6.4, y: 4.0 },
  { x: 4.88, y: 4.0 },
  { x: 4.88, y: 3.22 },
  { x: 3.2, y: 3.22 },
  { x: 4.88, y: 3.22 },
  { x: 4.88, y: 1.8 },
  { x: 6.8, y: 1.8 },
  { x: 4.88, y: 1.8 },
  { x: 4.88, y: 8.5 },
  { x: 5.15, y: 10.6 },
  { x: 6.95, y: 12.6 },
  { x: 6.95, y: 14.35 },
  { x: 6.95, y: 12.6 },
  { x: 4.95, y: 10.2 },
  { x: 5.55, y: 7.65 },
];

export const FLOORPLAN_FURNITURE: FloorFurnitureItem[] = [
  {
    id: 'bed_master',
    roomId: 'camera_matrimoniale',
    kind: 'double_bed',
    label: 'Letto matrimoniale',
    x: 1.05,
    y: 0.42,
    w: 2.25,
    h: 1.92,
    facingDeg: 270,
  },
  {
    id: 'sofa_roberta',
    roomId: 'camera_roberta',
    kind: 'sofa_2',
    label: 'Divano Camera Roberta',
    x: 1.15,
    y: 6.05,
    w: 1.85,
    h: 0.78,
    facingDeg: 0,
  },
  {
    id: 'toilet_bagno1',
    roomId: 'bagno_1',
    kind: 'toilet',
    label: 'Sanitari Bagno 1',
    x: 7.72,
    y: 4.46,
    w: 0.85,
    h: 0.54,
    facingDeg: 270,
  },
  {
    id: 'vanity_bagno1',
    roomId: 'bagno_1',
    kind: 'vanity',
    label: 'Lavabo Bagno 1',
    x: 6.2,
    y: 3.45,
    w: 1.2,
    h: 0.48,
    facingDeg: 180,
  },
  {
    id: 'toilet_bagno2',
    roomId: 'bagno_2',
    kind: 'toilet',
    label: 'Sanitari Bagno 2',
    x: 7.72,
    y: 5.34,
    w: 0.85,
    h: 0.54,
    facingDeg: 270,
  },
  {
    id: 'vanity_bagno2',
    roomId: 'bagno_2',
    kind: 'vanity',
    label: 'Lavabo Bagno 2',
    x: 6.2,
    y: 6.45,
    w: 1.2,
    h: 0.48,
    facingDeg: 0,
  },
  {
    id: 'sofa_living',
    roomId: 'soggiorno',
    kind: 'sofa_l',
    label: 'Divano ad L',
    x: 1.32,
    y: 7.95,
    w: 3.05,
    h: 2.45,
    facingDeg: 0,
  },
  {
    id: 'table_living',
    roomId: 'soggiorno',
    kind: 'coffee_table',
    label: 'Tavolo soggiorno',
    x: 5.75,
    y: 8.75,
    w: 0.92,
    h: 1.15,
    facingDeg: 0,
  },
  {
    id: 'piano_living',
    roomId: 'soggiorno',
    kind: 'piano',
    label: 'Pianoforte',
    x: 1.18,
    y: 11.72,
    w: 2.25,
    h: 0.62,
    facingDeg: 180,
  },
  {
    id: 'desk_lamp_living',
    roomId: 'soggiorno',
    kind: 'desk_lamp',
    label: 'Tavolino con lampada',
    x: 6.28,
    y: 11.2,
    w: 1.32,
    h: 0.72,
    facingDeg: 0,
  },
  {
    id: 'shelf_ripostiglio',
    roomId: 'ripostiglio',
    kind: 'shelf',
    label: 'Scaffalatura',
    x: 1.05,
    y: 12.6,
    w: 1.85,
    h: 0.36,
    facingDeg: 180,
  },
  {
    id: 'counter_cucina',
    roomId: 'cucina',
    kind: 'kitchen_counter',
    label: 'Piano cucina',
    x: 7.1,
    y: 13.55,
    w: 0.58,
    h: 1.72,
    facingDeg: 270,
  },
];

export const FLOORPLAN_TOTAL_SQM = Math.round(
  FLOORPLAN_ROOMS.reduce((acc, r) => acc + r.areaSqm, 0) * 10
) / 10;

export function getFloorPlanRoom(id: FloorPlanRoomId | null | undefined): FloorPlanRoom | null {
  if (!id) return null;
  return FLOORPLAN_ROOMS.find((r) => r.id === id) || null;
}

export function getDefaultFloorplanCustomization(): HouseFloorplanCustomization {
  return {
    ceilingHeight: FLOORPLAN_CEILING_HEIGHT_M,
    roomOverrides: {},
    customSegments: [],
    snackDivider: null,
  };
}

/** Exact 2D union area of axis-aligned rectangles using coordinate compression */
export function computeRectsUnionArea(rects: FloorRect[]): number {
  const valid = rects.filter((r) => r.w > 0.001 && r.h > 0.001);
  if (valid.length === 0) return 0;

  const xs = Array.from(
    new Set(valid.flatMap((r) => [round2(r.x), round2(r.x + r.w)]))
  ).sort((a, b) => a - b);
  const ys = Array.from(
    new Set(valid.flatMap((r) => [round2(r.y), round2(r.y + r.h)]))
  ).sort((a, b) => a - b);

  let area = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    if (dx <= 0.0001) continue;
    const midX = (xs[i] + xs[i + 1]) / 2;
    for (let j = 0; j < ys.length - 1; j++) {
      const dy = ys[j + 1] - ys[j];
      if (dy <= 0.0001) continue;
      const midY = (ys[j] + ys[j + 1]) / 2;
      const covered = valid.some(
        (r) => midX >= r.x && midX <= r.x + r.w && midY >= r.y && midY <= r.y + r.h
      );
      if (covered) area += dx * dy;
    }
  }
  return area;
}

/** Exact union perimeter of axis-aligned rectangles */
export function computeRectsUnionPerimeter(rects: FloorRect[]): number {
  const valid = rects.filter((r) => r.w > 0.001 && r.h > 0.001);
  if (valid.length === 0) return 0;

  const xs = Array.from(
    new Set(valid.flatMap((r) => [round2(r.x), round2(r.x + r.w)]))
  ).sort((a, b) => a - b);
  const ys = Array.from(
    new Set(valid.flatMap((r) => [round2(r.y), round2(r.y + r.h)]))
  ).sort((a, b) => a - b);

  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const grid: boolean[][] = Array.from({ length: nx }, (_, i) => {
    const midX = (xs[i] + xs[i + 1]) / 2;
    return Array.from({ length: ny }, (_, j) => {
      const midY = (ys[j] + ys[j + 1]) / 2;
      return valid.some(
        (r) => midX >= r.x && midX <= r.x + r.w && midY >= r.y && midY <= r.y + r.h
      );
    });
  });

  let perim = 0;
  for (let i = 0; i < nx; i++) {
    const dx = xs[i + 1] - xs[i];
    for (let j = 0; j < ny; j++) {
      if (!grid[i][j]) continue;
      const dy = ys[j + 1] - ys[j];
      if (i === 0 || !grid[i - 1][j]) perim += dy;
      if (i === nx - 1 || !grid[i + 1][j]) perim += dy;
      if (j === 0 || !grid[i][j - 1]) perim += dx;
      if (j === ny - 1 || !grid[i][j + 1]) perim += dx;
    }
  }
  return perim;
}

/** Subtracts `subtractor` from `base`, returning non-overlapping rectangles */
function subtractSingleRect(base: FloorRect, sub: FloorRect): FloorRect[] {
  const bx1 = base.x;
  const by1 = base.y;
  const bx2 = base.x + base.w;
  const by2 = base.y + base.h;

  const ix1 = Math.max(bx1, sub.x);
  const iy1 = Math.max(by1, sub.y);
  const ix2 = Math.min(bx2, sub.x + sub.w);
  const iy2 = Math.min(by2, sub.y + sub.h);

  if (ix2 - ix1 <= 0.005 || iy2 - iy1 <= 0.005) {
    return [base];
  }

  const out: FloorRect[] = [];
  if (iy1 - by1 > 0.005) {
    out.push({ x: bx1, y: by1, w: bx2 - bx1, h: iy1 - by1 });
  }
  if (by2 - iy2 > 0.005) {
    out.push({ x: bx1, y: iy2, w: bx2 - bx1, h: by2 - iy2 });
  }
  if (ix1 - bx1 > 0.005) {
    out.push({ x: bx1, y: iy1, w: ix1 - bx1, h: iy2 - iy1 });
  }
  if (bx2 - ix2 > 0.005) {
    out.push({ x: ix2, y: iy1, w: bx2 - ix2, h: iy2 - iy1 });
  }
  return out;
}

export function subtractRects(baseRects: FloorRect[], subtractors: FloorRect[]): FloorRect[] {
  let result = baseRects.map((r) => ({ ...r }));
  for (const sub of subtractors) {
    if (sub.w <= 0.005 || sub.h <= 0.005) continue;
    const next: FloorRect[] = [];
    for (const r of result) {
      next.push(...subtractSingleRect(r, sub));
    }
    result = next;
  }
  return result.filter((r) => r.w > 0.01 && r.h > 0.01);
}

export function computeRectsBoundingBox(rects: FloorRect[]): FloorRect {
  const valid = rects.filter((r) => r.w > 0.001 && r.h > 0.001);
  if (valid.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const minX = Math.min(...valid.map((r) => r.x));
  const minY = Math.min(...valid.map((r) => r.y));
  const maxX = Math.max(...valid.map((r) => r.x + r.w));
  const maxY = Math.max(...valid.map((r) => r.y + r.h));
  return {
    x: round2(minX),
    y: round2(minY),
    w: round2(maxX - minX),
    h: round2(maxY - minY),
  };
}

function computeRectsCentroid(rects: FloorRect[]): { x: number; y: number } {
  const valid = rects.filter((r) => r.w > 0.001 && r.h > 0.001);
  if (valid.length === 0) return { x: 0, y: 0 };
  let totalArea = 0;
  let sx = 0;
  let sy = 0;
  for (const r of valid) {
    const a = r.w * r.h;
    totalArea += a;
    sx += (r.x + r.w / 2) * a;
    sy += (r.y + r.h / 2) * a;
  }
  if (totalArea <= 0.0001) return { x: valid[0].x, y: valid[0].y };
  return {
    x: round2(sx / totalArea),
    y: round2(sy / totalArea),
  };
}

export function computePolygonSignedArea(pts: FloorPoint[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

export function computePolygonArea(pts: FloorPoint[]): number {
  return Math.abs(computePolygonSignedArea(pts));
}

export function computePolygonPerimeter(pts: FloorPoint[]): number {
  if (pts.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return sum;
}

export function computePolygonBoundingBox(pts: FloorPoint[]): FloorRect {
  if (pts.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const minX = Math.min(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxX = Math.max(...pts.map((p) => p.x));
  const maxY = Math.max(...pts.map((p) => p.y));
  return {
    x: round2(minX),
    y: round2(minY),
    w: round2(maxX - minX),
    h: round2(maxY - minY),
  };
}

export function computePolygonCentroid(pts: FloorPoint[]): FloorPoint {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length < 3) {
    return {
      x: round2(pts.reduce((s, p) => s + p.x, 0) / pts.length),
      y: round2(pts.reduce((s, p) => s + p.y, 0) / pts.length),
    };
  }
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const cross = a.x * b.y - b.x * a.y;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(twiceArea) < 0.0001) {
    const box = computePolygonBoundingBox(pts);
    return { x: round2(box.x + box.w / 2), y: round2(box.y + box.h / 2) };
  }
  return {
    x: round2(cx / (3 * twiceArea)),
    y: round2(cy / (3 * twiceArea)),
  };
}

export function cleanPolygonVertices(
  pts: FloorPoint[],
  removeCollinear = false
): FloorPoint[] {
  const rounded = pts.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  const deduped: FloorPoint[] = [];
  for (const p of rounded) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) >= 0.03) {
      deduped.push(p);
    }
  }
  if (
    deduped.length > 1 &&
    Math.hypot(deduped[0].x - deduped[deduped.length - 1].x, deduped[0].y - deduped[deduped.length - 1].y) <
      0.03
  ) {
    deduped.pop();
  }
  if (!removeCollinear || deduped.length < 3) return deduped;

  const out: FloorPoint[] = [];
  for (let i = 0; i < deduped.length; i++) {
    const prev = deduped[(i - 1 + deduped.length) % deduped.length];
    const curr = deduped[i];
    const next = deduped[(i + 1) % deduped.length];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 0.01 || l2 < 0.01) continue;
    const cross = Math.abs((v1x * v2y - v1y * v2x) / (l1 * l2));
    const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
    // Drop only straight collinear continuations (dot > 0, cross ~ 0)
    if (cross < 0.005 && dot > 0) continue;
    out.push(curr);
  }
  return out.length >= 3 ? out : deduped;
}

export function ensureClockwisePolygon(pts: FloorPoint[]): FloorPoint[] {
  if (pts.length < 3) return pts.map((p) => ({ ...p }));
  // In screen/SVG (+X east, +Y south), clockwise outer boundary has POSITIVE signed area
  if (computePolygonSignedArea(pts) < 0) {
    return [...pts].reverse().map((p) => ({ ...p }));
  }
  return pts.map((p) => ({ ...p }));
}

export function isOrthogonalPolygon(pts: FloorPoint[]): boolean {
  if (pts.length < 4) return false;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    if (dx > 0.02 && dy > 0.02) return false;
  }
  return true;
}

function isPointInPolygon(x: number, y: number, poly: FloorPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Converts connected orthogonal FloorRects into an ordered clockwise outer boundary polygon */
export function rectsToPolygon(rects: FloorRect[]): FloorPoint[] {
  const valid = rects.filter((r) => r.w > 0.02 && r.h > 0.02);
  if (valid.length === 0) return [];
  if (valid.length === 1) {
    const r = valid[0];
    return [
      { x: round2(r.x), y: round2(r.y) },
      { x: round2(r.x + r.w), y: round2(r.y) },
      { x: round2(r.x + r.w), y: round2(r.y + r.h) },
      { x: round2(r.x), y: round2(r.y + r.h) },
    ];
  }

  const xs = Array.from(
    new Set(valid.flatMap((r) => [round2(r.x), round2(r.x + r.w)]))
  ).sort((a, b) => a - b);
  const ys = Array.from(
    new Set(valid.flatMap((r) => [round2(r.y), round2(r.y + r.h)]))
  ).sort((a, b) => a - b);

  const nx = xs.length - 1;
  const ny = ys.length - 1;
  if (nx <= 0 || ny <= 0) return [];

  const grid: boolean[][] = Array.from({ length: nx }, (_, i) => {
    const mx = (xs[i] + xs[i + 1]) / 2;
    return Array.from({ length: ny }, (_, j) => {
      const my = (ys[j] + ys[j + 1]) / 2;
      return valid.some(
        (r) => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h
      );
    });
  });

  type DirEdge = { x1: number; y1: number; x2: number; y2: number };
  const edges: DirEdge[] = [];

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (!grid[i][j]) continue;
      // Clockwise edges in +X right, +Y down
      if (j === 0 || !grid[i][j - 1]) {
        edges.push({ x1: xs[i], y1: ys[j], x2: xs[i + 1], y2: ys[j] });
      }
      if (i === nx - 1 || !grid[i + 1][j]) {
        edges.push({ x1: xs[i + 1], y1: ys[j], x2: xs[i + 1], y2: ys[j + 1] });
      }
      if (j === ny - 1 || !grid[i][j + 1]) {
        edges.push({ x1: xs[i + 1], y1: ys[j + 1], x2: xs[i], y2: ys[j + 1] });
      }
      if (i === 0 || !grid[i - 1][j]) {
        edges.push({ x1: xs[i], y1: ys[j + 1], x2: xs[i], y2: ys[j] });
      }
    }
  }

  if (edges.length === 0) return [];

  const ptKey = (x: number, y: number) => `${round2(x)}:${round2(y)}`;
  const adj = new Map<string, DirEdge[]>();
  for (const e of edges) {
    const k = ptKey(e.x1, e.y1);
    const list = adj.get(k) || [];
    list.push(e);
    adj.set(k, list);
  }

  const used = new Set<DirEdge>();
  const loops: FloorPoint[][] = [];

  for (const startEdge of edges) {
    if (used.has(startEdge)) continue;
    const loop: FloorPoint[] = [];
    let curr: DirEdge | undefined = startEdge;
    let guard = 0;
    while (curr && !used.has(curr) && guard < edges.length + 5) {
      const activeEdge: DirEdge = curr;
      used.add(activeEdge);
      loop.push({ x: activeEdge.x1, y: activeEdge.y1 });
      const candidates: DirEdge[] = (adj.get(ptKey(activeEdge.x2, activeEdge.y2)) || []).filter(
        (e) => !used.has(e)
      );
      if (candidates.length === 0) break;
      let nextEdge: DirEdge | undefined;
      if (candidates.length === 1) {
        nextEdge = candidates[0];
      } else {
        // Turn right-most (stay on outer loop if vertex pinched)
        const dx: number = activeEdge.x2 - activeEdge.x1;
        const dy: number = activeEdge.y2 - activeEdge.y1;
        nextEdge = candidates.sort((a: DirEdge, b: DirEdge): number => {
          const crossA = dx * (a.y2 - a.y1) - dy * (a.x2 - a.x1);
          const crossB = dx * (b.y2 - b.y1) - dy * (b.x2 - b.x1);
          return crossB - crossA;
        })[0];
      }
      curr = nextEdge;
      guard++;
    }
    const cleaned = cleanPolygonVertices(loop, true);
    if (cleaned.length >= 3) loops.push(cleaned);
  }

  if (loops.length === 0) {
    const box = computeRectsBoundingBox(valid);
    return [
      { x: box.x, y: box.y },
      { x: round2(box.x + box.w), y: box.y },
      { x: round2(box.x + box.w), y: round2(box.y + box.h) },
      { x: box.x, y: round2(box.y + box.h) },
    ];
  }

  // Pick largest outer loop by area
  loops.sort((a, b) => computePolygonArea(b) - computePolygonArea(a));
  return ensureClockwisePolygon(loops[0]);
}

/** Decomposes an orthogonal polygon into non-overlapping horizontal rectangles */
export function polygonToHorizontalRects(pts: FloorPoint[]): FloorRect[] {
  if (pts.length < 3) return [];
  if (!isOrthogonalPolygon(pts)) {
    const box = computePolygonBoundingBox(pts);
    return box.w > 0.02 && box.h > 0.02 ? [box] : [];
  }

  const xs = Array.from(new Set(pts.map((p) => round2(p.x)))).sort((a, b) => a - b);
  const ys = Array.from(new Set(pts.map((p) => round2(p.y)))).sort((a, b) => a - b);
  if (xs.length < 2 || ys.length < 2) return [];

  const rowRects: FloorRect[] = [];
  for (let j = 0; j < ys.length - 1; j++) {
    const y0 = ys[j];
    const y1 = ys[j + 1];
    const h = round2(y1 - y0);
    if (h < 0.02) continue;
    const midY = (y0 + y1) / 2;

    let runStart: number | null = null;
    for (let i = 0; i < xs.length - 1; i++) {
      const midX = (xs[i] + xs[i + 1]) / 2;
      const inside = isPointInPolygon(midX, midY, pts);
      if (inside && runStart === null) {
        runStart = xs[i];
      } else if (!inside && runStart !== null) {
        rowRects.push({
          x: round2(runStart),
          y: round2(y0),
          w: round2(xs[i] - runStart),
          h,
        });
        runStart = null;
      }
    }
    if (runStart !== null) {
      rowRects.push({
        x: round2(runStart),
        y: round2(y0),
        w: round2(xs[xs.length - 1] - runStart),
        h,
      });
    }
  }

  // Merge vertically contiguous strips with identical x and w
  const merged: FloorRect[] = [];
  for (const r of rowRects) {
    const match = merged.find(
      (m) =>
        Math.abs(m.x - r.x) < 0.01 &&
        Math.abs(m.w - r.w) < 0.01 &&
        Math.abs(m.y + m.h - r.y) < 0.01
    );
    if (match) {
      match.h = round2(match.h + r.h);
    } else {
      merged.push({ ...r });
    }
  }
  return merged.filter((r) => r.w > 0.02 && r.h > 0.02);
}

/** Outward unit normal for edge `edgeIdx` of a clockwise SVG polygon */
export function getPolygonEdgeNormal(
  pts: FloorPoint[],
  edgeIdx: number
): { nx: number; ny: number; tx: number; ty: number; length: number } {
  const n = pts.length;
  const a = pts[edgeIdx % n];
  const b = pts[(edgeIdx + 1) % n];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return { nx: 0, ny: 0, tx: 1, ty: 0, length: 0 };
  const tx = dx / length;
  const ty = dy / length;
  // Clockwise +X right / +Y down => outward normal is (ty, -tx)
  const sign = computePolygonSignedArea(pts) >= 0 ? 1 : -1;
  return {
    nx: ty * sign,
    ny: -tx * sign,
    tx,
    ty,
    length,
  };
}

export function describePolygonEdgeSide(nx: number, ny: number): string {
  if (Math.abs(nx) >= Math.abs(ny)) {
    return nx >= 0 ? 'Est' : 'Ovest';
  }
  return ny >= 0 ? 'Sud' : 'Nord';
}

export function describePolygonEdgeAnchorLabels(
  pts: FloorPoint[],
  edgeIdx: number
): { startLabel: string; endLabel: string } {
  const n = pts.length;
  if (n < 2) return { startLabel: 'Inizio', endLabel: 'Fine' };
  const a = pts[edgeIdx % n];
  const b = pts[(edgeIdx + 1) % n];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { startLabel: 'lato Ovest', endLabel: 'lato Est' }
      : { startLabel: 'lato Est', endLabel: 'lato Ovest' };
  }
  return dy >= 0
    ? { startLabel: 'lato Nord', endLabel: 'lato Sud' }
    : { startLabel: 'lato Sud', endLabel: 'lato Nord' };
}

function intersectLines(
  p1: FloorPoint,
  d1x: number,
  d1y: number,
  p2: FloorPoint,
  d2x: number,
  d2y: number
): FloorPoint | null {
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-4) return null;
  const rx = p2.x - p1.x;
  const ry = p2.y - p1.y;
  const t = (rx * d2y - ry * d2x) / denom;
  return {
    x: round2(p1.x + t * d1x),
    y: round2(p1.y + t * d1y),
  };
}

/**
 * Offsets ONLY edge `edgeIdx` along its outward normal by `deltaNormal` meters
 * (positive = expand outward, negative = shrink inward).
 * Automatically inserts a 90° bridge step whenever an adjacent edge is collinear
 * (e.g. immediately after splitting a terrace wall into two segments).
 */
export function offsetPolygonEdge(
  inputPts: FloorPoint[],
  edgeIdx: number,
  deltaNormal: number
): FloorPoint[] {
  const pts = ensureClockwisePolygon(inputPts);
  const n = pts.length;
  if (n < 3 || edgeIdx < 0 || edgeIdx >= n) return pts;
  if (Math.abs(deltaNormal) < 0.005) return pts;

  const iA = edgeIdx;
  const iB = (edgeIdx + 1) % n;
  const iPrev = (edgeIdx - 1 + n) % n;
  const iNextEnd = (edgeIdx + 2) % n;

  const pPrev = pts[iPrev];
  const a = pts[iA];
  const b = pts[iB];
  const pNext = pts[iNextEnd];

  const { nx, ny, tx, ty, length } = getPolygonEdgeNormal(pts, edgeIdx);
  if (length < 0.05) return pts;

  const shiftedA: FloorPoint = { x: round2(a.x + nx * deltaNormal), y: round2(a.y + ny * deltaNormal) };
  const shiftedB: FloorPoint = { x: round2(b.x + nx * deltaNormal), y: round2(b.y + ny * deltaNormal) };

  const prevDx = a.x - pPrev.x;
  const prevDy = a.y - pPrev.y;
  const prevLen = Math.hypot(prevDx, prevDy);
  const prevCollinear =
    prevLen < 0.02 || Math.abs((prevDx * ty - prevDy * tx) / prevLen) < 0.05;

  const nextDx = pNext.x - b.x;
  const nextDy = pNext.y - b.y;
  const nextLen = Math.hypot(nextDx, nextDy);
  const nextCollinear =
    nextLen < 0.02 || Math.abs((nextDx * ty - nextDy * tx) / nextLen) < 0.05;

  let newA: FloorPoint | null = null;
  if (!prevCollinear) {
    newA = intersectLines(pPrev, prevDx, prevDy, shiftedA, tx, ty);
  }
  let newB: FloorPoint | null = null;
  if (!nextCollinear) {
    newB = intersectLines(b, nextDx, nextDy, shiftedB, tx, ty);
  }

  const out: FloorPoint[] = [];
  for (let idx = 0; idx < n; idx++) {
    if (idx === iA) {
      if (prevCollinear) {
        // Insert perpendicular step from original vertex A -> shiftedA
        out.push({ ...a }, shiftedA);
      } else {
        out.push(newA || shiftedA);
      }
    } else if (idx === iB) {
      if (nextCollinear) {
        // Insert perpendicular step from shiftedB -> original vertex B
        out.push(shiftedB, { ...b });
      } else {
        out.push(newB || shiftedB);
      }
    } else {
      out.push({ ...pts[idx] });
    }
  }

  const cleaned = cleanPolygonVertices(out, false);
  if (cleaned.length < 3 || computePolygonArea(cleaned) < 0.15) return pts;
  return ensureClockwisePolygon(cleaned);
}

/**
 * Resizes ONLY the length of `edgeIdx` to `targetLength` meters, keeping `anchor` fixed
 * ('start' = vertex i stays anchored, 'end' = vertex i+1 stays anchored).
 * Shifts adjacent perpendicular wall cleanly or slides split collinear corner.
 */
export function resizePolygonEdgeLength(
  inputPts: FloorPoint[],
  edgeIdx: number,
  targetLength: number,
  anchor: 'start' | 'end' = 'start'
): FloorPoint[] {
  const pts = ensureClockwisePolygon(inputPts);
  const n = pts.length;
  if (n < 3 || edgeIdx < 0 || edgeIdx >= n) return pts;

  const clampedLen = Math.max(0.2, round2(targetLength));
  const iA = edgeIdx;
  const iB = (edgeIdx + 1) % n;
  const iPrev = (edgeIdx - 1 + n) % n;
  const iNextEnd = (edgeIdx + 2) % n;

  const a = pts[iA];
  const b = pts[iB];
  const curLen = Math.hypot(b.x - a.x, b.y - a.y);
  if (curLen < 0.05) return pts;

  const delta = clampedLen - curLen;
  if (Math.abs(delta) < 0.005) return pts;

  const tx = (b.x - a.x) / curLen;
  const ty = (b.y - a.y) / curLen;

  if (anchor === 'start') {
    const nextPt = pts[iNextEnd];
    const nextDx = nextPt.x - b.x;
    const nextDy = nextPt.y - b.y;
    const nextLen = Math.hypot(nextDx, nextDy);
    const nextCross = nextLen > 0.02 ? Math.abs((nextDx * ty - nextDy * tx) / nextLen) : 0;

    if (nextCross < 0.05 && nextLen > 0.25) {
      // Adjacent edge is collinear (e.g. from splitting an edge): just slide vertex B!
      const newB = { x: round2(a.x + tx * clampedLen), y: round2(a.y + ty * clampedLen) };
      if (Math.hypot(nextPt.x - newB.x, nextPt.y - newB.y) < 0.15) return pts;
      const out = pts.map((p, i) => (i === iB ? newB : { ...p }));
      return ensureClockwisePolygon(cleanPolygonVertices(out, false));
    }

    // Offset the adjacent perpendicular edge (iB -> iNextEnd) along tx, ty!
    const nextNormal = getPolygonEdgeNormal(pts, iB);
    const signedDot = tx * nextNormal.nx + ty * nextNormal.ny;
    if (Math.abs(signedDot) > 0.2) {
      return offsetPolygonEdge(pts, iB, delta / signedDot);
    }

    // Fallback: slide vertex B directly
    const out = pts.map((p, i) =>
      i === iB ? { x: round2(a.x + tx * clampedLen), y: round2(a.y + ty * clampedLen) } : { ...p }
    );
    return ensureClockwisePolygon(cleanPolygonVertices(out, false));
  } else {
    const prevPt = pts[iPrev];
    const prevDx = a.x - prevPt.x;
    const prevDy = a.y - prevPt.y;
    const prevLen = Math.hypot(prevDx, prevDy);
    const prevCross = prevLen > 0.02 ? Math.abs((prevDx * ty - prevDy * tx) / prevLen) : 0;

    if (prevCross < 0.05 && prevLen > 0.25) {
      const newA = { x: round2(b.x - tx * clampedLen), y: round2(b.y - ty * clampedLen) };
      if (Math.hypot(newA.x - prevPt.x, newA.y - prevPt.y) < 0.15) return pts;
      const out = pts.map((p, i) => (i === iA ? newA : { ...p }));
      return ensureClockwisePolygon(cleanPolygonVertices(out, false));
    }

    const prevNormal = getPolygonEdgeNormal(pts, iPrev);
    const signedDot = -tx * prevNormal.nx + -ty * prevNormal.ny;
    if (Math.abs(signedDot) > 0.2) {
      return offsetPolygonEdge(pts, iPrev, delta / signedDot);
    }

    const out = pts.map((p, i) =>
      i === iA ? { x: round2(b.x - tx * clampedLen), y: round2(b.y - ty * clampedLen) } : { ...p }
    );
    return ensureClockwisePolygon(cleanPolygonVertices(out, false));
  }
}

/** Splits edge `edgeIdx` into two independently editable segments at `distanceFromStart` (defaults to midpoint) */
export function splitPolygonEdge(
  inputPts: FloorPoint[],
  edgeIdx: number,
  distanceFromStart?: number
): FloorPoint[] {
  const pts = ensureClockwisePolygon(inputPts);
  const n = pts.length;
  if (n < 3 || edgeIdx < 0 || edgeIdx >= n) return pts;

  const a = pts[edgeIdx];
  const b = pts[(edgeIdx + 1) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 0.4) return pts;

  const d =
    typeof distanceFromStart === 'number' && Number.isFinite(distanceFromStart)
      ? Math.min(len - 0.15, Math.max(0.15, distanceFromStart))
      : len / 2;
  const ratio = d / len;
  const splitPt: FloorPoint = {
    x: round2(a.x + (b.x - a.x) * ratio),
    y: round2(a.y + (b.y - a.y) * ratio),
  };

  const out: FloorPoint[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ ...pts[i] });
    if (i === edgeIdx) {
      out.push(splitPt);
    }
  }
  return out;
}

export function movePolygonVertex(
  inputPts: FloorPoint[],
  vertexIdx: number,
  nextPt: FloorPoint
): FloorPoint[] {
  const pts = ensureClockwisePolygon(inputPts);
  if (vertexIdx < 0 || vertexIdx >= pts.length) return pts;
  const out = pts.map((p, i) =>
    i === vertexIdx ? { x: round2(nextPt.x), y: round2(nextPt.y) } : { ...p }
  );
  const cleaned = cleanPolygonVertices(out, false);
  return cleaned.length >= 3 ? ensureClockwisePolygon(cleaned) : pts;
}

export function removePolygonVertex(inputPts: FloorPoint[], vertexIdx: number): FloorPoint[] {
  const pts = ensureClockwisePolygon(inputPts);
  if (pts.length <= 3 || vertexIdx < 0 || vertexIdx >= pts.length) return pts;

  const tryRemoveAt = (idx: number): FloorPoint[] | null => {
    const out = pts.filter((_, i) => i !== idx);
    const cleaned = cleanPolygonVertices(out, false);
    if (
      cleaned.length >= 3 &&
      computePolygonArea(cleaned) > 0.15 &&
      !hasPolygonSelfIntersection(cleaned)
    ) {
      return ensureClockwisePolygon(cleaned);
    }
    return null;
  };

  return (
    tryRemoveAt(vertexIdx) ||
    tryRemoveAt((vertexIdx + 1) % pts.length) ||
    pts
  );
}

export function describePolygonEdgeDirection(
  pts: FloorPoint[],
  edgeIdx: number
): { arrow: string; axisLabel: string; sideLabel: string } {
  const n = pts.length;
  if (n < 2) return { arrow: '→', axisLabel: 'Est', sideLabel: 'Nord' };
  const a = pts[edgeIdx % n];
  const b = pts[(edgeIdx + 1) % n];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const { nx, ny } = getPolygonEdgeNormal(pts, edgeIdx);
  const sideLabel = describePolygonEdgeSide(nx, ny);
  if (Math.abs(dx) > 0.03 && Math.abs(dy) > 0.03) {
    const horiz = dx >= 0 ? 'Est' : 'Ovest';
    const vert = dy >= 0 ? 'Sud' : 'Nord';
    const arrow = dx >= 0 ? (dy >= 0 ? '↘' : '↗') : dy >= 0 ? '↙' : '↖';
    return { arrow, axisLabel: `${vert}-${horiz}`, sideLabel };
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return {
      arrow: dx >= 0 ? '→' : '←',
      axisLabel: dx >= 0 ? 'verso Est' : 'verso Ovest',
      sideLabel,
    };
  }
  return {
    arrow: dy >= 0 ? '↓' : '↑',
    axisLabel: dy >= 0 ? 'verso Sud' : 'verso Nord',
    sideLabel,
  };
}

function segmentsProperlyIntersectOrOverlap(
  a1: FloorPoint,
  a2: FloorPoint,
  b1: FloorPoint,
  b2: FloorPoint
): boolean {
  const eps = 1e-4;
  const orient = (p: FloorPoint, q: FloorPoint, r: FloorPoint) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  const onBox = (p: FloorPoint, q: FloorPoint, r: FloorPoint) =>
    r.x >= Math.min(p.x, q.x) - eps &&
    r.x <= Math.max(p.x, q.x) + eps &&
    r.y >= Math.min(p.y, q.y) - eps &&
    r.y <= Math.max(p.y, q.y) + eps;

  const o1 = orient(a1, a2, b1);
  const o2 = orient(a1, a2, b2);
  const o3 = orient(b1, b2, a1);
  const o4 = orient(b1, b2, a2);

  if (((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
      ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))) {
    return true;
  }

  // Collinear overlap check
  if (Math.abs(o1) <= eps && Math.abs(o2) <= eps && Math.abs(o3) <= eps && Math.abs(o4) <= eps) {
    const overlapX = Math.min(Math.max(a1.x, a2.x), Math.max(b1.x, b2.x)) -
      Math.max(Math.min(a1.x, a2.x), Math.min(b1.x, b2.x));
    const overlapY = Math.min(Math.max(a1.y, a2.y), Math.max(b1.y, b2.y)) -
      Math.max(Math.min(a1.y, a2.y), Math.min(b1.y, b2.y));
    return overlapX > 0.02 || overlapY > 0.02;
  }

  if (Math.abs(o1) <= eps && onBox(a1, a2, b1)) return true;
  if (Math.abs(o2) <= eps && onBox(a1, a2, b2)) return true;
  if (Math.abs(o3) <= eps && onBox(b1, b2, a1)) return true;
  if (Math.abs(o4) <= eps && onBox(b1, b2, a2)) return true;
  return false;
}

export function hasPolygonSelfIntersection(pts: FloorPoint[]): boolean {
  const n = pts.length;
  if (n < 3) return true;

  // Check consecutive 180-degree backtracking
  for (let i = 0; i < n; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % n];
    const p2 = pts[(i + 2) % n];
    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 0.02 || l2 < 0.02) return true;
    const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
    if (dot < -0.985) return true;
  }

  // Check non-adjacent edge intersections
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const b1 = pts[j];
      const b2 = pts[(j + 1) % n];
      if (segmentsProperlyIntersectOrOverlap(a1, a2, b1, b2)) {
        return true;
      }
    }
  }
  return false;
}

export function reorderPolygonEdges(
  inputPts: FloorPoint[],
  fromIdx: number,
  toIdx: number
): { polygon: FloorPoint[]; ok: boolean; reason?: string } {
  const pts = ensureClockwisePolygon(inputPts);
  const n = pts.length;
  if (
    n < 3 ||
    fromIdx < 0 ||
    fromIdx >= n ||
    toIdx < 0 ||
    toIdx >= n ||
    fromIdx === toIdx
  ) {
    return { polygon: pts, ok: true };
  }

  const vecs = pts.map((a, i) => {
    const b = pts[(i + 1) % n];
    return { dx: round2(b.x - a.x), dy: round2(b.y - a.y) };
  });

  const reordered = [...vecs];
  const [moved] = reordered.splice(fromIdx, 1);
  reordered.splice(toIdx, 0, moved);

  const rawPts: FloorPoint[] = [{ x: 0, y: 0 }];
  for (let i = 0; i < n - 1; i++) {
    const prev = rawPts[i];
    rawPts.push({
      x: round2(prev.x + reordered[i].dx),
      y: round2(prev.y + reordered[i].dy),
    });
  }

  const minIdx = Math.min(fromIdx, toIdx);
  const maxIdx = Math.max(fromIdx, toIdx);
  let shiftX = pts[0].x - rawPts[0].x;
  let shiftY = pts[0].y - rawPts[0].y;
  if (minIdx === 0 && maxIdx < n - 1) {
    shiftX = pts[n - 1].x - rawPts[n - 1].x;
    shiftY = pts[n - 1].y - rawPts[n - 1].y;
  }

  const candidate = rawPts.map((p) => ({
    x: round2(p.x + shiftX),
    y: round2(p.y + shiftY),
  }));

  if (!hasPolygonSelfIntersection(candidate) && computePolygonArea(candidate) >= 0.15) {
    const cleaned = cleanPolygonVertices(candidate, false);
    if (cleaned.length >= 3 && computePolygonArea(cleaned) >= 0.15) {
      return { polygon: ensureClockwisePolygon(cleaned), ok: true };
    }
  }

  // Fallback for 4-edge orthogonal rectangles when swapping orthogonal sides (W x H -> H x W)
  if (n === 4 && isOrthogonalPolygon(pts) && fromIdx % 2 !== toIdx % 2) {
    const box = computePolygonBoundingBox(pts);
    if (Math.abs(box.w - box.h) > 0.02) {
      const rotatedRect: FloorPoint[] = [
        { x: box.x, y: box.y },
        { x: round2(box.x + box.h), y: box.y },
        { x: round2(box.x + box.h), y: round2(box.y + box.w) },
        { x: box.x, y: round2(box.y + box.w) },
      ];
      return { polygon: ensureClockwisePolygon(rotatedRect), ok: true };
    }
  }

  return {
    polygon: pts,
    ok: false,
    reason: 'Questo ordine fa incrociare i lati. Sposta un tratto adiacente o dividi prima un lato.',
  };
}

export function addSegmentToPolygon(
  inputPts: FloorPoint[],
  options: {
    mode: 'extend' | 'step' | 'split';
    edgeIndex: number;
    lengthM: number;
    depthM?: number;
    splitDistanceM?: number;
  }
): { polygon: FloorPoint[]; newEdgeIndex: number } {
  const pts = ensureClockwisePolygon(inputPts);
  const n = pts.length;
  if (n < 3) return { polygon: pts, newEdgeIndex: 0 };

  const edgeIdx = Math.max(0, Math.min(n - 1, options.edgeIndex));
  const { length } = getPolygonEdgeNormal(pts, edgeIdx);
  const safeLen = Math.max(0.2, round2(options.lengthM));

  if (options.mode === 'split') {
    if (length < 0.4) return { polygon: pts, newEdgeIndex: edgeIdx };
    const splitAt =
      typeof options.splitDistanceM === 'number' && Number.isFinite(options.splitDistanceM)
        ? Math.min(length - 0.15, Math.max(0.15, options.splitDistanceM))
        : length / 2;
    const next = splitPolygonEdge(pts, edgeIdx, splitAt);
    return {
      polygon: next,
      newEdgeIndex: Math.min(next.length - 1, edgeIdx + 1),
    };
  }

  if (options.mode === 'step') {
    const depth =
      typeof options.depthM === 'number' && Math.abs(options.depthM) >= 0.05
        ? round2(options.depthM)
        : 0.5;
    let working = pts;
    // Ensure edge is wide enough to carve out a step segment of `safeLen`
    if (length < safeLen + 0.4) {
      working = resizePolygonEdgeLength(working, edgeIdx, round2(safeLen + 0.5), 'start');
    }
    const curLen = getPolygonEdgeNormal(working, edgeIdx).length;
    const spanLen = Math.min(curLen - 0.3, safeLen);
    if (spanLen < 0.2) {
      return { polygon: working, newEdgeIndex: edgeIdx };
    }
    const offsetStart = round2((curLen - spanLen) / 2);
    const split1 = splitPolygonEdge(working, edgeIdx, offsetStart);
    const midIdx = Math.min(split1.length - 1, edgeIdx + 1);
    const split2 = splitPolygonEdge(split1, midIdx, spanLen);
    const stepped = offsetPolygonEdge(split2, midIdx, depth);
    return {
      polygon: stepped,
      newEdgeIndex: Math.min(stepped.length - 1, edgeIdx + 2),
    };
  }

  // Default 'extend': expand the selected edge by +safeLen and split at original length
  const extended = resizePolygonEdgeLength(pts, edgeIdx, round2(length + safeLen), 'start');
  const nextLen = getPolygonEdgeNormal(extended, edgeIdx).length;
  if (nextLen >= length + 0.15 && length >= 0.15) {
    const splitPts = splitPolygonEdge(extended, edgeIdx, length);
    return {
      polygon: splitPts,
      newEdgeIndex: Math.min(splitPts.length - 1, edgeIdx + 1),
    };
  }
  return { polygon: extended, newEdgeIndex: Math.min(extended.length - 1, edgeIdx) };
}

export function formatMetersAsMCm(meters: number): string {
  const totalCm = Math.max(1, Math.round(meters * 100));
  const m = Math.floor(totalCm / 100);
  const cm = totalCm % 100;
  if (m === 0) return `${cm}cm`;
  if (cm === 0) return `${m}m`;
  return `${m}m ${cm}cm`;
}

export function formatTerraceSequenceText(items: TerraceRunItem[]): string {
  return items
    .map((it) => {
      if (it.kind === 'column') {
        const wStr = formatMetersAsMCm(it.lengthM);
        if (typeof it.depthM === 'number' && Math.abs(it.depthM - Math.min(0.6, Math.max(0.2, it.lengthM))) > 0.02) {
          return `colonna ${wStr} x ${formatMetersAsMCm(it.depthM)}`;
        }
        return `colonna ${wStr}`;
      }
      return formatMetersAsMCm(it.lengthM);
    })
    .join(', ');
}

function parseSingleDimensionMeters(
  chunk: string,
  isColumn: boolean
): { lengthM: number; depthM?: number } | null {
  const norm = chunk.toLowerCase().trim();

  // Handle explicit W x D notation, e.g. "35x40cm", "0.35 x 0.40 m", "35cm x 40cm"
  const crossMatch = norm.match(
    /(\d+(?:[.,]\d+)?)\s*(metri|metro|m|centimetri|centimetro|cm)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(metri|metro|m|centimetri|centimetro|cm)?/
  );
  if (crossMatch) {
    const rawW = Number(crossMatch[1].replace(',', '.'));
    const unitW = crossMatch[2] || crossMatch[4] || '';
    const rawD = Number(crossMatch[3].replace(',', '.'));
    const unitD = crossMatch[4] || crossMatch[2] || '';
    const toM = (val: number, unit: string, fallbackCol: boolean) => {
      if (unit.startsWith('c')) return val / 100;
      if (unit.startsWith('m')) return val;
      return fallbackCol || val >= 10 ? val / 100 : val;
    };
    if (Number.isFinite(rawW) && Number.isFinite(rawD) && rawW > 0 && rawD > 0) {
      return {
        lengthM: Math.min(30, Math.max(0.05, round2(toM(rawW, unitW, isColumn)))),
        depthM: Math.min(2, Math.max(0.1, round2(toM(rawD, unitD, isColumn)))),
      };
    }
  }

  // Handle compact "2m40" or "2m 40cm" or "2 metri e 40 centimetri"
  const mAndCmMatch = norm.match(
    /(\d+(?:[.,]\d+)?)\s*(?:metri|metro|m)\b(?:\s*(?:e\s*)?(\d+(?:[.,]\d+)?)\s*(?:centimetri|centimetro|cm)?)?/
  );
  if (mAndCmMatch) {
    const mVal = Number(mAndCmMatch[1].replace(',', '.'));
    const cmVal = mAndCmMatch[2] ? Number(mAndCmMatch[2].replace(',', '.')) : 0;
    if (Number.isFinite(mVal) && Number.isFinite(cmVal)) {
      const total = round2(mVal + cmVal / 100);
      if (total > 0) {
        return { lengthM: Math.min(30, Math.max(0.05, total)) };
      }
    }
  }

  const compactMCmMatch = norm.match(/(\d+)\s*m\s*(\d{1,2})\b/);
  if (compactMCmMatch) {
    const mVal = Number(compactMCmMatch[1]);
    const cmVal = Number(compactMCmMatch[2]);
    if (Number.isFinite(mVal) && Number.isFinite(cmVal)) {
      const total = round2(mVal + cmVal / 100);
      if (total > 0) {
        return { lengthM: Math.min(30, Math.max(0.05, total)) };
      }
    }
  }

  // Handle "35 cm" / "35 centimetri"
  const cmOnlyMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*(?:centimetri|centimetro|cm)\b/);
  if (cmOnlyMatch) {
    const cmVal = Number(cmOnlyMatch[1].replace(',', '.'));
    if (Number.isFinite(cmVal) && cmVal > 0) {
      return { lengthM: Math.min(30, Math.max(0.05, round2(cmVal / 100))) };
    }
  }

  // Fallback bare number: for columns >= 5 => cm, for segments integer >= 20 => cm, else meters
  const bareMatch = norm.match(/(\d+(?:[.,]\d+)?)/);
  if (bareMatch) {
    const rawStr = bareMatch[1];
    const hasDecimal = rawStr.includes('.') || rawStr.includes(',');
    const val = Number(rawStr.replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      const asCm = (isColumn && val >= 5) || (!isColumn && !hasDecimal && val >= 20);
      const lenM = asCm ? val / 100 : val;
      return { lengthM: Math.min(30, Math.max(0.05, round2(lenM))) };
    }
  }

  return null;
}

export function parseTerraceSequenceText(input: string): {
  items: TerraceRunItem[];
  error?: string;
} {
  const cleaned = input.trim();
  if (!cleaned) {
    return { items: [], error: 'Inserisci una sequenza di tratti e colonne.' };
  }

  const rawChunks = cleaned
    .split(/(?:\s*[,;+\n]\s*|\s*->\s*|\s*→\s*|\s+(?:e\s+)?poi\b|\s+dopo\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const items: TerraceRunItem[] = [];
  for (const chunk of rawChunks) {
    const isColumn = /\b(col|colonna|colonne|pilastro|pilastri|pilastrino|pilastrini)\b/i.test(chunk);
    const parsed = parseSingleDimensionMeters(chunk, isColumn);
    if (!parsed) continue;
    items.push({
      kind: isColumn ? 'column' : 'segment',
      lengthM: parsed.lengthM,
      ...(isColumn && parsed.depthM ? { depthM: parsed.depthM } : {}),
    });
  }

  if (items.length === 0) {
    return {
      items: [],
      error: 'Nessuna misura riconosciuta. Esempio: "2m 40cm, colonna 35cm, 3m 10cm".',
    };
  }

  return { items: items.slice(0, 40) };
}

export function applyTerraceEdgeRun(
  poly: FloorPoint[],
  edgeIdx: number,
  items: TerraceRunItem[],
  anchor: 'start' | 'end' = 'start'
): FloorPoint[] {
  const totalLen = round2(items.reduce((acc, it) => acc + Math.max(0.05, it.lengthM), 0));
  if (totalLen < 0.2) return poly;
  return resizePolygonEdgeLength(poly, edgeIdx, totalLen, anchor);
}

/** Generates parapet segments & terrace columns directly from each directed edge of a terrace polygon */
function buildTerraceParapetWalls(
  terraceId: 'terrazza_ovest' | 'terrazza_est',
  terracePolygon: FloorPoint[],
  interiorRects: FloorRect[],
  edgeRuns: TerraceEdgeRun[] | undefined,
  ceilingHeight: number,
  openEdgeSet?: Set<number>
): { parapets: FloorWallSegment[]; columns: ResolvedFloorColumn[] } {
  const poly = ensureClockwisePolygon(terracePolygon);
  if (poly.length < 3) return { parapets: [], columns: [] };

  const validInterior = interiorRects.filter((r) => r.w > 0.05 && r.h > 0.05);
  const sideName = terraceId === 'terrazza_ovest' ? 'Terrazza Ovest' : 'Terrazza Est';
  const parapets: FloorWallSegment[] = [];
  const columns: ResolvedFloorColumn[] = [];

  for (let edgeIdx = 0; edgeIdx < poly.length; edgeIdx++) {
    if (openEdgeSet?.has(edgeIdx)) continue;
    const a = poly[edgeIdx];
    const b = poly[(edgeIdx + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.08) continue;

    const { nx, ny } = getPolygonEdgeNormal(poly, edgeIdx);
    const side = describePolygonEdgeSide(nx, ny);
    const edgeAngle = Math.atan2(dy, dx);

    // Collect parameter splits t in [0, 1] where edge crosses any interior room edge
    const tCuts = new Set<number>([0, 1]);
    for (const r of validInterior) {
      if (Math.abs(dx) > 0.01) {
        const tx1 = (r.x - a.x) / dx;
        const tx2 = (r.x + r.w - a.x) / dx;
        if (tx1 > 0.001 && tx1 < 0.999) tCuts.add(tx1);
        if (tx2 > 0.001 && tx2 < 0.999) tCuts.add(tx2);
      }
      if (Math.abs(dy) > 0.01) {
        const ty1 = (r.y - a.y) / dy;
        const ty2 = (r.y + r.h - a.y) / dy;
        if (ty1 > 0.001 && ty1 < 0.999) tCuts.add(ty1);
        if (ty2 > 0.001 && ty2 < 0.999) tCuts.add(ty2);
      }
    }

    const sortedT = Array.from(tCuts).sort((u, v) => u - v);
    const openSpans: { t0: number; t1: number }[] = [];

    for (let k = 0; k < sortedT.length - 1; k++) {
      const t0 = sortedT[k];
      const t1 = sortedT[k + 1];
      if ((t1 - t0) * len < 0.03) continue;
      const tm = (t0 + t1) / 2;
      const px = a.x + dx * tm + nx * 0.045;
      const py = a.y + dy * tm + ny * 0.045;
      const touchesHouse = validInterior.some(
        (r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h
      );
      if (!touchesHouse) {
        const last = openSpans[openSpans.length - 1];
        if (last && Math.abs(last.t1 - t0) < 0.002) {
          last.t1 = t1;
        } else {
          openSpans.push({ t0, t1 });
        }
      }
    }

    const edgeRun = edgeRuns?.find((er) => er.edgeIndex === edgeIdx && er.items.length > 0);
    if (!edgeRun) {
      for (let spIdx = 0; spIdx < openSpans.length; spIdx++) {
        const sp = openSpans[spIdx];
        const segLen = (sp.t1 - sp.t0) * len;
        if (segLen < 0.08) continue;
        parapets.push({
          id: `p_${terraceId}_${side.toLowerCase()}_e${edgeIdx}_s${spIdx + 1}`,
          x1: round2(a.x + dx * sp.t0),
          y1: round2(a.y + dy * sp.t0),
          x2: round2(a.x + dx * sp.t1),
          y2: round2(a.y + dy * sp.t1),
          exterior: true,
          kind: 'parapet',
          roomIds: [terraceId],
          label: `Parapetto ${side} ${sideName} · Seg. ${edgeIdx + 1}`,
          polygonEdgeIndex: edgeIdx,
        });
      }
      continue;
    }

    // Build sequential intervals along [0, len]
    const totalRunLen = edgeRun.items.reduce((acc, it) => acc + Math.max(0.05, it.lengthM), 0);
    let cursorM = edgeRun.anchor === 'end' && len > totalRunLen ? len - totalRunLen : 0;
    const scale = totalRunLen > len + 0.03 ? len / totalRunLen : 1;

    const runIntervals: {
      t0: number;
      t1: number;
      kind: 'segment' | 'column';
      itemIndex: number;
      depthM?: number;
      widthM: number;
    }[] = [];

    edgeRun.items.forEach((it, itemIdx) => {
      const spanM = Math.max(0.05, it.lengthM * scale);
      const sM = Math.min(len, Math.max(0, cursorM));
      const eM = Math.min(len, Math.max(sM, cursorM + spanM));
      cursorM += spanM;
      if (eM - sM < 0.04) return;
      runIntervals.push({
        t0: sM / len,
        t1: eM / len,
        kind: it.kind,
        itemIndex: itemIdx,
        depthM: it.depthM,
        widthM: round2(eM - sM),
      });
    });

    const columnIntervals = runIntervals.filter((iv) => iv.kind === 'column');
    columnIntervals.forEach((colIv, colIdx) => {
      const tm = (colIv.t0 + colIv.t1) / 2;
      const depthM = round2(colIv.depthM ?? Math.min(0.6, Math.max(0.22, colIv.widthM)));
      const colX = round2(a.x + dx * tm - nx * 0.03);
      const colY = round2(a.y + dy * tm - ny * 0.03);
      columns.push({
        id: `col_${terraceId}_e${edgeIdx}_c${colIdx + 1}`,
        roomId: terraceId,
        edgeIndex: edgeIdx,
        x: colX,
        y: colY,
        widthM: colIv.widthM,
        depthM,
        angleRad: edgeAngle,
        heightM: ceilingHeight,
        label: `Colonna ${colIdx + 1} · ${sideName} (Lato ${side})`,
      });
    });

    // Cut every open parapet span at all run interval boundaries and omit column spans
    for (let spIdx = 0; spIdx < openSpans.length; spIdx++) {
      const sp = openSpans[spIdx];
      const subCuts = new Set<number>([sp.t0, sp.t1]);
      for (const iv of runIntervals) {
        if (iv.t0 > sp.t0 + 0.001 && iv.t0 < sp.t1 - 0.001) subCuts.add(iv.t0);
        if (iv.t1 > sp.t0 + 0.001 && iv.t1 < sp.t1 - 0.001) subCuts.add(iv.t1);
      }
      const ordered = Array.from(subCuts).sort((u, v) => u - v);
      let partCounter = 0;

      for (let k = 0; k < ordered.length - 1; k++) {
        const u0 = ordered[k];
        const u1 = ordered[k + 1];
        const subLen = (u1 - u0) * len;
        if (subLen < 0.05) continue;
        const um = (u0 + u1) / 2;
        const insideCol = columnIntervals.some((iv) => um >= iv.t0 && um <= iv.t1);
        if (insideCol) continue;

        partCounter += 1;
        const matchingSeg = runIntervals.find(
          (iv) => iv.kind === 'segment' && um >= iv.t0 && um <= iv.t1
        );
        parapets.push({
          id: `p_${terraceId}_${side.toLowerCase()}_e${edgeIdx}_s${spIdx + 1}_r${partCounter}`,
          x1: round2(a.x + dx * u0),
          y1: round2(a.y + dy * u0),
          x2: round2(a.x + dx * u1),
          y2: round2(a.y + dy * u1),
          exterior: true,
          kind: 'parapet',
          roomIds: [terraceId],
          label: `Parapetto ${side} ${sideName} · Tratto ${partCounter}`,
          polygonEdgeIndex: edgeIdx,
          ...(matchingSeg ? { runItemIndex: matchingSeg.itemIndex } : {}),
        });
      }
    }
  }

  return { parapets, columns };
}

export const SELECTED_ROOM_HIGHLIGHT = {
  fillLight: '#3b82f6',
  fillDark: '#2563eb',
  strokeLight: '#1d4ed8',
  strokeDark: '#93c5fd',
  hex3d: 0x2563eb,
  stroke3d: 0x60a5fa,
} as const;

export function findMatchingPolygonEdgeIndex(
  poly: FloorPoint[],
  seg: { x1: number; y1: number; x2: number; y2: number }
): number | null {
  if (poly.length < 3) return null;
  const segDx = seg.x2 - seg.x1;
  const segDy = seg.y2 - seg.y1;
  const segLen = Math.hypot(segDx, segDy);
  if (segLen < 0.04) return null;
  const mx = (seg.x1 + seg.x2) / 2;
  const my = (seg.y1 + seg.y2) / 2;

  let bestIdx: number | null = null;
  let bestScore = -Infinity;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const edx = b.x - a.x;
    const edy = b.y - a.y;
    const elen = Math.hypot(edx, edy);
    if (elen < 0.05) continue;

    const ux = edx / elen;
    const uy = edy / elen;
    const perpDist = Math.abs((mx - a.x) * -uy + (my - a.y) * ux);
    if (perpDist > 0.1) continue;

    const cross = Math.abs((segDx * -uy + segDy * ux) / segLen);
    if (cross > 0.12) continue;

    const p1 = (seg.x1 - a.x) * ux + (seg.y1 - a.y) * uy;
    const p2 = (seg.x2 - a.x) * ux + (seg.y2 - a.y) * uy;
    const lo = Math.max(0, Math.min(p1, p2));
    const hi = Math.min(elen, Math.max(p1, p2));
    const overlap = hi - lo;
    if (overlap < Math.min(0.12, segLen * 0.45)) continue;

    const score = overlap - perpDist * 5;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

export function getDefaultDoorway(id: string): FloorDoorway | undefined {
  return FLOORPLAN_DOORS.find((d) => d.id === id);
}

export function isDoorOnRoomBoundary(door: FloorDoorway, room: ResolvedFloorPlanRoom): boolean {
  const poly = room.polygon;
  if (poly.length < 3) return false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (door.orientation === 'v') {
      if (Math.abs(a.x - b.x) < 0.15 && Math.abs((a.x + b.x) / 2 - door.pos) < 0.2) {
        const lo = Math.min(a.y, b.y);
        const hi = Math.max(a.y, b.y);
        if (Math.min(hi, door.end) - Math.max(lo, door.start) > 0.05) return true;
      }
    } else {
      if (Math.abs(a.y - b.y) < 0.15 && Math.abs((a.y + b.y) / 2 - door.pos) < 0.2) {
        const lo = Math.min(a.x, b.x);
        const hi = Math.max(a.x, b.x);
        if (Math.min(hi, door.end) - Math.max(lo, door.start) > 0.05) return true;
      }
    }
  }
  return false;
}

export interface PolygonEdgePart {
  kind: 'wall' | 'door' | 'open';
  id: string;
  label: string;
  lengthM: number;
  startOffsetM: number;
  endOffsetM: number;
  wall?: ResolvedWallSegment;
  door?: FloorDoorway;
  openBoundary?: ResolvedWallSegment;
}

export function describeDoorKind(door: FloorDoorway): string {
  if (door.isWindow) return 'Finestra';
  if (door.isFrenchDoor && door.isSliding) return 'Vetrata scorrevole';
  if (door.isFrenchDoor) return 'Vetrata';
  if (door.isWidePassage) return 'Passaggio';
  if (door.isSliding) return 'Porta scorrevole';
  return 'Porta';
}

export function findDoorRoomAndEdge(
  door: FloorDoorway,
  rooms: ResolvedFloorPlanRoom[],
  preferredRoomId?: FloorPlanRoomId | null
): { room: ResolvedFloorPlanRoom; edgeIndex: number } | null {
  const candidates: ResolvedFloorPlanRoom[] = [];
  if (preferredRoomId) {
    const pref = rooms.find((r) => r.id === preferredRoomId);
    if (pref && isDoorOnRoomBoundary(door, pref)) candidates.push(pref);
  }
  for (const r of rooms) {
    if (!r.isOutdoor && r.id !== preferredRoomId && isDoorOnRoomBoundary(door, r)) {
      candidates.push(r);
    }
  }
  for (const r of rooms) {
    if (r.isOutdoor && r.id !== preferredRoomId && isDoorOnRoomBoundary(door, r)) {
      candidates.push(r);
    }
  }
  if (candidates.length === 0) return null;

  const doorSeg =
    door.orientation === 'v'
      ? { x1: door.pos, y1: door.start, x2: door.pos, y2: door.end }
      : { x1: door.start, y1: door.pos, x2: door.end, y2: door.pos };

  for (const room of candidates) {
    const matchedIdx = findMatchingPolygonEdgeIndex(room.polygon, doorSeg);
    if (matchedIdx !== null) {
      return { room, edgeIndex: matchedIdx };
    }
    for (let i = 0; i < room.polygon.length; i++) {
      const a = room.polygon[i];
      const b = room.polygon[(i + 1) % room.polygon.length];
      if (door.orientation === 'v') {
        if (Math.abs(a.x - b.x) < 0.15 && Math.abs((a.x + b.x) / 2 - door.pos) < 0.2) {
          const lo = Math.min(a.y, b.y);
          const hi = Math.max(a.y, b.y);
          if (Math.min(hi, door.end) - Math.max(lo, door.start) > 0.05) {
            return { room, edgeIndex: i };
          }
        }
      } else {
        if (Math.abs(a.y - b.y) < 0.15 && Math.abs((a.y + b.y) / 2 - door.pos) < 0.2) {
          const lo = Math.min(a.x, b.x);
          const hi = Math.max(a.x, b.x);
          if (Math.min(hi, door.end) - Math.max(lo, door.start) > 0.05) {
            return { room, edgeIndex: i };
          }
        }
      }
    }
  }

  return { room: candidates[0], edgeIndex: 0 };
}

export function getPolygonEdgeSubSegments(
  room: ResolvedFloorPlanRoom,
  edgeIdx: number,
  roomWalls: ResolvedWallSegment[],
  roomOpenBoundaries: ResolvedWallSegment[],
  roomDoors: FloorDoorway[]
): PolygonEdgePart[] {
  const poly = room.polygon;
  const a = poly[edgeIdx];
  const b = poly[(edgeIdx + 1) % poly.length];
  if (!a || !b) return [];

  const edx = b.x - a.x;
  const edy = b.y - a.y;
  const elen = Math.hypot(edx, edy);
  if (elen < 0.04) return [];
  const ux = edx / elen;
  const uy = edy / elen;

  const projectSpan = (x1: number, y1: number, x2: number, y2: number) => {
    const p1 = (x1 - a.x) * ux + (y1 - a.y) * uy;
    const p2 = (x2 - a.x) * ux + (y2 - a.y) * uy;
    const start = Math.max(0, Math.min(p1, p2));
    const end = Math.min(elen, Math.max(p1, p2));
    return { start: round2(start), end: round2(end), len: round2(end - start) };
  };

  const parts: PolygonEdgePart[] = [];
  const seenIds = new Set<string>();

  for (const w of roomWalls) {
    const matches =
      findMatchingPolygonEdgeIndex(poly, w) === edgeIdx ||
      (w.roomIds[0] === room.id && w.polygonEdgeIndex === edgeIdx);
    if (!matches) continue;
    const span = projectSpan(w.x1, w.y1, w.x2, w.y2);
    if (span.len < 0.015) continue;
    seenIds.add(`w:${w.id}`);
    parts.push({
      kind: 'wall',
      id: w.id,
      label: w.label || (w.kind === 'parapet' ? 'Parapetto' : 'Parete'),
      lengthM: round2(w.length),
      startOffsetM: span.start,
      endOffsetM: span.end,
      wall: w,
    });
  }

  for (const ob of roomOpenBoundaries) {
    const matches =
      findMatchingPolygonEdgeIndex(poly, ob) === edgeIdx ||
      (ob.roomIds[0] === room.id && ob.polygonEdgeIndex === edgeIdx);
    if (!matches || seenIds.has(`o:${ob.id}`)) continue;
    const span = projectSpan(ob.x1, ob.y1, ob.x2, ob.y2);
    if (span.len < 0.03) continue;
    seenIds.add(`o:${ob.id}`);
    parts.push({
      kind: 'open',
      id: ob.id,
      label: ob.label || 'Confine aperto',
      lengthM: round2(ob.length),
      startOffsetM: span.start,
      endOffsetM: span.end,
      openBoundary: ob,
    });
  }

  for (const d of roomDoors) {
    const dx1 = d.orientation === 'v' ? d.pos : d.start;
    const dy1 = d.orientation === 'v' ? d.start : d.pos;
    const dx2 = d.orientation === 'v' ? d.pos : d.end;
    const dy2 = d.orientation === 'v' ? d.end : d.pos;
    const mx = (dx1 + dx2) / 2;
    const my = (dy1 + dy2) / 2;
    const perpDist = Math.abs((mx - a.x) * -uy + (my - a.y) * ux);
    const dLen = Math.hypot(dx2 - dx1, dy2 - dy1);
    if (perpDist > 0.2 || dLen < 0.05) continue;
    const cross = Math.abs(((dx2 - dx1) * -uy + (dy2 - dy1) * ux) / dLen);
    if (cross > 0.12) continue;

    const span = projectSpan(dx1, dy1, dx2, dy2);
    if (span.len < 0.05) continue;
    parts.push({
      kind: 'door',
      id: d.id,
      label: d.label || describeDoorKind(d),
      lengthM: round2(d.end - d.start),
      startOffsetM: span.start,
      endOffsetM: span.end,
      door: d,
    });
  }

  parts.sort((x, y) => x.startOffsetM - y.startOffsetM || x.endOffsetM - y.endOffsetM);
  return parts;
}

export interface AdjacentDoorWallMatch {
  door: FloorDoorway;
  /** 'before' = wall ends at door.start (Spalla sx / Nord); 'after' = wall starts at door.end (Spalla dx / Sud) */
  side: 'before' | 'after';
}

export function findAdjacentDoorForWall(
  wall: Pick<ResolvedWallSegment, 'x1' | 'y1' | 'x2' | 'y2' | 'orientation'>,
  doors: FloorDoorway[]
): AdjacentDoorWallMatch | null {
  if (wall.orientation !== 'h' && wall.orientation !== 'v') return null;
  const wPos =
    wall.orientation === 'h' ? (wall.y1 + wall.y2) / 2 : (wall.x1 + wall.x2) / 2;
  const wMin =
    wall.orientation === 'h' ? Math.min(wall.x1, wall.x2) : Math.min(wall.y1, wall.y2);
  const wMax =
    wall.orientation === 'h' ? Math.max(wall.x1, wall.x2) : Math.max(wall.y1, wall.y2);

  for (const d of doors) {
    if (d.orientation !== wall.orientation) continue;
    if (Math.abs(d.pos - wPos) > 0.08) continue;
    if (Math.abs(wMax - d.start) < 0.06) {
      return { door: d, side: 'before' };
    }
    if (Math.abs(wMin - d.end) < 0.06) {
      return { door: d, side: 'after' };
    }
  }
  return null;
}

export function computeSpallaDoorUpdate(
  door: FloorDoorway,
  side: 'before' | 'after',
  targetSpallaM: number,
  bounds: { min: number; max: number },
  mode: 'move_door' | 'resize_door' = 'move_door'
): { start: number; end: number } | null {
  const totalSpan = round2(bounds.max - bounds.min);
  const doorWidth = Math.max(0.3, round2(door.end - door.start));
  if (totalSpan < 0.3) return null;

  if (mode === 'move_door') {
    const maxSpalla = Math.max(0, round2(totalSpan - doorWidth));
    const safeLen = Math.max(0, Math.min(maxSpalla, round2(targetSpallaM)));
    if (side === 'before') {
      const nextStart = round2(bounds.min + safeLen);
      const nextEnd = round2(Math.min(bounds.max, nextStart + doorWidth));
      if (nextEnd - nextStart < 0.3) return null;
      return { start: nextStart, end: nextEnd };
    } else {
      const nextEnd = round2(bounds.max - safeLen);
      const nextStart = round2(Math.max(bounds.min, nextEnd - doorWidth));
      if (nextEnd - nextStart < 0.3) return null;
      return { start: nextStart, end: nextEnd };
    }
  }

  // resize_door: keep opposite jamb fixed and resize opening from this spalla's jamb
  if (side === 'before') {
    const maxSpalla = Math.max(0, round2(door.end - bounds.min - 0.3));
    const safeLen = Math.max(0, Math.min(maxSpalla, round2(targetSpallaM)));
    const nextStart = round2(bounds.min + safeLen);
    if (door.end - nextStart < 0.3) return null;
    return { start: nextStart, end: round2(door.end) };
  } else {
    const maxSpalla = Math.max(0, round2(bounds.max - door.start - 0.3));
    const safeLen = Math.max(0, Math.min(maxSpalla, round2(targetSpallaM)));
    const nextEnd = round2(bounds.max - safeLen);
    if (nextEnd - door.start < 0.3) return null;
    return { start: round2(door.start), end: nextEnd };
  }
}


export function getDoorWallBounds(
  door: FloorDoorway,
  rooms: ResolvedFloorPlanRoom[]
): { min: number; max: number } {
  const indoorRooms = rooms.filter((r) => !r.isOutdoor);
  const candidateSpans: { lo: number; hi: number }[] = [];

  for (const room of indoorRooms) {
    const poly = room.polygon;
    let bestSpan: { lo: number; hi: number; overlap: number } | null = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (door.orientation === 'v') {
        if (Math.abs(a.x - b.x) < 0.15 && Math.abs((a.x + b.x) / 2 - door.pos) < 0.2) {
          const lo = Math.min(a.y, b.y);
          const hi = Math.max(a.y, b.y);
          const overlap = Math.min(hi, door.end) - Math.max(lo, door.start);
          if (overlap > 0.05 && (!bestSpan || overlap > bestSpan.overlap)) {
            bestSpan = { lo, hi, overlap };
          }
        }
      } else {
        if (Math.abs(a.y - b.y) < 0.15 && Math.abs((a.y + b.y) / 2 - door.pos) < 0.2) {
          const lo = Math.min(a.x, b.x);
          const hi = Math.max(a.x, b.x);
          const overlap = Math.min(hi, door.end) - Math.max(lo, door.start);
          if (overlap > 0.05 && (!bestSpan || overlap > bestSpan.overlap)) {
            bestSpan = { lo, hi, overlap };
          }
        }
      }
    }
    if (bestSpan) {
      candidateSpans.push({ lo: bestSpan.lo, hi: bestSpan.hi });
    }
  }

  if (candidateSpans.length > 0) {
    const min = Math.max(...candidateSpans.map((s) => s.lo));
    const max = Math.min(...candidateSpans.map((s) => s.hi));
    if (max - min >= 0.3) {
      return { min: round2(min), max: round2(max) };
    }
  }

  return { min: round2(door.start), max: round2(door.end) };
}

function adjustStaticWallsForDoors(
  staticWalls: FloorWallSegment[],
  defaultDoors: FloorDoorway[],
  effectiveDoors: FloorDoorway[]
): FloorWallSegment[] {
  const effectiveById = new Map(effectiveDoors.map((d) => [d.id, d]));
  const changedDoors = defaultDoors
    .map((orig) => ({ orig, eff: effectiveById.get(orig.id) }))
    .filter(
      (pair): pair is { orig: FloorDoorway; eff: FloorDoorway } =>
        Boolean(pair.eff) &&
        (Math.abs(pair.eff!.start - pair.orig.start) >= 0.005 ||
          Math.abs(pair.eff!.end - pair.orig.end) >= 0.005)
    );

  if (changedDoors.length === 0) return staticWalls;

  const out: FloorWallSegment[] = [];
  for (const w of staticWalls) {
    const isH = Math.abs(w.y1 - w.y2) < 0.02;
    const isV = Math.abs(w.x1 - w.x2) < 0.02;
    if (!isH && !isV) {
      out.push(w);
      continue;
    }

    const orient: 'h' | 'v' = isH ? 'h' : 'v';
    const pos = orient === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
    let s1 = orient === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
    let s2 = orient === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
    const origS1 = s1;
    const origS2 = s2;

    for (const { orig, eff } of changedDoors) {
      if (orig.orientation !== orient || Math.abs(orig.pos - pos) >= 0.025) continue;
      if (Math.abs(origS2 - orig.start) < 0.025) {
        s2 = eff.start;
      }
      if (Math.abs(origS1 - orig.end) < 0.025) {
        s1 = eff.end;
      }
    }

    if (s2 - s1 < 0.015) continue;

    if (orient === 'h') {
      const forward = w.x1 <= w.x2;
      out.push({
        ...w,
        x1: round2(forward ? s1 : s2),
        x2: round2(forward ? s2 : s1),
      });
    } else {
      const forward = w.y1 <= w.y2;
      out.push({
        ...w,
        y1: round2(forward ? s1 : s2),
        y2: round2(forward ? s2 : s1),
      });
    }
  }
  return out;
}

function buildDynamicInteriorRoomWalls(
  room: ResolvedFloorPlanRoom,
  otherInteriorRooms: ResolvedFloorPlanRoom[],
  doors: FloorDoorway[],
  snackDivider: SnackDividerConfig | null,
  openEdgeSet?: Set<number>,
  openMasks: FloorWallSegment[] = []
): FloorWallSegment[] {
  const poly = ensureClockwisePolygon(room.polygon);
  if (poly.length < 3) return [];

  const walls: FloorWallSegment[] = [];
  for (let edgeIdx = 0; edgeIdx < poly.length; edgeIdx++) {
    if (openEdgeSet?.has(edgeIdx)) continue;
    const a = poly[edgeIdx];
    const b = poly[(edgeIdx + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.08) continue;

    const ux = dx / len;
    const uy = dy / len;
    const { nx, ny } = getPolygonEdgeNormal(poly, edgeIdx);
    const side = describePolygonEdgeSide(nx, ny);

    // Determine cutouts along [0, len] for doors, snack divider, and open virtual boundaries
    const openings: { start: number; end: number }[] = [];

    for (const d of doors) {
      const dDx = d.orientation === 'h' ? 1 : 0;
      const dDy = d.orientation === 'v' ? 1 : 0;
      if (Math.abs(ux * dDy - uy * dDx) > 0.12) continue;

      const dMidX = d.orientation === 'h' ? (d.start + d.end) / 2 : d.pos;
      const dMidY = d.orientation === 'v' ? (d.start + d.end) / 2 : d.pos;
      const perp = Math.abs((dMidX - a.x) * -uy + (dMidY - a.y) * ux);
      if (perp > 0.12) continue;

      const xA = d.orientation === 'h' ? d.start : d.pos;
      const yA = d.orientation === 'v' ? d.start : d.pos;
      const xB = d.orientation === 'h' ? d.end : d.pos;
      const yB = d.orientation === 'v' ? d.end : d.pos;
      const tA = (xA - a.x) * ux + (yA - a.y) * uy;
      const tB = (xB - a.x) * ux + (yB - a.y) * uy;
      const s = Math.max(0, Math.min(tA, tB));
      const e = Math.min(len, Math.max(tA, tB));
      if (e - s > 0.05) {
        openings.push({ start: s, end: e });
      }
    }

    if (snackDivider && (room.id === 'cucina' || room.id === 'soggiorno')) {
      const sdx = snackDivider.x2 - snackDivider.x1;
      const sdy = snackDivider.y2 - snackDivider.y1;
      const slen = Math.hypot(sdx, sdy);
      if (slen > 0.1) {
        const smx = (snackDivider.x1 + snackDivider.x2) / 2;
        const smy = (snackDivider.y1 + snackDivider.y2) / 2;
        const perp = Math.abs((smx - a.x) * -uy + (smy - a.y) * ux);
        const cross = Math.abs((sdx * -uy + sdy * ux) / slen);
        if (perp < 0.12 && cross < 0.12) {
          const tA = (snackDivider.x1 - a.x) * ux + (snackDivider.y1 - a.y) * uy;
          const tB = (snackDivider.x2 - a.x) * ux + (snackDivider.y2 - a.y) * uy;
          const s = Math.max(0, Math.min(tA, tB));
          const e = Math.min(len, Math.max(tA, tB));
          if (e - s > 0.05) {
            openings.push({ start: s, end: e });
          }
        }
      }
    }

    for (const om of openMasks) {
      const mdx = om.x2 - om.x1;
      const mdy = om.y2 - om.y1;
      const mlen = Math.hypot(mdx, mdy);
      if (mlen < 0.08) continue;
      const mmx = (om.x1 + om.x2) / 2;
      const mmy = (om.y1 + om.y2) / 2;
      const perp = Math.abs((mmx - a.x) * -uy + (mmy - a.y) * ux);
      const cross = Math.abs((mdx * -uy + mdy * ux) / mlen);
      if (perp < 0.1 && cross < 0.12) {
        const tA = (om.x1 - a.x) * ux + (om.y1 - a.y) * uy;
        const tB = (om.x2 - a.x) * ux + (om.y2 - a.y) * uy;
        const s = Math.max(0, Math.min(tA, tB));
        const e = Math.min(len, Math.max(tA, tB));
        if (e - s > 0.05) {
          openings.push({ start: s, end: e });
        }
      }
    }

    // Subtract openings from [0, len]
    let solidSpans: { start: number; end: number }[] = [{ start: 0, end: len }];
    for (const op of openings) {
      const next: { start: number; end: number }[] = [];
      for (const sp of solidSpans) {
        if (op.end <= sp.start + 0.02 || op.start >= sp.end - 0.02) {
          next.push(sp);
        } else {
          if (op.start - sp.start > 0.015) {
            next.push({ start: sp.start, end: op.start });
          }
          if (sp.end - op.end > 0.015) {
            next.push({ start: op.end, end: sp.end });
          }
        }
      }
      solidSpans = next;
    }

    solidSpans.forEach((sp, spIdx) => {
      if (sp.end - sp.start < 0.015) return;
      const x1 = round2(a.x + ux * sp.start);
      const y1 = round2(a.y + uy * sp.start);
      const x2 = round2(a.x + ux * sp.end);
      const y2 = round2(a.y + uy * sp.end);
      const midX = (x1 + x2) / 2 + nx * 0.15;
      const midY = (y1 + y2) / 2 + ny * 0.15;
      const adjacentRoom = otherInteriorRooms.find((other) =>
        isPointInPolygon(midX, midY, other.polygon)
      );
      const isExterior = !adjacentRoom;

      walls.push({
        id: `w_${room.id}_dyn_e${edgeIdx}_s${spIdx + 1}`,
        x1,
        y1,
        x2,
        y2,
        exterior: isExterior,
        kind: isExterior ? 'exterior' : 'interior',
        roomIds: adjacentRoom ? [room.id, adjacentRoom.id] : [room.id],
        label: `Parete ${side} ${room.shortName}${solidSpans.length > 1 ? ` (${spIdx + 1})` : ''}`,
        polygonEdgeIndex: edgeIdx,
      });
    });
  }

  return walls;
}

function subtractCollinearWallOverlaps(
  staticWalls: FloorWallSegment[],
  dynamicWalls: FloorWallSegment[],
  endpointPad = 0.02
): FloorWallSegment[] {
  if (dynamicWalls.length === 0) return staticWalls;

  const out: FloorWallSegment[] = [];
  for (const w of staticWalls) {
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const isH = Math.abs(dy) < 0.02;
    const isV = Math.abs(dx) < 0.02;
    if (!isH && !isV) {
      out.push(w);
      continue;
    }

    const lineCoord = isH ? w.y1 : w.x1;
    const segMin = isH ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
    const segMax = isH ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);

    const overlaps: { start: number; end: number }[] = [];
    for (const dw of dynamicWalls) {
      const dDx = dw.x2 - dw.x1;
      const dDy = dw.y2 - dw.y1;
      if (isH && Math.abs(dDy) < 0.02 && Math.abs(dw.y1 - lineCoord) < 0.06) {
        const dMin = Math.min(dw.x1, dw.x2);
        const dMax = Math.max(dw.x1, dw.x2);
        if (dMax > segMin + 0.03 && dMin < segMax - 0.03) {
          overlaps.push({ start: dMin - endpointPad, end: dMax + endpointPad });
        }
      } else if (isV && Math.abs(dDx) < 0.02 && Math.abs(dw.x1 - lineCoord) < 0.06) {
        const dMin = Math.min(dw.y1, dw.y2);
        const dMax = Math.max(dw.y1, dw.y2);
        if (dMax > segMin + 0.03 && dMin < segMax - 0.03) {
          overlaps.push({ start: dMin - endpointPad, end: dMax + endpointPad });
        }
      }
    }

    if (overlaps.length === 0) {
      out.push(w);
      continue;
    }

    let spans: { start: number; end: number }[] = [{ start: segMin, end: segMax }];
    for (const ov of overlaps) {
      const next: { start: number; end: number }[] = [];
      for (const sp of spans) {
        if (ov.end <= sp.start + 0.02 || ov.start >= sp.end - 0.02) {
          next.push(sp);
        } else {
          if (ov.start - sp.start > 0.08) next.push({ start: sp.start, end: ov.start });
          if (sp.end - ov.end > 0.08) next.push({ start: ov.end, end: sp.end });
        }
      }
      spans = next;
    }

    spans.forEach((sp, idx) => {
      if (sp.end - sp.start < 0.08) return;
      out.push({
        ...w,
        id: spans.length > 1 ? `${w.id}_clip${idx + 1}` : w.id,
        x1: isH ? round2(sp.start) : w.x1,
        y1: isH ? w.y1 : round2(sp.start),
        x2: isH ? round2(sp.end) : w.x2,
        y2: isH ? w.y2 : round2(sp.end),
      });
    });
  }

  return out;
}

function enrichWallSegments(
  rawWalls: FloorWallSegment[],
  globalCeilingHeight: number,
  roomsById: Map<FloorPlanRoomId, ResolvedFloorPlanRoom>
): ResolvedWallSegment[] {
  const baseList = rawWalls.map((w) => {
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const length = round2(Math.hypot(dx, dy));
    const orientation: 'h' | 'v' | 'diag' =
      Math.abs(dy) < 0.01 ? 'h' : Math.abs(dx) < 0.01 ? 'v' : 'diag';
    const heightM = w.kind === 'parapet' ? FLOORPLAN_PARAPET_HEIGHT_M : globalCeilingHeight;
    let polygonEdgeIndex = w.polygonEdgeIndex;
    if (polygonEdgeIndex === undefined && w.roomIds[0]) {
      const primaryRoom = roomsById.get(w.roomIds[0]);
      if (primaryRoom) {
        const matchedIdx = findMatchingPolygonEdgeIndex(primaryRoom.polygon, w);
        if (matchedIdx !== null) {
          polygonEdgeIndex = matchedIdx;
        }
      }
    }
    return {
      ...w,
      ...(polygonEdgeIndex !== undefined ? { polygonEdgeIndex } : {}),
      length,
      orientation,
      midX: round2((w.x1 + w.x2) / 2),
      midY: round2((w.y1 + w.y2) / 2),
      heightM,
    };
  });

  // Compute continuous wall spans for collinear walls of the same structural class
  return baseList.map((w) => {
    if (w.orientation === 'diag') {
      return { ...w, continuousLength: w.length, continuousSpanCount: 1 };
    }
    const isH = w.orientation === 'h';
    const lineCoord = isH ? w.y1 : w.x1;

    const collinear = baseList
      .filter((other) => {
        if (other.orientation !== w.orientation) return false;
        if ((other.kind === 'parapet') !== (w.kind === 'parapet')) return false;
        const otherLine = isH ? other.y1 : other.x1;
        return Math.abs(otherLine - lineCoord) < 0.03;
      })
      .map((seg) => {
        const a = isH ? Math.min(seg.x1, seg.x2) : Math.min(seg.y1, seg.y2);
        const b = isH ? Math.max(seg.x1, seg.x2) : Math.max(seg.y1, seg.y2);
        return { id: seg.id, start: a, end: b };
      })
      .sort((a, b) => a.start - b.start);

    // Group collinear segments that touch or span a normal door/opening (<= 2.0 m)
    const groups: { start: number; end: number; ids: string[] }[] = [];
    for (const seg of collinear) {
      const last = groups[groups.length - 1];
      if (!last || seg.start - last.end > 2.05) {
        groups.push({ start: seg.start, end: seg.end, ids: [seg.id] });
      } else {
        last.end = Math.max(last.end, seg.end);
        last.ids.push(seg.id);
      }
    }

    const matchingGroup = groups.find((g) => g.ids.includes(w.id));
    const continuousLength = matchingGroup
      ? round2(matchingGroup.end - matchingGroup.start)
      : w.length;
    const continuousSpanCount = matchingGroup ? matchingGroup.ids.length : 1;

    return {
      ...w,
      continuousLength,
      continuousSpanCount,
    };
  });
}

export function resolveFloorPlanState(
  customization: HouseFloorplanCustomization
): ResolvedFloorPlanState {
  const globalCeilingHeight =
    Number.isFinite(customization.ceilingHeight) &&
    customization.ceilingHeight >= 1.8 &&
    customization.ceilingHeight <= 5
      ? round2(customization.ceilingHeight)
      : FLOORPLAN_CEILING_HEIGHT_M;

  // First pass: apply raw overrides (prefer custom polygon when provided, else rects)
  const rawRooms = FLOORPLAN_ROOMS.map((base) => {
    const ov = customization.roomOverrides?.[base.id];
    const legacyDefaultPoly = rectsToPolygon(base.rects);
    const matchesLegacyDefault =
      Boolean(ov?.polygon) &&
      base.defaultPolygon &&
      ov!.polygon!.length === legacyDefaultPoly.length &&
      ov!.polygon!.every(
        (pt, idx) =>
          Math.abs(pt.x - legacyDefaultPoly[idx].x) < 0.015 &&
          Math.abs(pt.y - legacyDefaultPoly[idx].y) < 0.015
      );

    const hasCustomPoly = Boolean(ov?.polygon && ov.polygon.length >= 3 && !matchesLegacyDefault);
    const hasCustomRects = Boolean(ov?.rects && ov.rects.length > 0 && !matchesLegacyDefault);

    const polygon = hasCustomPoly
      ? ensureClockwisePolygon(cleanPolygonVertices(ov!.polygon!, false))
      : hasCustomRects
        ? rectsToPolygon(
            ov!.rects!.map((r) => ({
              x: round2(r.x),
              y: round2(r.y),
              w: Math.max(0.4, round2(r.w)),
              h: Math.max(0.4, round2(r.h)),
            }))
          )
        : base.defaultPolygon
          ? ensureClockwisePolygon(cleanPolygonVertices(base.defaultPolygon, false))
          : rectsToPolygon(base.rects);

    const isOrtho = isOrthogonalPolygon(polygon);

    const rects = hasCustomPoly
      ? polygonToHorizontalRects(polygon)
      : hasCustomRects
        ? ov!.rects!.map((r) => ({
            x: round2(r.x),
            y: round2(r.y),
            w: Math.max(0.4, round2(r.w)),
            h: Math.max(0.4, round2(r.h)),
          }))
        : base.rects.map((r) => ({ ...r }));

    const hasOpenEdges = Boolean(ov?.openEdges && ov.openEdges.length > 0);
    const isCustomized = Boolean(
      ov &&
        (hasCustomPoly ||
          hasCustomRects ||
          hasOpenEdges ||
          (ov.edgeRuns && ov.edgeRuns.length > 0) ||
          (ov.name && ov.name !== base.name) ||
          (ov.shortName && ov.shortName !== base.shortName) ||
          (ov.description && ov.description !== base.description) ||
          (typeof ov.ceilingHeight === 'number' && Math.abs(ov.ceilingHeight - globalCeilingHeight) > 0.01))
    );

    return {
      base,
      ov,
      rects,
      polygon,
      isOrtho,
      isCustomized,
      hasCustomGeometry: hasCustomPoly || hasCustomRects,
    };
  });

  // For Z-fight-free 3D rendering AND accurate net floor areas when e.g. Cucina expands into Soggiorno:
  const customCarversForSoggiorno: FloorRect[] = [];
  const customizedInteriorRoomIds = new Set<FloorPlanRoomId>();
  for (const item of rawRooms) {
    if (!item.base.isOutdoor && item.hasCustomGeometry) {
      customizedInteriorRoomIds.add(item.base.id);
    }
    if (item.base.id === 'soggiorno') continue;
    if (item.base.isOutdoor) continue;
    if (item.isCustomized || item.base.id === 'ripostiglio' || item.base.id === 'cucina') {
      customCarversForSoggiorno.push(...item.rects);
    }
  }

  const resolvedRooms: ResolvedFloorPlanRoom[] = rawRooms.map(
    ({ base, ov, rects, polygon, isOrtho, isCustomized, hasCustomGeometry }) => {
      const effectiveRects =
        base.id === 'soggiorno' ? subtractRects(rects, customCarversForSoggiorno) : rects;
      const clippedRects = effectiveRects.length > 0 ? effectiveRects : rects;

      const areaRaw = isOrtho
        ? computeRectsUnionArea(clippedRects)
        : computePolygonArea(polygon);
      const areaSqm = Math.round(areaRaw * 10) / 10;
      const perimeterM = round2(
        base.id === 'soggiorno' && isOrtho
          ? computeRectsUnionPerimeter(clippedRects)
          : computePolygonPerimeter(polygon)
      );
      const bbox = isOrtho
        ? computeRectsBoundingBox(clippedRects)
        : computePolygonBoundingBox(polygon);
      const dimensionsLabel = `${bbox.w.toFixed(2).replace('.', ',')} × ${bbox.h
        .toFixed(2)
        .replace('.', ',')} m`;

      const ceilingHeight =
        typeof ov?.ceilingHeight === 'number' &&
        Number.isFinite(ov.ceilingHeight) &&
        ov.ceilingHeight >= 1.8 &&
        ov.ceilingHeight <= 5
          ? round2(ov.ceilingHeight)
          : globalCeilingHeight;

      const labelPos = hasCustomGeometry
        ? isOrtho
          ? computeRectsCentroid(clippedRects)
          : computePolygonCentroid(polygon)
        : base.labelPos;

      return {
        ...base,
        name: ov?.name?.trim() ? ov.name.trim() : base.name,
        shortName: ov?.shortName?.trim() ? ov.shortName.trim() : base.shortName,
        description: ov?.description?.trim() ? ov.description.trim() : base.description,
        rects,
        clippedRects,
        polygon,
        isOrthogonal: isOrtho,
        labelPos,
        areaSqm,
        dimensionsLabel,
        perimeterM,
        ceilingHeight,
        volumeMc: Math.round(areaRaw * ceilingHeight * 10) / 10,
        isCustomized,
        boundingBox: bbox,
      };
    }
  );

  // Collect open (wall-less) room boundaries and hidden wall overrides
  const openEdgesByRoom = new Map<FloorPlanRoomId, Set<number>>();
  for (const room of resolvedRooms) {
    const rawEdges = customization.roomOverrides?.[room.id]?.openEdges;
    if (Array.isArray(rawEdges) && rawEdges.length > 0) {
      const validSet = new Set(
        rawEdges.filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < room.polygon.length)
      );
      if (validSet.size > 0) openEdgesByRoom.set(room.id, validSet);
    }
  }
  const hiddenWallIds = Array.isArray(customization.hiddenWallIds)
    ? Array.from(new Set(customization.hiddenWallIds.filter((id) => typeof id === 'string' && id.trim())))
    : [];
  const hiddenWallSet = new Set(hiddenWallIds);

  // Dynamic terrace parapets + columns + structural house walls
  const interiorRooms = resolvedRooms.filter((r) => !r.isOutdoor);
  const interiorRects = interiorRooms.flatMap((r) => r.rects);
  const terraceOvest = resolvedRooms.find((r) => r.id === 'terrazza_ovest');
  const terraceEst = resolvedRooms.find((r) => r.id === 'terrazza_est');
  const ovestRes = terraceOvest
    ? buildTerraceParapetWalls(
        'terrazza_ovest',
        terraceOvest.polygon,
        interiorRects,
        customization.roomOverrides?.terrazza_ovest?.edgeRuns,
        globalCeilingHeight,
        openEdgesByRoom.get('terrazza_ovest')
      )
    : { parapets: [], columns: [] };
  const estRes = terraceEst
    ? buildTerraceParapetWalls(
        'terrazza_est',
        terraceEst.polygon,
        interiorRects,
        customization.roomOverrides?.terrazza_est?.edgeRuns,
        globalCeilingHeight,
        openEdgesByRoom.get('terrazza_est')
      )
    : { parapets: [], columns: [] };

  const allDynamicParapets: FloorWallSegment[] = [...ovestRes.parapets, ...estRes.parapets];
  const dynamicParapets: FloorWallSegment[] = allDynamicParapets.filter(
    (p) => !hiddenWallSet.has(p.id)
  );
  const columns: ResolvedFloorColumn[] = [...ovestRes.columns, ...estRes.columns];

  const roomsById = new Map<FloorPlanRoomId, ResolvedFloorPlanRoom>(
    resolvedRooms.map((r) => [r.id, r])
  );

  // Build virtual open boundary lines (where physical walls are removed but room perimeter remains)
  const openBoundariesRaw: FloorWallSegment[] = [];
  for (const room of resolvedRooms) {
    const openSet = openEdgesByRoom.get(room.id);
    if (!openSet || openSet.size === 0) continue;
    const poly = ensureClockwisePolygon(room.polygon);
    for (const edgeIdx of Array.from(openSet).sort((a, b) => a - b)) {
      if (edgeIdx < 0 || edgeIdx >= poly.length) continue;
      const a = poly[edgeIdx];
      const b = poly[(edgeIdx + 1) % poly.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 0.08) continue;
      const { nx, ny } = getPolygonEdgeNormal(poly, edgeIdx);
      const side = describePolygonEdgeSide(nx, ny);
      const midProbeX = (a.x + b.x) / 2 + nx * 0.15;
      const midProbeY = (a.y + b.y) / 2 + ny * 0.15;
      const adjacentRoom = !room.isOutdoor
        ? interiorRooms.find(
            (other) => other.id !== room.id && isPointInPolygon(midProbeX, midProbeY, other.polygon)
          )
        : undefined;
      openBoundariesRaw.push({
        id: `open_${room.id}_e${edgeIdx}`,
        x1: round2(a.x),
        y1: round2(a.y),
        x2: round2(b.x),
        y2: round2(b.y),
        exterior: !adjacentRoom,
        kind: room.isOutdoor ? 'parapet' : adjacentRoom ? 'interior' : 'exterior',
        roomIds: adjacentRoom ? [room.id, adjacentRoom.id] : [room.id],
        label: `Confine ${side} ${room.shortName}`,
        polygonEdgeIndex: edgeIdx,
      });
    }
  }

  for (const hw of FLOORPLAN_WALLS) {
    if (!hiddenWallSet.has(hw.id)) continue;
    if (hw.roomIds.some((rId) => customizedInteriorRoomIds.has(rId))) continue;
    openBoundariesRaw.push({
      ...hw,
      id: `open_wall_${hw.id}`,
      label: hw.label ? `Confine (${hw.label})` : 'Confine aperto',
    });
  }

  // Adjust Passaggio Cucina start dynamically if Soggiorno south wall was shortened/lengthened at its split corner
  const resolvedSoggiorno = roomsById.get('soggiorno');
  let cucinaPassageStartX: number | null = null;
  if (resolvedSoggiorno && resolvedSoggiorno.polygon.length >= 4) {
    const sPoly = resolvedSoggiorno.polygon;
    for (let i = 0; i < sPoly.length; i++) {
      const pPrev = sPoly[(i - 1 + sPoly.length) % sPoly.length];
      const pCurr = sPoly[i];
      const pNext = sPoly[(i + 1) % sPoly.length];
      if (
        Math.abs(pCurr.y - 13.4) < 0.15 &&
        Math.abs(pPrev.y - pCurr.y) < 0.05 &&
        Math.abs(pNext.y - pCurr.y) < 0.05 &&
        pPrev.x > pCurr.x + 0.15 &&
        pCurr.x > pNext.x + 0.15 &&
        pCurr.x >= 4.0 &&
        pCurr.x <= 7.45
      ) {
        cucinaPassageStartX = pCurr.x;
        break;
      }
    }
  }
  const effectiveDoors: FloorDoorway[] = FLOORPLAN_DOORS.map((d) => {
    const ov = customization.doorOverrides?.[d.id];
    const extraDoorProps = ov
      ? {
          ...(ov.heightM !== undefined ? { heightM: round2(ov.heightM) } : {}),
          ...(ov.frameTopM !== undefined ? { frameTopM: round3(ov.frameTopM) } : {}),
          ...(ov.frameSideM !== undefined ? { frameSideM: round3(ov.frameSideM) } : {}),
        }
      : {};
    const baseApplied =
      ov && Number.isFinite(ov.start) && Number.isFinite(ov.end) && ov.end - ov.start >= 0.3
        ? { ...d, start: round2(ov.start), end: round2(ov.end), ...extraDoorProps }
        : d.id === 'd_cucina' && cucinaPassageStartX !== null && cucinaPassageStartX < d.end - 0.15
          ? { ...d, start: round2(cucinaPassageStartX) }
          : d;
    const bounds = getDoorWallBounds(d, interiorRooms);
    const span = bounds.max - bounds.min;
    if (span >= 0.3) {
      const len = Math.min(span, Math.max(0.3, round2(baseApplied.end - baseApplied.start)));
      const clampedStart = round2(
        Math.max(bounds.min, Math.min(bounds.max - len, baseApplied.start))
      );
      const clampedEnd = round2(Math.min(bounds.max, clampedStart + len));
      if (clampedEnd - clampedStart >= 0.3) {
        return { ...baseApplied, start: clampedStart, end: clampedEnd };
      }
    }
    return baseApplied;
  }).filter((door) => {
    if (door.isWidePassage && !door.isFrenchDoor && !door.isSliding) return true;
    const mid = (door.start + door.end) / 2;
    const onOpenBoundary = openBoundariesRaw.some((ob) => {
      if (door.orientation === 'v') {
        if (Math.abs(ob.x1 - ob.x2) > 0.08 || Math.abs(ob.x1 - door.pos) > 0.1) return false;
        const lo = Math.min(ob.y1, ob.y2);
        const hi = Math.max(ob.y1, ob.y2);
        return mid >= lo - 0.02 && mid <= hi + 0.02;
      }
      if (Math.abs(ob.y1 - ob.y2) > 0.08 || Math.abs(ob.y1 - door.pos) > 0.1) return false;
      const lo = Math.min(ob.x1, ob.x2);
      const hi = Math.max(ob.x1, ob.x2);
      return mid >= lo - 0.02 && mid <= hi + 0.02;
    });
    return !onOpenBoundary;
  });

  // Rebuild walls dynamically for any customized indoor room and clip static walls that collide
  const dynamicInteriorWalls: FloorWallSegment[] = [];
  for (const room of interiorRooms) {
    if (!customizedInteriorRoomIds.has(room.id)) continue;
    const others = interiorRooms.filter((r) => r.id !== room.id);
    dynamicInteriorWalls.push(
      ...buildDynamicInteriorRoomWalls(
        room,
        others,
        effectiveDoors,
        customization.snackDivider,
        openEdgesByRoom.get(room.id),
        openBoundariesRaw
      )
    );
  }

  const keptStaticWalls = adjustStaticWallsForDoors(
    FLOORPLAN_WALLS.filter(
      (w) =>
        !hiddenWallSet.has(w.id) &&
        !w.roomIds.some((rId) => customizedInteriorRoomIds.has(rId))
    ),
    FLOORPLAN_DOORS,
    effectiveDoors
  );
  const clippedStatic = subtractCollinearWallOverlaps(
    subtractCollinearWallOverlaps(keptStaticWalls, dynamicInteriorWalls, 0.02),
    openBoundariesRaw,
    0
  );
  const nonOverlappingStatic = clippedStatic.filter((w) => !hiddenWallSet.has(w.id));
  for (const sw of clippedStatic) {
    if (hiddenWallSet.has(sw.id)) {
      openBoundariesRaw.push({
        ...sw,
        id: `open_wall_${sw.id}`,
        label: sw.label ? `Confine (${sw.label})` : 'Confine aperto',
      });
    }
  }

  for (const dp of allDynamicParapets) {
    if (hiddenWallSet.has(dp.id)) {
      openBoundariesRaw.push({
        ...dp,
        id: `open_wall_${dp.id}`,
        label: dp.label ? `Confine (${dp.label})` : 'Confine aperto',
      });
    }
  }

  const visibleDynamicInteriorWalls = dynamicInteriorWalls.filter((w) => !hiddenWallSet.has(w.id));
  for (const dw of dynamicInteriorWalls) {
    if (hiddenWallSet.has(dw.id)) {
      openBoundariesRaw.push({
        ...dw,
        id: `open_wall_${dw.id}`,
        label: dw.label ? `Confine (${dw.label})` : 'Confine aperto',
      });
    }
  }

  const walls = enrichWallSegments(
    [...nonOverlappingStatic, ...visibleDynamicInteriorWalls, ...dynamicParapets],
    globalCeilingHeight,
    roomsById
  );
  const openBoundaries = enrichWallSegments(openBoundariesRaw, globalCeilingHeight, roomsById);

  // Bounds across all rooms (using polygon vertices so even non-orthogonal shapes fit cleanly)
  const allPolyPts = resolvedRooms.flatMap((r) => r.polygon);
  const fullBox = computePolygonBoundingBox(allPolyPts);
  const bounds: FloorPlanBounds = {
    minX: fullBox.x,
    maxX: round2(fullBox.x + fullBox.w),
    minY: fullBox.y,
    maxY: round2(fullBox.y + fullBox.h),
    width: fullBox.w,
    height: fullBox.h,
    centerX: round2(fullBox.x + fullBox.w / 2),
    centerY: round2(fullBox.y + fullBox.h / 2),
  };

  const totalInteriorSqm =
    Math.round(
      resolvedRooms.filter((r) => !r.isOutdoor).reduce((acc, r) => acc + r.areaSqm, 0) * 10
    ) / 10;
  const totalOutdoorSqm =
    Math.round(
      resolvedRooms.filter((r) => Boolean(r.isOutdoor)).reduce((acc, r) => acc + r.areaSqm, 0) * 10
    ) / 10;

  return {
    rooms: resolvedRooms,
    walls,
    openBoundaries,
    hiddenWallIds,
    columns,
    doors: effectiveDoors,
    bounds,
    ceilingHeight: globalCeilingHeight,
    totalInteriorSqm,
    totalOutdoorSqm,
    totalSqm: Math.round((totalInteriorSqm + totalOutdoorSqm) * 10) / 10,
    snackDivider: customization.snackDivider,
    customSegments: customization.customSegments,
  };
}

export function sanitizeFloorplanCustomization(raw: unknown): HouseFloorplanCustomization {
  const def = getDefaultFloorplanCustomization();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<HouseFloorplanCustomization>;

  const ceilingHeight =
    typeof obj.ceilingHeight === 'number' &&
    Number.isFinite(obj.ceilingHeight) &&
    obj.ceilingHeight >= 1.8 &&
    obj.ceilingHeight <= 5
      ? round2(obj.ceilingHeight)
      : FLOORPLAN_CEILING_HEIGHT_M;

  const validRoomIds = new Set<string>(FLOORPLAN_ROOMS.map((r) => r.id));
  const roomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>> = {};

  if (obj.roomOverrides && typeof obj.roomOverrides === 'object') {
    for (const [k, v] of Object.entries(obj.roomOverrides)) {
      if (!validRoomIds.has(k) || !v || typeof v !== 'object') continue;
      const ov = v as RoomOverride;
      const cleanOv: RoomOverride = {};
      if (typeof ov.name === 'string' && ov.name.trim()) cleanOv.name = ov.name.trim().slice(0, 48);
      if (typeof ov.shortName === 'string' && ov.shortName.trim()) {
        cleanOv.shortName = ov.shortName.trim().slice(0, 24);
      }
      if (typeof ov.description === 'string' && ov.description.trim()) {
        cleanOv.description = ov.description.trim().slice(0, 240);
      }
      if (
        typeof ov.ceilingHeight === 'number' &&
        Number.isFinite(ov.ceilingHeight) &&
        ov.ceilingHeight >= 1.8 &&
        ov.ceilingHeight <= 5
      ) {
        cleanOv.ceilingHeight = round2(ov.ceilingHeight);
      }
      if (Array.isArray(ov.polygon) && ov.polygon.length >= 3) {
        const rawPts = ov.polygon
          .filter(
            (p) =>
              p &&
              typeof p.x === 'number' &&
              typeof p.y === 'number' &&
              Number.isFinite(p.x) &&
              Number.isFinite(p.y)
          )
          .slice(0, 32)
          .map((p) => ({ x: round2(p.x), y: round2(p.y) }));
        const cleaned = cleanPolygonVertices(rawPts, false);
        if (cleaned.length >= 3 && computePolygonArea(cleaned) >= 0.15) {
          cleanOv.polygon = ensureClockwisePolygon(cleaned);
        }
      }
      if (!cleanOv.polygon && Array.isArray(ov.rects) && ov.rects.length > 0) {
        const cleanRects = ov.rects
          .filter(
            (r) =>
              r &&
              typeof r.x === 'number' &&
              typeof r.y === 'number' &&
              typeof r.w === 'number' &&
              typeof r.h === 'number' &&
              Number.isFinite(r.x) &&
              Number.isFinite(r.y) &&
              Number.isFinite(r.w) &&
              Number.isFinite(r.h)
          )
          .slice(0, 12)
          .map((r) => ({
            x: round2(r.x),
            y: round2(r.y),
            w: Math.max(0.4, round2(r.w)),
            h: Math.max(0.4, round2(r.h)),
          }));
        if (cleanRects.length > 0) cleanOv.rects = cleanRects;
      }
      if (Array.isArray(ov.edgeRuns) && ov.edgeRuns.length > 0) {
        const cleanRuns: TerraceEdgeRun[] = [];
        for (const run of ov.edgeRuns.slice(0, 16)) {
          if (
            !run ||
            typeof run.edgeIndex !== 'number' ||
            !Number.isInteger(run.edgeIndex) ||
            run.edgeIndex < 0 ||
            run.edgeIndex >= 32 ||
            !Array.isArray(run.items)
          ) {
            continue;
          }
          const cleanItems: TerraceRunItem[] = run.items
            .filter(
              (it) =>
                it &&
                (it.kind === 'segment' || it.kind === 'column') &&
                typeof it.lengthM === 'number' &&
                Number.isFinite(it.lengthM) &&
                it.lengthM > 0
            )
            .slice(0, 40)
            .map((it) => ({
              kind: it.kind,
              lengthM: Math.min(30, Math.max(0.05, round2(it.lengthM))),
              ...(it.kind === 'column' &&
              typeof it.depthM === 'number' &&
              Number.isFinite(it.depthM) &&
              it.depthM > 0
                ? { depthM: Math.min(2, Math.max(0.1, round2(it.depthM))) }
                : {}),
            }));
          if (cleanItems.length > 0) {
            cleanRuns.push({
              edgeIndex: run.edgeIndex,
              ...(run.anchor === 'end' ? { anchor: 'end' } : {}),
              items: cleanItems,
            });
          }
        }
        if (cleanRuns.length > 0) cleanOv.edgeRuns = cleanRuns;
      }
      if (Array.isArray(ov.openEdges) && ov.openEdges.length > 0) {
        const cleanOpen = Array.from(
          new Set(
            ov.openEdges.filter(
              (idx): idx is number =>
                typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < 32
            )
          )
        ).sort((a, b) => a - b);
        if (cleanOpen.length > 0) cleanOv.openEdges = cleanOpen;
      }
      if (Object.keys(cleanOv).length > 0) {
        roomOverrides[k as FloorPlanRoomId] = cleanOv;
      }
    }
  }

  const customSegments: CustomMeasurementSegment[] = Array.isArray(obj.customSegments)
    ? obj.customSegments
        .filter(
          (s) =>
            s &&
            typeof s.id === 'string' &&
            typeof s.x1 === 'number' &&
            typeof s.y1 === 'number' &&
            typeof s.x2 === 'number' &&
            typeof s.y2 === 'number' &&
            Number.isFinite(s.x1) &&
            Number.isFinite(s.y1) &&
            Number.isFinite(s.x2) &&
            Number.isFinite(s.y2)
        )
        .slice(0, 40)
        .map((s) => ({
          id: s.id.slice(0, 40),
          label: (typeof s.label === 'string' ? s.label.trim() : '') || 'Segmento',
          x1: round2(s.x1),
          y1: round2(s.y1),
          x2: round2(s.x2),
          y2: round2(s.y2),
        }))
    : [];

  let snackDivider: SnackDividerConfig | null = null;
  if (
    obj.snackDivider &&
    typeof obj.snackDivider === 'object' &&
    typeof obj.snackDivider.x1 === 'number' &&
    typeof obj.snackDivider.y1 === 'number' &&
    typeof obj.snackDivider.x2 === 'number' &&
    typeof obj.snackDivider.y2 === 'number'
  ) {
    snackDivider = {
      x1: round2(obj.snackDivider.x1),
      y1: round2(obj.snackDivider.y1),
      x2: round2(obj.snackDivider.x2),
      y2: round2(obj.snackDivider.y2),
      label:
        (typeof obj.snackDivider.label === 'string' ? obj.snackDivider.label.trim() : '') ||
        'Piano snack',
    };
  }

  const validDoorIds = new Set<string>(FLOORPLAN_DOORS.map((d) => d.id));
  const doorOverrides: Record<string, DoorOverride> = {};
  if (obj.doorOverrides && typeof obj.doorOverrides === 'object') {
    for (const [k, v] of Object.entries(obj.doorOverrides)) {
      if (!validDoorIds.has(k) || !v || typeof v !== 'object') continue;
      const dov = v as Partial<DoorOverride>;
      if (
        typeof dov.start === 'number' &&
        typeof dov.end === 'number' &&
        Number.isFinite(dov.start) &&
        Number.isFinite(dov.end) &&
        dov.end - dov.start >= 0.3 &&
        Math.abs(dov.start) < 50 &&
        Math.abs(dov.end) < 50
      ) {
        const cleanDov: DoorOverride = {
          start: round2(dov.start),
          end: round2(dov.end),
        };
        if (
          typeof dov.heightM === 'number' &&
          Number.isFinite(dov.heightM) &&
          dov.heightM >= 1.2 &&
          dov.heightM <= 3.5
        ) {
          cleanDov.heightM = round2(dov.heightM);
        }
        if (
          typeof dov.frameTopM === 'number' &&
          Number.isFinite(dov.frameTopM) &&
          dov.frameTopM >= 0 &&
          dov.frameTopM <= 0.4
        ) {
          cleanDov.frameTopM = round3(dov.frameTopM);
        }
        if (
          typeof dov.frameSideM === 'number' &&
          Number.isFinite(dov.frameSideM) &&
          dov.frameSideM >= 0 &&
          dov.frameSideM <= 0.4
        ) {
          cleanDov.frameSideM = round3(dov.frameSideM);
        }
        doorOverrides[k] = cleanDov;
      }
    }
  }

  const hiddenWallIds = Array.isArray(obj.hiddenWallIds)
    ? Array.from(
        new Set(
          obj.hiddenWallIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 80))
        )
      ).slice(0, 64)
    : [];

  return {
    ceilingHeight,
    roomOverrides,
    ...(Object.keys(doorOverrides).length > 0 ? { doorOverrides } : {}),
    ...(hiddenWallIds.length > 0 ? { hiddenWallIds } : {}),
    customSegments,
    snackDivider,
  };
}

export function readLocalFloorplanCustomization(): HouseFloorplanCustomization {
  try {
    if (typeof window === 'undefined') return getDefaultFloorplanCustomization();
    const raw = window.localStorage.getItem(HOUSE_FLOORPLAN_CUSTOM_STORAGE_KEY);
    if (!raw) return getDefaultFloorplanCustomization();
    return sanitizeFloorplanCustomization(JSON.parse(raw));
  } catch {
    return getDefaultFloorplanCustomization();
  }
}

export function writeLocalFloorplanCustomization(cfg: HouseFloorplanCustomization): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(HOUSE_FLOORPLAN_CUSTOM_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function parseFloorplanCustomizationFromArticles(
  articles: HomeArticleRecord[]
): HouseFloorplanCustomization | null {
  const doc = articles.find((a) => a.id === HOUSE_FLOORPLAN_DOC_ID);
  if (!doc || !doc.manualExtractText) return null;
  try {
    return sanitizeFloorplanCustomization(JSON.parse(doc.manualExtractText));
  } catch {
    return null;
  }
}

export function floorplanCustomizationToArticlePayload(
  cfg: HouseFloorplanCustomization
): Omit<HomeArticleRecord, 'id'> {
  return {
    name: 'Configurazione Mappa Casa',
    brand: 'Sistema',
    model: 'Planimetria 2D/3D',
    category: 'altro',
    room: SYSTEM_ROOM_MAPPA,
    familyWarranty: false,
    specs: `H ${cfg.ceilingHeight.toFixed(2).replace('.', ',')} m · ${cfg.customSegments.length} quote`,
    manualExtractText: JSON.stringify(cfg).slice(0, 11800),
  };
}
