export type FloorPlanRoomId =
  | 'camera_matrimoniale'
  | 'camera_maurizio'
  | 'corridoio'
  | 'bagno_1'
  | 'bagno_2'
  | 'camera_roberta'
  | 'soggiorno'
  | 'ripostiglio'
  | 'cucina';

export type FloorKind = 'parquet' | 'corridor' | 'tile_bath' | 'tile_kitchen' | 'tile_utility';

export interface FloorRect {
  x: number;
  y: number;
  w: number;
  h: number;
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
}

export interface FloorWallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  exterior?: boolean;
}

export interface FloorPlanRoom {
  id: FloorPlanRoomId;
  name: string;
  shortName: string;
  zone: 'Zona Notte' | 'Zona Giorno' | 'Servizi';
  climateZone: 'notte' | 'giorno' | 'nessuna';
  /** Matches `HomeArticleRecord.room` / `HOME_ROOMS` identifiers (case-insensitive) */
  articleRoomKeys: string[];
  rects: FloorRect[];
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

export const FLOORPLAN_BOUNDS = {
  width: 8.7,
  height: 15.35,
  centerX: 4.35,
  centerY: 7.675,
};

export const ROBOT_ORIGINAL_MAP_IMAGE = '/assets/aistudio/IMG_7439_a346993a.jpg';

export function mapTo3dX(x: number): number {
  return x - FLOORPLAN_BOUNDS.centerX;
}

export function mapTo3dZ(y: number): number {
  return y - FLOORPLAN_BOUNDS.centerY;
}

export const FLOORPLAN_ROOMS: FloorPlanRoom[] = [
  {
    id: 'camera_matrimoniale',
    name: 'Camera Matrimoniale',
    shortName: 'Matrimoniale',
    zone: 'Zona Notte',
    climateZone: 'notte',
    articleRoomKeys: ['matrimoniale', 'camera matrimoniale'],
    rects: [{ x: 0.0, y: 0.0, w: 4.3, h: 3.7 }],
    labelPos: { x: 2.15, y: 2.85 },
    areaSqm: 15.9,
    dimensionsLabel: '4,3 × 3,7 m',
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
    articleRoomKeys: ['maurizio', 'camera maurizio'],
    rects: [
      { x: 4.3, y: 0.0, w: 4.4, h: 2.8 },
      { x: 5.55, y: 2.8, w: 3.15, h: 0.55 },
    ],
    labelPos: { x: 6.5, y: 1.55 },
    areaSqm: 14.1,
    dimensionsLabel: '4,4 × 3,3 m',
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
    dimensionsLabel: '1,35 × 4,2 m',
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
    dimensionsLabel: '3,15 × 1,8 m',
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
    articleRoomKeys: ['roberta', 'camera roberta'],
    rects: [{ x: 0.0, y: 4.3, w: 4.2, h: 2.7 }],
    labelPos: { x: 2.05, y: 5.25 },
    areaSqm: 11.3,
    dimensionsLabel: '4,2 × 2,7 m',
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
    labelPos: { x: 4.55, y: 10.1 },
    areaSqm: 41.5,
    dimensionsLabel: '6,85 × 6,4 m',
    fill2d: '#b8c0ff',
    fill2dDark: '#3730a3',
    stroke2d: '#1e1b4b',
    accentColor: '#4f46e5',
    floorKind: 'parquet',
    description:
      'Ampio salone con divano ad L su tappeto, pianoforte, tavolo, base di ricarica del robottino e due zone vietate.',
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
    dimensionsLabel: '2,6 × 0,9 m',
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
    dimensionsLabel: '1,6 × 1,95 m',
    fill2d: '#ddd6fe',
    fill2dDark: '#6d28d9',
    stroke2d: '#4c1d95',
    accentColor: '#8b5cf6',
    floorKind: 'tile_kitchen',
    description: 'Cucinotto collegato direttamente all’angolo sud-est del soggiorno.',
  },
];

export const FLOORPLAN_DOORS: FloorDoorway[] = [
  { id: 'd_matrimoniale', orientation: 'v', pos: 4.3, start: 2.88, end: 3.56 },
  { id: 'd_maurizio', orientation: 'h', pos: 2.8, start: 4.46, end: 5.28 },
  { id: 'd_bagno1', orientation: 'v', pos: 5.55, start: 3.65, end: 4.35 },
  { id: 'd_roberta', orientation: 'v', pos: 4.2, start: 4.68, end: 5.44 },
  { id: 'd_bagno2', orientation: 'v', pos: 5.55, start: 5.65, end: 6.35 },
  { id: 'd_corridoio_soggiorno', orientation: 'h', pos: 7.0, start: 4.32, end: 5.44, isWidePassage: true },
  { id: 'd_ripostiglio', orientation: 'v', pos: 3.5, start: 12.6, end: 13.25 },
  { id: 'd_cucina', orientation: 'h', pos: 13.4, start: 6.26, end: 7.62, isWidePassage: true },
];

/** Wall segments already split around doorways so 2D lines and 3D extruded walls match cleanly */
export const FLOORPLAN_WALLS: FloorWallSegment[] = [
  // Camera Matrimoniale perimeter
  { x1: 0.0, y1: 0.0, x2: 4.3, y2: 0.0, exterior: true },
  { x1: 0.0, y1: 0.0, x2: 0.0, y2: 3.7, exterior: true },
  { x1: 0.0, y1: 3.7, x2: 4.2, y2: 3.7, exterior: true },
  // Divider Matrimoniale / Maurizio & Corridoio (door at 2.88..3.56)
  { x1: 4.3, y1: 0.0, x2: 4.3, y2: 2.88 },
  { x1: 4.3, y1: 3.56, x2: 4.3, y2: 3.7 },

  // Camera Maurizio outer & internal walls
  { x1: 4.3, y1: 0.0, x2: 8.7, y2: 0.0, exterior: true },
  { x1: 8.7, y1: 0.0, x2: 8.7, y2: 3.35, exterior: true },
  // Maurizio / Corridoio top notch (door at 4.46..5.28)
  { x1: 4.3, y1: 2.8, x2: 4.46, y2: 2.8 },
  { x1: 5.28, y1: 2.8, x2: 5.55, y2: 2.8 },
  { x1: 5.55, y1: 2.8, x2: 5.55, y2: 3.35 },
  // Maurizio / Bagno 1
  { x1: 5.55, y1: 3.35, x2: 8.7, y2: 3.35 },

  // Corridoio left wall above Roberta (3.7..4.3) and beside Roberta (door 4.68..5.44)
  { x1: 4.2, y1: 3.7, x2: 4.2, y2: 4.68 },
  { x1: 4.2, y1: 5.44, x2: 4.2, y2: 7.0 },

  // Corridoio right wall along Bagno 1 & Bagno 2 (doors at 3.65..4.35 and 5.65..6.35)
  { x1: 5.55, y1: 3.35, x2: 5.55, y2: 3.65 },
  { x1: 5.55, y1: 4.35, x2: 5.55, y2: 5.65 },
  { x1: 5.55, y1: 6.35, x2: 5.55, y2: 7.0 },

  // Bagno 1 outer + divider Bagno 1 / Bagno 2
  { x1: 8.7, y1: 3.35, x2: 8.7, y2: 5.15, exterior: true },
  { x1: 5.55, y1: 5.15, x2: 8.7, y2: 5.15 },

  // Bagno 2 outer + bottom wall
  { x1: 8.7, y1: 5.15, x2: 8.7, y2: 7.0, exterior: true },
  { x1: 5.55, y1: 7.0, x2: 8.7, y2: 7.0, exterior: true },

  // Camera Roberta outer walls
  { x1: 0.0, y1: 4.3, x2: 4.2, y2: 4.3, exterior: true },
  { x1: 0.0, y1: 4.3, x2: 0.0, y2: 7.0, exterior: true },
  { x1: 0.0, y1: 7.0, x2: 4.32, y2: 7.0, exterior: true },

  // Corridoio -> Soggiorno bottom corners (opening 4.32..5.44)
  { x1: 5.44, y1: 7.0, x2: 5.55, y2: 7.0 },

  // Soggiorno outer walls
  { x1: 0.9, y1: 7.0, x2: 0.9, y2: 13.4, exterior: true },
  { x1: 7.75, y1: 7.0, x2: 7.75, y2: 13.4, exterior: true },
  // Bottom of Soggiorno (open into Cucina at 6.26..7.62)
  { x1: 0.9, y1: 13.4, x2: 6.26, y2: 13.4, exterior: true },
  { x1: 7.62, y1: 13.4, x2: 7.75, y2: 13.4, exterior: true },

  // Ripostiglio partition walls (door at 12.6..13.25)
  { x1: 0.9, y1: 12.5, x2: 3.5, y2: 12.5 },
  { x1: 3.5, y1: 12.5, x2: 3.5, y2: 12.6 },
  { x1: 3.5, y1: 13.25, x2: 3.5, y2: 13.4 },

  // Cucina outer walls
  { x1: 6.15, y1: 13.4, x2: 6.15, y2: 15.35, exterior: true },
  { x1: 7.75, y1: 13.4, x2: 7.75, y2: 15.35, exterior: true },
  { x1: 6.15, y1: 15.35, x2: 7.75, y2: 15.35, exterior: true },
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
