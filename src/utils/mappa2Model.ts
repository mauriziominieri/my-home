import { HomeArticleRecord } from '../types/home';

export const MAPPA2_DOC_ID = 'house_mappa2_state';
export const SYSTEM_ROOM_MAPPA2 = '__mappa2__';
export const MAPPA2_LOCAL_STORAGE_KEY = 'myhome_mappa2_config_v1';

export type Mappa2RoomId =
  | 'camera_maurizio'
  | 'camera_matrimoniale'
  | 'corridoio'
  | 'bagno_principale'
  | 'bagno_ospiti'
  | 'camera_roberta'
  | 'salone'
  | 'ripostiglio'
  | 'cucina';

export type Mappa2EditableParamKey =
  | 'matrimonialeWidthM'
  | 'matrimonialeLenM'
  | 'corridoioWidthM'
  | 'corridoioLenM'
  | 'bagnoPrincipaleLenM'
  | 'bagnoOspitiLenM'
  | 'robertaWidthM'
  | 'robertaLenM'
  | 'saloneWidthM'
  | 'saloneLenM'
  | 'ripostiglioWidthM'
  | 'ripostiglioLenM'
  | 'cucinaWidthM'
  | 'cucinaLenM'
  | 'interiorWallThicknessM'
  | 'exteriorWallThicknessM'
  | 'ceilingHeightM';

export interface Mappa2DimensionsConfig {
  ceilingHeightM: number;
  interiorWallThicknessM: number;
  exteriorWallThicknessM: number;
  matrimonialeWidthM: number;
  matrimonialeLenM: number;
  corridoioWidthM: number;
  corridoioLenM: number;
  bagnoPrincipaleLenM: number;
  bagnoOspitiLenM: number;
  robertaWidthM: number;
  robertaLenM: number;
  saloneWidthM: number;
  saloneLenM: number;
  ripostiglioWidthM: number;
  ripostiglioLenM: number;
  cucinaWidthM: number;
  cucinaLenM: number;
  deskOrientation?: 'nord' | 'ovest';
  deskLinkedProductId?: string;
  bedWall?: 'nord' | 'est';
  furnitureLinks?: Record<string, string>;
  updatedAt?: string;
}

export const DEFAULT_MAPPA2_CONFIG: Mappa2DimensionsConfig = {
  ceilingHeightM: 2.7,
  interiorWallThicknessM: 0.12,
  exteriorWallThicknessM: 0.3,
  matrimonialeWidthM: 3.8,
  matrimonialeLenM: 4.0,
  corridoioWidthM: 1.005,
  corridoioLenM: 5.0,
  bagnoPrincipaleLenM: 2.1,
  bagnoOspitiLenM: 2.05,
  robertaWidthM: 3.8,
  robertaLenM: 3.31,
  saloneWidthM: 7.525,
  saloneLenM: 4.5,
  ripostiglioWidthM: 1.5,
  ripostiglioLenM: 1.4,
  cucinaWidthM: 2.4,
  cucinaLenM: 3.4,
  deskOrientation: 'nord',
  bedWall: 'nord',
  furnitureLinks: {},
};

export interface Mappa2ParamMeta {
  key: Mappa2EditableParamKey;
  label: string;
  roomName: string;
  minCm: number;
  maxCm: number;
  stepCm: number;
}

export const MAPPA2_PARAM_META: Record<Mappa2EditableParamKey, Mappa2ParamMeta> = {
  matrimonialeLenM: {
    key: 'matrimonialeLenM',
    label: 'Lunghezza Nord-Sud Matrimoniale',
    roomName: 'Camera Matrimoniale',
    minCm: 250,
    maxCm: 800,
    stepCm: 5,
  },
  matrimonialeWidthM: {
    key: 'matrimonialeWidthM',
    label: 'Larghezza Est-Ovest Matrimoniale',
    roomName: 'Camera Matrimoniale',
    minCm: 220,
    maxCm: 700,
    stepCm: 5,
  },
  corridoioLenM: {
    key: 'corridoioLenM',
    label: 'Lunghezza Corridoio',
    roomName: 'Corridoio',
    minCm: 150,
    maxCm: 1200,
    stepCm: 5,
  },
  corridoioWidthM: {
    key: 'corridoioWidthM',
    label: 'Larghezza Corridoio',
    roomName: 'Corridoio',
    minCm: 75,
    maxCm: 240,
    stepCm: 1,
  },
  bagnoPrincipaleLenM: {
    key: 'bagnoPrincipaleLenM',
    label: 'Profondità Bagno Principale',
    roomName: 'Bagno Principale',
    minCm: 120,
    maxCm: 500,
    stepCm: 5,
  },
  bagnoOspitiLenM: {
    key: 'bagnoOspitiLenM',
    label: 'Profondità Bagno Ospiti',
    roomName: 'Bagno Ospiti',
    minCm: 110,
    maxCm: 500,
    stepCm: 5,
  },
  robertaWidthM: {
    key: 'robertaWidthM',
    label: 'Larghezza Camera Roberta',
    roomName: 'Camera Roberta',
    minCm: 200,
    maxCm: 700,
    stepCm: 5,
  },
  robertaLenM: {
    key: 'robertaLenM',
    label: 'Lunghezza Camera Roberta',
    roomName: 'Camera Roberta',
    minCm: 180,
    maxCm: 700,
    stepCm: 5,
  },
  saloneWidthM: {
    key: 'saloneWidthM',
    label: 'Larghezza Salone',
    roomName: 'Salone',
    minCm: 350,
    maxCm: 1400,
    stepCm: 5,
  },
  saloneLenM: {
    key: 'saloneLenM',
    label: 'Profondità Salone',
    roomName: 'Salone',
    minCm: 250,
    maxCm: 1000,
    stepCm: 5,
  },
  ripostiglioWidthM: {
    key: 'ripostiglioWidthM',
    label: 'Larghezza Ripostiglio',
    roomName: 'Ripostiglio',
    minCm: 70,
    maxCm: 350,
    stepCm: 5,
  },
  ripostiglioLenM: {
    key: 'ripostiglioLenM',
    label: 'Profondità Ripostiglio',
    roomName: 'Ripostiglio',
    minCm: 70,
    maxCm: 350,
    stepCm: 5,
  },
  cucinaWidthM: {
    key: 'cucinaWidthM',
    label: 'Larghezza Cucina',
    roomName: 'Cucina',
    minCm: 140,
    maxCm: 500,
    stepCm: 5,
  },
  cucinaLenM: {
    key: 'cucinaLenM',
    label: 'Lunghezza Cucina (Sud → Nord)',
    roomName: 'Cucina',
    minCm: 160,
    maxCm: 700,
    stepCm: 5,
  },
  interiorWallThicknessM: {
    key: 'interiorWallThicknessM',
    label: 'Spessore pareti interne',
    roomName: 'Tutta la casa',
    minCm: 5,
    maxCm: 40,
    stepCm: 1,
  },
  exteriorWallThicknessM: {
    key: 'exteriorWallThicknessM',
    label: 'Spessore pareti esterne',
    roomName: 'Tutta la casa',
    minCm: 12,
    maxCm: 65,
    stepCm: 1,
  },
  ceilingHeightM: {
    key: 'ceilingHeightM',
    label: 'Altezza soffitto',
    roomName: 'Tutta la casa',
    minCm: 220,
    maxCm: 400,
    stepCm: 5,
  },
};

export interface Mappa2WallBlock {
  id: string;
  x1: number;
  x2: number;
  z1: number;
  z2: number;
  y1: number;
  y2: number;
  isExact: boolean;
  isExterior: boolean;
}

export interface Mappa2ClickableFace {
  id: string;
  roomId: Mappa2RoomId;
  roomName: string;
  label: string;
  wallKind: 'interior' | 'exterior';
  /** Start/end coordinates in XZ plane along the room's interior visible boundary */
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  /** Unit normal pointing inward toward the room interior */
  nx: number;
  nz: number;
  lengthM: number;
  heightM: number;
  thicknessM: number;
  isExact: boolean;
  isDeduced?: boolean;
  parentWallTotalM?: number;
  parentWallDescription?: string;
  editableParamKey?: Mappa2EditableParamKey;
  editableThicknessKey?: 'interiorWallThicknessM' | 'exteriorWallThicknessM';
  compositeGroupId?: Mappa2CompositeWallGroupId;
}

export type Mappa2CompositeWallGroupId =
  | 'composite_mau_nord'
  | 'composite_mau_porta'
  | 'composite_corr_porta';

export interface Mappa2CompositeSegment {
  id: string;
  label: string;
  shortLabel: string;
  lengthM: number;
  kind: 'wall' | 'opening';
  targetKind: 'face' | 'opening';
  targetId: string;
}

export interface Mappa2CompositeWallGroup {
  id: Mappa2CompositeWallGroupId;
  title: string;
  roomId: Mappa2RoomId;
  totalLengthM: number;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  nx: number;
  nz: number;
  heightM: number;
  segments: Mappa2CompositeSegment[];
}

export interface Mappa2Opening {
  id: string;
  kind: 'door' | 'vetrata';
  roomId: Mappa2RoomId;
  roomName: string;
  label: string;
  /** Center of opening along wall */
  cx: number;
  cz: number;
  orientation: 'h' | 'v';
  widthM: number;
  heightM: number;
  sillM: number;
  leafThicknessM: number;
  wallThicknessM: number;
  corniceSideM: number;
  corniceTopM: number;
  /** +1 or -1 for inward side along normal, and hinge side */
  inwardNormalX: number;
  inwardNormalZ: number;
  hingeAtStart: boolean;
  colorHex: string;
  openingNote: string;
  isExact: boolean;
  compositeGroupId?: Mappa2CompositeWallGroupId;
  /** True when the physical 3D mesh/leaf is already rendered by the opposite side's opening entry */
  skipPhysicalMesh?: boolean;
}

export interface Mappa2RoomVolume {
  id: Mappa2RoomId;
  name: string;
  shortName: string;
  isExact: boolean;
  isOpenToParent?: boolean;
  /** List of axis-aligned floor rectangles covering this room's interior floor */
  floorRects: { x1: number; x2: number; z1: number; z2: number }[];
  centerX: number;
  centerZ: number;
  areaSqm: number;
  focusDistance: number;
}

export type Mappa2FurnitureId =
  | 'furn_mau_scrivania'
  | 'furn_mat_letto'
  | 'furn_mat_comodino_sx'
  | 'furn_mat_comodino_dx';

export type Mappa2FurnitureKind = 'desk' | 'bed' | 'nightstand';

export interface Mappa2FurnitureItem {
  id: Mappa2FurnitureId;
  kind: Mappa2FurnitureKind;
  roomId: 'camera_maurizio' | 'camera_matrimoniale';
  roomName: string;
  label: string;
  subtitle: string;
  widthM: number;
  depthM: number;
  heightM: number;
  spanX: number;
  spanZ: number;
  cx: number;
  cz: number;
  orientation: 'nord' | 'ovest' | 'sud' | 'est';
  colorHex: string;
  linkedProductId?: string;
}

export interface Mappa2WallpaperItem {
  id: 'wp_mat_letto';
  roomId: 'camera_matrimoniale';
  roomName: string;
  label: string;
  wallLabel: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  nx: number;
  nz: number;
  widthM: number;
  heightM: number;
  linkedProductId?: string;
}

export type Mappa2Selection =
  | { kind: 'face'; face: Mappa2ClickableFace }
  | { kind: 'opening'; opening: Mappa2Opening }
  | { kind: 'furniture'; furniture: Mappa2FurnitureItem };

export interface Mappa2ModelState {
  config: Mappa2DimensionsConfig;
  walls: Mappa2WallBlock[];
  faces: Mappa2ClickableFace[];
  openings: Mappa2Opening[];
  compositeWalls: Mappa2CompositeWallGroup[];
  furniture: Mappa2FurnitureItem[];
  wallpapers: Mappa2WallpaperItem[];
  rooms: Mappa2RoomVolume[];
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    centerX: number;
    centerZ: number;
    width: number;
    depth: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function sanitizeMappa2Config(raw: unknown): Mappa2DimensionsConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const num = (key: keyof Mappa2DimensionsConfig, minM: number, maxM: number): number => {
    const val = Number(obj[key]);
    if (!Number.isFinite(val)) return DEFAULT_MAPPA2_CONFIG[key] as number;
    return r3(clamp(val, minM, maxM));
  };
  const cleanLinks: Record<string, string> = {};
  if (obj.furnitureLinks && typeof obj.furnitureLinks === 'object' && !Array.isArray(obj.furnitureLinks)) {
    for (const [k, v] of Object.entries(obj.furnitureLinks as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string' && v.trim().length > 0) {
        cleanLinks[k.slice(0, 60)] = v.trim().slice(0, 120);
      }
    }
  }
  const legacyDeskLink =
    typeof obj.deskLinkedProductId === 'string' && obj.deskLinkedProductId.trim().length > 0
      ? obj.deskLinkedProductId.trim().slice(0, 120)
      : undefined;
  if (legacyDeskLink && !cleanLinks.furn_mau_scrivania) {
    cleanLinks.furn_mau_scrivania = legacyDeskLink;
  }

  return {
    ceilingHeightM: num('ceilingHeightM', 2.2, 4.0),
    interiorWallThicknessM: num('interiorWallThicknessM', 0.05, 0.4),
    exteriorWallThicknessM: num('exteriorWallThicknessM', 0.12, 0.65),
    matrimonialeWidthM: num('matrimonialeWidthM', 2.2, 7.0),
    matrimonialeLenM: num('matrimonialeLenM', 2.5, 8.0),
    corridoioWidthM: num('corridoioWidthM', 0.75, 2.4),
    corridoioLenM: num('corridoioLenM', 1.5, 12.0),
    bagnoPrincipaleLenM: num('bagnoPrincipaleLenM', 1.2, 5.0),
    bagnoOspitiLenM: num('bagnoOspitiLenM', 1.1, 5.0),
    robertaWidthM: num('robertaWidthM', 2.0, 7.0),
    robertaLenM: num('robertaLenM', 1.8, 7.0),
    saloneWidthM: num('saloneWidthM', 3.5, 14.0),
    saloneLenM: num('saloneLenM', 2.5, 10.0),
    ripostiglioWidthM: num('ripostiglioWidthM', 0.7, 3.5),
    ripostiglioLenM: num('ripostiglioLenM', 0.7, 3.5),
    cucinaWidthM: num('cucinaWidthM', 1.4, 5.0),
    cucinaLenM: num('cucinaLenM', 1.6, 7.0),
    deskOrientation: obj.deskOrientation === 'ovest' ? 'ovest' : 'nord',
    deskLinkedProductId: cleanLinks.furn_mau_scrivania,
    bedWall: obj.bedWall === 'est' ? 'est' : 'nord',
    furnitureLinks: cleanLinks,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function formatMappa2Measurement(meters: number): string {
  const safe = Math.max(0, Number.isFinite(meters) ? meters : 0);
  const totalCmRounded = Math.round(safe * 1000) / 10;
  const fullMeters = Math.floor((totalCmRounded + 1e-6) / 100);
  const remCm = Math.round((totalCmRounded - fullMeters * 100) * 10) / 10;

  const fmtCm = (val: number): string => {
    const clean = Math.abs(val - Math.round(val)) < 0.05 ? String(Math.round(val)) : val.toFixed(1).replace('.', ',');
    return `${clean}cm`;
  };

  if (fullMeters <= 0) {
    return fmtCm(totalCmRounded);
  }
  if (remCm < 0.05) {
    return `${fullMeters}m`;
  }
  return `${fullMeters}m ${fmtCm(remCm)}`;
}

export function areMappa2ConfigsEqual(
  rawA: Mappa2DimensionsConfig,
  rawB: Mappa2DimensionsConfig
): boolean {
  const a = sanitizeMappa2Config(rawA);
  const b = sanitizeMappa2Config(rawB);
  const keys: (keyof Mappa2DimensionsConfig)[] = [
    'ceilingHeightM',
    'interiorWallThicknessM',
    'exteriorWallThicknessM',
    'matrimonialeWidthM',
    'matrimonialeLenM',
    'corridoioWidthM',
    'corridoioLenM',
    'bagnoPrincipaleLenM',
    'bagnoOspitiLenM',
    'robertaWidthM',
    'robertaLenM',
    'saloneWidthM',
    'saloneLenM',
    'ripostiglioWidthM',
    'ripostiglioLenM',
    'cucinaWidthM',
    'cucinaLenM',
    'deskOrientation',
    'deskLinkedProductId',
    'bedWall',
  ];
  for (const k of keys) {
    if (a[k] !== b[k]) return false;
  }
  const linksA = a.furnitureLinks || {};
  const linksB = b.furnitureLinks || {};
  const keysA = Object.keys(linksA);
  const keysB = Object.keys(linksB);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (linksA[k] !== linksB[k]) return false;
  }
  return true;
}

export function readLocalMappa2Config(): Mappa2DimensionsConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MAPPA2_LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeMappa2Config(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeLocalMappa2Config(cfg: Mappa2DimensionsConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAPPA2_LOCAL_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

export function parseMappa2ConfigFromArticles(
  articles: readonly HomeArticleRecord[]
): Mappa2DimensionsConfig | null {
  const doc = articles.find((a) => a.id === MAPPA2_DOC_ID);
  if (!doc) return null;
  const payload = doc.manualExtractText || doc.notes || doc.specs || '';
  if (!payload.trim()) return null;
  try {
    return sanitizeMappa2Config(JSON.parse(payload));
  } catch {
    return null;
  }
}

export function mappa2ConfigToArticlePayload(
  cfg: Mappa2DimensionsConfig
): Omit<HomeArticleRecord, 'id'> {
  const clean = sanitizeMappa2Config({ ...cfg, updatedAt: new Date().toISOString() });
  return {
    name: 'Mappa 2 · Misure Casa 3D',
    brand: 'Mappa 2',
    model: '3D V1',
    category: 'altro',
    room: SYSTEM_ROOM_MAPPA2,
    familyWarranty: false,
    specs: `Altezza ${formatMappa2Measurement(clean.ceilingHeightM)} · Int ${Math.round(clean.interiorWallThicknessM * 100)}cm · Est ${Math.round(clean.exteriorWallThicknessM * 100)}cm`,
    notes: 'Salvataggio configurazione pareti stimate Mappa 2',
    manualExtractText: JSON.stringify(clean),
  };
}

/**
 * Exact architectural measurements for Camera Maurizio (interior faces):
 * - Origin (x=0, z=0) is the NW interior corner of Camera Maurizio.
 * - +X = East, -X = West, +Z = South, -Z = North, +Y = Up.
 */
export function buildMappa2Model(rawCfg: Mappa2DimensionsConfig): Mappa2ModelState {
  const cfg = sanitizeMappa2Config(rawCfg);
  const H = cfg.ceilingHeightM;
  const tInt = cfg.interiorWallThicknessM;
  const tExt = cfg.exteriorWallThicknessM;

  // --- CAMERA MAURIZIO EXACT INTERIOR DIMENSIONS ---
  const mWestLen = 2.43;
  const mDoorSpallaW = 0.10;
  const mDoorWidth = 0.815;
  const mDoorSpallaE = 0.19;
  const mDoorWallTotal = r3(mDoorSpallaW + mDoorWidth + mDoorSpallaE); // 1.105 m
  const mRientranzaLen = 0.61;
  const mNorthWestWall = 1.505;
  const mVetrataWidth = 1.415;
  const mNorthEastWall = 0.685;
  const mNorthTotal = r3(mNorthWestWall + mVetrataWidth + mNorthEastWall); // 3.605 m
  const mEastTotal = r3(mWestLen + mRientranzaLen); // 3.040 m
  const mSouthTotal = r3(mNorthTotal - mDoorWallTotal); // 2.500 m

  // Derived coordinates around Camera Maurizio
  const mDoorZ = mWestLen; // 2.43
  const corrStartZ = r3(mDoorZ + tInt); // 2.55
  const mSouthZ = mEastTotal; // 3.04
  const bagnoStartZ = r3(mSouthZ + tInt); // 3.16
  const mEastX = mNorthTotal; // 3.605

  // Corridor & adjacent estimated rooms
  // On the Corridoio (south) side, right shoulder is 9 cm (10cm + 81.5cm + 9cm = 1.005m),
  // while inside Camera Maurizio the door wall stays exact at 1.105m (10cm + 81.5cm + 19cm).
  const mCorrDoorSpallaE = 0.09;
  const corrRecessEastX = r3(mDoorSpallaW + mDoorWidth + mCorrDoorSpallaE); // 1.005 m
  // Below the 61 cm wall (along Bagni), user can adjust corridor width cleanly:
  const corrSouthEastX = cfg.corridoioWidthM;
  const bagnoWestX = r3(corrSouthEastX + tInt);

  const corrEndZ = r3(corrStartZ + cfg.corridoioLenM);

  // Matrimoniale & Roberta (West wing)
  const matEastX = r3(-tInt);
  const matWestX = r3(matEastX - cfg.matrimonialeWidthM);
  const matEndZ = cfg.matrimonialeLenM;
  const robStartZ = r3(matEndZ + tInt);
  const robWestX = r3(matEastX - cfg.robertaWidthM);
  const robEndZ = r3(robStartZ + cfg.robertaLenM);

  // Bagni (East wing south of Camera Maurizio)
  const bagnoEndZ = r3(bagnoStartZ + cfg.bagnoPrincipaleLenM);
  const ospitiStartZ = r3(bagnoEndZ + tInt);
  const ospitiEndZ = r3(ospitiStartZ + cfg.bagnoOspitiLenM);

  // Salone (South of Corridoio / Roberta / Bagno Ospiti)
  const saloneStartZ = r3(
    Math.max(corrEndZ, robEndZ + tInt, ospitiEndZ + tInt)
  );
  const saloneEndZ = r3(saloneStartZ + cfg.saloneLenM);
  const saloneEastX = mEastX;
  const saloneWestX = r3(saloneEastX - cfg.saloneWidthM);

  // Ripostiglio (inside Salone SW corner)
  const ripWidth = clamp(cfg.ripostiglioWidthM, 0.7, Math.max(0.9, cfg.saloneWidthM - 1.2));
  const ripLen = clamp(cfg.ripostiglioLenM, 0.7, Math.max(0.9, cfg.saloneLenM - 1.0));
  const ripEastX = r3(saloneWestX + ripWidth);
  const ripNorthZ = r3(saloneEndZ - ripLen);

  // Cucina (outside Salone SE corner, developing South->North, NO wall toward Salone)
  const cucWidth = clamp(cfg.cucinaWidthM, 1.4, Math.max(1.8, cfg.saloneWidthM - ripWidth - 0.8));
  const cucWestX = r3(saloneEastX - cucWidth);
  const cucEndZ = r3(saloneEndZ + cfg.cucinaLenM);

  const walls: Mappa2WallBlock[] = [];
  const faces: Mappa2ClickableFace[] = [];
  const openings: Mappa2Opening[] = [];
  const rooms: Mappa2RoomVolume[] = [];

  const pushWall = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    y1: number,
    y2: number,
    isExact: boolean,
    isExterior: boolean
  ) => {
    const minX = r3(Math.min(x1, x2));
    const maxX = r3(Math.max(x1, x2));
    const minZ = r3(Math.min(z1, z2));
    const maxZ = r3(Math.max(z1, z2));
    if (maxX - minX < 0.005 || maxZ - minZ < 0.005 || y2 - y1 < 0.005) return;
    walls.push({ id, x1: minX, x2: maxX, z1: minZ, z2: maxZ, y1: r3(y1), y2: r3(y2), isExact, isExterior });
  };

  const pushFace = (f: Omit<Mappa2ClickableFace, 'lengthM'>) => {
    const len = r3(Math.hypot(f.x2 - f.x1, f.z2 - f.z1));
    if (len < 0.01) return;
    faces.push({ ...f, x1: r3(f.x1), z1: r3(f.z1), x2: r3(f.x2), z2: r3(f.z2), lengthM: len });
  };

  // =========================================================================
  // 1. STRUCTURAL WALL BLOCKS
  // =========================================================================

  // North Exterior Wall (Matrimoniale + Camera Maurizio with Vetrata opening)
  pushWall('wb_mat_nord', matWestX - tExt, matEastX, -tExt, 0, 0, H, false, true);
  pushWall('wb_mau_nord_ovest', matEastX, mNorthWestWall, -tExt, 0, 0, H, true, true);
  pushWall(
    'wb_mau_nord_architrave',
    mNorthWestWall,
    mNorthWestWall + mVetrataWidth,
    -tExt,
    0,
    2.4,
    H,
    true,
    true
  );
  pushWall(
    'wb_mau_nord_est',
    mNorthWestWall + mVetrataWidth,
    mEastX,
    -tExt,
    0,
    0,
    H,
    true,
    true
  );

  // Camera Maurizio West Divider (2.43 m exact) + Matrimoniale East extension along Corridoio
  pushWall('wb_mau_mat_exact', matEastX, 0, 0, mWestLen, 0, H, true, false);
  if (matEndZ > mWestLen) {
    pushWall('wb_mat_corr_est', matEastX, 0, mWestLen, matEndZ, 0, H, false, false);
  }

  // Camera Maurizio Door Wall (z = 2.43..2.55)
  pushWall('wb_mau_porta_spalla_o', matEastX, mDoorSpallaW, mDoorZ, corrStartZ, 0, H, true, false);
  pushWall(
    'wb_mau_porta_architrave',
    mDoorSpallaW,
    mDoorSpallaW + mDoorWidth,
    mDoorZ,
    corrStartZ,
    2.1,
    H,
    true,
    false
  );
  pushWall(
    'wb_mau_porta_spalla_e',
    mDoorSpallaW + mDoorWidth,
    mDoorWallTotal,
    mDoorZ,
    corrStartZ,
    0,
    H,
    true,
    false
  );

  // Camera Maurizio Rientranza 61 cm Wall (x = 1.005..1.105, z = 2.55..3.04)
  // West face at 1.005m gives exact 9cm Corridoio east shoulder; East face at 1.105m keeps Maurizio 19cm shoulder (1m 10.5cm total)
  pushWall('wb_mau_rientranza', corrRecessEastX, mDoorWallTotal, corrStartZ, mSouthZ, 0, H, true, false);

  // Camera Maurizio South Wall / Bagno Principale North Wall — transparent (not tape-measured)
  pushWall('wb_mau_sud_bagno', Math.max(corrRecessEastX, corrSouthEastX), mEastX, mSouthZ, bagnoStartZ, 0, H, false, false);

  // East Exterior Wall (Maurizio z = -tExt..3.16 + Bagni/Salone/Cucina) — transparent (not tape-measured)
  pushWall('wb_mau_est', mEastX, mEastX + tExt, -tExt, bagnoStartZ, 0, H, false, true);
  pushWall('wb_est_sud_cucina', mEastX, mEastX + tExt, bagnoStartZ, cucEndZ + tExt, 0, H, false, true);

  // Camera Matrimoniale West Exterior & South Divider vs Roberta
  pushWall('wb_mat_ovest', matWestX - tExt, matWestX, 0, matEndZ + tInt, 0, H, false, true);
  pushWall('wb_mat_rob_div', matWestX, 0, matEndZ, robStartZ, 0, H, false, false);

  // Camera Roberta West Exterior, East Corridor Divider, South Salone Divider
  const robMinWest = Math.min(robWestX, matWestX);
  pushWall('wb_rob_ovest', robWestX - tExt, robWestX, robStartZ, robEndZ + tInt, 0, H, false, true);
  if (Math.abs(robWestX - matWestX) > 0.01) {
    pushWall(
      'wb_rob_mat_step',
      Math.min(robWestX, matWestX) - tExt,
      Math.max(robWestX, matWestX),
      matEndZ,
      robStartZ,
      0,
      H,
      false,
      true
    );
  }
  // West corridor wall runs along Roberta (and up to saloneStartZ if corridor longer)
  const westCorrWallEndZ = Math.max(robEndZ, saloneStartZ);
  pushWall('wb_rob_corr_est', matEastX, 0, robStartZ, westCorrWallEndZ, 0, H, false, false);

  // Bagno Principale & Bagno Ospiti East-of-Corridor wall + horizontal divider
  pushWall('wb_bagno_corr_ovest', corrSouthEastX, bagnoWestX, bagnoStartZ, Math.max(ospitiEndZ, saloneStartZ), 0, H, false, false);
  if (corrSouthEastX < corrRecessEastX - 0.01) {
    pushWall(
      'wb_bagno_corr_step',
      corrSouthEastX,
      corrRecessEastX,
      mSouthZ,
      bagnoStartZ,
      0,
      H,
      false,
      false
    );
  }
  pushWall('wb_bagni_div', bagnoWestX, mEastX, bagnoEndZ, ospitiStartZ, 0, H, false, false);

  // North Wall of Salone (divided into West of corridor & East of corridor, leaving corridor threshold OPEN!)
  const saloneNorthWallZ1 = r3(saloneStartZ - tInt);
  // Close Roberta's south boundary if Roberta ends before saloneStartZ
  if (robEndZ + tInt < saloneStartZ - 0.02) {
    pushWall('wb_rob_sud', robWestX - tExt, 0, robEndZ, robEndZ + tInt, 0, H, false, false);
  }
  // Close Bagno Ospiti's south boundary if Ospiti ends before saloneStartZ
  if (ospitiEndZ + tInt < saloneStartZ - 0.02) {
    pushWall('wb_ospiti_sud', bagnoWestX, mEastX, ospitiEndZ, ospitiEndZ + tInt, 0, H, false, false);
  }
  // Salone North-West wing (west of corridor opening x=0)
  const saloneNorthMinX = Math.min(saloneWestX, robWestX, robMinWest);
  pushWall('wb_salone_nord_o', saloneWestX - tExt, 0, saloneNorthWallZ1, saloneStartZ, 0, H, false, false);
  if (saloneWestX < robWestX - 0.01) {
    // Roof/facade overhang cap at saloneWestX
  }
  // Salone North-East wing (east of corridor opening x=corrSouthEastX)
  pushWall('wb_salone_nord_e', corrSouthEastX, saloneEastX, saloneNorthWallZ1, saloneStartZ, 0, H, false, false);

  // Salone Exterior West & South Walls (West portion up to Cucina West!)
  pushWall('wb_salone_ovest', saloneWestX - tExt, saloneWestX, saloneNorthWallZ1, saloneEndZ + tExt, 0, H, false, true);
  pushWall('wb_salone_sud_o', saloneWestX, cucWestX, saloneEndZ, saloneEndZ + tExt, 0, H, false, true);

  // Ripostiglio Internal Partition Walls (SW corner inside Salone)
  pushWall('wb_rip_nord', saloneWestX, ripEastX + tInt, ripNorthZ - tInt, ripNorthZ, 0, H, false, false);
  pushWall('wb_rip_est', ripEastX, ripEastX + tInt, ripNorthZ, saloneEndZ, 0, H, false, false);

  // Cucina Walls (West, South — NO WALL at North toward Salone! East is part of wb_est_sud_cucina)
  pushWall('wb_cucina_ovest', cucWestX - tExt, cucWestX, saloneEndZ, cucEndZ + tExt, 0, H, false, true);
  pushWall('wb_cucina_sud', cucWestX, saloneEastX, cucEndZ, cucEndZ + tExt, 0, H, false, true);

  void saloneNorthMinX;

  // =========================================================================
  // 2. ARCHITECTURAL OPENINGS (PORTA & VETRATA DI CAMERA MAURIZIO)
  // =========================================================================
  openings.push({
    id: 'op_porta_maurizio',
    kind: 'door',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Porta Camera Maurizio',
    cx: r3(mDoorSpallaW + mDoorWidth / 2),
    cz: r3(mDoorZ + tInt / 2),
    orientation: 'h',
    widthM: mDoorWidth, // 0.815
    heightM: 2.10,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: tInt,
    corniceSideM: 0.085, // 8.5 cm
    corniceTopM: 0.09, // 9 cm
    inwardNormalX: 0,
    inwardNormalZ: -1, // opens North inside Camera Maurizio
    hingeAtStart: true, // hinged at West jamb (x=0.10) so it opens against West wall ("verso il muro")
    colorHex: '#f8fafc',
    openingNote: 'Bianca · si apre verso il muro ovest',
    isExact: true,
    compositeGroupId: 'composite_mau_porta',
  });

  openings.push({
    id: 'op_porta_maurizio_sud',
    kind: 'door',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Porta Camera Maurizio (lato Sud)',
    cx: r3(mDoorSpallaW + mDoorWidth / 2),
    cz: r3(mDoorZ + tInt / 2),
    orientation: 'h',
    widthM: mDoorWidth, // 0.815
    heightM: 2.10,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: tInt,
    corniceSideM: 0.085, // 8.5 cm
    corniceTopM: 0.09, // 9 cm
    inwardNormalX: 0,
    inwardNormalZ: 1, // faces South into Corridoio
    hingeAtStart: true,
    colorHex: '#f8fafc',
    openingNote: 'Lato Sud nel Corridoio · ingresso Camera Maurizio',
    isExact: true,
    compositeGroupId: 'composite_corr_porta',
    skipPhysicalMesh: true,
  });

  openings.push({
    id: 'op_vetrata_maurizio',
    kind: 'vetrata',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Vetrata Camera Maurizio',
    cx: r3(mNorthWestWall + mVetrataWidth / 2),
    cz: r3(-tExt / 2),
    orientation: 'h',
    widthM: mVetrataWidth, // 1.415
    heightM: 2.40,
    sillM: 0, // arriva al pavimento
    leafThicknessM: 0.055,
    wallThicknessM: tExt,
    corniceSideM: 0.06, // 6 cm
    corniceTopM: 0.06, // 6 cm
    inwardNormalX: 0,
    inwardNormalZ: 1, // opens South inward into Camera Maurizio
    hingeAtStart: true,
    colorHex: '#e2e8f0',
    openingNote: 'Arriva al pavimento · cornici 6 cm · apertura interna',
    isExact: true,
    compositeGroupId: 'composite_mau_nord',
  });

  // =========================================================================
  // 3. CLICKABLE ROOM-SCOPED VISIBLE FACES (ONE FACE PER ROOM SIDE!)
  // =========================================================================

  // --- Camera Maurizio ---
  pushFace({
    id: 'face_mau_nord_ovest',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Parete Nord (tratto ovest vetrata)',
    wallKind: 'exterior',
    x1: 0,
    z1: 0,
    x2: mNorthWestWall,
    z2: 0,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tExt,
    isExact: true,
    parentWallTotalM: mNorthTotal,
    parentWallDescription: 'Parete Nord completa (1m 50,5cm + Vetrata 1m 41,5cm + 68,5cm)',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_mau_nord',
  });
  pushFace({
    id: 'face_mau_nord_est',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Parete Nord (tratto est vetrata)',
    wallKind: 'exterior',
    x1: mNorthWestWall + mVetrataWidth,
    z1: 0,
    x2: mEastX,
    z2: 0,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tExt,
    isExact: true,
    parentWallTotalM: mNorthTotal,
    parentWallDescription: 'Parete Nord completa (1m 50,5cm + Vetrata 1m 41,5cm + 68,5cm)',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_mau_nord',
  });
  pushFace({
    id: 'face_mau_est',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Parete Est (non misurata, stimata)',
    wallKind: 'exterior',
    x1: mEastX,
    z1: 0,
    x2: mEastX,
    z2: mSouthZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    isDeduced: true,
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_mau_sud',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Parete Sud (non misurata, confine Bagno Princ.)',
    wallKind: 'interior',
    x1: mEastX,
    z1: mSouthZ,
    x2: mDoorWallTotal,
    z2: mSouthZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    isDeduced: true,
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_mau_rientranza',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Rientranza Corridoio (Sud → Nord)',
    wallKind: 'interior',
    x1: mDoorWallTotal,
    z1: mSouthZ,
    x2: mDoorWallTotal,
    z2: mDoorZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: true,
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_mau_spalla_est',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Spalla Est porta',
    wallKind: 'interior',
    x1: mDoorWallTotal,
    z1: mDoorZ,
    x2: mDoorSpallaW + mDoorWidth,
    z2: mDoorZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: true,
    parentWallTotalM: mDoorWallTotal,
    parentWallDescription: 'Parete porta completa (19cm + Porta 81,5cm + 10cm)',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_mau_porta',
  });
  pushFace({
    id: 'face_mau_spalla_ovest',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Spalla Ovest porta',
    wallKind: 'interior',
    x1: mDoorSpallaW,
    z1: mDoorZ,
    x2: 0,
    z2: mDoorZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: true,
    parentWallTotalM: mDoorWallTotal,
    parentWallDescription: 'Parete porta completa (19cm + Porta 81,5cm + 10cm)',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_mau_porta',
  });
  pushFace({
    id: 'face_mau_ovest',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Parete Ovest (visibile da Camera Maurizio)',
    wallKind: 'interior',
    x1: 0,
    z1: mDoorZ,
    x2: 0,
    z2: 0,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: true,
    editableThicknessKey: 'interiorWallThicknessM',
  });

  // --- Camera Matrimoniale (Transparent Estimated) ---
  pushFace({
    id: 'face_mat_nord',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Nord Matrimoniale',
    wallKind: 'exterior',
    x1: matWestX,
    z1: 0,
    x2: matEastX,
    z2: 0,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'matrimonialeWidthM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_mat_est',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Est Matrimoniale (visibile intera)',
    wallKind: 'interior',
    x1: matEastX,
    z1: 0,
    x2: matEastX,
    z2: matEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'matrimonialeLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_mat_sud',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Sud (confine Camera Roberta)',
    wallKind: 'interior',
    x1: matEastX,
    z1: matEndZ,
    x2: matWestX,
    z2: matEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'matrimonialeWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_mat_ovest',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Ovest Matrimoniale',
    wallKind: 'exterior',
    x1: matWestX,
    z1: matEndZ,
    x2: matWestX,
    z2: 0,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'matrimonialeLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });

  // --- Corridoio (Transparent side walls + South side of Maurizio door wall) ---
  const corrDoorRightStart = r3(mDoorSpallaW + mDoorWidth);
  const corrDoorRightLen = r3(Math.max(0, corrRecessEastX - corrDoorRightStart));
  pushFace({
    id: 'face_corr_spalla_ovest',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Spalla Ovest porta (lato Sud)',
    wallKind: 'interior',
    x1: 0,
    z1: corrStartZ,
    x2: mDoorSpallaW,
    z2: corrStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: true,
    parentWallTotalM: corrRecessEastX,
    parentWallDescription: 'Parete Porta lato Corridoio (10cm + Porta 81,5cm + 9cm)',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_corr_porta',
  });
  if (corrDoorRightLen >= 0.01) {
    pushFace({
      id: 'face_corr_spalla_est',
      roomId: 'corridoio',
      roomName: 'Corridoio',
      label: 'Spalla Est porta (lato Sud)',
      wallKind: 'interior',
      x1: corrDoorRightStart,
      z1: corrStartZ,
      x2: corrRecessEastX,
      z2: corrStartZ,
      nx: 0,
      nz: 1,
      heightM: H,
      thicknessM: tInt,
      isExact: true,
      parentWallTotalM: corrRecessEastX,
      parentWallDescription: 'Parete Porta lato Corridoio (10cm + Porta 81,5cm + 9cm)',
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_corr_porta',
    });
  }
  pushFace({
    id: 'face_corr_est',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Est Corridoio',
    wallKind: 'interior',
    x1: corrSouthEastX,
    z1: corrStartZ,
    x2: corrSouthEastX,
    z2: corrEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'corridoioLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_corr_ovest',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Ovest Corridoio',
    wallKind: 'interior',
    x1: 0,
    z1: corrEndZ,
    x2: 0,
    z2: corrStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'corridoioLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });

  // --- Bagno Principale (Transparent Estimated) ---
  pushFace({
    id: 'face_bagno_nord',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Nord Bagno Principale',
    wallKind: 'interior',
    x1: bagnoWestX,
    z1: bagnoStartZ,
    x2: mEastX,
    z2: bagnoStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'corridoioWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_bagno_est',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Est Bagno Principale',
    wallKind: 'exterior',
    x1: mEastX,
    z1: bagnoStartZ,
    x2: mEastX,
    z2: bagnoEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'bagnoPrincipaleLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_bagno_sud',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Sud (confine Bagno Ospiti)',
    wallKind: 'interior',
    x1: mEastX,
    z1: bagnoEndZ,
    x2: bagnoWestX,
    z2: bagnoEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'corridoioWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_bagno_ovest',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Ovest Bagno Principale',
    wallKind: 'interior',
    x1: bagnoWestX,
    z1: bagnoEndZ,
    x2: bagnoWestX,
    z2: bagnoStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'bagnoPrincipaleLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });

  // --- Bagno Ospiti (Transparent Estimated) ---
  pushFace({
    id: 'face_ospiti_nord',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Nord Bagno Ospiti',
    wallKind: 'interior',
    x1: bagnoWestX,
    z1: ospitiStartZ,
    x2: mEastX,
    z2: ospitiStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'corridoioWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_ospiti_est',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Est Bagno Ospiti',
    wallKind: 'exterior',
    x1: mEastX,
    z1: ospitiStartZ,
    x2: mEastX,
    z2: ospitiEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'bagnoOspitiLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_ospiti_sud',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Sud Bagno Ospiti',
    wallKind: 'interior',
    x1: mEastX,
    z1: ospitiEndZ,
    x2: bagnoWestX,
    z2: ospitiEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'corridoioWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_ospiti_ovest',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Ovest Bagno Ospiti',
    wallKind: 'interior',
    x1: bagnoWestX,
    z1: ospitiEndZ,
    x2: bagnoWestX,
    z2: ospitiStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'bagnoOspitiLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });

  // --- Camera Roberta (Transparent Estimated) ---
  pushFace({
    id: 'face_rob_nord',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Parete Nord Camera Roberta',
    wallKind: 'interior',
    x1: robWestX,
    z1: robStartZ,
    x2: matEastX,
    z2: robStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'robertaWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_rob_est',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Parete Est Camera Roberta',
    wallKind: 'interior',
    x1: matEastX,
    z1: robStartZ,
    x2: matEastX,
    z2: robEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'robertaLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_rob_sud',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Parete Sud Camera Roberta',
    wallKind: 'interior',
    x1: matEastX,
    z1: robEndZ,
    x2: robWestX,
    z2: robEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'robertaWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_rob_ovest',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Parete Ovest Camera Roberta',
    wallKind: 'exterior',
    x1: robWestX,
    z1: robEndZ,
    x2: robWestX,
    z2: robStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'robertaLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });

  // --- Salone (Transparent Estimated) ---
  pushFace({
    id: 'face_salone_nord_o',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Nord-Ovest Salone',
    wallKind: 'interior',
    x1: saloneWestX,
    z1: saloneStartZ,
    x2: 0,
    z2: saloneStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'saloneWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_salone_nord_e',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Nord-Est Salone',
    wallKind: 'interior',
    x1: corrSouthEastX,
    z1: saloneStartZ,
    x2: saloneEastX,
    z2: saloneStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'saloneWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_salone_est',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Est Salone',
    wallKind: 'exterior',
    x1: saloneEastX,
    z1: saloneStartZ,
    x2: saloneEastX,
    z2: saloneEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'saloneLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_salone_sud_centro',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Sud Salone (tra Ripostiglio e Cucina)',
    wallKind: 'exterior',
    x1: cucWestX,
    z1: saloneEndZ,
    x2: ripEastX + tInt,
    z2: saloneEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'saloneWidthM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_salone_rip_nord',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Ripostiglio (lato nord in Salone)',
    wallKind: 'interior',
    x1: ripEastX + tInt,
    z1: ripNorthZ - tInt,
    x2: saloneWestX,
    z2: ripNorthZ - tInt,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'ripostiglioWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_salone_rip_est',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Ripostiglio (lato est in Salone)',
    wallKind: 'interior',
    x1: ripEastX + tInt,
    z1: saloneEndZ,
    x2: ripEastX + tInt,
    z2: ripNorthZ - tInt,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'ripostiglioLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_salone_ovest',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Ovest Salone',
    wallKind: 'exterior',
    x1: saloneWestX,
    z1: ripNorthZ - tInt,
    x2: saloneWestX,
    z2: saloneStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'saloneLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });

  // --- Ripostiglio (SW corner inside Salone) ---
  pushFace({
    id: 'face_rip_nord',
    roomId: 'ripostiglio',
    roomName: 'Ripostiglio',
    label: 'Parete Nord Ripostiglio',
    wallKind: 'interior',
    x1: saloneWestX,
    z1: ripNorthZ,
    x2: ripEastX,
    z2: ripNorthZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'ripostiglioWidthM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_rip_est',
    roomId: 'ripostiglio',
    roomName: 'Ripostiglio',
    label: 'Parete Est Ripostiglio',
    wallKind: 'interior',
    x1: ripEastX,
    z1: ripNorthZ,
    x2: ripEastX,
    z2: saloneEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    editableParamKey: 'ripostiglioLenM',
    editableThicknessKey: 'interiorWallThicknessM',
  });
  pushFace({
    id: 'face_rip_sud',
    roomId: 'ripostiglio',
    roomName: 'Ripostiglio',
    label: 'Parete Sud Ripostiglio',
    wallKind: 'exterior',
    x1: ripEastX,
    z1: saloneEndZ,
    x2: saloneWestX,
    z2: saloneEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'ripostiglioWidthM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_rip_ovest',
    roomId: 'ripostiglio',
    roomName: 'Ripostiglio',
    label: 'Parete Ovest Ripostiglio',
    wallKind: 'exterior',
    x1: saloneWestX,
    z1: saloneEndZ,
    x2: saloneWestX,
    z2: ripNorthZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'ripostiglioLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });

  // --- Cucina (SE outside Salone, South->North, NO wall toward Salone) ---
  pushFace({
    id: 'face_cuc_est',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Parete Est Cucina (Sud → Nord)',
    wallKind: 'exterior',
    x1: saloneEastX,
    z1: saloneEndZ,
    x2: saloneEastX,
    z2: cucEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'cucinaLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_cuc_sud',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Parete Sud Cucina',
    wallKind: 'exterior',
    x1: saloneEastX,
    z1: cucEndZ,
    x2: cucWestX,
    z2: cucEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'cucinaWidthM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  pushFace({
    id: 'face_cuc_ovest',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Parete Ovest Cucina (Sud → Nord)',
    wallKind: 'exterior',
    x1: cucWestX,
    z1: cucEndZ,
    x2: cucWestX,
    z2: saloneEndZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    editableParamKey: 'cucinaLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
  });

  // =========================================================================
  // 4. ROOM VOLUMES (FLOOR RECTANGLES + CAMERA FOCUS METADATA)
  // =========================================================================
  rooms.push({
    id: 'camera_maurizio',
    name: 'Camera Maurizio',
    shortName: 'Maurizio',
    isExact: true,
    floorRects: [
      { x1: 0, x2: mEastX, z1: 0, z2: mDoorZ },
      { x1: mDoorWallTotal, x2: mEastX, z1: mDoorZ, z2: mSouthZ },
    ],
    centerX: r3(mEastX / 2),
    centerZ: r3(mSouthZ / 2),
    areaSqm: Math.round((mEastX * mDoorZ + mSouthTotal * mRientranzaLen) * 100) / 100,
    focusDistance: 5.2,
  });

  rooms.push({
    id: 'camera_matrimoniale',
    name: 'Camera Matrimoniale',
    shortName: 'Matrimoniale',
    isExact: false,
    floorRects: [{ x1: matWestX, x2: matEastX, z1: 0, z2: matEndZ }],
    centerX: r3((matWestX + matEastX) / 2),
    centerZ: r3(matEndZ / 2),
    areaSqm: Math.round(cfg.matrimonialeWidthM * cfg.matrimonialeLenM * 10) / 10,
    focusDistance: 6.4,
  });

  rooms.push({
    id: 'corridoio',
    name: 'Corridoio',
    shortName: 'Corridoio',
    isExact: false,
    floorRects: [
      { x1: mDoorSpallaW, x2: r3(mDoorSpallaW + mDoorWidth), z1: mDoorZ, z2: corrStartZ },
      { x1: 0, x2: corrRecessEastX, z1: corrStartZ, z2: bagnoStartZ },
      { x1: 0, x2: corrSouthEastX, z1: bagnoStartZ, z2: saloneStartZ },
    ],
    centerX: r3(corrSouthEastX / 2),
    centerZ: r3((corrStartZ + corrEndZ) / 2),
    areaSqm: Math.round(cfg.corridoioWidthM * cfg.corridoioLenM * 10) / 10,
    focusDistance: 7.2,
  });

  rooms.push({
    id: 'bagno_principale',
    name: 'Bagno Principale',
    shortName: 'Bagno Princ.',
    isExact: false,
    floorRects: [{ x1: bagnoWestX, x2: mEastX, z1: bagnoStartZ, z2: bagnoEndZ }],
    centerX: r3((bagnoWestX + mEastX) / 2),
    centerZ: r3((bagnoStartZ + bagnoEndZ) / 2),
    areaSqm: Math.round(Math.max(0.5, mEastX - bagnoWestX) * cfg.bagnoPrincipaleLenM * 10) / 10,
    focusDistance: 4.8,
  });

  rooms.push({
    id: 'bagno_ospiti',
    name: 'Bagno Ospiti',
    shortName: 'Bagno Ospiti',
    isExact: false,
    floorRects: [{ x1: bagnoWestX, x2: mEastX, z1: ospitiStartZ, z2: ospitiEndZ }],
    centerX: r3((bagnoWestX + mEastX) / 2),
    centerZ: r3((ospitiStartZ + ospitiEndZ) / 2),
    areaSqm: Math.round(Math.max(0.5, mEastX - bagnoWestX) * cfg.bagnoOspitiLenM * 10) / 10,
    focusDistance: 4.8,
  });

  rooms.push({
    id: 'camera_roberta',
    name: 'Camera Roberta',
    shortName: 'Roberta',
    isExact: false,
    floorRects: [{ x1: robWestX, x2: matEastX, z1: robStartZ, z2: robEndZ }],
    centerX: r3((robWestX + matEastX) / 2),
    centerZ: r3((robStartZ + robEndZ) / 2),
    areaSqm: Math.round(cfg.robertaWidthM * cfg.robertaLenM * 10) / 10,
    focusDistance: 6.0,
  });

  rooms.push({
    id: 'salone',
    name: 'Salone',
    shortName: 'Salone',
    isExact: false,
    floorRects: [
      { x1: saloneWestX, x2: saloneEastX, z1: saloneStartZ, z2: ripNorthZ - tInt },
      { x1: ripEastX + tInt, x2: saloneEastX, z1: ripNorthZ - tInt, z2: saloneEndZ },
    ],
    centerX: r3((saloneWestX + saloneEastX) / 2),
    centerZ: r3((saloneStartZ + saloneEndZ) / 2),
    areaSqm:
      Math.round(
        Math.max(1, cfg.saloneWidthM * cfg.saloneLenM - ripWidth * ripLen) * 10
      ) / 10,
    focusDistance: 9.2,
  });

  rooms.push({
    id: 'ripostiglio',
    name: 'Ripostiglio',
    shortName: 'Ripostiglio',
    isExact: false,
    floorRects: [{ x1: saloneWestX, x2: ripEastX, z1: ripNorthZ, z2: saloneEndZ }],
    centerX: r3((saloneWestX + ripEastX) / 2),
    centerZ: r3((ripNorthZ + saloneEndZ) / 2),
    areaSqm: Math.round(ripWidth * ripLen * 10) / 10,
    focusDistance: 4.0,
  });

  rooms.push({
    id: 'cucina',
    name: 'Cucina',
    shortName: 'Cucina',
    isExact: false,
    isOpenToParent: true,
    floorRects: [{ x1: cucWestX, x2: saloneEastX, z1: saloneEndZ, z2: cucEndZ }],
    centerX: r3((cucWestX + saloneEastX) / 2),
    centerZ: r3((saloneEndZ + cucEndZ) / 2),
    areaSqm: Math.round(cucWidth * cfg.cucinaLenM * 10) / 10,
    focusDistance: 5.4,
  });

  const compositeWalls: Mappa2CompositeWallGroup[] = [
    {
      id: 'composite_mau_nord',
      title: 'Parete Nord Vetrata (3 segmenti)',
      roomId: 'camera_maurizio',
      totalLengthM: mNorthTotal,
      x1: 0,
      z1: 0,
      x2: mEastX,
      z2: 0,
      nx: 0,
      nz: 1,
      heightM: H,
      segments: [
        {
          id: 'seg_nord_ovest',
          label: 'Parete Nord (tratto ovest)',
          shortLabel: 'Tratto Ovest',
          lengthM: mNorthWestWall,
          kind: 'wall',
          targetKind: 'face',
          targetId: 'face_mau_nord_ovest',
        },
        {
          id: 'seg_nord_vetrata',
          label: 'Vetrata',
          shortLabel: 'Vetrata',
          lengthM: mVetrataWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_vetrata_maurizio',
        },
        {
          id: 'seg_nord_est',
          label: 'Parete Nord (tratto est)',
          shortLabel: 'Tratto Est',
          lengthM: mNorthEastWall,
          kind: 'wall',
          targetKind: 'face',
          targetId: 'face_mau_nord_est',
        },
      ],
    },
    {
      id: 'composite_mau_porta',
      title: 'Parete Porta Camera Maurizio (3 segmenti)',
      roomId: 'camera_maurizio',
      totalLengthM: mDoorWallTotal,
      x1: 0,
      z1: mDoorZ,
      x2: mDoorWallTotal,
      z2: mDoorZ,
      nx: 0,
      nz: -1,
      heightM: H,
      segments: [
        {
          id: 'seg_porta_spalla_o',
          label: 'Spalla Ovest porta',
          shortLabel: 'Spalla Ovest',
          lengthM: mDoorSpallaW,
          kind: 'wall',
          targetKind: 'face',
          targetId: 'face_mau_spalla_ovest',
        },
        {
          id: 'seg_porta_anta',
          label: 'Porta',
          shortLabel: 'Porta',
          lengthM: mDoorWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_porta_maurizio',
        },
        {
          id: 'seg_porta_spalla_e',
          label: 'Spalla Est porta',
          shortLabel: 'Spalla Est',
          lengthM: mDoorSpallaE,
          kind: 'wall',
          targetKind: 'face',
          targetId: 'face_mau_spalla_est',
        },
      ],
    },
    {
      id: 'composite_corr_porta',
      title:
        corrDoorRightLen >= 0.01
          ? 'Parete Porta lato Corridoio (3 segmenti)'
          : 'Parete Porta lato Corridoio (2 segmenti)',
      roomId: 'corridoio',
      totalLengthM: corrRecessEastX,
      x1: 0,
      z1: corrStartZ,
      x2: corrRecessEastX,
      z2: corrStartZ,
      nx: 0,
      nz: 1,
      heightM: H,
      segments: [
        {
          id: 'seg_corr_spalla_o',
          label: 'Spalla Ovest porta (lato Sud)',
          shortLabel: 'Spalla Ovest',
          lengthM: mDoorSpallaW,
          kind: 'wall',
          targetKind: 'face',
          targetId: 'face_corr_spalla_ovest',
        },
        {
          id: 'seg_corr_porta_anta',
          label: 'Porta (lato Sud)',
          shortLabel: 'Porta',
          lengthM: mDoorWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_porta_maurizio_sud',
        },
        ...(corrDoorRightLen >= 0.01
          ? [
              {
                id: 'seg_corr_spalla_e',
                label: 'Spalla Est porta (lato Sud)',
                shortLabel: 'Spalla Est',
                lengthM: corrDoorRightLen,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_spalla_est',
              },
            ]
          : []),
      ],
    },
  ];

  // Scrivania Nera 120x60 cm in Camera Maurizio NW corner (x=0, z=0)
  const links = cfg.furnitureLinks || {};
  const deskOrientation = cfg.deskOrientation === 'ovest' ? 'ovest' : 'nord';
  const deskSpanX = deskOrientation === 'nord' ? 1.2 : 0.6;
  const deskSpanZ = deskOrientation === 'nord' ? 0.6 : 1.2;
  const deskMargin = 0.015;

  // Camera Matrimoniale Bed, Nightstands & Wallpaper behind bed
  const bedWall = cfg.bedWall === 'est' ? 'est' : 'nord';
  const bedW = 1.82;
  const bedD = 2.16;
  const bedH = 1.12;
  const nsW = 0.52;
  const nsD = 0.45;
  const nsH = 0.48;
  const wallGap = 0.02;

  const matMidX = r3((matWestX + matEastX) / 2);
  const matMidZ = r3(matEndZ / 2);

  let bedCx = matMidX;
  let bedCz = r3(wallGap + bedD / 2);
  let bedSpanX = bedW;
  let bedSpanZ = bedD;
  let bedFacing: 'sud' | 'ovest' = 'sud';

  let nsSxCx = 0;
  let nsSxCz = 0;
  let nsDxCx = 0;
  let nsDxCz = 0;
  let nsSpanX = nsW;
  let nsSpanZ = nsD;

  const wallpapers: Mappa2WallpaperItem[] = [];

  if (bedWall === 'nord') {
    const desiredOff = bedW / 2 + 0.14 + nsW / 2;
    const maxOff = Math.max(bedW / 2 + nsW / 2 + 0.03, cfg.matrimonialeWidthM / 2 - nsW / 2 - 0.08);
    const nsOff = r3(Math.min(desiredOff, maxOff));

    bedCx = matMidX;
    bedCz = r3(wallGap + bedD / 2);
    bedSpanX = bedW;
    bedSpanZ = bedD;
    bedFacing = 'sud';

    nsSxCx = r3(matMidX - nsOff);
    nsSxCz = r3(wallGap + nsD / 2);
    nsDxCx = r3(matMidX + nsOff);
    nsDxCz = r3(wallGap + nsD / 2);
    nsSpanX = nsW;
    nsSpanZ = nsD;

    wallpapers.push({
      id: 'wp_mat_letto',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Carta da parati botanica bordeaux',
      wallLabel: 'Parete Nord dietro il letto',
      x1: matWestX,
      z1: 0,
      x2: matEastX,
      z2: 0,
      nx: 0,
      nz: 1,
      widthM: r3(matEastX - matWestX),
      heightM: H,
      linkedProductId: links.wp_mat_letto,
    });
  } else {
    const desiredOff = bedW / 2 + 0.14 + nsW / 2;
    const maxOff = Math.max(bedW / 2 + nsW / 2 + 0.03, cfg.matrimonialeLenM / 2 - nsW / 2 - 0.08);
    const nsOff = r3(Math.min(desiredOff, maxOff));

    bedCx = r3(matEastX - wallGap - bedD / 2);
    bedCz = matMidZ;
    bedSpanX = bedD;
    bedSpanZ = bedW;
    bedFacing = 'ovest';

    nsSxCx = r3(matEastX - wallGap - nsD / 2);
    nsSxCz = r3(matMidZ - nsOff);
    nsDxCx = r3(matEastX - wallGap - nsD / 2);
    nsDxCz = r3(matMidZ + nsOff);
    nsSpanX = nsD;
    nsSpanZ = nsW;

    wallpapers.push({
      id: 'wp_mat_letto',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Carta da parati botanica bordeaux',
      wallLabel: 'Parete Est dietro il letto',
      x1: matEastX,
      z1: 0,
      x2: matEastX,
      z2: matEndZ,
      nx: -1,
      nz: 0,
      widthM: r3(matEndZ),
      heightM: H,
      linkedProductId: links.wp_mat_letto,
    });
  }

  const furniture: Mappa2FurnitureItem[] = [
    {
      id: 'furn_mau_scrivania',
      kind: 'desk',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Scrivania Nera',
      subtitle: 'Angolo Nord-Ovest · 120×60',
      widthM: 1.2,
      depthM: 0.6,
      heightM: 0.75,
      spanX: deskSpanX,
      spanZ: deskSpanZ,
      cx: r3(deskMargin + deskSpanX / 2),
      cz: r3(deskMargin + deskSpanZ / 2),
      orientation: deskOrientation,
      colorHex: '#171717',
      linkedProductId: links.furn_mau_scrivania ?? cfg.deskLinkedProductId,
    },
    {
      id: 'furn_mat_letto',
      kind: 'bed',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Letto Matrimoniale',
      subtitle: 'Imbottito beige · Rete a doghe',
      widthM: bedW,
      depthM: bedD,
      heightM: bedH,
      spanX: bedSpanX,
      spanZ: bedSpanZ,
      cx: bedCx,
      cz: bedCz,
      orientation: bedFacing,
      colorHex: '#d5cec4',
      linkedProductId: links.furn_mat_letto,
    },
    {
      id: 'furn_mat_comodino_sx',
      kind: 'nightstand',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Comodino Sinistro',
      subtitle: 'Grigio tortora · 2 cassetti',
      widthM: nsW,
      depthM: nsD,
      heightM: nsH,
      spanX: nsSpanX,
      spanZ: nsSpanZ,
      cx: nsSxCx,
      cz: nsSxCz,
      orientation: bedFacing,
      colorHex: '#c2bfb8',
      linkedProductId: links.furn_mat_comodino_sx,
    },
    {
      id: 'furn_mat_comodino_dx',
      kind: 'nightstand',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Comodino Destro',
      subtitle: 'Grigio tortora · 2 cassetti',
      widthM: nsW,
      depthM: nsD,
      heightM: nsH,
      spanX: nsSpanX,
      spanZ: nsSpanZ,
      cx: nsDxCx,
      cz: nsDxCz,
      orientation: bedFacing,
      colorHex: '#c2bfb8',
      linkedProductId: links.furn_mat_comodino_dx,
    },
  ];

  const minX = Math.min(matWestX, robWestX, saloneWestX) - tExt;
  const maxX = mEastX + tExt;
  const minZ = -tExt;
  const maxZ = cucEndZ + tExt;

  return {
    config: cfg,
    walls,
    faces,
    openings,
    compositeWalls,
    furniture,
    wallpapers,
    rooms,
    bounds: {
      minX: r3(minX),
      maxX: r3(maxX),
      minZ: r3(minZ),
      maxZ: r3(maxZ),
      centerX: r3((minX + maxX) / 2),
      centerZ: r3((minZ + maxZ) / 2),
      width: r3(maxX - minX),
      depth: r3(maxZ - minZ),
    },
  };
}
