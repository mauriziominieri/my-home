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

export type DoorFinishStyle = 'white_silver' | 'beige_brown' | 'dark_slate';

export interface DoorLockedFields {
  spallaBefore?: boolean;
  width?: boolean;
  spallaAfter?: boolean;
  height?: boolean;
  leafThickness?: boolean;
  frameTop?: boolean;
  frameSide?: boolean;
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
  leafThicknessM?: number;
  finishStyle?: DoorFinishStyle;
  locked?: boolean;
  lockedFields?: DoorLockedFields;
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

export type WallFaceDirection = 'west' | 'east' | 'north' | 'south';

export interface ResolvedWallFaceSegment {
  roomId: FloorPlanRoomId;
  startOffsetM: number;
  endOffsetM: number;
  visibleLengthM: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ResolvedWallFace {
  side: WallFaceDirection;
  roomIds: FloorPlanRoomId[];
  segments: ResolvedWallFaceSegment[];
  totalVisibleLengthM: number;
}

export interface ResolvedWallSegment extends FloorWallSegment {
  length: number;
  visibleLength: number;
  visibleLengthByRoom: Partial<Record<FloorPlanRoomId, number>>;
  visibleSpansByRoom?: Partial<
    Record<FloorPlanRoomId, { x1: number; y1: number; x2: number; y2: number }[]>
  >;
  faces?: Partial<Record<WallFaceDirection, ResolvedWallFace>>;
  faceByRoomId?: Partial<Record<FloorPlanRoomId, WallFaceDirection>>;
  continuousLength: number;
  continuousSpanCount: number;
  orientation: 'h' | 'v' | 'diag';
  midX: number;
  midY: number;
  heightM: number;
}

export interface MultiSelectTarget {
  kind: 'wall' | 'door' | 'edge';
  id: string;
  roomId?: FloorPlanRoomId;
  edgeIndex?: number;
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
  lockedEdges: number[];
  boundingBox: FloorRect;
}

export type FloorFurnitureKind =
  | 'double_bed'
  | 'nightstand'
  | 'sofa_l'
  | 'sofa_2'
  | 'piano'
  | 'coffee_table'
  | 'desk_lamp'
  | 'desk'
  | 'toilet'
  | 'vanity'
  | 'kitchen_counter'
  | 'shelf';

export interface FloorFurnitureItem {
  id: string;
  roomId: FloorPlanRoomId;
  kind: FloorFurnitureKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Facing angle in degrees (orientation hint) */
  facingDeg?: number;
  /** Interactive clockwise rotation angle in degrees around center in 2D plan */
  rotationDeg?: number;
  /** Primary hex color (#rrggbb) */
  color?: string;
  /** Linked ProductResearchRecord id in Pagina Prodotti */
  linkedProductId?: string;
}

export interface FurnitureOverride {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rotationDeg?: number;
  color?: string;
  label?: string;
  linkedProductId?: string | null;
  roomId?: FloorPlanRoomId;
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
  lockedEdges?: number[];
}

export interface SnackDividerConfig {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
}

export interface DoorOverride {
  pos?: number;
  start: number;
  end: number;
  heightM?: number;
  frameTopM?: number;
  frameSideM?: number;
  leafThicknessM?: number;
  finishStyle?: DoorFinishStyle;
  locked?: boolean;
  lockedFields?: DoorLockedFields;
}

export interface HouseFloorplanCustomization {
  ceilingHeight: number;
  roomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>>;
  doorOverrides?: Record<string, DoorOverride>;
  hiddenWallIds?: string[];
  lockedWallIds?: string[];
  interiorWallThicknessM?: number;
  exteriorWallThicknessM?: number;
  defaultDoorLeafThicknessM?: number;
  defaultDoorLeafThicknessLocked?: boolean;
  furnitureOverrides?: Record<string, FurnitureOverride>;
  customFurniture?: FloorFurnitureItem[];
  customSegments: CustomMeasurementSegment[];
  snackDivider: SnackDividerConfig | null;
  appliedPresets?: string[];
  verifiedRoomMeasures?: Partial<Record<FloorPlanRoomId, VerifiedTapeMeasureSpec[]>>;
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
  lockedWallIds: string[];
  interiorWallThicknessM: number;
  exteriorWallThicknessM: number;
  defaultDoorLeafThicknessM: number;
  defaultDoorLeafThicknessLocked: boolean;
  columns: ResolvedFloorColumn[];
  doors: FloorDoorway[];
  furniture: FloorFurnitureItem[];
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
export const INTERIOR_WALL_THICKNESS_M = 0.1;
export const EXTERIOR_WALL_THICKNESS_M = 0.3;
export const DEFAULT_DOOR_LEAF_THICKNESS_M = 0.045;
export const DEFAULT_VETRATA_CORNICE_M = 0.06;
export const DEFAULT_VETRATA_WIDTH_M = 1.41;

export interface WallThicknessConfig {
  interiorWallThicknessM?: number;
  exteriorWallThicknessM?: number;
}

export function getWallThicknessM(
  wall: Pick<FloorWallSegment, 'exterior' | 'kind'>,
  thicknessConfig?: WallThicknessConfig
): number {
  if (wall.kind === 'parapet') return 0.1;
  const intM =
    typeof thicknessConfig?.interiorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.interiorWallThicknessM)
      ? thicknessConfig.interiorWallThicknessM
      : INTERIOR_WALL_THICKNESS_M;
  const extM =
    typeof thicknessConfig?.exteriorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.exteriorWallThicknessM)
      ? thicknessConfig.exteriorWallThicknessM
      : EXTERIOR_WALL_THICKNESS_M;
  return wall.exterior ? extM : intM;
}

export function getDoorDefaultFinishStyle(
  door: Pick<FloorDoorway, 'isFrenchDoor' | 'isWindow' | 'finishStyle'>
): DoorFinishStyle {
  if (door.finishStyle) return door.finishStyle;
  return door.isFrenchDoor || door.isWindow ? 'beige_brown' : 'white_silver';
}

export function getDoorEffectiveLeafThicknessM(
  door: Pick<FloorDoorway, 'leafThicknessM'>,
  globalDefaultM = DEFAULT_DOOR_LEAF_THICKNESS_M
): number {
  if (typeof door.leafThicknessM === 'number' && Number.isFinite(door.leafThicknessM)) {
    return round3(door.leafThicknessM);
  }
  return round3(globalDefaultM);
}

export function isDoorFieldLocked(
  door: Pick<FloorDoorway, 'locked' | 'lockedFields'>,
  field: keyof DoorLockedFields
): boolean {
  return Boolean(door.locked || door.lockedFields?.[field]);
}

export const HOUSE_FLOORPLAN_CUSTOM_STORAGE_KEY = 'myhome_house_floorplan_custom_v1';
export const HOUSE_FLOORPLAN_DOC_ID = 'house_floorplan_state';
export const HOUSE_FLOORPLAN_STATE_MAX_CHARS = 11800;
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

export function unmapFrom3dXZ(wx: number, wz: number): { x: number; y: number } {
  return {
    x: wx + FLOORPLAN_3D_ORIGIN.x,
    y: wz + FLOORPLAN_3D_ORIGIN.y,
  };
}

export function formatMeters(meters: number, decimals = 2): string {
  const mmRemainder = Math.abs(Math.round(meters * 1000) % 10);
  const effDecimals = decimals === 2 && mmRemainder >= 1 ? 3 : decimals;
  return `${meters.toFixed(effDecimals).replace('.', ',')} m`;
}

export function formatCentimeters(meters: number): string {
  const cm = Math.round(meters * 1000) / 10;
  if (Math.abs(cm - Math.round(cm)) >= 0.05) {
    return `${cm.toFixed(1).replace('.', ',')} cm`;
  }
  return `${Math.round(cm)} cm`;
}

export function formatHumanMeasurement(meters: number): string {
  const totalCm = Math.max(0, Math.round(meters * 1000) / 10);
  if (totalCm < 100) {
    if (Math.abs(totalCm - Math.round(totalCm)) >= 0.05) {
      return `${totalCm.toFixed(1).replace('.', ',')}cm`;
    }
    return `${Math.round(totalCm)}cm`;
  }
  const m = Math.floor(totalCm / 100);
  const remCm = Math.round((totalCm - m * 100) * 10) / 10;
  if (remCm < 0.05) return `${m}m`;
  if (remCm >= 99.95) return `${m + 1}m`;
  const cmText =
    Math.abs(remCm - Math.round(remCm)) >= 0.05
      ? remCm.toFixed(1).replace('.', ',')
      : String(Math.round(remCm));
  return `${m}m ${cmText}cm`;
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

export function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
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
    description:
      'Camera principale con parete nord a carta da parati rossa botanica, letto matrimoniale imbottito con comodini e accesso sul corridoio.',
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
    defaultPolygon: [
      { x: 4.3, y: 2.8 },
      { x: 5.55, y: 2.8 },
      { x: 5.55, y: 7.0 },
      { x: 4.2, y: 7.0 },
      { x: 4.2, y: 3.7 },
      { x: 4.3, y: 3.7 },
    ],
    labelPos: { x: 4.88, y: 4.9 },
    areaSqm: 5.7,
    dimensionsLabel: '1,35 × 4,20 m',
    fill2d: '#bfe8ff',
    fill2dDark: '#0284c7',
    stroke2d: '#075985',
    accentColor: '#38bdf8',
    floorKind: 'parquet',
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
    floorKind: 'parquet',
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
    floorKind: 'parquet',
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
    floorKind: 'parquet',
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
    floorKind: 'parquet',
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
    x: 1.31,
    y: 0.32,
    w: 2.18,
    h: 1.84,
    rotationDeg: 270,
    facingDeg: 270,
    color: '#d4cbc0',
  },
  {
    id: 'nightstand_master_sx',
    roomId: 'camera_matrimoniale',
    kind: 'nightstand',
    label: 'Comodino sinistro',
    x: 0.88,
    y: 0.17,
    w: 0.52,
    h: 0.44,
    rotationDeg: 0,
    color: '#bab4ac',
  },
  {
    id: 'nightstand_master_dx',
    roomId: 'camera_matrimoniale',
    kind: 'nightstand',
    label: 'Comodino destro',
    x: 3.4,
    y: 0.17,
    w: 0.52,
    h: 0.44,
    rotationDeg: 0,
    color: '#bab4ac',
  },
  {
    id: 'desk_maurizio',
    roomId: 'camera_maurizio',
    kind: 'desk',
    label: 'Scrivania Maurizio',
    x: 4.38,
    y: 0.15,
    w: 1.2,
    h: 0.6,
    rotationDeg: 0,
    color: '#18181b',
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

export function normalizeFurnitureRotationDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const rounded = Math.round(deg * 10) / 10;
  const mod = ((rounded % 360) + 360) % 360;
  return mod >= 359.95 ? 0 : mod;
}

export function describeFurnitureKind(kind: FloorFurnitureKind): string {
  switch (kind) {
    case 'desk':
      return 'Scrivania';
    case 'double_bed':
      return 'Letto matrimoniale';
    case 'nightstand':
      return 'Comodino';
    case 'sofa_l':
      return 'Divano ad L';
    case 'sofa_2':
      return 'Divano';
    case 'piano':
      return 'Pianoforte';
    case 'coffee_table':
      return 'Tavolino';
    case 'desk_lamp':
      return 'Tavolino con lampada';
    case 'toilet':
      return 'Sanitari';
    case 'vanity':
      return 'Mobile lavabo';
    case 'kitchen_counter':
      return 'Piano cucina';
    case 'shelf':
      return 'Scaffalatura';
    default:
      return 'Arredo';
  }
}

export function getFloorPlanRoom(id: FloorPlanRoomId | null | undefined): FloorPlanRoom | null {
  if (!id) return null;
  return FLOORPLAN_ROOMS.find((r) => r.id === id) || null;
}

export interface VerifiedTapeMeasureSpec {
  id: string;
  order: number;
  targetKind: 'wall' | 'door' | 'open';
  targetId: string;
  label: string;
  expectedM: number;
}

export interface EvaluatedTapeMeasureItem extends VerifiedTapeMeasureSpec {
  resolvedTargetId?: string;
  actualM: number | null;
  deltaCm: number | null;
  isExact: boolean;
  isLocked: boolean;
}

export type VerifiedRoomMeasuresMap = Partial<Record<FloorPlanRoomId, VerifiedTapeMeasureSpec[]>>;

export const USER_VERIFIED_ROOM_MEASURES: VerifiedRoomMeasuresMap = {
  camera_maurizio: [
    {
      id: 'tm_maurizio_1',
      order: 1,
      targetKind: 'wall',
      targetId: 'w_maurizio_corridoio_vert',
      label: 'Rientranza Maurizio / Corridoio',
      expectedM: 0.61,
    },
    {
      id: 'tm_maurizio_2',
      order: 2,
      targetKind: 'wall',
      targetId: 'w_maurizio_corridoio_dx',
      label: 'Spalla dx porta Maurizio',
      expectedM: 0.19,
    },
    {
      id: 'tm_maurizio_3',
      order: 3,
      targetKind: 'door',
      targetId: 'd_maurizio',
      label: 'Porta Maurizio (luce)',
      expectedM: 0.815,
    },
    {
      id: 'tm_maurizio_4',
      order: 4,
      targetKind: 'wall',
      targetId: 'w_maurizio_corridoio_sx',
      label: 'Spalla sx porta Maurizio',
      expectedM: 0.1,
    },
    {
      id: 'tm_maurizio_5',
      order: 5,
      targetKind: 'wall',
      targetId: 'w_matrimoniale_maurizio',
      label: 'Parete Ovest Maurizio',
      expectedM: 2.43,
    },
    {
      id: 'tm_maurizio_6',
      order: 6,
      targetKind: 'wall',
      targetId: 'w_maurizio_nord_ovest',
      label: 'Parete Nord Maurizio (ovest)',
      expectedM: 1.505,
    },
    {
      id: 'tm_maurizio_7',
      order: 7,
      targetKind: 'door',
      targetId: 'd_vetrata_maurizio',
      label: 'Vetrata Camera Maurizio (luce)',
      expectedM: 1.415,
    },
    {
      id: 'tm_maurizio_8',
      order: 8,
      targetKind: 'wall',
      targetId: 'w_maurizio_nord_est',
      label: 'Parete Nord Maurizio (est)',
      expectedM: 0.685,
    },
  ],
};

export function formatCompactSchedaMeasure(meters: number): string {
  const totalCm = Math.max(0, Math.round(meters * 1000) / 10);
  if (totalCm < 100) {
    if (Math.abs(totalCm - Math.round(totalCm)) >= 0.05) {
      return totalCm.toFixed(1).replace('.', ',');
    }
    return String(Math.round(totalCm));
  }
  const fixed3 = round3(meters).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return fixed3.replace('.', ',');
}

export function isHardcodedVerifiedRoom(roomId: FloorPlanRoomId): boolean {
  return Boolean(USER_VERIFIED_ROOM_MEASURES[roomId]?.length);
}

export function getRoomVerifiedMeasureSpecs(
  roomId: FloorPlanRoomId,
  customMeasures?: VerifiedRoomMeasuresMap | null
): VerifiedTapeMeasureSpec[] {
  const hardcoded = USER_VERIFIED_ROOM_MEASURES[roomId];
  if (hardcoded && hardcoded.length > 0) return hardcoded;
  const custom = customMeasures?.[roomId];
  return custom && custom.length > 0 ? custom : [];
}

export function getVerifiedMeasureRoomIds(
  customMeasures?: VerifiedRoomMeasuresMap | null
): FloorPlanRoomId[] {
  const ids: FloorPlanRoomId[] = [];
  for (const rm of FLOORPLAN_ROOMS) {
    if (getRoomVerifiedMeasureSpecs(rm.id, customMeasures).length > 0) {
      ids.push(rm.id);
    }
  }
  return ids;
}

export function enforceImmutableVerifiedRoomMeasures(
  candidate: HouseFloorplanCustomization,
  dbBaseline: HouseFloorplanCustomization | null | undefined
): HouseFloorplanCustomization {
  const nextVerified: VerifiedRoomMeasuresMap = {};

  for (const rm of FLOORPLAN_ROOMS) {
    if (isHardcodedVerifiedRoom(rm.id)) continue;
    const savedSpecs = dbBaseline?.verifiedRoomMeasures?.[rm.id];
    if (savedSpecs && savedSpecs.length > 0) {
      nextVerified[rm.id] = savedSpecs.map((s) => ({ ...s }));
      continue;
    }
    const draftSpecs = candidate.verifiedRoomMeasures?.[rm.id];
    if (draftSpecs && draftSpecs.length > 0) {
      nextVerified[rm.id] = draftSpecs.map((s) => ({ ...s }));
    }
  }

  if (Object.keys(nextVerified).length === 0) {
    if (!candidate.verifiedRoomMeasures) return candidate;
    const { verifiedRoomMeasures: _removed, ...rest } = candidate;
    return rest;
  }

  return {
    ...candidate,
    verifiedRoomMeasures: nextVerified,
  };
}

export function doesWallLieOnRoomPolygon(
  wall: Pick<FloorWallSegment, 'x1' | 'y1' | 'x2' | 'y2'>,
  room: Pick<ResolvedFloorPlanRoom, 'polygon'>,
  maxPerpM = 0.03
): boolean {
  const poly = ensureClockwisePolygon(room.polygon);
  if (poly.length < 3) return false;
  const wdx = wall.x2 - wall.x1;
  const wdy = wall.y2 - wall.y1;
  const wlen = Math.hypot(wdx, wdy);
  if (wlen < 0.01) return false;
  const wux = wdx / wlen;
  const wuy = wdy / wlen;
  const mx = (wall.x1 + wall.x2) / 2;
  const my = (wall.y1 + wall.y2) / 2;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const edx = b.x - a.x;
    const edy = b.y - a.y;
    const elen = Math.hypot(edx, edy);
    if (elen < 0.01) continue;
    const eux = edx / elen;
    const euy = edy / elen;
    const align = Math.abs(wux * eux + wuy * euy);
    if (align < 0.85) continue;
    const perp = Math.abs((mx - a.x) * -euy + (my - a.y) * eux);
    if (perp > maxPerpM) continue;
    const t1 = (wall.x1 - a.x) * eux + (wall.y1 - a.y) * euy;
    const t2 = (wall.x2 - a.x) * eux + (wall.y2 - a.y) * euy;
    const ov = Math.min(elen, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2));
    if (ov >= 0.015) return true;
  }
  return false;
}

export function evaluateRoomVerifiedMeasures(
  plan: ResolvedFloorPlanState,
  roomId: FloorPlanRoomId,
  customMeasures?: VerifiedRoomMeasuresMap | null
): EvaluatedTapeMeasureItem[] {
  const specs = getRoomVerifiedMeasureSpecs(roomId, customMeasures);
  if (!specs || specs.length === 0) return [];
  const lockedSet = new Set(plan.lockedWallIds || []);
  const roomObj = plan.rooms.find((r) => r.id === roomId) || null;

  return specs.map((spec) => {
    if (spec.targetKind === 'door') {
      const door = plan.doors.find((d) => d.id === spec.targetId) || null;
      const actualM = door ? round3(door.end - door.start) : null;
      const deltaCm =
        actualM !== null ? Math.round((actualM - spec.expectedM) * 1000) / 10 : null;
      const isExact = actualM !== null && Math.abs(actualM - spec.expectedM) < 0.0015;
      const isLocked = Boolean(door && (door.locked || door.lockedFields?.width));
      return {
        ...spec,
        resolvedTargetId: door?.id,
        actualM,
        deltaCm,
        isExact,
        isLocked,
      };
    }

    if (spec.targetKind === 'open') {
      const openList = plan.openBoundaries || [];
      const ob =
        openList.find((item) => item.id === spec.targetId) ||
        openList.find(
          (item) =>
            item.roomIds.includes(roomId) &&
            item.label &&
            item.label.toLowerCase() === spec.label.toLowerCase()
        ) ||
        null;
      const actualM = ob ? round3(ob.length) : null;
      const deltaCm =
        actualM !== null ? Math.round((actualM - spec.expectedM) * 1000) / 10 : null;
      const isExact = actualM !== null && Math.abs(actualM - spec.expectedM) < 0.0015;
      const edgeIdx =
        ob && roomObj
          ? (ob.polygonEdgeIndex ?? findMatchingPolygonEdgeIndex(roomObj.polygon, ob))
          : null;
      const isLocked = Boolean(
        roomObj && edgeIdx !== null && roomObj.lockedEdges.includes(edgeIdx)
      );
      return {
        ...spec,
        resolvedTargetId: ob?.id,
        actualM,
        deltaCm,
        isExact,
        isLocked,
      };
    }

    let wall: ResolvedWallSegment | null = null;
    if (roomId === 'camera_maurizio' && spec.id === 'tm_maurizio_5' && roomObj) {
      const westX = Math.min(...roomObj.polygon.map((p) => p.x));
      const northY = Math.min(...roomObj.polygon.map((p) => p.y));
      const westCandidates = plan.walls.filter((w) => {
        if (!w.roomIds.includes(roomId) || w.orientation !== 'v') return false;
        const wx = (w.x1 + w.x2) / 2;
        if (Math.abs(wx - westX) > 0.03) return false;
        const yMin = Math.min(w.y1, w.y2);
        const yMax = Math.max(w.y1, w.y2);
        return yMin <= northY + 0.35 && yMax >= northY + 0.5 && doesWallLieOnRoomPolygon(w, roomObj);
      });
      if (westCandidates.length > 0) {
        westCandidates.sort((a, b) => {
          const score = (w: ResolvedWallSegment) => {
            let s = 0;
            if ((w.label || '').toLowerCase() === 'parete ovest maurizio') s += 100;
            if (w.id.startsWith('w_camera_maurizio_dyn_')) s += 50;
            if (w.id === spec.targetId) s += 25;
            s += getWallVisibleLengthM(w, roomId);
            return s;
          };
          return score(b) - score(a);
        });
        wall = westCandidates[0];
      }
    }

    if (!wall) {
      wall =
        plan.walls.find((w) => w.id === spec.targetId) ||
        plan.walls.find(
          (w) =>
            w.roomIds.includes(roomId) &&
            (w.id.startsWith(`${spec.targetId}_clip`) || w.id.startsWith(`${spec.targetId}_uncust_`))
        ) ||
        plan.walls.find(
          (w) =>
            w.roomIds.includes(roomId) &&
            w.label &&
            w.label.toLowerCase() === spec.label.toLowerCase()
        ) ||
        null;
    }

    const actualM = wall ? getWallVisibleLengthM(wall, roomId) : null;
    const deltaCm =
      actualM !== null ? Math.round((actualM - spec.expectedM) * 1000) / 10 : null;
    const isExact = actualM !== null && Math.abs(actualM - spec.expectedM) < 0.0015;
    let isLocked = Boolean(wall && lockedSet.has(wall.id));
    if (wall && !isLocked) {
      const adj = findAdjacentDoorSpallaForWall(wall, plan.doors, plan.rooms, roomId);
      if (adj) {
        isLocked = Boolean(
          adj.door.locked ||
            (adj.side === 'before'
              ? adj.door.lockedFields?.spallaBefore
              : adj.door.lockedFields?.spallaAfter)
        );
      }
      if (!isLocked && roomObj && roomObj.lockedEdges.length > 0) {
        const ei = findMatchingPolygonEdgeIndex(roomObj.polygon, wall);
        if (
          ei !== null &&
          roomObj.lockedEdges.includes(ei) &&
          doesWallMatchRoomEdgeForLock(wall, roomObj, ei)
        ) {
          isLocked = true;
        }
      }
    }
    return {
      ...spec,
      resolvedTargetId: wall?.id,
      actualM,
      deltaCm,
      isExact,
      isLocked,
    };
  });
}

export interface RoomVerifiedMeasureSummary {
  roomId: FloorPlanRoomId;
  items: EvaluatedTapeMeasureItem[];
  exactCount: number;
  totalCount: number;
  isAllOk: boolean;
}

export interface AllVerifiedMeasuresEvaluation {
  roomIds: FloorPlanRoomId[];
  byRoom: Partial<Record<FloorPlanRoomId, RoomVerifiedMeasureSummary>>;
  mismatchWallIds: string[];
  mismatchDoorIds: string[];
  mismatchOpenBoundaryIds: string[];
  mismatchCount: number;
}

export function evaluateAllVerifiedMeasures(
  plan: ResolvedFloorPlanState,
  customMeasures?: VerifiedRoomMeasuresMap | null
): AllVerifiedMeasuresEvaluation {
  const roomIds = getVerifiedMeasureRoomIds(customMeasures);
  const byRoom: Partial<Record<FloorPlanRoomId, RoomVerifiedMeasureSummary>> = {};
  const mismatchWallSet = new Set<string>();
  const mismatchDoorSet = new Set<string>();
  const mismatchOpenSet = new Set<string>();
  let mismatchCount = 0;

  for (const roomId of roomIds) {
    const items = evaluateRoomVerifiedMeasures(plan, roomId, customMeasures);
    const exactCount = items.filter((it) => it.isExact).length;
    byRoom[roomId] = {
      roomId,
      items,
      exactCount,
      totalCount: items.length,
      isAllOk: exactCount === items.length,
    };
    for (const it of items) {
      if (it.isExact) continue;
      mismatchCount += 1;
      const targetId = it.resolvedTargetId || it.targetId;
      if (!targetId) continue;
      if (it.targetKind === 'wall') mismatchWallSet.add(targetId);
      else if (it.targetKind === 'door') mismatchDoorSet.add(targetId);
      else if (it.targetKind === 'open') mismatchOpenSet.add(targetId);
    }
  }

  return {
    roomIds,
    byRoom,
    mismatchWallIds: Array.from(mismatchWallSet),
    mismatchDoorIds: Array.from(mismatchDoorSet),
    mismatchOpenBoundaryIds: Array.from(mismatchOpenSet),
    mismatchCount,
  };
}

export const MAURIZIO_SAFE_PRESET_ID = 'maurizio_safe_ext30_v2_2026_12_16';

function applyMaurizioSafePreset(base: HouseFloorplanCustomization): HouseFloorplanCustomization {
  const prevRoomOv = base.roomOverrides || {};
  const nextRoomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>> = {
    ...prevRoomOv,
  };

  const effIntThick =
    typeof base.interiorWallThicknessM === 'number' &&
    Number.isFinite(base.interiorWallThicknessM) &&
    base.interiorWallThicknessM >= 0.05 &&
    base.interiorWallThicknessM <= 0.5
      ? round3(base.interiorWallThicknessM)
      : INTERIOR_WALL_THICKNESS_M;
  const dInt = (effIntThick - INTERIOR_WALL_THICKNESS_M) / 2;
  const xWest = round4(4.3 - dInt);
  const xRient = round4(5.405 - dInt);
  const yPorta = round4(2.63 + dInt);
  const yBagno = round4(3.24 + dInt);

  // Exact reconciled tape measurements (exterior = 30cm -> half 0.15m, interior centerlines shift outward by dInt from 10cm baseline):
  // 1) Rientranza 61cm, 2) Spalla dx 19cm, 3) Porta 81.5cm, 4) Spalla sx 10cm,
  // 5) Parete Matrimoniale/Maurizio 2.43m, 6) Nord-ovest 1.505m, 7) Vetrata 1.415m, 8) Nord-est 68.5cm
  nextRoomOverrides.camera_maurizio = {
    ...prevRoomOv.camera_maurizio,
    polygon: [
      { x: xWest, y: 0 },
      { x: 8.105, y: 0 },
      { x: 8.105, y: yBagno },
      { x: xRient, y: yBagno },
      { x: xRient, y: yPorta },
      { x: xWest, y: yPorta },
    ],
    rects: undefined,
    lockedEdges: [3, 5],
  };

  // Align touching Corridoio notch vertices (x=xRient, y=yPorta, y=yBagno, x=xWest)
  const prevCorr = prevRoomOv.corridoio;
  const prevCorrIsDefaultRect = Boolean(
    !prevCorr?.polygon &&
      prevCorr?.rects &&
      prevCorr.rects.length === 1 &&
      Math.abs(prevCorr.rects[0].x - 4.2) < 0.02 &&
      Math.abs(prevCorr.rects[0].y - 2.8) < 0.02
  );
  if (prevCorr?.polygon && prevCorr.polygon.length >= 4) {
    nextRoomOverrides.corridoio = {
      ...prevCorr,
      polygon: ensureClockwisePolygon(
        cleanPolygonVertices(
          prevCorr.polygon.map((p) => {
            if (p.x >= 5.35 - Math.abs(dInt) && p.x <= 5.45 && p.y >= 3.0 && p.y <= 3.38) {
              return { x: xRient, y: yBagno };
            }
            if (p.x >= 5.45 && p.x <= 5.65 && p.y >= 3.05 && p.y <= 3.35) {
              return { x: p.x, y: yBagno };
            }
            if (p.x >= 5.35 - Math.abs(dInt) && p.x <= 5.45 && p.y >= 2.45 && p.y <= 2.85) {
              return { x: xRient, y: yPorta };
            }
            if (Math.abs(p.x - 4.3) < 0.05 + Math.abs(dInt) && p.y >= 2.45 && p.y <= 2.85) {
              return { x: xWest, y: yPorta };
            }
            if (Math.abs(p.x - 4.3) < 0.05 + Math.abs(dInt) && Math.abs(p.y - 3.7) < 0.05) {
              return { x: xWest, y: p.y };
            }
            return p;
          }),
          false
        )
      ),
      rects: undefined,
    };
  } else if (!prevCorr?.rects || prevCorrIsDefaultRect) {
    nextRoomOverrides.corridoio = {
      ...prevCorr,
      polygon: [
        { x: xWest, y: yPorta },
        { x: xRient, y: yPorta },
        { x: xRient, y: yBagno },
        { x: 5.55, y: yBagno },
        { x: 5.55, y: 7.0 },
        { x: 4.2, y: 7.0 },
        { x: 4.2, y: 3.7 },
        { x: xWest, y: 3.7 },
      ],
      rects: undefined,
    };
  }

  // Align touching Bagno 1 top wall (y = yBagno)
  const prevBagno1 = prevRoomOv.bagno_1;
  if (prevBagno1?.polygon && prevBagno1.polygon.length >= 4) {
    const minY = Math.min(...prevBagno1.polygon.map((p) => p.y));
    if (minY >= 3.05 && minY <= 3.38) {
      nextRoomOverrides.bagno_1 = {
        ...prevBagno1,
        polygon: ensureClockwisePolygon(
          cleanPolygonVertices(
            prevBagno1.polygon.map((p) =>
              Math.abs(p.y - minY) < 0.03 ? { x: p.x, y: yBagno } : p
            ),
            false
          )
        ),
        rects: undefined,
      };
    }
  } else if (!prevBagno1?.rects) {
    nextRoomOverrides.bagno_1 = {
      ...prevBagno1,
      polygon: [
        { x: 5.55, y: yBagno },
        { x: 8.7, y: yBagno },
        { x: 8.7, y: 5.15 },
        { x: 5.55, y: 5.15 },
      ],
      rects: undefined,
    };
  }

  // Align touching Terrazza Est inner notch along Maurizio east/south boundary (x = 8.105, y = yBagno)
  const prevTerEst = prevRoomOv.terrazza_est;
  if (prevTerEst?.polygon && prevTerEst.polygon.length >= 4) {
    nextRoomOverrides.terrazza_est = {
      ...prevTerEst,
      polygon: ensureClockwisePolygon(
        cleanPolygonVertices(
          prevTerEst.polygon.map((p) => {
            const nextX =
              p.x >= 7.85 && p.x <= 8.18 && p.y >= -0.05 && p.y <= 3.45 ? 8.105 : p.x;
            const nextY =
              p.x >= 7.85 && p.x <= 8.8 && p.y >= 3.05 && p.y <= 3.42 ? yBagno : p.y;
            return { x: nextX, y: nextY };
          }),
          false
        )
      ),
      rects: undefined,
    };
  } else if (!prevTerEst?.rects) {
    nextRoomOverrides.terrazza_est = {
      ...prevTerEst,
      polygon: [
        { x: 4.3, y: -1.45 },
        { x: 10.15, y: -1.45 },
        { x: 10.15, y: 15.35 },
        { x: 7.75, y: 15.35 },
        { x: 7.75, y: 7.0 },
        { x: 8.7, y: 7.0 },
        { x: 8.7, y: yBagno },
        { x: 8.105, y: yBagno },
        { x: 8.105, y: 0 },
        { x: 4.3, y: 0 },
      ],
      rects: undefined,
    };
  }

  // Align touching Camera Matrimoniale east wall (x = xWest) when interior thickness shifts from 10cm baseline
  const prevMat = prevRoomOv.camera_matrimoniale;
  if (prevMat?.polygon && prevMat.polygon.length >= 4) {
    if (Math.abs(dInt) > 0.0001) {
      let matChanged = false;
      const nextMatPoly = prevMat.polygon.map((p) => {
        if (Math.abs(p.x - 4.3) < 0.008) {
          matChanged = true;
          return { x: xWest, y: p.y };
        }
        return p;
      });
      if (matChanged) {
        nextRoomOverrides.camera_matrimoniale = {
          ...prevMat,
          polygon: ensureClockwisePolygon(cleanPolygonVertices(nextMatPoly, false)),
          rects: undefined,
        };
      }
    }
  } else if (Math.abs(dInt) > 0.0001 && !prevMat?.rects) {
    nextRoomOverrides.camera_matrimoniale = {
      ...prevMat,
      polygon: [
        { x: 0, y: 0 },
        { x: xWest, y: 0 },
        { x: xWest, y: 3.7 },
        { x: 0, y: 3.7 },
      ],
      rects: undefined,
    };
  }

  const prevDoors = base.doorOverrides || {};
  const prevDMaurizio = prevDoors.d_maurizio;
  const prevDVetrata = prevDoors.d_vetrata_maurizio;
  const prevDMatrimoniale = prevDoors.d_matrimoniale;
  const nextDoorOverrides: Record<string, DoorOverride> = {
    ...prevDoors,
    ...(Math.abs(dInt) > 0.0001 || prevDMatrimoniale
      ? {
          d_matrimoniale: {
            ...(prevDMatrimoniale || {}),
            start: prevDMatrimoniale?.start ?? 2.88,
            end: prevDMatrimoniale?.end ?? 3.56,
            pos: xWest,
          },
        }
      : {}),
    d_maurizio: {
      ...(prevDMaurizio || {}),
      pos: yPorta,
      start: 4.45,
      end: 5.265,
      heightM: 2.1,
      frameTopM: 0.09,
      frameSideM: 0.085,
      leafThicknessM: prevDMaurizio?.leafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M,
      finishStyle: prevDMaurizio?.finishStyle ?? 'white_silver',
      locked: true,
      lockedFields: {
        ...(prevDMaurizio?.lockedFields || {}),
        spallaBefore: true,
        width: true,
        spallaAfter: true,
        height: true,
        leafThickness: true,
        frameTop: true,
        frameSide: true,
      },
    },
    d_vetrata_maurizio: {
      ...(prevDVetrata || {}),
      pos: 0,
      start: 5.855,
      end: 7.27,
      heightM: 2.4,
      frameTopM: 0.06,
      frameSideM: 0.06,
      leafThicknessM: prevDVetrata?.leafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M,
      finishStyle: prevDVetrata?.finishStyle ?? 'beige_brown',
      locked: true,
      lockedFields: {
        ...(prevDVetrata?.lockedFields || {}),
        spallaBefore: true,
        width: true,
        spallaAfter: true,
        height: true,
        frameTop: true,
        frameSide: true,
      },
    },
  };

  const removedOldMaurizioWallIds = new Set([
    'w_camera_maurizio_dyn_e0_s1',
    'w_camera_maurizio_dyn_e1_s1',
    'w_maurizio_est',
    'w_maurizio_bagno1',
    'w_dyn_h_2545_4300_4445',
    'w_dyn_h_2545_5260_5400',
    'w_dyn_h_2625_4300_4445',
    'w_dyn_h_2625_5260_5400',
    'w_dyn_h_2630_4300_4450',
    'w_dyn_h_2630_5265_5405',
  ]);
  const preservedLockedWalls = (base.lockedWallIds || []).filter(
    (id) => !removedOldMaurizioWallIds.has(id)
  );
  const maurizioLockedWalls = [
    'w_maurizio_nord_ovest',
    'w_maurizio_nord_est',
    'w_matrimoniale_maurizio',
    'w_maurizio_corridoio_vert',
    'w_maurizio_corridoio_sx',
    'w_maurizio_corridoio_dx',
  ];
  const nextLockedWallIds = Array.from(
    new Set([...preservedLockedWalls, ...maurizioLockedWalls])
  );
  const nextAppliedPresets = Array.from(
    new Set([...(base.appliedPresets || []), MAURIZIO_SAFE_PRESET_ID])
  );

  return {
    ...base,
    roomOverrides: nextRoomOverrides,
    doorOverrides: nextDoorOverrides,
    lockedWallIds: nextLockedWallIds,
    appliedPresets: nextAppliedPresets,
  };
}

export function getDefaultFloorplanCustomization(): HouseFloorplanCustomization {
  return applyMaurizioSafePreset({
    ceilingHeight: FLOORPLAN_CEILING_HEIGHT_M,
    roomOverrides: {},
    customSegments: [],
    snackDivider: null,
  });
}

/** Exact 2D union area of axis-aligned rectangles using coordinate compression */
export function computeRectsUnionArea(rects: FloorRect[]): number {
  const valid = rects.filter((r) => r.w > 0.001 && r.h > 0.001);
  if (valid.length === 0) return 0;

  const xs = Array.from(
    new Set(valid.flatMap((r) => [round3(r.x), round3(r.x + r.w)]))
  ).sort((a, b) => a - b);
  const ys = Array.from(
    new Set(valid.flatMap((r) => [round3(r.y), round3(r.y + r.h)]))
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
    new Set(valid.flatMap((r) => [round3(r.x), round3(r.x + r.w)]))
  ).sort((a, b) => a - b);
  const ys = Array.from(
    new Set(valid.flatMap((r) => [round3(r.y), round3(r.y + r.h)]))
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
    x: round3(minX),
    y: round3(minY),
    w: round3(maxX - minX),
    h: round3(maxY - minY),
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
    x: round3(minX),
    y: round3(minY),
    w: round3(maxX - minX),
    h: round3(maxY - minY),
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
  const rounded = pts.map((p) => ({ x: round4(p.x), y: round4(p.y) }));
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

export function isPointInPolygon(x: number, y: number, poly: FloorPoint[]): boolean {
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
      { x: round3(r.x), y: round3(r.y) },
      { x: round3(r.x + r.w), y: round3(r.y) },
      { x: round3(r.x + r.w), y: round3(r.y + r.h) },
      { x: round3(r.x), y: round3(r.y + r.h) },
    ];
  }

  const xs = Array.from(
    new Set(valid.flatMap((r) => [round3(r.x), round3(r.x + r.w)]))
  ).sort((a, b) => a - b);
  const ys = Array.from(
    new Set(valid.flatMap((r) => [round3(r.y), round3(r.y + r.h)]))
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

  const ptKey = (x: number, y: number) => `${round3(x)}:${round3(y)}`;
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
      { x: round3(box.x + box.w), y: box.y },
      { x: round3(box.x + box.w), y: round3(box.y + box.h) },
      { x: box.x, y: round3(box.y + box.h) },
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

  const xs = Array.from(new Set(pts.map((p) => round3(p.x)))).sort((a, b) => a - b);
  const ys = Array.from(new Set(pts.map((p) => round3(p.y)))).sort((a, b) => a - b);
  if (xs.length < 2 || ys.length < 2) return [];

  const rowRects: FloorRect[] = [];
  for (let j = 0; j < ys.length - 1; j++) {
    const y0 = ys[j];
    const y1 = ys[j + 1];
    const h = round3(y1 - y0);
    if (h < 0.015) continue;
    const midY = (y0 + y1) / 2;

    let runStart: number | null = null;
    for (let i = 0; i < xs.length - 1; i++) {
      const midX = (xs[i] + xs[i + 1]) / 2;
      const inside = isPointInPolygon(midX, midY, pts);
      if (inside && runStart === null) {
        runStart = xs[i];
      } else if (!inside && runStart !== null) {
        rowRects.push({
          x: round3(runStart),
          y: round3(y0),
          w: round3(xs[i] - runStart),
          h,
        });
        runStart = null;
      }
    }
    if (runStart !== null) {
      rowRects.push({
        x: round3(runStart),
        y: round3(y0),
        w: round3(xs[xs.length - 1] - runStart),
        h,
      });
    }
  }

  // Merge vertically contiguous strips with identical x and w
  const merged: FloorRect[] = [];
  for (const r of rowRects) {
    const match = merged.find(
      (m) =>
        Math.abs(m.x - r.x) < 0.004 &&
        Math.abs(m.w - r.w) < 0.004 &&
        Math.abs(m.y + m.h - r.y) < 0.004
    );
    if (match) {
      match.h = round3(match.h + r.h);
    } else {
      merged.push({ ...r });
    }
  }
  return merged.filter((r) => r.w > 0.015 && r.h > 0.015);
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
    x: round3(p1.x + t * d1x),
    y: round3(p1.y + t * d1y),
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
  if (Math.abs(deltaNormal) < 0.0005) return pts;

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

  const shiftedA: FloorPoint = { x: round3(a.x + nx * deltaNormal), y: round3(a.y + ny * deltaNormal) };
  const shiftedB: FloorPoint = { x: round3(b.x + nx * deltaNormal), y: round3(b.y + ny * deltaNormal) };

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

  const clampedLen = Math.max(0.2, round3(targetLength));
  const iA = edgeIdx;
  const iB = (edgeIdx + 1) % n;
  const iPrev = (edgeIdx - 1 + n) % n;
  const iNextEnd = (edgeIdx + 2) % n;

  const a = pts[iA];
  const b = pts[iB];
  const curLen = Math.hypot(b.x - a.x, b.y - a.y);
  if (curLen < 0.05) return pts;

  const delta = clampedLen - curLen;
  if (Math.abs(delta) < 0.0005) return pts;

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
      const newB = { x: round3(a.x + tx * clampedLen), y: round3(a.y + ty * clampedLen) };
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
      i === iB ? { x: round3(a.x + tx * clampedLen), y: round3(a.y + ty * clampedLen) } : { ...p }
    );
    return ensureClockwisePolygon(cleanPolygonVertices(out, false));
  } else {
    const prevPt = pts[iPrev];
    const prevDx = a.x - prevPt.x;
    const prevDy = a.y - prevPt.y;
    const prevLen = Math.hypot(prevDx, prevDy);
    const prevCross = prevLen > 0.02 ? Math.abs((prevDx * ty - prevDy * tx) / prevLen) : 0;

    if (prevCross < 0.05 && prevLen > 0.25) {
      const newA = { x: round3(b.x - tx * clampedLen), y: round3(b.y - ty * clampedLen) };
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
      i === iA ? { x: round3(b.x - tx * clampedLen), y: round3(b.y - ty * clampedLen) } : { ...p }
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
    x: round3(a.x + (b.x - a.x) * ratio),
    y: round3(a.y + (b.y - a.y) * ratio),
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
    i === vertexIdx ? { x: round3(nextPt.x), y: round3(nextPt.y) } : { ...p }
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
    return { dx: round3(b.x - a.x), dy: round3(b.y - a.y) };
  });

  const reordered = [...vecs];
  const [moved] = reordered.splice(fromIdx, 1);
  reordered.splice(toIdx, 0, moved);

  const rawPts: FloorPoint[] = [{ x: 0, y: 0 }];
  for (let i = 0; i < n - 1; i++) {
    const prev = rawPts[i];
    rawPts.push({
      x: round3(prev.x + reordered[i].dx),
      y: round3(prev.y + reordered[i].dy),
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
    x: round3(p.x + shiftX),
    y: round3(p.y + shiftY),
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
        { x: round3(box.x + box.h), y: box.y },
        { x: round3(box.x + box.h), y: round3(box.y + box.w) },
        { x: box.x, y: round3(box.y + box.w) },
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
    return { start: round3(start), end: round3(end), len: round3(end - start) };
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
      lengthM: round3(w.length),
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
      lengthM: round3(ob.length),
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
      lengthM: round3(d.end - d.start),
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

export function isWallDirectDoorSpalla(
  wall: Pick<FloorWallSegment, 'x1' | 'y1' | 'x2' | 'y2' | 'roomIds'> & {
    orientation?: 'h' | 'v' | 'diag';
  },
  match: AdjacentDoorWallMatch,
  rooms: readonly ResolvedFloorPlanRoom[],
  preferredRoomId?: FloorPlanRoomId | null
): boolean {
  const orient =
    wall.orientation ??
    (Math.abs(wall.y1 - wall.y2) < 0.02
      ? 'h'
      : Math.abs(wall.x1 - wall.x2) < 0.02
        ? 'v'
        : 'diag');
  if (orient !== 'h' && orient !== 'v') return false;

  if (preferredRoomId) {
    const prefRoom = rooms.find((r) => r.id === preferredRoomId);
    if (prefRoom && !isDoorOnRoomBoundary(match.door, prefRoom)) {
      return false;
    }
  }

  const wMin = orient === 'h' ? Math.min(wall.x1, wall.x2) : Math.min(wall.y1, wall.y2);
  const wMax = orient === 'h' ? Math.max(wall.x1, wall.x2) : Math.max(wall.y1, wall.y2);
  const bounds = getDoorWallBoundsDetailed(match.door, [...rooms]);

  if (preferredRoomId) {
    const prefRoom = rooms.find((r) => r.id === preferredRoomId);
    if (prefRoom && isDoorOnRoomBoundary(match.door, prefRoom)) {
      const poly = ensureClockwisePolygon(prefRoom.polygon);
      const edgeIdx = findMatchingPolygonEdgeIndex(poly, wall);
      if (edgeIdx !== null) {
        const a = poly[edgeIdx];
        const b = poly[(edgeIdx + 1) % poly.length];
        const eMin = orient === 'h' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
        const eMax = orient === 'h' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
        const prefExtendsBeyondDoorSpan =
          match.side === 'before' ? eMin < bounds.rawMin - 0.12 : eMax > bounds.rawMax + 0.12;
        if (!prefExtendsBeyondDoorSpan) {
          return true;
        }
      }
    }
  }

  const extendsBeyondDoorSpan =
    match.side === 'before' ? wMin < bounds.rawMin - 0.12 : wMax > bounds.rawMax + 0.12;
  if (extendsBeyondDoorSpan && wall.roomIds && wall.roomIds.length > 0) {
    const hasRoomNotOnDoor = wall.roomIds.some((rId) => {
      const rm = rooms.find((r) => r.id === rId);
      return Boolean(rm && !isDoorOnRoomBoundary(match.door, rm));
    });
    if (hasRoomNotOnDoor) return false;
  }

  return true;
}

export function findAdjacentDoorSpallaForWall(
  wall: Pick<FloorWallSegment, 'x1' | 'y1' | 'x2' | 'y2' | 'roomIds'> & {
    orientation?: 'h' | 'v' | 'diag';
  },
  doors: FloorDoorway[],
  rooms: readonly ResolvedFloorPlanRoom[],
  preferredRoomId?: FloorPlanRoomId | null
): AdjacentDoorWallMatch | null {
  const orient =
    wall.orientation ??
    (Math.abs(wall.y1 - wall.y2) < 0.02
      ? 'h'
      : Math.abs(wall.x1 - wall.x2) < 0.02
        ? 'v'
        : 'diag');
  if (orient !== 'h' && orient !== 'v') return null;
  const match = findAdjacentDoorForWall({ ...wall, orientation: orient }, doors);
  if (!match) return null;
  return isWallDirectDoorSpalla({ ...wall, orientation: orient }, match, rooms, preferredRoomId)
    ? match
    : null;
}

export function doesWallMatchRoomEdgeForLock(
  wall: Pick<FloorWallSegment, 'x1' | 'y1' | 'x2' | 'y2'>,
  room: Pick<ResolvedFloorPlanRoom, 'polygon'>,
  edgeIdx: number
): boolean {
  if (edgeIdx < 0 || edgeIdx >= room.polygon.length) return false;
  const a = room.polygon[edgeIdx];
  const b = room.polygon[(edgeIdx + 1) % room.polygon.length];
  const edgeLen = Math.hypot(b.x - a.x, b.y - a.y);
  const wDx = wall.x2 - wall.x1;
  const wDy = wall.y2 - wall.y1;
  const wallLen = Math.hypot(wDx, wDy);
  if (wallLen < 0.02 || edgeLen < 0.02) return false;
  if (Math.abs(edgeLen - wallLen) < 0.25) return true;
  if (edgeLen >= 0.4 && wallLen > edgeLen) {
    const ux = wDx / wallLen;
    const uy = wDy / wallLen;
    const tA = (a.x - wall.x1) * ux + (a.y - wall.y1) * uy;
    const tB = (b.x - wall.x1) * ux + (b.y - wall.y1) * uy;
    const eMin = Math.min(tA, tB);
    const eMax = Math.max(tA, tB);
    if (eMin >= -0.1 && eMax <= wallLen + 0.1) {
      return true;
    }
  }
  return false;
}

export function computeSpallaDoorUpdate(
  door: FloorDoorway,
  side: 'before' | 'after',
  targetSpallaM: number,
  bounds: { min: number; max: number },
  mode: 'move_door' | 'resize_door' = 'move_door'
): { start: number; end: number } | null {
  const totalSpan = round3(bounds.max - bounds.min);
  const doorWidth = Math.max(0.3, round3(door.end - door.start));
  if (totalSpan < 0.3) return null;

  if (mode === 'move_door') {
    const maxSpalla = Math.max(0, round3(totalSpan - doorWidth));
    const safeLen = Math.max(0, Math.min(maxSpalla, round3(targetSpallaM)));
    if (side === 'before') {
      const nextStart = round3(bounds.min + safeLen);
      const nextEnd = round3(Math.min(bounds.max, nextStart + doorWidth));
      if (nextEnd - nextStart < 0.295) return null;
      return { start: nextStart, end: nextEnd };
    } else {
      const nextEnd = round3(bounds.max - safeLen);
      const nextStart = round3(Math.max(bounds.min, nextEnd - doorWidth));
      if (nextEnd - nextStart < 0.295) return null;
      return { start: nextStart, end: nextEnd };
    }
  }

  // resize_door: keep opposite jamb fixed and resize opening from this spalla's jamb
  if (side === 'before') {
    const maxSpalla = Math.max(0, round3(door.end - bounds.min - 0.3));
    const safeLen = Math.max(0, Math.min(maxSpalla, round3(targetSpallaM)));
    const nextStart = round3(bounds.min + safeLen);
    if (door.end - nextStart < 0.295) return null;
    return { start: nextStart, end: round3(door.end) };
  } else {
    const maxSpalla = Math.max(0, round3(bounds.max - door.start - 0.3));
    const safeLen = Math.max(0, Math.min(maxSpalla, round3(targetSpallaM)));
    const nextEnd = round3(bounds.max - safeLen);
    if (nextEnd - door.start < 0.295) return null;
    return { start: round3(door.start), end: nextEnd };
  }
}

export interface DoorWallBoundsDetailed {
  min: number;
  max: number;
  rawMin: number;
  rawMax: number;
  startInset: number;
  endInset: number;
}

function getPerpendicularThroughWallInsetAtCoord(
  door: Pick<FloorDoorway, 'orientation' | 'pos'>,
  coord: number,
  rooms: ResolvedFloorPlanRoom[],
  walls?: FloorWallSegment[],
  thicknessConfig?: WallThicknessConfig
): number {
  const intHalf =
    (typeof thicknessConfig?.interiorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.interiorWallThicknessM)
      ? thicknessConfig.interiorWallThicknessM
      : INTERIOR_WALL_THICKNESS_M) / 2;
  const extHalf =
    (typeof thicknessConfig?.exteriorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.exteriorWallThicknessM)
      ? thicknessConfig.exteriorWallThicknessM
      : EXTERIOR_WALL_THICKNESS_M) / 2;
  const perpOrient: 'h' | 'v' = door.orientation === 'h' ? 'v' : 'h';

  if (walls && walls.length > 0) {
    const spans: { min: number; max: number; exterior: boolean }[] = [];
    for (const w of walls) {
      if (w.kind === 'parapet') continue;
      const isH = Math.abs(w.y1 - w.y2) < 0.02;
      const isV = Math.abs(w.x1 - w.x2) < 0.02;
      if ((perpOrient === 'h' && !isH) || (perpOrient === 'v' && !isV)) continue;
      const wCoord = perpOrient === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
      if (Math.abs(wCoord - coord) >= 0.025) continue;
      const sMin = perpOrient === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
      const sMax = perpOrient === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
      if (sMax - sMin > 0.02) {
        spans.push({ min: sMin, max: sMax, exterior: Boolean(w.exterior) });
      }
    }
    spans.sort((a, b) => a.min - b.min);
    const merged: { min: number; max: number; exterior: boolean }[] = [];
    for (const sp of spans) {
      const last = merged[merged.length - 1];
      if (!last || sp.min - last.max > 0.025) {
        merged.push({ ...sp });
      } else {
        last.max = Math.max(last.max, sp.max);
        last.exterior = last.exterior || sp.exterior;
      }
    }
    const covering = merged.find(
      (m) => m.min < door.pos - 0.025 && m.max > door.pos + 0.025
    );
    if (covering) {
      return covering.exterior ? extHalf : intHalf;
    }
  }

  // Fallback / pre-wall resolution using indoor room polygon edges
  const indoorRooms = rooms.filter((r) => !r.isOutdoor);
  const edgeSpans: { min: number; max: number }[] = [];
  for (const room of indoorRooms) {
    const poly = room.polygon;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const isH = Math.abs(a.y - b.y) < 0.02;
      const isV = Math.abs(a.x - b.x) < 0.02;
      if ((perpOrient === 'h' && !isH) || (perpOrient === 'v' && !isV)) continue;
      const eCoord = perpOrient === 'h' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
      if (Math.abs(eCoord - coord) >= 0.025) continue;
      const sMin = perpOrient === 'h' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
      const sMax = perpOrient === 'h' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
      if (sMax - sMin > 0.02) edgeSpans.push({ min: sMin, max: sMax });
    }
  }
  edgeSpans.sort((a, b) => a.min - b.min);
  const mergedEdges: { min: number; max: number }[] = [];
  for (const sp of edgeSpans) {
    const last = mergedEdges[mergedEdges.length - 1];
    if (!last || sp.min - last.max > 0.025) {
      mergedEdges.push({ ...sp });
    } else {
      last.max = Math.max(last.max, sp.max);
    }
  }
  const coveringEdge = mergedEdges.find(
    (m) => m.min < door.pos - 0.025 && m.max > door.pos + 0.025
  );
  if (!coveringEdge) return 0;

  // Determine if wall at (coord, door.pos) is exterior (indoor rooms on only 1 side) or interior (both sides)
  const probeOffset = Math.max(0.14, extHalf + 0.04);
  const probeA =
    perpOrient === 'v'
      ? { x: coord - probeOffset, y: door.pos }
      : { x: door.pos, y: coord - probeOffset };
  const probeB =
    perpOrient === 'v'
      ? { x: coord + probeOffset, y: door.pos }
      : { x: door.pos, y: coord + probeOffset };
  const sideAHasRoom = indoorRooms.some((r) => isPointInPolygon(probeA.x, probeA.y, r.polygon));
  const sideBHasRoom = indoorRooms.some((r) => isPointInPolygon(probeB.x, probeB.y, r.polygon));
  if (sideAHasRoom && sideBHasRoom) return intHalf;
  return extHalf;
}

function getPerpendicularRoomBoundsAdjustmentAtCoord(
  door: Pick<FloorDoorway, 'orientation' | 'pos' | 'start' | 'end'>,
  coord: number,
  isStart: boolean,
  rawMin: number,
  rawMax: number,
  room: ResolvedFloorPlanRoom,
  rooms: ResolvedFloorPlanRoom[],
  walls?: FloorWallSegment[],
  thicknessConfig?: WallThicknessConfig
): number {
  const fallbackInset = getPerpendicularThroughWallInsetAtCoord(
    door,
    coord,
    rooms,
    walls,
    thicknessConfig
  );
  const fallback = isStart ? fallbackInset : -fallbackInset;

  const intHalf =
    (typeof thicknessConfig?.interiorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.interiorWallThicknessM)
      ? thicknessConfig.interiorWallThicknessM
      : INTERIOR_WALL_THICKNESS_M) / 2;
  const extHalf =
    (typeof thicknessConfig?.exteriorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.exteriorWallThicknessM)
      ? thicknessConfig.exteriorWallThicknessM
      : EXTERIOR_WALL_THICKNESS_M) / 2;

  const ovMin = Math.max(rawMin, Math.min(rawMax, door.start));
  const ovMax = Math.max(rawMin, Math.min(rawMax, door.end));
  const midMain = ovMax - ovMin > 0.05 ? (ovMin + ovMax) / 2 : (rawMin + rawMax) / 2;
  const probeInOffset = 0.08;
  const inPlus =
    door.orientation === 'h'
      ? isPointInPolygon(midMain, door.pos + probeInOffset, room.polygon)
      : isPointInPolygon(door.pos + probeInOffset, midMain, room.polygon);
  const inMinus =
    door.orientation === 'h'
      ? isPointInPolygon(midMain, door.pos - probeInOffset, room.polygon)
      : isPointInPolygon(door.pos - probeInOffset, midMain, room.polygon);
  if (inPlus === inMinus) return fallback;

  const inDir: 1 | -1 = inPlus ? 1 : -1;
  const indoorRooms = rooms.filter((r) => !r.isOutdoor);
  const perpOrient: 'h' | 'v' = door.orientation === 'h' ? 'v' : 'h';

  // Determine half-thickness of the door wall itself
  let hW = intHalf;
  if (walls && walls.length > 0) {
    const hostWall = walls.find((w) => {
      if (w.kind === 'parapet') return false;
      const isSameOrient =
        door.orientation === 'h' ? Math.abs(w.y1 - w.y2) < 0.02 : Math.abs(w.x1 - w.x2) < 0.02;
      if (!isSameOrient) return false;
      const wPos = door.orientation === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
      if (Math.abs(wPos - door.pos) >= 0.03) return false;
      const sMin = door.orientation === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
      const sMax = door.orientation === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
      return Math.min(sMax, rawMax) - Math.max(sMin, rawMin) > 0.02;
    });
    if (hostWall) {
      hW = hostWall.exterior ? extHalf : intHalf;
    } else {
      const outOffset = Math.max(0.14, extHalf + 0.04);
      const outPt =
        door.orientation === 'h'
          ? { x: midMain, y: door.pos - inDir * outOffset }
          : { x: door.pos - inDir * outOffset, y: midMain };
      const otherIndoor = indoorRooms.some(
        (r) => r.id !== room.id && isPointInPolygon(outPt.x, outPt.y, r.polygon)
      );
      hW = otherIndoor ? intHalf : extHalf;
    }
  } else {
    const outOffset = Math.max(0.14, extHalf + 0.04);
    const outPt =
      door.orientation === 'h'
        ? { x: midMain, y: door.pos - inDir * outOffset }
        : { x: door.pos - inDir * outOffset, y: midMain };
    const otherIndoor = indoorRooms.some(
      (r) => r.id !== room.id && isPointInPolygon(outPt.x, outPt.y, r.polygon)
    );
    hW = otherIndoor ? intHalf : extHalf;
  }

  // Check for collinear extension past `coord` along `door.pos`
  const outSign: -1 | 1 = isStart ? -1 : 1;
  let hasCollinearExtension = false;
  if (walls && walls.length > 0) {
    for (const w of walls) {
      if (w.kind === 'parapet') continue;
      const isSameOrient =
        door.orientation === 'h' ? Math.abs(w.y1 - w.y2) < 0.02 : Math.abs(w.x1 - w.x2) < 0.02;
      if (!isSameOrient) continue;
      const wPos = door.orientation === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
      if (Math.abs(wPos - door.pos) >= 0.03) continue;
      const sMin = door.orientation === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
      const sMax = door.orientation === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
      if (sMax - sMin < 0.015) continue;
      if (outSign < 0 ? sMin < coord - 0.035 && sMax >= coord - 0.035 : sMax > coord + 0.035 && sMin <= coord + 0.035) {
        hasCollinearExtension = true;
        break;
      }
    }
  } else {
    for (const r of indoorRooms) {
      for (let i = 0; i < r.polygon.length; i++) {
        const a = r.polygon[i];
        const b = r.polygon[(i + 1) % r.polygon.length];
        const isSameOrient =
          door.orientation === 'h' ? Math.abs(a.y - b.y) < 0.02 : Math.abs(a.x - b.x) < 0.02;
        if (!isSameOrient) continue;
        const ePos = door.orientation === 'h' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
        if (Math.abs(ePos - door.pos) >= 0.03) continue;
        const sMin = door.orientation === 'h' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
        const sMax = door.orientation === 'h' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
        if (sMax - sMin < 0.015) continue;
        if (outSign < 0 ? sMin < coord - 0.035 && sMax >= coord - 0.035 : sMax > coord + 0.035 && sMin <= coord + 0.035) {
          hasCollinearExtension = true;
          break;
        }
      }
      if (hasCollinearExtension) break;
    }
  }

  // Gather perpendicular wall segments at `coord`
  const mergedPerp: { min: number; max: number; exterior: boolean }[] = [];
  if (walls && walls.length > 0) {
    const spans: { min: number; max: number; exterior: boolean }[] = [];
    for (const w of walls) {
      if (w.kind === 'parapet') continue;
      const isH = Math.abs(w.y1 - w.y2) < 0.02;
      const isV = Math.abs(w.x1 - w.x2) < 0.02;
      if ((perpOrient === 'h' && !isH) || (perpOrient === 'v' && !isV)) continue;
      const wCoord = perpOrient === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
      if (Math.abs(wCoord - coord) >= 0.025) continue;
      const sMin = perpOrient === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
      const sMax = perpOrient === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
      if (sMax - sMin > 0.02) {
        spans.push({ min: sMin, max: sMax, exterior: Boolean(w.exterior) });
      }
    }
    spans.sort((a, b) => a.min - b.min);
    for (const sp of spans) {
      const last = mergedPerp[mergedPerp.length - 1];
      if (!last || sp.min - last.max > 0.025) {
        mergedPerp.push({ ...sp });
      } else {
        last.max = Math.max(last.max, sp.max);
        last.exterior = last.exterior || sp.exterior;
      }
    }
  } else {
    const spans: { min: number; max: number; exterior: boolean }[] = [];
    const probeOffset = Math.max(0.14, extHalf + 0.04);
    for (const r of indoorRooms) {
      const poly = r.polygon;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const isH = Math.abs(a.y - b.y) < 0.02;
        const isV = Math.abs(a.x - b.x) < 0.02;
        if ((perpOrient === 'h' && !isH) || (perpOrient === 'v' && !isV)) continue;
        const eCoord = perpOrient === 'h' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
        if (Math.abs(eCoord - coord) >= 0.025) continue;
        const sMin = perpOrient === 'h' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
        const sMax = perpOrient === 'h' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
        if (sMax - sMin <= 0.02) continue;
        const sMid = (sMin + sMax) / 2;
        const pA =
          perpOrient === 'v'
            ? { x: coord - probeOffset, y: sMid }
            : { x: sMid, y: coord - probeOffset };
        const pB =
          perpOrient === 'v'
            ? { x: coord + probeOffset, y: sMid }
            : { x: sMid, y: coord + probeOffset };
        const sideA = indoorRooms.some((rm) => isPointInPolygon(pA.x, pA.y, rm.polygon));
        const sideB = indoorRooms.some((rm) => isPointInPolygon(pB.x, pB.y, rm.polygon));
        spans.push({ min: sMin, max: sMax, exterior: !(sideA && sideB) });
      }
    }
    spans.sort((a, b) => a.min - b.min);
    for (const sp of spans) {
      const last = mergedPerp[mergedPerp.length - 1];
      if (!last || sp.min - last.max > 0.025) {
        mergedPerp.push({ ...sp });
      } else {
        last.max = Math.max(last.max, sp.max);
        last.exterior = last.exterior && sp.exterior;
      }
    }
  }

  let inset = 0;
  let outset = 0;
  for (const m of mergedPerp) {
    const hOw = m.exterior ? extHalf : intHalf;
    const d1 = (m.min - door.pos) * inDir;
    const d2 = (m.max - door.pos) * inDir;
    const minIn = Math.min(d1, d2);
    const maxIn = Math.max(d1, d2);
    if (minIn > hW + 0.04 || maxIn < -(hOw + 0.04)) continue;

    if (maxIn > 0.04) {
      // Through-wall or 90 deg concave corner protruding into `room`
      inset = Math.max(inset, hOw);
    } else if (minIn < -0.04 && !hasCollinearExtension) {
      // Wall turns away behind door wall -> check for 270 deg reflex outer corner
      const probeMain = coord + outSign * (hOw + 0.08);
      const probePerp = door.pos + inDir * (hW + 0.08);
      const probePt =
        door.orientation === 'h'
          ? { x: probeMain, y: probePerp }
          : { x: probePerp, y: probeMain };
      if (isPointInPolygon(probePt.x, probePt.y, room.polygon)) {
        outset = Math.max(outset, hOw);
      }
    }
  }

  if (inset > 0) {
    return isStart ? inset : -inset;
  }
  if (outset > 0) {
    return isStart ? -outset : outset;
  }
  return fallback;
}

export function getDoorWallBoundsDetailed(
  door: FloorDoorway,
  rooms: ResolvedFloorPlanRoom[],
  walls?: FloorWallSegment[],
  thicknessConfig?: WallThicknessConfig,
  preferredRoomId?: FloorPlanRoomId | null
): DoorWallBoundsDetailed {
  const indoorRooms = rooms.filter((r) => !r.isOutdoor);
  const candidateSpans: { lo: number; hi: number; overlap: number }[] = [];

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
      candidateSpans.push(bestSpan);
    }
  }

  let rawMin = round3(door.start);
  let rawMax = round3(door.end);
  if (candidateSpans.length > 0) {
    const doorLen = Math.max(0.3, door.end - door.start);
    const primarySpans = candidateSpans.filter(
      (s) => s.overlap >= Math.min(0.25, doorLen * 0.45)
    );
    const spansToUse = primarySpans.length > 0 ? primarySpans : candidateSpans;
    const min = Math.max(...spansToUse.map((s) => s.lo));
    const max = Math.min(...spansToUse.map((s) => s.hi));
    if (max - min >= 0.3) {
      rawMin = round3(min);
      rawMax = round3(max);
    } else {
      const sorted = [...spansToUse].sort((a, b) => b.overlap - a.overlap);
      rawMin = round3(sorted[0].lo);
      rawMax = round3(sorted[0].hi);
    }
  }

  const preferredRoom = preferredRoomId
    ? indoorRooms.find((r) => r.id === preferredRoomId && isDoorOnRoomBoundary(door, r)) || null
    : null;

  if (preferredRoom) {
    const startAdj = getPerpendicularRoomBoundsAdjustmentAtCoord(
      door,
      rawMin,
      true,
      rawMin,
      rawMax,
      preferredRoom,
      rooms,
      walls,
      thicknessConfig
    );
    const endAdj = getPerpendicularRoomBoundsAdjustmentAtCoord(
      door,
      rawMax,
      false,
      rawMin,
      rawMax,
      preferredRoom,
      rooms,
      walls,
      thicknessConfig
    );
    const clearMin = round3(rawMin + startAdj);
    const clearMax = round3(rawMax + endAdj);
    if (clearMax - clearMin >= 0.3) {
      return {
        min: clearMin,
        max: clearMax,
        rawMin,
        rawMax,
        startInset: startAdj,
        endInset: -endAdj,
      };
    }
  }

  const startInset = getPerpendicularThroughWallInsetAtCoord(
    door,
    rawMin,
    rooms,
    walls,
    thicknessConfig
  );
  const endInset = getPerpendicularThroughWallInsetAtCoord(
    door,
    rawMax,
    rooms,
    walls,
    thicknessConfig
  );
  const clearMin = round3(rawMin + startInset);
  const clearMax = round3(rawMax - endInset);
  if (clearMax - clearMin >= 0.3) {
    return {
      min: clearMin,
      max: clearMax,
      rawMin,
      rawMax,
      startInset,
      endInset,
    };
  }

  return {
    min: rawMin,
    max: rawMax,
    rawMin,
    rawMax,
    startInset: 0,
    endInset: 0,
  };
}

export function getDoorWallBounds(
  door: FloorDoorway,
  rooms: ResolvedFloorPlanRoom[],
  walls?: FloorWallSegment[],
  thicknessConfig?: WallThicknessConfig,
  preferredRoomId?: FloorPlanRoomId | null
): { min: number; max: number } {
  const detailed = getDoorWallBoundsDetailed(
    door,
    rooms,
    walls,
    thicknessConfig,
    preferredRoomId
  );
  return { min: detailed.min, max: detailed.max };
}

export interface DoorWallAdaptationPreview {
  bounds: DoorWallBoundsDetailed;
  oldTotalM: number;
  newTotalM: number;
  deltaM: number;
  anchorSide: 'start' | 'end';
  fixedCoord: number;
  movedOldCoord: number;
  movedNewCoord: number;
  moveAxis: 'x' | 'y';
  localSpan: { min: number; max: number };
  collinearSpan: { min: number; max: number };
  hasCollinearContinuation: boolean;
  localRoomNames: string[];
  collinearRoomNames: string[];
  lockConflicts: string[];
  startSideLockedBy: string[];
  endSideLockedBy: string[];
  recommendedAnchorSide: 'start' | 'end';
}

function shiftRoomPolygonBoundarySpan(
  inputPts: FloorPoint[],
  moveAxis: 'x' | 'y',
  oldCoord: number,
  newCoord: number,
  spanMin: number,
  spanMax: number
): FloorPoint[] | null {
  if (Math.abs(newCoord - oldCoord) < 0.0005) return null;
  const pts = ensureClockwisePolygon(inputPts);
  const n = pts.length;
  if (n < 3) return null;

  const EPS = 0.015;
  const getMain = (p: FloorPoint) => (moveAxis === 'x' ? p.x : p.y);
  const getCross = (p: FloorPoint) => (moveAxis === 'x' ? p.y : p.x);
  const makePt = (main: number, cross: number): FloorPoint =>
    moveAxis === 'x'
      ? { x: round3(main), y: round3(cross) }
      : { x: round3(cross), y: round3(main) };

  interface EdgeShift {
    cStart: number;
    cEnd: number;
    shiftStartVertex: boolean;
    shiftEndVertex: boolean;
  }

  const edgeIsOnLine = new Array<boolean>(n).fill(false);
  const edgeShifts = new Array<EdgeShift | null>(n).fill(null);
  const vertexShifted = new Array<boolean>(n).fill(false);

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const aMain = getMain(a);
    const bMain = getMain(b);
    if (Math.abs(aMain - oldCoord) >= EPS || Math.abs(bMain - oldCoord) >= EPS) {
      continue;
    }
    edgeIsOnLine[i] = true;

    const aCross = getCross(a);
    const bCross = getCross(b);
    const eMin = Math.min(aCross, bCross);
    const eMax = Math.max(aCross, bCross);
    const rawOvMin = Math.max(eMin, spanMin);
    const rawOvMax = Math.min(eMax, spanMax);

    if (rawOvMax - rawOvMin <= 0.03) {
      continue;
    }

    const clampedMin = Math.max(
      eMin,
      Math.min(eMax, round3(Math.abs(spanMin - eMin) <= 0.015 ? eMin : rawOvMin))
    );
    const clampedMax = Math.max(
      clampedMin,
      Math.min(eMax, round3(Math.abs(spanMax - eMax) <= 0.015 ? eMax : rawOvMax))
    );
    const forward = bCross >= aCross;
    const cStart = forward ? clampedMin : clampedMax;
    const cEnd = forward ? clampedMax : clampedMin;
    const shiftStartVertex = Math.abs(cStart - aCross) <= 0.015;
    const shiftEndVertex = Math.abs(cEnd - bCross) <= 0.015;

    edgeShifts[i] = { cStart, cEnd, shiftStartVertex, shiftEndVertex };
    if (shiftStartVertex) vertexShifted[i] = true;
    if (shiftEndVertex) vertexShifted[(i + 1) % n] = true;
  }

  if (!edgeShifts.some(Boolean)) return null;

  const out: FloorPoint[] = [];
  const pushPt = (pt: FloorPoint) => {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.002) {
      out.push(pt);
    }
  };

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const aCross = getCross(a);
    const bCross = getCross(b);

    if (vertexShifted[i]) {
      pushPt(makePt(newCoord, aCross));
    } else {
      pushPt({ x: round3(a.x), y: round3(a.y) });
    }

    const es = edgeShifts[i];
    if (es) {
      if (!es.shiftStartVertex) {
        pushPt(makePt(oldCoord, es.cStart));
        pushPt(makePt(newCoord, es.cStart));
      }
      if (!es.shiftEndVertex) {
        pushPt(makePt(newCoord, es.cEnd));
        pushPt(makePt(oldCoord, es.cEnd));
      }
    } else if (edgeIsOnLine[i]) {
      if (vertexShifted[i]) {
        pushPt(makePt(oldCoord, aCross));
      }
      if (vertexShifted[(i + 1) % n]) {
        pushPt(makePt(oldCoord, bCross));
      }
    }
  }

  // Remove only exact collinear pass-throughs without collapsing deliberate < 3cm steps
  const cleaned: FloorPoint[] = [];
  for (let i = 0; i < out.length; i++) {
    const prev = out[(i - 1 + out.length) % out.length];
    const curr = out[i];
    const next = out[(i + 1) % out.length];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 0.002 || l2 < 0.002) continue;
    const cross = Math.abs((v1x * v2y - v1y * v2x) / (l1 * l2));
    const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
    if (cross < 0.0005 && dot > 0) continue;
    cleaned.push(curr);
  }
  const finalPts = cleaned.length >= 3 ? cleaned : out;
  if (
    finalPts.length < 3 ||
    computePolygonArea(finalPts) < 0.15 ||
    hasPolygonSelfIntersection(finalPts)
  ) {
    return null;
  }
  return ensureClockwisePolygon(finalPts);
}

function isCandidatePlanStructurallyValid(
  prevPlan: ResolvedFloorPlanState,
  nextPlan: ResolvedFloorPlanState
): boolean {
  for (const pr of prevPlan.rooms) {
    const nr = nextPlan.rooms.find((r) => r.id === pr.id);
    if (!nr) return false;
    if (
      nr.polygon.length < 3 ||
      computePolygonArea(nr.polygon) < 0.15 ||
      hasPolygonSelfIntersection(nr.polygon)
    ) {
      return false;
    }
    if (!pr.isOutdoor && pr.isOrthogonal && !nr.isOrthogonal) {
      return false;
    }
  }
  const indoors = nextPlan.rooms.filter((r) => !r.isOutdoor);
  for (let i = 0; i < indoors.length; i++) {
    const a = indoors[i];
    const ba = a.boundingBox;
    for (let j = i + 1; j < indoors.length; j++) {
      const b = indoors[j];
      const bb = b.boundingBox;
      const ovX = Math.min(ba.x + ba.w, bb.x + bb.w) - Math.max(ba.x, bb.x);
      const ovY = Math.min(ba.y + ba.h, bb.y + bb.h) - Math.max(ba.y, bb.y);
      if (ovX <= 0.03 || ovY <= 0.03) continue;
      const xs = Array.from(new Set([...a.polygon, ...b.polygon].map((p) => p.x))).sort(
        (u, v) => u - v
      );
      const ys = Array.from(new Set([...a.polygon, ...b.polygon].map((p) => p.y))).sort(
        (u, v) => u - v
      );
      let ovArea = 0;
      for (let xi = 0; xi < xs.length - 1; xi++) {
        const dx = xs[xi + 1] - xs[xi];
        if (dx <= 0.01) continue;
        const mx = (xs[xi] + xs[xi + 1]) / 2;
        for (let yi = 0; yi < ys.length - 1; yi++) {
          const dy = ys[yi + 1] - ys[yi];
          if (dy <= 0.01) continue;
          const my = (ys[yi] + ys[yi + 1]) / 2;
          if (isPointInPolygon(mx, my, a.polygon) && isPointInPolygon(mx, my, b.polygon)) {
            ovArea += dx * dy;
            if (ovArea > 0.025) return false;
          }
        }
      }
    }
  }
  return true;
}

interface BoundaryShiftPropagationOptions {
  fixedCoords?: number[];
  exemptWallIds?: Set<string>;
  exemptDoorIds?: Set<string>;
  exemptEdgeKeys?: Set<string>;
}

/**
 * Propagates a rigid axis-aligned boundary translation `(coord -> coord + delta)` through any
 * connected chain of locked perpendicular walls, locked room edges, and locked door widths/spalle,
 * stopping cleanly at unlocked walls/edges so locked invariants keep their exact dimensions.
 */
function propagateAxisBoundaryShift(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  moveAxis: 'x' | 'y',
  delta: number,
  seeds: { coord: number; min: number; max: number }[],
  options?: BoundaryShiftPropagationOptions
): HouseFloorplanCustomization | null {
  if (Math.abs(delta) < 0.0005) return prevCustomization;
  if (seeds.length === 0) return prevCustomization;

  const fixedCoords = options?.fixedCoords || [];
  const exemptWallIds = options?.exemptWallIds || new Set<string>();
  const exemptDoorIds = options?.exemptDoorIds || new Set<string>();
  const exemptEdgeKeys = options?.exemptEdgeKeys || new Set<string>();

  const indoorRooms = plan.rooms.filter((r) => !r.isOutdoor);
  const lockedWallSet = getEffectiveWallLockedSet(plan);
  const perpOrient: 'v' | 'h' = moveAxis === 'x' ? 'v' : 'h';
  const parOrient: 'h' | 'v' = moveAxis === 'x' ? 'h' : 'v';

  const getMain = (p: FloorPoint) => (moveAxis === 'x' ? p.x : p.y);
  const getCross = (p: FloorPoint) => (moveAxis === 'x' ? p.y : p.x);

  const expandBoundarySpansAtCoord = (
    coord: number,
    seedSpans: { min: number; max: number }[]
  ): { min: number; max: number }[] => {
    const indoorEdgesOnLine: { min: number; max: number }[] = [];
    for (const r of indoorRooms) {
      const poly = ensureClockwisePolygon(r.polygon);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if (Math.abs(getMain(a) - coord) >= 0.025 || Math.abs(getMain(b) - coord) >= 0.025) {
          continue;
        }
        const eMin = round3(Math.min(getCross(a), getCross(b)));
        const eMax = round3(Math.max(getCross(a), getCross(b)));
        if (eMax - eMin > 0.02) {
          indoorEdgesOnLine.push({ min: eMin, max: eMax });
        }
      }
    }

    const covered: { min: number; max: number }[] = seedSpans.map((s) => ({
      min: round3(Math.min(s.min, s.max)),
      max: round3(Math.max(s.min, s.max)),
    }));

    const mergeIntoCovered = (lo: number, hi: number) => {
      let inserted = false;
      for (const c of covered) {
        if (Math.min(hi, c.max) - Math.max(lo, c.min) >= -0.015) {
          c.min = Math.min(c.min, lo);
          c.max = Math.max(c.max, hi);
          inserted = true;
        }
      }
      if (!inserted) covered.push({ min: lo, max: hi });
      covered.sort((u, v) => u.min - v.min || u.max - v.max);
      for (let i = covered.length - 1; i > 0; i--) {
        if (covered[i].min <= covered[i - 1].max + 0.015) {
          covered[i - 1].max = Math.max(covered[i - 1].max, covered[i].max);
          covered.splice(i, 1);
        }
      }
    };

    let changed = true;
    while (changed) {
      changed = false;
      for (const e of indoorEdgesOnLine) {
        const alreadyCovered = covered.some(
          (c) => c.min <= e.min + 0.01 && c.max >= e.max - 0.01
        );
        if (alreadyCovered) continue;

        const touches = covered.some((c) => {
          const isPointSeed = c.max - c.min < 0.025;
          if (isPointSeed) {
            return e.min - 0.025 <= c.max && e.max + 0.025 >= c.min;
          }
          return Math.min(e.max, c.max) - Math.max(e.min, c.min) > 0.025;
        });
        if (touches) {
          mergeIntoCovered(e.min, e.max);
          changed = true;
        }
      }
    }
    return covered;
  };

  const coordGroups: { coord: number; spans: { min: number; max: number }[] }[] = [];
  const queue: { coord: number; min: number; max: number }[] = seeds.map((s) => ({
    coord: round3(s.coord),
    min: round3(Math.min(s.min, s.max)),
    max: round3(Math.max(s.min, s.max)),
  }));

  const doorParShiftIds = new Set<string>();
  const getDoorBounds = new Map<string, DoorWallBoundsDetailed>();
  const readDoorBounds = (d: FloorDoorway) => {
    let b = getDoorBounds.get(d.id);
    if (!b) {
      b = getDoorWallBoundsDetailed(d, plan.rooms, plan.walls, plan);
      getDoorBounds.set(d.id, b);
    }
    return b;
  };

  const enqueueCoord = (c: number, crossMin: number, crossMax: number) => {
    const qc = round3(c);
    const sMin = round3(Math.min(crossMin, crossMax));
    const sMax = round3(Math.max(crossMin, crossMax));
    if (fixedCoords.some((fc) => Math.abs(fc - qc) < 0.02)) {
      return false;
    }
    const existingGrp = coordGroups.find((g) => Math.abs(g.coord - qc) < 0.02);
    if (existingGrp) {
      const covered = existingGrp.spans.some(
        (sp) => sp.min <= sMin + 0.015 && sp.max >= sMax - 0.015
      );
      if (covered) return true;
    }
    queue.push({ coord: qc, min: sMin, max: sMax });
    return true;
  };

  let guard = 0;
  while (queue.length > 0 && guard < 120) {
    guard++;
    const item = queue.shift()!;
    const coord = item.coord;
    if (fixedCoords.some((fc) => Math.abs(fc - coord) < 0.02)) {
      return null;
    }

    const existingGrp = coordGroups.find((g) => Math.abs(g.coord - coord) < 0.02);
    const seedList = existingGrp
      ? [...existingGrp.spans, { min: item.min, max: item.max }]
      : [{ min: item.min, max: item.max }];
    const expanded = expandBoundarySpansAtCoord(coord, seedList);
    if (existingGrp) {
      if (
        existingGrp.spans.length === expanded.length &&
        existingGrp.spans.every(
          (sp, idx) =>
            Math.abs(sp.min - expanded[idx].min) < 0.005 &&
            Math.abs(sp.max - expanded[idx].max) < 0.005
        )
      ) {
        continue;
      }
      existingGrp.spans = expanded;
    } else {
      coordGroups.push({ coord, spans: expanded });
    }

    const isCrossInSpans = (crossVal: number) =>
      expanded.some((sp) => crossVal >= sp.min - 0.028 && crossVal <= sp.max + 0.028);

    // A. Locked parallel walls whose endpoint touches `coord`
    for (const pw of plan.walls) {
      if (!lockedWallSet.has(pw.id) || exemptWallIds.has(pw.id)) continue;
      if (pw.orientation !== parOrient) continue;
      const pCross = round3(moveAxis === 'x' ? (pw.y1 + pw.y2) / 2 : (pw.x1 + pw.x2) / 2);
      if (!isCrossInSpans(pCross)) continue;

      const p1 = round3(moveAxis === 'x' ? pw.x1 : pw.y1);
      const p2 = round3(moveAxis === 'x' ? pw.x2 : pw.y2);
      const pLo = Math.min(p1, p2);
      const pHi = Math.max(p1, p2);

      let matchedOtherCoord: number | null = null;
      if (Math.abs(pLo - coord) <= 0.028) {
        matchedOtherCoord = pHi;
      } else if (Math.abs(pHi - coord) <= 0.028) {
        matchedOtherCoord = pLo;
      } else {
        // Also check the source room polygon edges in case `trimTJunctionWalls` trimmed `pLo`/`pHi` by wall half-thickness
        for (const rId of pw.roomIds) {
          const rm = indoorRooms.find((r) => r.id === rId);
          if (!rm) continue;
          const ei = findMatchingPolygonEdgeIndex(rm.polygon, pw);
          if (ei === null) continue;
          const ea = rm.polygon[ei];
          const eb = rm.polygon[(ei + 1) % rm.polygon.length];
          const eCross = (getCross(ea) + getCross(eb)) / 2;
          if (Math.abs(eCross - pCross) >= 0.03) continue;
          const eLo = Math.min(getMain(ea), getMain(eb));
          const eHi = Math.max(getMain(ea), getMain(eb));
          if (Math.abs(eLo - coord) <= 0.025 && Math.abs(pLo - eLo) <= 0.25) {
            matchedOtherCoord = pHi;
            break;
          }
          if (Math.abs(eHi - coord) <= 0.025 && Math.abs(pHi - eHi) <= 0.25) {
            matchedOtherCoord = pLo;
            break;
          }
        }
      }

      if (matchedOtherCoord !== null) {
        if (!enqueueCoord(matchedOtherCoord, pCross, pCross)) return null;
      }
    }

    // B. Locked room polygon edges parallel to `moveAxis` touching `coord`
    for (const rm of indoorRooms) {
      if (!rm.lockedEdges || rm.lockedEdges.length === 0) continue;
      const poly = ensureClockwisePolygon(rm.polygon);
      for (const eIdx of rm.lockedEdges) {
        if (eIdx < 0 || eIdx >= poly.length) continue;
        if (exemptEdgeKeys.has(`${rm.id}:${eIdx}`)) continue;
        const a = poly[eIdx];
        const b = poly[(eIdx + 1) % poly.length];
        const eIsPar =
          moveAxis === 'x' ? Math.abs(a.y - b.y) < 0.02 : Math.abs(a.x - b.x) < 0.02;
        if (!eIsPar) continue;
        const eCross = round3((getCross(a) + getCross(b)) / 2);
        if (!isCrossInSpans(eCross)) continue;
        const eLo = round3(Math.min(getMain(a), getMain(b)));
        const eHi = round3(Math.max(getMain(a), getMain(b)));
        if (Math.abs(eLo - coord) <= 0.025) {
          if (!enqueueCoord(eHi, eCross, eCross)) return null;
        } else if (Math.abs(eHi - coord) <= 0.025) {
          if (!enqueueCoord(eLo, eCross, eCross)) return null;
        }
      }
    }

    // C. Doors running parallel to `moveAxis` touching `coord` (at room end or door jamb)
    for (const d of plan.doors) {
      if (d.orientation !== parOrient || exemptDoorIds.has(d.id)) continue;
      if (!isCrossInSpans(d.pos)) continue;
      const db = readDoorBounds(d);
      const spBefore = Math.max(0, round3(d.start - db.min));
      const spAfter = Math.max(0, round3(db.max - d.end));
      const spBeforeLocked = Boolean(d.locked || isDoorFieldLocked(d, 'spallaBefore'));
      const widthLocked = Boolean(d.locked || isDoorFieldLocked(d, 'width'));
      const spAfterLocked = Boolean(d.locked || isDoorFieldLocked(d, 'spallaAfter'));

      const touchesRawMin = Math.abs(db.rawMin - coord) <= 0.025;
      const touchesRawMax = Math.abs(db.rawMax - coord) <= 0.025;
      const touchesStartJamb = Math.abs(d.start - coord) <= 0.025;
      const touchesEndJamb = Math.abs(d.end - coord) <= 0.025;

      if (touchesRawMin) {
        const mustShiftDoor = spBeforeLocked || spBefore - delta < -0.001;
        if (mustShiftDoor) {
          doorParShiftIds.add(d.id);
          if (widthLocked) {
            if (!enqueueCoord(d.end, d.pos, d.pos)) return null;
          }
          if (spAfterLocked || spAfter - delta < -0.001) {
            if (!enqueueCoord(db.rawMax, d.pos, d.pos)) return null;
          }
        }
      } else if (touchesRawMax) {
        const mustShiftDoor = spAfterLocked || spAfter + delta < -0.001;
        if (mustShiftDoor) {
          doorParShiftIds.add(d.id);
          if (widthLocked) {
            if (!enqueueCoord(d.start, d.pos, d.pos)) return null;
          }
          if (spBeforeLocked || spBefore + delta < -0.001) {
            if (!enqueueCoord(db.rawMin, d.pos, d.pos)) return null;
          }
        }
      } else if (touchesStartJamb) {
        doorParShiftIds.add(d.id);
        if (widthLocked) {
          if (!enqueueCoord(d.end, d.pos, d.pos)) return null;
        }
        if (spAfterLocked || spAfter - delta < -0.001) {
          if (!enqueueCoord(db.rawMax, d.pos, d.pos)) return null;
        }
      } else if (touchesEndJamb) {
        doorParShiftIds.add(d.id);
        if (widthLocked) {
          if (!enqueueCoord(d.start, d.pos, d.pos)) return null;
        }
        if (spBeforeLocked || spBefore + delta < -0.001) {
          if (!enqueueCoord(db.rawMin, d.pos, d.pos)) return null;
        }
      }
    }
  }

  // Sort collected boundary lines in sweep order so rooms never invert mid-pass
  coordGroups.sort((a, b) => (delta >= 0 ? b.coord - a.coord : a.coord - b.coord));

  const nextRoomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>> = {
    ...prevCustomization.roomOverrides,
  };
  const nextDoorOverrides: Record<string, DoorOverride> = {
    ...(prevCustomization.doorOverrides || {}),
  };

  for (const grp of coordGroups) {
    const oldCoord = grp.coord;
    const newCoord = round3(oldCoord + delta);
    if (fixedCoords.some((fc) => Math.abs(fc - oldCoord) < 0.02)) {
      return null;
    }

    for (const span of grp.spans) {
      if (span.max - span.min <= 0.025) continue;

      const shiftedRoomsPreStep: ResolvedFloorPlanRoom[] = [];
      for (const room of indoorRooms) {
        const curPoly = nextRoomOverrides[room.id]?.polygon || room.polygon;
        const shifted = shiftRoomPolygonBoundarySpan(
          curPoly,
          moveAxis,
          oldCoord,
          newCoord,
          span.min,
          span.max
        );
        if (shifted) {
          shiftedRoomsPreStep.push({ ...room, polygon: curPoly });
          nextRoomOverrides[room.id] = {
            ...nextRoomOverrides[room.id],
            polygon: shifted,
            rects: undefined,
          };
        }
      }

      if (shiftedRoomsPreStep.length > 0) {
        shiftTouchingOutdoorTerraces(
          plan,
          nextRoomOverrides,
          moveAxis,
          oldCoord,
          newCoord,
          span,
          shiftedRoomsPreStep
        );
      }

      // Shift doors lying perpendicularly on this shifted boundary line (`d.pos`)
      for (const d of plan.doors) {
        if (d.orientation !== perpOrient) continue;
        if (Math.abs(d.pos - oldCoord) >= 0.025) continue;
        const overlap = Math.min(d.end, span.max) - Math.max(d.start, span.min);
        if (overlap <= 0.05) continue;

        const prevOv = nextDoorOverrides[d.id];
        nextDoorOverrides[d.id] = {
          pos: newCoord,
          start: prevOv?.start ?? round3(d.start),
          end: prevOv?.end ?? round3(d.end),
          ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
          ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
          ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
          ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
          ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
          ...(prevOv?.locked ? { locked: true } : {}),
          ...(prevOv?.lockedFields ? { lockedFields: prevOv.lockedFields } : {}),
        };
      }
    }
  }

  for (const dId of doorParShiftIds) {
    if (exemptDoorIds.has(dId)) continue;
    const d = plan.doors.find((item) => item.id === dId);
    if (!d) continue;
    const prevOv = nextDoorOverrides[d.id];
    const baseStart = prevOv?.start ?? round3(d.start);
    const baseEnd = prevOv?.end ?? round3(d.end);
    nextDoorOverrides[d.id] = {
      ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
      start: round3(baseStart + delta),
      end: round3(baseEnd + delta),
      ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
      ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
      ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
      ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
      ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
      ...(prevOv?.locked ? { locked: true } : {}),
      ...(prevOv?.lockedFields ? { lockedFields: prevOv.lockedFields } : {}),
    };
  }

  return sanitizeFloorplanCustomization({
    ...prevCustomization,
    roomOverrides: nextRoomOverrides,
    doorOverrides: nextDoorOverrides,
  });
}

function findLocksAlongBoundaryLine(
  plan: ResolvedFloorPlanState,
  moveAxis: 'x' | 'y',
  coord: number,
  spanMin: number,
  spanMax: number,
  excludeDoorId?: string
): string[] {
  const conflicts: string[] = [];
  const lockedWallSet = getEffectiveWallLockedSet(plan);

  for (const w of plan.walls) {
    if (!lockedWallSet.has(w.id)) continue;
    const isH = Math.abs(w.y1 - w.y2) < 0.02;
    const isV = Math.abs(w.x1 - w.x2) < 0.02;
    if (!isH && !isV) continue;

    // Only perpendicular locked walls whose endpoints end on `coord` cannot rigidly keep length unless propagated
    if ((moveAxis === 'x' && isH) || (moveAxis === 'y' && isV)) {
      const pCross = moveAxis === 'x' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
      const p1 = moveAxis === 'x' ? w.x1 : w.y1;
      const p2 = moveAxis === 'x' ? w.x2 : w.y2;
      if (
        pCross >= spanMin - 0.025 &&
        pCross <= spanMax + 0.025 &&
        (Math.abs(p1 - coord) < 0.025 || Math.abs(p2 - coord) < 0.025)
      ) {
        conflicts.push(w.label || 'Spalla/parete sicura');
      }
    }
  }

  for (const room of plan.rooms) {
    if (room.isOutdoor || !room.lockedEdges || room.lockedEdges.length === 0) continue;
    const poly = ensureClockwisePolygon(room.polygon);
    for (const eIdx of room.lockedEdges) {
      if (eIdx < 0 || eIdx >= poly.length) continue;
      const a = poly[eIdx];
      const b = poly[(eIdx + 1) % poly.length];
      const eH = Math.abs(a.y - b.y) < 0.02;
      const eV = Math.abs(a.x - b.x) < 0.02;
      if ((moveAxis === 'x' && eH) || (moveAxis === 'y' && eV)) {
        const cross = moveAxis === 'x' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
        const m1 = moveAxis === 'x' ? a.x : a.y;
        const m2 = moveAxis === 'x' ? b.x : b.y;
        if (
          cross >= spanMin - 0.025 &&
          cross <= spanMax + 0.025 &&
          (Math.abs(m1 - coord) < 0.025 || Math.abs(m2 - coord) < 0.025)
        ) {
          conflicts.push(`Lato #${eIdx + 1} ${room.shortName}`);
        }
      }
    }
  }

  for (const d of plan.doors) {
    if (d.id === excludeDoorId) continue;
    if (d.orientation === (moveAxis === 'x' ? 'h' : 'v')) {
      if (d.pos < spanMin - 0.025 || d.pos > spanMax + 0.025) continue;
      const b = getDoorWallBoundsDetailed(d, plan.rooms, plan.walls, plan);
      const touchesMin = Math.abs(b.rawMin - coord) < 0.025;
      const touchesMax = Math.abs(b.rawMax - coord) < 0.025;
      const spBeforeLen = Math.max(0, d.start - b.min);
      const spAfterLen = Math.max(0, b.max - d.end);
      if (
        touchesMin &&
        (d.locked || d.lockedFields?.spallaBefore || (spBeforeLen < 0.015 && d.lockedFields?.width))
      ) {
        conflicts.push(d.label || d.id);
      } else if (
        touchesMax &&
        (d.locked || d.lockedFields?.spallaAfter || (spAfterLen < 0.015 && d.lockedFields?.width))
      ) {
        conflicts.push(d.label || d.id);
      }
    }
  }

  return Array.from(new Set(conflicts));
}

function buildDoorWallAdaptationGeometry(
  plan: ResolvedFloorPlanState,
  door: FloorDoorway,
  newTotalSpanM: number,
  anchorSide: 'start' | 'end',
  preferredRoomId?: FloorPlanRoomId | null
) {
  const bounds = getDoorWallBoundsDetailed(
    door,
    plan.rooms,
    plan.walls,
    plan,
    preferredRoomId
  );
  const oldTotalM = round3(bounds.max - bounds.min);
  const safeNewTotal = Math.max(0.3, round3(newTotalSpanM));
  const deltaM = round3(safeNewTotal - oldTotalM);
  const moveAxis: 'x' | 'y' = door.orientation === 'h' ? 'x' : 'y';

  const fixedCoord = anchorSide === 'start' ? bounds.rawMin : bounds.rawMax;
  const movedOldCoord = anchorSide === 'start' ? bounds.rawMax : bounds.rawMin;
  const movedNewCoord =
    anchorSide === 'start'
      ? round3(bounds.rawMax + deltaM)
      : round3(bounds.rawMin - deltaM);

  const indoorRooms = plan.rooms.filter((r) => !r.isOutdoor);
  const doorRoomIds = new Set(
    indoorRooms.filter((r) => isDoorOnRoomBoundary(door, r)).map((r) => r.id)
  );

  interface PerpEdge {
    roomId: FloorPlanRoomId;
    roomName: string;
    min: number;
    max: number;
  }
  const edgesOnLine: PerpEdge[] = [];
  for (const room of indoorRooms) {
    const poly = room.polygon;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (moveAxis === 'x') {
        if (Math.abs(a.x - movedOldCoord) < 0.025 && Math.abs(b.x - movedOldCoord) < 0.025) {
          const min = round3(Math.min(a.y, b.y));
          const max = round3(Math.max(a.y, b.y));
          if (max - min > 0.03) {
            edgesOnLine.push({ roomId: room.id, roomName: room.shortName, min, max });
          }
        }
      } else {
        if (Math.abs(a.y - movedOldCoord) < 0.025 && Math.abs(b.y - movedOldCoord) < 0.025) {
          const min = round3(Math.min(a.x, b.x));
          const max = round3(Math.max(a.x, b.x));
          if (max - min > 0.03) {
            edgesOnLine.push({ roomId: room.id, roomName: room.shortName, min, max });
          }
        }
      }
    }
  }

  const perpPos = door.pos;
  const touchingDoorEdges = edgesOnLine.filter(
    (e) =>
      doorRoomIds.has(e.roomId) &&
      (Math.abs(e.min - perpPos) < 0.025 ||
        Math.abs(e.max - perpPos) < 0.025 ||
        (e.min < perpPos - 0.025 && e.max > perpPos + 0.025))
  );
  const crossingEdges = edgesOnLine.filter(
    (e) => e.min < perpPos - 0.025 && e.max > perpPos + 0.025
  );

  let localMin = perpPos;
  let localMax = perpPos;

  if (touchingDoorEdges.length > 0) {
    const shortest = [...touchingDoorEdges].sort(
      (x, y) => x.max - x.min - (y.max - y.min)
    )[0];
    localMin = shortest.min;
    localMax = shortest.max;
  }
  for (const ce of crossingEdges) {
    localMin = Math.min(localMin, ce.min);
    localMax = Math.max(localMax, ce.max);
  }
  if (localMax - localMin < 0.05 && edgesOnLine.length > 0) {
    const nearest = edgesOnLine.find(
      (e) => e.min <= perpPos + 0.03 && e.max >= perpPos - 0.03
    );
    if (nearest) {
      localMin = nearest.min;
      localMax = nearest.max;
    }
  }

  let colMin = localMin;
  let colMax = localMax;
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const e of edgesOnLine) {
      if (e.min <= colMax + 0.025 && e.max >= colMin - 0.025) {
        if (e.min < colMin - 0.004) {
          colMin = e.min;
          expanded = true;
        }
        if (e.max > colMax + 0.004) {
          colMax = e.max;
          expanded = true;
        }
      }
    }
  }

  const localRoomNames = Array.from(
    new Set(
      edgesOnLine
        .filter((e) => Math.min(e.max, localMax) - Math.max(e.min, localMin) > 0.03)
        .map((e) => e.roomName)
    )
  );
  const collinearRoomNames = Array.from(
    new Set(
      edgesOnLine
        .filter((e) => Math.min(e.max, colMax) - Math.max(e.min, colMin) > 0.03)
        .map((e) => e.roomName)
    )
  );

  return {
    bounds,
    oldTotalM,
    newTotalM: safeNewTotal,
    deltaM,
    anchorSide,
    fixedCoord,
    movedOldCoord,
    movedNewCoord,
    moveAxis,
    localSpan: { min: round3(localMin), max: round3(localMax) },
    collinearSpan: { min: round3(colMin), max: round3(colMax) },
    hasCollinearContinuation:
      colMin < localMin - 0.03 || colMax > localMax + 0.03,
    localRoomNames,
    collinearRoomNames,
  };
}

export function inspectDoorWallAdaptation(
  plan: ResolvedFloorPlanState,
  door: FloorDoorway,
  newTotalSpanM: number,
  anchorSide: 'start' | 'end',
  customization?: HouseFloorplanCustomization,
  preferredRoomId?: FloorPlanRoomId | null
): DoorWallAdaptationPreview {
  const geomStart = buildDoorWallAdaptationGeometry(
    plan,
    door,
    newTotalSpanM,
    'start',
    preferredRoomId
  );
  const geomEnd = buildDoorWallAdaptationGeometry(
    plan,
    door,
    newTotalSpanM,
    'end',
    preferredRoomId
  );
  const geom = anchorSide === 'start' ? geomStart : geomEnd;

  let endLocks: string[] = [];
  let startLocks: string[] = [];

  if (customization && Math.abs(geomStart.deltaM) >= 0.0005) {
    const curBefore = Math.max(0, round3(door.start - geomStart.bounds.min));
    const doorW = Math.max(0.3, round3(door.end - door.start));
    const curAfter = Math.max(0, round3(geomStart.bounds.max - door.end));
    const extraDelta = round3(newTotalSpanM - geomStart.oldTotalM);

    const checkSide = (side: 'start' | 'end'): string[] => {
      const sideGeom = side === 'start' ? geomStart : geomEnd;
      const nextCfg = applyDoorAndSpalleAdaptation(customization, plan, {
        doorId: door.id,
        spallaBeforeM: side === 'start' ? curBefore : Math.max(0, round3(curBefore + extraDelta)),
        doorWidthM: doorW,
        spallaAfterM: side === 'start' ? Math.max(0, round3(curAfter + extraDelta)) : curAfter,
        anchorSide: side,
        viewRoomId: preferredRoomId,
      });
      if (!nextCfg) {
        const heuristic = findLocksAlongBoundaryLine(
          plan,
          sideGeom.moveAxis,
          sideGeom.movedOldCoord,
          sideGeom.localSpan.min,
          sideGeom.localSpan.max,
          door.id
        );
        return heuristic.length > 0 ? heuristic : ['Geometria / vincolo fisso'];
      }
      const nextPlan = resolveFloorPlanStateInternal(nextCfg, { structuralOnly: true });
      if (!isCandidatePlanStructurallyValid(plan, nextPlan)) {
        return ['Geometria non valida'];
      }
      return findLockedMeasureViolations(plan, nextPlan);
    };
    endLocks = checkSide('start');
    startLocks = checkSide('end');
  } else if (!customization) {
    endLocks = findLocksAlongBoundaryLine(
      plan,
      geomStart.moveAxis,
      geomStart.bounds.rawMax,
      geomStart.localSpan.min,
      geomStart.localSpan.max,
      door.id
    );
    startLocks = findLocksAlongBoundaryLine(
      plan,
      geomEnd.moveAxis,
      geomEnd.bounds.rawMin,
      geomEnd.localSpan.min,
      geomEnd.localSpan.max,
      door.id
    );
  }

  const lockConflicts = anchorSide === 'start' ? endLocks : startLocks;
  const recommendedAnchorSide: 'start' | 'end' =
    endLocks.length > 0 && startLocks.length === 0
      ? 'end'
      : startLocks.length > 0 && endLocks.length === 0
        ? 'start'
        : anchorSide;

  return {
    ...geom,
    lockConflicts,
    startSideLockedBy: startLocks,
    endSideLockedBy: endLocks,
    recommendedAnchorSide,
  };
}

function shiftTouchingOutdoorTerraces(
  plan: ResolvedFloorPlanState,
  nextRoomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>>,
  moveAxis: 'x' | 'y',
  movedOldCoord: number,
  movedNewCoord: number,
  activeSpan: { min: number; max: number },
  shiftedIndoorRooms: ResolvedFloorPlanRoom[]
) {
  if (shiftedIndoorRooms.length === 0) return;
  for (const tRoom of plan.rooms) {
    if (!tRoom.isOutdoor) continue;
    const tPoly = ensureClockwisePolygon(nextRoomOverrides[tRoom.id]?.polygon || tRoom.polygon);
    for (const inRoom of shiftedIndoorRooms) {
      const inPoly = ensureClockwisePolygon(inRoom.polygon);
      for (let i = 0; i < tPoly.length; i++) {
        const a = tPoly[i];
        const b = tPoly[(i + 1) % tPoly.length];
        const aMain = moveAxis === 'x' ? a.x : a.y;
        const bMain = moveAxis === 'x' ? b.x : b.y;
        if (
          Math.abs(aMain - movedOldCoord) >= 0.02 ||
          Math.abs(bMain - movedOldCoord) >= 0.02
        ) {
          continue;
        }
        const tMin = Math.min(moveAxis === 'x' ? a.y : a.x, moveAxis === 'x' ? b.y : b.x);
        const tMax = Math.max(moveAxis === 'x' ? a.y : a.x, moveAxis === 'x' ? b.y : b.x);
        for (let j = 0; j < inPoly.length; j++) {
          const ia = inPoly[j];
          const ib = inPoly[(j + 1) % inPoly.length];
          const iaMain = moveAxis === 'x' ? ia.x : ia.y;
          const ibMain = moveAxis === 'x' ? ib.x : ib.y;
          if (
            Math.abs(iaMain - movedOldCoord) >= 0.02 ||
            Math.abs(ibMain - movedOldCoord) >= 0.02
          ) {
            continue;
          }
          const iMin = Math.min(moveAxis === 'x' ? ia.y : ia.x, moveAxis === 'x' ? ib.y : ib.x);
          const iMax = Math.max(moveAxis === 'x' ? ia.y : ia.x, moveAxis === 'x' ? ib.y : ib.x);
          const sharedMin = Math.max(tMin, iMin, activeSpan.min);
          const sharedMax = Math.min(tMax, iMax, activeSpan.max);
          if (sharedMax - sharedMin <= 0.05) continue;

          const curPoly = nextRoomOverrides[tRoom.id]?.polygon || tRoom.polygon;
          const shiftedTerrace = shiftRoomPolygonBoundarySpan(
            curPoly,
            moveAxis,
            movedOldCoord,
            movedNewCoord,
            sharedMin,
            sharedMax
          );
          if (shiftedTerrace) {
            nextRoomOverrides[tRoom.id] = {
              ...nextRoomOverrides[tRoom.id],
              polygon: shiftedTerrace,
              rects: undefined,
            };
          }
        }
      }
    }
  }
}

export function applyDoorAndSpalleAdaptation(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  options: {
    doorId: string;
    spallaBeforeM: number;
    doorWidthM: number;
    spallaAfterM: number;
    anchorSide: 'start' | 'end';
    viewRoomId?: FloorPlanRoomId | null;
    moveCollinearWalls?: boolean;
    heightM?: number;
    frameTopM?: number;
    frameSideM?: number;
    leafThicknessM?: number;
    finishStyle?: DoorFinishStyle;
    locked?: boolean;
    lockedFields?: DoorLockedFields;
    exemptWallIds?: Set<string>;
    exemptEdgeKeys?: Set<string>;
  }
): HouseFloorplanCustomization | null {
  const door = plan.doors.find((d) => d.id === options.doorId);
  if (!door) return null;

  const spBefore = Math.max(0, round3(options.spallaBeforeM));
  const doorW = Math.max(0.3, round3(options.doorWidthM));
  const spAfter = Math.max(0, round3(options.spallaAfterM));
  const newTotalM = round3(spBefore + doorW + spAfter);

  const preview = buildDoorWallAdaptationGeometry(
    plan,
    door,
    newTotalM,
    options.anchorSide,
    options.viewRoomId
  );

  let nextStart: number;
  let nextEnd: number;
  if (options.anchorSide === 'start') {
    nextStart = round3(preview.bounds.min + spBefore);
    nextEnd = round3(nextStart + doorW);
  } else {
    nextEnd = round3(preview.bounds.max - spAfter);
    nextStart = round3(nextEnd - doorW);
  }

  let workingCfg = prevCustomization;
  const wallDelta = round3(preview.movedNewCoord - preview.movedOldCoord);
  if (Math.abs(wallDelta) >= 0.0005) {
    const activeSpan = options.moveCollinearWalls
      ? preview.collinearSpan
      : preview.localSpan;
    const propagated = propagateAxisBoundaryShift(
      prevCustomization,
      plan,
      preview.moveAxis,
      wallDelta,
      [
        {
          coord: preview.movedOldCoord,
          min: activeSpan.min,
          max: activeSpan.max,
        },
      ],
      {
        fixedCoords: [preview.fixedCoord],
        exemptDoorIds: new Set([door.id]),
        exemptWallIds: options.exemptWallIds,
        exemptEdgeKeys: options.exemptEdgeKeys,
      }
    );
    if (!propagated) return null;
    workingCfg = propagated;
  }

  const nextDoorOverrides: Record<string, DoorOverride> = {
    ...(workingCfg.doorOverrides || {}),
  };

  const prevTargetDoorOv = nextDoorOverrides[door.id];
  const nextHeight = options.heightM !== undefined ? round2(options.heightM) : prevTargetDoorOv?.heightM;
  const nextFrameTop = options.frameTopM !== undefined ? round3(options.frameTopM) : prevTargetDoorOv?.frameTopM;
  const nextFrameSide = options.frameSideM !== undefined ? round3(options.frameSideM) : prevTargetDoorOv?.frameSideM;
  const nextLeafThick =
    options.leafThicknessM !== undefined ? round3(options.leafThicknessM) : prevTargetDoorOv?.leafThicknessM;
  const nextFinishStyle = options.finishStyle ?? prevTargetDoorOv?.finishStyle;
  const nextLocked = options.locked !== undefined ? options.locked : prevTargetDoorOv?.locked;
  const nextLockedFields =
    options.lockedFields !== undefined ? options.lockedFields : prevTargetDoorOv?.lockedFields;

  nextDoorOverrides[door.id] = {
    ...(prevTargetDoorOv?.pos !== undefined ? { pos: round3(prevTargetDoorOv.pos) } : {}),
    start: nextStart,
    end: nextEnd,
    ...(nextHeight !== undefined ? { heightM: nextHeight } : {}),
    ...(nextFrameTop !== undefined ? { frameTopM: nextFrameTop } : {}),
    ...(nextFrameSide !== undefined ? { frameSideM: nextFrameSide } : {}),
    ...(nextLeafThick !== undefined ? { leafThicknessM: nextLeafThick } : {}),
    ...(nextFinishStyle !== undefined ? { finishStyle: nextFinishStyle } : {}),
    ...(nextLocked ? { locked: true } : {}),
    ...(nextLockedFields && Object.values(nextLockedFields).some(Boolean)
      ? { lockedFields: nextLockedFields }
      : {}),
  };

  return sanitizeFloorplanCustomization({
    ...workingCfg,
    doorOverrides: nextDoorOverrides,
  });
}

export function applyDoorLengthAsSegment(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  options: {
    doorId: string;
    targetWidthM: number;
    preferredRoomId?: FloorPlanRoomId | null;
    anchor?: 'start' | 'end';
    allowEditLocked?: boolean;
    lockAfter?: boolean;
    heightM?: number;
    frameTopM?: number;
    frameSideM?: number;
    leafThicknessM?: number;
    finishStyle?: DoorFinishStyle;
  }
): HouseFloorplanCustomization | null {
  const door = plan.doors.find((d) => d.id === options.doorId);
  if (!door) return null;

  const targetW = Math.max(0.3, Math.min(15, round3(options.targetWidthM)));
  const curW = Math.max(0.3, round3(door.end - door.start));
  const preferredAnchor = options.anchor ?? 'start';
  const allowLocked = Boolean(options.allowEditLocked);

  if (
    !allowLocked &&
    (door.locked || isDoorFieldLocked(door, 'width')) &&
    Math.abs(targetW - curW) >= 0.0008
  ) {
    return null;
  }

  const widthViolationToken = `${door.label || door.id} (larghezza)`;
  const countOtherViolations = (nextPlan: ResolvedFloorPlanState): number => {
    const raw = findLockedMeasureViolations(plan, nextPlan);
    return raw.filter((msg) => msg !== widthViolationToken).length;
  };

  const buildDoorMetadataPatch = (
    cfg: HouseFloorplanCustomization,
    nextStart: number,
    nextEnd: number,
    extraLocks?: DoorLockedFields
  ): HouseFloorplanCustomization => {
    const prevOv = cfg.doorOverrides?.[door.id];
    const nextHeight =
      options.heightM !== undefined ? round2(options.heightM) : prevOv?.heightM;
    const nextFrameTop =
      options.frameTopM !== undefined ? round3(options.frameTopM) : prevOv?.frameTopM;
    const nextFrameSide =
      options.frameSideM !== undefined ? round3(options.frameSideM) : prevOv?.frameSideM;
    const nextLeafThick =
      options.leafThicknessM !== undefined
        ? round3(options.leafThicknessM)
        : prevOv?.leafThicknessM;
    const nextFinishStyle = options.finishStyle ?? prevOv?.finishStyle;

    const mergedLockedFields: DoorLockedFields = {
      ...(prevOv?.lockedFields || {}),
      ...(extraLocks || {}),
      ...(options.lockAfter ? { width: true } : {}),
    };
    const cleanedLockedFields: DoorLockedFields = {};
    (Object.keys(mergedLockedFields) as (keyof DoorLockedFields)[]).forEach((k) => {
      if (mergedLockedFields[k]) cleanedLockedFields[k] = true;
    });
    const nextLocked = prevOv?.locked ? true : undefined;

    return sanitizeFloorplanCustomization({
      ...cfg,
      doorOverrides: {
        ...(cfg.doorOverrides || {}),
        [door.id]: {
          ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
          start: round3(nextStart),
          end: round3(nextEnd),
          ...(nextHeight !== undefined ? { heightM: nextHeight } : {}),
          ...(nextFrameTop !== undefined ? { frameTopM: nextFrameTop } : {}),
          ...(nextFrameSide !== undefined ? { frameSideM: nextFrameSide } : {}),
          ...(nextLeafThick !== undefined ? { leafThicknessM: nextLeafThick } : {}),
          ...(nextFinishStyle !== undefined ? { finishStyle: nextFinishStyle } : {}),
          ...(nextLocked ? { locked: true } : {}),
          ...(Object.keys(cleanedLockedFields).length > 0
            ? { lockedFields: cleanedLockedFields }
            : {}),
        },
      },
    });
  };

  const bounds = getDoorWallBoundsDetailed(
    door,
    plan.rooms,
    plan.walls,
    plan,
    options.preferredRoomId
  );
  const slideMin = Math.max(bounds.min, bounds.rawMin);
  const slideMax = Math.min(bounds.max, bounds.rawMax);
  const effectiveSlideMin = slideMax - slideMin >= 0.3 ? slideMin : bounds.rawMin;
  const effectiveSlideMax = slideMax - slideMin >= 0.3 ? slideMax : bounds.rawMax;
  const wallSpan = Math.max(0.3, round3(effectiveSlideMax - effectiveSlideMin));

  // If no width change requested, apply only metadata / lock patch cleanly
  if (Math.abs(targetW - curW) < 0.0008) {
    return buildDoorMetadataPatch(prevCustomization, door.start, door.end);
  }

  const candidateCfgs: { cfg: HouseFloorplanCustomization; penalty: number }[] = [];

  // Phase 1: Keep perpendicular walls & neighboring room shapes 100% invariant whenever the
  // requested door/vetrata length fits inside the shared host wall span [effectiveSlideMin, effectiveSlideMax].
  if (targetW <= wallSpan + 0.001) {
    const startBased: { s: number; e: number }[] =
      preferredAnchor === 'end'
        ? [
            { s: round3(door.end - targetW), e: round3(door.end) },
            { s: round3(door.start), e: round3(door.start + targetW) },
          ]
        : [
            { s: round3(door.start), e: round3(door.start + targetW) },
            { s: round3(door.end - targetW), e: round3(door.end) },
          ];
    const clampedStart = round3(
      Math.max(effectiveSlideMin, Math.min(effectiveSlideMax - targetW, door.start))
    );
    startBased.push({ s: clampedStart, e: round3(clampedStart + targetW) });

    for (const pair of startBased) {
      if (pair.s < effectiveSlideMin - 0.001 || pair.e > effectiveSlideMax + 0.001) continue;
      const candStart = round3(
        Math.max(effectiveSlideMin, Math.min(effectiveSlideMax - targetW, pair.s))
      );
      const candEnd = round3(Math.min(effectiveSlideMax, candStart + targetW));
      if (Math.abs(candEnd - candStart - targetW) > 0.002) continue;

      const cfg = buildDoorMetadataPatch(prevCustomization, candStart, candEnd);
      const nextPlan = resolveFloorPlanStateInternal(cfg, { structuralOnly: true });
      if (!isCandidatePlanStructurallyValid(plan, nextPlan)) continue;

      const otherViolations = countOtherViolations(nextPlan);
      if (otherViolations === 0) {
        return cfg;
      }
      if (allowLocked) {
        candidateCfgs.push({ cfg, penalty: otherViolations * 1000 });
      }
    }
  }

  // Phase 2: Adapt host wall along the preferred anchor side via rigid BFS without touching
  // non-adjacent rooms (or preserving locked adjacent spalle).
  const curBeforeM = Math.max(0, round3(door.start - bounds.min));
  const curAfterM = Math.max(0, round3(bounds.max - door.end));
  const anchorOrder: ('start' | 'end')[] =
    preferredAnchor === 'end' ? ['end', 'start'] : ['start', 'end'];

  for (const anchorSide of anchorOrder) {
    for (const moveCollinearWalls of [true, false]) {
      const adapted = applyDoorAndSpalleAdaptation(prevCustomization, plan, {
        doorId: door.id,
        spallaBeforeM: curBeforeM,
        doorWidthM: targetW,
        spallaAfterM: curAfterM,
        anchorSide,
        viewRoomId: options.preferredRoomId,
        moveCollinearWalls,
        heightM: options.heightM,
        frameTopM: options.frameTopM,
        frameSideM: options.frameSideM,
        leafThicknessM: options.leafThicknessM,
        finishStyle: options.finishStyle,
      });
      if (!adapted) continue;
      const lockedAdapted = options.lockAfter
        ? buildDoorMetadataPatch(
            adapted,
            adapted.doorOverrides?.[door.id]?.start ?? door.start,
            adapted.doorOverrides?.[door.id]?.end ?? door.end
          )
        : adapted;
      const nextPlan = resolveFloorPlanStateInternal(lockedAdapted, { structuralOnly: true });
      if (!isCandidatePlanStructurallyValid(plan, nextPlan)) continue;
      const otherViolations = countOtherViolations(nextPlan);
      if (allowLocked || otherViolations === 0) {
        candidateCfgs.push({
          cfg: lockedAdapted,
          penalty: 10 + otherViolations * 1000 + (anchorSide === preferredAnchor ? 0 : 5),
        });
      }
    }
  }

  if (candidateCfgs.length > 0) {
    candidateCfgs.sort((a, b) => a.penalty - b.penalty);
    return candidateCfgs[0].cfg;
  }

  return null;
}

export interface EdgeResizeAdaptationPreview {
  canPropagate: boolean;
  moveAxis: 'x' | 'y';
  movedOldCoord: number;
  movedNewCoord: number;
  span: { min: number; max: number };
  adjacentRoomNames: string[];
  attachedDoorLabels: string[];
  lockConflicts: string[];
  oppositeLockConflicts: string[];
  recommendedAnchor: 'start' | 'end';
}

export function inspectEdgeResizeAdaptation(
  plan: ResolvedFloorPlanState,
  roomId: FloorPlanRoomId,
  edgeIdx: number,
  targetLengthM: number,
  anchor: 'start' | 'end',
  customization?: HouseFloorplanCustomization
): EdgeResizeAdaptationPreview {
  const empty: EdgeResizeAdaptationPreview = {
    canPropagate: false,
    moveAxis: 'x',
    movedOldCoord: 0,
    movedNewCoord: 0,
    span: { min: 0, max: 0 },
    adjacentRoomNames: [],
    attachedDoorLabels: [],
    lockConflicts: [],
    oppositeLockConflicts: [],
    recommendedAnchor: anchor,
  };
  const room = plan.rooms.find((r) => r.id === roomId);
  if (!room) return empty;
  const poly = ensureClockwisePolygon(room.polygon);
  const n = poly.length;
  if (edgeIdx < 0 || edgeIdx >= n) return empty;

  const a = poly[edgeIdx];
  const b = poly[(edgeIdx + 1) % n];
  const isH = Math.abs(a.y - b.y) < 0.015;
  const isV = Math.abs(a.x - b.x) < 0.015;
  if (!isH && !isV) return empty;

  const curLen = Math.hypot(b.x - a.x, b.y - a.y);
  const safeTarget = Math.max(0.2, round3(targetLengthM));
  const delta = round3(safeTarget - curLen);
  const moveAxis: 'x' | 'y' = isH ? 'x' : 'y';

  const getMain = (p: FloorPoint) => (moveAxis === 'x' ? p.x : p.y);
  const getCross = (p: FloorPoint) => (moveAxis === 'x' ? p.y : p.x);

  const inspectOneSide = (side: 'start' | 'end') => {
    const movedVertex = side === 'start' ? b : a;
    const adjOther = side === 'start' ? poly[(edgeIdx + 2) % n] : poly[(edgeIdx - 1 + n) % n];

    const vMain = getMain(movedVertex);
    const otherMain = getMain(adjOther);
    const vCross = getCross(movedVertex);
    const otherCross = getCross(adjOther);
    const isPerp = Math.abs(vMain - otherMain) < 0.025 && Math.abs(vCross - otherCross) > 0.04;
    if (!isPerp) {
      return {
        canPropagate: false,
        movedOldCoord: vMain,
        movedNewCoord: vMain,
        span: { min: vCross, max: vCross },
        adjacentRoomNames: [] as string[],
        attachedDoorLabels: [] as string[],
        lockConflicts: [] as string[],
      };
    }

    const dirSign =
      side === 'start'
        ? Math.sign(getMain(b) - getMain(a)) || 1
        : Math.sign(getMain(a) - getMain(b)) || 1;
    const movedOldCoord = round3(vMain);
    const movedNewCoord = round3(vMain + dirSign * delta);
    const span = {
      min: round3(Math.min(vCross, otherCross)),
      max: round3(Math.max(vCross, otherCross)),
    };

    const adjRooms: string[] = [];
    if (!room.isOutdoor) {
      for (const other of plan.rooms) {
        if (other.id === room.id || other.isOutdoor) continue;
        const oPoly = ensureClockwisePolygon(other.polygon);
        const touchesSpan = oPoly.some((oa, oi) => {
          const ob = oPoly[(oi + 1) % oPoly.length];
          const oaMain = getMain(oa);
          const obMain = getMain(ob);
          if (Math.abs(oaMain - movedOldCoord) >= 0.025 || Math.abs(obMain - movedOldCoord) >= 0.025) {
            return false;
          }
          const oMin = Math.min(getCross(oa), getCross(ob));
          const oMax = Math.max(getCross(oa), getCross(ob));
          return Math.min(oMax, span.max) - Math.max(oMin, span.min) > 0.04;
        });
        if (touchesSpan) adjRooms.push(other.shortName);
      }
    }

    const doorOrient = moveAxis === 'x' ? 'v' : 'h';
    const attachedDoors = plan.doors
      .filter(
        (d) =>
          d.orientation === doorOrient &&
          Math.abs(d.pos - movedOldCoord) < 0.025 &&
          Math.min(d.end, span.max) - Math.max(d.start, span.min) > 0.05
      )
      .map((d) => d.label || d.id);

    let lockConflicts: string[] = [];
    if (customization && Math.abs(delta) >= 0.0005) {
      const nextCfg = !room.isOutdoor
        ? resizeRoomEdgeWithPropagation(customization, plan, {
            roomId: room.id,
            edgeIndex: edgeIdx,
            targetLengthM: safeTarget,
            anchor: side,
            syncTouchingWalls: true,
          })
        : {
            ...customization,
            roomOverrides: {
              ...customization.roomOverrides,
              [room.id]: {
                ...customization.roomOverrides[room.id],
                polygon: resizePolygonEdgeLength(room.polygon, edgeIdx, safeTarget, side),
                rects: undefined,
              },
            },
          };
      if (!nextCfg) {
        lockConflicts = findLocksAlongBoundaryLine(
          plan,
          moveAxis,
          movedOldCoord,
          span.min,
          span.max
        );
        if (lockConflicts.length === 0) lockConflicts = ['Catena vincolata'];
      } else {
        const nextPlan = resolveFloorPlanStateInternal(nextCfg, { structuralOnly: true });
        if (!isCandidatePlanStructurallyValid(plan, nextPlan)) {
          lockConflicts = ['Geometria non valida'];
        } else {
          lockConflicts = findLockedMeasureViolations(plan, nextPlan);
        }
      }
    } else if (!customization) {
      lockConflicts = findLocksAlongBoundaryLine(
        plan,
        moveAxis,
        movedOldCoord,
        span.min,
        span.max
      );
    }

    return {
      canPropagate: !room.isOutdoor && (adjRooms.length > 0 || attachedDoors.length > 0),
      movedOldCoord,
      movedNewCoord,
      span,
      adjacentRoomNames: Array.from(new Set(adjRooms)),
      attachedDoorLabels: Array.from(new Set(attachedDoors)),
      lockConflicts: Array.from(new Set(lockConflicts)),
    };
  };

  const active = inspectOneSide(anchor);
  const opposite = inspectOneSide(anchor === 'start' ? 'end' : 'start');
  const recommendedAnchor: 'start' | 'end' =
    active.lockConflicts.length > 0 && opposite.lockConflicts.length === 0
      ? anchor === 'start'
        ? 'end'
        : 'start'
      : anchor;

  return {
    canPropagate: active.canPropagate,
    moveAxis,
    movedOldCoord: active.movedOldCoord,
    movedNewCoord: active.movedNewCoord,
    span: active.span,
    adjacentRoomNames: active.adjacentRoomNames,
    attachedDoorLabels: active.attachedDoorLabels,
    lockConflicts: active.lockConflicts,
    oppositeLockConflicts: opposite.lockConflicts,
    recommendedAnchor,
  };
}

export interface ExtendedRoomDoorInfo {
  door: FloorDoorway;
  side: 'before' | 'after';
  curSpallaM: number;
  oppSpallaM: number;
  doorMovesWhenAnchorStart: boolean;
}

export function findExtendedRoomDoorForWall(
  wall: ResolvedWallSegment,
  doors: FloorDoorway[],
  rooms: readonly ResolvedFloorPlanRoom[],
  activeRoom?: ResolvedFloorPlanRoom | null,
  activeEdgeIndex?: number | null,
  walls?: FloorWallSegment[],
  planThickness?: WallThicknessConfig
): ExtendedRoomDoorInfo | null {
  if (!activeRoom || activeEdgeIndex === null || activeEdgeIndex === undefined) return null;
  if (activeRoom.isOutdoor) return null;
  if (wall.orientation !== 'h' && wall.orientation !== 'v') return null;

  const rawMatch = findAdjacentDoorSpallaForWall(wall, doors, rooms, activeRoom.id);
  if (!rawMatch || !isDoorOnRoomBoundary(rawMatch.door, activeRoom)) return null;

  const poly = ensureClockwisePolygon(activeRoom.polygon);
  if (activeEdgeIndex < 0 || activeEdgeIndex >= poly.length) return null;
  const a = poly[activeEdgeIndex];
  const b = poly[(activeEdgeIndex + 1) % poly.length];
  const coordA = wall.orientation === 'h' ? a.x : a.y;
  const coordB = wall.orientation === 'h' ? b.x : b.y;
  const edgeForward = coordB >= coordA;
  const doorMovesWhenAnchorStart =
    rawMatch.side === 'before' ? edgeForward : !edgeForward;

  const bounds = getDoorWallBounds(rawMatch.door, [...rooms], walls, planThickness);
  const curSpallaM = Math.max(
    0,
    round3(
      rawMatch.side === 'before'
        ? rawMatch.door.start - bounds.min
        : bounds.max - rawMatch.door.end
    )
  );
  const oppSpallaM = Math.max(
    0,
    round3(
      rawMatch.side === 'before'
        ? bounds.max - rawMatch.door.end
        : rawMatch.door.start - bounds.min
    )
  );

  return {
    door: rawMatch.door,
    side: rawMatch.side,
    curSpallaM,
    oppSpallaM,
    doorMovesWhenAnchorStart,
  };
}

export interface WallMeasureEditCandidateResult {
  nextCustomization: HouseFloorplanCustomization | null;
  mode: 'door_spalla' | 'door_slide' | 'edge_resize';
  door?: FloorDoorway;
  doorAnchorSide?: 'start' | 'end';
  newTotalDoorSpanM?: number;
  viewRoomId?: FloorPlanRoomId | null;
}

function collectWallExemptionSets(
  plan: ResolvedFloorPlanState,
  wall: ResolvedWallSegment,
  activeRoom?: ResolvedFloorPlanRoom | null,
  activeEdgeIndex?: number | null
) {
  const exemptWallIds = new Set<string>([wall.id]);
  const exemptEdgeKeys = new Set<string>();
  const exemptDoorIds = new Set<string>();

  if (activeRoom && activeEdgeIndex !== null && activeEdgeIndex !== undefined) {
    exemptEdgeKeys.add(`${activeRoom.id}:${activeEdgeIndex}`);
  }
  for (const rId of wall.roomIds) {
    const rm = plan.rooms.find((r) => r.id === rId);
    if (!rm) continue;
    const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
    if (ei !== null && doesWallMatchRoomEdgeForLock(wall, rm, ei)) {
      exemptEdgeKeys.add(`${rId}:${ei}`);
    }
  }
  return { exemptWallIds, exemptEdgeKeys, exemptDoorIds };
}

function evaluateWallEditCandidate(
  prevPlan: ResolvedFloorPlanState,
  candidateCfg: HouseFloorplanCustomization | null,
  wall: ResolvedWallSegment,
  targetVisibleM: number,
  measureRoomId: FloorPlanRoomId | undefined,
  exemptWallIds: Set<string>,
  exemptEdgeKeys: Set<string>,
  targetDoorSpallaKey?: string
): {
  validGeometry: boolean;
  matchesTarget: boolean;
  otherViolationCount: number;
  allViolations: string[];
  otherViolations: string[];
} {
  if (!candidateCfg) {
    return {
      validGeometry: false,
      matchesTarget: false,
      otherViolationCount: 999,
      allViolations: ['Geometria non valida'],
      otherViolations: ['Geometria non valida'],
    };
  }
  const nextPlan = resolveFloorPlanStateInternal(candidateCfg, { structuralOnly: true });
  if (!isCandidatePlanStructurallyValid(prevPlan, nextPlan)) {
    return {
      validGeometry: false,
      matchesTarget: false,
      otherViolationCount: 999,
      allViolations: ['Geometria non valida'],
      otherViolations: ['Geometria non valida'],
    };
  }

  const matched =
    nextPlan.walls.find((w) => w.id === wall.id) ||
    findMatchingResolvedWall(wall, nextPlan.walls);
  const nextVisM = matched ? getWallVisibleLengthM(matched, measureRoomId) : -1;
  const matchesTarget = Math.abs(nextVisM - targetVisibleM) < 0.0008;

  const allItems = findLockedMeasureViolationItems(prevPlan, nextPlan);
  const allViolations = allItems.map((it) => it.label);
  const otherItems = allItems.filter((it) => {
    if (it.kind === 'wall' && exemptWallIds.has(it.id)) return false;
    if (it.kind === 'edge' && exemptEdgeKeys.has(it.id)) return false;
    if (it.kind === 'door' && targetDoorSpallaKey && it.id === targetDoorSpallaKey && !it.lengthChanged) {
      return false;
    }
    return true;
  });

  // Also check explicit door spalla exemption when the door itself was the edited spalla
  const filteredOther = otherItems.filter((it) => {
    if (
      targetDoorSpallaKey &&
      it.kind === 'door' &&
      it.id === targetDoorSpallaKey
    ) {
      const pd = prevPlan.doors.find((d) => d.id === targetDoorSpallaKey);
      const nd = nextPlan.doors.find((d) => d.id === targetDoorSpallaKey);
      if (pd && nd) {
        const pW = round3(pd.end - pd.start);
        const nW = round3(nd.end - nd.start);
        return Math.abs(nW - pW) >= 0.0008;
      }
    }
    return true;
  });

  return {
    validGeometry: true,
    matchesTarget,
    otherViolationCount: filteredOther.length,
    allViolations,
    otherViolations: filteredOther.map((it) => it.label),
  };
}

export function buildWallMeasureEditCandidate(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  options: {
    wall: ResolvedWallSegment;
    targetVisibleCm: number;
    anchor: 'start' | 'end';
    displayRoomId?: FloorPlanRoomId | null;
    activeRoom?: ResolvedFloorPlanRoom | null;
    activeEdgeIndex?: number | null;
    lockedFields?: DoorLockedFields;
  }
): WallMeasureEditCandidateResult {
  const { wall, targetVisibleCm, anchor, displayRoomId, activeRoom, activeEdgeIndex, lockedFields } =
    options;
  const measureRoomId = displayRoomId ?? activeRoom?.id;
  const curVisM = getWallVisibleLengthM(wall, measureRoomId);
  const safeTargetM = round3(Math.max(0, targetVisibleCm) / 100);
  const deltaVisibleM = round3(safeTargetM - curVisM);
  const { exemptWallIds, exemptEdgeKeys } = collectWallExemptionSets(
    plan,
    wall,
    activeRoom,
    activeEdgeIndex
  );

  const adj = findAdjacentDoorSpallaForWall(wall, plan.doors, plan.rooms, activeRoom?.id);
  if (adj) {
    const bounds = getDoorWallBounds(
      adj.door,
      plan.rooms,
      plan.walls,
      plan,
      measureRoomId
    );
    const doorW = Math.max(0.3, round3(adj.door.end - adj.door.start));
    const curSpallaM = Math.max(
      0,
      round3(adj.side === 'before' ? adj.door.start - bounds.min : bounds.max - adj.door.end)
    );
    const oppSpallaM = Math.max(
      0,
      round3(adj.side === 'before' ? bounds.max - adj.door.end : adj.door.start - bounds.min)
    );
    const targetSpallaM = Math.max(0, round3(curSpallaM + deltaVisibleM));

    const candidates: WallMeasureEditCandidateResult[] = [];
    const oppSpallaField = adj.side === 'before' ? 'spallaAfter' : 'spallaBefore';
    const oppSpallaLocked = Boolean(adj.door.locked || isDoorFieldLocked(adj.door, oppSpallaField));

    // Candidate 1: Slide door inside fixed wall boundaries (only if opposite spalla absorbs -delta)
    if (
      !oppSpallaLocked &&
      ((adj.side === 'before' && anchor === 'start') || (adj.side === 'after' && anchor === 'end')) &&
      oppSpallaM - deltaVisibleM >= -0.001
    ) {
      const effOpp = Math.max(0, round3(oppSpallaM - deltaVisibleM));
      const spBefore = adj.side === 'before' ? targetSpallaM : effOpp;
      const spAfter = adj.side === 'after' ? targetSpallaM : effOpp;
      const cfg = applyDoorAndSpalleAdaptation(prevCustomization, plan, {
        doorId: adj.door.id,
        spallaBeforeM: spBefore,
        doorWidthM: doorW,
        spallaAfterM: spAfter,
        anchorSide: anchor,
        viewRoomId: measureRoomId,
        exemptWallIds,
        exemptEdgeKeys,
        ...(lockedFields ? { lockedFields } : {}),
      });
      if (cfg) {
        candidates.push({
          nextCustomization: cfg,
          mode: 'door_spalla',
          door: adj.door,
          doorAnchorSide: anchor,
          newTotalDoorSpanM: round3(spBefore + doorW + spAfter),
          viewRoomId: measureRoomId,
        });
      }
    }

    // Candidate 2: Keep opposite spalla & door width constant, propagate boundary shift via BFS
    const spBeforeKeepOpp = adj.side === 'before' ? targetSpallaM : oppSpallaM;
    const spAfterKeepOpp = adj.side === 'after' ? targetSpallaM : oppSpallaM;
    for (const moveCollinearWalls of [true, false]) {
      const cfg = applyDoorAndSpalleAdaptation(prevCustomization, plan, {
        doorId: adj.door.id,
        spallaBeforeM: spBeforeKeepOpp,
        doorWidthM: doorW,
        spallaAfterM: spAfterKeepOpp,
        anchorSide: anchor,
        viewRoomId: measureRoomId,
        moveCollinearWalls,
        exemptWallIds,
        exemptEdgeKeys,
        ...(lockedFields ? { lockedFields } : {}),
      });
      if (cfg) {
        candidates.push({
          nextCustomization: cfg,
          mode: 'door_spalla',
          door: adj.door,
          doorAnchorSide: anchor,
          newTotalDoorSpanM: round3(spBeforeKeepOpp + doorW + spAfterKeepOpp),
          viewRoomId: measureRoomId,
        });
      }
    }

    let best: WallMeasureEditCandidateResult | null = null;
    let bestScore = -Infinity;
    for (const cand of candidates) {
      const ev = evaluateWallEditCandidate(
        plan,
        cand.nextCustomization,
        wall,
        safeTargetM,
        measureRoomId,
        exemptWallIds,
        exemptEdgeKeys,
        adj.door.id
      );
      if (!ev.validGeometry) continue;
      const score =
        (ev.matchesTarget ? 1000 : 0) - ev.otherViolationCount * 100;
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    if (best) return best;
  }

  const extDoor = findExtendedRoomDoorForWall(
    wall,
    plan.doors,
    plan.rooms,
    activeRoom,
    activeEdgeIndex,
    plan.walls,
    plan
  );
  const anchorMovesDoor = extDoor
    ? anchor === 'start'
      ? extDoor.doorMovesWhenAnchorStart
      : !extDoor.doorMovesWhenAnchorStart
    : false;

  const candidates: WallMeasureEditCandidateResult[] = [];

  if (extDoor && anchorMovesDoor && extDoor.oppSpallaM - deltaVisibleM >= -0.001) {
    const doorW = Math.max(0.3, round3(extDoor.door.end - extDoor.door.start));
    const targetSpallaM = Math.max(0, round3(extDoor.curSpallaM + deltaVisibleM));
    const effOppSpallaM = Math.max(0, round3(extDoor.oppSpallaM - deltaVisibleM));
    const spBeforeM = extDoor.side === 'before' ? targetSpallaM : effOppSpallaM;
    const spAfterM = extDoor.side === 'after' ? targetSpallaM : effOppSpallaM;
    const doorAnchorSide: 'start' | 'end' = extDoor.side === 'before' ? 'start' : 'end';
    const nextCustomization = applyDoorAndSpalleAdaptation(prevCustomization, plan, {
      doorId: extDoor.door.id,
      spallaBeforeM: spBeforeM,
      doorWidthM: doorW,
      spallaAfterM: spAfterM,
      anchorSide: doorAnchorSide,
      exemptWallIds,
      exemptEdgeKeys,
    });
    if (nextCustomization) {
      candidates.push({
        nextCustomization,
        mode: 'door_slide',
        door: extDoor.door,
        doorAnchorSide,
        newTotalDoorSpanM: round3(spBeforeM + doorW + spAfterM),
      });
    }
  }

  const fallbackRoomEdges: { room: ResolvedFloorPlanRoom; edgeIndex: number }[] = [];
  const seenRoomEdge = new Set<string>();
  const pushRoomEdge = (rm: ResolvedFloorPlanRoom | null | undefined, ei: number | null | undefined) => {
    if (!rm || ei === null || ei === undefined) return;
    const key = `${rm.id}:${ei}`;
    if (seenRoomEdge.has(key)) return;
    seenRoomEdge.add(key);
    fallbackRoomEdges.push({ room: rm, edgeIndex: ei });
  };
  pushRoomEdge(activeRoom, activeEdgeIndex);
  if (measureRoomId) {
    const mr = plan.rooms.find((r) => r.id === measureRoomId);
    if (mr) pushRoomEdge(mr, findMatchingPolygonEdgeIndex(mr.polygon, wall));
  }
  for (const rId of wall.roomIds) {
    const rm = plan.rooms.find((r) => r.id === rId);
    if (rm && !rm.isOutdoor) {
      pushRoomEdge(rm, findMatchingPolygonEdgeIndex(rm.polygon, wall));
    }
  }

  for (const { room: candRoom, edgeIndex: candEdgeIdx } of fallbackRoomEdges) {
    const curEdgeLen = getPolygonEdgeNormal(candRoom.polygon, candEdgeIdx).length;
    const targetEdgeM = Math.max(0.2, round3(curEdgeLen + deltaVisibleM));
    const candExemptWalls = new Set(exemptWallIds);
    const candExemptEdges = new Set(exemptEdgeKeys);
    candExemptEdges.add(`${candRoom.id}:${candEdgeIdx}`);
    const nextCustomization = !candRoom.isOutdoor
      ? resizeRoomEdgeWithPropagation(prevCustomization, plan, {
          roomId: candRoom.id,
          edgeIndex: candEdgeIdx,
          targetLengthM: targetEdgeM,
          anchor,
          syncTouchingWalls: true,
          exemptWallIds: candExemptWalls,
          exemptEdgeKeys: candExemptEdges,
        })
      : {
          ...prevCustomization,
          roomOverrides: {
            ...prevCustomization.roomOverrides,
            [candRoom.id]: {
              ...prevCustomization.roomOverrides[candRoom.id],
              polygon: resizePolygonEdgeLength(
                candRoom.polygon,
                candEdgeIdx,
                targetEdgeM,
                anchor
              ),
              rects: undefined,
            },
          },
        };
    if (nextCustomization) {
      candidates.push({
        nextCustomization,
        mode: 'edge_resize',
      });
    }
  }

  let best: WallMeasureEditCandidateResult | null = null;
  let bestScore = -Infinity;
  for (const cand of candidates) {
    const ev = evaluateWallEditCandidate(
      plan,
      cand.nextCustomization,
      wall,
      safeTargetM,
      measureRoomId,
      exemptWallIds,
      exemptEdgeKeys
    );
    if (!ev.validGeometry) continue;
    const score = (ev.matchesTarget ? 1000 : 0) - ev.otherViolationCount * 100;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  if (best) return best;

  return {
    nextCustomization: null,
    mode: adj ? 'door_spalla' : 'edge_resize',
    ...(adj ? { door: adj.door, doorAnchorSide: anchor, viewRoomId: measureRoomId } : {}),
  };
}

export function inspectWallMeasureEdit(
  plan: ResolvedFloorPlanState,
  customization: HouseFloorplanCustomization,
  options: {
    wall: ResolvedWallSegment;
    targetVisibleCm: number;
    anchor: 'start' | 'end';
    displayRoomId?: FloorPlanRoomId | null;
    activeRoom?: ResolvedFloorPlanRoom | null;
    activeEdgeIndex?: number | null;
  }
): {
  mode: 'door_spalla' | 'door_slide' | 'edge_resize';
  lockConflicts: string[];
  recommendedAnchor: 'start' | 'end';
} {
  const { wall, targetVisibleCm, anchor, displayRoomId, activeRoom, activeEdgeIndex } = options;
  const measureRoomId = displayRoomId ?? activeRoom?.id;
  const curVisM = getWallVisibleLengthM(wall, measureRoomId);
  const safeTargetM = round3(Math.max(0, targetVisibleCm) / 100);
  const deltaM = round3(safeTargetM - curVisM);
  const { exemptWallIds, exemptEdgeKeys } = collectWallExemptionSets(
    plan,
    wall,
    activeRoom,
    activeEdgeIndex
  );
  const adj = findAdjacentDoorSpallaForWall(wall, plan.doors, plan.rooms, activeRoom?.id);
  const resolvedFallbackRoom: ResolvedFloorPlanRoom | null =
    activeRoom ||
    (measureRoomId ? plan.rooms.find((r) => r.id === measureRoomId) || null : null) ||
    plan.rooms.find((r) => wall.roomIds.includes(r.id) && !r.isOutdoor) ||
    null;
  const resolvedFallbackEdgeIdx =
    activeEdgeIndex !== null && activeEdgeIndex !== undefined
      ? activeEdgeIndex
      : resolvedFallbackRoom
        ? findMatchingPolygonEdgeIndex(resolvedFallbackRoom.polygon, wall)
        : null;

  const inspectOneAnchor = (side: 'start' | 'end') => {
    const cand = buildWallMeasureEditCandidate(customization, plan, {
      wall,
      targetVisibleCm,
      anchor: side,
      displayRoomId,
      activeRoom: resolvedFallbackRoom,
      activeEdgeIndex: resolvedFallbackEdgeIdx,
    });
    const conflicts: string[] = [];

    if (Math.abs(deltaM) >= 0.0005) {
      if (!cand.nextCustomization) {
        // Gather helpful lock conflict labels when BFS hit a fixed anchor or locked loop
        if (cand.mode === 'door_spalla' && cand.door && cand.newTotalDoorSpanM !== undefined) {
          const p = inspectDoorWallAdaptation(
            plan,
            cand.door,
            cand.newTotalDoorSpanM,
            cand.doorAnchorSide || side,
            customization,
            cand.viewRoomId
          );
          for (const c of p.lockConflicts) {
            if (!conflicts.includes(c)) conflicts.push(c);
          }
        } else if (
          resolvedFallbackRoom &&
          resolvedFallbackEdgeIdx !== null &&
          resolvedFallbackEdgeIdx !== undefined &&
          !resolvedFallbackRoom.isOutdoor
        ) {
          const curEdgeLen = getPolygonEdgeNormal(
            resolvedFallbackRoom.polygon,
            resolvedFallbackEdgeIdx
          ).length;
          const targetEdgeM = Math.max(0.2, round3(curEdgeLen + deltaM));
          const p = inspectEdgeResizeAdaptation(
            plan,
            resolvedFallbackRoom.id,
            resolvedFallbackEdgeIdx,
            targetEdgeM,
            side,
            customization
          );
          for (const c of p.lockConflicts) {
            if (!conflicts.includes(c)) conflicts.push(c);
          }
        }
        if (conflicts.length === 0) {
          conflicts.push('Vincolo misure sicure');
        }
      } else {
        const ev = evaluateWallEditCandidate(
          plan,
          cand.nextCustomization,
          wall,
          safeTargetM,
          measureRoomId,
          exemptWallIds,
          exemptEdgeKeys,
          adj?.door.id
        );
        if (!ev.validGeometry || !ev.matchesTarget) {
          conflicts.push('Geometria vincolata');
        }
        for (const v of ev.otherViolations) {
          if (!conflicts.includes(v)) conflicts.push(v);
        }
      }
    }
    return { mode: cand.mode, conflicts };
  };

  const active = inspectOneAnchor(anchor);
  const oppSide: 'start' | 'end' = anchor === 'start' ? 'end' : 'start';
  const opposite = inspectOneAnchor(oppSide);
  const recommendedAnchor: 'start' | 'end' =
    active.conflicts.length > 0 && opposite.conflicts.length === 0 ? oppSide : anchor;

  return {
    mode: active.mode,
    lockConflicts: active.conflicts,
    recommendedAnchor,
  };
}

export function resizeRoomEdgeWithPropagation(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  options: {
    roomId: FloorPlanRoomId;
    edgeIndex: number;
    targetLengthM: number;
    anchor: 'start' | 'end';
    syncTouchingWalls?: boolean;
    exemptWallIds?: Set<string>;
    exemptEdgeKeys?: Set<string>;
  }
): HouseFloorplanCustomization | null {
  const room = plan.rooms.find((r) => r.id === options.roomId);
  if (!room) return null;
  const poly = ensureClockwisePolygon(room.polygon);
  const n = poly.length;
  if (options.edgeIndex < 0 || options.edgeIndex >= n) return null;

  const a = poly[options.edgeIndex];
  const b = poly[(options.edgeIndex + 1) % n];
  const isH = Math.abs(a.y - b.y) < 0.015;
  const isV = Math.abs(a.x - b.x) < 0.015;
  const curLen = Math.hypot(b.x - a.x, b.y - a.y);
  const safeTarget = Math.max(0.2, round3(options.targetLengthM));
  const delta = round3(safeTarget - curLen);

  // Use orthogonal rigid-chain BFS propagation when syncTouchingWalls is active on an orthogonal indoor edge
  if (options.syncTouchingWalls !== false && !room.isOutdoor && (isH || isV)) {
    if (Math.abs(delta) < 0.0005) return prevCustomization;

    const moveAxis: 'x' | 'y' = isH ? 'x' : 'y';
    const getMain = (p: FloorPoint) => (moveAxis === 'x' ? p.x : p.y);
    const getCross = (p: FloorPoint) => (moveAxis === 'x' ? p.y : p.x);
    const movedVertex = options.anchor === 'start' ? b : a;
    const fixedVertex = options.anchor === 'start' ? a : b;
    const adjOther =
      options.anchor === 'start'
        ? poly[(options.edgeIndex + 2) % n]
        : poly[(options.edgeIndex - 1 + n) % n];

    const vMain = getMain(movedVertex);
    const otherMain = getMain(adjOther);
    const vCross = getCross(movedVertex);
    const otherCross = getCross(adjOther);
    const isAdjPerp = Math.abs(vMain - otherMain) < 0.025 && Math.abs(vCross - otherCross) > 0.04;
    const isAdjCollinear = Math.abs(vCross - otherCross) < 0.025;

    if (isAdjPerp) {
      const dirSign =
        options.anchor === 'start'
          ? Math.sign(getMain(b) - getMain(a)) || 1
          : Math.sign(getMain(a) - getMain(b)) || 1;
      const signedShift = round3(dirSign * delta);
      const movedOldCoord = round3(vMain);
      const fixedCoord = round3(getMain(fixedVertex));
      const spanMin = round3(Math.min(vCross, otherCross));
      const spanMax = round3(Math.max(vCross, otherCross));

      const exemptEdgeKeys = new Set(options.exemptEdgeKeys || []);
      exemptEdgeKeys.add(`${room.id}:${options.edgeIndex}`);

      const propagated = propagateAxisBoundaryShift(
        prevCustomization,
        plan,
        moveAxis,
        signedShift,
        [{ coord: movedOldCoord, min: spanMin, max: spanMax }],
        {
          fixedCoords: [fixedCoord],
          exemptWallIds: options.exemptWallIds,
          exemptEdgeKeys,
        }
      );
      if (propagated) return propagated;
      return null;
    } else if (isAdjCollinear) {
      const updatedPoly = resizePolygonEdgeLength(
        poly,
        options.edgeIndex,
        safeTarget,
        options.anchor
      );
      if (
        updatedPoly.length >= 3 &&
        computePolygonArea(updatedPoly) >= 0.15 &&
        !hasPolygonSelfIntersection(updatedPoly)
      ) {
        return sanitizeFloorplanCustomization({
          ...prevCustomization,
          roomOverrides: {
            ...prevCustomization.roomOverrides,
            [room.id]: {
              ...prevCustomization.roomOverrides[room.id],
              polygon: updatedPoly,
              rects: undefined,
            },
          },
        });
      }
      return null;
    }
  }

  const updatedTargetPoly = resizePolygonEdgeLength(
    poly,
    options.edgeIndex,
    safeTarget,
    options.anchor
  );
  if (
    updatedTargetPoly.length < 3 ||
    computePolygonArea(updatedTargetPoly) < 0.15 ||
    hasPolygonSelfIntersection(updatedTargetPoly)
  ) {
    return null;
  }

  return sanitizeFloorplanCustomization({
    ...prevCustomization,
    roomOverrides: {
      ...prevCustomization.roomOverrides,
      [room.id]: {
        ...prevCustomization.roomOverrides[room.id],
        polygon: updatedTargetPoly,
        rects: undefined,
      },
    },
  });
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
        (Math.abs(pair.eff!.start - pair.orig.start) >= 0.0005 ||
          Math.abs(pair.eff!.end - pair.orig.end) >= 0.0005)
    );

  if (changedDoors.length === 0) {
    return staticWalls.map((w) => ({ ...w, roomIds: [...w.roomIds] }));
  }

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
        x1: round3(forward ? s1 : s2),
        x2: round3(forward ? s2 : s1),
      });
    } else {
      const forward = w.y1 <= w.y2;
      out.push({
        ...w,
        y1: round3(forward ? s1 : s2),
        y2: round3(forward ? s2 : s1),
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
    // Skip tiny <= 0.14m wall-thickness offset jogs when the static blueprint has no wall on that step
    if (len <= 0.14) {
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const ux0 = dx / len;
      const uy0 = dy / len;
      const hasStaticOnStep = FLOORPLAN_WALLS.some((sw) => {
        if (sw.kind === 'parapet') return false;
        const sdx = sw.x2 - sw.x1;
        const sdy = sw.y2 - sw.y1;
        const slen = Math.hypot(sdx, sdy);
        if (slen < 0.04) return false;
        const cross = Math.abs((sdx * uy0 - sdy * ux0) / slen);
        if (cross > 0.15) return false;
        const perp = Math.abs((sw.x1 - midX) * -uy0 + (sw.y1 - midY) * ux0);
        if (perp > 0.05) return false;
        const t1 = (sw.x1 - a.x) * ux0 + (sw.y1 - a.y) * uy0;
        const t2 = (sw.x2 - a.x) * ux0 + (sw.y2 - a.y) * uy0;
        const ov = Math.min(len, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2));
        return ov > 0.04;
      });
      if (!hasStaticOnStep) continue;
    }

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
      const doorLen = Math.max(0.3, Math.abs(tB - tA));
      if (e - s > Math.min(0.25, Math.max(0.05, doorLen * 0.45))) {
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
      const x1 = round3(a.x + ux * sp.start);
      const y1 = round3(a.y + uy * sp.start);
      const x2 = round3(a.x + ux * sp.end);
      const y2 = round3(a.y + uy * sp.end);
      const segLen = Math.hypot(x2 - x1, y2 - y1);
      const sampleFracs = [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92];
      const samplePoints = [
        ...sampleFracs.map((f) => ({
          x: x1 + (x2 - x1) * f + nx * 0.15,
          y: y1 + (y2 - y1) * f + ny * 0.15,
        })),
        ...(segLen > 0.06
          ? [
              {
                x: x1 + ux * Math.min(0.12, segLen * 0.3) + nx * 0.15,
                y: y1 + uy * Math.min(0.12, segLen * 0.3) + ny * 0.15,
              },
              {
                x: x1 + ux * Math.max(segLen - 0.12, segLen * 0.7) + nx * 0.15,
                y: y1 + uy * Math.max(segLen - 0.12, segLen * 0.7) + ny * 0.15,
              },
            ]
          : []),
      ];
      const adjacentRooms = otherInteriorRooms.filter((other) =>
        samplePoints.some((pt) => isPointInPolygon(pt.x, pt.y, other.polygon))
      );
      const isExterior = adjacentRooms.length === 0;

      walls.push({
        id: `w_${room.id}_dyn_e${edgeIdx}_s${spIdx + 1}`,
        x1,
        y1,
        x2,
        y2,
        exterior: isExterior,
        kind: isExterior ? 'exterior' : 'interior',
        roomIds:
          adjacentRooms.length > 0
            ? [room.id, ...adjacentRooms.map((r) => r.id)]
            : [room.id],
        label: `Parete ${side} ${room.shortName}${solidSpans.length > 1 ? ` (${spIdx + 1})` : ''}`,
        polygonEdgeIndex: edgeIdx,
      });
    });
  }

  return walls;
}

function mergeOverlappingDynamicInteriorWalls(
  dynamicWalls: FloorWallSegment[],
  effectiveDoors: FloorDoorway[],
  staticWalls: FloorWallSegment[],
  keptStaticIds?: Set<string>,
  resolvedRooms: ResolvedFloorPlanRoom[] = []
): FloorWallSegment[] {
  const usedIds = new Set<string>(keptStaticIds || []);
  const diagWalls: FloorWallSegment[] = [];
  const orthoWalls: {
    wall: FloorWallSegment;
    orient: 'h' | 'v';
    lineCoord: number;
    sMin: number;
    sMax: number;
  }[] = [];

  for (const w of dynamicWalls) {
    const isH = Math.abs(w.y1 - w.y2) < 0.015;
    const isV = Math.abs(w.x1 - w.x2) < 0.015;
    if (!isH && !isV) {
      diagWalls.push(w);
      continue;
    }
    const orient: 'h' | 'v' = isH ? 'h' : 'v';
    const lineCoord = orient === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2;
    const sMin = orient === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
    const sMax = orient === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
    orthoWalls.push({ wall: w, orient, lineCoord: round3(lineCoord), sMin: round3(sMin), sMax: round3(sMax) });
  }

  const lineGroups: typeof orthoWalls[] = [];
  for (const item of orthoWalls) {
    const group = lineGroups.find(
      (g) => g[0].orient === item.orient && Math.abs(g[0].lineCoord - item.lineCoord) < 0.015
    );
    if (group) group.push(item);
    else lineGroups.push([item]);
  }

  const out: FloorWallSegment[] = [...diagWalls];

  for (const group of lineGroups) {
    const orient = group[0].orient;
    const lockedPreferred = group.find((g) => {
      const primRoom = resolvedRooms.find((r) => r.id === g.wall.roomIds[0]);
      return (
        primRoom &&
        typeof g.wall.polygonEdgeIndex === 'number' &&
        primRoom.lockedEdges.includes(g.wall.polygonEdgeIndex)
      );
    });
    const lineCoord = (lockedPreferred || group[0]).lineCoord;
    const rawCuts = group
      .flatMap((g) => [g.sMin, g.sMax])
      .sort((a, b) => a - b);
    const cuts: number[] = [];
    for (const c of rawCuts) {
      if (cuts.length === 0 || c - cuts[cuts.length - 1] >= 0.004) {
        cuts.push(c);
      }
    }

    for (let i = 0; i < cuts.length - 1; i++) {
      const t0 = cuts[i];
      const t1 = cuts[i + 1];
      if (t1 - t0 < 0.015) continue;

      const covering = group.filter(
        (g) => g.sMin <= t0 + 0.004 && g.sMax >= t1 - 0.004
      );
      if (covering.length === 0) continue;

      const primary = covering[0];
      const rawMergedRoomIds = Array.from(
        new Set(covering.flatMap((c) => c.wall.roomIds))
      );
      const spanFilteredRoomIds =
        resolvedRooms.length > 0
          ? rawMergedRoomIds.filter((rId) => {
              const rm = resolvedRooms.find((r) => r.id === rId);
              if (!rm) return false;
              const poly = ensureClockwisePolygon(rm.polygon);
              for (let ei = 0; ei < poly.length; ei++) {
                const a = poly[ei];
                const b = poly[(ei + 1) % poly.length];
                const eH = Math.abs(a.y - b.y) < 0.015;
                const eV = Math.abs(a.x - b.x) < 0.015;
                if ((orient === 'h' && !eH) || (orient === 'v' && !eV)) continue;
                const eCoord = orient === 'h' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
                if (Math.abs(eCoord - lineCoord) >= 0.025) continue;
                const eMin = orient === 'h' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
                const eMax = orient === 'h' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
                if (Math.min(eMax, t1) - Math.max(eMin, t0) > 0.02) {
                  return true;
                }
              }
              return false;
            })
          : rawMergedRoomIds;
      const mergedRoomIds =
        spanFilteredRoomIds.length > 0 ? spanFilteredRoomIds : rawMergedRoomIds;
      const isExactPrimary =
        covering.length === 1 &&
        Math.abs(primary.sMin - t0) < 0.004 &&
        Math.abs(primary.sMax - t1) < 0.004;

      const seg: FloorWallSegment = {
        ...primary.wall,
        id: isExactPrimary
          ? primary.wall.id
          : `w_dyn_${orient}_${Math.round(lineCoord * 1000)}_${Math.round(t0 * 1000)}_${Math.round(t1 * 1000)}`,
        x1: orient === 'h' ? round3(t0) : round3(lineCoord),
        y1: orient === 'h' ? round3(lineCoord) : round3(t0),
        x2: orient === 'h' ? round3(t1) : round3(lineCoord),
        y2: orient === 'h' ? round3(lineCoord) : round3(t1),
        exterior: mergedRoomIds.length <= 1 ? primary.wall.exterior : false,
        kind:
          mergedRoomIds.length <= 1
            ? primary.wall.kind
            : primary.wall.kind === 'parapet'
              ? 'parapet'
              : 'interior',
        roomIds: mergedRoomIds,
      };

      // Preserve canonical IDs and readable labels from adjacent doorways or matching static walls
      const adj =
        resolvedRooms.length > 0
          ? findAdjacentDoorSpallaForWall(
              {
                x1: seg.x1,
                y1: seg.y1,
                x2: seg.x2,
                y2: seg.y2,
                orientation: orient,
                roomIds: seg.roomIds,
              },
              effectiveDoors,
              resolvedRooms
            )
          : findAdjacentDoorForWall(
              { x1: seg.x1, y1: seg.y1, x2: seg.x2, y2: seg.y2, orientation: orient },
              effectiveDoors
            );
      let assignedCanonical = false;
      if (adj) {
        const sideLabel =
          orient === 'h'
            ? adj.side === 'before'
              ? 'Spalla sx'
              : 'Spalla dx'
            : adj.side === 'before'
              ? 'Spalla nord'
              : 'Spalla sud';
        const staticSpalla = staticWalls.find((sw) => {
          if (usedIds.has(sw.id)) return false;
          const swIsH = Math.abs(sw.y1 - sw.y2) < 0.02;
          const swIsV = Math.abs(sw.x1 - sw.x2) < 0.02;
          if ((orient === 'h' && !swIsH) || (orient === 'v' && !swIsV)) return false;
          const swPos = orient === 'h' ? (sw.y1 + sw.y2) / 2 : (sw.x1 + sw.x2) / 2;
          if (Math.abs(swPos - lineCoord) > 0.25) return false;
          if (!sw.roomIds.some((id) => mergedRoomIds.includes(id))) return false;
          const defDoor = getDefaultDoorway(adj.door.id);
          if (!defDoor) return false;
          const swMin = orient === 'h' ? Math.min(sw.x1, sw.x2) : Math.min(sw.y1, sw.y2);
          const swMax = orient === 'h' ? Math.max(sw.x1, sw.x2) : Math.max(sw.y1, sw.y2);
          return adj.side === 'before'
            ? Math.abs(swMax - defDoor.start) < 0.06
            : Math.abs(swMin - defDoor.end) < 0.06;
        });
        if (staticSpalla) {
          seg.id = staticSpalla.id;
          usedIds.add(staticSpalla.id);
          assignedCanonical = true;
        }
        seg.label =
          staticSpalla?.label ||
          `${sideLabel} ${(adj.door.label || 'porta').replace(/^Porta\s+/i, 'porta ')}`;
      } else {
        let bestStatic: FloorWallSegment | null = null;
        let bestScore = -1;
        for (const sw of staticWalls) {
          if (usedIds.has(sw.id)) continue;
          const swIsH = Math.abs(sw.y1 - sw.y2) < 0.02;
          const swIsV = Math.abs(sw.x1 - sw.x2) < 0.02;
          if ((orient === 'h' && !swIsH) || (orient === 'v' && !swIsV)) continue;
          const swPos = orient === 'h' ? (sw.y1 + sw.y2) / 2 : (sw.x1 + sw.x2) / 2;
          const exactRoomSetMatch =
            sw.roomIds.length === mergedRoomIds.length &&
            sw.roomIds.every((id) => mergedRoomIds.includes(id));
          const maxShift = exactRoomSetMatch ? 2.5 : 0.25;
          const posDist = Math.abs(swPos - lineCoord);
          if (posDist > maxShift) continue;
          const swMin = orient === 'h' ? Math.min(sw.x1, sw.x2) : Math.min(sw.y1, sw.y2);
          const swMax = orient === 'h' ? Math.max(sw.x1, sw.x2) : Math.max(sw.y1, sw.y2);
          const ov = Math.min(swMax, t1) - Math.max(swMin, t0);
          if (ov < 0.06 && !(exactRoomSetMatch && ov > 0.01)) continue;
          const sharedRooms = sw.roomIds.filter((id) => mergedRoomIds.includes(id)).length;
          if (sharedRooms < Math.min(2, mergedRoomIds.length)) continue;
          const posBonus = posDist < 0.03 ? 25 : 0;
          const score = sharedRooms * 10 + posBonus + ov - posDist * 0.5;
          if (score > bestScore) {
            bestScore = score;
            bestStatic = sw;
          }
        }
        if (bestStatic) {
          seg.id = bestStatic.id;
          usedIds.add(bestStatic.id);
          assignedCanonical = true;
          if (bestStatic.label) {
            seg.label = bestStatic.label;
          }
        }
      }

      if (!assignedCanonical && usedIds.has(seg.id)) {
        seg.id = `w_dyn_${orient}_${Math.round(lineCoord * 1000)}_${Math.round(t0 * 1000)}_${Math.round(t1 * 1000)}_${out.length}`;
      }
      usedIds.add(seg.id);
      out.push(seg);
    }
  }

  return out;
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
        x1: isH ? round3(sp.start) : w.x1,
        y1: isH ? w.y1 : round3(sp.start),
        x2: isH ? round3(sp.end) : w.x2,
        y2: isH ? w.y2 : round3(sp.end),
      });
    });
  }

  return out;
}

function mergeContinuousCollinearWalls(
  rawWalls: FloorWallSegment[],
  doors: FloorDoorway[],
  lockedWallIds: string[],
  rooms: ResolvedFloorPlanRoom[] = []
): FloorWallSegment[] {
  const lockedSet = new Set(lockedWallIds);
  const diagOrParapet: FloorWallSegment[] = [];
  const ortho: {
    wall: FloorWallSegment;
    orient: 'h' | 'v';
    lineCoord: number;
    sMin: number;
    sMax: number;
  }[] = [];

  for (const w of rawWalls) {
    if (w.kind === 'parapet') {
      diagOrParapet.push(w);
      continue;
    }
    const isH = Math.abs(w.y1 - w.y2) < 0.015;
    const isV = Math.abs(w.x1 - w.x2) < 0.015;
    if (!isH && !isV) {
      diagOrParapet.push(w);
      continue;
    }
    const orient: 'h' | 'v' = isH ? 'h' : 'v';
    const lineCoord = round3(orient === 'h' ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2);
    const sMin = round3(orient === 'h' ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2));
    const sMax = round3(orient === 'h' ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2));
    ortho.push({ wall: w, orient, lineCoord, sMin, sMax });
  }

  const lineGroups: (typeof ortho)[] = [];
  for (const item of ortho) {
    const grp = lineGroups.find(
      (g) => g[0].orient === item.orient && Math.abs(g[0].lineCoord - item.lineCoord) < 0.018
    );
    if (grp) grp.push(item);
    else lineGroups.push([item]);
  }

  const isDoorSpalla = (seg: FloorWallSegment, orient: 'h' | 'v') =>
    Boolean(
      findAdjacentDoorForWall(
        { x1: seg.x1, y1: seg.y1, x2: seg.x2, y2: seg.y2, orientation: orient },
        doors
      )
    );

  const hasPerpWallAt = (orient: 'h' | 'v', lineCoord: number, splitCoord: number) =>
    ortho.some((other) => {
      if (other.orient === orient) return false;
      if (Math.abs(other.lineCoord - splitCoord) >= 0.04) return false;
      return other.sMin <= lineCoord + 0.12 && other.sMax >= lineCoord - 0.12;
    }) ||
    rooms.some((rm) => {
      if (rm.isOutdoor) return false;
      const poly = ensureClockwisePolygon(rm.polygon);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const isPerpEdge =
          orient === 'v' ? Math.abs(a.y - b.y) < 0.015 : Math.abs(a.x - b.x) < 0.015;
        if (!isPerpEdge) continue;
        const eCoord = orient === 'v' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
        if (Math.abs(eCoord - splitCoord) >= 0.025) continue;
        const eMin = orient === 'v' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
        const eMax = orient === 'v' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
        if (eMin <= lineCoord + 0.03 && eMax >= lineCoord - 0.03 && eMax - eMin > 0.05) {
          return true;
        }
      }
      return false;
    });

  const out: FloorWallSegment[] = [...diagOrParapet];
  for (const grp of lineGroups) {
    grp.sort((a, b) => a.sMin - b.sMin || a.sMax - b.sMax);
    const merged: typeof grp = [];

    for (const cur of grp) {
      const prev = merged[merged.length - 1];
      if (!prev) {
        merged.push({ ...cur });
        continue;
      }

      const isDynWallId = (id: string) =>
        id.startsWith('w_dyn_') ||
        /^w_[a-z0-9_]+_dyn_/.test(id) ||
        id.includes('_uncust_') ||
        id.includes('_clip');
      const touching = Math.abs(cur.sMin - prev.sMax) < 0.015;

      // Do not merge a short door spalla across a perpendicular room divider into another room's wall,
      // unless the static blueprint or a continuous indoor room polygon edge on one side spans that split.
      const staticWallSpansSplit = FLOORPLAN_WALLS.some((sw) => {
        if (sw.kind === 'parapet') return false;
        const swH = Math.abs(sw.y1 - sw.y2) < 0.015;
        const swV = Math.abs(sw.x1 - sw.x2) < 0.015;
        if (prev.orient === 'h' && !swH) return false;
        if (prev.orient === 'v' && !swV) return false;
        if (Boolean(sw.exterior) !== Boolean(prev.wall.exterior)) return false;
        const swCoord = prev.orient === 'h' ? (sw.y1 + sw.y2) / 2 : (sw.x1 + sw.x2) / 2;
        const isTranslatedCanonical = sw.id === prev.wall.id || sw.id === cur.wall.id;
        if (!isTranslatedCanonical && Math.abs(swCoord - prev.lineCoord) >= 0.025) return false;
        const swMin = prev.orient === 'h' ? Math.min(sw.x1, sw.x2) : Math.min(sw.y1, sw.y2);
        const swMax = prev.orient === 'h' ? Math.max(sw.x1, sw.x2) : Math.max(sw.y1, sw.y2);
        return swMin < prev.sMax - 0.02 && swMax > prev.sMax + 0.02;
      });

      const continuousRoomFaceSpansSplit = rooms.some((rm) => {
        if (rm.isOutdoor) return false;
        if (!prev.wall.roomIds.includes(rm.id) || !cur.wall.roomIds.includes(rm.id)) return false;
        const poly = ensureClockwisePolygon(rm.polygon);
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i];
          const b = poly[(i + 1) % poly.length];
          const edgeH = Math.abs(a.y - b.y) < 0.015;
          const edgeV = Math.abs(a.x - b.x) < 0.015;
          if ((prev.orient === 'h' && !edgeH) || (prev.orient === 'v' && !edgeV)) continue;
          const edgeCoord = prev.orient === 'h' ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
          if (Math.abs(edgeCoord - prev.lineCoord) >= 0.025) continue;
          const eMin = prev.orient === 'h' ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
          const eMax = prev.orient === 'h' ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
          if (eMin < prev.sMax - 0.02 && eMax > prev.sMax + 0.02) return true;
        }
        return false;
      });

      const allowContinuousMerge = staticWallSpansSplit || continuousRoomFaceSpansSplit;

      const lockCompatible =
        lockedSet.has(prev.wall.id) === lockedSet.has(cur.wall.id) ||
        (allowContinuousMerge && (isDynWallId(prev.wall.id) || isDynWallId(cur.wall.id)));
      const sameClass =
        prev.wall.kind === cur.wall.kind &&
        Boolean(prev.wall.exterior) === Boolean(cur.wall.exterior) &&
        lockCompatible;
      const sharedRooms = prev.wall.roomIds.some((r) => cur.wall.roomIds.includes(r));

      const hasPerpDivider = hasPerpWallAt(prev.orient, prev.lineCoord, prev.sMax);
      const spallaSeparatedByPerp =
        hasPerpDivider &&
        prev.wall.roomIds.join(',') !== cur.wall.roomIds.join(',') &&
        (isDoorSpalla(prev.wall, prev.orient) ||
          isDoorSpalla(cur.wall, cur.orient) ||
          lockedSet.has(prev.wall.id) !== lockedSet.has(cur.wall.id));

      if (touching && sameClass && sharedRooms && !spallaSeparatedByPerp) {
        const nextMax = Math.max(prev.sMax, cur.sMax);
        const curIsStaticLocked = lockedSet.has(cur.wall.id) && !isDynWallId(cur.wall.id);
        const prevIsStaticLocked = lockedSet.has(prev.wall.id) && !isDynWallId(prev.wall.id);
        const keepCurMeta = curIsStaticLocked
          ? true
          : prevIsStaticLocked
            ? false
            : (!isDynWallId(cur.wall.id) && isDynWallId(prev.wall.id)) ||
              ((isDynWallId(cur.wall.id) === isDynWallId(prev.wall.id)) &&
                cur.sMax - cur.sMin > prev.sMax - prev.sMin);
        const baseWall = keepCurMeta ? cur.wall : prev.wall;
        const mergedRooms = Array.from(new Set([...prev.wall.roomIds, ...cur.wall.roomIds]));
        prev.sMax = nextMax;
        prev.wall = {
          ...baseWall,
          x1: prev.orient === 'h' ? round3(prev.sMin) : round3(prev.lineCoord),
          y1: prev.orient === 'h' ? round3(prev.lineCoord) : round3(prev.sMin),
          x2: prev.orient === 'h' ? round3(nextMax) : round3(prev.lineCoord),
          y2: prev.orient === 'h' ? round3(prev.lineCoord) : round3(nextMax),
          roomIds: mergedRooms,
        };
      } else {
        merged.push({ ...cur });
      }
    }

    for (const item of merged) {
      out.push(item.wall);
    }
  }

  return out;
}

function trimTJunctionWalls(
  walls: FloorWallSegment[],
  thicknessConfig?: WallThicknessConfig
): FloorWallSegment[] {
  const intHalf =
    (typeof thicknessConfig?.interiorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.interiorWallThicknessM)
      ? thicknessConfig.interiorWallThicknessM
      : INTERIOR_WALL_THICKNESS_M) / 2;
  const extHalf =
    (typeof thicknessConfig?.exteriorWallThicknessM === 'number' &&
    Number.isFinite(thicknessConfig.exteriorWallThicknessM)
      ? thicknessConfig.exteriorWallThicknessM
      : EXTERIOR_WALL_THICKNESS_M) / 2;

  interface OrthoSpan {
    coord: number;
    min: number;
    max: number;
    exterior: boolean;
  }
  const hSpans: OrthoSpan[] = [];
  const vSpans: OrthoSpan[] = [];

  for (const w of walls) {
    if (w.kind === 'parapet') continue;
    const isH = Math.abs(w.y1 - w.y2) < 0.015;
    const isV = Math.abs(w.x1 - w.x2) < 0.015;
    if (isH) {
      hSpans.push({
        coord: round3((w.y1 + w.y2) / 2),
        min: round3(Math.min(w.x1, w.x2)),
        max: round3(Math.max(w.x1, w.x2)),
        exterior: Boolean(w.exterior),
      });
    } else if (isV) {
      vSpans.push({
        coord: round3((w.x1 + w.x2) / 2),
        min: round3(Math.min(w.y1, w.y2)),
        max: round3(Math.max(w.y1, w.y2)),
        exterior: Boolean(w.exterior),
      });
    }
  }

  const mergeLineSpans = (raw: OrthoSpan[]) => {
    const groups: OrthoSpan[][] = [];
    for (const sp of raw) {
      const grp = groups.find((g) => Math.abs(g[0].coord - sp.coord) < 0.02);
      if (grp) grp.push(sp);
      else groups.push([sp]);
    }
    const merged: OrthoSpan[] = [];
    for (const grp of groups) {
      grp.sort((a, b) => a.min - b.min || a.max - b.max);
      for (const sp of grp) {
        const last = merged[merged.length - 1];
        if (
          !last ||
          Math.abs(last.coord - sp.coord) >= 0.02 ||
          sp.min - last.max > 0.025
        ) {
          merged.push({ ...sp });
        } else {
          last.max = Math.max(last.max, sp.max);
          last.exterior = last.exterior || sp.exterior;
        }
      }
    }
    return merged;
  };

  const mergedH = mergeLineSpans(hSpans);
  const mergedV = mergeLineSpans(vSpans);

  return walls.map((w) => {
    if (w.kind === 'parapet') return w;
    const isH = Math.abs(w.y1 - w.y2) < 0.015;
    const isV = Math.abs(w.x1 - w.x2) < 0.015;
    if (!isH && !isV) return w;

    const wCoord = round3(isH ? (w.y1 + w.y2) / 2 : (w.x1 + w.x2) / 2);
    let wMin = round3(isH ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2));
    let wMax = round3(isH ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2));
    const perpList = isH ? mergedV : mergedH;

    for (const p of perpList) {
      if (p.min >= wCoord - 0.025 || p.max <= wCoord + 0.025) continue;
      const pHalf = p.exterior ? extHalf : intHalf;
      if (Math.abs(wMin - p.coord) < 0.02 && wMax - (p.coord + pHalf) >= 0.01) {
        wMin = round3(p.coord + pHalf);
      }
      if (Math.abs(wMax - p.coord) < 0.02 && p.coord - pHalf - wMin >= 0.01) {
        wMax = round3(p.coord - pHalf);
      }
    }

    if (isH) {
      const forward = w.x1 <= w.x2;
      return {
        ...w,
        x1: round3(forward ? wMin : wMax),
        x2: round3(forward ? wMax : wMin),
      };
    }
    const forward = w.y1 <= w.y2;
    return {
      ...w,
      y1: round3(forward ? wMin : wMax),
      y2: round3(forward ? wMax : wMin),
    };
  });
}

export interface WallVisibleSpanResult {
  startOffsetM: number;
  endOffsetM: number;
  visibleLengthM: number;
  middleOcclusionM: number;
  visibleSubSpans: { startOffsetM: number; endOffsetM: number }[];
}

/**
 * Computes the portion of a wall segment that is VISIBLY exposed inside `room`
 * for an observer standing inside that room:
 * - Restricts to the sub-span bordering `room.polygon` (if shared by multiple rooms)
 * - Subtracts intersecting perpendicular walls protruding into `room` (90 deg inner corners / T-junctions)
 * - Extends across 270 deg reflex outer corners where no collinear wall/door continues
 */
export function computeWallVisibleSpanInRoom(
  wall: Pick<FloorWallSegment, 'id' | 'x1' | 'y1' | 'x2' | 'y2' | 'kind' | 'exterior' | 'roomIds'>,
  room: ResolvedFloorPlanRoom | null | undefined,
  allWalls: readonly Pick<FloorWallSegment, 'id' | 'x1' | 'y1' | 'x2' | 'y2' | 'kind' | 'exterior'>[],
  doors: readonly Pick<FloorDoorway, 'id' | 'orientation' | 'pos' | 'start' | 'end'>[] = [],
  thicknessConfig?: WallThicknessConfig
): WallVisibleSpanResult {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const len = round3(Math.hypot(dx, dy));
  if (wall.kind === 'parapet' || !room || len < 0.015) {
    return {
      startOffsetM: 0,
      endOffsetM: len,
      visibleLengthM: len,
      middleOcclusionM: 0,
      visibleSubSpans: len >= 0.01 ? [{ startOffsetM: 0, endOffsetM: len }] : [],
    };
  }

  const ux = dx / len;
  const uy = dy / len;
  const perpX = -uy;
  const perpY = ux;
  const hW = getWallThicknessM(wall, thicknessConfig) / 2;

  // Restrict [rMin, rMax] to the sub-span bordering room.polygon (when wall spans across rooms)
  let rMin = 0;
  let rMax = len;
  const poly = ensureClockwisePolygon(room.polygon);
  let clippedMin = Infinity;
  let clippedMax = -Infinity;
  let bestClipEdgeIdx: number | null = null;
  let bestClipOverlap = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const edx = b.x - a.x;
    const edy = b.y - a.y;
    const elen = Math.hypot(edx, edy);
    if (elen < 0.04) continue;
    const cross = Math.abs((edx * -uy + edy * ux) / elen);
    if (cross > 0.12) continue;
    const perpDistA = Math.abs((a.x - wall.x1) * -uy + (a.y - wall.y1) * ux);
    const perpDistB = Math.abs((b.x - wall.x1) * -uy + (b.y - wall.y1) * ux);
    if (perpDistA > 0.04 || perpDistB > 0.04) continue;
    const tA = (a.x - wall.x1) * ux + (a.y - wall.y1) * uy;
    const tB = (b.x - wall.x1) * ux + (b.y - wall.y1) * uy;
    const s = Math.max(0, Math.min(tA, tB));
    const e = Math.min(len, Math.max(tA, tB));
    if (e - s > 0.015) {
      clippedMin = Math.min(clippedMin, s);
      clippedMax = Math.max(clippedMax, e);
      if (e - s > bestClipOverlap) {
        bestClipOverlap = e - s;
        bestClipEdgeIdx = i;
      }
    }
  }
  const hasEdgeOverlap =
    Number.isFinite(clippedMin) && Number.isFinite(clippedMax) && clippedMax - clippedMin > 0.015;
  if (hasEdgeOverlap) {
    rMin = clippedMin;
    rMax = clippedMax;
  }

  // Determine unit inward normal pointing into `room`
  let inX = perpX;
  let inY = perpY;
  const matchedEdgeIdx = findMatchingPolygonEdgeIndex(room.polygon, wall);
  if (matchedEdgeIdx !== null) {
    const outN = getPolygonEdgeNormal(room.polygon, matchedEdgeIdx);
    inX = -outN.nx;
    inY = -outN.ny;
  } else if (bestClipEdgeIdx !== null) {
    const outN = getPolygonEdgeNormal(poly, bestClipEdgeIdx);
    inX = -outN.nx;
    inY = -outN.ny;
  } else {
    const probeMid = (rMin + rMax) / 2;
    const probeBaseX = wall.x1 + ux * probeMid;
    const probeBaseY = wall.y1 + uy * probeMid;
    let foundIn = false;
    for (const d of [0.12, 0.06, 0.2]) {
      const pPos = isPointInPolygon(probeBaseX + perpX * d, probeBaseY + perpY * d, room.polygon);
      const pNeg = isPointInPolygon(probeBaseX - perpX * d, probeBaseY - perpY * d, room.polygon);
      if (pPos && !pNeg) {
        inX = perpX;
        inY = perpY;
        foundIn = true;
        break;
      }
      if (pNeg && !pPos) {
        inX = -perpX;
        inY = -perpY;
        foundIn = true;
        break;
      }
    }
    if (!foundIn) {
      return {
        startOffsetM: 0,
        endOffsetM: 0,
        visibleLengthM: 0,
        middleOcclusionM: 0,
        visibleSubSpans: [],
      };
    }
  }

  const hasCollinearExtensionAt = (px: number, py: number, dirX: number, dirY: number): boolean => {
    for (const ow of allWalls) {
      if (ow.id === wall.id || ow.kind === 'parapet') continue;
      const odx = ow.x2 - ow.x1;
      const ody = ow.y2 - ow.y1;
      const olen = Math.hypot(odx, ody);
      if (olen < 0.015) continue;
      const oux = odx / olen;
      const ouy = ody / olen;
      if (Math.abs(oux * dirX + ouy * dirY) < 0.96) continue;
      const pDist = Math.abs(((ow.x1 + ow.x2) / 2 - px) * -dirY + ((ow.y1 + ow.y2) / 2 - py) * dirX);
      if (pDist > 0.03) continue;
      const t1 = (ow.x1 - px) * dirX + (ow.y1 - py) * dirY;
      const t2 = (ow.x2 - px) * dirX + (ow.y2 - py) * dirY;
      const tLo = Math.min(t1, t2);
      const tHi = Math.max(t1, t2);
      if (tLo <= 0.035 && tHi > 0.035) return true;
    }
    for (const d of doors) {
      const dx1 = d.orientation === 'h' ? d.start : d.pos;
      const dy1 = d.orientation === 'v' ? d.start : d.pos;
      const dx2 = d.orientation === 'h' ? d.end : d.pos;
      const dy2 = d.orientation === 'v' ? d.end : d.pos;
      const ddx = dx2 - dx1;
      const ddy = dy2 - dy1;
      const dlen = Math.hypot(ddx, ddy);
      if (dlen < 0.05) continue;
      const dux = ddx / dlen;
      const duy = ddy / dlen;
      if (Math.abs(dux * dirX + duy * dirY) < 0.96) continue;
      const pDist = Math.abs(((dx1 + dx2) / 2 - px) * -dirY + ((dy1 + dy2) / 2 - py) * dirX);
      if (pDist > 0.03) continue;
      const t1 = (dx1 - px) * dirX + (dy1 - py) * dirY;
      const t2 = (dx2 - px) * dirX + (dy2 - py) * dirY;
      const tLo = Math.min(t1, t2);
      const tHi = Math.max(t1, t2);
      if (tLo <= 0.035 && tHi > 0.035) return true;
    }
    return false;
  };

  let visStart = rMin;
  let visEnd = rMax;
  const middleOcclusions: { start: number; end: number }[] = [];

  const startPtX = wall.x1 + ux * rMin;
  const startPtY = wall.y1 + uy * rMin;
  const endPtX = wall.x1 + ux * rMax;
  const endPtY = wall.y1 + uy * rMax;
  const contStart = hasCollinearExtensionAt(startPtX, startPtY, -ux, -uy);
  const contEnd = hasCollinearExtensionAt(endPtX, endPtY, ux, uy);

  for (const ow of allWalls) {
    if (ow.id === wall.id || ow.kind === 'parapet') continue;
    const odx = ow.x2 - ow.x1;
    const ody = ow.y2 - ow.y1;
    const olen = Math.hypot(odx, ody);
    if (olen < 0.02) continue;
    const oux = odx / olen;
    const ouy = ody / olen;
    if (Math.abs(oux * ux + ouy * uy) > 0.25) continue;

    const hOw = getWallThicknessM(ow, thicknessConfig) / 2;
    const sOw = (((ow.x1 + ow.x2) / 2 - wall.x1) * ux + ((ow.y1 + ow.y2) / 2 - wall.y1) * uy);
    if (sOw < rMin - (hOw + 0.04) || sOw > rMax + (hOw + 0.04)) continue;

    const in1 = (ow.x1 - wall.x1) * inX + (ow.y1 - wall.y1) * inY;
    const in2 = (ow.x2 - wall.x1) * inX + (ow.y2 - wall.y1) * inY;
    const minIn = Math.min(in1, in2);
    const maxIn = Math.max(in1, in2);

    // Must touch or cross `wall`'s thickness band
    if (minIn > hW + 0.04 || maxIn < -(hOw + 0.04)) continue;

    if (maxIn > 0.04) {
      // Wall protrudes INTO the room in front of wall's interior face (90 deg concave corner or interior T-junction)
      if (Math.abs(sOw - rMin) <= hOw + 0.04) {
        visStart = Math.max(visStart, sOw + hOw);
      } else if (Math.abs(sOw - rMax) <= hOw + 0.04) {
        visEnd = Math.min(visEnd, sOw - hOw);
      } else if (sOw > rMin + hOw + 0.04 && sOw < rMax - hOw - 0.04) {
        middleOcclusions.push({ start: sOw - hOw, end: sOw + hOw });
      }
    } else if (minIn < -0.04) {
      // Wall turns away behind `wall`'s line -> check for 270 deg reflex outer corner
      if (Math.abs(sOw - rMin) <= hOw + 0.04 && !contStart) {
        const probeX = startPtX + inX * (hW + 0.08) - ux * (hOw + 0.08);
        const probeY = startPtY + inY * (hW + 0.08) - uy * (hOw + 0.08);
        if (isPointInPolygon(probeX, probeY, poly)) {
          visStart = Math.min(visStart, sOw - hOw);
        }
      } else if (Math.abs(sOw - rMax) <= hOw + 0.04 && !contEnd) {
        const probeX = endPtX + inX * (hW + 0.08) + ux * (hOw + 0.08);
        const probeY = endPtY + inY * (hW + 0.08) + uy * (hOw + 0.08);
        if (isPointInPolygon(probeX, probeY, poly)) {
          visEnd = Math.max(visEnd, sOw + hOw);
        }
      }
    }
  }

  let visibleSubSpans: { startOffsetM: number; endOffsetM: number }[] =
    visEnd - visStart >= 0.01
      ? [{ startOffsetM: round3(visStart), endOffsetM: round3(visEnd) }]
      : [];
  let middleOcclusionM = 0;

  if (middleOcclusions.length > 0 && visibleSubSpans.length > 0) {
    middleOcclusions.sort((a, b) => a.start - b.start);
    const mergedOcc: { start: number; end: number }[] = [];
    for (const oc of middleOcclusions) {
      const clampedS = Math.max(visStart, oc.start);
      const clampedE = Math.min(visEnd, oc.end);
      if (clampedE - clampedS <= 0.005) continue;
      const prev = mergedOcc[mergedOcc.length - 1];
      if (!prev || clampedS > prev.end + 0.005) {
        mergedOcc.push({ start: clampedS, end: clampedE });
      } else {
        prev.end = Math.max(prev.end, clampedE);
      }
    }
    for (const oc of mergedOcc) {
      middleOcclusionM += oc.end - oc.start;
      const next: { startOffsetM: number; endOffsetM: number }[] = [];
      for (const sp of visibleSubSpans) {
        if (oc.end <= sp.startOffsetM + 0.005 || oc.start >= sp.endOffsetM - 0.005) {
          next.push(sp);
        } else {
          if (oc.start - sp.startOffsetM >= 0.01) {
            next.push({ startOffsetM: round3(sp.startOffsetM), endOffsetM: round3(oc.start) });
          }
          if (sp.endOffsetM - oc.end >= 0.01) {
            next.push({ startOffsetM: round3(oc.end), endOffsetM: round3(sp.endOffsetM) });
          }
        }
      }
      visibleSubSpans = next;
    }
  }

  const visibleLengthM = Math.max(0, round3(visEnd - visStart - middleOcclusionM));
  return {
    startOffsetM: round3(visStart),
    endOffsetM: round3(visEnd),
    visibleLengthM,
    middleOcclusionM: round3(middleOcclusionM),
    visibleSubSpans,
  };
}

export function getWallVisibleLengthM(
  wall: Pick<ResolvedWallSegment, 'length' | 'visibleLength' | 'visibleLengthByRoom' | 'roomIds'>,
  preferredRoomId?: FloorPlanRoomId | null
): number {
  if (preferredRoomId && typeof wall.visibleLengthByRoom?.[preferredRoomId] === 'number') {
    return wall.visibleLengthByRoom[preferredRoomId]!;
  }
  const primaryRoomId = wall.roomIds[0];
  if (primaryRoomId && typeof wall.visibleLengthByRoom?.[primaryRoomId] === 'number') {
    return wall.visibleLengthByRoom[primaryRoomId]!;
  }
  return typeof wall.visibleLength === 'number' ? wall.visibleLength : wall.length;
}

export function getWallVisibleSegments(
  wall: Pick<ResolvedWallSegment, 'x1' | 'y1' | 'x2' | 'y2' | 'roomIds' | 'visibleSpansByRoom'>,
  preferredRoomId?: FloorPlanRoomId | null
): { x1: number; y1: number; x2: number; y2: number }[] {
  if (preferredRoomId) {
    const spans = wall.visibleSpansByRoom?.[preferredRoomId];
    if (spans && spans.length > 0) return spans;
  }
  const primaryRoomId = wall.roomIds[0];
  if (primaryRoomId) {
    const spans = wall.visibleSpansByRoom?.[primaryRoomId];
    if (spans && spans.length > 0) return spans;
  }
  return [{ x1: wall.x1, y1: wall.y1, x2: wall.x2, y2: wall.y2 }];
}

export function describeWallFaceDirection(dir: WallFaceDirection): string {
  if (dir === 'west') return 'Ovest';
  if (dir === 'east') return 'Est';
  if (dir === 'north') return 'Nord';
  return 'Sud';
}

function getRoomInwardWallFaceDirection(
  wall: Pick<FloorWallSegment, 'id' | 'x1' | 'y1' | 'x2' | 'y2'>,
  room: ResolvedFloorPlanRoom,
  orientation: 'h' | 'v' | 'diag'
): WallFaceDirection | null {
  const poly = ensureClockwisePolygon(room.polygon);
  let inX = 0;
  let inY = 0;
  let found = false;

  const matchedEdgeIdx = findMatchingPolygonEdgeIndex(poly, wall);
  if (matchedEdgeIdx !== null) {
    const outN = getPolygonEdgeNormal(poly, matchedEdgeIdx);
    inX = -outN.nx;
    inY = -outN.ny;
    found = true;
  } else {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const wLen = Math.hypot(dx, dy);
    if (wLen >= 0.015) {
      const ux = dx / wLen;
      const uy = dy / wLen;
      let bestOv = 0.015;
      let bestEdgeIdx: number | null = null;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const edx = b.x - a.x;
        const edy = b.y - a.y;
        const elen = Math.hypot(edx, edy);
        if (elen < 0.04) continue;
        if (Math.abs((edx * -uy + edy * ux) / elen) > 0.12) continue;
        if (Math.abs((a.x - wall.x1) * -uy + (a.y - wall.y1) * ux) > 0.04) continue;
        const tA = (a.x - wall.x1) * ux + (a.y - wall.y1) * uy;
        const tB = (b.x - wall.x1) * ux + (b.y - wall.y1) * uy;
        const ov = Math.min(wLen, Math.max(tA, tB)) - Math.max(0, Math.min(tA, tB));
        if (ov > bestOv) {
          bestOv = ov;
          bestEdgeIdx = i;
        }
      }
      if (bestEdgeIdx !== null) {
        const outN = getPolygonEdgeNormal(poly, bestEdgeIdx);
        inX = -outN.nx;
        inY = -outN.ny;
        found = true;
      }
    }
  }

  if (!found) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const wLen = Math.hypot(dx, dy) || 1;
    const perpX = -dy / wLen;
    const perpY = dx / wLen;
    const midX = (wall.x1 + wall.x2) / 2;
    const midY = (wall.y1 + wall.y2) / 2;
    for (const d of [0.12, 0.06, 0.2]) {
      const pPos = isPointInPolygon(midX + perpX * d, midY + perpY * d, poly);
      const pNeg = isPointInPolygon(midX - perpX * d, midY - perpY * d, poly);
      if (pPos && !pNeg) {
        inX = perpX;
        inY = perpY;
        found = true;
        break;
      }
      if (pNeg && !pPos) {
        inX = -perpX;
        inY = -perpY;
        found = true;
        break;
      }
    }
  }

  if (!found) return null;
  if (orientation === 'v') return inX <= 0 ? 'west' : 'east';
  if (orientation === 'h') return inY <= 0 ? 'north' : 'south';
  return Math.abs(inX) >= Math.abs(inY)
    ? inX <= 0
      ? 'west'
      : 'east'
    : inY <= 0
      ? 'north'
      : 'south';
}

export function resolveWallFaceFromPoint(
  wall: Pick<FloorWallSegment, 'x1' | 'y1' | 'x2' | 'y2'> & { orientation?: 'h' | 'v' | 'diag' },
  clickX: number,
  clickY: number
): WallFaceDirection {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const orientation =
    wall.orientation ?? (Math.abs(dy) < 0.015 ? 'h' : Math.abs(dx) < 0.015 ? 'v' : 'diag');

  if (orientation === 'v') {
    const midX = (wall.x1 + wall.x2) / 2;
    return clickX <= midX ? 'west' : 'east';
  }
  if (orientation === 'h') {
    const midY = (wall.y1 + wall.y2) / 2;
    return clickY <= midY ? 'north' : 'south';
  }

  const len = Math.hypot(dx, dy) || 1;
  const perpX = -dy / len;
  const perpY = dx / len;
  const signed = (clickX - wall.x1) * perpX + (clickY - wall.y1) * perpY;
  const sideX = signed >= 0 ? perpX : -perpX;
  const sideY = signed >= 0 ? perpY : -perpY;
  return Math.abs(sideX) >= Math.abs(sideY)
    ? sideX <= 0
      ? 'west'
      : 'east'
    : sideY <= 0
      ? 'north'
      : 'south';
}

export function getWallDisplayLabel(
  wall: Pick<FloorWallSegment, 'id' | 'label'>,
  roomId?: FloorPlanRoomId | null,
  customMeasures?: VerifiedRoomMeasuresMap | null
): string {
  if (roomId) {
    const specs = getRoomVerifiedMeasureSpecs(roomId, customMeasures);
    const matched = specs.find(
      (s) => s.targetKind === 'wall' && s.targetId === wall.id
    );
    if (matched?.label) return matched.label;
  }
  return wall.label || 'Segmento parete';
}

export function resolveWallClickRoom(
  wall: ResolvedWallSegment,
  hitFaceSide: WallFaceDirection | null,
  clickX: number,
  clickY: number,
  preferredRoomId?: FloorPlanRoomId | null
): FloorPlanRoomId | null {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const clickT = (clickX - wall.x1) * ux + (clickY - wall.y1) * uy;

  const face = hitFaceSide ? wall.faces?.[hitFaceSide] : undefined;
  if (face && face.segments.length > 0) {
    if (face.segments.length === 1) return face.segments[0].roomId;
    let bestRoom = face.segments[0].roomId;
    let bestScore = Infinity;
    for (const seg of face.segments) {
      const dist =
        clickT < seg.startOffsetM
          ? seg.startOffsetM - clickT
          : clickT > seg.endOffsetM
            ? clickT - seg.endOffsetM
            : 0;
      const prefBonus = preferredRoomId === seg.roomId && dist < 0.03 ? -0.02 : 0;
      const score = dist + prefBonus;
      if (score < bestScore) {
        bestScore = score;
        bestRoom = seg.roomId;
      }
    }
    return bestRoom;
  }

  if (preferredRoomId && wall.roomIds.includes(preferredRoomId)) {
    return preferredRoomId;
  }
  return wall.roomIds[0] ?? null;
}

function enrichWallSegments(
  rawWalls: FloorWallSegment[],
  globalCeilingHeight: number,
  roomsById: Map<FloorPlanRoomId, ResolvedFloorPlanRoom>,
  doors: readonly FloorDoorway[] = [],
  thicknessConfig?: WallThicknessConfig
): ResolvedWallSegment[] {
  const baseList = rawWalls.map((w) => {
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const length = round3(Math.hypot(dx, dy));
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
      midX: round3((w.x1 + w.x2) / 2),
      midY: round3((w.y1 + w.y2) / 2),
      heightM,
    };
  });

  // Compute continuous wall spans, two-sided face descriptors, & room-specific interior visible spans
  return baseList.map((w) => {
    const visibleLengthByRoom: Partial<Record<FloorPlanRoomId, number>> = {};
    const visibleSpansByRoom: Partial<
      Record<FloorPlanRoomId, { x1: number; y1: number; x2: number; y2: number }[]>
    > = {};
    const faces: Partial<Record<WallFaceDirection, ResolvedWallFace>> = {};
    const faceByRoomId: Partial<Record<FloorPlanRoomId, WallFaceDirection>> = {};

    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const wLen = Math.hypot(dx, dy);
    const ux = wLen > 0.001 ? dx / wLen : 1;
    const uy = wLen > 0.001 ? dy / wLen : 0;

    for (const rId of w.roomIds) {
      const rm = roomsById.get(rId);
      if (rm) {
        const spanRes = computeWallVisibleSpanInRoom(
          w,
          rm,
          baseList,
          doors,
          thicknessConfig
        );
        visibleLengthByRoom[rId] = spanRes.visibleLengthM;
        const coordSpans = spanRes.visibleSubSpans.map((sp) => ({
          x1: round3(w.x1 + ux * sp.startOffsetM),
          y1: round3(w.y1 + uy * sp.startOffsetM),
          x2: round3(w.x1 + ux * sp.endOffsetM),
          y2: round3(w.y1 + uy * sp.endOffsetM),
        }));
        visibleSpansByRoom[rId] = coordSpans;

        const faceDir = getRoomInwardWallFaceDirection(w, rm, w.orientation);
        if (faceDir && spanRes.visibleSubSpans.length > 0) {
          faceByRoomId[rId] = faceDir;
          const curFace = faces[faceDir] || {
            side: faceDir,
            roomIds: [],
            segments: [],
            totalVisibleLengthM: 0,
          };
          if (!curFace.roomIds.includes(rId)) {
            curFace.roomIds.push(rId);
          }
          spanRes.visibleSubSpans.forEach((sp, idx) => {
            const c = coordSpans[idx];
            const segLen = round3(Math.max(0, sp.endOffsetM - sp.startOffsetM));
            if (segLen < 0.01) return;
            curFace.segments.push({
              roomId: rId,
              startOffsetM: sp.startOffsetM,
              endOffsetM: sp.endOffsetM,
              visibleLengthM: segLen,
              x1: c.x1,
              y1: c.y1,
              x2: c.x2,
              y2: c.y2,
            });
          });
          curFace.totalVisibleLengthM = round3(
            curFace.segments.reduce((acc, s) => acc + s.visibleLengthM, 0)
          );
          faces[faceDir] = curFace;
        }
      }
    }
    for (const f of Object.values(faces)) {
      if (f) f.segments.sort((a, b) => a.startOffsetM - b.startOffsetM);
    }

    const defaultRoomId = w.roomIds[0];
    const visibleLength =
      defaultRoomId && visibleLengthByRoom[defaultRoomId] !== undefined
        ? visibleLengthByRoom[defaultRoomId]!
        : w.length;

    if (w.orientation === 'diag') {
      return {
        ...w,
        visibleLength,
        visibleLengthByRoom,
        visibleSpansByRoom,
        faces,
        faceByRoomId,
        continuousLength: w.length,
        continuousSpanCount: 1,
      };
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
      ? round3(matchingGroup.end - matchingGroup.start)
      : w.length;
    const continuousSpanCount = matchingGroup ? matchingGroup.ids.length : 1;

    return {
      ...w,
      visibleLength,
      visibleLengthByRoom,
      visibleSpansByRoom,
      faces,
      faceByRoomId,
      continuousLength,
      continuousSpanCount,
    };
  });
}

export function resolveFloorPlanState(
  customization: HouseFloorplanCustomization
): ResolvedFloorPlanState {
  return resolveFloorPlanStateInternal(customization, { structuralOnly: false });
}

function resolveFloorPlanStateInternal(
  customization: HouseFloorplanCustomization,
  options: { structuralOnly?: boolean }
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
              x: round3(r.x),
              y: round3(r.y),
              w: Math.max(0.4, round3(r.w)),
              h: Math.max(0.4, round3(r.h)),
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
            x: round3(r.x),
            y: round3(r.y),
            w: Math.max(0.4, round3(r.w)),
            h: Math.max(0.4, round3(r.h)),
          }))
        : base.rects.map((r) => ({ ...r }));

    const lockedEdges = Array.isArray(ov?.lockedEdges)
      ? Array.from(
          new Set(
            ov.lockedEdges.filter(
              (idx) => Number.isInteger(idx) && idx >= 0 && idx < polygon.length
            )
          )
        ).sort((a, b) => a - b)
      : [];

    const hasOpenEdges = Boolean(ov?.openEdges && ov.openEdges.length > 0);
    const isCustomized = Boolean(
      ov &&
        (hasCustomPoly ||
          hasCustomRects ||
          hasOpenEdges ||
          lockedEdges.length > 0 ||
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
      lockedEdges,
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
    ({ base, ov, rects, polygon, isOrtho, isCustomized, lockedEdges, hasCustomGeometry }) => {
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
        lockedEdges,
        boundingBox: bbox,
      };
    }
  );

  // Collect open (wall-less) room boundaries and hidden/locked wall overrides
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
  const lockedWallIds = Array.isArray(customization.lockedWallIds)
    ? Array.from(new Set(customization.lockedWallIds.filter((id) => typeof id === 'string' && id.trim())))
    : [];
  const interiorWallThicknessM =
    typeof customization.interiorWallThicknessM === 'number' &&
    Number.isFinite(customization.interiorWallThicknessM) &&
    customization.interiorWallThicknessM >= 0.05 &&
    customization.interiorWallThicknessM <= 0.5
      ? round3(customization.interiorWallThicknessM)
      : INTERIOR_WALL_THICKNESS_M;
  const exteriorWallThicknessM =
    typeof customization.exteriorWallThicknessM === 'number' &&
    Number.isFinite(customization.exteriorWallThicknessM) &&
    customization.exteriorWallThicknessM >= 0.08 &&
    customization.exteriorWallThicknessM <= 0.8
      ? round3(customization.exteriorWallThicknessM)
      : EXTERIOR_WALL_THICKNESS_M;
  const wallThicknessConfig: WallThicknessConfig = {
    interiorWallThicknessM,
    exteriorWallThicknessM,
  };
  const defaultDoorLeafThicknessM =
    typeof customization.defaultDoorLeafThicknessM === 'number' &&
    Number.isFinite(customization.defaultDoorLeafThicknessM) &&
    customization.defaultDoorLeafThicknessM >= 0.015 &&
    customization.defaultDoorLeafThicknessM <= 0.15
      ? round3(customization.defaultDoorLeafThicknessM)
      : DEFAULT_DOOR_LEAF_THICKNESS_M;
  const defaultDoorLeafThicknessLocked = Boolean(customization.defaultDoorLeafThicknessLocked);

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
        x1: round3(a.x),
        y1: round3(a.y),
        x2: round3(b.x),
        y2: round3(b.y),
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
    const defaultFinishStyle = getDoorDefaultFinishStyle(d);
    const defaultLeafThickness = getDoorEffectiveLeafThicknessM(d, defaultDoorLeafThicknessM);
    const extraDoorProps = ov
      ? {
          ...(typeof ov.pos === 'number' && Number.isFinite(ov.pos) ? { pos: round4(ov.pos) } : {}),
          ...(ov.heightM !== undefined ? { heightM: round2(ov.heightM) } : {}),
          ...(ov.frameTopM !== undefined ? { frameTopM: round3(ov.frameTopM) } : {}),
          ...(ov.frameSideM !== undefined ? { frameSideM: round3(ov.frameSideM) } : {}),
          leafThicknessM:
            ov.leafThicknessM !== undefined ? round3(ov.leafThicknessM) : defaultLeafThickness,
          finishStyle: ov.finishStyle ?? defaultFinishStyle,
          ...(ov.locked ? { locked: true } : {}),
          ...(ov.lockedFields && Object.values(ov.lockedFields).some(Boolean)
            ? { lockedFields: ov.lockedFields }
            : {}),
        }
      : {
          leafThicknessM: defaultLeafThickness,
          finishStyle: defaultFinishStyle,
        };
    const baseApplied =
      ov && Number.isFinite(ov.start) && Number.isFinite(ov.end) && ov.end - ov.start >= 0.295
        ? { ...d, start: round4(ov.start), end: round4(ov.end), ...extraDoorProps }
        : d.id === 'd_cucina' && cucinaPassageStartX !== null && cucinaPassageStartX < d.end - 0.15
          ? { ...d, start: round3(cucinaPassageStartX), ...extraDoorProps }
          : { ...d, ...extraDoorProps };
    const bounds = getDoorWallBounds(baseApplied, interiorRooms, undefined, wallThicknessConfig);
    const span = bounds.max - bounds.min;
    if (span >= 0.3) {
      const len = Math.min(span, Math.max(0.3, round3(baseApplied.end - baseApplied.start)));
      const clampedStart = round3(
        Math.max(bounds.min, Math.min(bounds.max - len, baseApplied.start))
      );
      const clampedEnd = round3(Math.min(bounds.max, clampedStart + len));
      if (clampedEnd - clampedStart >= 0.295) {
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

  // Rebuild walls dynamically for any customized indoor room, deduplicate shared boundaries, and clip static walls that collide
  const rawDynamicInteriorWalls: FloorWallSegment[] = [];
  for (const room of interiorRooms) {
    if (!customizedInteriorRoomIds.has(room.id)) continue;
    const others = interiorRooms.filter((r) => r.id !== room.id);
    rawDynamicInteriorWalls.push(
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
  const untouchedStaticRaw: FloorWallSegment[] = [];
  const mixedStaticRaw: FloorWallSegment[] = [];

  for (const w of FLOORPLAN_WALLS) {
    if (hiddenWallSet.has(w.id)) continue;
    if (!w.roomIds.some((rId) => customizedInteriorRoomIds.has(rId))) {
      untouchedStaticRaw.push({ ...w, roomIds: [...w.roomIds] });
      continue;
    }
    // Preserve sub-spans belonging to uncustomized interior rooms on shared static walls (e.g. w_matrimoniale_maurizio)
    const wDx = w.x2 - w.x1;
    const wDy = w.y2 - w.y1;
    const isH = Math.abs(wDy) < 0.02;
    const isV = Math.abs(wDx) < 0.02;
    if (!isH && !isV) continue;

    const lineCoord = isH ? w.y1 : w.x1;
    const wMin = isH ? Math.min(w.x1, w.x2) : Math.min(w.y1, w.y2);
    const wMax = isH ? Math.max(w.x1, w.x2) : Math.max(w.y1, w.y2);
    const uncustSpans: { start: number; end: number; rId: FloorPlanRoomId }[] = [];

    for (const rId of w.roomIds) {
      if (customizedInteriorRoomIds.has(rId)) continue;
      const rm = interiorRooms.find((r) => r.id === rId);
      if (!rm) continue;
      const poly = ensureClockwisePolygon(rm.polygon);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if (isH && Math.abs(a.y - b.y) < 0.02 && Math.abs((a.y + b.y) / 2 - lineCoord) < 0.03) {
          const s = Math.max(wMin, Math.min(a.x, b.x));
          const e = Math.min(wMax, Math.max(a.x, b.x));
          if (e - s > 0.04) uncustSpans.push({ start: s, end: e, rId });
        } else if (isV && Math.abs(a.x - b.x) < 0.02 && Math.abs((a.x + b.x) / 2 - lineCoord) < 0.03) {
          const s = Math.max(wMin, Math.min(a.y, b.y));
          const e = Math.min(wMax, Math.max(a.y, b.y));
          if (e - s > 0.04) uncustSpans.push({ start: s, end: e, rId });
        }
      }
    }

    if (uncustSpans.length === 0) continue;
    uncustSpans.sort((a, b) => a.start - b.start || a.end - b.end);
    const mergedUncust: { start: number; end: number; roomIds: FloorPlanRoomId[] }[] = [];
    for (const sp of uncustSpans) {
      const prev = mergedUncust[mergedUncust.length - 1];
      if (!prev || sp.start > prev.end + 0.02) {
        mergedUncust.push({ start: sp.start, end: sp.end, roomIds: [sp.rId] });
      } else {
        prev.end = Math.max(prev.end, sp.end);
        if (!prev.roomIds.includes(sp.rId)) prev.roomIds.push(sp.rId);
      }
    }
    mergedUncust.forEach((sp, idx) => {
      const forward = isH ? w.x1 <= w.x2 : w.y1 <= w.y2;
      mixedStaticRaw.push({
        ...w,
        id: idx === 0 ? w.id : `${w.id}_uncust_${idx + 1}`,
        x1: isH ? round3(forward ? sp.start : sp.end) : w.x1,
        y1: isH ? w.y1 : round3(forward ? sp.start : sp.end),
        x2: isH ? round3(forward ? sp.end : sp.start) : w.x2,
        y2: isH ? w.y2 : round3(forward ? sp.end : sp.start),
        roomIds: [...w.roomIds],
      });
    });
  }

  const keptStaticWalls = adjustStaticWallsForDoors(
    [...untouchedStaticRaw, ...mixedStaticRaw],
    FLOORPLAN_DOORS,
    effectiveDoors
  );
  const untouchedKeptIds = new Set(untouchedStaticRaw.map((w) => w.id));

  const filterOutEnclosedDynamicStubs = (mergedDynRaw: FloorWallSegment[]): FloorWallSegment[] => {
    const outDyn: FloorWallSegment[] = [];
    for (const dw of mergedDynRaw) {
      const dwH = Math.abs(dw.y1 - dw.y2) < 0.02;
      const dwV = Math.abs(dw.x1 - dw.x2) < 0.02;
      if (!dwH && !dwV) {
        outDyn.push(dw);
        continue;
      }
      const dLine = dwH ? dw.y1 : dw.x1;
      const dMin = dwH ? Math.min(dw.x1, dw.x2) : Math.min(dw.y1, dw.y2);
      const dMax = dwH ? Math.max(dw.x1, dw.x2) : Math.max(dw.y1, dw.y2);
      const dLen = dMax - dMin;
      const enclosingUntouched = keptStaticWalls.find((kw) => {
        if (!untouchedKeptIds.has(kw.id)) return false;
        const kwH = Math.abs(kw.y1 - kw.y2) < 0.02;
        const kwV = Math.abs(kw.x1 - kw.x2) < 0.02;
        if ((dwH && !kwH) || (dwV && !kwV)) return false;
        const kLine = kwH ? kw.y1 : kw.x1;
        if (Math.abs(kLine - dLine) >= 0.03) return false;
        const kMin = kwH ? Math.min(kw.x1, kw.x2) : Math.min(kw.y1, kw.y2);
        const kMax = kwH ? Math.max(kw.x1, kw.x2) : Math.max(kw.y1, kw.y2);
        return dMin >= kMin - 0.02 && dMax <= kMax + 0.02 && dLen < kMax - kMin - 0.05;
      });
      if (enclosingUntouched) {
        for (const rId of dw.roomIds) {
          if (!enclosingUntouched.roomIds.includes(rId)) {
            enclosingUntouched.roomIds.push(rId);
          }
        }
        continue;
      }
      outDyn.push(dw);
    }
    return outDyn;
  };

  // Determine which static walls actually survive overlap subtraction so completely-replaced
  // mixed static walls release their canonical IDs to the rebuilt dynamic walls.
  const prelimDynWalls = filterOutEnclosedDynamicStubs(
    mergeOverlappingDynamicInteriorWalls(
      rawDynamicInteriorWalls,
      effectiveDoors,
      FLOORPLAN_WALLS,
      undefined,
      resolvedRooms
    )
  );
  const clippedStatic = subtractCollinearWallOverlaps(
    subtractCollinearWallOverlaps(keptStaticWalls, prelimDynWalls, 0),
    openBoundariesRaw,
    0
  );
  const survivingStaticIds = new Set<string>();
  for (const cw of clippedStatic) {
    if (hiddenWallSet.has(cw.id)) continue;
    survivingStaticIds.add(cw.id);
    survivingStaticIds.add(cw.id.replace(/_clip\d+$/, '').replace(/_uncust_\d+$/, ''));
  }
  const dynamicInteriorWalls = filterOutEnclosedDynamicStubs(
    mergeOverlappingDynamicInteriorWalls(
      rawDynamicInteriorWalls,
      effectiveDoors,
      FLOORPLAN_WALLS,
      survivingStaticIds,
      resolvedRooms
    )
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

  const preMergeWalls = [...nonOverlappingStatic, ...visibleDynamicInteriorWalls, ...dynamicParapets];
  const implicitLockedSet = new Set(lockedWallIds);
  for (const pw of preMergeWalls) {
    if (implicitLockedSet.has(pw.id)) continue;
    const isH = Math.abs(pw.y1 - pw.y2) < 0.015;
    const isV = Math.abs(pw.x1 - pw.x2) < 0.015;
    const orient: 'h' | 'v' | 'diag' = isH ? 'h' : isV ? 'v' : 'diag';
    const adj = findAdjacentDoorSpallaForWall(
      { ...pw, orientation: orient },
      effectiveDoors,
      resolvedRooms
    );
    if (
      adj &&
      isDoorFieldLocked(adj.door, adj.side === 'before' ? 'spallaBefore' : 'spallaAfter')
    ) {
      implicitLockedSet.add(pw.id);
      continue;
    }
    for (const rId of pw.roomIds) {
      const rm = roomsById.get(rId);
      if (!rm || rm.lockedEdges.length === 0) continue;
      const ei = findMatchingPolygonEdgeIndex(rm.polygon, pw);
      if (ei !== null && rm.lockedEdges.includes(ei) && doesWallMatchRoomEdgeForLock(pw, rm, ei)) {
        implicitLockedSet.add(pw.id);
        break;
      }
    }
  }
  const effectiveLockedWallIds = Array.from(implicitLockedSet);

  const combinedWalls = mergeContinuousCollinearWalls(
    preMergeWalls,
    effectiveDoors,
    effectiveLockedWallIds,
    resolvedRooms
  );
  const trimmedWalls = trimTJunctionWalls(combinedWalls, wallThicknessConfig);
  const walls = enrichWallSegments(
    trimmedWalls,
    globalCeilingHeight,
    roomsById,
    effectiveDoors,
    wallThicknessConfig
  );
  const resolvedLockedWallIds = walls
    .filter((w) => implicitLockedSet.has(w.id))
    .map((w) => w.id);
  for (const id of effectiveLockedWallIds) {
    if (!resolvedLockedWallIds.includes(id)) resolvedLockedWallIds.push(id);
  }
  const openBoundaries = enrichWallSegments(
    openBoundariesRaw,
    globalCeilingHeight,
    roomsById,
    effectiveDoors,
    wallThicknessConfig
  );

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

  const applyFurnitureOverride = (base: FloorFurnitureItem): FloorFurnitureItem => {
    const ov = customization.furnitureOverrides?.[base.id];
    const x = ov?.x !== undefined ? round2(ov.x) : round2(base.x);
    const y = ov?.y !== undefined ? round2(ov.y) : round2(base.y);
    const w = ov?.w !== undefined ? Math.max(0.15, round2(ov.w)) : round2(base.w);
    const h = ov?.h !== undefined ? Math.max(0.15, round2(ov.h)) : round2(base.h);
    const rotationDeg = normalizeFurnitureRotationDeg(ov?.rotationDeg ?? base.rotationDeg ?? 0);
    const color = ov?.color ?? base.color;
    const label = ov?.label?.trim() ? ov.label.trim() : base.label;
    const linkedProductId =
      ov && 'linkedProductId' in ov
        ? ov.linkedProductId || undefined
        : base.linkedProductId;

    const cx = x + w / 2;
    const cy = y + h / 2;
    const containingRoom = resolvedRooms.find((r) => isPointInPolygon(cx, cy, r.polygon));
    const roomId = containingRoom?.id ?? ov?.roomId ?? base.roomId;

    return {
      ...base,
      roomId,
      label,
      x,
      y,
      w,
      h,
      rotationDeg,
      ...(color ? { color } : {}),
      ...(linkedProductId ? { linkedProductId } : {}),
    };
  };

  const resolvedFurniture: FloorFurnitureItem[] = options.structuralOnly
    ? []
    : [
        ...FLOORPLAN_FURNITURE.map(applyFurnitureOverride),
        ...(customization.customFurniture || []).map(applyFurnitureOverride),
      ];

  return {
    rooms: resolvedRooms,
    walls,
    openBoundaries,
    hiddenWallIds,
    lockedWallIds: resolvedLockedWallIds,
    interiorWallThicknessM,
    exteriorWallThicknessM,
    defaultDoorLeafThicknessM,
    defaultDoorLeafThicknessLocked,
    columns,
    doors: effectiveDoors,
    furniture: resolvedFurniture,
    bounds,
    ceilingHeight: globalCeilingHeight,
    totalInteriorSqm,
    totalOutdoorSqm,
    totalSqm: Math.round((totalInteriorSqm + totalOutdoorSqm) * 10) / 10,
    snackDivider: customization.snackDivider,
    customSegments: customization.customSegments,
  };
}

function sanitizeFloorplanCustomizationBase(raw: unknown): HouseFloorplanCustomization {
  if (!raw || typeof raw !== 'object') {
    return {
      ceilingHeight: FLOORPLAN_CEILING_HEIGHT_M,
      roomOverrides: {},
      customSegments: [],
      snackDivider: null,
    };
  }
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
          .map((p) => ({ x: round4(p.x), y: round4(p.y) }));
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
            x: round3(r.x),
            y: round3(r.y),
            w: Math.max(0.4, round3(r.w)),
            h: Math.max(0.4, round3(r.h)),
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
      if (Array.isArray(ov.lockedEdges) && ov.lockedEdges.length > 0) {
        const cleanLocked = Array.from(
          new Set(
            ov.lockedEdges.filter(
              (idx): idx is number =>
                typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < 32
            )
          )
        ).sort((a, b) => a - b);
        if (cleanLocked.length > 0) cleanOv.lockedEdges = cleanLocked;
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
        dov.end - dov.start >= 0.295 &&
        Math.abs(dov.start) < 50 &&
        Math.abs(dov.end) < 50
      ) {
        const cleanDov: DoorOverride = {
          start: round4(dov.start),
          end: round4(dov.end),
        };
        if (
          typeof dov.pos === 'number' &&
          Number.isFinite(dov.pos) &&
          Math.abs(dov.pos) < 50
        ) {
          cleanDov.pos = round4(dov.pos);
        }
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
        if (
          typeof dov.leafThicknessM === 'number' &&
          Number.isFinite(dov.leafThicknessM) &&
          dov.leafThicknessM >= 0.015 &&
          dov.leafThicknessM <= 0.15
        ) {
          cleanDov.leafThicknessM = round3(dov.leafThicknessM);
        }
        if (
          dov.finishStyle === 'white_silver' ||
          dov.finishStyle === 'beige_brown' ||
          dov.finishStyle === 'dark_slate'
        ) {
          cleanDov.finishStyle = dov.finishStyle;
        }
        if (dov.locked === true) {
          cleanDov.locked = true;
        }
        if (dov.lockedFields && typeof dov.lockedFields === 'object') {
          const lf: DoorLockedFields = {};
          const keys: (keyof DoorLockedFields)[] = [
            'spallaBefore',
            'width',
            'spallaAfter',
            'height',
            'leafThickness',
            'frameTop',
            'frameSide',
          ];
          for (const key of keys) {
            if (dov.lockedFields[key] === true) lf[key] = true;
          }
          if (Object.keys(lf).length > 0) cleanDov.lockedFields = lf;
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

  const lockedWallIds = Array.isArray(obj.lockedWallIds)
    ? Array.from(
        new Set(
          obj.lockedWallIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 80))
        )
      ).slice(0, 80)
    : [];

  const interiorWallThicknessM =
    typeof obj.interiorWallThicknessM === 'number' &&
    Number.isFinite(obj.interiorWallThicknessM) &&
    obj.interiorWallThicknessM >= 0.05 &&
    obj.interiorWallThicknessM <= 0.5
      ? round3(obj.interiorWallThicknessM)
      : undefined;

  const exteriorWallThicknessM =
    typeof obj.exteriorWallThicknessM === 'number' &&
    Number.isFinite(obj.exteriorWallThicknessM) &&
    obj.exteriorWallThicknessM >= 0.08 &&
    obj.exteriorWallThicknessM <= 0.8
      ? round3(obj.exteriorWallThicknessM)
      : undefined;

  const defaultDoorLeafThicknessM =
    typeof obj.defaultDoorLeafThicknessM === 'number' &&
    Number.isFinite(obj.defaultDoorLeafThicknessM) &&
    obj.defaultDoorLeafThicknessM >= 0.015 &&
    obj.defaultDoorLeafThicknessM <= 0.15
      ? round3(obj.defaultDoorLeafThicknessM)
      : undefined;

  const validFurnitureKinds = new Set<FloorFurnitureKind>([
    'double_bed',
    'nightstand',
    'sofa_l',
    'sofa_2',
    'piano',
    'coffee_table',
    'desk_lamp',
    'desk',
    'toilet',
    'vanity',
    'kitchen_counter',
    'shelf',
  ]);
  const isValidHexColor = (val: unknown): val is string =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());

  const furnitureOverrides: Record<string, FurnitureOverride> = {};
  if (obj.furnitureOverrides && typeof obj.furnitureOverrides === 'object') {
    for (const [k, v] of Object.entries(obj.furnitureOverrides).slice(0, 48)) {
      const cleanId = k.trim().slice(0, 80);
      if (!cleanId || !v || typeof v !== 'object') continue;
      const fov = v as Partial<FurnitureOverride>;
      const cleanFov: FurnitureOverride = {};
      if (typeof fov.x === 'number' && Number.isFinite(fov.x) && Math.abs(fov.x) < 50) {
        cleanFov.x = round2(fov.x);
      }
      if (typeof fov.y === 'number' && Number.isFinite(fov.y) && Math.abs(fov.y) < 50) {
        cleanFov.y = round2(fov.y);
      }
      if (typeof fov.w === 'number' && Number.isFinite(fov.w) && fov.w >= 0.15 && fov.w <= 6) {
        cleanFov.w = round2(fov.w);
      }
      if (typeof fov.h === 'number' && Number.isFinite(fov.h) && fov.h >= 0.15 && fov.h <= 6) {
        cleanFov.h = round2(fov.h);
      }
      if (typeof fov.rotationDeg === 'number' && Number.isFinite(fov.rotationDeg)) {
        cleanFov.rotationDeg = normalizeFurnitureRotationDeg(fov.rotationDeg);
      }
      if (isValidHexColor(fov.color)) {
        cleanFov.color = fov.color.trim().toLowerCase();
      }
      if (typeof fov.label === 'string' && fov.label.trim()) {
        cleanFov.label = fov.label.trim().slice(0, 60);
      }
      if (fov.linkedProductId === null) {
        cleanFov.linkedProductId = null;
      } else if (typeof fov.linkedProductId === 'string' && fov.linkedProductId.trim()) {
        cleanFov.linkedProductId = fov.linkedProductId.trim().slice(0, 120);
      }
      if (typeof fov.roomId === 'string' && validRoomIds.has(fov.roomId)) {
        cleanFov.roomId = fov.roomId as FloorPlanRoomId;
      }
      if (Object.keys(cleanFov).length > 0) {
        furnitureOverrides[cleanId] = cleanFov;
      }
    }
  }

  const customFurniture: FloorFurnitureItem[] = Array.isArray(obj.customFurniture)
    ? obj.customFurniture
        .filter(
          (f) =>
            f &&
            typeof f.id === 'string' &&
            f.id.trim().length > 0 &&
            validFurnitureKinds.has(f.kind) &&
            typeof f.roomId === 'string' &&
            validRoomIds.has(f.roomId) &&
            typeof f.x === 'number' &&
            typeof f.y === 'number' &&
            typeof f.w === 'number' &&
            typeof f.h === 'number' &&
            Number.isFinite(f.x) &&
            Number.isFinite(f.y) &&
            Number.isFinite(f.w) &&
            Number.isFinite(f.h) &&
            Math.abs(f.x) < 50 &&
            Math.abs(f.y) < 50
        )
        .slice(0, 24)
        .map((f) => ({
          id: f.id.trim().slice(0, 80),
          roomId: f.roomId,
          kind: f.kind,
          label:
            (typeof f.label === 'string' ? f.label.trim().slice(0, 60) : '') ||
            describeFurnitureKind(f.kind),
          x: round2(f.x),
          y: round2(f.y),
          w: Math.min(6, Math.max(0.15, round2(f.w))),
          h: Math.min(6, Math.max(0.15, round2(f.h))),
          rotationDeg:
            typeof f.rotationDeg === 'number' && Number.isFinite(f.rotationDeg)
              ? normalizeFurnitureRotationDeg(f.rotationDeg)
              : 0,
          ...(isValidHexColor(f.color) ? { color: f.color.trim().toLowerCase() } : {}),
          ...(typeof f.linkedProductId === 'string' && f.linkedProductId.trim()
            ? { linkedProductId: f.linkedProductId.trim().slice(0, 120) }
            : {}),
        }))
    : [];

  const appliedPresets = Array.isArray(obj.appliedPresets)
    ? Array.from(
        new Set(
          obj.appliedPresets
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 60))
        )
      ).slice(0, 16)
    : [];

  const verifiedRoomMeasures: VerifiedRoomMeasuresMap = {};
  if (obj.verifiedRoomMeasures && typeof obj.verifiedRoomMeasures === 'object') {
    for (const [k, rawList] of Object.entries(obj.verifiedRoomMeasures)) {
      if (!validRoomIds.has(k) || !Array.isArray(rawList)) continue;
      const rmId = k as FloorPlanRoomId;
      if (isHardcodedVerifiedRoom(rmId)) continue;
      const cleanSpecs: VerifiedTapeMeasureSpec[] = [];
      const seenIds = new Set<string>();
      for (const item of rawList.slice(0, 32)) {
        if (!item || typeof item !== 'object') continue;
        const spec = item as Partial<VerifiedTapeMeasureSpec>;
        const targetKind =
          spec.targetKind === 'door' || spec.targetKind === 'open' || spec.targetKind === 'wall'
            ? spec.targetKind
            : null;
        if (!targetKind) continue;
        const targetId =
          typeof spec.targetId === 'string' ? spec.targetId.trim().slice(0, 80) : '';
        const label = typeof spec.label === 'string' ? spec.label.trim().slice(0, 60) : '';
        if (!targetId || !label) continue;
        if (
          typeof spec.expectedM !== 'number' ||
          !Number.isFinite(spec.expectedM) ||
          spec.expectedM < 0.01 ||
          spec.expectedM > 50
        ) {
          continue;
        }
        const rawId =
          typeof spec.id === 'string' && spec.id.trim()
            ? spec.id.trim().slice(0, 40)
            : `tm_${cleanSpecs.length + 1}`;
        const uniqueId = seenIds.has(rawId) ? `${rawId}_${cleanSpecs.length + 1}` : rawId;
        seenIds.add(uniqueId);
        cleanSpecs.push({
          id: uniqueId,
          order: cleanSpecs.length + 1,
          targetKind,
          targetId,
          label,
          expectedM: round3(spec.expectedM),
        });
      }
      if (cleanSpecs.length > 0) {
        verifiedRoomMeasures[rmId] = cleanSpecs;
      }
    }
  }

  return {
    ceilingHeight,
    roomOverrides,
    ...(Object.keys(doorOverrides).length > 0 ? { doorOverrides } : {}),
    ...(hiddenWallIds.length > 0 ? { hiddenWallIds } : {}),
    ...(lockedWallIds.length > 0 ? { lockedWallIds } : {}),
    ...(interiorWallThicknessM !== undefined ? { interiorWallThicknessM } : {}),
    ...(exteriorWallThicknessM !== undefined ? { exteriorWallThicknessM } : {}),
    ...(defaultDoorLeafThicknessM !== undefined ? { defaultDoorLeafThicknessM } : {}),
    ...(obj.defaultDoorLeafThicknessLocked === true ? { defaultDoorLeafThicknessLocked: true } : {}),
    ...(Object.keys(furnitureOverrides).length > 0 ? { furnitureOverrides } : {}),
    ...(customFurniture.length > 0 ? { customFurniture } : {}),
    customSegments,
    snackDivider,
    ...(appliedPresets.length > 0 ? { appliedPresets } : {}),
    ...(Object.keys(verifiedRoomMeasures).length > 0 ? { verifiedRoomMeasures } : {}),
  };
}

export function sanitizeFloorplanCustomization(raw: unknown): HouseFloorplanCustomization {
  const base = sanitizeFloorplanCustomizationBase(raw);
  if (!base.appliedPresets?.includes(MAURIZIO_SAFE_PRESET_ID)) {
    return sanitizeFloorplanCustomizationBase(applyMaurizioSafePreset(base));
  }
  return base;
}

/**
 * Updates global interior or exterior wall thickness while shifting the interior partition
 * centerlines of verified rooms (such as Camera Maurizio) outward/inward by the half-thickness delta
 * so their internal tape measurements remain exact. Propagates shared centerlines cleanly to
 * adjacent room polygons and doors sitting on those walls.
 */
export function updateFloorplanWallThicknessCustomization(
  prev: HouseFloorplanCustomization,
  kind: 'interior' | 'exterior',
  nextMeters: number
): HouseFloorplanCustomization {
  if (!Number.isFinite(nextMeters)) return prev;

  if (kind === 'exterior') {
    const clamped = round3(Math.min(0.8, Math.max(0.08, nextMeters)));
    const nextVal =
      Math.abs(clamped - EXTERIOR_WALL_THICKNESS_M) < 0.001 ? undefined : clamped;
    return {
      ...prev,
      exteriorWallThicknessM: nextVal,
    };
  }

  const clamped = round3(Math.min(0.5, Math.max(0.05, nextMeters)));
  const nextVal =
    Math.abs(clamped - INTERIOR_WALL_THICKNESS_M) < 0.001 ? undefined : clamped;
  const prevThicknessM =
    typeof prev.interiorWallThicknessM === 'number' &&
    Number.isFinite(prev.interiorWallThicknessM) &&
    prev.interiorWallThicknessM >= 0.05 &&
    prev.interiorWallThicknessM <= 0.5
      ? round3(prev.interiorWallThicknessM)
      : INTERIOR_WALL_THICKNESS_M;
  const nextThicknessM = nextVal ?? INTERIOR_WALL_THICKNESS_M;
  const deltaH = (nextThicknessM - prevThicknessM) / 2;

  if (Math.abs(deltaH) < 0.0001) {
    return {
      ...prev,
      interiorWallThicknessM: nextVal,
    };
  }

  const prevPlan = resolveFloorPlanState(prev);
  const verifiedRoomIds = getVerifiedMeasureRoomIds(prev.verifiedRoomMeasures);
  if (verifiedRoomIds.length === 0) {
    return {
      ...prev,
      interiorWallThicknessM: nextVal,
    };
  }

  interface EdgeShift {
    sourceRoomId: FloorPlanRoomId;
    edgeIdx: number;
    axis: 'x' | 'y';
    oldCoord: number;
    newCoord: number;
    shift: number;
    segMin: number;
    segMax: number;
  }

  const edgeShifts: EdgeShift[] = [];
  const nextRoomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>> = {
    ...(prev.roomOverrides || {}),
  };
  const nextDoorOverrides: Record<string, DoorOverride> = {
    ...(prev.doorOverrides || {}),
  };

  for (const rmId of verifiedRoomIds) {
    const rm = prevPlan.rooms.find((r) => r.id === rmId);
    if (!rm || rm.isOutdoor || rm.polygon.length < 3) continue;
    const poly = ensureClockwisePolygon(rm.polygon);

    for (let eIdx = 0; eIdx < poly.length; eIdx++) {
      const a = poly[eIdx];
      const b = poly[(eIdx + 1) % poly.length];
      const isH = Math.abs(a.y - b.y) < 0.015;
      const isV = Math.abs(a.x - b.x) < 0.015;
      if (!isH && !isV) continue;
      const edgeLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (edgeLen < 0.08) continue;

      const { nx, ny } = getPolygonEdgeNormal(poly, eIdx);
      const axis: 'x' | 'y' = isV ? 'x' : 'y';
      const oldCoord = isV ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
      const segMin = isV ? Math.min(a.y, b.y) : Math.min(a.x, b.x);
      const segMax = isV ? Math.max(a.y, b.y) : Math.max(a.x, b.x);

      const overlappingWalls = prevPlan.walls.filter((w) => {
        if (!w.roomIds.includes(rmId)) return false;
        if (isH && w.orientation !== 'h') return false;
        if (isV && w.orientation !== 'v') return false;
        const wCoord = isV ? (w.x1 + w.x2) / 2 : (w.y1 + w.y2) / 2;
        if (Math.abs(wCoord - oldCoord) > 0.03) return false;
        const wMin = isV ? Math.min(w.y1, w.y2) : Math.min(w.x1, w.x2);
        const wMax = isV ? Math.max(w.y1, w.y2) : Math.max(w.x1, w.x2);
        return Math.min(wMax, segMax) - Math.max(wMin, segMin) >= 0.04;
      });

      if (overlappingWalls.some((w) => w.exterior || w.kind === 'exterior')) {
        continue;
      }

      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const outsideRoom = prevPlan.rooms.find(
        (other) =>
          other.id !== rmId &&
          !other.isOutdoor &&
          isPointInPolygon(midX + nx * 0.25, midY + ny * 0.25, other.polygon)
      );
      const hasInteriorWall = overlappingWalls.some((w) => w.kind === 'interior');
      if (!hasInteriorWall && !outsideRoom) continue;

      // Avoid double-shifting a shared line already claimed by an earlier verified room
      const alreadyClaimed = edgeShifts.some(
        (s) =>
          s.axis === axis &&
          Math.abs(s.oldCoord - oldCoord) < 0.008 &&
          Math.min(s.segMax, segMax) - Math.max(s.segMin, segMin) > 0.05
      );
      if (alreadyClaimed) continue;

      const shift = (axis === 'x' ? nx : ny) * deltaH;
      if (Math.abs(shift) < 0.0001) continue;

      edgeShifts.push({
        sourceRoomId: rmId,
        edgeIdx: eIdx,
        axis,
        oldCoord,
        newCoord: round4(oldCoord + shift),
        shift,
        segMin,
        segMax,
      });
    }
  }

  if (edgeShifts.length === 0) {
    return {
      ...prev,
      interiorWallThicknessM: nextVal,
    };
  }

  // 1) Shift each verified room's polygon edges directly
  const shiftedSourceRooms = new Set<FloorPlanRoomId>();
  const shiftsBySource = new Map<FloorPlanRoomId, EdgeShift[]>();
  for (const es of edgeShifts) {
    const list = shiftsBySource.get(es.sourceRoomId) || [];
    list.push(es);
    shiftsBySource.set(es.sourceRoomId, list);
  }

  for (const [rmId, shifts] of shiftsBySource.entries()) {
    const rm = prevPlan.rooms.find((r) => r.id === rmId);
    if (!rm) continue;
    const basePoly = ensureClockwisePolygon(rm.polygon).map((p) => ({ ...p }));
    for (const es of shifts) {
      const i1 = es.edgeIdx;
      const i2 = (es.edgeIdx + 1) % basePoly.length;
      basePoly[i1][es.axis] = round4(basePoly[i1][es.axis] + es.shift);
      basePoly[i2][es.axis] = round4(basePoly[i2][es.axis] + es.shift);
    }
    const prevOv = nextRoomOverrides[rmId];
    nextRoomOverrides[rmId] = {
      ...(prevOv || {}),
      polygon: ensureClockwisePolygon(cleanPolygonVertices(basePoly, false)),
      rects: undefined,
    };
    shiftedSourceRooms.add(rmId);
  }

  // Track all shifted indoor boundary spans so outdoor rooms (e.g. terrazza_est) align only on shared indoor edges
  const shiftedIndoorSpans: {
    axis: 'x' | 'y';
    oldCoord: number;
    newCoord: number;
    shift: number;
    segMin: number;
    segMax: number;
  }[] = edgeShifts.map((s) => ({
    axis: s.axis,
    oldCoord: s.oldCoord,
    newCoord: s.newCoord,
    shift: s.shift,
    segMin: s.segMin,
    segMax: s.segMax,
  }));

  // 2) Propagate shared centerline shifts cleanly to ALL touching indoor neighbor polygons (overridden or default)
  for (const rm of prevPlan.rooms) {
    const rmId = rm.id;
    if (rm.isOutdoor || shiftedSourceRooms.has(rmId)) continue;
    const prevOv = nextRoomOverrides[rmId];
    const sourcePoly = prevOv?.polygon && prevOv.polygon.length >= 3 ? prevOv.polygon : rm.polygon;
    if (sourcePoly.length < 3) continue;

    const pts = ensureClockwisePolygon(sourcePoly).map((p) => ({ ...p }));
    let changed = false;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const isH = Math.abs(a.y - b.y) < 0.015;
      const isV = Math.abs(a.x - b.x) < 0.015;
      if (!isH && !isV) continue;
      const axis: 'x' | 'y' = isV ? 'x' : 'y';
      const coord = isV ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
      const eMin = isV ? Math.min(a.y, b.y) : Math.min(a.x, b.x);
      const eMax = isV ? Math.max(a.y, b.y) : Math.max(a.x, b.x);

      const matched = edgeShifts.find((s) => {
        if (s.axis !== axis || Math.abs(s.oldCoord - coord) >= 0.008) return false;
        // Collinear overlap or direct continuation of the same partition (e.g. Matrimoniale/Maurizio divider down to Corridoio y=3.7)
        const overlap = Math.min(eMax, s.segMax) - Math.max(eMin, s.segMin);
        if (overlap > 0.04) return true;
        const touchingCont =
          Math.abs(eMin - s.segMax) < 0.04 || Math.abs(s.segMin - eMax) < 0.04;
        return touchingCont && Math.max(eMax, s.segMax) - Math.min(eMin, s.segMin) <= 4.0;
      });
      if (matched) {
        pts[i][axis] = round4(pts[i][axis] + matched.shift);
        pts[(i + 1) % n][axis] = round4(pts[(i + 1) % n][axis] + matched.shift);
        changed = true;
        shiftedIndoorSpans.push({
          axis,
          oldCoord: matched.oldCoord,
          newCoord: matched.newCoord,
          shift: matched.shift,
          segMin: eMin,
          segMax: eMax,
        });
      }
    }
    if (changed) {
      nextRoomOverrides[rmId] = {
        ...(prevOv || {}),
        polygon: ensureClockwisePolygon(cleanPolygonVertices(pts, false)),
        rects: undefined,
      };
    }
  }

  // 3) Propagate shifted indoor wall lines to touching outdoor room polygons (e.g. terrazza_est notch along bagno_1)
  for (const [key, ov] of Object.entries(nextRoomOverrides)) {
    const rmId = key as FloorPlanRoomId;
    if (!ov?.polygon || ov.polygon.length < 3) continue;
    const baseRoom = FLOORPLAN_ROOMS.find((r) => r.id === rmId);
    if (!baseRoom || !baseRoom.isOutdoor) continue;

    const pts = ensureClockwisePolygon(ov.polygon).map((p) => ({ ...p }));
    let changed = false;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const isH = Math.abs(a.y - b.y) < 0.015;
      const isV = Math.abs(a.x - b.x) < 0.015;
      if (!isH && !isV) continue;
      const axis: 'x' | 'y' = isV ? 'x' : 'y';
      const coord = isV ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
      const eMin = isV ? Math.min(a.y, b.y) : Math.min(a.x, b.x);
      const eMax = isV ? Math.max(a.y, b.y) : Math.max(a.x, b.x);

      const matched = shiftedIndoorSpans.find(
        (s) =>
          s.axis === axis &&
          Math.abs(s.oldCoord - coord) < 0.008 &&
          Math.min(eMax, s.segMax) - Math.max(eMin, s.segMin) > 0.05
      );
      if (matched) {
        pts[i][axis] = round4(pts[i][axis] + matched.shift);
        pts[(i + 1) % n][axis] = round4(pts[(i + 1) % n][axis] + matched.shift);
        changed = true;
      }
    }
    if (changed) {
      nextRoomOverrides[rmId] = {
        ...ov,
        polygon: ensureClockwisePolygon(cleanPolygonVertices(pts, false)),
        rects: undefined,
      };
    }
  }

  // 4) Keep doors sitting on shifted interior walls aligned to the shifted wall centerline
  for (const d of prevPlan.doors) {
    const doorAxis: 'x' | 'y' = d.orientation === 'v' ? 'x' : 'y';
    const matched = shiftedIndoorSpans.find(
      (s) =>
        s.axis === doorAxis &&
        Math.abs(d.pos - s.oldCoord) < 0.008 &&
        Math.min(d.end, s.segMax) - Math.max(d.start, s.segMin) > 0.05
    );
    if (!matched) continue;
    const prevDov = nextDoorOverrides[d.id];
    nextDoorOverrides[d.id] = {
      ...(prevDov || {}),
      start: round4(prevDov?.start ?? d.start),
      end: round4(prevDov?.end ?? d.end),
      pos: matched.newCoord,
    };
  }

  return {
    ...prev,
    interiorWallThicknessM: nextVal,
    roomOverrides: nextRoomOverrides,
    doorOverrides: nextDoorOverrides,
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
  const serialized = JSON.stringify(cfg);
  if (serialized.length > HOUSE_FLOORPLAN_STATE_MAX_CHARS) {
    throw new Error(
      `Configurazione mappa troppo grande (${serialized.length}/${HOUSE_FLOORPLAN_STATE_MAX_CHARS} caratteri).`
    );
  }
  const sheetCount = getVerifiedMeasureRoomIds(cfg.verifiedRoomMeasures).length;
  return {
    name: 'Configurazione Mappa Casa',
    brand: 'Sistema',
    model: 'Planimetria 2D/3D',
    category: 'altro',
    room: SYSTEM_ROOM_MAPPA,
    familyWarranty: false,
    specs: `H ${cfg.ceilingHeight.toFixed(2).replace('.', ',')} m · ${cfg.customSegments.length} quote · ${sheetCount} schede metro`,
    manualExtractText: serialized,
  };
}

function getEffectiveWallLockedSet(plan: ResolvedFloorPlanState): Set<string> {
  const locked = new Set(plan.lockedWallIds || []);
  for (const w of plan.walls) {
    if (locked.has(w.id)) continue;
    const adj = findAdjacentDoorSpallaForWall(w, plan.doors, plan.rooms);
    if (
      adj &&
      isDoorFieldLocked(adj.door, adj.side === 'before' ? 'spallaBefore' : 'spallaAfter')
    ) {
      locked.add(w.id);
      continue;
    }
    for (const rId of w.roomIds) {
      const rm = plan.rooms.find((r) => r.id === rId);
      if (!rm || rm.lockedEdges.length === 0) continue;
      const ei = findMatchingPolygonEdgeIndex(rm.polygon, w);
      if (ei !== null && rm.lockedEdges.includes(ei) && doesWallMatchRoomEdgeForLock(w, rm, ei)) {
        locked.add(w.id);
        break;
      }
    }
  }
  return locked;
}

function findMatchingResolvedWall(
  target: ResolvedWallSegment,
  candidates: ResolvedWallSegment[]
): ResolvedWallSegment | null {
  const byId = candidates.find((c) => c.id === target.id);
  if (byId) return byId;

  const isH = target.orientation === 'h';
  const isV = target.orientation === 'v';
  if (!isH && !isV) return null;

  const tCoord = isH ? (target.y1 + target.y2) / 2 : (target.x1 + target.x2) / 2;
  const tMin = isH ? Math.min(target.x1, target.x2) : Math.min(target.y1, target.y2);
  const tMax = isH ? Math.max(target.x1, target.x2) : Math.max(target.y1, target.y2);
  const tMidCross = (tMin + tMax) / 2;

  let best: ResolvedWallSegment | null = null;
  let bestScore = -1;
  for (const c of candidates) {
    if (c.orientation !== target.orientation) continue;
    if ((c.kind === 'parapet') !== (target.kind === 'parapet')) continue;
    const cCoord = isH ? (c.y1 + c.y2) / 2 : (c.x1 + c.x2) / 2;
    if (Math.abs(cCoord - tCoord) > 0.04) continue;
    const cMin = isH ? Math.min(c.x1, c.x2) : Math.min(c.y1, c.y2);
    const cMax = isH ? Math.max(c.x1, c.x2) : Math.max(c.y1, c.y2);
    const ov = Math.min(cMax, tMax) - Math.max(cMin, tMin);
    if (ov < 0.015) continue;
    const shared = c.roomIds.filter((r) => target.roomIds.includes(r)).length;
    if (shared === 0 && target.roomIds.length > 0) continue;
    const score = shared * 10 + ov - Math.abs(c.length - target.length);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  if (best) return best;

  // Fallback for rigidly translated dynamic/split walls whose coordinates and generated ID changed
  let bestTranslated: ResolvedWallSegment | null = null;
  let bestTransScore = -Infinity;
  for (const c of candidates) {
    if (c.orientation !== target.orientation) continue;
    if ((c.kind === 'parapet') !== (target.kind === 'parapet')) continue;
    const shared = c.roomIds.filter((r) => target.roomIds.includes(r)).length;
    if (target.roomIds.length > 0 && shared === 0) continue;
    const cCoord = isH ? (c.y1 + c.y2) / 2 : (c.x1 + c.x2) / 2;
    const cMin = isH ? Math.min(c.x1, c.x2) : Math.min(c.y1, c.y2);
    const cMax = isH ? Math.max(c.x1, c.x2) : Math.max(c.y1, c.y2);
    const cMidCross = (cMin + cMax) / 2;
    const sameLabel = Boolean(target.label && c.label && target.label === c.label);
    const lenDiff = Math.abs(c.length - target.length);
    const shiftDist = Math.abs(cCoord - tCoord) + Math.abs(cMidCross - tMidCross);
    const score =
      shared * 20 +
      (sameLabel ? 30 : 0) -
      lenDiff * 25 -
      shiftDist;
    if (score > bestTransScore) {
      bestTransScore = score;
      bestTranslated = c;
    }
  }
  return bestTranslated;
}

/**
 * Checks whether transitioning from prevPlan -> nextPlan preserves EVERY locked measure
 * (locked walls, locked room edges, locked doorway dimensions and spalle, and leaf thickness).
 * Rigid axis-aligned translations of a locked wall/edge/door assembly ARE permitted as long
 * as lengths, visible internal light, orientation, and room topology stay strictly invariant.
 */
export function findLockedMeasureViolations(
  prevPlan: ResolvedFloorPlanState,
  nextPlan: ResolvedFloorPlanState
): string[] {
  const violations: string[] = [];
  const pushUnique = (lbl: string) => {
    if (lbl && !violations.includes(lbl)) violations.push(lbl);
  };

  // 1. All locked walls (explicit IDs + locked door spalle + matching locked edges)
  const prevLockedWalls = getEffectiveWallLockedSet(prevPlan);
  for (const pw of prevPlan.walls) {
    if (!prevLockedWalls.has(pw.id)) continue;
    const nw = findMatchingResolvedWall(pw, nextPlan.walls);
    if (!nw || nw.orientation !== pw.orientation || Math.abs(nw.length - pw.length) >= 0.0008) {
      pushUnique(pw.label || 'Parete sicura');
      continue;
    }
    for (const rId of pw.roomIds) {
      const pr = prevPlan.rooms.find((r) => r.id === rId);
      if (!pr || pr.isOutdoor) continue;
      const prevVis = pw.visibleLengthByRoom?.[rId];
      const nextVis = nw.visibleLengthByRoom?.[rId];
      if (
        typeof prevVis === 'number' &&
        typeof nextVis === 'number' &&
        Math.abs(nextVis - prevVis) >= 0.0008
      ) {
        pushUnique(pw.label || 'Parete sicura');
        break;
      }
    }
  }

  // 2. All locked polygon edges on every room (vector & length invariant; rigid translation allowed)
  for (const pr of prevPlan.rooms) {
    if (!pr.lockedEdges || pr.lockedEdges.length === 0) continue;
    const nr = nextPlan.rooms.find((r) => r.id === pr.id);
    if (!nr) {
      pushUnique(`Stanza ${pr.shortName}`);
      continue;
    }
    const usedTargetIndices = new Set<number>();
    for (const eIdx of pr.lockedEdges) {
      if (eIdx < 0 || eIdx >= pr.polygon.length) continue;
      const pa = pr.polygon[eIdx];
      const pb = pr.polygon[(eIdx + 1) % pr.polygon.length];
      const pDx = pb.x - pa.x;
      const pDy = pb.y - pa.y;
      const pLen = Math.hypot(pDx, pDy);

      let matched = false;
      if (nr.polygon.length === pr.polygon.length && !usedTargetIndices.has(eIdx)) {
        const na = nr.polygon[eIdx];
        const nb = nr.polygon[(eIdx + 1) % nr.polygon.length];
        const nDx = nb.x - na.x;
        const nDy = nb.y - na.y;
        const nLen = Math.hypot(nDx, nDy);
        if (
          Math.abs(nDx - pDx) < 0.0008 &&
          Math.abs(nDy - pDy) < 0.0008 &&
          Math.abs(nLen - pLen) < 0.0008
        ) {
          matched = true;
          usedTargetIndices.add(eIdx);
        }
      }
      if (!matched) {
        let bestIdx = -1;
        let bestShift = Infinity;
        for (let ni = 0; ni < nr.polygon.length; ni++) {
          if (usedTargetIndices.has(ni)) continue;
          const na = nr.polygon[ni];
          const nb = nr.polygon[(ni + 1) % nr.polygon.length];
          const nDx = nb.x - na.x;
          const nDy = nb.y - na.y;
          const nLen = Math.hypot(nDx, nDy);
          if (
            Math.abs(nDx - pDx) < 0.0008 &&
            Math.abs(nDy - pDy) < 0.0008 &&
            Math.abs(nLen - pLen) < 0.0008
          ) {
            const shift = Math.hypot(na.x - pa.x, na.y - pa.y);
            if (shift < bestShift) {
              bestShift = shift;
              bestIdx = ni;
            }
          }
        }
        if (bestIdx >= 0) {
          matched = true;
          usedTargetIndices.add(bestIdx);
        }
      }
      if (!matched) {
        pushUnique(`Lato #${eIdx + 1} ${pr.shortName}`);
      }
    }
  }

  // 3. All locked doorways & locked fields (dimensions & spalle invariant; rigid translation allowed)
  for (const pd of prevPlan.doors) {
    const hasAnyDoorLock = Boolean(
      pd.locked || (pd.lockedFields && Object.values(pd.lockedFields).some(Boolean))
    );
    if (!hasAnyDoorLock) continue;
    const nd = nextPlan.doors.find((d) => d.id === pd.id);
    if (!nd || nd.orientation !== pd.orientation) {
      pushUnique(pd.label || pd.id);
      continue;
    }
    const pb = getDoorWallBoundsDetailed(pd, prevPlan.rooms, prevPlan.walls, prevPlan);
    const nb = getDoorWallBoundsDetailed(nd, nextPlan.rooms, nextPlan.walls, nextPlan);
    const pSpBefore = Math.max(0, round3(pd.start - pb.min));
    const nSpBefore = Math.max(0, round3(nd.start - nb.min));
    const pSpAfter = Math.max(0, round3(pb.max - pd.end));
    const nSpAfter = Math.max(0, round3(nb.max - nd.end));
    const pW = round3(pd.end - pd.start);
    const nW = round3(nd.end - nd.start);

    if ((pd.locked || isDoorFieldLocked(pd, 'width')) && Math.abs(nW - pW) >= 0.0008) {
      pushUnique(`${pd.label || pd.id} (larghezza)`);
    }
    if ((pd.locked || isDoorFieldLocked(pd, 'spallaBefore')) && Math.abs(nSpBefore - pSpBefore) >= 0.0008) {
      const hasIntactThroughWall =
        !pd.locked &&
        !pd.lockedFields?.spallaBefore &&
        nSpBefore > pSpBefore &&
        prevPlan.walls.some((pw) => {
          if (pw.orientation !== pd.orientation) return false;
          const pPos = pw.orientation === 'h' ? (pw.y1 + pw.y2) / 2 : (pw.x1 + pw.x2) / 2;
          if (Math.abs(pPos - pd.pos) >= 0.04) return false;
          const pLo = pw.orientation === 'h' ? Math.min(pw.x1, pw.x2) : Math.min(pw.y1, pw.y2);
          const pHi = pw.orientation === 'h' ? Math.max(pw.x1, pw.x2) : Math.max(pw.y1, pw.y2);
          if (Math.abs(pHi - pd.start) >= 0.06 || pLo >= pb.rawMin - 0.1) return false;
          const nw = findMatchingResolvedWall(pw, nextPlan.walls);
          if (!nw) return false;
          return Math.abs(nw.length - pw.length) < 0.0008;
        });
      if (!hasIntactThroughWall) {
        pushUnique(`${pd.label || pd.id} (spalla ${pd.orientation === 'h' ? 'sx' : 'N'})`);
      }
    }
    if ((pd.locked || isDoorFieldLocked(pd, 'spallaAfter')) && Math.abs(nSpAfter - pSpAfter) >= 0.0008) {
      const hasIntactThroughWall =
        !pd.locked &&
        !pd.lockedFields?.spallaAfter &&
        nSpAfter > pSpAfter &&
        prevPlan.walls.some((pw) => {
          if (pw.orientation !== pd.orientation) return false;
          const pPos = pw.orientation === 'h' ? (pw.y1 + pw.y2) / 2 : (pw.x1 + pw.x2) / 2;
          if (Math.abs(pPos - pd.pos) >= 0.04) return false;
          const pLo = pw.orientation === 'h' ? Math.min(pw.x1, pw.x2) : Math.min(pw.y1, pw.y2);
          const pHi = pw.orientation === 'h' ? Math.max(pw.x1, pw.x2) : Math.max(pw.y1, pw.y2);
          if (Math.abs(pLo - pd.end) >= 0.06 || pHi <= pb.rawMax + 0.1) return false;
          const nw = findMatchingResolvedWall(pw, nextPlan.walls);
          if (!nw) return false;
          return Math.abs(nw.length - pw.length) < 0.0008;
        });
      if (!hasIntactThroughWall) {
        pushUnique(`${pd.label || pd.id} (spalla ${pd.orientation === 'h' ? 'dx' : 'S'})`);
      }
    }
    if (isDoorFieldLocked(pd, 'height') && Math.abs((nd.heightM ?? 0) - (pd.heightM ?? 0)) >= 0.005) {
      pushUnique(`${pd.label || pd.id} (altezza)`);
    }
    if (isDoorFieldLocked(pd, 'frameTop') && Math.abs((nd.frameTopM ?? 0) - (pd.frameTopM ?? 0)) >= 0.0008) {
      pushUnique(`${pd.label || pd.id} (cornice sopra)`);
    }
    if (isDoorFieldLocked(pd, 'frameSide') && Math.abs((nd.frameSideM ?? 0) - (pd.frameSideM ?? 0)) >= 0.0008) {
      pushUnique(`${pd.label || pd.id} (cornice lati)`);
    }
    if (
      isDoorFieldLocked(pd, 'leafThickness') &&
      Math.abs((nd.leafThicknessM ?? 0) - (pd.leafThicknessM ?? 0)) >= 0.0008
    ) {
      pushUnique(`${pd.label || pd.id} (spessore)`);
    }
  }

  return violations;
}

export function validateCustomizationPreservesLocks(
  prevPlan: ResolvedFloorPlanState,
  nextCustomization: HouseFloorplanCustomization
): string[] {
  const nextPlan = resolveFloorPlanStateInternal(nextCustomization, { structuralOnly: true });
  return findLockedMeasureViolations(prevPlan, nextPlan);
}

export interface DeducedWallConflictItem {
  key: string;
  id: string;
  kind: 'wall' | 'door' | 'edge';
  roomId?: FloorPlanRoomId;
  label: string;
  measureLabel: string;
  lengthChanged: boolean;
  deltaCm: number;
}

export interface DeducedWallDiagnostic {
  deducedCm: number;
  enteredCm: number;
  deltaCm: number;
  byAnchor: {
    start: DeducedWallConflictItem[];
    end: DeducedWallConflictItem[];
  };
  causalItems: DeducedWallConflictItem[];
}

export function findLockedMeasureViolationItems(
  prevPlan: ResolvedFloorPlanState,
  nextPlan: ResolvedFloorPlanState
): DeducedWallConflictItem[] {
  const items: DeducedWallConflictItem[] = [];
  const seen = new Set<string>();
  const pushItem = (item: DeducedWallConflictItem) => {
    if (seen.has(item.key)) return;
    seen.add(item.key);
    items.push(item);
  };

  const prevLockedWalls = getEffectiveWallLockedSet(prevPlan);
  for (const pw of prevPlan.walls) {
    if (!prevLockedWalls.has(pw.id)) continue;
    const nw = findMatchingResolvedWall(pw, nextPlan.walls);
    const primaryRoom = pw.roomIds.find((rId) => {
      const rm = prevPlan.rooms.find((r) => r.id === rId);
      return rm && !rm.isOutdoor;
    }) ?? pw.roomIds[0];
    const prevVis = getWallVisibleLengthM(pw, primaryRoom);
    const nextVis = nw ? getWallVisibleLengthM(nw, primaryRoom) : prevVis;
    const rawDiff = nw ? Math.abs(nw.length - pw.length) : 99;
    let visDiff = nw ? Math.abs(nextVis - prevVis) : 99;
    for (const rId of pw.roomIds) {
      const rm = prevPlan.rooms.find((r) => r.id === rId);
      if (!rm || rm.isOutdoor) continue;
      const pv = pw.visibleLengthByRoom?.[rId];
      const nv = nw?.visibleLengthByRoom?.[rId];
      if (typeof pv === 'number' && typeof nv === 'number') {
        visDiff = Math.max(visDiff, Math.abs(nv - pv));
      }
    }
    const orientChanged = !nw || nw.orientation !== pw.orientation;
    const lenChanged = !nw || orientChanged || rawDiff >= 0.0008 || visDiff >= 0.0008;

    if (lenChanged) {
      pushItem({
        key: `wall:${pw.id}`,
        id: pw.id,
        kind: 'wall',
        roomId: primaryRoom,
        label: pw.label || 'Parete sicura',
        measureLabel: formatHumanMeasurement(prevVis),
        lengthChanged: true,
        deltaCm: nw ? Math.round((nextVis - prevVis) * 1000) / 10 : 0,
      });
    }
  }

  for (const pd of prevPlan.doors) {
    const hasAnyDoorLock = Boolean(
      pd.locked || (pd.lockedFields && Object.values(pd.lockedFields).some(Boolean))
    );
    if (!hasAnyDoorLock) continue;
    const nd = nextPlan.doors.find((d) => d.id === pd.id);
    const pb = getDoorWallBoundsDetailed(pd, prevPlan.rooms, prevPlan.walls, prevPlan);
    const nb = nd ? getDoorWallBoundsDetailed(nd, nextPlan.rooms, nextPlan.walls, nextPlan) : null;
    const pW = round3(pd.end - pd.start);
    const nW = nd ? round3(nd.end - nd.start) : pW;
    const pSpBefore = Math.max(0, round3(pd.start - pb.min));
    const nSpBefore = nd && nb ? Math.max(0, round3(nd.start - nb.min)) : pSpBefore;
    const pSpAfter = Math.max(0, round3(pb.max - pd.end));
    const nSpAfter = nd && nb ? Math.max(0, round3(nb.max - nd.end)) : pSpAfter;

    const widthChanged =
      !nd || ((Boolean(pd.locked) || isDoorFieldLocked(pd, 'width')) && Math.abs(nW - pW) >= 0.0008);
    const spBeforeChanged =
      !nd ||
      ((Boolean(pd.locked) || isDoorFieldLocked(pd, 'spallaBefore')) &&
        Math.abs(nSpBefore - pSpBefore) >= 0.0008);
    const spAfterChanged =
      !nd ||
      ((Boolean(pd.locked) || isDoorFieldLocked(pd, 'spallaAfter')) &&
        Math.abs(nSpAfter - pSpAfter) >= 0.0008);
    const specChanged =
      !nd ||
      nd.orientation !== pd.orientation ||
      (isDoorFieldLocked(pd, 'height') && Math.abs((nd.heightM ?? 0) - (pd.heightM ?? 0)) >= 0.005) ||
      (isDoorFieldLocked(pd, 'frameTop') && Math.abs((nd.frameTopM ?? 0) - (pd.frameTopM ?? 0)) >= 0.0008) ||
      (isDoorFieldLocked(pd, 'frameSide') && Math.abs((nd.frameSideM ?? 0) - (pd.frameSideM ?? 0)) >= 0.0008) ||
      (isDoorFieldLocked(pd, 'leafThickness') &&
        Math.abs((nd.leafThicknessM ?? 0) - (pd.leafThicknessM ?? 0)) >= 0.0008);

    if (widthChanged || spBeforeChanged || spAfterChanged || specChanged) {
      pushItem({
        key: `door:${pd.id}`,
        id: pd.id,
        kind: 'door',
        label: pd.label || pd.id,
        measureLabel: formatHumanMeasurement(pW),
        lengthChanged: widthChanged || spBeforeChanged || spAfterChanged,
        deltaCm: nd ? Math.round((nW - pW) * 1000) / 10 : 0,
      });
    }
  }

  for (const pr of prevPlan.rooms) {
    if (!pr.lockedEdges || pr.lockedEdges.length === 0) continue;
    const nr = nextPlan.rooms.find((r) => r.id === pr.id);
    const usedIndices = new Set<number>();
    for (const eIdx of pr.lockedEdges) {
      if (eIdx < 0 || eIdx >= pr.polygon.length) continue;
      const pa = pr.polygon[eIdx];
      const pb = pr.polygon[(eIdx + 1) % pr.polygon.length];
      const pDx = pb.x - pa.x;
      const pDy = pb.y - pa.y;
      const pLen = Math.hypot(pDx, pDy);
      let matched = false;
      if (nr) {
        for (let ni = 0; ni < nr.polygon.length; ni++) {
          if (usedIndices.has(ni)) continue;
          const na = nr.polygon[ni];
          const nb = nr.polygon[(ni + 1) % nr.polygon.length];
          const nDx = nb.x - na.x;
          const nDy = nb.y - na.y;
          const nLen = Math.hypot(nDx, nDy);
          if (
            Math.abs(nDx - pDx) < 0.0008 &&
            Math.abs(nDy - pDy) < 0.0008 &&
            Math.abs(nLen - pLen) < 0.0008
          ) {
            matched = true;
            usedIndices.add(ni);
            break;
          }
        }
      }
      if (!matched) {
        const matchingWall = prevPlan.walls.find(
          (w) =>
            w.roomIds.includes(pr.id) &&
            findMatchingPolygonEdgeIndex(pr.polygon, w) === eIdx &&
            doesWallMatchRoomEdgeForLock(w, pr, eIdx)
        );
        if (matchingWall && seen.has(`wall:${matchingWall.id}`)) continue;
        const nLen =
          nr && eIdx < nr.polygon.length
            ? Math.hypot(
                nr.polygon[(eIdx + 1) % nr.polygon.length].x - nr.polygon[eIdx].x,
                nr.polygon[(eIdx + 1) % nr.polygon.length].y - nr.polygon[eIdx].y
              )
            : pLen;
        pushItem({
          key: matchingWall ? `wall:${matchingWall.id}` : `edge:${pr.id}:${eIdx}`,
          id: matchingWall ? matchingWall.id : `${pr.id}:${eIdx}`,
          kind: matchingWall ? 'wall' : 'edge',
          roomId: pr.id,
          label: matchingWall?.label || `Lato #${eIdx + 1} ${pr.shortName}`,
          measureLabel: formatHumanMeasurement(
            matchingWall ? getWallVisibleLengthM(matchingWall, pr.id) : pLen
          ),
          lengthChanged: Math.abs(nLen - pLen) >= 0.0008,
          deltaCm: Math.round((nLen - pLen) * 1000) / 10,
        });
      }
    }
  }

  return items;
}

export function diagnoseDeducedWallChange(
  plan: ResolvedFloorPlanState,
  customization: HouseFloorplanCustomization,
  wall: ResolvedWallSegment,
  targetVisibleCm: number,
  activeRoom?: ResolvedFloorPlanRoom | null,
  activeEdgeIndex?: number | null,
  displayRoomId?: FloorPlanRoomId | null
): DeducedWallDiagnostic {
  const curVisM = getWallVisibleLengthM(wall, displayRoomId ?? activeRoom?.id);
  const deducedCm = Math.round(curVisM * 1000) / 10;
  const enteredCm = Math.round(targetVisibleCm * 10) / 10;
  const deltaCm = Math.round((enteredCm - deducedCm) * 10) / 10;
  const deltaM = round3((enteredCm - deducedCm) / 100);

  const testAnchor = (anchorSide: 'start' | 'end'): DeducedWallConflictItem[] => {
    if (Math.abs(deltaM) < 0.0005) return [];
    const { nextCustomization: cand } = buildWallMeasureEditCandidate(customization, plan, {
      wall,
      targetVisibleCm,
      anchor: anchorSide,
      displayRoomId,
      activeRoom,
      activeEdgeIndex,
    });
    if (!cand) return [];
    const nextPlan = resolveFloorPlanStateInternal(cand, { structuralOnly: true });
    return findLockedMeasureViolationItems(plan, nextPlan);
  };

  const startItems = testAnchor('start');
  const endItems = testAnchor('end');

  const combinedMap = new Map<string, DeducedWallConflictItem>();
  for (const item of [...startItems, ...endItems]) {
    if (item.id === wall.id) continue;
    const prev = combinedMap.get(item.key);
    if (!prev || (!prev.lengthChanged && item.lengthChanged)) {
      combinedMap.set(item.key, item);
    }
  }
  const allCombined = Array.from(combinedMap.values());
  const directChain = allCombined.filter((it) => it.lengthChanged);
  const causalItems = directChain.length > 0 ? directChain : allCombined;

  return {
    deducedCm,
    enteredCm,
    deltaCm,
    byAnchor: { start: startItems, end: endItems },
    causalItems,
  };
}

export function validateRoomPolygonPreservesLocks(
  prevCustomization: HouseFloorplanCustomization,
  prevPlan: ResolvedFloorPlanState,
  roomId: FloorPlanRoomId,
  nextPolygon: FloorPoint[]
): string[] {
  if (
    nextPolygon.length < 3 ||
    computePolygonArea(nextPolygon) < 0.15 ||
    hasPolygonSelfIntersection(nextPolygon)
  ) {
    return ['Geometria non valida'];
  }
  const candidateCfg: HouseFloorplanCustomization = {
    ...prevCustomization,
    roomOverrides: {
      ...prevCustomization.roomOverrides,
      [roomId]: {
        ...prevCustomization.roomOverrides[roomId],
        polygon: nextPolygon,
        rects: undefined,
      },
    },
  };
  return validateCustomizationPreservesLocks(prevPlan, candidateCfg);
}

export interface DeducedSafeWallsResult {
  autoSafeWallIds: string[];
  autoSafeDoorIds: string[];
  autoSafeRoomIds: FloorPlanRoomId[];
  wallsByRoom: Partial<Record<FloorPlanRoomId, ResolvedWallSegment[]>>;
}

function didPlanGeometryChange(a: ResolvedFloorPlanState, b: ResolvedFloorPlanState): boolean {
  if (a.doors.length !== b.doors.length || a.rooms.length !== b.rooms.length) return true;
  for (let i = 0; i < a.doors.length; i++) {
    const da = a.doors[i];
    const db = b.doors[i];
    if (
      !db ||
      da.id !== db.id ||
      Math.abs(da.pos - db.pos) >= 0.0005 ||
      Math.abs(da.start - db.start) >= 0.0005 ||
      Math.abs(da.end - db.end) >= 0.0005
    ) {
      return true;
    }
  }
  for (let i = 0; i < a.rooms.length; i++) {
    const ra = a.rooms[i];
    const rb = b.rooms[i];
    if (!rb || ra.polygon.length !== rb.polygon.length) return true;
    for (let j = 0; j < ra.polygon.length; j++) {
      if (
        Math.abs(ra.polygon[j].x - rb.polygon[j].x) >= 0.0005 ||
        Math.abs(ra.polygon[j].y - rb.polygon[j].y) >= 0.0005
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks every room and opening in the resolved plan. If no valid geometric edit remains without
 * altering at least one already-locked measure, every remaining unlocked wall segment / door / vetrata
 * is deduced as safe ("sicura dedotta").
 */
export function computeDeducedSafeWalls(
  plan: ResolvedFloorPlanState,
  customization: HouseFloorplanCustomization
): DeducedSafeWallsResult {
  const lockedSet = getEffectiveWallLockedSet(plan);
  const autoSafeSet = new Set<string>();
  const autoSafeDoorSet = new Set<string>();
  const autoSafeRoomIds: FloorPlanRoomId[] = [];
  const wallsByRoom: Partial<Record<FloorPlanRoomId, ResolvedWallSegment[]>> = {};

  const testCandidate = (cand: HouseFloorplanCustomization | null): boolean => {
    if (!cand) return false;
    const nextPlan = resolveFloorPlanStateInternal(cand, { structuralOnly: true });
    if (!didPlanGeometryChange(plan, nextPlan)) return false;
    return findLockedMeasureViolations(plan, nextPlan).length === 0;
  };

  const canDoorBeSafelyEdited = (d: FloorDoorway): boolean => {
    const b = getDoorWallBounds(d, plan.rooms, plan.walls, plan);
    const curBefore = Math.max(0, round3(d.start - b.min));
    const curW = Math.max(0.3, round3(d.end - d.start));
    const curAfter = Math.max(0, round3(b.max - d.end));

    // Try sliding door along wall (total span fixed)
    if (!d.locked && !isDoorFieldLocked(d, 'spallaBefore') && !isDoorFieldLocked(d, 'spallaAfter')) {
      for (const delta of [0.05, -0.05]) {
        if (curBefore + delta < 0 || curAfter - delta < 0) continue;
        const cand = applyDoorAndSpalleAdaptation(customization, plan, {
          doorId: d.id,
          spallaBeforeM: round3(curBefore + delta),
          doorWidthM: curW,
          spallaAfterM: round3(curAfter - delta),
          anchorSide: 'start',
        });
        if (testCandidate(cand)) return true;
      }
    }

    // Try resizing door width
    if (!d.locked && !isDoorFieldLocked(d, 'width')) {
      for (const delta of [0.05, -0.05]) {
        const nextW = round3(curW + delta);
        if (nextW < 0.3) continue;
        if (!isDoorFieldLocked(d, 'spallaAfter') && curAfter - delta >= 0) {
          if (
            testCandidate(
              applyDoorAndSpalleAdaptation(customization, plan, {
                doorId: d.id,
                spallaBeforeM: curBefore,
                doorWidthM: nextW,
                spallaAfterM: round3(curAfter - delta),
                anchorSide: 'start',
              })
            )
          ) {
            return true;
          }
        }
        if (!isDoorFieldLocked(d, 'spallaBefore') && curBefore - delta >= 0) {
          if (
            testCandidate(
              applyDoorAndSpalleAdaptation(customization, plan, {
                doorId: d.id,
                spallaBeforeM: round3(curBefore - delta),
                doorWidthM: nextW,
                spallaAfterM: curAfter,
                anchorSide: 'end',
              })
            )
          ) {
            return true;
          }
        }
        for (const anchorSide of ['start', 'end'] as const) {
          if (
            testCandidate(
              applyDoorAndSpalleAdaptation(customization, plan, {
                doorId: d.id,
                spallaBeforeM: curBefore,
                doorWidthM: nextW,
                spallaAfterM: curAfter,
                anchorSide,
              })
            )
          ) {
            return true;
          }
        }
      }
    }

    return false;
  };

  for (const d of plan.doors) {
    if (d.locked || isDoorFieldLocked(d, 'width')) continue;
    if (!canDoorBeSafelyEdited(d)) {
      autoSafeDoorSet.add(d.id);
    }
  }

  for (const room of plan.rooms) {
    const roomWalls = plan.walls.filter((w) => w.roomIds.includes(room.id));
    const unlockedWalls = roomWalls.filter((w) => !lockedSet.has(w.id));
    if (unlockedWalls.length === 0) continue;

    // Must already have at least one constraint anchor (or locked edge/door) in this room,
    // otherwise all rooms with 0 locks would appear "unconstrained" — verify edits anyway!
    let hasValidOperation = false;

    // 1. Test unlocked doors / spalle on room boundary
    for (const d of plan.doors) {
      if (!isDoorOnRoomBoundary(d, room)) continue;
      if (canDoorBeSafelyEdited(d)) {
        hasValidOperation = true;
        break;
      }
    }
    if (hasValidOperation) continue;

    // 2. Test unlocked wall segments (door spalle or full edges)
    for (const w of unlockedWalls) {
      const adj = findAdjacentDoorSpallaForWall(w, plan.doors, plan.rooms);
      if (adj) {
        const b = getDoorWallBounds(adj.door, plan.rooms, plan.walls, plan);
        const doorW = Math.max(0.3, round3(adj.door.end - adj.door.start));
        const curSp = round3(w.length);
        const oppSp = Math.max(
          0,
          round3(adj.side === 'before' ? b.max - adj.door.end : adj.door.start - b.min)
        );
        for (const delta of [0.05, -0.05, -0.02]) {
          const nextSp = round3(curSp + delta);
          if (nextSp < 0) continue;
          const spBeforeM = adj.side === 'before' ? nextSp : oppSp;
          const spAfterM = adj.side === 'after' ? nextSp : oppSp;
          for (const anchorSide of ['start', 'end'] as const) {
            if (
              testCandidate(
                applyDoorAndSpalleAdaptation(customization, plan, {
                  doorId: adj.door.id,
                  spallaBeforeM: spBeforeM,
                  doorWidthM: doorW,
                  spallaAfterM: spAfterM,
                  anchorSide,
                })
              )
            ) {
              hasValidOperation = true;
              break;
            }
          }
          if (hasValidOperation) break;
        }
        if (hasValidOperation) break;
      }
    }
    if (hasValidOperation) continue;

    // 3. Test every unlocked polygon edge (resize start/end AND perpendicular offset)
    const poly = ensureClockwisePolygon(room.polygon);
    for (let edgeIdx = 0; edgeIdx < poly.length; edgeIdx++) {
      if (room.lockedEdges.includes(edgeIdx)) continue;
      const curEdgeLen = getPolygonEdgeNormal(poly, edgeIdx).length;
      if (curEdgeLen < 0.05) continue;

      for (const delta of [0.05, -0.05]) {
        const nextLen = round3(curEdgeLen + delta);
        if (nextLen >= 0.2) {
          for (const anchor of ['start', 'end'] as const) {
            const cand = !room.isOutdoor
              ? resizeRoomEdgeWithPropagation(customization, plan, {
                  roomId: room.id,
                  edgeIndex: edgeIdx,
                  targetLengthM: nextLen,
                  anchor,
                  syncTouchingWalls: true,
                })
              : {
                  ...customization,
                  roomOverrides: {
                    ...customization.roomOverrides,
                    [room.id]: {
                      ...customization.roomOverrides[room.id],
                      polygon: resizePolygonEdgeLength(poly, edgeIdx, nextLen, anchor),
                      rects: undefined,
                    },
                  },
                };
            if (testCandidate(cand)) {
              hasValidOperation = true;
              break;
            }
          }
          if (hasValidOperation) break;
        }

        const offPoly = offsetPolygonEdge(poly, edgeIdx, delta);
        if (
          computePolygonArea(offPoly) >= 0.15 &&
          !hasPolygonSelfIntersection(offPoly) &&
          testCandidate({
            ...customization,
            roomOverrides: {
              ...customization.roomOverrides,
              [room.id]: {
                ...customization.roomOverrides[room.id],
                polygon: offPoly,
                rects: undefined,
              },
            },
          })
        ) {
          hasValidOperation = true;
          break;
        }
      }
      if (hasValidOperation) break;
    }

    if (!hasValidOperation) {
      autoSafeRoomIds.push(room.id);
      wallsByRoom[room.id] = unlockedWalls;
      for (const w of unlockedWalls) {
        autoSafeSet.add(w.id);
      }
    }
  }

  return {
    autoSafeWallIds: Array.from(autoSafeSet),
    autoSafeDoorIds: Array.from(autoSafeDoorSet),
    autoSafeRoomIds,
    wallsByRoom,
  };
}

/**
 * Promotes a list of deduced-safe walls into official saved locks (lockedWallIds,
 * adjacent door spalle lockedFields, and 1-to-1 matching room lockedEdges).
 */
export function lockWallsInCustomization(
  prev: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  wallsToLock: ResolvedWallSegment[]
): HouseFloorplanCustomization {
  if (wallsToLock.length === 0) return prev;
  const nextWallLocks = new Set<string>(prev.lockedWallIds || []);
  const nextDoorOverrides: Record<string, DoorOverride> = { ...(prev.doorOverrides || {}) };
  const nextRoomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>> = {
    ...prev.roomOverrides,
  };

  for (const wall of wallsToLock) {
    nextWallLocks.add(wall.id);
    const adj = findAdjacentDoorSpallaForWall(wall, plan.doors, plan.rooms);
    if (adj) {
      const field: keyof DoorLockedFields =
        adj.side === 'before' ? 'spallaBefore' : 'spallaAfter';
      const prevOv = nextDoorOverrides[adj.door.id];
      const nextFields: DoorLockedFields = {
        ...(prevOv?.lockedFields || {}),
        [field]: true,
      };
      nextDoorOverrides[adj.door.id] = {
        ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
        start: prevOv?.start ?? round3(adj.door.start),
        end: prevOv?.end ?? round3(adj.door.end),
        ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
        ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
        ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
        ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
        ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
        ...(prevOv?.locked ? { locked: true } : {}),
        lockedFields: nextFields,
      };
    }

    for (const rId of wall.roomIds) {
      const rm = plan.rooms.find((r) => r.id === rId);
      if (!rm) continue;
      const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
      if (ei !== null && doesWallMatchRoomEdgeForLock(wall, rm, ei)) {
        const curEdges = nextRoomOverrides[rId]?.lockedEdges || [];
        if (!curEdges.includes(ei)) {
          nextRoomOverrides[rId] = {
            ...nextRoomOverrides[rId],
            lockedEdges: [...curEdges, ei].sort((a, b) => a - b),
          };
        }
      }
    }
  }

  return {
    ...prev,
    roomOverrides: nextRoomOverrides,
    doorOverrides: nextDoorOverrides,
    lockedWallIds: Array.from(nextWallLocks),
  };
}

function applySingleAxisGroupMove(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  selection: readonly MultiSelectTarget[],
  moveAxis: 'x' | 'y',
  delta: number
): HouseFloorplanCustomization | null {
  if (Math.abs(delta) < 0.0005) return prevCustomization;

  const expectedWallOrient: 'v' | 'h' = moveAxis === 'x' ? 'v' : 'h';
  const expectedSlideDoorOrient: 'v' | 'h' = moveAxis === 'x' ? 'h' : 'v';

  const nextRoomOverrides: Partial<Record<FloorPlanRoomId, RoomOverride>> = {
    ...prevCustomization.roomOverrides,
  };
  const nextDoorOverrides: Record<string, DoorOverride> = {
    ...(prevCustomization.doorOverrides || {}),
  };

  interface BoundaryShiftSpan {
    coord: number;
    min: number;
    max: number;
    fromDoorOnly: boolean;
  }

  const rawSpans: BoundaryShiftSpan[] = [];
  const selectedWalls = selection
    .filter((s) => s.kind === 'wall')
    .map((s) => plan.walls.find((w) => w.id === s.id))
    .filter((w): w is ResolvedWallSegment => Boolean(w));
  const selectedDoors = selection
    .filter((s) => s.kind === 'door')
    .map((s) => plan.doors.find((d) => d.id === s.id))
    .filter((d): d is FloorDoorway => Boolean(d));
  const selectedEdges = selection
    .filter((s) => s.kind === 'edge' && s.roomId !== undefined && s.edgeIndex !== undefined)
    .map((s) => {
      const rm = plan.rooms.find((r) => r.id === s.roomId);
      if (!rm || s.edgeIndex! < 0 || s.edgeIndex! >= rm.polygon.length) return null;
      return { room: rm, edgeIndex: s.edgeIndex! };
    })
    .filter((x): x is { room: ResolvedFloorPlanRoom; edgeIndex: number } => Boolean(x));

  const expandSpanToTouchingRoomCorners = (
    coord: number,
    initMin: number,
    initMax: number,
    roomIds: FloorPlanRoomId[]
  ) => {
    let sMin = initMin;
    let sMax = initMax;
    const candidateRooms =
      roomIds.length > 0
        ? plan.rooms.filter((r) => roomIds.includes(r.id))
        : plan.rooms;
    for (const rm of candidateRooms) {
      const poly = ensureClockwisePolygon(rm.polygon);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const aM = moveAxis === 'x' ? a.x : a.y;
        const bM = moveAxis === 'x' ? b.x : b.y;
        if (Math.abs(aM - coord) >= 0.025 || Math.abs(bM - coord) >= 0.025) continue;
        const eMin = Math.min(moveAxis === 'x' ? a.y : a.x, moveAxis === 'x' ? b.y : b.x);
        const eMax = Math.max(moveAxis === 'x' ? a.y : a.x, moveAxis === 'x' ? b.y : b.x);
        if (Math.min(eMax, initMax) - Math.max(eMin, initMin) <= 0.02) continue;
        if (eMin >= initMin - 0.085 && eMin <= initMin + 0.015) {
          sMin = Math.min(sMin, eMin);
        }
        if (eMax <= initMax + 0.085 && eMax >= initMax - 0.015) {
          sMax = Math.max(sMax, eMax);
        }
      }
    }
    return { min: round3(sMin), max: round3(sMax) };
  };

  for (const w of selectedWalls) {
    if (w.orientation !== expectedWallOrient) continue;
    const coord = round3(moveAxis === 'x' ? (w.x1 + w.x2) / 2 : (w.y1 + w.y2) / 2);
    const wMin = round3(moveAxis === 'x' ? Math.min(w.y1, w.y2) : Math.min(w.x1, w.x2));
    const wMax = round3(moveAxis === 'x' ? Math.max(w.y1, w.y2) : Math.max(w.x1, w.x2));
    const expanded = expandSpanToTouchingRoomCorners(coord, wMin, wMax, w.roomIds);
    rawSpans.push({ coord, min: expanded.min, max: expanded.max, fromDoorOnly: false });
  }

  for (const { room, edgeIndex } of selectedEdges) {
    const a = room.polygon[edgeIndex];
    const b = room.polygon[(edgeIndex + 1) % room.polygon.length];
    const isPerp =
      moveAxis === 'x' ? Math.abs(a.x - b.x) < 0.02 : Math.abs(a.y - b.y) < 0.02;
    if (isPerp) {
      const coord = round3(moveAxis === 'x' ? (a.x + b.x) / 2 : (a.y + b.y) / 2);
      const eMin = round3(Math.min(moveAxis === 'x' ? a.y : a.x, moveAxis === 'x' ? b.y : b.x));
      const eMax = round3(Math.max(moveAxis === 'x' ? a.y : a.x, moveAxis === 'x' ? b.y : b.x));
      rawSpans.push({ coord, min: eMin, max: eMax, fromDoorOnly: false });
    } else {
      // Diagonal or non-orthogonal selected edge: shift both endpoints directly
      const curPoly = ensureClockwisePolygon(nextRoomOverrides[room.id]?.polygon || room.polygon);
      if (curPoly.length === room.polygon.length) {
        const nextPoly = curPoly.map((pt, idx) =>
          idx === edgeIndex || idx === (edgeIndex + 1) % curPoly.length
            ? moveAxis === 'x'
              ? { x: round3(pt.x + delta), y: pt.y }
              : { x: pt.x, y: round3(pt.y + delta) }
            : pt
        );
        if (
          computePolygonArea(nextPoly) >= 0.15 &&
          !hasPolygonSelfIntersection(nextPoly)
        ) {
          nextRoomOverrides[room.id] = {
            ...nextRoomOverrides[room.id],
            polygon: ensureClockwisePolygon(nextPoly),
            rects: undefined,
          };
        } else {
          return null;
        }
      }
    }
  }

  // Doors shift walls perpendicularly ONLY when explicitly grouped with a wall or room edge;
  // moving doors alone keeps all host walls and neighboring rooms 100% unchanged.
  if (selectedWalls.length > 0 || selectedEdges.length > 0) {
    for (const d of selectedDoors) {
      if (d.orientation !== expectedWallOrient) continue;
      const b = getDoorWallBoundsDetailed(d, plan.rooms, plan.walls);
      rawSpans.push({
        coord: round3(d.pos),
        min: round3(b.rawMin),
        max: round3(b.rawMax),
        fromDoorOnly: true,
      });
    }
  }

  // Group & merge collinear boundary spans along each coordinate line
  const coordGroups: { coord: number; spans: BoundaryShiftSpan[] }[] = [];
  for (const sp of rawSpans) {
    const grp = coordGroups.find((g) => Math.abs(g.coord - sp.coord) < 0.025);
    if (grp) grp.spans.push(sp);
    else coordGroups.push({ coord: sp.coord, spans: [sp] });
  }

  // Sort in delta order so leading walls move first before trailing ones
  coordGroups.sort((a, b) => (delta >= 0 ? b.coord - a.coord : a.coord - b.coord));

  for (const grp of coordGroups) {
    const oldCoord = grp.coord;
    const newCoord = round3(oldCoord + delta);
    const sortedSpans = [...grp.spans].sort((a, b) => a.min - b.min || a.max - b.max);
    const merged: { min: number; max: number }[] = [];

    for (const sp of sortedSpans) {
      const last = merged[merged.length - 1];
      if (!last) {
        merged.push({ min: sp.min, max: sp.max });
        continue;
      }
      // If gap matches an included door or < 0.04m, merge spans
      const bridgedByDoor = selectedDoors.some(
        (d) =>
          d.orientation === expectedWallOrient &&
          Math.abs(d.pos - oldCoord) < 0.03 &&
          d.start <= last.max + 0.08 &&
          d.end >= sp.min - 0.08
      );
      if (sp.min - last.max <= 0.04 || bridgedByDoor) {
        last.max = Math.max(last.max, sp.max);
      } else {
        merged.push({ min: sp.min, max: sp.max });
      }
    }

    for (const span of merged) {
      const shiftedIndoors: ResolvedFloorPlanRoom[] = [];
      for (const room of plan.rooms) {
        if (room.isOutdoor) continue;
        const basePoly = nextRoomOverrides[room.id]?.polygon || room.polygon;
        const shifted = shiftRoomPolygonBoundarySpan(
          basePoly,
          moveAxis,
          oldCoord,
          newCoord,
          span.min,
          span.max
        );
        if (shifted) {
          shiftedIndoors.push(room);
          nextRoomOverrides[room.id] = {
            ...nextRoomOverrides[room.id],
            polygon: shifted,
            rects: undefined,
          };
        }
      }

      if (shiftedIndoors.length > 0) {
        shiftTouchingOutdoorTerraces(
          plan,
          nextRoomOverrides,
          moveAxis,
          oldCoord,
          newCoord,
          span,
          shiftedIndoors
        );
      } else {
        // Handle outdoor terrace edge/parapet directly selected without adjacent indoor room
        for (const tRoom of plan.rooms) {
          if (!tRoom.isOutdoor) continue;
          const basePoly = nextRoomOverrides[tRoom.id]?.polygon || tRoom.polygon;
          const shifted = shiftRoomPolygonBoundarySpan(
            basePoly,
            moveAxis,
            oldCoord,
            newCoord,
            span.min,
            span.max
          );
          if (shifted) {
            nextRoomOverrides[tRoom.id] = {
              ...nextRoomOverrides[tRoom.id],
              polygon: shifted,
              rects: undefined,
            };
          }
        }
      }

      // Keep any doors sitting ON this shifted wall line attached
      for (const door of plan.doors) {
        if (door.orientation !== expectedWallOrient) continue;
        if (Math.abs(door.pos - oldCoord) >= 0.025) continue;
        const overlap = Math.min(door.end, span.max) - Math.max(door.start, span.min);
        if (overlap <= 0.05) continue;
        const prevOv = nextDoorOverrides[door.id];
        nextDoorOverrides[door.id] = {
          pos: newCoord,
          start: prevOv?.start ?? round3(door.start),
          end: prevOv?.end ?? round3(door.end),
          ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
          ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
          ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
          ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
          ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
          ...(prevOv?.locked ? { locked: true } : {}),
          ...(prevOv?.lockedFields ? { lockedFields: prevOv.lockedFields } : {}),
        };
      }
    }
  }

  // Re-resolve intermediate rooms so selected doors sliding ALONG wall use updated bounds
  const intermediateCfg = sanitizeFloorplanCustomization({
    ...prevCustomization,
    roomOverrides: nextRoomOverrides,
    doorOverrides: nextDoorOverrides,
  });
  const intermediatePlan = resolveFloorPlanStateInternal(intermediateCfg, { structuralOnly: true });

  for (const d of selectedDoors) {
    if (d.orientation !== expectedSlideDoorOrient) continue;
    const effDoor = intermediatePlan.doors.find((item) => item.id === d.id) || d;
    const bounds = getDoorWallBounds(
      effDoor,
      intermediatePlan.rooms,
      intermediatePlan.walls,
      intermediatePlan
    );
    const doorW = Math.max(0.3, round3(effDoor.end - effDoor.start));
    const maxStart = Math.max(bounds.min, round3(bounds.max - doorW));
    const desiredStart = round3(d.start + delta);
    const nextStart = round3(Math.max(bounds.min, Math.min(maxStart, desiredStart)));
    const nextEnd = round3(Math.min(bounds.max, nextStart + doorW));
    if (nextEnd - nextStart < 0.295) continue;

    const prevOv = nextDoorOverrides[d.id];
    nextDoorOverrides[d.id] = {
      ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
      start: nextStart,
      end: nextEnd,
      ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
      ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
      ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
      ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
      ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
      ...(prevOv?.locked ? { locked: true } : {}),
      ...(prevOv?.lockedFields ? { lockedFields: prevOv.lockedFields } : {}),
    };
  }

  return sanitizeFloorplanCustomization({
    ...intermediateCfg,
    roomOverrides: nextRoomOverrides,
    doorOverrides: nextDoorOverrides,
  });
}

/**
 * Translates all selected components (walls, doors/windows, polygon edges) simultaneously by (dx, dy).
 */
export function moveSelectedComponentsGroup(
  prevCustomization: HouseFloorplanCustomization,
  plan: ResolvedFloorPlanState,
  selection: readonly MultiSelectTarget[],
  dx: number,
  dy: number
): HouseFloorplanCustomization | null {
  if (selection.length === 0) return prevCustomization;
  const rx = round3(dx);
  const ry = round3(dy);
  if (Math.abs(rx) < 0.0005 && Math.abs(ry) < 0.0005) return prevCustomization;

  let curCfg = prevCustomization;
  let curPlan = plan;

  if (Math.abs(rx) >= 0.0005) {
    const afterX = applySingleAxisGroupMove(curCfg, curPlan, selection, 'x', rx);
    if (!afterX) return null;
    curCfg = afterX;
    curPlan = resolveFloorPlanStateInternal(curCfg, { structuralOnly: true });
  }

  if (Math.abs(ry) >= 0.0005) {
    const afterY = applySingleAxisGroupMove(curCfg, curPlan, selection, 'y', ry);
    if (!afterY) return null;
    curCfg = afterY;
  }

  return curCfg;
}

/**
 * Validates that moving the multi-selected group by (dx, dy) yields valid room geometry
 * AND preserves every locked measure ("sicura") across the floorplan.
 */
export function validateGroupMovePreservesLocks(
  prevCustomization: HouseFloorplanCustomization,
  prevPlan: ResolvedFloorPlanState,
  selection: readonly MultiSelectTarget[],
  dx: number,
  dy: number
): string[] {
  if (selection.length === 0) return [];
  const candCfg = moveSelectedComponentsGroup(prevCustomization, prevPlan, selection, dx, dy);
  if (!candCfg) return ['Geometria non valida'];
  const nextPlan = resolveFloorPlanStateInternal(candCfg, { structuralOnly: true });
  for (const rm of nextPlan.rooms) {
    if (
      rm.polygon.length < 3 ||
      computePolygonArea(rm.polygon) < 0.15 ||
      hasPolygonSelfIntersection(rm.polygon)
    ) {
      return [`Geometria non valida (${rm.shortName})`];
    }
  }
  return findLockedMeasureViolations(prevPlan, nextPlan);
}


