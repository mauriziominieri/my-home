import { HomeArticleRecord } from '../types/home';

export const MAPPA_DOC_ID = 'house_mappa_state';
export const SYSTEM_ROOM_MAPPA = '__mappa__';
export const MAPPA_LOCAL_STORAGE_KEY = 'myhome_mappa_config_v1';

export type MappaRoomId =
  | 'camera_maurizio'
  | 'camera_matrimoniale'
  | 'corridoio'
  | 'bagno_principale'
  | 'bagno_ospiti'
  | 'camera_roberta'
  | 'salone'
  | 'ripostiglio'
  | 'cucina'
  | 'terrazza_est'
  | 'terrazza_ovest';

export type MappaEditableParamKey =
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
  | 'terrazzaEstDepthM'
  | 'terrazzaGlassThicknessM'
  | 'terrazzaGlassHeightM'
  | 'interiorWallThicknessM'
  | 'exteriorWallThicknessM'
  | 'ceilingHeightM';

export interface MappaDimensionsConfig {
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
  terrazzaEstDepthM?: number;
  terrazzaGlassThicknessM?: number;
  terrazzaGlassHeightM?: number;
  deskOrientation?: 'nord' | 'ovest';
  deskLinkedProductId?: string;
  bedWall?: 'nord' | 'est';
  furnitureLinks?: Record<string, string>;
  confirmedFaceIds?: string[];
  confirmedSegmentIds?: string[];
  segmentMeasureOverrides?: Record<string, number>;
  confirmedFurnitureMeasureIds?: string[];
  furnitureMeasureOverrides?: Record<string, MappaFurnitureCustomDims>;
  confirmedOpeningMeasureIds?: string[];
  openingMeasureOverrides?: Record<string, MappaOpeningCustomDims>;
  unlockedOverrideKeys?: string[];
  updatedAt?: string;
}

export const DEFAULT_MAPPA_CONFIG: MappaDimensionsConfig = {
  ceilingHeightM: 2.7,
  interiorWallThicknessM: 0.12,
  exteriorWallThicknessM: 0.3,
  matrimonialeWidthM: 3.8,
  matrimonialeLenM: 4.2,
  corridoioWidthM: 0.99,
  corridoioLenM: 4.57,
  bagnoPrincipaleLenM: 2.015,
  bagnoOspitiLenM: 1.76,
  robertaWidthM: 3.8,
  robertaLenM: 2.8,
  saloneWidthM: 5.55,
  saloneLenM: 4.625,
  ripostiglioWidthM: 2.105,
  ripostiglioLenM: 0.995,
  cucinaWidthM: 2.385,
  cucinaLenM: 4.325,
  terrazzaEstDepthM: 1.85,
  terrazzaGlassThicknessM: 0.016,
  terrazzaGlassHeightM: 0.77,
  deskOrientation: 'nord',
  bedWall: 'nord',
  furnitureLinks: {},
  confirmedFaceIds: [],
  confirmedSegmentIds: [],
  segmentMeasureOverrides: {},
  confirmedFurnitureMeasureIds: [],
  furnitureMeasureOverrides: {},
  confirmedOpeningMeasureIds: [],
  openingMeasureOverrides: {},
  unlockedOverrideKeys: [],
};

export interface MappaParamMeta {
  key: MappaEditableParamKey;
  label: string;
  roomName: string;
  minCm: number;
  maxCm: number;
  stepCm: number;
}

export const MAPPA_PARAM_META: Record<MappaEditableParamKey, MappaParamMeta> = {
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
    stepCm: 1,
  },
  bagnoOspitiLenM: {
    key: 'bagnoOspitiLenM',
    label: 'Profondità Bagno Ospiti',
    roomName: 'Bagno Ospiti',
    minCm: 110,
    maxCm: 500,
    stepCm: 1,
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
    minCm: 345,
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
  terrazzaEstDepthM: {
    key: 'terrazzaEstDepthM',
    label: 'Profondità Terrazza Est',
    roomName: 'Terrazza Est',
    minCm: 100,
    maxCm: 380,
    stepCm: 5,
  },
  terrazzaGlassThicknessM: {
    key: 'terrazzaGlassThicknessM',
    label: 'Spessore vetri balaustra (P)',
    roomName: 'Terrazza Est',
    minCm: 0.5,
    maxCm: 5,
    stepCm: 0.1,
  },
  terrazzaGlassHeightM: {
    key: 'terrazzaGlassHeightM',
    label: 'Altezza vetri balaustra (H)',
    roomName: 'Terrazza Est',
    minCm: 30,
    maxCm: 200,
    stepCm: 1,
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

export interface MappaWallBlock {
  id: string;
  x1: number;
  x2: number;
  /** Optional X bounds at z2 for slightly angled/non-90° walls (defaults to x1, x2) */
  x1South?: number;
  x2South?: number;
  z1: number;
  z2: number;
  y1: number;
  y2: number;
  isExact: boolean;
  isExterior: boolean;
}

export interface MappaClickableFace {
  id: string;
  roomId: MappaRoomId;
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
  editableParamKey?: MappaEditableParamKey;
  editableThicknessKey?: 'interiorWallThicknessM' | 'exteriorWallThicknessM';
  compositeGroupId?: MappaCompositeWallGroupId;
}

export type MappaCompositeWallGroupId =
  | 'composite_mau_nord'
  | 'composite_mau_est'
  | 'composite_mau_sud'
  | 'composite_mau_ovest'
  | 'composite_mau_porta'
  | 'composite_corr_porta'
  | 'composite_corr_est'
  | 'composite_corr_ovest'
  | 'composite_corr_sud'
  | 'composite_mat_nord'
  | 'composite_mat_est'
  | 'composite_mat_sud'
  | 'composite_mat_ovest'
  | 'composite_rob_nord'
  | 'composite_rob_est'
  | 'composite_rob_sud'
  | 'composite_rob_ovest'
  | 'composite_bagno_nord'
  | 'composite_bagno_est'
  | 'composite_bagno_sud'
  | 'composite_bagno_ovest'
  | 'composite_ospiti_ovest'
  | 'composite_ospiti_nord'
  | 'composite_ospiti_est'
  | 'composite_ospiti_sud'
  | 'composite_salone_nord'
  | 'composite_salone_est'
  | 'composite_salone_sud'
  | 'composite_salone_rip_est'
  | 'composite_salone_rip_nord'
  | 'composite_salone_ovest'
  | 'composite_cuc_nord'
  | 'composite_cuc_est'
  | 'composite_cuc_sud'
  | 'composite_cuc_ovest'
  | 'composite_terrazza_est'
  | 'composite_terrazza_nord'
  | 'composite_terrazza_ovest_nord'
  | 'composite_terrazza_sud'
  | 'composite_terrazza_ovest_salone'
  | 'composite_terrazza_casa_est'
  | 'composite_terrazza_casa_nord'
  | 'composite_tovest_ovest'
  | 'composite_tovest_nord'
  | 'composite_tovest_sud'
  | 'composite_tovest_casa_nord'
  | 'composite_tovest_casa_salone';

export interface MappaCompositeSegment {
  id: string;
  label: string;
  shortLabel: string;
  lengthM: number;
  kind: 'wall' | 'opening' | 'furniture';
  targetKind: 'face' | 'opening' | 'furniture';
  targetId: string;
  isExact?: boolean;
  isBuiltinExact?: boolean;
  isMergedBareWall?: boolean;
}

export interface MappaCompositeDisplayEntry {
  segment: MappaCompositeSegment;
  /** Inclusive start index in cg.segments */
  startIdx: number;
  /** Exclusive end index in cg.segments */
  endIdx: number;
  /** True when multiple segments (including hidden furniture) are collapsed into one bare-wall span */
  isMerged: boolean;
}

export interface MappaCompositeWallGroup {
  id: MappaCompositeWallGroupId;
  title: string;
  roomId: MappaRoomId;
  totalLengthM: number;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  nx: number;
  nz: number;
  heightM: number;
  segments: MappaCompositeSegment[];
}

export interface MappaVetrataSpec {
  outerStartM: number;
  innerStartM: number;
  stileStartM: number;
  pane1WidthM: number;
  centerMullionM: number;
  pane2WidthM: number;
  stileEndM: number;
  outerEndM: number;
}

export interface MappaOpening {
  id: string;
  kind: 'door' | 'vetrata' | 'window';
  roomId: MappaRoomId;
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
  doorStyle?: 'hinged' | 'sliding';
  slideDirection?: 1 | -1;
  corniceDepthM?: number;
  /** Optional Y-axis angle offset in radians for walls slightly off 90° */
  yawOffsetRad?: number;
  /** Optional detailed asymmetrical twin-leaf breakdown */
  vetrataSpec?: MappaVetrataSpec;
  colorHex: string;
  corniceColorHex?: string;
  defaultClosed?: boolean;
  openingNote: string;
  isExact: boolean;
  compositeGroupId?: MappaCompositeWallGroupId;
  /** True when the physical 3D mesh/leaf is already rendered by the opposite side's opening entry */
  skipPhysicalMesh?: boolean;
  confirmedAxes?: MappaOpeningConfirmedAxes;
  builtinConfirmedAxes?: MappaOpeningConfirmedAxes;
}

export type MappaOpeningAxis = 'w' | 'h' | 'wall' | 'leaf' | 'cornice';

export interface MappaOpeningConfirmedAxes {
  w?: boolean;
  h?: boolean;
  wall?: boolean;
  leaf?: boolean;
  cornice?: boolean;
}

export interface MappaOpeningCustomDims {
  widthM?: number;
  heightM?: number;
  wallThicknessM?: number;
  leafThicknessM?: number;
  corniceSideM?: number;
}

export interface MappaRoomVolume {
  id: MappaRoomId;
  name: string;
  shortName: string;
  isExact: boolean;
  isOpenToParent?: boolean;
  isOutdoor?: boolean;
  /** List of axis-aligned floor rectangles covering this room's interior floor */
  floorRects: { x1: number; x2: number; z1: number; z2: number }[];
  /** Optional polygon quads in XZ for slightly angled rooms */
  floorQuads?: Array<Array<{ x: number; z: number }>>;
  centerX: number;
  centerZ: number;
  areaSqm: number;
  focusDistance: number;
}

export type MappaFurnitureId =
  | 'furn_mau_scrivania'
  | 'furn_mau_sedia'
  | 'furn_mau_monitor_sx'
  | 'furn_mau_monitor_dx'
  | 'furn_mau_laptop_hp'
  | 'furn_mau_macbook'
  | 'furn_mau_iphone'
  | 'furn_mau_pc_tower'
  | 'furn_mau_scaffale'
  | 'furn_mau_chitarra_acustica'
  | 'furn_mau_ukulele'
  | 'furn_mau_chitarra_elettrica'
  | 'furn_mau_ampli'
  | 'furn_mau_mensole_est'
  | 'furn_mau_poltrona'
  | 'furn_mau_sedie_pieghevoli'
  | 'furn_mau_cyclette'
  | 'furn_mau_telecamera'
  | 'furn_mau_tenda'
  | 'furn_mau_scatola_derivazione'
  | 'furn_rob_scrivania'
  | 'furn_rob_sedia'
  | 'furn_rob_mobiletto'
  | 'furn_rob_tv'
  | 'furn_rob_divano'
  | 'furn_rob_tavolino'
  | 'furn_rob_telecamera'
  | 'furn_rob_mobile_stampante'
  | 'furn_rob_stampante'
  | 'furn_rob_lampada_terra'
  | 'furn_rob_lampadario'
  | 'furn_rob_tenda'
  | 'furn_mat_letto'
  | 'furn_mat_comodino_sx'
  | 'furn_mat_comodino_dx'
  | 'furn_mat_armadio'
  | 'furn_mat_como'
  | 'furn_mat_telecamera'
  | 'furn_mat_tenda'
  | 'furn_salone_madia'
  | 'furn_salone_cassettoni'
  | 'furn_salone_pensili_tv'
  | 'furn_salone_telecamera'
  | 'furn_salone_lampada_rossa'
  | 'furn_salone_alexa_bianca'
  | 'furn_salone_tv'
  | 'furn_salone_narwal'
  | 'furn_salone_tavolo'
  | 'furn_salone_sedie'
  | 'furn_salone_lampadario'
  | 'furn_salone_statua'
  | 'furn_salone_tenda_est'
  | 'furn_salone_tenda_ovest'
  | 'furn_salone_divano'
  | 'furn_salone_tappeto'
  | 'furn_salone_pianoforte'
  | 'furn_salone_medaglione'
  | 'furn_cuc_paretina'
  | 'furn_cuc_veneta'
  | 'furn_cuc_base_angolo'
  | 'furn_cuc_cassettoni_induzione'
  | 'furn_cuc_cassettone_40'
  | 'furn_cuc_lavastoviglie'
  | 'furn_cuc_cassettoni_lavello'
  | 'furn_cuc_cassettoni_sud'
  | 'furn_cuc_pensile_cappa'
  | 'furn_cuc_pensile_sud'
  | 'furn_cuc_finestra'
  | 'furn_cuc_lavello'
  | 'furn_cuc_piano_snack'
  | 'furn_cuc_tenda_nord'
  | 'furn_cuc_tenda_sud'
  | 'furn_cuc_induzione'
  | 'furn_cuc_sgabelli'
  | 'furn_cuc_frigo'
  | 'furn_cuc_forno'
  | 'furn_cuc_forno_cassettone'
  | 'furn_cuc_microonde'
  | 'furn_cuc_forno_dispensa'
  | 'furn_cuc_fornetto'
  | 'furn_cuc_dispensa'
  | 'furn_ospiti_mobile'
  | 'furn_ospiti_specchio'
  | 'furn_ospiti_bidet'
  | 'furn_ospiti_wc'
  | 'furn_ospiti_box_doccia'
  | 'furn_ospiti_lavatrice'
  | 'furn_ospiti_asciugatrice'
  | 'furn_rip_scarpiera_torre'
  | 'furn_rip_mensola_ovest'
  | 'furn_rip_mensola_nord'
  | 'furn_rip_barra_appendiabiti'
  | 'furn_rip_scarpiera_bassa'
  | 'furn_rip_mensola_est'
  | 'furn_rip_quadro_elettrico'
  | 'furn_rip_termostato'
  | 'furn_rip_cassetta_alta'
  | 'furn_rip_ripetitore_wifi'
  | 'furn_rip_ganci_cappotti'
  | 'furn_rip_pannelli_derivazione'
  | 'furn_corr_grata_deumidificatore'
  | 'furn_rip_plafoniera'
  | 'furn_tovest_scaffale_piante'
  | 'furn_tovest_sdraio_blu'
  | 'furn_tovest_rubinetto'
  | 'furn_tovest_cassetta_muro'
  | 'furn_tovest_tenda_1'
  | 'furn_tovest_tenda_2'
  | 'furn_tovest_tenda_3'
  | 'furn_tovest_tenda_4'
  | 'furn_ospiti_colonna'
  | 'furn_ospiti_plafoniera'
  | 'furn_bagno_mobile'
  | 'furn_bagno_specchio'
  | 'furn_bagno_pensile'
  | 'furn_bagno_wc'
  | 'furn_bagno_bidet'
  | 'furn_bagno_box_doccia'
  | 'furn_bagno_plafoniera'
  | 'furn_terrazza_bidoni'
  | 'furn_terrazza_mobile_salone'
  | 'furn_terrazza_mobiletto_bo_1'
  | 'furn_terrazza_mobiletto_bo_2'
  | 'furn_terrazza_panchina_bp'
  | 'furn_terrazza_pianta_bp'
  | 'furn_terrazza_armadio_mau'
  | 'furn_terrazza_ariston';

export type MappaFurnitureGroupId =
  | 'group_cucina_veneta'
  | 'group_febal'
  | 'group_telecamerina'
  | 'group_tende_sole';

export interface MappaFurnitureGroup {
  id: MappaFurnitureGroupId;
  roomId: MappaRoomId;
  roomName: string;
  label: string;
  subtitle: string;
  primaryFurnitureId: MappaFurnitureId;
  memberIds: MappaFurnitureId[];
}

export type MappaFurnitureKind =
  | 'desk'
  | 'desk_chair'
  | 'monitor'
  | 'laptop'
  | 'smartphone'
  | 'pc_tower'
  | 'wire_rack'
  | 'guitar'
  | 'ukulele'
  | 'guitar_amp'
  | 'wall_shelves_group'
  | 'armchair'
  | 'folding_chairs'
  | 'exercise_bike'
  | 'cabinet_tall'
  | 'side_table'
  | 'printer_stand'
  | 'printer'
  | 'floor_lamp'
  | 'curtain'
  | 'bed'
  | 'nightstand'
  | 'wardrobe'
  | 'dresser'
  | 'sideboard'
  | 'lowboard'
  | 'tv_wall_unit'
  | 'security_camera'
  | 'table_lamp'
  | 'smart_speaker'
  | 'tv'
  | 'robot_dock'
  | 'dining_table'
  | 'dining_chairs'
  | 'chandelier'
  | 'statue'
  | 'sofa'
  | 'rug'
  | 'piano'
  | 'wall_medallion'
  | 'wall_shelf_unit'
  | 'kitchen_run'
  | 'barstools'
  | 'induction_hob'
  | 'kitchen_fridge'
  | 'kitchen_oven'
  | 'kitchen_microwave'
  | 'kitchen_mini_oven'
  | 'kitchen_pantry'
  | 'bath_vanity'
  | 'bath_mirror'
  | 'bath_cabinet'
  | 'bidet'
  | 'toilet'
  | 'shower_enclosure'
  | 'washing_machine'
  | 'dryer'
  | 'laundry_cabinet'
  | 'ceiling_light'
  | 'terrace_prop'
  | 'kitchen_module'
  | 'storage_prop';

export function isVenetaKitchenModuleKind(kind: MappaFurnitureKind): boolean {
  return (
    kind === 'kitchen_run' ||
    kind === 'kitchen_module' ||
    kind === 'wall_shelf_unit' ||
    kind === 'kitchen_fridge' ||
    kind === 'kitchen_pantry'
  );
}

export function isTerraceGlassSegmentId(segId: string): boolean {
  return (
    segId.startsWith('seg_terr_est_vetro_') ||
    segId.startsWith('seg_terr_nord_vetro_') ||
    segId.startsWith('seg_terr_ovest_vetro_') ||
    segId === 'seg_terr_ovest_schermo' ||
    segId === 'seg_terr_sud_vetro_spessore'
  );
}

export type MappaFurnitureAxis = 'w' | 'd' | 'h';

export interface MappaFurnitureConfirmedAxes {
  w: boolean;
  d: boolean;
  h: boolean;
}

export interface MappaFurnitureCustomDims {
  widthM?: number;
  depthM?: number;
  heightM?: number;
}

export const BUILTIN_CONFIRMED_FURNITURE_AXES: Partial<
  Record<MappaFurnitureId, Partial<MappaFurnitureConfirmedAxes>>
> = {
  furn_ospiti_mobile: { w: true, d: true },
  furn_ospiti_bidet: { w: true },
  furn_ospiti_wc: { w: true },
  furn_bagno_box_doccia: { w: true, d: true, h: true },
  furn_bagno_mobile: { w: true },
  furn_bagno_specchio: { w: true, h: true },
};

export interface MappaFurnitureItem {
  id: MappaFurnitureId;
  kind: MappaFurnitureKind;
  roomId: MappaRoomId;
  roomName: string;
  label: string;
  subtitle: string;
  widthM: number;
  depthM: number;
  heightM: number;
  baseY?: number;
  spanX: number;
  spanZ: number;
  cx: number;
  cz: number;
  orientation: 'nord' | 'ovest' | 'sud' | 'est';
  curtainMode?: 'drape' | 'roman_vertical';
  colorHex: string;
  linkedProductId?: string;
  groupId?: MappaFurnitureGroupId;
  groupLabel?: string;
  groupPrimaryId?: MappaFurnitureId;
  groupRoleLabel?: string;
  compositeGroupId?: MappaCompositeWallGroupId;
  confirmedAxes?: MappaFurnitureConfirmedAxes;
  builtinConfirmedAxes?: MappaFurnitureConfirmedAxes;
}

export function resolveFurnitureEffectiveLinkedProductId(
  furn: MappaFurnitureItem,
  allFurniture: MappaFurnitureItem[]
): { productId?: string; inheritedFrom?: MappaFurnitureItem } {
  if (furn.linkedProductId) {
    return { productId: furn.linkedProductId };
  }
  if (furn.groupPrimaryId && furn.groupPrimaryId !== furn.id) {
    const primary = allFurniture.find((f) => f.id === furn.groupPrimaryId);
    if (primary?.linkedProductId) {
      return { productId: primary.linkedProductId, inheritedFrom: primary };
    }
  }
  return {};
}

export interface MappaWallpaperItem {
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

export interface MappaWallFinishItem {
  id: string;
  roomId: MappaRoomId;
  label: string;
  style?: 'solid' | 'tiles_bagno_ospiti' | 'tiles_bagno_principale';
  orientation?: 'h' | 'v';
  x?: number;
  z: number;
  x1: number;
  x2: number;
  z1?: number;
  z2?: number;
  yawOffsetRad?: number;
  yBottom: number;
  yTop: number;
  nx: number;
  nz: number;
  colorHex: string;
  borderColorHex?: string;
  borderWidthM?: number;
  skipLeftBorder?: boolean;
  skipRightBorder?: boolean;
  cutout?: {
    x1: number;
    x2: number;
    yBottom: number;
    yTop: number;
  };
  cutoutZ?: {
    z1: number;
    z2: number;
    yBottom: number;
    yTop: number;
  };
}

export type MappaSelection =
  | {
      kind: 'face';
      face: MappaClickableFace;
      compositeGroupId?: MappaCompositeWallGroupId;
      compositeSegmentId?: string;
    }
  | {
      kind: 'opening';
      opening: MappaOpening;
      focusPart?: 'leaf' | 'upper';
      compositeGroupId?: MappaCompositeWallGroupId;
      compositeSegmentId?: string;
    }
  | {
      kind: 'furniture';
      furniture: MappaFurnitureItem;
      compositeGroupId?: MappaCompositeWallGroupId;
      compositeSegmentId?: string;
    }
  | {
      kind: 'composite_wall';
      compositeWall: MappaCompositeWallGroup;
      compositeGroupId?: MappaCompositeWallGroupId;
      compositeSegmentId?: string;
    }
  | {
      kind: 'wallpaper';
      wallpaper: MappaWallpaperItem;
      compositeGroupId?: MappaCompositeWallGroupId;
      compositeSegmentId?: string;
    };

export interface MappaModelState {
  config: MappaDimensionsConfig;
  walls: MappaWallBlock[];
  faces: MappaClickableFace[];
  openings: MappaOpening[];
  compositeWalls: MappaCompositeWallGroup[];
  furniture: MappaFurnitureItem[];
  furnitureGroups: MappaFurnitureGroup[];
  wallpapers: MappaWallpaperItem[];
  wallFinishes: MappaWallFinishItem[];
  rooms: MappaRoomVolume[];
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

export function sanitizeMappaConfig(raw: unknown): MappaDimensionsConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const num = (key: keyof MappaDimensionsConfig, minM: number, maxM: number): number => {
    const val = Number(obj[key]);
    if (!Number.isFinite(val)) return DEFAULT_MAPPA_CONFIG[key] as number;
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

  const cleanConfirmed = Array.isArray(obj.confirmedFaceIds)
    ? Array.from(
        new Set(
          obj.confirmedFaceIds
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 64))
        )
      )
        .sort()
        .slice(0, 120)
    : [];

  const cleanConfirmedSegments = Array.isArray(obj.confirmedSegmentIds)
    ? Array.from(
        new Set(
          obj.confirmedSegmentIds
            .filter(
              (x): x is string => typeof x === 'string' && /^seg_[a-z0-9_]+$/.test(x.trim())
            )
            .map((x) => x.trim().slice(0, 64))
        )
      )
        .sort()
        .slice(0, 200)
    : [];

  const cleanConfirmedFurnMeasures = Array.isArray(obj.confirmedFurnitureMeasureIds)
    ? Array.from(
        new Set(
          obj.confirmedFurnitureMeasureIds
            .filter(
              (x): x is string =>
                typeof x === 'string' && /^furn_[a-z0-9_]+:(w|d|h)$/.test(x.trim())
            )
            .map((x) => x.trim().slice(0, 64))
        )
      )
        .sort()
        .slice(0, 300)
    : [];

  const cleanFurnOverrides: Record<string, MappaFurnitureCustomDims> = {};
  if (
    obj.furnitureMeasureOverrides &&
    typeof obj.furnitureMeasureOverrides === 'object' &&
    !Array.isArray(obj.furnitureMeasureOverrides)
  ) {
    for (const [k, rawDims] of Object.entries(
      obj.furnitureMeasureOverrides as Record<string, unknown>
    )) {
      if (
        typeof k !== 'string' ||
        !k.startsWith('furn_') ||
        !rawDims ||
        typeof rawDims !== 'object' ||
        Array.isArray(rawDims)
      ) {
        continue;
      }
      const d = rawDims as Record<string, unknown>;
      const cleaned: MappaFurnitureCustomDims = {};
      const wVal = Number(d.widthM);
      if (Number.isFinite(wVal) && wVal > 0) cleaned.widthM = r3(clamp(wVal, 0.001, 10));
      const dVal = Number(d.depthM);
      if (Number.isFinite(dVal) && dVal > 0) cleaned.depthM = r3(clamp(dVal, 0.001, 10));
      const hVal = Number(d.heightM);
      if (Number.isFinite(hVal) && hVal > 0) cleaned.heightM = r3(clamp(hVal, 0.001, 10));
      if (
        cleaned.widthM !== undefined ||
        cleaned.depthM !== undefined ||
        cleaned.heightM !== undefined
      ) {
        cleanFurnOverrides[k.slice(0, 60)] = cleaned;
      }
    }
  }

  const cleanConfirmedOpeningMeasures = Array.isArray(obj.confirmedOpeningMeasureIds)
    ? Array.from(
        new Set(
          obj.confirmedOpeningMeasureIds
            .filter(
              (x): x is string =>
                typeof x === 'string' &&
                /^(door|vetrata|window):-?\d+:-?\d+:(w|h|wall|leaf|cornice)$/.test(x.trim())
            )
            .map((x) => x.trim().slice(0, 64))
        )
      )
        .sort()
        .slice(0, 300)
    : [];

  const cleanOpeningOverrides: Record<string, MappaOpeningCustomDims> = {};
  if (
    obj.openingMeasureOverrides &&
    typeof obj.openingMeasureOverrides === 'object' &&
    !Array.isArray(obj.openingMeasureOverrides)
  ) {
    for (const [k, rawDims] of Object.entries(
      obj.openingMeasureOverrides as Record<string, unknown>
    )) {
      if (
        typeof k !== 'string' ||
        !/^(door|vetrata|window):-?\d+:-?\d+$/.test(k) ||
        !rawDims ||
        typeof rawDims !== 'object' ||
        Array.isArray(rawDims)
      ) {
        continue;
      }
      const d = rawDims as Record<string, unknown>;
      const cleaned: MappaOpeningCustomDims = {};
      const wVal = Number(d.widthM);
      if (Number.isFinite(wVal) && wVal > 0) cleaned.widthM = r3(clamp(wVal, 0.2, 6));
      const hVal = Number(d.heightM);
      if (Number.isFinite(hVal) && hVal > 0) cleaned.heightM = r3(clamp(hVal, 0.2, 4));
      const wallVal = Number(d.wallThicknessM);
      if (Number.isFinite(wallVal) && wallVal > 0) {
        cleaned.wallThicknessM = r3(clamp(wallVal, 0.04, 0.8));
      }
      const leafVal = Number(d.leafThicknessM);
      if (Number.isFinite(leafVal) && leafVal > 0) {
        cleaned.leafThicknessM = r3(clamp(leafVal, 0.01, 0.3));
      }
      const corVal = Number(d.corniceSideM);
      if (Number.isFinite(corVal) && corVal >= 0) {
        cleaned.corniceSideM = r3(clamp(corVal, 0, 0.4));
      }
      if (
        cleaned.widthM !== undefined ||
        cleaned.heightM !== undefined ||
        cleaned.wallThicknessM !== undefined ||
        cleaned.leafThicknessM !== undefined ||
        cleaned.corniceSideM !== undefined
      ) {
        cleanOpeningOverrides[k.slice(0, 60)] = cleaned;
      }
    }
  }

  const cleanSegOverrides: Record<string, number> = {};
  if (
    obj.segmentMeasureOverrides &&
    typeof obj.segmentMeasureOverrides === 'object' &&
    !Array.isArray(obj.segmentMeasureOverrides)
  ) {
    let segCount = 0;
    for (const [k, rawLen] of Object.entries(
      obj.segmentMeasureOverrides as Record<string, unknown>
    )) {
      if (segCount >= 300) break;
      if (typeof k !== 'string' || !/^seg_[a-z0-9_]+$/.test(k)) continue;
      const val = Number(rawLen);
      if (Number.isFinite(val) && val >= 0) {
        cleanSegOverrides[k.slice(0, 80)] = r3(clamp(val, 0, 20));
        segCount += 1;
      }
    }
  }

  const rawUnlockedOverrideKeys = Array.isArray(obj.unlockedOverrideKeys)
    ? obj.unlockedOverrideKeys
    : [];
  const cleanUnlockedOverrideKeys = Array.from(
    new Set(
      rawUnlockedOverrideKeys
        .filter((k): k is string => typeof k === 'string' && /^(seg|furn):[a-z0-9_:]+$/.test(k))
        .map((k) => k.slice(0, 80))
    )
  )
    .sort()
    .slice(0, 300);

  const migratedCorridoioLenM = num('corridoioLenM', 1.5, 12.0);
  const isLegacyDefaultCorr =
    Math.abs(migratedCorridoioLenM - 5.0) < 0.005;
  const rawBagnoOspitiLenM = num('bagnoOspitiLenM', 1.1, 5.0);
  const rawBagnoPrincipaleLenM = num('bagnoPrincipaleLenM', 1.2, 5.0);
  const rawMatrimonialeLenM = num('matrimonialeLenM', 2.5, 8.0);
  const isLegacyMatrimonialeDefault =
    Math.abs(rawMatrimonialeLenM - 4.0) < 0.005 &&
    !cleanConfirmed.includes('face_mat_sud') &&
    !cleanConfirmed.includes('face_mat_est_sud') &&
    !cleanConfirmed.includes('face_mat_ovest');
  const rawRobertaLenM = num('robertaLenM', 1.8, 7.0);
  const isLegacyOspitiDefault =
    (Math.abs(rawBagnoOspitiLenM - 2.05) < 0.005 ||
      Math.abs(rawBagnoOspitiLenM - 1.74) < 0.005 ||
      Math.abs(rawBagnoOspitiLenM - 1.71) < 0.005) &&
    !cleanConfirmed.includes('face_ospiti_sud') &&
    !cleanConfirmed.includes('face_ospiti_est');
  const isLegacyBagnoPrincipaleDefault =
    Math.abs(rawBagnoPrincipaleLenM - 2.1) < 0.005 ||
    Math.abs(rawBagnoPrincipaleLenM - 2.13) < 0.005 ||
    Math.abs(rawBagnoPrincipaleLenM - 2.08) < 0.005;
  const isLegacyRobertaDefault =
    ((isLegacyDefaultCorr && Math.abs(rawRobertaLenM - 3.31) < 0.005) ||
      (isLegacyMatrimonialeDefault && Math.abs(rawRobertaLenM - 3.0) < 0.005)) &&
    !cleanConfirmed.includes('face_rob_sud') &&
    !cleanConfirmed.includes('face_rob_est_sud') &&
    !cleanConfirmed.includes('face_rob_ovest');

  const rawCorrWidthM = num('corridoioWidthM', 0.75, 2.4);
  const isLegacyCorrWidth = Math.abs(rawCorrWidthM - 1.005) < 0.005;
  const rawSaloneWidthM = num('saloneWidthM', 3.5, 14.0);
  const isLegacySaloneWidth =
    (Math.abs(rawSaloneWidthM - 7.525) < 0.005 || Math.abs(rawSaloneWidthM - 6.635) < 0.005) &&
    !cleanConfirmed.includes('face_salone_ovest') &&
    !cleanConfirmed.includes('face_salone_sud_centro');

  const rawSaloneLenM = num('saloneLenM', 3.45, 10.0);
  const isLegacySaloneLen =
    Math.abs(rawSaloneLenM - 4.5) < 0.005 &&
    !cleanConfirmed.includes('face_salone_est') &&
    !cleanConfirmed.includes('face_salone_est_sud');

  const rawRipWidthM = num('ripostiglioWidthM', 0.7, 3.5);
  const isLegacyRipWidth =
    (Math.abs(rawRipWidthM - 1.5) < 0.005 ||
      Math.abs(rawRipWidthM - 2.15) < 0.005 ||
      Math.abs(rawRipWidthM - 2.09) < 0.005) &&
    !cleanConfirmed.includes('face_rip_est') &&
    !cleanConfirmed.includes('face_salone_rip_est') &&
    !cleanConfirmed.includes('face_salone_rip_est_nord') &&
    !cleanConfirmed.includes('face_salone_rip_est_sud') &&
    !cleanConfirmed.includes('face_rip_nord') &&
    !cleanConfirmed.includes('face_salone_rip_nord') &&
    !cleanConfirmed.includes('face_rip_sud') &&
    !cleanConfirmed.includes('face_salone_sud_ovest');
  const rawRipLenM = num('ripostiglioLenM', 0.7, 3.5);
  const isLegacyRipLen =
    (Math.abs(rawRipLenM - 1.4) < 0.005 || Math.abs(rawRipLenM - 1.2) < 0.005) &&
    !cleanConfirmed.includes('face_rip_nord') &&
    !cleanConfirmed.includes('face_salone_rip_nord') &&
    !cleanConfirmed.includes('face_rip_est') &&
    !cleanConfirmed.includes('face_salone_rip_est') &&
    !cleanConfirmed.includes('face_salone_rip_est_nord') &&
    !cleanConfirmed.includes('face_salone_rip_est_sud') &&
    !cleanConfirmed.includes('face_rip_ovest');

  const rawCucWidthM = num('cucinaWidthM', 1.4, 5.0);
  const isLegacyCucWidth =
    Math.abs(rawCucWidthM - 2.4) < 0.005 &&
    !cleanConfirmed.includes('face_cuc_sud') &&
    !cleanConfirmed.includes('face_cucina_sud');

  const rawCucinaLenM = num('cucinaLenM', 1.6, 7.0);
  const isLegacyCucinaLen =
    (Math.abs(rawCucinaLenM - 3.4) < 0.005 || Math.abs(rawCucinaLenM - 4.305) < 0.002) &&
    !cleanConfirmed.includes('face_cuc_est') &&
    !cleanConfirmed.includes('face_cuc_ovest') &&
    !cleanConfirmed.includes('face_cucina_est') &&
    !cleanConfirmed.includes('face_cucina_ovest');

  return {
    ceilingHeightM: num('ceilingHeightM', 2.2, 4.0),
    interiorWallThicknessM: num('interiorWallThicknessM', 0.05, 0.4),
    exteriorWallThicknessM: num('exteriorWallThicknessM', 0.12, 0.65),
    matrimonialeWidthM: num('matrimonialeWidthM', 2.2, 7.0),
    matrimonialeLenM: isLegacyMatrimonialeDefault
      ? DEFAULT_MAPPA_CONFIG.matrimonialeLenM
      : rawMatrimonialeLenM,
    corridoioWidthM: isLegacyCorrWidth ? DEFAULT_MAPPA_CONFIG.corridoioWidthM : rawCorrWidthM,
    corridoioLenM: isLegacyDefaultCorr ? DEFAULT_MAPPA_CONFIG.corridoioLenM : migratedCorridoioLenM,
    bagnoPrincipaleLenM: isLegacyBagnoPrincipaleDefault
      ? DEFAULT_MAPPA_CONFIG.bagnoPrincipaleLenM
      : rawBagnoPrincipaleLenM,
    bagnoOspitiLenM: isLegacyOspitiDefault ? DEFAULT_MAPPA_CONFIG.bagnoOspitiLenM : rawBagnoOspitiLenM,
    robertaWidthM: num('robertaWidthM', 2.0, 7.0),
    robertaLenM: isLegacyRobertaDefault ? DEFAULT_MAPPA_CONFIG.robertaLenM : rawRobertaLenM,
    saloneWidthM: isLegacySaloneWidth ? DEFAULT_MAPPA_CONFIG.saloneWidthM : rawSaloneWidthM,
    saloneLenM: isLegacySaloneLen ? DEFAULT_MAPPA_CONFIG.saloneLenM : rawSaloneLenM,
    ripostiglioWidthM: isLegacyRipWidth ? DEFAULT_MAPPA_CONFIG.ripostiglioWidthM : rawRipWidthM,
    ripostiglioLenM: isLegacyRipLen ? DEFAULT_MAPPA_CONFIG.ripostiglioLenM : rawRipLenM,
    cucinaWidthM: isLegacyCucWidth ? DEFAULT_MAPPA_CONFIG.cucinaWidthM : rawCucWidthM,
    cucinaLenM: isLegacyCucinaLen ? DEFAULT_MAPPA_CONFIG.cucinaLenM : rawCucinaLenM,
    terrazzaEstDepthM: num('terrazzaEstDepthM', 1.0, 3.8),
    terrazzaGlassThicknessM:
      typeof obj.terrazzaGlassThicknessM === 'number' &&
      Number.isFinite(obj.terrazzaGlassThicknessM)
        ? Math.round(clamp(obj.terrazzaGlassThicknessM, 0.005, 0.05) * 1000) / 1000
        : DEFAULT_MAPPA_CONFIG.terrazzaGlassThicknessM,
    terrazzaGlassHeightM:
      typeof obj.terrazzaGlassHeightM === 'number' && Number.isFinite(obj.terrazzaGlassHeightM)
        ? Math.round(clamp(obj.terrazzaGlassHeightM, 0.3, 2.0) * 1000) / 1000
        : DEFAULT_MAPPA_CONFIG.terrazzaGlassHeightM,
    deskOrientation: obj.deskOrientation === 'ovest' ? 'ovest' : 'nord',
    deskLinkedProductId: cleanLinks.furn_mau_scrivania,
    bedWall: 'nord',
    furnitureLinks: cleanLinks,
    confirmedFaceIds: cleanConfirmed,
    confirmedSegmentIds: cleanConfirmedSegments,
    segmentMeasureOverrides: cleanSegOverrides,
    confirmedFurnitureMeasureIds: cleanConfirmedFurnMeasures,
    furnitureMeasureOverrides: cleanFurnOverrides,
    confirmedOpeningMeasureIds: cleanConfirmedOpeningMeasures,
    openingMeasureOverrides: cleanOpeningOverrides,
    unlockedOverrideKeys: cleanUnlockedOverrideKeys,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function getMappaPhysicalOpeningKey(
  op: Pick<MappaOpening, 'kind' | 'cx' | 'cz'>
): string {
  return `${op.kind}:${Math.round(op.cx * 1000)}:${Math.round(op.cz * 1000)}`;
}

export function formatMappaMeasurement(meters: number): string {
  const safe = Math.max(0, Number.isFinite(meters) ? meters : 0);
  const totalCmRounded = Math.round(safe * 1000) / 10;
  const clean =
    Math.abs(totalCmRounded - Math.round(totalCmRounded)) < 0.05
      ? String(Math.round(totalCmRounded))
      : totalCmRounded.toFixed(1);
  return `${clean}cm`;
}

export const ALWAYS_VISIBLE_FURNITURE_IDS = new Set<string>([
  'furn_terrazza_ariston',
  'furn_tovest_rubinetto',
  'furn_tovest_cassetta_muro',
  'furn_rip_quadro_elettrico',
  'furn_rip_termostato',
  'furn_rip_pannelli_derivazione',
  'furn_corr_grata_deumidificatore',
  'furn_mau_scatola_derivazione',
]);

export function shouldShowCompositeWallSegments(
  cg: MappaCompositeWallGroup,
  showFurniture: boolean
): boolean {
  return (
    showFurniture ||
    cg.segments.some(
      (s) => s.kind === 'opening' || ALWAYS_VISIBLE_FURNITURE_IDS.has(s.targetId)
    ) ||
    !cg.segments.some((s) => s.kind === 'furniture')
  );
}

const getOpeningBoundaryWord = (seg: MappaCompositeSegment): string => {
  if (/finestra/i.test(seg.targetId) || /finestra/i.test(seg.label)) return 'finestra';
  if (/vetrata/i.test(seg.targetId) || /vetrata/i.test(seg.label)) return 'vetrata';
  if (/porta/i.test(seg.targetId) || /porta/i.test(seg.label)) return 'porta';
  if (/frangisole/i.test(seg.id)) return 'frangisole';
  if (/vetro/i.test(seg.id)) return 'vetro';
  return seg.shortLabel.toLowerCase();
};

const getWallDirectionWord = (shortLabel: string): string | null => {
  const m = shortLabel.match(/\b(N|S|E|O|Nord|Sud|Est|Ovest)\b/i);
  if (!m) return null;
  const token = m[1].toUpperCase();
  if (token === 'N' || token === 'NORD') return 'nord';
  if (token === 'S' || token === 'SUD') return 'sud';
  if (token === 'E' || token === 'EST') return 'est';
  if (token === 'O' || token === 'OVEST') return 'ovest';
  return null;
};

const splitTwoLeafCenterSegs = (opts: {
  idPrefix: string;
  labelPrefix: string;
  pane1M: number;
  centerMullionM: number;
  center1M?: number;
  center2M?: number;
  pane2M: number;
  targetKind: 'opening' | 'face' | 'furniture';
  targetId: string;
}): MappaCompositeSegment[] => {
  const r4 = (v: number) => Math.round(v * 10000) / 10000;
  const p1 = r4(Math.max(0.001, opts.pane1M));
  const p2 = r4(Math.max(0.001, opts.pane2M));
  const half1 = r4(Math.max(0.001, opts.center1M ?? opts.centerMullionM / 2));
  const half2 = r4(Math.max(0.001, opts.center2M ?? opts.centerMullionM - half1));
  return [
    {
      id: `${opts.idPrefix}_vetro1`,
      label: `${opts.labelPrefix} vetro 1 (${formatMappaMeasurement(p1)})`,
      shortLabel: 'Vetro 1',
      lengthM: p1,
      kind: 'opening',
      targetKind: opts.targetKind,
      targetId: opts.targetId,
    },
    {
      id: `${opts.idPrefix}_cornice_vetro1`,
      label: `${opts.labelPrefix} cornice vetro 1 (${formatMappaMeasurement(half1)})`,
      shortLabel: 'Corn. V1',
      lengthM: half1,
      kind: 'opening',
      targetKind: opts.targetKind,
      targetId: opts.targetId,
    },
    {
      id: `${opts.idPrefix}_cornice_vetro2`,
      label: `${opts.labelPrefix} cornice vetro 2 (${formatMappaMeasurement(half2)})`,
      shortLabel: 'Corn. V2',
      lengthM: half2,
      kind: 'opening',
      targetKind: opts.targetKind,
      targetId: opts.targetId,
    },
    {
      id: `${opts.idPrefix}_vetro2`,
      label: `${opts.labelPrefix} vetro 2 (${formatMappaMeasurement(p2)})`,
      shortLabel: 'Vetro 2',
      lengthM: p2,
      kind: 'opening',
      targetKind: opts.targetKind,
      targetId: opts.targetId,
    },
  ];
};

export function getDisplayCompositeEntries(
  cg: MappaCompositeWallGroup,
  showFurniture: boolean
): MappaCompositeDisplayEntry[] {
  if (showFurniture) {
    return cg.segments.map((segment, i) => ({
      segment,
      startIdx: i,
      endIdx: i + 1,
      isMerged: false,
    }));
  }
  if (!shouldShowCompositeWallSegments(cg, false)) {
    return [];
  }
  const entries: MappaCompositeDisplayEntry[] = [];
  const isBoundary = (seg: MappaCompositeSegment) =>
    seg.kind === 'opening' ||
    seg.id.includes('pilastro') ||
    ALWAYS_VISIBLE_FURNITURE_IDS.has(seg.targetId);

  let i = 0;
  while (i < cg.segments.length) {
    const seg = cg.segments[i];
    if (isBoundary(seg)) {
      entries.push({ segment: seg, startIdx: i, endIdx: i + 1, isMerged: false });
      i += 1;
      continue;
    }
    const startIdx = i;
    let hasFurniture = false;
    while (i < cg.segments.length && !isBoundary(cg.segments[i])) {
      if (cg.segments[i].kind === 'furniture') hasFurniture = true;
      i += 1;
    }
    const endIdx = i;
    if (!hasFurniture) {
      for (let k = startIdx; k < endIdx; k++) {
        entries.push({
          segment: cg.segments[k],
          startIdx: k,
          endIdx: k + 1,
          isMerged: false,
        });
      }
      continue;
    }
    const run = cg.segments.slice(startIdx, endIdx);
    const totalM = Math.round(run.reduce((sum, s) => sum + s.lengthM, 0) * 1000) / 1000;
    const faceSeg =
      run.find((s) => s.targetKind === 'face') ??
      run[0];
    const isHorizontalWall =
      cg.id.endsWith('_nord') ||
      cg.id.endsWith('_sud') ||
      cg.id === 'composite_tovest_casa_nord';
    const startsAtWallEdge = startIdx === 0;
    const endsAtWallEdge = endIdx === cg.segments.length;
    const prevSeg = cg.segments[startIdx - 1];
    const nextSeg = cg.segments[endIdx];
    const edgeSeg = startsAtWallEdge
      ? run.find((s) => s.kind === 'wall')
      : endsAtWallEdge
        ? [...run].reverse().find((s) => s.kind === 'wall')
        : undefined;
    const inferredDir = startsAtWallEdge
      ? isHorizontalWall
        ? 'ovest'
        : 'nord'
      : endsAtWallEdge
        ? isHorizontalWall
          ? 'est'
          : 'sud'
        : edgeSeg
          ? getWallDirectionWord(edgeSeg.shortLabel)
          : null;
    const dirShort =
      inferredDir === 'nord'
        ? 'N'
        : inferredDir === 'sud'
          ? 'S'
          : inferredDir === 'est'
            ? 'E'
            : inferredDir === 'ovest'
              ? 'O'
              : null;
    const shortLabel = dirShort ? `Muro ${dirShort}` : 'Muro';
    const boundaryText = (s: MappaCompositeSegment) =>
      s.kind === 'opening' ? getOpeningBoundaryWord(s) : s.shortLabel.toLowerCase();
    const label =
      startsAtWallEdge && nextSeg
        ? `Muro ${inferredDir ?? ''} → ${boundaryText(nextSeg)} (${formatMappaMeasurement(totalM)})`.replace(/\s+/g, ' ')
        : endsAtWallEdge && prevSeg
          ? `Muro ${boundaryText(prevSeg)} → ${inferredDir ?? 'parete'} (${formatMappaMeasurement(totalM)})`.replace(/\s+/g, ' ')
          : prevSeg && nextSeg
            ? `Muro ${boundaryText(prevSeg)} → ${boundaryText(nextSeg)} (${formatMappaMeasurement(totalM)})`
            : `Tratto muro (${formatMappaMeasurement(totalM)})`;

    entries.push({
      segment: {
        id: `bare:${cg.id}:${startIdx}_${endIdx}`,
        label,
        shortLabel,
        lengthM: totalM,
        kind: 'wall',
        targetKind: faceSeg.targetKind,
        targetId: faceSeg.targetId,
        isExact: run.every((s) => Boolean(s.isExact)),
        isBuiltinExact: false,
        isMergedBareWall: true,
      },
      startIdx,
      endIdx,
      isMerged: true,
    });
  }
  return entries;
}

/**
 * Finds the wall face on `cg` with the largest geometric overlap against the
 * segment range `[startIdx, endIdx)`. Prevents merged bare-wall segments from
 * missing their clickable plane or binding to the wrong side of a door when a
 * thin bare-wall gap segment (<= 2 mm) is omitted from `cg.segments`.
 */
export function findBestFaceForCompositeSpan(
  cg: MappaCompositeWallGroup,
  startIdx: number,
  endIdx: number,
  faces: readonly MappaClickableFace[],
  preferredFaceId?: string
): MappaClickableFace | null {
  const cgFaces = faces.filter((f) => f.compositeGroupId === cg.id);
  if (cgFaces.length === 0) {
    return preferredFaceId ? faces.find((f) => f.id === preferredFaceId) ?? null : null;
  }
  const cgDx = cg.x2 - cg.x1;
  const cgDz = cg.z2 - cg.z1;
  const cgLen = Math.hypot(cgDx, cgDz) || 1;
  const ux = cgDx / cgLen;
  const uz = cgDz / cgLen;
  const totalSegLen = cg.segments.reduce((sum, s) => sum + s.lengthM, 0) || cgLen;
  const scale = cgLen / totalSegLen;
  let startSum = 0;
  for (let i = 0; i < startIdx; i++) startSum += cg.segments[i]?.lengthM ?? 0;
  let spanLen = 0;
  for (let i = startIdx; i < endIdx; i++) spanLen += cg.segments[i]?.lengthM ?? 0;
  const s0 = startSum * scale;
  const s1 = (startSum + spanLen) * scale;

  let best: MappaClickableFace | null = null;
  let bestOverlap = 0;
  for (const f of cgFaces) {
    const p1 = (f.x1 - cg.x1) * ux + (f.z1 - cg.z1) * uz;
    const p2 = (f.x2 - cg.x1) * ux + (f.z2 - cg.z1) * uz;
    const f0 = Math.min(p1, p2);
    const f1 = Math.max(p1, p2);
    const overlap = Math.min(s1, f1) - Math.max(s0, f0);
    if (
      overlap > bestOverlap + 1e-4 ||
      (Math.abs(overlap - bestOverlap) <= 1e-4 && overlap > 0 && f.id === preferredFaceId)
    ) {
      best = f;
      bestOverlap = overlap;
    }
  }
  if (best) return best;
  if (preferredFaceId) {
    const pref =
      cgFaces.find((f) => f.id === preferredFaceId) ??
      faces.find((f) => f.id === preferredFaceId);
    if (pref) return pref;
  }
  return cgFaces[0];
}

/**
 * Matches a clicked `MappaClickableFace` to a visible non-opening display entry
 * on its composite wall when no unique segment target lookup exists.
 */
export function findMatchingCompositeDisplayEntryForFace(
  cg: MappaCompositeWallGroup,
  face: MappaClickableFace,
  entries: readonly MappaCompositeDisplayEntry[]
): MappaCompositeDisplayEntry | null {
  const nonOpening = entries.filter((e) => e.segment.kind !== 'opening');
  if (nonOpening.length === 0) return null;

  const exactById = nonOpening.filter(
    (e) => e.segment.targetKind === 'face' && e.segment.targetId === face.id
  );
  if (exactById.length === 1) return exactById[0];

  const cgDx = cg.x2 - cg.x1;
  const cgDz = cg.z2 - cg.z1;
  const cgLen = Math.hypot(cgDx, cgDz) || 1;
  const ux = cgDx / cgLen;
  const uz = cgDz / cgLen;
  const p1 = (face.x1 - cg.x1) * ux + (face.z1 - cg.z1) * uz;
  const p2 = (face.x2 - cg.x1) * ux + (face.z2 - cg.z1) * uz;
  const f0 = Math.min(p1, p2);
  const f1 = Math.max(p1, p2);
  const totalSegLen = cg.segments.reduce((sum, s) => sum + s.lengthM, 0) || cgLen;
  const scale = cgLen / totalSegLen;

  let best: MappaCompositeDisplayEntry | null = null;
  let bestOverlap = 0;
  let ties = 0;
  for (const entry of nonOpening) {
    let startSum = 0;
    for (let i = 0; i < entry.startIdx; i++) startSum += cg.segments[i]?.lengthM ?? 0;
    let spanLen = 0;
    for (let i = entry.startIdx; i < entry.endIdx; i++) spanLen += cg.segments[i]?.lengthM ?? 0;
    const s0 = startSum * scale;
    const s1 = (startSum + spanLen) * scale;
    const overlap = Math.min(s1, f1) - Math.max(s0, f0);
    if (overlap > bestOverlap + 1e-4) {
      best = entry;
      bestOverlap = overlap;
      ties = 1;
    } else if (overlap > 1e-4 && Math.abs(overlap - bestOverlap) <= 1e-4) {
      ties += 1;
    }
  }
  return best && ties === 1 ? best : null;
}

export function areMappaConfigsEqual(
  rawA: MappaDimensionsConfig,
  rawB: MappaDimensionsConfig
): boolean {
  const a = sanitizeMappaConfig(rawA);
  const b = sanitizeMappaConfig(rawB);
  const keys: (keyof MappaDimensionsConfig)[] = [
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
    'terrazzaEstDepthM',
    'terrazzaGlassThicknessM',
    'terrazzaGlassHeightM',
    'deskOrientation',
    'deskLinkedProductId',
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
  const confA = a.confirmedFaceIds || [];
  const confB = b.confirmedFaceIds || [];
  if (confA.length !== confB.length) return false;
  for (let i = 0; i < confA.length; i += 1) {
    if (confA[i] !== confB[i]) return false;
  }
  const confFurnA = a.confirmedFurnitureMeasureIds || [];
  const confFurnB = b.confirmedFurnitureMeasureIds || [];
  if (confFurnA.length !== confFurnB.length) return false;
  for (let i = 0; i < confFurnA.length; i += 1) {
    if (confFurnA[i] !== confFurnB[i]) return false;
  }
  const confSegA = a.confirmedSegmentIds || [];
  const confSegB = b.confirmedSegmentIds || [];
  if (confSegA.length !== confSegB.length) return false;
  for (let i = 0; i < confSegA.length; i += 1) {
    if (confSegA[i] !== confSegB[i]) return false;
  }
  const ovA = a.furnitureMeasureOverrides || {};
  const ovB = b.furnitureMeasureOverrides || {};
  const ovKeysA = Object.keys(ovA);
  const ovKeysB = Object.keys(ovB);
  if (ovKeysA.length !== ovKeysB.length) return false;
  for (const k of ovKeysA) {
    const dimA = ovA[k];
    const dimB = ovB[k];
    if (!dimB) return false;
    if (
      dimA.widthM !== dimB.widthM ||
      dimA.depthM !== dimB.depthM ||
      dimA.heightM !== dimB.heightM
    ) {
      return false;
    }
  }
  const confOpA = a.confirmedOpeningMeasureIds || [];
  const confOpB = b.confirmedOpeningMeasureIds || [];
  if (confOpA.length !== confOpB.length) return false;
  for (let i = 0; i < confOpA.length; i += 1) {
    if (confOpA[i] !== confOpB[i]) return false;
  }
  const opOvA = a.openingMeasureOverrides || {};
  const opOvB = b.openingMeasureOverrides || {};
  const opOvKeysA = Object.keys(opOvA);
  const opOvKeysB = Object.keys(opOvB);
  if (opOvKeysA.length !== opOvKeysB.length) return false;
  for (const k of opOvKeysA) {
    const dimA = opOvA[k];
    const dimB = opOvB[k];
    if (!dimB) return false;
    if (
      dimA.widthM !== dimB.widthM ||
      dimA.heightM !== dimB.heightM ||
      dimA.wallThicknessM !== dimB.wallThicknessM ||
      dimA.leafThicknessM !== dimB.leafThicknessM ||
      dimA.corniceSideM !== dimB.corniceSideM
    ) {
      return false;
    }
  }
  const segOvA = a.segmentMeasureOverrides || {};
  const segOvB = b.segmentMeasureOverrides || {};
  const segOvKeysA = Object.keys(segOvA);
  const segOvKeysB = Object.keys(segOvB);
  if (segOvKeysA.length !== segOvKeysB.length) return false;
  for (const k of segOvKeysA) {
    if (segOvA[k] !== segOvB[k]) return false;
  }
  const unlA = a.unlockedOverrideKeys || [];
  const unlB = b.unlockedOverrideKeys || [];
  if (unlA.length !== unlB.length) return false;
  for (let i = 0; i < unlA.length; i += 1) {
    if (unlA[i] !== unlB[i]) return false;
  }
  return true;
}

export function readLocalMappaConfig(): MappaDimensionsConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MAPPA_LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeMappaConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeLocalMappaConfig(cfg: MappaDimensionsConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAPPA_LOCAL_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

export function parseMappaConfigFromArticles(
  articles: readonly HomeArticleRecord[]
): MappaDimensionsConfig | null {
  const doc = articles.find((a) => a.id === MAPPA_DOC_ID);
  if (!doc) return null;
  const payload = doc.manualExtractText || doc.notes || doc.specs || '';
  if (!payload.trim()) return null;
  try {
    return sanitizeMappaConfig(JSON.parse(payload));
  } catch {
    return null;
  }
}

export function mappaConfigToArticlePayload(
  cfg: MappaDimensionsConfig
): Omit<HomeArticleRecord, 'id'> {
  const clean = sanitizeMappaConfig({ ...cfg, updatedAt: new Date().toISOString() });
  return {
    name: 'Mappa · Misure Casa 3D',
    brand: 'Mappa',
    model: '3D V1',
    category: 'altro',
    room: SYSTEM_ROOM_MAPPA,
    familyWarranty: false,
    specs: `Altezza ${formatMappaMeasurement(clean.ceilingHeightM)}`,
    notes: 'Salvataggio configurazione misure Mappa',
    manualExtractText: JSON.stringify(clean),
  };
}

/**
 * Exact architectural measurements for Camera Maurizio (interior faces):
 * - Origin (x=0, z=0) is the NW interior corner of Camera Maurizio.
 * - +X = East, -X = West, +Z = South, -Z = North, +Y = Up.
 */
export function buildMappaModel(rawCfg: MappaDimensionsConfig): MappaModelState {
  const cfg = sanitizeMappaConfig(rawCfg);
  const H = cfg.ceilingHeightM;
  const tInt = cfg.interiorWallThicknessM;
  const tExt = cfg.exteriorWallThicknessM;

  // Resolve segmentMeasureOverrides BEFORE building walls, openings, faces and furniture
  // so confirming/changing a segment actually moves/resizes the 3D geometry and keeps
  // highlight planes pixel-locked (segScale === 1.000).
  const segOverridesEarly = cfg.segmentMeasureOverrides || {};
  const unlockedOverrideSetEarly = new Set(cfg.unlockedOverrideKeys || []);
  const drivenSegIdSet = new Set<string>();
  const markDriven = (...ids: string[]) => {
    for (const id of ids) drivenSegIdSet.add(id);
  };
  const isSegOvActive = (id: string, builtinExact = false): boolean => {
    if (builtinExact && !unlockedOverrideSetEarly.has(`seg:${id}`)) return false;
    const v = segOverridesEarly[id];
    return typeof v === 'number' && Number.isFinite(v) && v > 0;
  };
  const hasSegOv = (id: string, builtinExact = false): boolean => isSegOvActive(id, builtinExact);
  const readSegOv = (
    id: string,
    fallback: number,
    min: number,
    max: number,
    builtinExact = false
  ): number => {
    if (builtinExact && !unlockedOverrideSetEarly.has(`seg:${id}`)) return fallback;
    const v = segOverridesEarly[id];
    const isValid =
      typeof v === 'number' && Number.isFinite(v) && (min <= 0 ? v >= 0 : v > 0);
    if (!isValid) return fallback;
    return r3(clamp(v, min <= 0 ? 0 : Math.min(min, 0.001), max));
  };
  const readSegPairOv = (
    idA: string,
    idB: string,
    fallback: number,
    min: number,
    max: number,
    builtinA = false,
    builtinB = false
  ): number => {
    if (isSegOvActive(idA, builtinA)) return r3(clamp(segOverridesEarly[idA], Math.min(min, 0.001), max));
    if (isSegOvActive(idB, builtinB)) return r3(clamp(segOverridesEarly[idB], Math.min(min, 0.001), max));
    return fallback;
  };
  const isSegOvZeroOk = (id: string): boolean => {
    const v = segOverridesEarly[id];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0;
  };
  const hasSegOvFor = (id: string, builtinExact = false, allowZero = false): boolean => {
    if (builtinExact && !unlockedOverrideSetEarly.has(`seg:${id}`)) return false;
    const v = segOverridesEarly[id];
    return typeof v === 'number' && Number.isFinite(v) && (allowZero ? v >= 0 : v > 0);
  };
  const readSegOvZeroOk = (
    id: string,
    fallback: number,
    max: number,
    builtinExact = false
  ): number => {
    if (builtinExact && !unlockedOverrideSetEarly.has(`seg:${id}`)) return fallback;
    const v = segOverridesEarly[id];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return fallback;
    return r3(clamp(v, 0, Math.max(0, max)));
  };
  interface WallSegItemSpec {
    segId: string;
    defaultW: number;
    defaultStart: number;
    minW?: number;
    builtinExact?: boolean;
  }
  interface WallSegGapSpec {
    segId: string;
    builtinExact?: boolean;
  }
  const solveWallSegLayout = (
    startPos: number,
    endPos: number,
    items: WallSegItemSpec[],
    gaps: WallSegGapSpec[]
  ) => {
    const wallLen = r3(Math.max(0, endPos - startPos));
    for (const it of items) markDriven(it.segId);
    for (const g of gaps) if (g.segId) markDriven(g.segId);

    const n = items.length;
    const itemWidths = items.map((it) => {
      if (hasSegOvFor(it.segId, it.builtinExact, false)) {
        const minW = Math.min(it.minW ?? 0.05, wallLen);
        return r3(clamp(segOverridesEarly[it.segId], minW, wallLen));
      }
      return r3(clamp(it.defaultW, 0, wallLen));
    });
    const itemSumRaw = itemWidths.reduce((s, w) => s + w, 0);
    if (itemSumRaw > wallLen && itemSumRaw > 0.001) {
      const k = wallLen / itemSumRaw;
      for (let i = 0; i < n; i++) itemWidths[i] = r3(itemWidths[i] * k);
    }
    const itemSum = r3(itemWidths.reduce((s, w) => s + w, 0));
    const freeM = r3(Math.max(0, wallLen - itemSum));

    const defGaps: number[] = [];
    let prevEnd = startPos;
    for (let i = 0; i < n; i++) {
      defGaps.push(r3(Math.max(0, items[i].defaultStart - prevEnd)));
      prevEnd = items[i].defaultStart + items[i].defaultW;
    }
    defGaps.push(r3(Math.max(0, endPos - prevEnd)));

    const gapOvs = gaps.map((g) =>
      g.segId && hasSegOvFor(g.segId, g.builtinExact, true)
        ? r3(clamp(segOverridesEarly[g.segId], 0, freeM))
        : null
    );
    const anyGapOv = gapOvs.some((v) => v !== null);
    const anyItemOv = items.some((it) => hasSegOvFor(it.segId, it.builtinExact, false));

    let finalGaps: number[];
    if (!anyGapOv && !anyItemOv) {
      finalGaps = defGaps.map((v) => v);
    } else {
      finalGaps = new Array(n + 1).fill(0);
      let fixedSum = 0;
      const freeIdxs: number[] = [];
      for (let i = 0; i <= n; i++) {
        if (gapOvs[i] !== null) {
          finalGaps[i] = gapOvs[i] as number;
          fixedSum += finalGaps[i];
        } else {
          freeIdxs.push(i);
        }
      }
      if (fixedSum > freeM && fixedSum > 0.0001) {
        const k = freeM / fixedSum;
        for (let i = 0; i <= n; i++) {
          if (gapOvs[i] !== null) finalGaps[i] = r3(finalGaps[i] * k);
        }
        fixedSum = finalGaps.reduce((s, v) => s + v, 0);
      }
      const rem = r3(Math.max(0, freeM - fixedSum));
      if (freeIdxs.length > 0) {
        const freeDefSum = freeIdxs.reduce((s, idx) => s + defGaps[idx], 0);
        if (freeDefSum > 0.0005) {
          let used = 0;
          for (let j = 0; j < freeIdxs.length; j++) {
            const idx = freeIdxs[j];
            if (j === freeIdxs.length - 1) {
              finalGaps[idx] = r3(Math.max(0, rem - used));
            } else {
              const v = r3((rem * defGaps[idx]) / freeDefSum);
              finalGaps[idx] = v;
              used += v;
            }
          }
        } else {
          finalGaps[freeIdxs[freeIdxs.length - 1]] = rem;
        }
      } else if (rem > 0.0005) {
        const targetIdx = n >= 2 ? n - 1 : n;
        finalGaps[targetIdx] = r3(finalGaps[targetIdx] + rem);
      }
    }

    const starts: number[] = [];
    const ends: number[] = [];
    const centers: number[] = [];
    let cursor = startPos;
    for (let i = 0; i < n; i++) {
      cursor = r3(cursor + finalGaps[i]);
      starts.push(cursor);
      const e = r3(cursor + itemWidths[i]);
      ends.push(e);
      centers.push(r3((cursor + e) / 2));
      cursor = e;
    }
    return { starts, ends, centers, widths: itemWidths, gaps: finalGaps, wallLen };
  };

  // --- CAMERA MAURIZIO EXACT INTERIOR DIMENSIONS ---
  const mWestLen = 2.43;
  const mauDoorCorniceSide = isSegOvActive('seg_porta_cornice_o')
    ? readSegOv('seg_porta_cornice_o', 0.085, 0.01, 0.25)
    : isSegOvActive('seg_porta_cornice_e')
      ? readSegOv('seg_porta_cornice_e', 0.085, 0.01, 0.25)
      : readSegPairOv('seg_corr_porta_cornice_o', 'seg_corr_porta_cornice_e', 0.085, 0.01, 0.25); // 8,5 cm cornice porta Camera Maurizio
  const mDoorSpallaW = hasSegOv('seg_porta_spalla_o')
    ? r3(readSegOv('seg_porta_spalla_o', 0.015, 0.0, 1.5) + mauDoorCorniceSide)
    : hasSegOv('seg_corr_spalla_o')
      ? r3(readSegOv('seg_corr_spalla_o', 0.015, 0.0, 1.5) + mauDoorCorniceSide)
      : 0.10;
  const mDoorWidth = readSegPairOv('seg_porta_anta', 'seg_corr_porta_anta', 0.815, 0.50, 1.60);
  const mDoorSpallaE = hasSegOv('seg_porta_spalla_e')
    ? r3(readSegOv('seg_porta_spalla_e', 0.105, 0.0, 1.5) + mauDoorCorniceSide)
    : 0.19;
  const mDoorWallTotal = r3(mDoorSpallaW + mDoorWidth + mDoorSpallaE); // 1.105 m
  const mRientranzaLen = 0.61;
  const mNorthWestWall = hasSegOv('seg_nord_ovest')
    ? readSegOv('seg_nord_ovest', 1.505, 0.50, 4.0)
    : hasSegOv('seg_nord_muro_vet')
      ? r3(1.445 + readSegOv('seg_nord_muro_vet', 0.06, 0.0, 2.0))
      : 1.505;
  const mauVetHasAnyOv =
    hasSegOv('seg_nord_vetrata_cornice_est_o') ||
    hasSegOv('seg_nord_vetrata_cornice_int_o') ||
    hasSegOv('seg_nord_vetrata_vetro1') ||
    hasSegOv('seg_nord_vetrata_cornice_vetro1') ||
    hasSegOv('seg_nord_vetrata_cornice_vetro2') ||
    hasSegOv('seg_nord_vetrata_vetro2') ||
    hasSegOv('seg_nord_vetrata_cornice_int_e') ||
    hasSegOv('seg_nord_vetrata_cornice_est_e');
  const mauVetRawOuterW = readSegOv('seg_nord_vetrata_cornice_est_o', 0.06, 0.01, 0.25);
  const mauVetRawInnerW = readSegOv('seg_nord_vetrata_cornice_int_o', 0.05, 0.01, 0.25);
  const mauVetRawPane1 = readSegOv('seg_nord_vetrata_vetro1', 0.547, 0.15, 2.0);
  const mauVetRawCenter1 = readSegOv('seg_nord_vetrata_cornice_vetro1', 0.05, 0.01, 0.25);
  const mauVetRawCenter2 = readSegOv('seg_nord_vetrata_cornice_vetro2', 0.05, 0.01, 0.25);
  const mauVetRawPane2 = readSegOv('seg_nord_vetrata_vetro2', 0.547, 0.15, 2.0);
  const mauVetRawInnerE = readSegOv('seg_nord_vetrata_cornice_int_e', 0.05, 0.01, 0.25);
  const mauVetRawOuterE = readSegOv('seg_nord_vetrata_cornice_est_e', 0.06, 0.01, 0.25);
  const mVetrataWidth = mauVetHasAnyOv
    ? r3(
        mauVetRawOuterW +
          mauVetRawInnerW +
          mauVetRawPane1 +
          mauVetRawCenter1 +
          mauVetRawCenter2 +
          mauVetRawPane2 +
          mauVetRawInnerE +
          mauVetRawOuterE
      )
    : 1.415;
  const mauVetOuterWM = mauVetHasAnyOv ? mauVetRawOuterW : 0.06;
  const mauVetInnerWM = mauVetHasAnyOv ? mauVetRawInnerW : 0.05;
  const mauVetInnerEM = mauVetHasAnyOv ? mauVetRawInnerE : 0.05;
  const mauVetOuterEM = mauVetHasAnyOv ? mauVetRawOuterE : 0.06;
  const mauVetDefGlassW = r3(Math.max(0.2, mVetrataWidth - mauVetOuterWM - mauVetInnerWM - mauVetInnerEM - mauVetOuterEM));
  const mauVetPane1M = mauVetHasAnyOv ? mauVetRawPane1 : Math.max(0.05, (mauVetDefGlassW - Math.min(0.1, mauVetDefGlassW * 0.25)) / 2);
  const mauVetCenter1M = mauVetHasAnyOv ? mauVetRawCenter1 : Math.min(0.1, mauVetDefGlassW * 0.25) / 2;
  const mauVetCenter2M = mauVetHasAnyOv ? mauVetRawCenter2 : Math.min(0.1, mauVetDefGlassW * 0.25) / 2;
  const mauVetPane2M = mauVetHasAnyOv ? mauVetRawPane2 : Math.max(0.05, (mauVetDefGlassW - Math.min(0.1, mauVetDefGlassW * 0.25)) / 2);
  const mNorthEastWall = readSegOv('seg_nord_est', 0.685, 0.05, 3.5);
  markDriven(
    'seg_porta_spalla_o',
    'seg_porta_cornice_o',
    'seg_porta_anta',
    'seg_porta_cornice_e',
    'seg_porta_spalla_e',
    'seg_corr_spalla_o',
    'seg_corr_porta_cornice_o',
    'seg_corr_porta_anta',
    'seg_corr_porta_cornice_e',
    'seg_corr_spalla_e',
    'seg_nord_ovest',
    'seg_nord_muro_vet',
    'seg_nord_est',
    'seg_nord_vetrata_cornice_est_o',
    'seg_nord_vetrata_cornice_int_o',
    'seg_nord_vetrata_vetro1',
    'seg_nord_vetrata_cornice_vetro1',
    'seg_nord_vetrata_cornice_vetro2',
    'seg_nord_vetrata_vetro2',
    'seg_nord_vetrata_cornice_int_e',
    'seg_nord_vetrata_cornice_est_e'
  );
  const mNorthTotal = r3(mNorthWestWall + mVetrataWidth + mNorthEastWall); // 3.605 m
  const mEastTotal = r3(mWestLen + mRientranzaLen); // 3.040 m
  const mSouthTotal = 2.51; // Parete Sud Camera Maurizio misurata 2m 51cm esatti

  // Derived coordinates around Camera Maurizio
  const mDoorZ = mWestLen; // 2.43
  const corrStartZ = r3(mDoorZ + tInt); // 2.55
  const mSouthZ = mEastTotal; // 3.04
  const mEastX = mNorthTotal; // 3.605 m at North corner (z = 0)
  const mSouthEastX = r3(mDoorWallTotal + mSouthTotal); // 3.615 m at South corner (z = 3.04)
  const mEastSkewLen = Math.hypot(mSouthEastX - mEastX, mSouthZ);
  const mEastWallNx = r3(-mSouthZ / mEastSkewLen);
  const mEastWallNz = r3((mSouthEastX - mEastX) / mEastSkewLen);
  const mauEastXAt = (z: number): number =>
    r3(mEastX + ((mSouthEastX - mEastX) * clamp(z, 0, mSouthZ)) / mSouthZ);

  // Corridor & adjacent estimated rooms
  // Corridor North vs South exact widths (non-90° construction: 100.5cm North -> 99cm South over 4.57m)
  const mCorrDoorSpallaE = hasSegOv('seg_corr_spalla_e')
    ? r3(readSegOv('seg_corr_spalla_e', 0.005, 0.0, 1.5) + mauDoorCorniceSide)
    : 0.09;
  const corrRecessEastX = r3(mDoorSpallaW + mDoorWidth + mCorrDoorSpallaE); // 1.005 m at North
  const bagnoCorrWallThick = 0.13;

  // Porta Bagno Principale along East Corridoio wall (1.73m South from Maurizio door wall, cornici incluse; sliding South -> North)
  const bagnoDoorCorniceSide = isSegOvActive('seg_corr_est_bagno_cornice_n')
    ? readSegOv('seg_corr_est_bagno_cornice_n', 0.09, 0.01, 0.3)
    : isSegOvActive('seg_corr_est_bagno_cornice_s')
      ? readSegOv('seg_corr_est_bagno_cornice_s', 0.09, 0.01, 0.3)
      : readSegPairOv('seg_bagno_ovest_cornice_n', 'seg_bagno_ovest_cornice_s', 0.09, 0.01, 0.3);
  const bagnoDoorWidth = readSegPairOv(
    'seg_corr_est_porta_bagno',
    'seg_bagno_ovest_porta',
    0.80,
    0.50,
    1.60
  ); // 80 cm
  const corrBagnoNorthWallLen = hasSegOv('seg_corr_est_nord')
    ? r3(readSegOv('seg_corr_est_nord', 1.64, 0.05, 4.0) + bagnoDoorCorniceSide)
    : 1.73;
  const bagnoDoorStartZ = r3(corrStartZ + corrBagnoNorthWallLen); // 4.28 m at tInt=0.12
  const bagnoDoorEndZ = r3(bagnoDoorStartZ + bagnoDoorWidth); // 5.08 m

  // 59 cm confirmed segment (cornici incluse) between Porta Bagno Principale and Porta Bagno Ospiti (sliding North -> South)
  const ospitiDoorCorniceSide = isSegOvActive('seg_corr_est_ospiti_cornice_n')
    ? readSegOv('seg_corr_est_ospiti_cornice_n', 0.09, 0.01, 0.3)
    : isSegOvActive('seg_corr_est_ospiti_cornice_s')
      ? readSegOv('seg_corr_est_ospiti_cornice_s', 0.09, 0.01, 0.3)
      : readSegPairOv('seg_ospiti_ovest_cornice_n', 'seg_ospiti_ovest_cornice_s', 0.09, 0.01, 0.3); // 9 cm cornice porta Bagno Ospiti
  const ospitiDoorWidth = readSegPairOv(
    'seg_corr_est_porta_ospiti',
    'seg_ospiti_ovest_porta',
    0.70,
    0.45,
    1.50
  ); // 70 cm
  const corrBagnoInterWallLen = hasSegOv('seg_corr_est_centro')
    ? r3(
        readSegOv('seg_corr_est_centro', 0.41, 0.02, 3.0) +
          bagnoDoorCorniceSide +
          ospitiDoorCorniceSide
      )
    : 0.59;
  const ospitiDoorStartZ = r3(bagnoDoorEndZ + corrBagnoInterWallLen); // 5.67 m
  const ospitiDoorEndZ = r3(ospitiDoorStartZ + ospitiDoorWidth); // 6.37 m

  // 65 cm cornice esclusa from Porta Bagno Ospiti (9 cm south cornice) to Porta Corridoio cornice (1 cm north projection) = 75 cm total wall segment
  const corrBagnoSouthWallLen = hasSegOv('seg_corr_est_sud')
    ? r3(readSegOv('seg_corr_est_sud', 0.66, 0.02, 3.0) + ospitiDoorCorniceSide)
    : 0.75;
  markDriven(
    'seg_corr_est_nord',
    'seg_corr_est_bagno_cornice_n',
    'seg_corr_est_porta_bagno',
    'seg_corr_est_bagno_cornice_s',
    'seg_corr_est_centro',
    'seg_corr_est_ospiti_cornice_n',
    'seg_corr_est_porta_ospiti',
    'seg_corr_est_ospiti_cornice_s',
    'seg_corr_est_sud',
    'seg_bagno_ovest_cornice_n',
    'seg_bagno_ovest_porta',
    'seg_bagno_ovest_cornice_s',
    'seg_ospiti_ovest_cornice_n',
    'seg_ospiti_ovest_porta',
    'seg_ospiti_ovest_cornice_s'
  );
  const corrEndZ = r3(ospitiDoorEndZ + corrBagnoSouthWallLen); // 7.12 m (4.57 m exact corridor length)
  const corrExactLenM = r3(corrEndZ - corrStartZ); // 4.57 m
  const corrSouthWallThick = bagnoCorrWallThick; // 13 cm pocket wall (15 cm with 1 cm cornici per side)
  const corrDoorSouthZ = r3(corrEndZ + corrSouthWallThick); // 7.25 m

  // Exact South end of Corridoio: 9 cm Spalla Ovest (cornice inclusa) + 80 cm Porta Corridoio + 10 cm Spalla Est (cornice inclusa) = 99 cm
  const corrDoorCorniceSide = readSegPairOv(
    'seg_corr_sud_cornice_o',
    'seg_corr_sud_cornice_e',
    0.09,
    0.01,
    0.30
  ); // 9 cm cornice porta Corridoio
  const corrDoorSpallaW = hasSegOv('seg_corr_sud_spalla_o')
    ? r3(readSegOv('seg_corr_sud_spalla_o', 0.0, 0.0, 1.5) + corrDoorCorniceSide)
    : 0.09;
  const corrDoorWidth = readSegOv('seg_corr_sud_porta', 0.80, 0.50, 1.60);
  const corrDoorSpallaE = hasSegOv('seg_corr_sud_spalla_e')
    ? r3(readSegOv('seg_corr_sud_spalla_e', 0.01, 0.0, 1.5) + corrDoorCorniceSide)
    : 0.10;
  markDriven(
    'seg_corr_sud_spalla_o',
    'seg_corr_sud_cornice_o',
    'seg_corr_sud_porta',
    'seg_corr_sud_cornice_e',
    'seg_corr_sud_spalla_e'
  );
  const corrSouthEastX = r3(corrDoorSpallaW + corrDoorWidth + corrDoorSpallaE); // 0.990 m

  // Smooth linear X along the slightly crooked East wall (1.005 m at z=corrStartZ -> 0.990 m at z=corrEndZ, ~0.19°)
  const corrEstX = (z: number): number =>
    r3(
      corrRecessEastX +
        ((corrSouthEastX - corrRecessEastX) * clamp(z - corrStartZ, 0, corrExactLenM)) /
          corrExactLenM
    );
  const bagnoWestXAt = (z: number): number => r3(corrEstX(z) + bagnoCorrWallThick);
  const bagnoWestX = bagnoWestXAt(corrEndZ); // 1.120 m at South corner
  const corrEastWallSkewLen = Math.hypot(corrSouthEastX - corrRecessEastX, corrExactLenM);
  const corrEastWallYawRad = Math.atan2(corrSouthEastX - corrRecessEastX, corrExactLenM);
  const corrEastWallCorrNx = r3(-corrExactLenM / corrEastWallSkewLen);
  const corrEastWallCorrNz = r3((corrSouthEastX - corrRecessEastX) / corrEastWallSkewLen);
  const corrEastWallBagnoNx = r3(-corrEastWallCorrNx);
  const corrEastWallBagnoNz = r3(-corrEastWallCorrNz);

  // Matrimoniale & Roberta (West wing)
  // Porta Matrimoniale along West Corridoio wall (18 cm South from Maurizio door wall, 9 cm cornice inclusa; hinged inward West -> South, 81 x 210 cm)
  const matDoorCornice = isSegOvActive('seg_corr_ovest_mat_cornice_n')
    ? readSegOv('seg_corr_ovest_mat_cornice_n', 0.09, 0.01, 0.3)
    : isSegOvActive('seg_corr_ovest_mat_cornice_s')
      ? readSegOv('seg_corr_ovest_mat_cornice_s', 0.09, 0.01, 0.3)
      : readSegPairOv('seg_mat_est_cornice_n', 'seg_mat_est_cornice_s', 0.09, 0.01, 0.3); // 9 cm
  const matDoorWidth = readSegPairOv(
    'seg_corr_ovest_porta_mat',
    'seg_mat_est_porta',
    0.81,
    0.50,
    1.60
  ); // 81 cm
  const corrMatNorthWallLen = hasSegOv('seg_corr_ovest_nord')
    ? r3(readSegOv('seg_corr_ovest_nord', 0.09, 0.0, 2.5) + matDoorCornice)
    : 0.18;
  const matDoorStartZ = r3(corrStartZ + corrMatNorthWallLen); // 2.73 m at tInt=0.12
  const matDoorEndZ = r3(matDoorStartZ + matDoorWidth); // 3.54 m at tInt=0.12

  // 93 cm confirmed segment (cornici 9 cm incluse) South of Porta Matrimoniale -> Porta Camera Roberta (81 x 210 cm, cornici 9 cm)
  const robDoorCornice = isSegOvActive('seg_corr_ovest_rob_cornice_n')
    ? readSegOv('seg_corr_ovest_rob_cornice_n', 0.09, 0.01, 0.3)
    : isSegOvActive('seg_corr_ovest_rob_cornice_s')
      ? readSegOv('seg_corr_ovest_rob_cornice_s', 0.09, 0.01, 0.3)
      : readSegPairOv('seg_rob_est_cornice_n', 'seg_rob_est_cornice_s', 0.09, 0.01, 0.3); // 9 cm
  const robDoorWidth = readSegPairOv(
    'seg_corr_ovest_porta_rob',
    'seg_rob_est_porta',
    0.81,
    0.50,
    1.60
  ); // 81 cm
  const corrMatRobInterWallLen = hasSegOv('seg_corr_ovest_centro')
    ? r3(readSegOv('seg_corr_ovest_centro', 0.75, 0.02, 3.0) + matDoorCornice + robDoorCornice)
    : 0.93;
  const robDoorStartZ = r3(matDoorEndZ + corrMatRobInterWallLen); // 4.47 m at tInt=0.12
  const robDoorEndZ = r3(robDoorStartZ + robDoorWidth); // 5.28 m at tInt=0.12
  markDriven(
    'seg_corr_ovest_nord',
    'seg_corr_ovest_mat_cornice_n',
    'seg_corr_ovest_porta_mat',
    'seg_corr_ovest_mat_cornice_s',
    'seg_corr_ovest_centro',
    'seg_corr_ovest_rob_cornice_n',
    'seg_corr_ovest_porta_rob',
    'seg_corr_ovest_rob_cornice_s',
    'seg_corr_ovest_sud',
    'seg_mat_est_cornice_n',
    'seg_mat_est_porta',
    'seg_mat_est_cornice_s',
    'seg_mat_est_sud',
    'seg_rob_est_nord',
    'seg_rob_est_cornice_n',
    'seg_rob_est_porta',
    'seg_rob_est_cornice_s'
  );

  const matEastX = r3(-tInt);
  const matWestX = r3(matEastX - cfg.matrimonialeWidthM);
  const matEndZ = cfg.matrimonialeLenM;
  const matEstNorthCorniceEdgeZ = r3(Math.max(0, matDoorStartZ - matDoorCornice)); // 2.640 m
  const matEstSouthCorniceEdgeZ = r3(Math.min(matEndZ, matDoorEndZ + matDoorCornice)); // 3.630 m
  const matEstNorthCorniceLenM = r3(Math.max(0, matDoorStartZ - matEstNorthCorniceEdgeZ)); // 0.090 m
  const matEstSouthCorniceLenM = r3(Math.max(0, matEstSouthCorniceEdgeZ - matDoorEndZ)); // 0.090 m
  const matEstBareSouthLenM = r3(Math.max(0, matEndZ - matEstSouthCorniceEdgeZ)); // 0.570 m
  const matComoLayout = solveWallSegLayout(
    0,
    matEstNorthCorniceEdgeZ,
    [{ segId: 'seg_mat_est_como', defaultW: 1.09, defaultStart: 1.05, minW: 0.2 }],
    [{ segId: 'seg_mat_est_muro_n' }, { segId: 'seg_mat_est_spazio' }]
  );
  const matComoFromNorthM = matComoLayout.gaps[0];
  const matComoWidthM = matComoLayout.widths[0];
  const matComoEndZ = matComoLayout.ends[0];
  const matEstSpazioDopoComoM = matComoLayout.gaps[1];
  const robStartZ = r3(matEndZ + tInt);
  const robWestX = r3(matEastX - cfg.robertaWidthM);
  const robEndZ = r3(robStartZ + cfg.robertaLenM);
  const robDoorNorthCorniceEdgeZ = r3(
    Math.max(robStartZ, robDoorStartZ - robDoorCornice)
  );
  const robDoorSouthCorniceEdgeZ = r3(
    Math.min(robEndZ, robDoorEndZ + robDoorCornice)
  );
  const robEstBareNorthLenM = r3(Math.max(0, robDoorNorthCorniceEdgeZ - robStartZ));
  const robEstNorthCorniceLenM = r3(Math.max(0, robDoorStartZ - robDoorNorthCorniceEdgeZ));
  const robEstSouthCorniceLenM = r3(Math.max(0, robDoorSouthCorniceEdgeZ - robDoorEndZ));

  // Vetrata Ovest Camera Matrimoniale (scorrevole verso Nord: 141.5 x 240 cm, cornici 6 + 5 cm)
  const matVetrataWidthBase = r3(Math.min(mVetrataWidth, Math.max(0.8, matEndZ - 0.6)));
  const matVetrataMaxW = Math.max(0.8, r3(matEndZ - 0.04));
  const matVetHasAnyOv =
    hasSegOv('seg_mat_ovest_cornice_est_n') ||
    hasSegOv('seg_mat_ovest_cornice_int_n') ||
    hasSegOv('seg_mat_ovest_vetrata_vetro1') ||
    hasSegOv('seg_mat_ovest_vetrata_cornice_vetro1') ||
    hasSegOv('seg_mat_ovest_vetrata_cornice_vetro2') ||
    hasSegOv('seg_mat_ovest_vetrata_vetro2') ||
    hasSegOv('seg_mat_ovest_cornice_int_s') ||
    hasSegOv('seg_mat_ovest_cornice_est_s');
  const matVetRawOuterN = readSegOv('seg_mat_ovest_cornice_est_n', 0.06, 0.01, 0.25);
  const matVetRawInnerN = readSegOv('seg_mat_ovest_cornice_int_n', 0.05, 0.01, 0.25);
  const matVetRawPane1 = readSegOv('seg_mat_ovest_vetrata_vetro1', 0.547, 0.15, 2.0);
  const matVetRawCenter1 = readSegOv('seg_mat_ovest_vetrata_cornice_vetro1', 0.05, 0.01, 0.25);
  const matVetRawCenter2 = readSegOv('seg_mat_ovest_vetrata_cornice_vetro2', 0.05, 0.01, 0.25);
  const matVetRawPane2 = readSegOv('seg_mat_ovest_vetrata_vetro2', 0.547, 0.15, 2.0);
  const matVetRawInnerS = readSegOv('seg_mat_ovest_cornice_int_s', 0.05, 0.01, 0.25);
  const matVetRawOuterS = readSegOv('seg_mat_ovest_cornice_est_s', 0.06, 0.01, 0.25);
  const matVetRawSum = r3(
    matVetRawOuterN +
      matVetRawInnerN +
      matVetRawPane1 +
      matVetRawCenter1 +
      matVetRawCenter2 +
      matVetRawPane2 +
      matVetRawInnerS +
      matVetRawOuterS
  );
  const matVetrataWidth = matVetHasAnyOv
    ? r3(clamp(matVetRawSum, 0.6, matVetrataMaxW))
    : matVetrataWidthBase;
  const matVetScale = matVetHasAnyOv && matVetRawSum > 0.001 ? matVetrataWidth / matVetRawSum : 1;
  const matVetOuterNM = matVetHasAnyOv ? r3(matVetRawOuterN * matVetScale) : 0.06;
  const matVetInnerNM = matVetHasAnyOv ? r3(matVetRawInnerN * matVetScale) : 0.05;
  const matVetInnerSM = matVetHasAnyOv ? r3(matVetRawInnerS * matVetScale) : 0.05;
  const matVetOuterSM = matVetHasAnyOv ? r3(matVetRawOuterS * matVetScale) : 0.06;
  const matVetrataHeightM = r3(Math.min(2.4, Math.max(1.8, H - 0.2)));
  const maxMatVetWallM = Math.max(0, r3(matEndZ - matVetrataWidth));
  const matVetrataStartZ = hasSegOv('seg_mat_ovest_nord')
    ? r3(readSegOv('seg_mat_ovest_nord', r3(clamp((matEndZ - matVetrataWidth) / 2, 0, maxMatVetWallM)), 0.0, maxMatVetWallM))
    : hasSegOv('seg_mat_ovest_sud')
      ? r3(matEndZ - matVetrataWidth - readSegOv('seg_mat_ovest_sud', r3(clamp((matEndZ - matVetrataWidth) / 2, 0, maxMatVetWallM)), 0.0, maxMatVetWallM))
      : r3(Math.max(0.2, (matEndZ - matVetrataWidth) / 2));
  const matVetrataEndZ = r3(matVetrataStartZ + matVetrataWidth);
  const matVetrataNorthWallM = matVetrataStartZ;
  const matVetrataSouthWallM = r3(Math.max(0, matEndZ - matVetrataEndZ));
  const matVetGlassW = r3(Math.max(0.2, matVetrataWidth - matVetOuterNM - matVetInnerNM - matVetInnerSM - matVetOuterSM));
  const matVetPane1M = matVetHasAnyOv ? r3(matVetRawPane1 * matVetScale) : Math.max(0.05, (matVetGlassW - Math.min(0.1, matVetGlassW * 0.25)) / 2);
  const matVetCenter1M = matVetHasAnyOv ? r3(matVetRawCenter1 * matVetScale) : Math.min(0.1, matVetGlassW * 0.25) / 2;
  const matVetCenter2M = matVetHasAnyOv ? r3(matVetRawCenter2 * matVetScale) : Math.min(0.1, matVetGlassW * 0.25) / 2;
  const matVetPane2M = matVetHasAnyOv ? r3(matVetRawPane2 * matVetScale) : Math.max(0.05, (matVetGlassW - Math.min(0.1, matVetGlassW * 0.25)) / 2);
  markDriven(
    'seg_mat_ovest_nord',
    'seg_mat_ovest_cornice_est_n',
    'seg_mat_ovest_cornice_int_n',
    'seg_mat_ovest_vetrata_vetro1',
    'seg_mat_ovest_vetrata_cornice_vetro1',
    'seg_mat_ovest_vetrata_cornice_vetro2',
    'seg_mat_ovest_vetrata_vetro2',
    'seg_mat_ovest_cornice_int_s',
    'seg_mat_ovest_cornice_est_s',
    'seg_mat_ovest_sud'
  );

  // Vetrata Ovest Camera Roberta (apertura interna doppia anta: 141.5 x 240 cm, cornici 6 + 5 cm)
  const robVetrataWidthBase = r3(Math.min(mVetrataWidth, Math.max(0.8, cfg.robertaLenM - 0.6)));
  const robVetrataMaxW = Math.max(0.8, r3(cfg.robertaLenM - 0.04));
  const robVetHasAnyOv =
    hasSegOv('seg_rob_ovest_cornice_est_n') ||
    hasSegOv('seg_rob_ovest_cornice_int_n') ||
    hasSegOv('seg_rob_ovest_vetrata_vetro1') ||
    hasSegOv('seg_rob_ovest_vetrata_cornice_vetro1') ||
    hasSegOv('seg_rob_ovest_vetrata_cornice_vetro2') ||
    hasSegOv('seg_rob_ovest_vetrata_vetro2') ||
    hasSegOv('seg_rob_ovest_cornice_int_s') ||
    hasSegOv('seg_rob_ovest_cornice_est_s');
  const robVetRawOuterN = readSegOv('seg_rob_ovest_cornice_est_n', 0.06, 0.01, 0.25);
  const robVetRawInnerN = readSegOv('seg_rob_ovest_cornice_int_n', 0.05, 0.01, 0.25);
  const robVetRawPane1 = readSegOv('seg_rob_ovest_vetrata_vetro1', 0.547, 0.15, 2.0);
  const robVetRawCenter1 = readSegOv('seg_rob_ovest_vetrata_cornice_vetro1', 0.05, 0.01, 0.25);
  const robVetRawCenter2 = readSegOv('seg_rob_ovest_vetrata_cornice_vetro2', 0.05, 0.01, 0.25);
  const robVetRawPane2 = readSegOv('seg_rob_ovest_vetrata_vetro2', 0.547, 0.15, 2.0);
  const robVetRawInnerS = readSegOv('seg_rob_ovest_cornice_int_s', 0.05, 0.01, 0.25);
  const robVetRawOuterS = readSegOv('seg_rob_ovest_cornice_est_s', 0.06, 0.01, 0.25);
  const robVetRawSum = r3(
    robVetRawOuterN +
      robVetRawInnerN +
      robVetRawPane1 +
      robVetRawCenter1 +
      robVetRawCenter2 +
      robVetRawPane2 +
      robVetRawInnerS +
      robVetRawOuterS
  );
  const robVetrataWidth = robVetHasAnyOv
    ? r3(clamp(robVetRawSum, 0.6, robVetrataMaxW))
    : robVetrataWidthBase;
  const robVetScale = robVetHasAnyOv && robVetRawSum > 0.001 ? robVetrataWidth / robVetRawSum : 1;
  const robVetOuterNM = robVetHasAnyOv ? r3(robVetRawOuterN * robVetScale) : 0.06;
  const robVetInnerNM = robVetHasAnyOv ? r3(robVetRawInnerN * robVetScale) : 0.05;
  const robVetInnerSM = robVetHasAnyOv ? r3(robVetRawInnerS * robVetScale) : 0.05;
  const robVetOuterSM = robVetHasAnyOv ? r3(robVetRawOuterS * robVetScale) : 0.06;
  const robVetrataHeightM = r3(Math.min(2.4, Math.max(1.8, H - 0.2)));
  const maxRobVetWallM = Math.max(0, r3(cfg.robertaLenM - robVetrataWidth));
  const robVetrataStartZ = hasSegOv('seg_rob_ovest_nord')
    ? r3(robStartZ + readSegOv('seg_rob_ovest_nord', r3(clamp((cfg.robertaLenM - robVetrataWidth) / 2, 0, maxRobVetWallM)), 0.0, maxRobVetWallM))
    : hasSegOv('seg_rob_ovest_sud')
      ? r3(robEndZ - robVetrataWidth - readSegOv('seg_rob_ovest_sud', r3(clamp((cfg.robertaLenM - robVetrataWidth) / 2, 0, maxRobVetWallM)), 0.0, maxRobVetWallM))
      : r3(robStartZ + Math.max(0.2, (cfg.robertaLenM - robVetrataWidth) / 2));
  const robVetrataEndZ = r3(robVetrataStartZ + robVetrataWidth);
  const robVetrataNorthWallM = r3(Math.max(0, robVetrataStartZ - robStartZ));
  const robVetrataSouthWallM = r3(Math.max(0, robEndZ - robVetrataEndZ));
  const robVetGlassW = r3(Math.max(0.2, robVetrataWidth - robVetOuterNM - robVetInnerNM - robVetInnerSM - robVetOuterSM));
  const robVetPane1M = robVetHasAnyOv ? r3(robVetRawPane1 * robVetScale) : Math.max(0.05, (robVetGlassW - Math.min(0.1, robVetGlassW * 0.25)) / 2);
  const robVetCenter1M = robVetHasAnyOv ? r3(robVetRawCenter1 * robVetScale) : Math.min(0.1, robVetGlassW * 0.25) / 2;
  const robVetCenter2M = robVetHasAnyOv ? r3(robVetRawCenter2 * robVetScale) : Math.min(0.1, robVetGlassW * 0.25) / 2;
  const robVetPane2M = robVetHasAnyOv ? r3(robVetRawPane2 * robVetScale) : Math.max(0.05, (robVetGlassW - Math.min(0.1, robVetGlassW * 0.25)) / 2);
  markDriven(
    'seg_rob_ovest_nord',
    'seg_rob_ovest_cornice_est_n',
    'seg_rob_ovest_cornice_int_n',
    'seg_rob_ovest_vetrata_vetro1',
    'seg_rob_ovest_vetrata_cornice_vetro1',
    'seg_rob_ovest_vetrata_cornice_vetro2',
    'seg_rob_ovest_vetrata_vetro2',
    'seg_rob_ovest_cornice_int_s',
    'seg_rob_ovest_cornice_est_s',
    'seg_rob_ovest_sud'
  );

  // Corridoio cornice constants & bare wall edges (all 4 walls)
  const corrNorthCorniceWestEdgeX = r3(Math.max(0, mDoorSpallaW - mauDoorCorniceSide)); // 0.015 m
  const corrNorthCorniceEastEdgeX = r3(
    Math.min(corrRecessEastX, mDoorSpallaW + mDoorWidth + mauDoorCorniceSide)
  ); // 1.000 m
  const corrNorthBareWestLenM = corrNorthCorniceWestEdgeX; // 0.015 m
  const corrNorthWestCorniceLenM = r3(Math.max(0, mDoorSpallaW - corrNorthCorniceWestEdgeX)); // 0.085 m
  const corrNorthEastCorniceLenM = r3(
    Math.max(0, corrNorthCorniceEastEdgeX - (mDoorSpallaW + mDoorWidth))
  ); // 0.085 m
  const corrNorthBareEastLenM = r3(Math.max(0, corrRecessEastX - corrNorthCorniceEastEdgeX)); // 0.005 m

  // Camera Maurizio cornice & desk orientation constants (all walls)
  const mauDeskOrientation = cfg.deskOrientation === 'ovest' ? 'ovest' : 'nord';
  const mauDoorCorniceWestEdgeX = r3(Math.max(0, mDoorSpallaW - mauDoorCorniceSide)); // 0.015 m
  const mauDoorCorniceEastEdgeX = r3(
    Math.min(mDoorWallTotal, mDoorSpallaW + mDoorWidth + mauDoorCorniceSide)
  ); // 1.000 m
  const mauDoorBareWestLenM = mauDoorCorniceWestEdgeX; // 0.015 m
  const mauDoorWestCorniceLenM = r3(Math.max(0, mDoorSpallaW - mauDoorCorniceWestEdgeX)); // 0.085 m
  const mauDoorEastCorniceLenM = r3(
    Math.max(0, mauDoorCorniceEastEdgeX - (mDoorSpallaW + mDoorWidth))
  ); // 0.085 m
  const mauDoorBareEastLenM = r3(Math.max(0, mDoorWallTotal - mauDoorCorniceEastEdgeX)); // 0.105 m

  const corrSudCorniceWestEdgeX = r3(Math.max(0, corrDoorSpallaW - corrDoorCorniceSide)); // 0.000 m
  const corrSudCorniceEastEdgeX = r3(
    Math.min(corrSouthEastX, corrDoorSpallaW + corrDoorWidth + corrDoorCorniceSide)
  ); // 0.980 m
  const corrSudBareWestLenM = corrSudCorniceWestEdgeX; // 0.000 m
  const corrSudWestCorniceLenM = r3(Math.max(0, corrDoorSpallaW - corrSudCorniceWestEdgeX)); // 0.090 m
  const corrSudEastCorniceLenM = r3(
    Math.max(0, corrSudCorniceEastEdgeX - (corrDoorSpallaW + corrDoorWidth))
  ); // 0.090 m
  const corrSudBareEastLenM = r3(Math.max(0, corrSouthEastX - corrSudCorniceEastEdgeX)); // 0.010 m

  const matDoorNorthCorniceEdgeZ = r3(Math.max(corrStartZ, matDoorStartZ - matDoorCornice)); // 2.640 m
  const matDoorSouthCorniceEdgeZ = r3(Math.min(corrEndZ, matDoorEndZ + matDoorCornice)); // 3.630 m
  const corrRobDoorNorthCorniceEdgeZ = r3(Math.max(corrStartZ, robDoorStartZ - robDoorCornice)); // 4.380 m
  const corrRobDoorSouthCorniceEdgeZ = r3(Math.min(corrEndZ, robDoorEndZ + robDoorCornice)); // 5.370 m
  const corrOvestBareNorthLenM = r3(Math.max(0, matDoorNorthCorniceEdgeZ - corrStartZ)); // 0.090 m
  const corrOvestMatCorniceNLenM = r3(Math.max(0, matDoorStartZ - matDoorNorthCorniceEdgeZ)); // 0.090 m
  const corrOvestMatCorniceSLenM = r3(Math.max(0, matDoorSouthCorniceEdgeZ - matDoorEndZ)); // 0.090 m
  const corrOvestBareCenterLenM = r3(
    Math.max(0, corrRobDoorNorthCorniceEdgeZ - matDoorSouthCorniceEdgeZ)
  ); // 0.750 m
  const corrOvestRobCorniceNLenM = r3(Math.max(0, robDoorStartZ - corrRobDoorNorthCorniceEdgeZ)); // 0.090 m
  const corrOvestRobCorniceSLenM = r3(Math.max(0, corrRobDoorSouthCorniceEdgeZ - robDoorEndZ)); // 0.090 m
  const corrOvestBareSouthLenM = r3(Math.max(0, corrEndZ - corrRobDoorSouthCorniceEdgeZ)); // 1.750 m

  // Bagni (East wing south of Camera Maurizio)
  // Parete Ovest Bagno Principale: Doccia 79 cm (altro lato 118,5 cm) + 21,5 cm muro + 9 cm cornice (30,5 cm a filo vano) + Porta 80 cm + 9 cm cornice + 3 cm muro (12 cm a filo vano) = 201,5 cm
  const bpShowerW = readSegOv('seg_bagno_nord_doccia', 1.185, 0.4, 2.5, true); // 118,5 cm lato lungo (Nord)
  const bpShowerD = readSegOv('seg_bagno_ovest_doccia', 0.79, 0.4, 2.5, true); // 79 cm lato corto (Ovest)
  const bagnoNorthWallToDoorM = hasSegOv('seg_bagno_ovest_nord')
    ? r3(readSegOv('seg_bagno_ovest_nord', 0.215, 0.0, 2.0) + bagnoDoorCorniceSide)
    : 0.305; // 30,5 cm cornice inclusa tra doccia e porta (21,5 cm muro + 9 cm cornice)
  markDriven('seg_bagno_ovest_nord', 'seg_bagno_ovest_doccia', 'seg_bagno_nord_doccia');
  const bagnoStartZ = r3(bagnoDoorStartZ - (bpShowerD + bagnoNorthWallToDoorM)); // 3.185 m
  const mauBagnoWallThickM = r3(bagnoStartZ - mSouthZ); // 14,5 cm tra Camera Maurizio e Bagno Principale
  const bagnoEndZDefault = r3(bagnoStartZ + cfg.bagnoPrincipaleLenM); // 5.200 m at 2.015 m -> 12 cm sud porta (9 cm cornice + 3 cm muro)
  const bagnoEndZ = isSegOvZeroOk('seg_bagno_ovest_sud')
    ? r3(
        Math.max(
          bagnoDoorEndZ + bagnoDoorCorniceSide,
          bagnoDoorEndZ +
            bagnoDoorCorniceSide +
            readSegOvZeroOk('seg_bagno_ovest_sud', Math.max(0, bagnoEndZDefault - (bagnoDoorEndZ + bagnoDoorCorniceSide)), 3.0)
        )
      )
    : bagnoEndZDefault;
  markDriven('seg_bagno_ovest_sud');
  const bagnoDoorNorthCorniceEdgeZ = r3(
    Math.max(bagnoStartZ, bagnoDoorStartZ - bagnoDoorCorniceSide)
  ); // 4.190 m
  const bagnoDoorSouthCorniceEdgeZ = r3(
    Math.min(bagnoEndZ, bagnoDoorEndZ + bagnoDoorCorniceSide)
  ); // 5.170 m
  const bagnoWestAfterShowerM = r3(Math.max(0, bagnoDoorStartZ - bagnoStartZ - bpShowerD)); // 30,5 cm totali (cornice inclusa)
  const bagnoWestBareNorthLenM = r3(
    Math.max(0, bagnoDoorNorthCorniceEdgeZ - (bagnoStartZ + bpShowerD))
  ); // 21,5 cm muro netto fino alla cornice
  const bagnoWestNorthCorniceLenM = r3(
    Math.max(0, bagnoDoorStartZ - bagnoDoorNorthCorniceEdgeZ)
  ); // 9 cm cornice nord
  const bagnoWestSouthCorniceLenM = r3(
    Math.max(0, bagnoDoorSouthCorniceEdgeZ - bagnoDoorEndZ)
  ); // 9 cm cornice sud
  const bagnoWestBareSouthLenM = r3(Math.max(0, bagnoEndZ - bagnoDoorSouthCorniceEdgeZ)); // 3 cm muro netto oltre la cornice
  const bagnoOvestWallLenM = r3(
    Math.hypot(bagnoWestXAt(bagnoEndZ) - bagnoWestXAt(bagnoStartZ), cfg.bagnoPrincipaleLenM)
  );
  const bagnoWinOuterNM = readSegOv('seg_bagno_est_cornice_est_n', 0.055, 0.01, 0.20);
  const bagnoWinOuterSM = readSegOv('seg_bagno_est_cornice_est_s', 0.055, 0.01, 0.20);
  const bagnoWinOuterFrameM = r3((bagnoWinOuterNM + bagnoWinOuterSM) / 2); // 5,5 cm cornice esterna (telaio fisso)
  const bagnoWinInnerNM = readSegOv('seg_bagno_est_cornice_int_n', 0.064, 0.01, 0.20);
  const bagnoWinInnerSM = readSegOv('seg_bagno_est_cornice_int_s', 0.064, 0.01, 0.20);
  const bagnoWinInnerFrameM = r3((bagnoWinInnerNM + bagnoWinInnerSM) / 2); // 6,4 cm cornice interna (anta vetro)
  const bagnoWinWidthBaseM = r3(Math.min(0.76, Math.max(0.45, cfg.bagnoPrincipaleLenM - 1.1)));
  const bagnoWinAnySegOv =
    hasSegOv('seg_bagno_est_finestra') ||
    hasSegOv('seg_bagno_est_cornice_est_n') ||
    hasSegOv('seg_bagno_est_cornice_est_s') ||
    hasSegOv('seg_bagno_est_cornice_int_n') ||
    hasSegOv('seg_bagno_est_cornice_int_s');
  const bagnoWinWidthM = bagnoWinAnySegOv
    ? r3(
        clamp(
          readSegOv('seg_bagno_est_finestra', Math.max(0.2, bagnoWinWidthBaseM - 0.055 * 2 - 0.064 * 2), 0.20, 1.80) +
            bagnoWinOuterNM +
            bagnoWinOuterSM +
            bagnoWinInnerNM +
            bagnoWinInnerSM,
          0.35,
          Math.max(0.45, cfg.bagnoPrincipaleLenM - 0.05)
        )
      )
    : bagnoWinWidthBaseM;
  const bagnoWinGlassW = r3(
    Math.max(0.12, bagnoWinWidthM - bagnoWinOuterNM - bagnoWinOuterSM - bagnoWinInnerNM - bagnoWinInnerSM)
  );
  const hasBpMuroN = isSegOvZeroOk('seg_bagno_est_muro_n');
  const hasBpPensile = hasSegOv('seg_bagno_est_pensile');
  const hasBpSpazio = isSegOvZeroOk('seg_bagno_est_spazio');
  const hasBpMuroS = isSegOvZeroOk('seg_bagno_est_muro_s');

  const bagnoWinMaxSouthGapM = Math.max(0, r3(cfg.bagnoPrincipaleLenM - bagnoWinWidthM));
  let bagnoWinSouthGapM = readSegOv(
    'seg_bagno_est_muro_s',
    r3(clamp(0.14, 0.0, bagnoWinMaxSouthGapM)),
    0.0,
    bagnoWinMaxSouthGapM
  );
  if (hasBpMuroN && hasBpSpazio && !hasBpMuroS) {
    const northSumReqM =
      readSegOv('seg_bagno_est_muro_n', 0.355, 0.0, cfg.bagnoPrincipaleLenM) +
      readSegOv('seg_bagno_est_pensile', 0.62, 0.1, cfg.bagnoPrincipaleLenM) +
      readSegOv('seg_bagno_est_spazio', 0.14, 0.0, cfg.bagnoPrincipaleLenM);
    const clampedNorthSumM = r3(clamp(northSumReqM, 0, bagnoWinMaxSouthGapM));
    bagnoWinSouthGapM = r3(Math.max(0, bagnoWinMaxSouthGapM - clampedNorthSumM));
  }
  const bagnoWinEndZ = r3(bagnoEndZ - bagnoWinSouthGapM);
  const bagnoWinStartZ = r3(bagnoWinEndZ - bagnoWinWidthM);
  const bpNorthAvailM = r3(Math.max(0, bagnoWinStartZ - bagnoStartZ));
  const bpPensileW = hasBpPensile
    ? r3(
        clamp(
          readSegOv('seg_bagno_est_pensile', 0.62, 0.1, Math.max(0.1, bpNorthAvailM)),
          bpNorthAvailM >= 0.1 ? 0.1 : 0,
          bpNorthAvailM
        )
      )
    : r3(Math.min(0.62, Math.max(0, bpNorthAvailM)));
  const bpMaxPensileStartOffM = r3(Math.max(0, bpNorthAvailM - bpPensileW));
  const bpDefPensileCz = r3(
    Math.max(
      bagnoStartZ + bpPensileW / 2,
      Math.min(
        bagnoWinStartZ - bpPensileW / 2,
        Math.max(bagnoStartZ + 0.45, Math.min(bagnoWinStartZ - 0.45, bagnoStartZ + 0.72))
      )
    )
  );
  const bpDefPensileStartOffM = r3(
    clamp(bpDefPensileCz - bpPensileW / 2 - bagnoStartZ, 0, bpMaxPensileStartOffM)
  );
  const bpPensileStartOffM = hasBpMuroN
    ? r3(
        clamp(
          readSegOv('seg_bagno_est_muro_n', bpDefPensileStartOffM, 0.0, bpMaxPensileStartOffM),
          0,
          bpMaxPensileStartOffM
        )
      )
    : hasBpSpazio
      ? r3(
          Math.max(
            0,
            bpMaxPensileStartOffM -
              r3(
                clamp(
                  readSegOv(
                    'seg_bagno_est_spazio',
                    r3(Math.max(0, bpMaxPensileStartOffM - bpDefPensileStartOffM)),
                    0.0,
                    bpMaxPensileStartOffM
                  ),
                  0,
                  bpMaxPensileStartOffM
                )
              )
          )
        )
      : bpDefPensileStartOffM;
  const bpPensileStartZ = r3(bagnoStartZ + bpPensileStartOffM);
  const bpPensileEndZ = r3(bpPensileStartZ + bpPensileW);
  const bpPensileCz = r3((bpPensileStartZ + bpPensileEndZ) / 2);
  const bagnoEstNorthToPensileM = r3(Math.max(0, bpPensileStartZ - bagnoStartZ));
  const bagnoEstPensileToWinM = r3(Math.max(0, bagnoWinStartZ - bpPensileEndZ));
  const bagnoEstWinToSouthM = r3(Math.max(0, bagnoEndZ - bagnoWinEndZ));
  markDriven(
    'seg_bagno_est_muro_n',
    'seg_bagno_est_pensile',
    'seg_bagno_est_spazio',
    'seg_bagno_est_cornice_est_n',
    'seg_bagno_est_cornice_int_n',
    'seg_bagno_est_finestra',
    'seg_bagno_est_cornice_int_s',
    'seg_bagno_est_cornice_est_s',
    'seg_bagno_est_muro_s'
  );
  const bagnoWinSillM = 1.04;
  const bagnoWinHeightM = Math.min(1.28, Math.max(0.6, H - bagnoWinSillM - 0.34));
  const bagnoWinTopM = r3(bagnoWinSillM + bagnoWinHeightM);

  const bagniDivThickM = 0.16; // 16 cm tra Bagno Principale (5.20 m) e Bagno Ospiti (5.36 m)
  const ospitiStartZ = r3(bagnoEndZ + bagniDivThickM);
  const ospitiEndZ = r3(ospitiStartZ + cfg.bagnoOspitiLenM);
  const mOuterEastX = r3(mEastX + tExt); // 3.905 m
  // Parete Nord Bagno Ospiti misurata 250 cm esatti (27 + 86 + 21 + 37 + 21 + 37 + 21)
  // Parete Sud Bagno Ospiti misurata 245,5 cm esatti (111,5 lavanderia + 48,5 cm + 85,5 cm doccia)
  // Parete Est leggermente inclinata: 3.605 (Maurizio N) -> 3.615 (Maurizio S, 2m 51cm) -> ~3.626 (Bagno Ospiti N, 2m 50cm) -> ~3.575 (Bagno Ospiti S, 2m 45,5cm)
  const ospitiNorthTotalM = 2.5;
  const ospitiSouthTotalM = 2.455;
  const ospitiEastNorthX = r3(bagnoWestXAt(ospitiStartZ) + ospitiNorthTotalM); // ~3.626 m
  const ospitiEastSouthX = r3(bagnoWestXAt(ospitiEndZ) + ospitiSouthTotalM); // ~3.575 m
  const bagniEastDz = Math.max(0.1, ospitiStartZ - mSouthZ);
  const bagniEastDx = ospitiEastNorthX - mSouthEastX;
  const bagniEastSkewLen = Math.hypot(bagniEastDx, bagniEastDz);
  const bagniEastNx = r3(-bagniEastDz / bagniEastSkewLen);
  const bagniEastNz = r3(bagniEastDx / bagniEastSkewLen);
  const bagniEastYawRad = Math.atan2(bagniEastDx, bagniEastDz);
  const eastWingBagniXAt = (z: number): number =>
    r3(mSouthEastX + (bagniEastDx * (z - mSouthZ)) / bagniEastDz);

  const ospitiEastDz = Math.max(0.1, ospitiEndZ - ospitiStartZ);
  const ospitiEastDx = ospitiEastSouthX - ospitiEastNorthX;
  const ospitiEastSkewLen = Math.hypot(ospitiEastDx, ospitiEastDz);
  const ospitiEastNx = r3(-ospitiEastDz / ospitiEastSkewLen);
  const ospitiEastNz = r3(ospitiEastDx / ospitiEastSkewLen);
  const ospitiEastYawRad = Math.atan2(ospitiEastDx, ospitiEastDz);
  const ospitiEastXAt = (z: number): number =>
    r3(ospitiEastNorthX + (ospitiEastDx * clamp(z - ospitiStartZ, 0, ospitiEastDz)) / ospitiEastDz);

  const bagnoEastNorthX = eastWingBagniXAt(bagnoStartZ);
  const bagnoEastSouthX = eastWingBagniXAt(bagnoEndZ);
  const eastWingOuterX = Math.max(
    mOuterEastX,
    r3(Math.max(mEastX, mSouthEastX, ospitiEastNorthX, ospitiEastSouthX) + 0.12)
  );
  const mauEastAvgThickM = r3(eastWingOuterX - (mEastX + mSouthEastX) / 2);
  const bagnoEastAvgThickM = r3(eastWingOuterX - eastWingBagniXAt((bagnoStartZ + bagnoEndZ) / 2));
  const ospitiEastAvgThickM = r3(eastWingOuterX - ospitiEastXAt((ospitiStartZ + ospitiEndZ) / 2));
  // Parete Est Bagno Ospiti (da Nord → Sud): 0,5 cm muro nord + Finestra (14 cm + 64,5 cm vetro + 14 cm = 92,5 cm) + tratto muro + 65 cm doccia (altro lato 85,5 cm)
  const ospitiShowerEastLenM = readSegOv('seg_ospiti_est_doccia', 0.65, 0.2, Math.max(0.2, cfg.bagnoOspitiLenM - 0.4));
  const ospitiColonnaOpenW = readSegOv('seg_ospiti_sud_colonna_vano', 0.75, 0.2, Math.max(0.2, ospitiSouthTotalM - 0.4)); // 75 cm vano aperto con lavatrice e asciugatrice
  const ospitiColonnaDoorW = readSegOv('seg_ospiti_sud_colonna_anta', 0.365, 0.1, Math.max(0.1, ospitiSouthTotalM - ospitiColonnaOpenW - 0.2)); // 36,5 cm colonna laterale con anta
  const ospitiColonnaW = r3(ospitiColonnaOpenW + ospitiColonnaDoorW); // 111,5 cm totali
  const ospitiShowerSouthLenM = hasSegOv('seg_ospiti_sud_doccia')
    ? readSegOv('seg_ospiti_sud_doccia', 0.855, 0.2, Math.max(0.2, ospitiSouthTotalM - ospitiColonnaW))
    : isSegOvZeroOk('seg_ospiti_sud_muro')
      ? r3(
          Math.max(
            0.2,
            ospitiSouthTotalM -
              ospitiColonnaW -
              readSegOvZeroOk('seg_ospiti_sud_muro', 0.485, Math.max(0, ospitiSouthTotalM - ospitiColonnaW - 0.2))
          )
        )
      : 0.855;
  markDriven(
    'seg_ospiti_est_doccia',
    'seg_ospiti_sud_colonna_vano',
    'seg_ospiti_sud_colonna_anta',
    'seg_ospiti_sud_muro',
    'seg_ospiti_sud_doccia'
  );
  const ospitiSouthWallToWinM = 0.13;
  const ospitiNorthWallToWinM = readSegOv(
    'seg_ospiti_est_muro_n',
    0.005,
    0.0,
    Math.max(0.01, cfg.bagnoOspitiLenM - ospitiShowerEastLenM - 0.35)
  );
  const ospitiWinInnerNM = readSegOv('seg_ospiti_est_cornice_int_n', 0.064, 0.01, 0.20);
  const ospitiWinInnerSM = readSegOv('seg_ospiti_est_cornice_int_s', 0.064, 0.01, 0.20);
  const ospitiWinInnerFrameM = r3((ospitiWinInnerNM + ospitiWinInnerSM) / 2); // 6,4 cm cornice interna (anta vetro)
  const ospitiWinOuterNM = hasSegOv('seg_ospiti_est_cornice_est_n')
    ? readSegOv('seg_ospiti_est_cornice_est_n', 0.076, 0.01, 0.20)
    : r3(Math.max(0.02, 0.14 - ospitiWinInnerNM)); // 7,6 cm cornice esterna (telaio fisso)
  const ospitiWinOuterSM = hasSegOv('seg_ospiti_est_cornice_est_s')
    ? readSegOv('seg_ospiti_est_cornice_est_s', 0.076, 0.01, 0.20)
    : r3(Math.max(0.02, 0.14 - ospitiWinInnerSM));
  const ospitiWinOuterFrameM = r3((ospitiWinOuterNM + ospitiWinOuterSM) / 2);
  const ospitiWinAnySegOv =
    hasSegOv('seg_ospiti_est_finestra') ||
    hasSegOv('seg_ospiti_est_cornice_est_n') ||
    hasSegOv('seg_ospiti_est_cornice_est_s') ||
    hasSegOv('seg_ospiti_est_cornice_int_n') ||
    hasSegOv('seg_ospiti_est_cornice_int_s');
  const ospitiWinMaxWidthM = ospitiWinAnySegOv
    ? r3(
        clamp(
          readSegOv('seg_ospiti_est_finestra', 0.645, 0.20, 1.80) +
            ospitiWinOuterNM +
            ospitiWinOuterSM +
            ospitiWinInnerNM +
            ospitiWinInnerSM,
          0.35,
          Math.max(0.45, cfg.bagnoOspitiLenM - ospitiNorthWallToWinM - ospitiShowerEastLenM)
        )
      )
    : 0.925; // 14 cm bordo + 64,5 cm vetro + 14 cm bordo
  let ospitiWinStartZ = r3(ospitiStartZ + ospitiNorthWallToWinM);
  let ospitiWinEndZ = r3(
    Math.min(
      ospitiWinStartZ + ospitiWinMaxWidthM,
      Math.max(ospitiWinStartZ + 0.44, ospitiEndZ - ospitiShowerEastLenM - (ospitiWinAnySegOv ? 0.0 : ospitiSouthWallToWinM))
    )
  );
  if (isSegOvZeroOk('seg_ospiti_est_muro_s')) {
    const reqMidM = readSegOvZeroOk(
      'seg_ospiti_est_muro_s',
      Math.max(0, ospitiEndZ - ospitiShowerEastLenM - ospitiWinEndZ),
      Math.max(0, cfg.bagnoOspitiLenM - ospitiShowerEastLenM - 0.35)
    );
    const targetWinEndZ = r3(ospitiEndZ - ospitiShowerEastLenM - reqMidM);
    const curW = r3(ospitiWinEndZ - ospitiWinStartZ);
    ospitiWinEndZ = r3(clamp(targetWinEndZ, ospitiStartZ + Math.min(0.35, curW), ospitiEndZ - ospitiShowerEastLenM));
    if (!isSegOvZeroOk('seg_ospiti_est_muro_n')) {
      ospitiWinStartZ = r3(Math.max(ospitiStartZ, ospitiWinEndZ - curW));
    }
  }
  const ospitiWinWidthM = r3(Math.max(0.2, ospitiWinEndZ - ospitiWinStartZ));
  const ospitiWinGlassW = r3(
    Math.max(0.12, ospitiWinWidthM - ospitiWinOuterNM - ospitiWinOuterSM - ospitiWinInnerNM - ospitiWinInnerSM)
  );
  markDriven(
    'seg_ospiti_est_muro_n',
    'seg_ospiti_est_cornice_est_n',
    'seg_ospiti_est_cornice_int_n',
    'seg_ospiti_est_finestra',
    'seg_ospiti_est_cornice_int_s',
    'seg_ospiti_est_cornice_est_s',
    'seg_ospiti_est_muro_s'
  );
  const ospitiWinSillM = 1.04;
  const ospitiWinHeightM = Math.min(1.28, Math.max(0.6, H - ospitiWinSillM - 0.34));
  const ospitiWinTopM = r3(ospitiWinSillM + ospitiWinHeightM);
  const ospitiEstWallLenM = r3(
    Math.hypot(ospitiEastSouthX - ospitiEastNorthX, cfg.bagnoOspitiLenM)
  );
  const ospitiNorthEffM = r3(Math.max(0, ospitiWinStartZ - ospitiStartZ));
  const ospitiEstMidWallLenM = r3(
    Math.max(0, ospitiEstWallLenM - ospitiNorthEffM - ospitiWinWidthM - ospitiShowerEastLenM)
  );
  const corrBagnoDoorNorthCorniceEdgeZ = r3(
    Math.max(corrStartZ, bagnoDoorStartZ - bagnoDoorCorniceSide)
  );
  const corrBagnoDoorSouthCorniceEdgeZ = r3(
    Math.min(corrEndZ, bagnoDoorEndZ + bagnoDoorCorniceSide)
  );
  const corrOspitiDoorNorthCorniceEdgeZ = r3(
    Math.max(corrStartZ, ospitiDoorStartZ - ospitiDoorCorniceSide)
  );
  const corrOspitiDoorSouthCorniceEdgeZ = r3(
    Math.min(corrEndZ, ospitiDoorEndZ + ospitiDoorCorniceSide)
  );
  const corrEstBareNorthLenM = r3(Math.max(0, corrBagnoDoorNorthCorniceEdgeZ - corrStartZ)); // 1.640 m
  const corrEstBagnoCorniceNLenM = r3(
    Math.max(0, bagnoDoorStartZ - corrBagnoDoorNorthCorniceEdgeZ)
  ); // 0.090 m
  const corrEstBagnoCorniceSLenM = r3(
    Math.max(0, corrBagnoDoorSouthCorniceEdgeZ - bagnoDoorEndZ)
  ); // 0.090 m
  const corrEstBareCenterLenM = r3(
    Math.max(0, corrOspitiDoorNorthCorniceEdgeZ - corrBagnoDoorSouthCorniceEdgeZ)
  ); // 0.410 m
  const corrEstOspitiCorniceNLenM = r3(
    Math.max(0, ospitiDoorStartZ - corrOspitiDoorNorthCorniceEdgeZ)
  ); // 0.090 m
  const corrEstOspitiCorniceSLenM = r3(
    Math.max(0, corrOspitiDoorSouthCorniceEdgeZ - ospitiDoorEndZ)
  ); // 0.090 m
  const corrEstBareSouthLenM = r3(Math.max(0, corrEndZ - corrOspitiDoorSouthCorniceEdgeZ)); // 0.660 m
  const ospitiDoorNorthCorniceEdgeZ = r3(
    Math.max(ospitiStartZ, ospitiDoorStartZ - ospitiDoorCorniceSide)
  );
  const ospitiDoorSouthCorniceEdgeZ = r3(
    Math.min(ospitiEndZ, ospitiDoorEndZ + ospitiDoorCorniceSide)
  );
  const ospitiColonnaD = isSegOvZeroOk('seg_ospiti_ovest_colonna')
    ? readSegOv('seg_ospiti_ovest_colonna', 0.65, 0.2, Math.max(0.2, cfg.bagnoOspitiLenM - 0.2))
    : isSegOvZeroOk('seg_ospiti_ovest_sud')
      ? r3(
          Math.max(
            0.2,
            ospitiEndZ -
              ospitiDoorSouthCorniceEdgeZ -
              readSegOvZeroOk(
                'seg_ospiti_ovest_sud',
                Math.max(0, ospitiEndZ - 0.65 - ospitiDoorSouthCorniceEdgeZ),
                Math.max(0, ospitiEndZ - ospitiDoorSouthCorniceEdgeZ - 0.2)
              )
          )
        )
      : 0.65; // 65 cm profondità nicchia lavanderia
  markDriven('seg_ospiti_ovest_nord', 'seg_ospiti_ovest_sud', 'seg_ospiti_ovest_colonna');
  const ospitiSouthMidWallLenM = r3(
    Math.max(0, ospitiSouthTotalM - ospitiColonnaW - ospitiShowerSouthLenM)
  ); // 48,5 cm
  const ospitiColonnaStartZ = r3(Math.max(ospitiStartZ, ospitiEndZ - ospitiColonnaD));
  const ospitiWestBareNorthLenM = r3(
    Math.max(0, ospitiDoorNorthCorniceEdgeZ - ospitiStartZ)
  );
  const ospitiWestNorthCorniceLenM = r3(
    Math.max(0, ospitiDoorStartZ - ospitiDoorNorthCorniceEdgeZ)
  );
  const ospitiWestSouthCorniceLenM = r3(
    Math.max(0, ospitiDoorSouthCorniceEdgeZ - ospitiDoorEndZ)
  );
  const ospitiWestColonnaStartZ = r3(
    Math.max(ospitiDoorSouthCorniceEdgeZ, ospitiColonnaStartZ)
  );
  const ospitiWestBareSouthLenM = r3(
    Math.max(0, ospitiWestColonnaStartZ - ospitiDoorSouthCorniceEdgeZ)
  );
  const ospitiWestColonnaLenM = r3(
    Math.max(0, ospitiEndZ - ospitiWestColonnaStartZ)
  );
  const ospitiOvestWallLenM = r3(
    Math.hypot(bagnoWestXAt(ospitiEndZ) - bagnoWestXAt(ospitiStartZ), cfg.bagnoOspitiLenM)
  );

  // Salone (South of Corridoio / Roberta / Bagno Ospiti)
  // Exact NE Salone wall from Porta Corridoio East edge (x=0.890): 48.5cm (cornici incluse) + Madia 94cm + 40cm = 1.825m -> muro Est at x=2.715m
  const saloneNorthEastStartX = r3(corrDoorSpallaW + corrDoorWidth); // 0.890 m
  const saloneNorthEastDoorToMadiaM = hasSegOv('seg_salone_nord_spazio_e')
    ? r3(readSegOv('seg_salone_nord_spazio_e', 0.395, 0.0, 3.0) + corrDoorCorniceSide)
    : 0.485; // 48.5 cm cornici incluse
  const madiaWidthM = readSegOv('seg_salone_nord_madia', 0.94, 0.30, 3.0); // 94 cm
  const madiaDepthM = 0.46; // 46 cm
  const madiaHeightM = 1.41; // 1 m 41 cm
  const madiaWallGapM = 0.015; // staccata 1.5 cm dalla parete nord-est
  const saloneNorthEastMadiaToWallM = readSegOv('seg_salone_nord_muro_e', 0.40, 0.0, 3.0); // 40 cm fino al muro
  const saloneNorthEastLenM = r3(
    saloneNorthEastDoorToMadiaM + madiaWidthM + saloneNorthEastMadiaToWallM
  ); // 1.825 m
  const narwalWidthM = 0.36; // 36 cm
  const narwalHeightM = 0.53; // 53 cm
  const narwalDepthM = 0.25; // 25 cm
  const narwalGapFromMadiaM = 0.055; // 5.5 cm dalla madia verso ovest
  const narwalWallOffsetM = 0.075; // staccata 7,5 cm dalla parete nord
  const madiaWestX = r3(saloneNorthEastStartX + saloneNorthEastDoorToMadiaM); // 1.375 m
  const narwalCx = r3(madiaWestX - narwalGapFromMadiaM - narwalWidthM / 2); // 1.140 m
  // Exact NW Salone wall from Porta Corridoio West edge (x=0.090): 24.5cm (cornici incluse) + 2 cassettoni 240.5cm + 27.5cm = 2.925m -> muro Ovest at x=-2.835m
  const saloneNorthWestEndX = corrDoorSpallaW; // 0.090 m
  const saloneNorthWestDoorToCassettoniM = hasSegOv('seg_salone_nord_spazio_o')
    ? r3(readSegOv('seg_salone_nord_spazio_o', 0.155, 0.0, 3.0) + corrDoorCorniceSide)
    : 0.245; // 24.5 cm cornici incluse
  const cassettoniWidthM = readSegOv('seg_salone_nord_cassettoni', 2.405, 0.50, 4.5); // 240.5 cm (due cassettoni bianchi)
  const cassettoniDepthM = 0.47; // 47 cm
  const cassettoniHeightM = 0.39; // 39 cm
  const cassettoniWallGapM = 0.015; // staccati 1.5 cm dal muro
  const saloneNorthWestCassettoniToWallM = readSegOv('seg_salone_nord_muro_o', 0.275, 0.0, 3.0); // 27.5 cm fino alla fine del muro
  markDriven(
    'seg_salone_nord_muro_o',
    'seg_salone_nord_cassettoni',
    'seg_salone_nord_spazio_o',
    'seg_salone_nord_cornice_o',
    'seg_salone_nord_porta',
    'seg_salone_nord_cornice_e',
    'seg_salone_nord_spazio_e',
    'seg_salone_nord_madia',
    'seg_salone_nord_muro_e'
  );
  const saloneNorthWestLenM = r3(
    saloneNorthWestDoorToCassettoniM + cassettoniWidthM + saloneNorthWestCassettoniToWallM
  ); // 2.925 m
  const saloneStartZ = r3(
    Math.max(corrDoorSouthZ, robEndZ + tInt, ospitiEndZ + tInt)
  );
  const saloneEastX = r3(saloneNorthEastStartX + saloneNorthEastLenM); // 2.715 m
  const saloneWestX = r3(saloneNorthWestEndX - saloneNorthWestLenM); // -2.835 m
  const saloneExactWidthM = r3(saloneEastX - saloneWestX); // 5.550 m

  // Parete Est Salone (da Nord-Est verso Sud):
  // 120 cm muro + Vetrata 213.5 cm (5+5+10.5 / 80.5 / 11 / 81.5 / 12+8) + 129 cm muro sud = 4.625 m esatti
  const saloneEstNorthWallLenM = readSegOv('seg_salone_est_nord', 1.2, 0.05, 4.0); // 120 cm
  const saloneVetrataOuterNorthM = readSegPairOv(
    'seg_salone_est_cornice_est_n',
    'seg_terr_ovest_sal_cornice_est_n',
    0.05,
    0.01,
    0.30
  ); // 5 cm cornice della vetrata
  const saloneEstCorniceIntNTotalM = readSegPairOv(
    'seg_salone_est_cornice_int_n',
    'seg_terr_ovest_sal_cornice_int_n',
    0.155,
    0.01,
    0.40
  );
  const saloneVetrataInnerNorthM = r3(Math.min(0.05, saloneEstCorniceIntNTotalM)); // 5 cm cornice interna
  const saloneVetrataStileNorthM = r3(
    Math.max(0, saloneEstCorniceIntNTotalM - saloneVetrataInnerNorthM)
  ); // 10,5 cm cornice del vetro
  const saloneVetrataGlass1M = readSegPairOv(
    'seg_salone_est_vetrata_vetro1',
    'seg_terr_ovest_sal_vetrata_vetro1',
    0.805,
    0.20,
    2.50
  ); // 80,5 cm primo vetro
  const saloneVetrataCenterHalf1M = readSegPairOv(
    'seg_salone_est_vetrata_cornice_vetro1',
    'seg_terr_ovest_sal_vetrata_cornice_vetro1',
    0.055,
    0.01,
    0.25
  );
  const saloneVetrataCenterHalf2M = readSegPairOv(
    'seg_salone_est_vetrata_cornice_vetro2',
    'seg_terr_ovest_sal_vetrata_cornice_vetro2',
    0.055,
    0.01,
    0.25
  );
  const saloneVetrataCenterMullionM = r3(saloneVetrataCenterHalf1M + saloneVetrataCenterHalf2M); // 11 cm cornice centrale
  const saloneVetrataGlass2M = readSegPairOv(
    'seg_salone_est_vetrata_vetro2',
    'seg_terr_ovest_sal_vetrata_vetro2',
    0.815,
    0.20,
    2.50
  ); // 81,5 cm secondo vetro
  const saloneVetrataStileSouthM = readSegPairOv(
    'seg_salone_est_cornice_int_s',
    'seg_terr_ovest_sal_cornice_int_s',
    0.12,
    0.01,
    0.40
  ); // 12 cm cornice sud
  const saloneVetrataOuterSouthM = readSegPairOv(
    'seg_salone_est_cornice_est_s',
    'seg_terr_ovest_sal_cornice_est_s',
    0.08,
    0.01,
    0.30
  ); // 8 cm cornice del muro
  const saloneVetrataWidthM = r3(
    saloneVetrataOuterNorthM +
      saloneVetrataInnerNorthM +
      saloneVetrataStileNorthM +
      saloneVetrataGlass1M +
      saloneVetrataCenterMullionM +
      saloneVetrataGlass2M +
      saloneVetrataStileSouthM +
      saloneVetrataOuterSouthM
  ); // 2.135 m
  const saloneEstSouthWallLenM = readSegOv('seg_salone_est_sud', 1.29, 0.05, 4.0); // 129 cm a sud della vetrata est salone
  markDriven(
    'seg_salone_est_nord',
    'seg_salone_est_cornice_est_n',
    'seg_salone_est_cornice_int_n',
    'seg_salone_est_vetrata_vetro1',
    'seg_salone_est_vetrata_cornice_vetro1',
    'seg_salone_est_vetrata_cornice_vetro2',
    'seg_salone_est_vetrata_vetro2',
    'seg_salone_est_cornice_int_s',
    'seg_salone_est_cornice_est_s',
    'seg_salone_est_sud',
    'seg_terr_ovest_sal_cornice_est_n',
    'seg_terr_ovest_sal_cornice_int_n',
    'seg_terr_ovest_sal_vetrata_vetro1',
    'seg_terr_ovest_sal_vetrata_cornice_vetro1',
    'seg_terr_ovest_sal_vetrata_cornice_vetro2',
    'seg_terr_ovest_sal_vetrata_vetro2',
    'seg_terr_ovest_sal_cornice_int_s',
    'seg_terr_ovest_sal_cornice_est_s'
  );
  const saloneExactLenM = r3(
    saloneEstNorthWallLenM + saloneVetrataWidthM + saloneEstSouthWallLenM
  ); // 4.625 m
  const saloneEndZ = r3(saloneStartZ + saloneExactLenM);
  const saloneVetrataStartZ = r3(saloneStartZ + saloneEstNorthWallLenM);
  const saloneVetrataEndZ = r3(saloneVetrataStartZ + saloneVetrataWidthM);
  const saloneEstNorthBlockStartZ =
    saloneStartZ <= corrDoorSouthZ + 0.02 ? corrEndZ : r3(saloneStartZ - tInt);

  const cassettoniCx = r3(
    saloneNorthWestEndX - saloneNorthWestDoorToCassettoniM - cassettoniWidthM / 2
  ); // -1.357 m (vertical center seam between left and right modules)
  const cassettoniCz = r3(saloneStartZ + cassettoniWallGapM + cassettoniDepthM / 2); // 7.500 m
  // TCL 75" TV resting on top of the right cassettone, with pedestal base starting at cassettoniCx
  const tvWidthM = 1.668; // 166.8 cm (75" 16:9 TCL)
  const tvDepthM = 0.34; // 34 cm stand depth
  const tvHeightM = 1.03; // 103 cm total height with stand (top at 1.42 m from floor)
  const tvStandWidthM = 0.4; // 40 cm central pedestal base starting on right module at cassettoniCx
  const tvCx = r3(cassettoniCx + tvStandWidthM / 2); // -1.157 m
  const tvCz = r3(cassettoniCz - 0.02); // 7.480 m

  // Ripostiglio (inside Salone SW corner) & Salone West opening
  const ripWidth = clamp(cfg.ripostiglioWidthM, 0.7, Math.max(0.9, saloneExactWidthM - 1.2));
  const ripEastX = r3(saloneWestX + ripWidth);
  // Cucina (parete nord lunga 73 cm verso est da fine parete est salone + 15 cm paretina attrezzata = 88 cm)
  const cucNorthWallFreeLenM = readSegOv('seg_cuc_nord_parete', 0.73, 0.05, 3.0); // 73 cm verso est
  const cucParetinaDepthM = readSegOv('seg_cuc_nord_paretina', 0.15, 0.01, 1.0); // 15 cm di profondità della paretina attrezzata
  markDriven('seg_cuc_nord_parete', 'seg_cuc_nord_paretina');
  const cucParetinaWidthM = 0.7; // 70 cm di larghezza lungo la parete est
  const cucParetinaNorthGapM = 0.01; // 1 cm distante dalla parete nord della cucina
  const cucBaseHeightM = 0.895; // 89,5 cm da terra (top Veneta Cucine)
  const cucSudBordinoM = readSegOv('seg_cuc_sud_bordino', 0.02, 0.0, 0.25); // 2 cm bordino parete est cucina
  const venetaDepthOvM = cfg.furnitureMeasureOverrides?.furn_cuc_veneta?.depthM;
  const cucSudTopDefaultM =
    typeof venetaDepthOvM === 'number' && Number.isFinite(venetaDepthOvM) && venetaDepthOvM > 0
      ? r3(clamp(venetaDepthOvM - cucSudBordinoM, 0.30, 1.50))
      : 0.62;
  const cucSudTopM = readSegOv('seg_cuc_sud_top', cucSudTopDefaultM, 0.30, 1.50); // 62 cm top marmo/porcellanato
  const cucBaseDepthM = r3(cucSudBordinoM + cucSudTopM); // 64 cm = 2 cm bordino parete est + 62 cm top porcellanato cucina
  const cucSudFrigoDepthM = readSegOv('seg_cuc_sud_frigo', 0.635, 0.30, 1.50); // 63,5 cm profondità colonna frigo
  const cucColDepthM = cucSudFrigoDepthM;
  const cucParetinaBaseYM = cucBaseHeightM; // poggia esattamente sul top cucina a 89,5 cm
  const cucParetinaHeightM = 1.26; // fino a ~2,155 m allineata a pensile/finestra
  const cucNorthWallTotalM = r3(cucNorthWallFreeLenM + cucParetinaDepthM); // 0.880 m
  const cucEastX = r3(saloneEastX + cucNorthWallTotalM); // 3.595 m
  const cucWidthInputM = hasSegOv('seg_cuc_sud_parete')
    ? r3(
        cucSudBordinoM +
          cucSudTopM +
          readSegOv('seg_cuc_sud_parete', 1.11, 0.0, 3.5) +
          cucSudFrigoDepthM
      )
    : cfg.cucinaWidthM;
  const cucWidth = clamp(
    cucWidthInputM,
    Math.max(1.4, cucNorthWallTotalM + 0.35),
    Math.max(1.8, cucEastX - ripEastX - tInt - 0.3)
  );
  const cucSudFreeWallM = r3(
    Math.max(0, cucWidth - cucSudBordinoM - cucSudTopM - cucSudFrigoDepthM)
  );
  markDriven(
    'seg_cuc_sud_bordino',
    'seg_cuc_sud_top',
    'seg_cuc_sud_parete',
    'seg_cuc_sud_frigo'
  );
  const cucWestX = r3(cucEastX - cucWidth);
  const cucEndZ = r3(saloneEndZ + cfg.cucinaLenM);
  const cucRunLenM = r3(Math.max(2.9, cfg.cucinaLenM));
  const cucParetinaEstX = r3(cucEastX - cucParetinaDepthM);

  // --- PARETE EST CUCINA (unificata per muro/foro finestra, arredi, tende e composite_cuc_est) ---
  const cucEstParetinaNorthGapM = readSegOv('seg_cuc_est_muro_n', cucParetinaNorthGapM, 0.0, 1.5);
  const cucEstParetinaWidthM = readSegOv('seg_cuc_est_paretina', cucParetinaWidthM, 0.25, 2.0);
  const cucEstHoodGapM = readSegOv('seg_cuc_est_spazio_cappa', 0.015, 0.0, 1.5);
  const cucEstHoodStartRel = r3(cucEstParetinaNorthGapM + cucEstParetinaWidthM + cucEstHoodGapM); // 0.725 m default
  const cucEstHoodOv = cfg.furnitureMeasureOverrides?.furn_cuc_pensile_cappa;
  const cucEstRpOv = cfg.furnitureMeasureOverrides?.furn_cuc_pensile_sud;
  const cucEstFinOv = cfg.furnitureMeasureOverrides?.furn_cuc_finestra;
  const cucEstHoodDefaultW =
    cucEstHoodOv?.widthM && cucEstHoodOv.widthM > 0
      ? r3(Math.min(Math.max(0.4, cucEstHoodOv.widthM), Math.max(0.4, cucRunLenM - cucEstHoodStartRel - 0.8)))
      : r3(Math.min(0.88, Math.max(0.75, cucRunLenM * 0.25)));
  const cucEstHoodW = readSegOv(
    'seg_cuc_est_cappa',
    cucEstHoodDefaultW,
    0.35,
    Math.max(0.4, r3(cucRunLenM - cucEstHoodStartRel - 0.55))
  );
  const cucEstSouthGapM = readSegOv('seg_cuc_est_muro_s', 0.03, 0.0, 1.5);
  const cucEstRpDefaultW =
    cucEstRpOv?.widthM && cucEstRpOv.widthM > 0
      ? r3(Math.min(Math.max(0.35, cucEstRpOv.widthM), Math.max(0.35, cucRunLenM - cucEstHoodStartRel - cucEstHoodW - 0.5)))
      : r3(Math.min(0.72, Math.max(0.55, cucRunLenM * 0.2)));
  const cucEstRightPensileW = readSegOv(
    'seg_cuc_est_pensile_sud',
    cucEstRpDefaultW,
    0.25,
    Math.max(0.3, r3(cucRunLenM - cucEstHoodStartRel - cucEstHoodW - cucEstSouthGapM - 0.35))
  );
  const cucEstWinZoneStartRel = r3(cucEstHoodStartRel + cucEstHoodW);
  const cucEstWinZoneEndRel = r3(Math.max(cucEstWinZoneStartRel + 0.3, cucRunLenM - cucEstSouthGapM - cucEstRightPensileW));
  const cucEstWinZoneSpanM = r3(Math.max(0.3, cucEstWinZoneEndRel - cucEstWinZoneStartRel));
  const cucEstDefaultWinMaxW = r3(Math.max(0.3, cucEstWinZoneSpanM - 0.08));
  const cucEstDefaultWinW =
    cucEstFinOv?.widthM && cucEstFinOv.widthM > 0
      ? r3(Math.min(Math.max(0.4, cucEstFinOv.widthM), cucEstDefaultWinMaxW))
      : cucEstDefaultWinMaxW;
  const cucEstDefOuterFrameM = Math.min(0.055, r3(cucEstDefaultWinW * 0.15));
  const cucEstDefInnerStileM = Math.min(
    0.09,
    r3(Math.max(0, (cucEstDefaultWinW - cucEstDefOuterFrameM * 2) * 0.15))
  );
  const cucEstDefGlassSpanM = r3(
    Math.max(0, cucEstDefaultWinW - (cucEstDefOuterFrameM + cucEstDefInnerStileM) * 2)
  );
  const cucEstDefCenterTotalM = Math.min(0.119, cucEstDefGlassSpanM * 0.25);
  const cucEstDefPaneM = Math.max(0.05, r3((cucEstDefGlassSpanM - cucEstDefCenterTotalM) / 2));
  const cucEstDefCenterHalfM = r3(cucEstDefCenterTotalM / 2);

  const cucEstWinOuterNorthM = readSegOv('seg_cuc_est_cornice_est_n', cucEstDefOuterFrameM, 0.01, 0.25);
  const cucEstWinInnerNorthM = readSegOv('seg_cuc_est_cornice_int_n', cucEstDefInnerStileM, 0.01, 0.25);
  const cucEstWinPane1M = readSegOv('seg_cuc_est_finestra_vetro1', cucEstDefPaneM, 0.10, 2.2);
  const cucEstWinCenterHalf1M = readSegOv(
    'seg_cuc_est_finestra_cornice_vetro1',
    cucEstDefCenterHalfM,
    0.01,
    0.20
  );
  const cucEstWinCenterHalf2M = readSegOv(
    'seg_cuc_est_finestra_cornice_vetro2',
    cucEstDefCenterHalfM,
    0.01,
    0.20
  );
  const cucEstWinPane2M = readSegOv('seg_cuc_est_finestra_vetro2', cucEstDefPaneM, 0.10, 2.2);
  const cucEstWinInnerSouthM = readSegOv('seg_cuc_est_cornice_int_s', cucEstDefInnerStileM, 0.01, 0.25);
  const cucEstWinOuterSouthM = readSegOv('seg_cuc_est_cornice_est_s', cucEstDefOuterFrameM, 0.01, 0.25);
  const cucEstWinAnySegOv =
    hasSegOv('seg_cuc_est_cornice_est_n') ||
    hasSegOv('seg_cuc_est_cornice_int_n') ||
    hasSegOv('seg_cuc_est_finestra_vetro1') ||
    hasSegOv('seg_cuc_est_finestra_cornice_vetro1') ||
    hasSegOv('seg_cuc_est_finestra_cornice_vetro2') ||
    hasSegOv('seg_cuc_est_finestra_vetro2') ||
    hasSegOv('seg_cuc_est_cornice_int_s') ||
    hasSegOv('seg_cuc_est_cornice_est_s');
  const cucEstWinRawW = r3(
    cucEstWinOuterNorthM +
      cucEstWinInnerNorthM +
      cucEstWinPane1M +
      cucEstWinCenterHalf1M +
      cucEstWinCenterHalf2M +
      cucEstWinPane2M +
      cucEstWinInnerSouthM +
      cucEstWinOuterSouthM
  );
  const cucEstWinW = cucEstWinAnySegOv
    ? r3(clamp(cucEstWinRawW, 0.35, cucEstWinZoneSpanM))
    : cucEstDefaultWinW;
  const cucEstWinMaxGapM = Math.max(0, r3(cucEstWinZoneSpanM - cucEstWinW));
  const anchorCucWinFromNorth =
    hasSegOv('seg_cuc_est_spazio_fin_n') && !hasSegOv('seg_cuc_est_spazio_fin_s');
  const anchorCucWinFromSouth =
    hasSegOv('seg_cuc_est_spazio_fin_s') && !hasSegOv('seg_cuc_est_spazio_fin_n');
  const cucEstWinPreGapM = anchorCucWinFromNorth
    ? readSegOv(
        'seg_cuc_est_spazio_fin_n',
        r3(clamp(0.04, 0.0, cucEstWinMaxGapM)),
        0.0,
        cucEstWinMaxGapM
      )
    : anchorCucWinFromSouth
      ? r3(
          Math.max(
            0,
            cucEstWinMaxGapM -
              readSegOv(
                'seg_cuc_est_spazio_fin_s',
                r3(clamp(0.04, 0.0, cucEstWinMaxGapM)),
                0.0,
                cucEstWinMaxGapM
              )
          )
        )
      : r3(cucEstWinMaxGapM / 2);
  const cucEstWinPostGapM = r3(Math.max(0, cucEstWinMaxGapM - cucEstWinPreGapM));
  const cucEstWinStartRel = r3(cucEstWinZoneStartRel + cucEstWinPreGapM);
  const cucEstWinEndRel = r3(cucEstWinStartRel + cucEstWinW);
  const cucEstWinCutY1 = r3(cucBaseHeightM + 0.16);
  const cucEstWinOuterFrameYM = 0.055; // 5,5 cm cornice esterna su tutti e 4 i lati
  const cucEstWinInnerHeightM = 1.34; // ~134 cm altezza inclusa cornice interna (9 cm sopra e sotto)
  const cucEstDefaultWinH = r3(
    Math.min(H - 0.15 - cucEstWinCutY1, cucEstWinInnerHeightM + cucEstWinOuterFrameYM * 2)
  );
  const cucEstWinH =
    cucEstFinOv?.heightM && cucEstFinOv.heightM > 0
      ? r3(Math.max(0.4, cucEstFinOv.heightM))
      : cucEstDefaultWinH;
  const cucEstWinCutZ1 = r3(Math.max(saloneEndZ + 0.02, saloneEndZ + cucEstWinStartRel));
  const cucEstWinCutZ2 = r3(Math.min(cucEndZ - 0.02, saloneEndZ + cucEstWinEndRel));
  const cucEstWinCutY2 = r3(Math.min(H - 0.05, cucEstWinCutY1 + cucEstWinH));
  const cucEstWinCenterZ = r3((cucEstWinCutZ1 + cucEstWinCutZ2) / 2);
  markDriven(
    'seg_cuc_est_muro_n',
    'seg_cuc_est_paretina',
    'seg_cuc_est_spazio_cappa',
    'seg_cuc_est_cappa',
    'seg_cuc_est_spazio_fin_n',
    'seg_cuc_est_cornice_est_n',
    'seg_cuc_est_cornice_int_n',
    'seg_cuc_est_finestra_vetro1',
    'seg_cuc_est_finestra_cornice_vetro1',
    'seg_cuc_est_finestra_cornice_vetro2',
    'seg_cuc_est_finestra_vetro2',
    'seg_cuc_est_cornice_int_s',
    'seg_cuc_est_cornice_est_s',
    'seg_cuc_est_spazio_fin_s',
    'seg_cuc_est_pensile_sud',
    'seg_cuc_est_muro_s'
  );

  // Colonne Veneta Cucine lungo la parete Ovest:
  // Cornice sud 20 cm + Frigo 60 cm + Gola metallica 3,5 cm + Forno/Microonde 59 cm + Gola metallica 3,5 cm + Dispensa 75 cm + bordino muro 12 cm → tot. 2,33 m
  const cucColFrigoCorniceSudM = readSegOv('seg_cuc_ovest_cornice_s', 0.20, 0.0, 0.80); // 20 cm cornice/spalla a sud del frigo
  const frigoFurnWidthOv = cfg.furnitureMeasureOverrides?.furn_cuc_frigo?.widthM;
  const frigoDefaultWidthM =
    typeof frigoFurnWidthOv === 'number' &&
    Number.isFinite(frigoFurnWidthOv) &&
    frigoFurnWidthOv > 0
      ? clamp(frigoFurnWidthOv, 0.35, 1.50)
      : 0.60;
  const cucColFrigoWidthM = readSegOv('seg_cuc_ovest_frigo', frigoDefaultWidthM, 0.35, 1.50); // 60 cm frigo incassato (sempre sincronizzato con furn_cuc_frigo:w)
  const cucColGola1WidthM = readSegOv('seg_cuc_ovest_gola_1', 0.035, 0.005, 0.25); // gola metallica tra frigo e colonna forno/microonde
  const cucColApplianceWidthM = readSegOv('seg_cuc_ovest_forno', 0.59, 0.35, 1.20); // 59 cm vano forno e microonde
  const cucColGola2WidthM = readSegOv('seg_cuc_ovest_gola_2', 0.035, 0.005, 0.25); // gola metallica tra colonna forno/microonde e dispensa
  const cucColFornoWidthM = r3(cucColGola1WidthM + cucColApplianceWidthM + cucColGola2WidthM); // 66 cm totali default
  const cucColDispensaWidthM = readSegOv('seg_cuc_ovest_dispensa', 0.75, 0.30, 1.50); // 75 cm colonna dispensa
  const cucColHeightM = r3(cucParetinaBaseYM + cucParetinaHeightM); // 2,155 m allineata a pensili/paretina
  const cucColNorthGapM = readSegOv('seg_cuc_ovest_bordino_n', 0.12, 0.0, 1.00); // 12 cm bordino muro tra fine colonna dispensa e parete sud salone
  const cucWestLenM = r3(
    cucColNorthGapM +
      cucColDispensaWidthM +
      cucColGola2WidthM +
      cucColApplianceWidthM +
      cucColGola1WidthM +
      cucColFrigoWidthM +
      cucColFrigoCorniceSudM
  ); // 2.330 m default
  markDriven(
    'seg_cuc_ovest_cornice_s',
    'seg_cuc_ovest_frigo',
    'seg_cuc_ovest_gola_1',
    'seg_cuc_ovest_forno',
    'seg_cuc_ovest_gola_2',
    'seg_cuc_ovest_dispensa',
    'seg_cuc_ovest_bordino_n'
  );
  const saloneSouthWallZ = r3(Math.max(saloneEndZ + 0.5, cucEndZ - cucWestLenM));
  const saloneWestLenM = r3(saloneSouthWallZ - saloneStartZ);

  // Ripostiglio (inside Salone SW corner) & Salone West opening
  const ripLen = clamp(cfg.ripostiglioLenM, 0.7, Math.max(0.9, saloneWestLenM - 1.0));
  const ripNorthZ = r3(saloneSouthWallZ - ripLen);

  // Vetrata Ovest Salone: 80 cm parete sud fino a ripostiglio; vetrata provvisoria 20+101+11+101+20 = 2,53 m
  const saloneOvestTotalSpanM = r3(Math.max(0, ripNorthZ - tInt - saloneStartZ));
  const saloneOvestVetrataOuterNorthM = readSegPairOv(
    'seg_salone_ovest_cornice_est_n',
    'seg_tovest_cs_cornice_est_n',
    0.08,
    0.01,
    0.30
  ); // 8 cm cornice provvisoria (parte dei 20 cm bordino marroncino)
  const saloneOvestVetrataStileNorthM = readSegPairOv(
    'seg_salone_ovest_cornice_int_n',
    'seg_tovest_cs_cornice_int_n',
    0.12,
    0.01,
    0.40
  ); // 12 cm telaio provvisorio (8 + 12 = 20 cm bordino marroncino nord)
  const saloneOvestVetrataGlass1M = readSegPairOv(
    'seg_salone_ovest_vetrata_vetro1',
    'seg_tovest_cs_vetrata_vetro1',
    1.01,
    0.20,
    2.50
  ); // 101 cm primo vetro
  const saloneOvestVetrataCenterHalf1M = readSegPairOv(
    'seg_salone_ovest_vetrata_cornice_vetro1',
    'seg_tovest_cs_vetrata_cornice_vetro1',
    0.055,
    0.01,
    0.25
  );
  const saloneOvestVetrataCenterHalf2M = readSegPairOv(
    'seg_salone_ovest_vetrata_cornice_vetro2',
    'seg_tovest_cs_vetrata_cornice_vetro2',
    0.055,
    0.01,
    0.25
  );
  const saloneOvestVetrataCenterMullionM = r3(
    saloneOvestVetrataCenterHalf1M + saloneOvestVetrataCenterHalf2M
  ); // 11 cm bordino marroncino centrale
  const saloneOvestVetrataGlass2M = readSegPairOv(
    'seg_salone_ovest_vetrata_vetro2',
    'seg_tovest_cs_vetrata_vetro2',
    1.01,
    0.20,
    2.50
  ); // 101 cm secondo vetro
  const saloneOvestVetrataStileSouthM = readSegPairOv(
    'seg_salone_ovest_cornice_int_s',
    'seg_tovest_cs_cornice_int_s',
    0.12,
    0.01,
    0.40
  ); // 12 cm telaio provvisorio (12 + 8 = 20 cm bordino marroncino sud)
  const saloneOvestVetrataOuterSouthM = readSegPairOv(
    'seg_salone_ovest_cornice_est_s',
    'seg_tovest_cs_cornice_est_s',
    0.08,
    0.01,
    0.30
  ); // 8 cm cornice finale provvisoria
  const saloneOvestVetrataWidthM = r3(
    saloneOvestVetrataOuterNorthM +
      saloneOvestVetrataStileNorthM +
      saloneOvestVetrataGlass1M +
      saloneOvestVetrataCenterMullionM +
      saloneOvestVetrataGlass2M +
      saloneOvestVetrataStileSouthM +
      saloneOvestVetrataOuterSouthM
  ); // 2.530 m
  const maxSaloneOvestWallM = Math.max(0, r3(saloneOvestTotalSpanM - saloneOvestVetrataWidthM));
  const saloneOvestSudDefaultM = r3(clamp(0.8, 0.0, maxSaloneOvestWallM));
  const saloneOvestNordDefaultM = r3(clamp(2.175, 0.0, maxSaloneOvestWallM));
  const saloneOvestSudWallLenM = readSegOv(
    'seg_salone_ovest_sud',
    saloneOvestSudDefaultM,
    0.0,
    maxSaloneOvestWallM
  ); // 80 cm parete ovest salone tratto sud vetrata (fino a muro nord ripostiglio)
  const anchorSaloneOvestFromNorth =
    hasSegOv('seg_salone_ovest_nord') && !hasSegOv('seg_salone_ovest_sud');
  const saloneOvestVetrataStartZ = anchorSaloneOvestFromNorth
    ? r3(
        saloneStartZ +
          readSegOv('seg_salone_ovest_nord', saloneOvestNordDefaultM, 0.0, maxSaloneOvestWallM)
      )
    : r3(
        Math.max(
          saloneStartZ,
          ripNorthZ - tInt - saloneOvestSudWallLenM - saloneOvestVetrataWidthM
        )
      );
  const saloneOvestVetrataEndZ = r3(saloneOvestVetrataStartZ + saloneOvestVetrataWidthM);
  const hasSaloneOvestVetrata =
    saloneOvestVetrataStartZ >= saloneStartZ + 0.05 &&
    saloneOvestVetrataEndZ <= ripNorthZ - tInt - 0.02;
  markDriven(
    'seg_salone_ovest_nord',
    'seg_salone_ovest_cornice_est_n',
    'seg_salone_ovest_cornice_int_n',
    'seg_salone_ovest_vetrata_vetro1',
    'seg_salone_ovest_vetrata_cornice_vetro1',
    'seg_salone_ovest_vetrata_cornice_vetro2',
    'seg_salone_ovest_vetrata_vetro2',
    'seg_salone_ovest_cornice_int_s',
    'seg_salone_ovest_cornice_est_s',
    'seg_salone_ovest_sud',
    'seg_tovest_cs_cornice_est_n',
    'seg_tovest_cs_cornice_int_n',
    'seg_tovest_cs_vetrata_vetro1',
    'seg_tovest_cs_vetrata_cornice_vetro1',
    'seg_tovest_cs_vetrata_cornice_vetro2',
    'seg_tovest_cs_vetrata_vetro2',
    'seg_tovest_cs_cornice_int_s',
    'seg_tovest_cs_cornice_est_s'
  );

  // Terrazza Est (L/C-shaped terrace along East of Salone, Bagni & Camera Maurizio, turning West along Maurizio North wall)
  const terraceWestX = r3(saloneEastX + tExt); // 3.015 m
  const cucOuterEastX = r3(cucEastX + tExt); // 3.895 m
  const terraceDepthM = clamp(
    cfg.terrazzaEstDepthM ?? DEFAULT_MAPPA_CONFIG.terrazzaEstDepthM ?? 1.85,
    1.0,
    3.8
  );
  const terraceEastX = r3(
    Math.max(cucOuterEastX + 0.85, mOuterEastX + 0.85, terraceWestX + terraceDepthM)
  );
  const terraceNorthArmDepthM = r3(Math.max(1.0, terraceEastX - mOuterEastX + 0.04));
  const terraceNorthArmWestX = 0; // extends West behind Camera Maurizio up to utility closet / louver screen (x=0)
  const terraceNorthZ = r3(-tExt - terraceNorthArmDepthM); // ~ -1.300 m
  const terraceSouthInnerZ = r3(saloneEndZ - tExt);
  const terraceSouthOuterZ = saloneEndZ;
  const terraceGlassThicknessM = clamp(
    cfg.terrazzaGlassThicknessM ?? DEFAULT_MAPPA_CONFIG.terrazzaGlassThicknessM ?? 0.016,
    0.005,
    0.05
  );
  const terraceGlassHeightM = clamp(
    cfg.terrazzaGlassHeightM ?? DEFAULT_MAPPA_CONFIG.terrazzaGlassHeightM ?? 0.77,
    0.3,
    2.0
  );
  const tSudGlassCenterOffsetFromEastM = 0.06;
  const tSudAfterGlassM = r3(tSudGlassCenterOffsetFromEastM - terraceGlassThicknessM / 2);
  const tSudTotalM = r3(terraceEastX - cucOuterEastX);
  const tSudBeforeGlassM = r3(
    Math.max(0.05, tSudTotalM - tSudAfterGlassM - terraceGlassThicknessM)
  );

  // Porta d'Ingresso Blindata along Salone South wall (between Ripostiglio and Cucina)
  const saloneIngressoSpanW = r3(cucWestX - (ripEastX + tInt));
  const ingrDoorCorniceWestM = readSegOv('seg_salone_sud_cornice_o', 0.035, 0.01, 0.30);
  const ingrDoorCorniceEastM = readSegOv('seg_salone_sud_cornice_e', 0.035, 0.01, 0.30);
  const ingrDoorCorniceSideM = r3((ingrDoorCorniceWestM + ingrDoorCorniceEastM) / 2); // 3,5 cm cornice grigia porta blindata
  const ingrDoorWidthM = readSegOv(
    'seg_salone_sud_porta',
    0.95,
    0.50,
    Math.max(0.60, saloneIngressoSpanW - ingrDoorCorniceWestM - ingrDoorCorniceEastM - 0.02)
  ); // 95 cm porta blindata d'ingresso
  const hasIngressoDoor =
    saloneIngressoSpanW >= ingrDoorWidthM + ingrDoorCorniceWestM + ingrDoorCorniceEastM + 0.01;
  const maxIngrWallM = Math.max(
    0,
    r3(saloneIngressoSpanW - ingrDoorWidthM - ingrDoorCorniceWestM - ingrDoorCorniceEastM)
  );
  const anchorIngrFromWest =
    hasSegOv('seg_salone_sud_ovest') && !hasSegOv('seg_salone_sud_est');
  const ingrWallEstDefaultM = r3(clamp(0.62, 0.0, maxIngrWallM));
  const ingrWallOvestDefaultM = r3(clamp(0.18, 0.0, maxIngrWallM));
  const ingrDoorWestCorniceX = anchorIngrFromWest
    ? r3(
        ripEastX +
          tInt +
          readSegOv('seg_salone_sud_ovest', ingrWallOvestDefaultM, 0.0, maxIngrWallM)
      )
    : r3(
        cucWestX -
          (readSegOv('seg_salone_sud_est', ingrWallEstDefaultM, 0.0, maxIngrWallM) +
            ingrDoorCorniceEastM +
            ingrDoorWidthM +
            ingrDoorCorniceWestM)
      );
  const ingrDoorX1 = r3(ingrDoorWestCorniceX + ingrDoorCorniceWestM);
  const ingrDoorX2 = r3(ingrDoorX1 + ingrDoorWidthM);
  const ingrDoorEastCorniceX = r3(ingrDoorX2 + ingrDoorCorniceEastM);
  const saloneSudVideocitofonoWallLenM = r3(Math.max(0, cucWestX - ingrDoorEastCorniceX)); // 62 cm default da angolo cucina fino a cornice est porta ingresso
  const saloneSudOvestWallLenM = r3(Math.max(0, ingrDoorWestCorniceX - (ripEastX + tInt))); // 18 cm default da parete ripostiglio fino a cornice ovest porta ingresso
  markDriven(
    'seg_salone_sud_ovest',
    'seg_salone_sud_cornice_o',
    'seg_salone_sud_porta',
    'seg_salone_sud_cornice_e',
    'seg_salone_sud_est'
  );

  // Porta Ripostiglio on East Ripostiglio wall facing entrance hall:
  // 2 cm da parete sud + 8,5 cm cornice + 82,5 cm vano (anta 81,5 cm) + 8,5 cm cornice + 10 cm fino a fine parete in salone = 1 m 11,5 cm
  const ripSaloneEastWallTotalM = r3(saloneSouthWallZ - (ripNorthZ - tInt));
  const ripDoorCorniceSouthM = readSegOv('seg_salone_rip_cornice_s', 0.085, 0.01, 0.30);
  const ripDoorCorniceNorthM = readSegOv('seg_salone_rip_cornice_n', 0.085, 0.01, 0.30);
  const ripDoorCorniceSideM = r3((ripDoorCorniceSouthM + ripDoorCorniceNorthM) / 2);
  const ripDoorCorniceTopM = 0.09;
  const ripDoorWidthM = readSegOv(
    'seg_salone_rip_porta',
    0.825,
    0.50,
    Math.max(0.60, ripSaloneEastWallTotalM - ripDoorCorniceSouthM - ripDoorCorniceNorthM - 0.01)
  );
  const maxRipWallOffsetM = Math.max(
    0,
    r3(ripSaloneEastWallTotalM - ripDoorWidthM - ripDoorCorniceSouthM - ripDoorCorniceNorthM)
  );
  const ripWallSudDefaultM = r3(clamp(0.02, 0.0, maxRipWallOffsetM));
  const ripWallNordDefaultM = r3(clamp(0.10, 0.0, maxRipWallOffsetM));
  const anchorRipFromNorth =
    hasSegOv('seg_salone_rip_est_nord') && !hasSegOv('seg_salone_rip_est_sud');
  const ripDoorSouthCorniceEdgeZ = anchorRipFromNorth
    ? r3(
        ripNorthZ -
          tInt +
          readSegOv('seg_salone_rip_est_nord', ripWallNordDefaultM, 0.0, maxRipWallOffsetM) +
          ripDoorCorniceNorthM +
          ripDoorWidthM +
          ripDoorCorniceSouthM
      )
    : r3(
        saloneSouthWallZ -
          readSegOv('seg_salone_rip_est_sud', ripWallSudDefaultM, 0.0, maxRipWallOffsetM)
      );
  const ripDoorEndZ = r3(ripDoorSouthCorniceEdgeZ - ripDoorCorniceSouthM);
  const ripDoorStartZ = r3(ripDoorEndZ - ripDoorWidthM);
  const ripDoorNorthCorniceEdgeZ = r3(ripDoorStartZ - ripDoorCorniceNorthM);
  const ripDoorSouthOffsetM = r3(Math.max(0, saloneSouthWallZ - ripDoorSouthCorniceEdgeZ));
  const ripDoorNorthOffsetM = r3(Math.max(0, ripDoorNorthCorniceEdgeZ - (ripNorthZ - tInt)));
  const hasRipDoor =
    ripSaloneEastWallTotalM >= ripDoorWidthM + ripDoorCorniceSouthM + ripDoorCorniceNorthM + 0.01;
  markDriven(
    'seg_salone_rip_est_sud',
    'seg_salone_rip_cornice_s',
    'seg_salone_rip_porta',
    'seg_salone_rip_cornice_n',
    'seg_salone_rip_est_nord'
  );

  // Parete Ripostiglio Nord (lato Salone): muro est -> Pianoforte Verticale -> muro ovest
  const ripNordTotalM = r3(ripWidth + tInt);
  const ripNordPianoW = readSegOv(
    'seg_salone_rip_nord_pianoforte',
    1.5,
    0.5,
    Math.max(0.8, ripNordTotalM)
  );
  const maxRipNordGapM = Math.max(0, r3(ripNordTotalM - ripNordPianoW));
  const ripNordEastDefaultM = r3(clamp(0.385, 0.0, maxRipNordGapM));
  const ripNordWestDefaultM = r3(clamp(0.34, 0.0, maxRipNordGapM));
  const anchorRipNordFromWest =
    hasSegOv('seg_salone_rip_nord_ovest') && !hasSegOv('seg_salone_rip_nord_est');
  const ripNordEastGapM = anchorRipNordFromWest
    ? r3(
        Math.max(
          0,
          ripNordTotalM -
            ripNordPianoW -
            readSegOv('seg_salone_rip_nord_ovest', ripNordWestDefaultM, 0.0, maxRipNordGapM)
        )
      )
    : readSegOv('seg_salone_rip_nord_est', ripNordEastDefaultM, 0.0, maxRipNordGapM);
  const ripNordWestGapM = r3(Math.max(0, ripNordTotalM - ripNordEastGapM - ripNordPianoW));
  markDriven(
    'seg_salone_rip_nord_est',
    'seg_salone_rip_nord_pianoforte',
    'seg_salone_rip_nord_ovest'
  );

  const cucColFrigoCz = r3(cucEndZ - cucColFrigoCorniceSudM - cucColFrigoWidthM / 2);
  const cucColFornoCz = r3(
    cucEndZ -
      cucColFrigoCorniceSudM -
      cucColFrigoWidthM -
      cucColGola1WidthM -
      cucColApplianceWidthM / 2
  );
  const cucColDispensaCz = r3(
    cucEndZ -
      cucColFrigoCorniceSudM -
      cucColFrigoWidthM -
      cucColGola1WidthM -
      cucColApplianceWidthM -
      cucColGola2WidthM -
      cucColDispensaWidthM / 2
  );
  const cucColCx = r3(cucWestX + cucColDepthM / 2);

  const confirmedIdSet = new Set(cfg.confirmedFaceIds || []);
  const confirmedAny = (...ids: string[]) => ids.some((id) => confirmedIdSet.has(id));

  const walls: MappaWallBlock[] = [];
  const faces: MappaClickableFace[] = [];
  const openings: MappaOpening[] = [];
  const rooms: MappaRoomVolume[] = [];

  const pushWall = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    y1: number,
    y2: number,
    isExact: boolean,
    isExterior: boolean,
    x1South?: number,
    x2South?: number
  ) => {
    const minX = r3(Math.min(x1, x2));
    const maxX = r3(Math.max(x1, x2));
    const minZ = r3(Math.min(z1, z2));
    const maxZ = r3(Math.max(z1, z2));
    if (maxX - minX < 0.002 || maxZ - minZ < 0.002 || y2 - y1 < 0.002) return;
    const minXS = x1South !== undefined && x2South !== undefined ? r3(Math.min(x1South, x2South)) : undefined;
    const maxXS = x1South !== undefined && x2South !== undefined ? r3(Math.max(x1South, x2South)) : undefined;
    walls.push({
      id,
      x1: minX,
      x2: maxX,
      ...(minXS !== undefined && maxXS !== undefined ? { x1South: minXS, x2South: maxXS } : {}),
      z1: minZ,
      z2: maxZ,
      y1: r3(y1),
      y2: r3(y2),
      isExact,
      isExterior,
    });
  };

  const pushFace = (f: Omit<MappaClickableFace, 'lengthM'>) => {
    const len = r3(Math.hypot(f.x2 - f.x1, f.z2 - f.z1));
    if (len < 0.01) return;
    const isConfirmed = f.isExact || confirmedIdSet.has(f.id);
    faces.push({
      ...f,
      isExact: isConfirmed,
      x1: r3(f.x1),
      z1: r3(f.z1),
      x2: r3(f.x2),
      z2: r3(f.z2),
      lengthM: len,
    });
  };

  // =========================================================================
  // 1. STRUCTURAL WALL BLOCKS
  // =========================================================================

  // North Exterior Wall (Matrimoniale + Camera Maurizio with recessed boiler/VMC niche + Vetrata opening)
  pushWall('wb_mat_nord', matWestX - tExt, matEastX, -tExt, 0, 0, H, confirmedIdSet.has('face_mat_nord'), true);
  {
    const nicheX1 = 0.09;
    const nicheX2 = r3(mNorthWestWall - 0.09);
    const nicheBaseY = 0.12;
    const nicheTopY = 2.2;
    const backWallT = r3(Math.min(0.05, tExt * 0.25));
    const nicheBackZ = r3(-backWallT);
    const mauNordOvestExact = confirmedAny('face_mau_nord_ovest');
    if (nicheX2 - nicheX1 > 0.45 && tExt >= 0.12) {
      pushWall('wb_mau_nord_ovest_spalla_o', matEastX, nicheX1, -tExt, 0, 0, H, mauNordOvestExact, true);
      pushWall('wb_mau_nord_ovest_spalla_e', nicheX2, mNorthWestWall, -tExt, 0, 0, H, mauNordOvestExact, true);
      pushWall('wb_mau_nord_ovest_fondo', nicheX1, nicheX2, nicheBackZ, 0, 0, H, mauNordOvestExact, true);
      pushWall('wb_mau_nord_ovest_zoccolo', nicheX1, nicheX2, -tExt, nicheBackZ, 0, nicheBaseY, mauNordOvestExact, true);
      pushWall('wb_mau_nord_ovest_architrave', nicheX1, nicheX2, -tExt, nicheBackZ, nicheTopY, H, mauNordOvestExact, true);
    } else {
      pushWall('wb_mau_nord_ovest', matEastX, mNorthWestWall, -tExt, 0, 0, H, mauNordOvestExact, true);
    }
  }
  pushWall(
    'wb_mau_nord_architrave',
    mNorthWestWall,
    mNorthWestWall + mVetrataWidth,
    -tExt,
    0,
    2.4,
    H,
    confirmedAny('op_vetrata_maurizio'),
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
    confirmedAny('face_mau_nord_est'),
    true
  );

  // Camera Maurizio West Divider (2.43 m exact) + Corridoio West wall: 18cm + Porta Matrimoniale 81cm + 93cm + Porta Roberta 81cm
  pushWall('wb_mau_mat_exact', matEastX, 0, 0, mWestLen, 0, H, confirmedAny('face_mau_ovest', 'face_mat_est_nord'), false);
  pushWall('wb_mat_corr_nord', matEastX, 0, corrStartZ, matDoorStartZ, 0, H, confirmedAny('face_corr_ovest_nord', 'face_mat_est_nord'), false);
  pushWall('wb_mat_porta_architrave', matEastX, 0, matDoorStartZ, matDoorEndZ, 2.1, H, confirmedAny('op_porta_matrimoniale', 'op_porta_matrimoniale_corr'), false);
  pushWall('wb_corr_ovest_centro', matEastX, 0, matDoorEndZ, robDoorStartZ, 0, H, confirmedAny('face_corr_ovest_centro', 'face_mat_est_sud', 'face_rob_est_nord'), false);
  pushWall('wb_rob_porta_architrave', matEastX, 0, robDoorStartZ, robDoorEndZ, 2.1, H, confirmedAny('op_porta_roberta', 'op_porta_roberta_corr'), false);

  // Camera Maurizio Door Wall (z = 2.43..2.55)
  pushWall('wb_mau_porta_spalla_o', matEastX, mDoorSpallaW, mDoorZ, corrStartZ, 0, H, confirmedAny('face_mau_spalla_ovest', 'face_corr_spalla_ovest'), false);
  pushWall(
    'wb_mau_porta_architrave',
    mDoorSpallaW,
    mDoorSpallaW + mDoorWidth,
    mDoorZ,
    corrStartZ,
    2.1,
    H,
    confirmedAny('op_porta_maurizio', 'op_porta_maurizio_sud'),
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
    confirmedAny('face_mau_spalla_est', 'face_corr_spalla_est'),
    false
  );

  // Camera Maurizio Rientranza 61 cm Wall (West face tapers smoothly 1.005 -> 1.003; East face stays exact at 1.105m)
  pushWall(
    'wb_mau_rientranza',
    corrRecessEastX,
    mDoorWallTotal,
    corrStartZ,
    mSouthZ,
    0,
    H,
    confirmedAny('face_mau_rientranza', 'face_corr_est_nord'),
    false,
    corrEstX(mSouthZ),
    mDoorWallTotal
  );

  // Camera Maurizio South Wall / Bagno Principale North Wall (confirmed 2m 51cm in Camera Maurizio)
  pushWall(
    'wb_mau_sud_bagno',
    bagnoWestXAt(bagnoStartZ),
    mSouthEastX,
    mSouthZ,
    bagnoStartZ,
    0,
    H,
    confirmedAny('face_mau_sud', 'face_bagno_nord'),
    false,
    bagnoWestXAt(bagnoStartZ),
    bagnoEastNorthX
  );

  // East Exterior Wall (Maurizio z = -tExt..3.16 + Bagni/Salone/Cucina)
  const mauEstConfirmed = confirmedIdSet.has('face_mau_est');
  pushWall(
    'wb_mau_est_nord_corner',
    mEastX,
    eastWingOuterX,
    -tExt,
    0,
    0,
    H,
    mauEstConfirmed,
    true
  );
  pushWall(
    'wb_mau_est',
    mEastX,
    eastWingOuterX,
    0,
    bagnoStartZ,
    0,
    H,
    mauEstConfirmed,
    true,
    bagnoEastNorthX,
    eastWingOuterX
  );
  const bagnoEstConfirmed = confirmedIdSet.has('face_bagno_est');
  pushWall(
    'wb_bagno_est_nord',
    bagnoEastNorthX,
    eastWingOuterX,
    bagnoStartZ,
    bagnoWinStartZ,
    0,
    H,
    bagnoEstConfirmed,
    true,
    eastWingBagniXAt(bagnoWinStartZ),
    eastWingOuterX
  );
  pushWall(
    'wb_bagno_est_sill',
    eastWingBagniXAt(bagnoWinStartZ),
    eastWingOuterX,
    bagnoWinStartZ,
    bagnoWinEndZ,
    0,
    bagnoWinSillM,
    bagnoEstConfirmed || confirmedAny('op_finestra_bagno_principale'),
    true,
    eastWingBagniXAt(bagnoWinEndZ),
    eastWingOuterX
  );
  pushWall(
    'wb_bagno_est_architrave',
    eastWingBagniXAt(bagnoWinStartZ),
    eastWingOuterX,
    bagnoWinStartZ,
    bagnoWinEndZ,
    bagnoWinTopM,
    H,
    bagnoEstConfirmed || confirmedAny('op_finestra_bagno_principale'),
    true,
    eastWingBagniXAt(bagnoWinEndZ),
    eastWingOuterX
  );
  pushWall(
    'wb_bagno_est_sud',
    eastWingBagniXAt(bagnoWinEndZ),
    eastWingOuterX,
    bagnoWinEndZ,
    ospitiStartZ,
    0,
    H,
    bagnoEstConfirmed,
    true,
    ospitiEastNorthX,
    eastWingOuterX
  );
  const ospitiEstEndZ = saloneEastX < ospitiEastSouthX - 0.01 ? ospitiEndZ : saloneStartZ;
  const ospitiEstConfirmed = confirmedIdSet.has('face_ospiti_est');
  pushWall(
    'wb_ospiti_est_nord',
    ospitiEastNorthX,
    eastWingOuterX,
    ospitiStartZ,
    ospitiWinStartZ,
    0,
    H,
    ospitiEstConfirmed,
    true,
    ospitiEastXAt(ospitiWinStartZ),
    eastWingOuterX
  );
  pushWall(
    'wb_ospiti_est_sill',
    ospitiEastXAt(ospitiWinStartZ),
    eastWingOuterX,
    ospitiWinStartZ,
    ospitiWinEndZ,
    0,
    ospitiWinSillM,
    ospitiEstConfirmed || confirmedAny('op_finestra_bagno_ospiti'),
    true,
    ospitiEastXAt(ospitiWinEndZ),
    eastWingOuterX
  );
  pushWall(
    'wb_ospiti_est_architrave',
    ospitiEastXAt(ospitiWinStartZ),
    eastWingOuterX,
    ospitiWinStartZ,
    ospitiWinEndZ,
    ospitiWinTopM,
    H,
    ospitiEstConfirmed || confirmedAny('op_finestra_bagno_ospiti'),
    true,
    ospitiEastXAt(ospitiWinEndZ),
    eastWingOuterX
  );
  pushWall(
    'wb_ospiti_est_sud',
    ospitiEastXAt(ospitiWinEndZ),
    eastWingOuterX,
    ospitiWinEndZ,
    ospitiEstEndZ,
    0,
    H,
    ospitiEstConfirmed,
    true,
    ospitiEastXAt(ospitiEstEndZ),
    eastWingOuterX
  );
  pushWall(
    'wb_salone_est_nord',
    saloneEastX,
    saloneEastX + tExt,
    saloneEstNorthBlockStartZ,
    saloneVetrataStartZ,
    0,
    H,
    confirmedAny('face_salone_est_nord'),
    true
  );
  pushWall(
    'wb_salone_est_architrave',
    saloneEastX,
    saloneEastX + tExt,
    saloneVetrataStartZ,
    saloneVetrataEndZ,
    2.4,
    H,
    confirmedAny('op_vetrata_salone'),
    true
  );
  pushWall(
    'wb_salone_est_sud',
    saloneEastX,
    saloneEastX + tExt,
    saloneVetrataEndZ,
    saloneEndZ,
    0,
    H,
    confirmedAny('face_salone_est_sud'),
    true
  );
  pushWall(
    'wb_cucina_nord',
    r3(saloneEastX + tExt),
    r3(cucEastX + tExt),
    r3(saloneEndZ - tExt),
    saloneEndZ,
    0,
    H,
    confirmedAny('face_cuc_nord', 'face_cuc_paretina_nord', 'face_terrazza_cuc_nord'),
    true
  );
  // Cucina East Exterior Wall with exact window opening matching unified cucEst* dimensions
  const cucWinCutZ1 = cucEstWinCutZ1;
  const cucWinCutZ2 = cucEstWinCutZ2;
  const cucWinCutY1 = cucEstWinCutY1;
  const cucWinCutY2 = cucEstWinCutY2;

  const cucEstConfirmed = confirmedAny('face_cuc_est');
  pushWall(
    'wb_cucina_est_nord',
    cucEastX,
    cucEastX + tExt,
    saloneEndZ,
    cucWinCutZ1,
    0,
    H,
    cucEstConfirmed,
    true
  );
  pushWall(
    'wb_cucina_est_sud',
    cucEastX,
    cucEastX + tExt,
    cucWinCutZ2,
    cucEndZ + tExt,
    0,
    H,
    cucEstConfirmed,
    true
  );
  pushWall(
    'wb_cucina_est_sottopiano',
    cucEastX,
    cucEastX + tExt,
    cucWinCutZ1,
    cucWinCutZ2,
    0,
    cucWinCutY1,
    cucEstConfirmed,
    true
  );
  pushWall(
    'wb_cucina_est_architrave',
    cucEastX,
    cucEastX + tExt,
    cucWinCutZ1,
    cucWinCutZ2,
    cucWinCutY2,
    H,
    cucEstConfirmed,
    true
  );

  // Camera Matrimoniale West Exterior (with inward-opening Vetrata cutout) & South Divider vs Roberta
  const matOvestWallConfirmed = confirmedIdSet.has('face_mat_ovest');
  pushWall('wb_mat_ovest_nord', matWestX - tExt, matWestX, 0, matVetrataStartZ, 0, H, matOvestWallConfirmed, true);
  pushWall(
    'wb_mat_ovest_architrave',
    matWestX - tExt,
    matWestX,
    matVetrataStartZ,
    matVetrataEndZ,
    matVetrataHeightM,
    H,
    matOvestWallConfirmed,
    true
  );
  pushWall('wb_mat_ovest_sud', matWestX - tExt, matWestX, matVetrataEndZ, matEndZ + tInt, 0, H, matOvestWallConfirmed, true);
  pushWall(
    'wb_mat_rob_div',
    matWestX,
    matEastX,
    matEndZ,
    robStartZ,
    0,
    H,
    confirmedIdSet.has('face_mat_sud') || confirmedIdSet.has('face_rob_nord'),
    false
  );

  // Camera Roberta West Exterior (with sliding-North Vetrata cutout), East Corridor Divider (south of Porta Roberta), South Salone Divider
  const robMinWest = Math.min(robWestX, matWestX);
  const robOvestWallConfirmed = confirmedIdSet.has('face_rob_ovest');
  pushWall('wb_rob_ovest_nord', robWestX - tExt, robWestX, robStartZ, robVetrataStartZ, 0, H, robOvestWallConfirmed, true);
  pushWall(
    'wb_rob_ovest_architrave',
    robWestX - tExt,
    robWestX,
    robVetrataStartZ,
    robVetrataEndZ,
    robVetrataHeightM,
    H,
    robOvestWallConfirmed,
    true
  );
  pushWall('wb_rob_ovest_sud', robWestX - tExt, robWestX, robVetrataEndZ, robEndZ + tInt, 0, H, robOvestWallConfirmed, true);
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
  // West corridor wall south of Porta Roberta runs up to corrEndZ (confirmed via face_corr_ovest_sud), then junction to saloneStartZ
  const westCorrWallEndZ = Math.max(corrDoorSouthZ, robEndZ, saloneStartZ);
  pushWall(
    'wb_rob_corr_est',
    matEastX,
    0,
    robDoorEndZ,
    Math.min(corrEndZ, westCorrWallEndZ),
    0,
    H,
    confirmedIdSet.has('face_corr_ovest_sud') || confirmedIdSet.has('face_rob_est_sud'),
    false
  );
  if (westCorrWallEndZ > corrEndZ + 0.005) {
    pushWall(
      'wb_rob_corr_est_sud_junction',
      matEastX,
      0,
      corrEndZ,
      westCorrWallEndZ,
      0,
      H,
      confirmedIdSet.has('face_rob_est_sud'),
      false
    );
  }

  // Bagno Principale & Bagno Ospiti East-of-Corridor angled 13 cm wall (1.005m at North -> 0.990m at South)
  const bagnoWallSouthLimit = Math.max(corrDoorSouthZ, ospitiEndZ, saloneStartZ);
  pushWall(
    'wb_bagno_corr_ovest_nord',
    corrEstX(mSouthZ),
    bagnoWestXAt(mSouthZ),
    mSouthZ,
    bagnoDoorStartZ,
    0,
    H,
    confirmedAny('face_corr_est_nord', 'face_bagno_ovest_nord'),
    false,
    corrEstX(bagnoDoorStartZ),
    bagnoWestXAt(bagnoDoorStartZ)
  );
  pushWall(
    'wb_bagno_corr_architrave',
    corrEstX(bagnoDoorStartZ),
    bagnoWestXAt(bagnoDoorStartZ),
    bagnoDoorStartZ,
    bagnoDoorEndZ,
    2.1,
    H,
    confirmedAny('op_porta_bagno', 'op_porta_bagno_corr'),
    false,
    corrEstX(bagnoDoorEndZ),
    bagnoWestXAt(bagnoDoorEndZ)
  );
  pushWall(
    'wb_bagno_corr_ovest_centro',
    corrEstX(bagnoDoorEndZ),
    bagnoWestXAt(bagnoDoorEndZ),
    bagnoDoorEndZ,
    ospitiDoorStartZ,
    0,
    H,
    confirmedAny('face_corr_est_centro', 'face_bagno_ovest_sud', 'face_ospiti_ovest_nord'),
    false,
    corrEstX(ospitiDoorStartZ),
    bagnoWestXAt(ospitiDoorStartZ)
  );
  pushWall(
    'wb_bagno_corr_ospiti_architrave',
    corrEstX(ospitiDoorStartZ),
    bagnoWestXAt(ospitiDoorStartZ),
    ospitiDoorStartZ,
    ospitiDoorEndZ,
    2.1,
    H,
    confirmedAny('op_porta_ospiti', 'op_porta_ospiti_corr'),
    false,
    corrEstX(ospitiDoorEndZ),
    bagnoWestXAt(ospitiDoorEndZ)
  );
  pushWall(
    'wb_bagno_corr_ovest_sud',
    corrEstX(ospitiDoorEndZ),
    bagnoWestXAt(ospitiDoorEndZ),
    ospitiDoorEndZ,
    bagnoWallSouthLimit,
    0,
    H,
    confirmedAny('face_corr_est_sud', 'face_ospiti_ovest_sud'),
    false,
    corrSouthEastX,
    bagnoWestX
  );
  pushWall(
    'wb_bagni_div',
    bagnoWestXAt(bagnoEndZ),
    bagnoEastSouthX,
    bagnoEndZ,
    ospitiStartZ,
    0,
    H,
    confirmedIdSet.has('face_bagno_sud') || confirmedIdSet.has('face_ospiti_nord'),
    false,
    bagnoWestXAt(ospitiStartZ),
    ospitiEastNorthX
  );

  // Corridoio South Door Wall (z = corrEndZ .. corrDoorSouthZ, pocket sliding East -> West)
  pushWall(
    'wb_corr_porta_spalla_o',
    0,
    corrDoorSpallaW,
    corrEndZ,
    corrDoorSouthZ,
    0,
    H,
    confirmedAny('face_corr_spalla_ovest', 'face_salone_nord_o'),
    false
  );
  pushWall(
    'wb_corr_porta_architrave',
    corrDoorSpallaW,
    corrDoorSpallaW + corrDoorWidth,
    corrEndZ,
    corrDoorSouthZ,
    2.1,
    H,
    confirmedAny('op_porta_corridoio', 'op_porta_corridoio_salone'),
    false
  );
  pushWall(
    'wb_corr_porta_spalla_e',
    corrDoorSpallaW + corrDoorWidth,
    corrSouthEastX,
    corrEndZ,
    corrDoorSouthZ,
    0,
    H,
    confirmedAny('face_corr_sud_spalla_e', 'face_salone_nord_e'),
    false
  );

  // North Wall of Salone (aligned cleanly with Corridoio South pocket door wall when saloneStartZ <= corrDoorSouthZ + 0.02)
  const saloneNorthWallZ1 =
    saloneStartZ <= corrDoorSouthZ + 0.02 ? corrEndZ : r3(saloneStartZ - tInt);
  if (saloneStartZ > corrDoorSouthZ + 0.02) {
    // Keep pocket wall west of x=0 so sliding door always disappears into real wall even if Salone is pushed south
    pushWall(
      'wb_corr_porta_pocket_o',
      Math.max(saloneWestX, -1.05),
      0,
      corrEndZ,
      corrDoorSouthZ,
      0,
      H,
      false,
      false
    );
  }
  // Close Roberta's south boundary (either full width if Roberta ends earlier, or SW overhang step west of Salone)
  if (robEndZ + tInt < saloneStartZ - 0.02) {
    pushWall('wb_rob_sud', robWestX - tExt, 0, robEndZ, robEndZ + tInt, 0, H, confirmedIdSet.has('face_rob_sud'), false);
  } else if (robWestX < saloneWestX - 0.01) {
    pushWall(
      'wb_rob_sud_ovest_step',
      robWestX,
      saloneWestX - tExt,
      robEndZ,
      Math.max(saloneStartZ, robEndZ + tInt),
      0,
      H,
      confirmedIdSet.has('face_rob_sud'),
      true
    );
  }
  // Close Bagno Ospiti's south boundary (either full width if Ospiti ends earlier, or the SE overhang step east of Salone)
  if (ospitiEndZ + tInt < saloneStartZ - 0.02) {
    pushWall('wb_ospiti_sud', bagnoWestX, eastWingOuterX, ospitiEndZ, ospitiEndZ + tInt, 0, H, confirmedIdSet.has('face_ospiti_sud'), false);
  } else if (ospitiEastSouthX > saloneEastX + 0.01) {
    pushWall(
      'wb_ospiti_sud_est_step',
      saloneEastX + tExt,
      eastWingOuterX,
      ospitiEndZ,
      Math.max(saloneStartZ, ospitiEndZ + tInt),
      0,
      H,
      confirmedIdSet.has('face_ospiti_sud'),
      true
    );
  }
  // Salone North-West wing (exact measured 2.925 m from Porta Corridoio West edge: 24.5cm + 240.5cm + 27.5cm)
  const saloneNorthMinX = Math.min(saloneWestX, robWestX, robMinWest);
  pushWall(
    'wb_salone_nord_o',
    saloneWestX,
    0,
    saloneNorthWallZ1,
    saloneStartZ,
    0,
    H,
    confirmedAny('face_salone_nord_o'),
    false
  );
  if (saloneWestX < robWestX - 0.01) {
    // Roof/facade overhang cap at saloneWestX
  }
  // Salone North-East wing (exact measured 1.825 m from Porta Corridoio East edge: 48.5cm + Madia 94cm + 40cm)
  pushWall(
    'wb_salone_nord_e',
    corrSouthEastX,
    saloneEastX,
    saloneNorthWallZ1,
    saloneStartZ,
    0,
    H,
    confirmedAny('face_salone_nord_e'),
    false
  );

  // Salone Exterior West & South Walls (with Vetrata Ovest & Porta Blindata d'Ingresso)
  const saloneOvestConfirmed = confirmedAny('face_salone_ovest');
  const ripOvestConfirmed = confirmedAny('face_rip_ovest');
  if (hasSaloneOvestVetrata) {
    pushWall(
      'wb_salone_ovest_nord',
      saloneWestX - tExt,
      saloneWestX,
      saloneNorthWallZ1,
      saloneOvestVetrataStartZ,
      0,
      H,
      saloneOvestConfirmed,
      true
    );
    pushWall(
      'wb_salone_ovest_architrave',
      saloneWestX - tExt,
      saloneWestX,
      saloneOvestVetrataStartZ,
      saloneOvestVetrataEndZ,
      2.4,
      H,
      saloneOvestConfirmed || confirmedAny('op_vetrata_salone_ovest'),
      true
    );
    pushWall(
      'wb_salone_ovest_sud',
      saloneWestX - tExt,
      saloneWestX,
      saloneOvestVetrataEndZ,
      ripNorthZ - tInt,
      0,
      H,
      confirmedAny('face_salone_ovest_sud', 'face_salone_ovest'),
      true
    );
    pushWall(
      'wb_rip_ovest',
      saloneWestX - tExt,
      saloneWestX,
      ripNorthZ - tInt,
      saloneSouthWallZ + tExt,
      0,
      H,
      ripOvestConfirmed,
      true
    );
  } else {
    pushWall(
      'wb_salone_ovest',
      saloneWestX - tExt,
      saloneWestX,
      saloneNorthWallZ1,
      saloneSouthWallZ + tExt,
      0,
      H,
      saloneOvestConfirmed || ripOvestConfirmed,
      true
    );
  }

  const saloneSudConfirmed =
    confirmedIdSet.has('face_salone_sud_centro') || confirmedIdSet.has('face_rip_sud');
  if (hasIngressoDoor) {
    pushWall(
      'wb_salone_sud_rip',
      saloneWestX,
      Math.min(ripEastX + tInt, ingrDoorX1),
      saloneSouthWallZ,
      saloneSouthWallZ + tExt,
      0,
      H,
      confirmedIdSet.has('face_rip_sud'),
      true
    );
    if (ingrDoorX1 > ripEastX + tInt + 0.005) {
      pushWall(
        'wb_salone_sud_ingresso_ovest',
        ripEastX + tInt,
        ingrDoorX1,
        saloneSouthWallZ,
        saloneSouthWallZ + tExt,
        0,
        H,
        confirmedAny('face_salone_sud_ovest'),
        true
      );
    }
    pushWall(
      'wb_salone_sud_ingresso_architrave',
      ingrDoorX1,
      ingrDoorX2,
      saloneSouthWallZ,
      saloneSouthWallZ + tExt,
      2.12,
      H,
      confirmedAny('op_porta_ingresso'),
      true
    );
    pushWall(
      'wb_salone_sud_ingresso_est',
      ingrDoorX2,
      cucWestX,
      saloneSouthWallZ,
      saloneSouthWallZ + tExt,
      0,
      H,
      confirmedAny('face_salone_sud_centro'),
      true
    );
  } else {
    pushWall(
      'wb_salone_sud_o',
      saloneWestX,
      cucWestX,
      saloneSouthWallZ,
      saloneSouthWallZ + tExt,
      0,
      H,
      saloneSudConfirmed,
      true
    );
  }

  // Ripostiglio Internal Partition Walls (SW corner inside Salone)
  pushWall(
    'wb_rip_nord',
    saloneWestX,
    ripEastX + tInt,
    ripNorthZ - tInt,
    ripNorthZ,
    0,
    H,
    confirmedAny('face_rip_nord', 'face_salone_rip_nord'),
    false
  );
  const ripEstNordConfirmed = confirmedAny(
    'face_rip_est',
    'face_salone_rip_est',
    'face_salone_rip_est_nord'
  );
  const ripEstSudConfirmed = confirmedAny(
    'face_rip_est',
    'face_salone_rip_est',
    'face_salone_rip_est_sud'
  );
  const ripEstConfirmed = ripEstNordConfirmed || ripEstSudConfirmed;
  if (hasRipDoor) {
    pushWall(
      'wb_rip_est_nord',
      ripEastX,
      ripEastX + tInt,
      ripNorthZ,
      ripDoorStartZ,
      0,
      H,
      ripEstNordConfirmed,
      false
    );
    pushWall(
      'wb_rip_est_architrave',
      ripEastX,
      ripEastX + tInt,
      ripDoorStartZ,
      ripDoorEndZ,
      2.1,
      H,
      confirmedAny('op_porta_ripostiglio'),
      false
    );
    pushWall(
      'wb_rip_est_sud',
      ripEastX,
      ripEastX + tInt,
      ripDoorEndZ,
      saloneSouthWallZ,
      0,
      H,
      ripEstSudConfirmed,
      false
    );
  } else {
    pushWall(
      'wb_rip_est',
      ripEastX,
      ripEastX + tInt,
      ripNorthZ,
      saloneSouthWallZ,
      0,
      H,
      ripEstConfirmed,
      false
    );
  }

  // Cucina Walls (West runs 2.33m from saloneSouthWallZ to cucEndZ, South runs cucWestX..cucEastX)
  pushWall(
    'wb_cucina_ovest',
    cucWestX - tExt,
    cucWestX,
    saloneSouthWallZ + tExt,
    cucEndZ + tExt,
    0,
    H,
    confirmedAny('face_cuc_ovest'),
    true
  );
  pushWall(
    'wb_cucina_sud',
    cucWestX,
    cucEastX,
    cucEndZ,
    cucEndZ + tExt,
    0,
    H,
    confirmedAny('face_cuc_sud'),
    true
  );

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
    isExact: false,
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
    isExact: false,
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
    colorHex: '#c2a586',
    openingNote: 'Arriva al pavimento · cornici 6cm · apertura interna',
    isExact: false,
    compositeGroupId: 'composite_mau_nord',
  });

  // Vetrata Ovest Camera Matrimoniale (scorrevole verso Nord)
  openings.push({
    id: 'op_vetrata_matrimoniale',
    kind: 'vetrata',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Vetrata Camera Matrimoniale',
    cx: r3(matWestX - tExt / 2),
    cz: r3(matVetrataStartZ + matVetrataWidth / 2),
    orientation: 'v',
    widthM: matVetrataWidth,
    heightM: matVetrataHeightM,
    sillM: 0,
    leafThicknessM: 0.055,
    wallThicknessM: tExt,
    corniceSideM: 0.06,
    corniceTopM: 0.06,
    inwardNormalX: 1, // faces East inward into Camera Matrimoniale
    inwardNormalZ: 0,
    hingeAtStart: true,
    doorStyle: 'sliding',
    slideDirection: -1, // scorrevole verso Nord (-Z world = -X local)
    colorHex: '#c2a586',
    openingNote: 'Arriva al pavimento · cornici 6cm · scorrevole verso nord',
    isExact: false,
    compositeGroupId: 'composite_mat_ovest',
  });

  // Vetrata Ovest Camera Roberta (doppia anta ad apertura interna, come Camera Maurizio)
  openings.push({
    id: 'op_vetrata_roberta',
    kind: 'vetrata',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Vetrata Camera Roberta',
    cx: r3(robWestX - tExt / 2),
    cz: r3(robVetrataStartZ + robVetrataWidth / 2),
    orientation: 'v',
    widthM: robVetrataWidth,
    heightM: robVetrataHeightM,
    sillM: 0,
    leafThicknessM: 0.055,
    wallThicknessM: tExt,
    corniceSideM: 0.06,
    corniceTopM: 0.06,
    inwardNormalX: 1, // opens East inward into Camera Roberta
    inwardNormalZ: 0,
    hingeAtStart: true,
    colorHex: '#c2a586',
    openingNote: 'Arriva al pavimento · cornici 6cm · apertura interna',
    isExact: false,
    compositeGroupId: 'composite_rob_ovest',
  });

  // Porta Bagno Principale (scorrevole da Sud a Nord · 80 x 210 cm · cornici 9 cm · parete 13 cm -> 15 cm con cornici)
  const bagnoDoorMidZ = r3(bagnoDoorStartZ + bagnoDoorWidth / 2);
  const bagnoDoorWallMidX = r3(corrEstX(bagnoDoorMidZ) + bagnoCorrWallThick / 2);
  openings.push({
    id: 'op_porta_bagno',
    kind: 'door',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Porta Bagno Principale',
    cx: bagnoDoorWallMidX,
    cz: bagnoDoorMidZ,
    orientation: 'v',
    yawOffsetRad: corrEastWallYawRad,
    widthM: bagnoDoorWidth, // 0.80
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: bagnoCorrWallThick, // 13 cm
    corniceSideM: bagnoDoorCorniceSide, // 9 cm
    corniceTopM: bagnoDoorCorniceSide, // 9 cm
    corniceDepthM: 0.15, // 13 cm muro + 1 cm cornice Corridoio + 1 cm cornice Bagno = 15 cm
    inwardNormalX: 1, // faces East into Bagno Principale
    inwardNormalZ: 0,
    hingeAtStart: false,
    doorStyle: 'sliding',
    slideDirection: -1, // slides South -> North into pocket wall
    colorHex: '#f8fafc',
    openingNote:
      'Scorrevole da Sud a Nord · cornici 9cm · 21.5cm fino a doccia (30.5cm a filo porta) · 3cm da parete sud (12cm a filo porta)',
    isExact: false,
    compositeGroupId: 'composite_bagno_ovest',
  });

  openings.push({
    id: 'op_porta_bagno_corr',
    kind: 'door',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Porta Bagno Principale (lato Corridoio)',
    cx: bagnoDoorWallMidX,
    cz: bagnoDoorMidZ,
    orientation: 'v',
    yawOffsetRad: corrEastWallYawRad,
    widthM: bagnoDoorWidth, // 0.80
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: bagnoCorrWallThick, // 13 cm
    corniceSideM: bagnoDoorCorniceSide, // 9 cm
    corniceTopM: bagnoDoorCorniceSide, // 9 cm
    corniceDepthM: 0.15,
    inwardNormalX: -1, // faces West into Corridoio
    inwardNormalZ: 0,
    hingeAtStart: false,
    doorStyle: 'sliding',
    slideDirection: -1,
    colorHex: '#f8fafc',
    openingNote: 'Scorrevole da Sud a Nord',
    isExact: false,
    compositeGroupId: 'composite_corr_est',
    skipPhysicalMesh: true,
  });

  // Finestra Est Bagno Principale (telaio rovere + tenda a vetro bianca · cerniera Sud, maniglia Nord)
  const bagnoWinMidZ = r3((bagnoWinStartZ + bagnoWinEndZ) / 2);
  const bagnoWinInnerX = eastWingBagniXAt(bagnoWinMidZ);
  openings.push({
    id: 'op_finestra_bagno_principale',
    kind: 'window',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Finestra Bagno Principale',
    cx: r3((bagnoWinInnerX + eastWingOuterX) / 2),
    cz: bagnoWinMidZ,
    orientation: 'v',
    yawOffsetRad: bagniEastYawRad,
    widthM: bagnoWinWidthM,
    heightM: bagnoWinHeightM,
    sillM: bagnoWinSillM,
    leafThicknessM: 0.02,
    wallThicknessM: r3(eastWingOuterX - bagnoWinInnerX),
    corniceSideM: bagnoWinOuterFrameM,
    corniceTopM: bagnoWinOuterFrameM,
    inwardNormalX: -1,
    inwardNormalZ: 0,
    hingeAtStart: false,
    doorStyle: 'hinged',
    colorHex: '#c2a586',
    openingNote: 'Legno rovere · tenda a vetro bianca · apertura interna',
    isExact: false,
    compositeGroupId: 'composite_bagno_est',
  });

  // Porta Bagno Ospiti (59 cm South of Porta Bagno Principale; scorrevole da Nord a Sud · 70 x 210 cm · cornici 9 cm · parete 13 cm -> 15 cm)
  const ospitiDoorMidZ = r3(ospitiDoorStartZ + ospitiDoorWidth / 2);
  const ospitiDoorWallMidX = r3(corrEstX(ospitiDoorMidZ) + bagnoCorrWallThick / 2);
  openings.push({
    id: 'op_porta_ospiti',
    kind: 'door',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Porta Bagno Ospiti',
    cx: ospitiDoorWallMidX,
    cz: ospitiDoorMidZ,
    orientation: 'v',
    yawOffsetRad: corrEastWallYawRad,
    widthM: ospitiDoorWidth, // 0.70
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: bagnoCorrWallThick, // 13 cm
    corniceSideM: ospitiDoorCorniceSide, // 9 cm
    corniceTopM: ospitiDoorCorniceSide, // 9 cm
    corniceDepthM: 0.15,
    inwardNormalX: 1, // faces East into Bagno Ospiti
    inwardNormalZ: 0,
    hingeAtStart: false,
    doorStyle: 'sliding',
    slideDirection: 1, // slides North -> South (+Z world = +X local)
    colorHex: '#f8fafc',
    openingNote: 'Scorrevole da Nord a Sud',
    isExact: false,
    compositeGroupId: 'composite_ospiti_ovest',
  });

  openings.push({
    id: 'op_porta_ospiti_corr',
    kind: 'door',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Porta Bagno Ospiti (lato Corridoio)',
    cx: ospitiDoorWallMidX,
    cz: ospitiDoorMidZ,
    orientation: 'v',
    yawOffsetRad: corrEastWallYawRad,
    widthM: ospitiDoorWidth, // 0.70
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: bagnoCorrWallThick, // 13 cm
    corniceSideM: ospitiDoorCorniceSide, // 9 cm
    corniceTopM: ospitiDoorCorniceSide, // 9 cm
    corniceDepthM: 0.15,
    inwardNormalX: -1, // faces West into Corridoio
    inwardNormalZ: 0,
    hingeAtStart: false,
    doorStyle: 'sliding',
    slideDirection: 1, // slides North -> South
    colorHex: '#f8fafc',
    openingNote: 'Scorrevole da Nord a Sud',
    isExact: false,
    compositeGroupId: 'composite_corr_est',
    skipPhysicalMesh: true,
  });

  // Finestra Est Bagno Ospiti (0,5 cm da nord · 14 cm bordo marroncino + vetro + 14 cm bordo marroncino · 13 cm muro fino a doccia 65 cm)
  const ospitiWinMidZ = r3((ospitiWinStartZ + ospitiWinEndZ) / 2);
  const ospitiWinInnerX = ospitiEastXAt(ospitiWinMidZ);
  openings.push({
    id: 'op_finestra_bagno_ospiti',
    kind: 'window',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Finestra Bagno Ospiti',
    cx: r3((ospitiWinInnerX + eastWingOuterX) / 2),
    cz: ospitiWinMidZ,
    orientation: 'v',
    yawOffsetRad: ospitiEastYawRad,
    widthM: ospitiWinWidthM,
    heightM: ospitiWinHeightM,
    sillM: ospitiWinSillM,
    leafThicknessM: 0.02,
    wallThicknessM: r3(eastWingOuterX - ospitiWinInnerX),
    corniceSideM: 0.14,
    corniceTopM: 0.12,
    inwardNormalX: -1,
    inwardNormalZ: 0,
    hingeAtStart: true,
    doorStyle: 'hinged',
    colorHex: '#c2a586',
    openingNote:
      `Bordo marroncino 14cm + vetro + 14cm · 0.5cm da parete nord · ${formatMappaMeasurement(ospitiEstMidWallLenM)} da doccia 65 × 85.5cm · apertura interna`,
    isExact: false,
    compositeGroupId: 'composite_ospiti_est',
  });

  // Porta Corridoio (scorrevole da Est a Ovest · 80 x 210 cm · cornici 9 cm · spessore 13 cm -> 15 cm con cornici)
  const corrDoorMidX = r3(corrDoorSpallaW + corrDoorWidth / 2);
  const corrDoorMidZ = r3(corrEndZ + corrSouthWallThick / 2);
  openings.push({
    id: 'op_porta_corridoio',
    kind: 'door',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Porta Corridoio',
    cx: corrDoorMidX,
    cz: corrDoorMidZ,
    orientation: 'h',
    widthM: corrDoorWidth, // 0.80
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: corrSouthWallThick, // 13 cm
    corniceSideM: 0.09, // 9 cm
    corniceTopM: 0.09, // 9 cm
    corniceDepthM: 0.15, // 15 cm con cornici
    inwardNormalX: 0,
    inwardNormalZ: -1, // faces North into Corridoio
    hingeAtStart: false,
    doorStyle: 'sliding',
    slideDirection: -1, // slides East -> West (-X) into pocket wall
    colorHex: '#f8fafc',
    openingNote: 'Scorrevole da Est a Ovest',
    isExact: false,
    compositeGroupId: 'composite_corr_sud',
  });

  openings.push({
    id: 'op_porta_corridoio_salone',
    kind: 'door',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Porta Corridoio (lato Salone)',
    cx: corrDoorMidX,
    cz: corrDoorMidZ,
    orientation: 'h',
    widthM: corrDoorWidth, // 0.80
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: corrSouthWallThick, // 13 cm
    corniceSideM: 0.09, // 9 cm
    corniceTopM: 0.09, // 9 cm
    corniceDepthM: 0.15, // 15 cm con cornici
    inwardNormalX: 0,
    inwardNormalZ: 1, // faces South into Salone
    hingeAtStart: false,
    doorStyle: 'sliding',
    slideDirection: -1, // slides East -> West (-X)
    colorHex: '#f8fafc',
    openingNote: 'Scorrevole da Est a Ovest',
    isExact: false,
    compositeGroupId: 'composite_salone_nord',
    skipPhysicalMesh: true,
  });

  // Porta Matrimoniale (a battente verso sud · 81 x 210 cm · cornici 9 cm · spalla nord 18 cm dalla porta Maurizio)
  const matDoorMidZ = r3(matDoorStartZ + matDoorWidth / 2);
  const matDoorMidX = r3(matEastX / 2);
  openings.push({
    id: 'op_porta_matrimoniale',
    kind: 'door',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Porta Camera Matrimoniale',
    cx: matDoorMidX,
    cz: matDoorMidZ,
    orientation: 'v',
    widthM: matDoorWidth, // 0.81
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: tInt,
    corniceSideM: matDoorCornice, // 9 cm
    corniceTopM: matDoorCornice, // 9 cm
    inwardNormalX: -1, // opens West inward into Camera Matrimoniale
    inwardNormalZ: 0,
    hingeAtStart: false, // hinged at South jamb (z = matDoorEndZ) so leaf swings toward South
    doorStyle: 'hinged',
    colorHex: '#f8fafc',
    openingNote: 'A battente · si apre verso sud · cornici 9cm',
    isExact: false,
    compositeGroupId: 'composite_mat_est',
  });

  openings.push({
    id: 'op_porta_matrimoniale_corr',
    kind: 'door',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Porta Matrimoniale (lato Ovest)',
    cx: matDoorMidX,
    cz: matDoorMidZ,
    orientation: 'v',
    widthM: matDoorWidth, // 0.81
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: tInt,
    corniceSideM: matDoorCornice, // 9 cm
    corniceTopM: matDoorCornice, // 9 cm
    inwardNormalX: 1, // faces East into Corridoio
    inwardNormalZ: 0,
    hingeAtStart: false,
    doorStyle: 'hinged',
    colorHex: '#f8fafc',
    openingNote: 'A battente · si apre verso sud in Matrimoniale',
    isExact: false,
    compositeGroupId: 'composite_corr_ovest',
    skipPhysicalMesh: true,
  });

  // Porta Camera Roberta (93 cm sud da Porta Matrimoniale, cornici 9 cm incluse · 81 x 210 cm · cornici 9 cm)
  const robDoorMidZ = r3(robDoorStartZ + robDoorWidth / 2);
  const robDoorMidX = r3(matEastX / 2);
  openings.push({
    id: 'op_porta_roberta',
    kind: 'door',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Porta Camera Roberta',
    cx: robDoorMidX,
    cz: robDoorMidZ,
    orientation: 'v',
    widthM: robDoorWidth, // 0.81
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: tInt,
    corniceSideM: robDoorCornice, // 9 cm
    corniceTopM: robDoorCornice, // 9 cm
    inwardNormalX: -1, // opens West inward into Camera Roberta
    inwardNormalZ: 0,
    hingeAtStart: true, // hinged at North jamb (z = robDoorStartZ)
    doorStyle: 'hinged',
    colorHex: '#f8fafc',
    openingNote: 'A battente · cornici 9cm',
    isExact: false,
    compositeGroupId: 'composite_rob_est',
  });

  openings.push({
    id: 'op_porta_roberta_corr',
    kind: 'door',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Porta Camera Roberta (lato Ovest)',
    cx: robDoorMidX,
    cz: robDoorMidZ,
    orientation: 'v',
    widthM: robDoorWidth, // 0.81
    heightM: 2.1,
    sillM: 0,
    leafThicknessM: 0.045, // 4.5 cm
    wallThicknessM: tInt,
    corniceSideM: robDoorCornice, // 9 cm
    corniceTopM: robDoorCornice, // 9 cm
    inwardNormalX: 1, // faces East into Corridoio
    inwardNormalZ: 0,
    hingeAtStart: true,
    doorStyle: 'hinged',
    colorHex: '#f8fafc',
    openingNote: 'A battente · si apre in Camera Roberta · cornici 9cm',
    isExact: false,
    compositeGroupId: 'composite_corr_ovest',
    skipPhysicalMesh: true,
  });

  // Vetrata Est Salone (120 cm sud da parete nord-est · 213.5 cm tot.: 5+5+10.5 / vetro 80.5 / 11 / vetro 81.5 / 12+8 cm)
  openings.push({
    id: 'op_vetrata_salone',
    kind: 'vetrata',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Vetrata Est Salone',
    cx: r3(saloneEastX + tExt / 2),
    cz: r3(saloneVetrataStartZ + saloneVetrataWidthM / 2),
    orientation: 'v',
    widthM: saloneVetrataWidthM, // 2.135
    heightM: 2.4,
    sillM: 0,
    leafThicknessM: 0.055,
    wallThicknessM: tExt,
    corniceSideM: saloneVetrataOuterNorthM, // 5 cm (Nord) / 8 cm (Sud)
    corniceTopM: 0.08,
    inwardNormalX: -1, // faces West inward into Salone
    inwardNormalZ: 0,
    hingeAtStart: true,
    doorStyle: 'sliding',
    slideDirection: 1, // scorrevole da Nord a Sud (+Z world = +X local)
    vetrataSpec: {
      outerStartM: saloneVetrataOuterNorthM,
      innerStartM: saloneVetrataInnerNorthM,
      stileStartM: saloneVetrataStileNorthM,
      pane1WidthM: saloneVetrataGlass1M,
      centerMullionM: saloneVetrataCenterMullionM,
      pane2WidthM: saloneVetrataGlass2M,
      stileEndM: saloneVetrataStileSouthM,
      outerEndM: saloneVetrataOuterSouthM,
    },
    colorHex: '#c2a586',
    openingNote:
      'Scorrevole da Nord a Sud · bordi beige/marroncino · vetri 80.5 e 81.5cm',
    isExact: false,
    compositeGroupId: 'composite_salone_est',
  });

  if (hasSaloneOvestVetrata) {
    openings.push({
      id: 'op_vetrata_salone_ovest',
      kind: 'vetrata',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Vetrata Ovest Salone',
      cx: r3(saloneWestX - tExt / 2),
      cz: r3(saloneOvestVetrataStartZ + saloneOvestVetrataWidthM / 2),
      orientation: 'v',
      widthM: saloneOvestVetrataWidthM, // 2.530 m
      heightM: 2.4,
      sillM: 0,
      leafThicknessM: 0.055,
      wallThicknessM: tExt,
      corniceSideM: saloneOvestVetrataOuterNorthM,
      corniceTopM: 0.08,
      inwardNormalX: 1, // faces East inward into Salone
      inwardNormalZ: 0,
      hingeAtStart: true,
      doorStyle: 'sliding',
      slideDirection: -1,
      vetrataSpec: {
        outerStartM: saloneOvestVetrataOuterNorthM,
        innerStartM: 0,
        stileStartM: saloneOvestVetrataStileNorthM,
        pane1WidthM: saloneOvestVetrataGlass1M,
        centerMullionM: saloneOvestVetrataCenterMullionM,
        pane2WidthM: saloneOvestVetrataGlass2M,
        stileEndM: saloneOvestVetrataStileSouthM,
        outerEndM: saloneOvestVetrataOuterSouthM,
      },
      colorHex: '#c2a586',
      openingNote:
        'Scorrevole 2 ante · bordini marroncini 20 + 11 + 20cm, vetri 101 + 101cm (cornici da dettagliare)',
      isExact: false,
      compositeGroupId: 'composite_salone_ovest',
    });
  }

  if (hasIngressoDoor) {
    openings.push({
      id: 'op_porta_ingresso',
      kind: 'door',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Porta d’ingresso blindata',
      cx: r3((ingrDoorX1 + ingrDoorX2) / 2),
      cz: r3(saloneSouthWallZ + tExt / 2),
      orientation: 'h',
      widthM: ingrDoorWidthM,
      heightM: 2.12,
      sillM: 0,
      leafThicknessM: 0.06,
      wallThicknessM: tExt,
      corniceSideM: ingrDoorCorniceSideM,
      corniceTopM: ingrDoorCorniceSideM,
      inwardNormalX: 0,
      inwardNormalZ: -1, // faces North inward into Salone
      hingeAtStart: true, // cerniere lato Ovest verso Ripostiglio, si apre verso il ripostiglio
      doorStyle: 'hinged',
      colorHex: '#f8fafc',
      corniceColorHex: '#64748b',
      defaultClosed: true,
      openingNote:
        'Porta blindata bianca · cornici grigie 3.5cm · cerniere verso ripostiglio, videocitofono a sinistra',
      isExact: false,
      compositeGroupId: 'composite_salone_sud',
    });
  }

  if (hasRipDoor) {
    openings.push({
      id: 'op_porta_ripostiglio',
      kind: 'door',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Porta Ripostiglio',
      cx: r3(ripEastX + tInt / 2),
      cz: r3((ripDoorStartZ + ripDoorEndZ) / 2),
      orientation: 'v',
      widthM: ripDoorWidthM,
      heightM: 2.1,
      sillM: 0,
      leafThicknessM: 0.045,
      wallThicknessM: tInt,
      corniceSideM: ripDoorCorniceSideM,
      corniceTopM: ripDoorCorniceTopM,
      inwardNormalX: 1, // faces East toward entrance hall
      inwardNormalZ: 0,
      hingeAtStart: true, // cerniere a Nord (ripDoorStartZ): si apre verso Nord
      doorStyle: 'hinged',
      colorHex: '#f8fafc',
      defaultClosed: true,
      openingNote:
        'Porta bianca ripostiglio · anta 81.5cm (vano 82.5cm con cardini) · cornici 8.5cm / sopra 9cm (99.5cm tot.) · 2cm da sud, 10cm da nord',
      isExact: false,
      compositeGroupId: 'composite_salone_rip_est',
    });
  }

  for (const op of openings) {
    op.isExact = op.isExact || confirmedIdSet.has(op.id);
  }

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
    isExact: false,
    parentWallTotalM: mNorthTotal,
    parentWallDescription: 'Parete Nord completa (150.5cm + Vetrata 141.5cm + 68.5cm)',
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
    isExact: false,
    parentWallTotalM: mNorthTotal,
    parentWallDescription: 'Parete Nord completa (150.5cm + Vetrata 141.5cm + 68.5cm)',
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
    x2: mSouthEastX,
    z2: mSouthZ,
    nx: mEastWallNx,
    nz: mEastWallNz,
    heightM: H,
    thicknessM: mauEastAvgThickM,
    isExact: false,
    editableThicknessKey: 'exteriorWallThicknessM',
    isDeduced: true,
    compositeGroupId: 'composite_mau_est',
  });
  pushFace({
    id: 'face_mau_sud',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Parete Sud (confine Bagno Princ.)',
    wallKind: 'interior',
    x1: mSouthEastX,
    z1: mSouthZ,
    x2: mDoorWallTotal,
    z2: mSouthZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: mauBagnoWallThickM,
    isExact: false,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_mau_sud',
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
    isExact: false,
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
    x2: mauDoorCorniceEastEdgeX,
    z2: mDoorZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    parentWallTotalM: mDoorWallTotal,
    parentWallDescription: `Ovest → Est: ${formatMappaMeasurement(mauDoorBareWestLenM)} muro + ${formatMappaMeasurement(mauDoorWestCorniceLenM)} cornice + Porta ${formatMappaMeasurement(mDoorWidth)} + ${formatMappaMeasurement(mauDoorEastCorniceLenM)} cornice + ${formatMappaMeasurement(mauDoorBareEastLenM)} muro (tot. ${formatMappaMeasurement(mDoorWallTotal)})`,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_mau_porta',
  });
  pushFace({
    id: 'face_mau_spalla_ovest',
    roomId: 'camera_maurizio',
    roomName: 'Camera Maurizio',
    label: 'Spalla Ovest porta',
    wallKind: 'interior',
    x1: mauDoorCorniceWestEdgeX,
    z1: mDoorZ,
    x2: 0,
    z2: mDoorZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    parentWallTotalM: mDoorWallTotal,
    parentWallDescription: `Ovest → Est: ${formatMappaMeasurement(mauDoorBareWestLenM)} muro + ${formatMappaMeasurement(mauDoorWestCorniceLenM)} cornice + Porta ${formatMappaMeasurement(mDoorWidth)} + ${formatMappaMeasurement(mauDoorEastCorniceLenM)} cornice + ${formatMappaMeasurement(mauDoorBareEastLenM)} muro (tot. ${formatMappaMeasurement(mDoorWallTotal)})`,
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
    isExact: false,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: mauDeskOrientation === 'ovest' ? 'composite_mau_ovest' : undefined,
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
    compositeGroupId: 'composite_mat_nord',
  });
  pushFace({
    id: 'face_mat_est_nord',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Est Matrimoniale (tratto nord · fino a cornice)',
    wallKind: 'interior',
    x1: matEastX,
    z1: 0,
    x2: matEastX,
    z2: matEstNorthCorniceEdgeZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    parentWallTotalM: matEndZ,
    parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(matComoFromNorthM)} + Comò ${formatMappaMeasurement(matComoWidthM)} + ${formatMappaMeasurement(matEstSpazioDopoComoM)} + cornice ${formatMappaMeasurement(matEstNorthCorniceLenM)} + Porta ${formatMappaMeasurement(matDoorWidth)} + cornice ${formatMappaMeasurement(matEstSouthCorniceLenM)}${matEstBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(matEstBareSouthLenM)}` : ''} (tot. ${formatMappaMeasurement(matEndZ)})`,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_mat_est',
  });
  if (matEndZ > matEstSouthCorniceEdgeZ + 0.005) {
    pushFace({
      id: 'face_mat_est_sud',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Parete Est Matrimoniale (tratto sud oltre cornice)',
      wallKind: 'interior',
      x1: matEastX,
      z1: matEstSouthCorniceEdgeZ,
      x2: matEastX,
      z2: matEndZ,
      nx: -1,
      nz: 0,
      heightM: H,
      thicknessM: tInt,
      isExact: false,
      parentWallTotalM: matEndZ,
      parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(matComoFromNorthM)} + Comò ${formatMappaMeasurement(matComoWidthM)} + ${formatMappaMeasurement(matEstSpazioDopoComoM)} + cornice ${formatMappaMeasurement(matEstNorthCorniceLenM)} + Porta ${formatMappaMeasurement(matDoorWidth)} + cornice ${formatMappaMeasurement(matEstSouthCorniceLenM)} + ${formatMappaMeasurement(matEstBareSouthLenM)} (tot. ${formatMappaMeasurement(matEndZ)})`,
      editableParamKey: 'matrimonialeLenM',
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_mat_est',
    });
  }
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
    compositeGroupId: 'composite_mat_sud',
  });
  pushFace({
    id: 'face_mat_ovest_nord',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Ovest Matrimoniale (tratto nord vetrata)',
    wallKind: 'exterior',
    x1: matWestX,
    z1: matVetrataStartZ,
    x2: matWestX,
    z2: 0,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: matOvestWallConfirmed,
    parentWallTotalM: matEndZ,
    parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(matVetrataNorthWallM)} + Vetrata ${formatMappaMeasurement(matVetrataWidth)} + ${formatMappaMeasurement(matVetrataSouthWallM)}`,
    editableParamKey: 'matrimonialeLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_mat_ovest',
  });
  pushFace({
    id: 'face_mat_ovest_sud',
    roomId: 'camera_matrimoniale',
    roomName: 'Camera Matrimoniale',
    label: 'Parete Ovest Matrimoniale (tratto sud vetrata)',
    wallKind: 'exterior',
    x1: matWestX,
    z1: matEndZ,
    x2: matWestX,
    z2: matVetrataEndZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: matOvestWallConfirmed,
    parentWallTotalM: matEndZ,
    parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(matVetrataNorthWallM)} + Vetrata ${formatMappaMeasurement(matVetrataWidth)} + ${formatMappaMeasurement(matVetrataSouthWallM)}`,
    editableParamKey: 'matrimonialeLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_mat_ovest',
  });

  // --- Corridoio (Transparent side walls + South side of Maurizio door wall) ---
  if (corrNorthBareWestLenM >= 0.0005) {
    pushFace({
      id: 'face_corr_spalla_ovest',
      roomId: 'corridoio',
      roomName: 'Corridoio',
      label: 'Spalla Ovest porta (muro fino a cornice)',
      wallKind: 'interior',
      x1: 0,
      z1: corrStartZ,
      x2: corrNorthCorniceWestEdgeX,
      z2: corrStartZ,
      nx: 0,
      nz: 1,
      heightM: H,
      thicknessM: tInt,
      isExact: false,
      parentWallTotalM: corrRecessEastX,
      parentWallDescription: `Ovest → Est: ${formatMappaMeasurement(corrNorthBareWestLenM)} muro + ${formatMappaMeasurement(corrNorthWestCorniceLenM)} cornice + Porta ${formatMappaMeasurement(mDoorWidth)} + ${formatMappaMeasurement(corrNorthEastCorniceLenM)} cornice${corrNorthBareEastLenM >= 0.0005 ? ` + ${formatMappaMeasurement(corrNorthBareEastLenM)} muro` : ''} (tot. ${formatMappaMeasurement(corrRecessEastX)})`,
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_corr_porta',
    });
  }
  if (corrNorthBareEastLenM >= 0.0005) {
    pushFace({
      id: 'face_corr_spalla_est',
      roomId: 'corridoio',
      roomName: 'Corridoio',
      label: 'Spalla Est porta (muro oltre cornice)',
      wallKind: 'interior',
      x1: corrNorthCorniceEastEdgeX,
      z1: corrStartZ,
      x2: corrRecessEastX,
      z2: corrStartZ,
      nx: 0,
      nz: 1,
      heightM: H,
      thicknessM: tInt,
      isExact: false,
      parentWallTotalM: corrRecessEastX,
      parentWallDescription: `Ovest → Est: ${formatMappaMeasurement(corrNorthBareWestLenM)} muro + ${formatMappaMeasurement(corrNorthWestCorniceLenM)} cornice + Porta ${formatMappaMeasurement(mDoorWidth)} + ${formatMappaMeasurement(corrNorthEastCorniceLenM)} cornice + ${formatMappaMeasurement(corrNorthBareEastLenM)} muro (tot. ${formatMappaMeasurement(corrRecessEastX)})`,
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_corr_porta',
    });
  }
  pushFace({
    id: 'face_corr_est_nord',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Est (fino a cornice Bagno Princ.)',
    wallKind: 'interior',
    x1: corrRecessEastX,
    z1: corrStartZ,
    x2: corrEstX(corrBagnoDoorNorthCorniceEdgeZ),
    z2: corrBagnoDoorNorthCorniceEdgeZ,
    nx: corrEastWallCorrNx,
    nz: corrEastWallCorrNz,
    heightM: H,
    thicknessM: bagnoCorrWallThick,
    isExact: false,
    parentWallTotalM: corrExactLenM,
    parentWallDescription: `Parete Est Corridoio (${formatMappaMeasurement(corrEstBareNorthLenM)} + 9 + 80 + 9 + ${formatMappaMeasurement(corrEstBareCenterLenM)} + 9 + 70 + 9 + ${formatMappaMeasurement(corrEstBareSouthLenM)})`,
    compositeGroupId: 'composite_corr_est',
  });
  pushFace({
    id: 'face_corr_est_centro',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Est (tra le due porte bagno, cornici escluse)',
    wallKind: 'interior',
    x1: corrEstX(corrBagnoDoorSouthCorniceEdgeZ),
    z1: corrBagnoDoorSouthCorniceEdgeZ,
    x2: corrEstX(corrOspitiDoorNorthCorniceEdgeZ),
    z2: corrOspitiDoorNorthCorniceEdgeZ,
    nx: corrEastWallCorrNx,
    nz: corrEastWallCorrNz,
    heightM: H,
    thicknessM: bagnoCorrWallThick,
    isExact: false,
    parentWallTotalM: corrExactLenM,
    parentWallDescription: `Parete Est Corridoio (${formatMappaMeasurement(corrEstBareNorthLenM)} + 9 + 80 + 9 + ${formatMappaMeasurement(corrEstBareCenterLenM)} + 9 + 70 + 9 + ${formatMappaMeasurement(corrEstBareSouthLenM)})`,
    compositeGroupId: 'composite_corr_est',
  });
  pushFace({
    id: 'face_corr_est_sud',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Est Sud (oltre cornice Bagno Ospiti)',
    wallKind: 'interior',
    x1: corrEstX(corrOspitiDoorSouthCorniceEdgeZ),
    z1: corrOspitiDoorSouthCorniceEdgeZ,
    x2: corrSouthEastX,
    z2: corrEndZ,
    nx: corrEastWallCorrNx,
    nz: corrEastWallCorrNz,
    heightM: H,
    thicknessM: bagnoCorrWallThick,
    isExact: false,
    parentWallTotalM: corrExactLenM,
    parentWallDescription: `Parete Est Corridoio (${formatMappaMeasurement(corrEstBareNorthLenM)} + 9 + 80 + 9 + ${formatMappaMeasurement(corrEstBareCenterLenM)} + 9 + 70 + 9 + ${formatMappaMeasurement(corrEstBareSouthLenM)})`,
    compositeGroupId: 'composite_corr_est',
  });
  if (corrSudBareWestLenM >= 0.0005) {
    pushFace({
      id: 'face_corr_sud_spalla_o',
      roomId: 'corridoio',
      roomName: 'Corridoio',
      label: 'Spalla Ovest porta corridoio (muro fino a cornice)',
      wallKind: 'interior',
      x1: corrSudCorniceWestEdgeX,
      z1: corrEndZ,
      x2: 0,
      z2: corrEndZ,
      nx: 0,
      nz: -1,
      heightM: H,
      thicknessM: corrSouthWallThick,
      isExact: false,
      parentWallTotalM: corrSouthEastX,
      parentWallDescription: `Parete Sud Corridoio (${formatMappaMeasurement(corrSudBareWestLenM)} + 9 + 80 + 9${corrSudBareEastLenM >= 0.0005 ? ` + ${formatMappaMeasurement(corrSudBareEastLenM)}` : ''} = ${formatMappaMeasurement(corrSouthEastX)})`,
      compositeGroupId: 'composite_corr_sud',
    });
  }
  if (corrSudBareEastLenM >= 0.0005) {
    pushFace({
      id: 'face_corr_sud_spalla_e',
      roomId: 'corridoio',
      roomName: 'Corridoio',
      label: 'Spalla Est porta corridoio (muro oltre cornice)',
      wallKind: 'interior',
      x1: corrSouthEastX,
      z1: corrEndZ,
      x2: corrSudCorniceEastEdgeX,
      z2: corrEndZ,
      nx: 0,
      nz: -1,
      heightM: H,
      thicknessM: corrSouthWallThick,
      isExact: false,
      parentWallTotalM: corrSouthEastX,
      parentWallDescription: `Parete Sud Corridoio (9 + 80 + 9 + ${formatMappaMeasurement(corrSudBareEastLenM)} = ${formatMappaMeasurement(corrSouthEastX)})`,
      compositeGroupId: 'composite_corr_sud',
    });
  }
  pushFace({
    id: 'face_corr_ovest_nord',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Spalla Nord porta Matrimoniale (fino a cornice)',
    wallKind: 'interior',
    x1: 0,
    z1: matDoorNorthCorniceEdgeZ,
    x2: 0,
    z2: corrStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    parentWallTotalM: corrExactLenM,
    parentWallDescription: `Parete Ovest Corridoio (${formatMappaMeasurement(corrOvestBareNorthLenM)} + 9 + 81 + 9 + ${formatMappaMeasurement(corrOvestBareCenterLenM)} + 9 + 81 + 9 + ${formatMappaMeasurement(corrOvestBareSouthLenM)})`,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_corr_ovest',
  });
  pushFace({
    id: 'face_corr_ovest_centro',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Ovest (tra porta Matrimoniale e porta Roberta, cornici escluse)',
    wallKind: 'interior',
    x1: 0,
    z1: corrRobDoorNorthCorniceEdgeZ,
    x2: 0,
    z2: matDoorSouthCorniceEdgeZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    parentWallTotalM: corrExactLenM,
    parentWallDescription: `Parete Ovest Corridoio (${formatMappaMeasurement(corrOvestBareNorthLenM)} + 9 + 81 + 9 + ${formatMappaMeasurement(corrOvestBareCenterLenM)} + 9 + 81 + 9 + ${formatMappaMeasurement(corrOvestBareSouthLenM)})`,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_corr_ovest',
  });
  pushFace({
    id: 'face_corr_ovest_sud',
    roomId: 'corridoio',
    roomName: 'Corridoio',
    label: 'Parete Ovest Corridoio (oltre cornice porta Roberta)',
    wallKind: 'interior',
    x1: 0,
    z1: corrEndZ,
    x2: 0,
    z2: corrRobDoorSouthCorniceEdgeZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    isDeduced: true,
    parentWallTotalM: corrExactLenM,
    parentWallDescription: `Parete Ovest Corridoio (${formatMappaMeasurement(corrOvestBareNorthLenM)} + 9 + 81 + 9 + ${formatMappaMeasurement(corrOvestBareCenterLenM)} + 9 + 81 + 9 + ${formatMappaMeasurement(corrOvestBareSouthLenM)})`,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_corr_ovest',
  });

  // --- Bagno Principale (Transparent Estimated) ---
  pushFace({
    id: 'face_bagno_nord',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Nord Bagno Principale',
    wallKind: 'interior',
    x1: bagnoWestXAt(bagnoStartZ),
    z1: bagnoStartZ,
    x2: bagnoEastNorthX,
    z2: bagnoStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: mauBagnoWallThickM,
    isExact: false,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_bagno_nord',
  });
  pushFace({
    id: 'face_bagno_est',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Est Bagno Principale',
    wallKind: 'exterior',
    x1: bagnoEastNorthX,
    z1: bagnoStartZ,
    x2: bagnoEastSouthX,
    z2: bagnoEndZ,
    nx: bagniEastNx,
    nz: bagniEastNz,
    heightM: H,
    thicknessM: bagnoEastAvgThickM,
    isExact: false,
    editableParamKey: 'bagnoPrincipaleLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_bagno_est',
  });
  pushFace({
    id: 'face_bagno_sud',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Sud (confine Bagno Ospiti)',
    wallKind: 'interior',
    x1: bagnoEastSouthX,
    z1: bagnoEndZ,
    x2: bagnoWestXAt(bagnoEndZ),
    z2: bagnoEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: bagniDivThickM,
    isExact: false,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_bagno_sud',
  });
  pushFace({
    id: 'face_bagno_ovest_nord',
    roomId: 'bagno_principale',
    roomName: 'Bagno Principale',
    label: 'Parete Ovest (tratto nord · fino a cornice)',
    wallKind: 'interior',
    x1: bagnoWestXAt(bagnoDoorNorthCorniceEdgeZ),
    z1: bagnoDoorNorthCorniceEdgeZ,
    x2: bagnoWestXAt(bagnoStartZ),
    z2: bagnoStartZ,
    nx: corrEastWallBagnoNx,
    nz: corrEastWallBagnoNz,
    heightM: H,
    thicknessM: bagnoCorrWallThick,
    isExact: false,
    parentWallTotalM: bagnoOvestWallLenM,
    parentWallDescription:
      `Nord → Sud: Doccia ${formatMappaMeasurement(bpShowerD)} + ${formatMappaMeasurement(bagnoWestBareNorthLenM)} muro + ${formatMappaMeasurement(bagnoWestNorthCorniceLenM)} cornice + Porta 80cm + ${formatMappaMeasurement(bagnoWestSouthCorniceLenM)} cornice${bagnoWestBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoWestBareSouthLenM)} muro` : ''} (tot. ${formatMappaMeasurement(bagnoOvestWallLenM)})`,
    compositeGroupId: 'composite_bagno_ovest',
  });
  if (bagnoEndZ > bagnoDoorSouthCorniceEdgeZ + 0.005) {
    pushFace({
      id: 'face_bagno_ovest_sud',
      roomId: 'bagno_principale',
      roomName: 'Bagno Principale',
      label: 'Parete Ovest (tratto sud oltre cornice)',
      wallKind: 'interior',
      x1: bagnoWestXAt(bagnoEndZ),
      z1: bagnoEndZ,
      x2: bagnoWestXAt(bagnoDoorSouthCorniceEdgeZ),
      z2: bagnoDoorSouthCorniceEdgeZ,
      nx: corrEastWallBagnoNx,
      nz: corrEastWallBagnoNz,
      heightM: H,
      thicknessM: bagnoCorrWallThick,
      isExact: false,
      parentWallTotalM: bagnoOvestWallLenM,
      parentWallDescription:
        `Nord → Sud: Doccia ${formatMappaMeasurement(bpShowerD)} + ${formatMappaMeasurement(bagnoWestBareNorthLenM)} muro + ${formatMappaMeasurement(bagnoWestNorthCorniceLenM)} cornice + Porta 80cm + ${formatMappaMeasurement(bagnoWestSouthCorniceLenM)} cornice + ${formatMappaMeasurement(bagnoWestBareSouthLenM)} muro (tot. ${formatMappaMeasurement(bagnoOvestWallLenM)})`,
      editableParamKey: 'bagnoPrincipaleLenM',
      compositeGroupId: 'composite_bagno_ovest',
    });
  }

  // --- Bagno Ospiti (Transparent Estimated) ---
  pushFace({
    id: 'face_ospiti_nord',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Nord Bagno Ospiti',
    wallKind: 'interior',
    x1: bagnoWestXAt(ospitiStartZ),
    z1: ospitiStartZ,
    x2: ospitiEastNorthX,
    z2: ospitiStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: bagniDivThickM,
    isExact: false,
    parentWallTotalM: ospitiNorthTotalM,
    parentWallDescription:
      'Ovest → Est: 27cm + Lavabo 86cm + 21cm + Bidet 37cm + 21cm + WC 37cm + 21cm (tot. 250cm)',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_ospiti_nord',
  });
  pushFace({
    id: 'face_ospiti_est',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Est Bagno Ospiti',
    wallKind: 'exterior',
    x1: ospitiEastNorthX,
    z1: ospitiStartZ,
    x2: ospitiEastSouthX,
    z2: ospitiEndZ,
    nx: ospitiEastNx,
    nz: ospitiEastNz,
    heightM: H,
    thicknessM: ospitiEastAvgThickM,
    isExact: false,
    parentWallTotalM: ospitiEstWallLenM,
    parentWallDescription:
      `Nord → Sud: 0.5cm + Finestra ${formatMappaMeasurement(ospitiWinWidthM)} + ${formatMappaMeasurement(ospitiEstMidWallLenM)} + Doccia 65cm (tot. ${formatMappaMeasurement(ospitiEstWallLenM)})`,
    editableParamKey: 'bagnoOspitiLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_ospiti_est',
  });
  pushFace({
    id: 'face_ospiti_sud',
    roomId: 'bagno_ospiti',
    roomName: 'Bagno Ospiti',
    label: 'Parete Sud Bagno Ospiti',
    wallKind: 'interior',
    x1: ospitiEastSouthX,
    z1: ospitiEndZ,
    x2: bagnoWestXAt(ospitiEndZ),
    z2: ospitiEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tInt,
    isExact: false,
    parentWallTotalM: ospitiSouthTotalM,
    parentWallDescription:
      `Ovest → Est: Lavanderia ${formatMappaMeasurement(ospitiColonnaW)} + ${formatMappaMeasurement(ospitiSouthMidWallLenM)} + Doccia ${formatMappaMeasurement(ospitiShowerSouthLenM)} (tot. ${formatMappaMeasurement(ospitiSouthTotalM)})`,
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_ospiti_sud',
  });
  if (ospitiStartZ < ospitiDoorNorthCorniceEdgeZ - 0.005) {
    pushFace({
      id: 'face_ospiti_ovest_nord',
      roomId: 'bagno_ospiti',
      roomName: 'Bagno Ospiti',
      label: 'Parete Ovest (tratto nord · fino a cornice)',
      wallKind: 'interior',
      x1: bagnoWestXAt(ospitiDoorNorthCorniceEdgeZ),
      z1: ospitiDoorNorthCorniceEdgeZ,
      x2: bagnoWestXAt(ospitiStartZ),
      z2: ospitiStartZ,
      nx: corrEastWallBagnoNx,
      nz: corrEastWallBagnoNz,
      heightM: H,
      thicknessM: bagnoCorrWallThick,
      isExact: false,
      isDeduced: true,
      parentWallTotalM: ospitiOvestWallLenM,
      parentWallDescription:
        `Nord → Sud: ${formatMappaMeasurement(ospitiWestBareNorthLenM)} muro + ${formatMappaMeasurement(ospitiWestNorthCorniceLenM)} cornice + Porta 70cm + ${formatMappaMeasurement(ospitiWestSouthCorniceLenM)} cornice${ospitiWestBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiWestBareSouthLenM)} muro` : ''} + Lavanderia ${formatMappaMeasurement(ospitiWestColonnaLenM)} (tot. ${formatMappaMeasurement(ospitiOvestWallLenM)})`,
      compositeGroupId: 'composite_ospiti_ovest',
    });
  }
  if (ospitiEndZ > ospitiDoorSouthCorniceEdgeZ + 0.005) {
    pushFace({
      id: 'face_ospiti_ovest_sud',
      roomId: 'bagno_ospiti',
      roomName: 'Bagno Ospiti',
      label: 'Parete Ovest (tratto sud oltre cornice)',
      wallKind: 'interior',
      x1: bagnoWestXAt(ospitiEndZ),
      z1: ospitiEndZ,
      x2: bagnoWestXAt(ospitiDoorSouthCorniceEdgeZ),
      z2: ospitiDoorSouthCorniceEdgeZ,
      nx: corrEastWallBagnoNx,
      nz: corrEastWallBagnoNz,
      heightM: H,
      thicknessM: bagnoCorrWallThick,
      isExact: false,
      parentWallTotalM: ospitiOvestWallLenM,
      parentWallDescription:
        `Nord → Sud: ${formatMappaMeasurement(ospitiWestBareNorthLenM)} muro + ${formatMappaMeasurement(ospitiWestNorthCorniceLenM)} cornice + Porta 70cm + ${formatMappaMeasurement(ospitiWestSouthCorniceLenM)} cornice${ospitiWestBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiWestBareSouthLenM)} muro` : ''} + Lavanderia ${formatMappaMeasurement(ospitiWestColonnaLenM)} (tot. ${formatMappaMeasurement(ospitiOvestWallLenM)})`,
      editableParamKey: 'bagnoOspitiLenM',
      compositeGroupId: 'composite_ospiti_ovest',
    });
  }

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
    compositeGroupId: 'composite_rob_nord',
  });
  if (robStartZ < robDoorNorthCorniceEdgeZ - 0.005) {
    pushFace({
      id: 'face_rob_est_nord',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Parete Est Roberta (tratto nord · fino a cornice)',
      wallKind: 'interior',
      x1: matEastX,
      z1: robStartZ,
      x2: matEastX,
      z2: robDoorNorthCorniceEdgeZ,
      nx: -1,
      nz: 0,
      heightM: H,
      thicknessM: tInt,
      isExact: false,
      isDeduced: true,
      parentWallTotalM: cfg.robertaLenM,
      parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(robEstBareNorthLenM)} muro + ${formatMappaMeasurement(robEstNorthCorniceLenM)} cornice + Porta 81cm + ${formatMappaMeasurement(robEstSouthCorniceLenM)} cornice + sud (tot. ${formatMappaMeasurement(cfg.robertaLenM)})`,
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_rob_est',
    });
  }
  if (robEndZ > robDoorSouthCorniceEdgeZ + 0.005) {
    pushFace({
      id: 'face_rob_est_sud',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Parete Est Roberta (tratto sud oltre cornice)',
      wallKind: 'interior',
      x1: matEastX,
      z1: robDoorSouthCorniceEdgeZ,
      x2: matEastX,
      z2: robEndZ,
      nx: -1,
      nz: 0,
      heightM: H,
      thicknessM: tInt,
      isExact: false,
      parentWallTotalM: cfg.robertaLenM,
      parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(robEstBareNorthLenM)} muro + ${formatMappaMeasurement(robEstNorthCorniceLenM)} cornice + Porta 81cm + ${formatMappaMeasurement(robEstSouthCorniceLenM)} cornice + sud (tot. ${formatMappaMeasurement(cfg.robertaLenM)})`,
      editableParamKey: 'robertaLenM',
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_rob_est',
    });
  }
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
    compositeGroupId: 'composite_rob_sud',
  });
  pushFace({
    id: 'face_rob_ovest_nord',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Parete Ovest Camera Roberta (tratto nord vetrata)',
    wallKind: 'exterior',
    x1: robWestX,
    z1: robVetrataStartZ,
    x2: robWestX,
    z2: robStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: robOvestWallConfirmed,
    parentWallTotalM: cfg.robertaLenM,
    parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(robVetrataNorthWallM)} + Vetrata ${formatMappaMeasurement(robVetrataWidth)} + ${formatMappaMeasurement(robVetrataSouthWallM)}`,
    editableParamKey: 'robertaLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_rob_ovest',
  });
  pushFace({
    id: 'face_rob_ovest_sud',
    roomId: 'camera_roberta',
    roomName: 'Camera Roberta',
    label: 'Parete Ovest Camera Roberta (tratto sud vetrata)',
    wallKind: 'exterior',
    x1: robWestX,
    z1: robEndZ,
    x2: robWestX,
    z2: robVetrataEndZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: robOvestWallConfirmed,
    parentWallTotalM: cfg.robertaLenM,
    parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(robVetrataNorthWallM)} + Vetrata ${formatMappaMeasurement(robVetrataWidth)} + ${formatMappaMeasurement(robVetrataSouthWallM)}`,
    editableParamKey: 'robertaLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_rob_ovest',
  });

  // --- Salone (Transparent Estimated sides + Exact North walls) ---
  pushFace({
    id: 'face_salone_nord_o',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Nord-Ovest Salone',
    wallKind: 'interior',
    x1: saloneWestX,
    z1: saloneStartZ,
    x2: saloneNorthWestEndX,
    z2: saloneStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: corrSouthWallThick,
    isExact: false,
    parentWallTotalM: saloneNorthWestLenM,
    parentWallDescription:
      '24.5cm (cornice porta → cassettoni) + Due cassettoni bianchi 240.5cm (H 39cm, P 47cm, staccati 1.5cm) + 27.5cm (cassettoni → fine muro)',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_salone_nord',
  });
  pushFace({
    id: 'face_salone_nord_e',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Nord-Est Salone',
    wallKind: 'interior',
    x1: saloneNorthEastStartX,
    z1: saloneStartZ,
    x2: saloneEastX,
    z2: saloneStartZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: corrSouthWallThick,
    isExact: false,
    parentWallTotalM: saloneNorthEastLenM,
    parentWallDescription:
      '48.5cm (cornice porta → madia) + Madia bianca 94 × 46cm (H 141cm, staccata 1.5cm) + 40cm (madia → muro)',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_salone_nord',
  });
  pushFace({
    id: 'face_salone_est_nord',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Est Salone (tratto nord vetrata)',
    wallKind: 'exterior',
    x1: saloneEastX,
    z1: saloneStartZ,
    x2: saloneEastX,
    z2: saloneVetrataStartZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: saloneExactLenM,
    parentWallDescription: '120cm (da parete nord-est) + Vetrata 213.5cm + 129cm = 462.5cm',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_salone_est',
  });
  pushFace({
    id: 'face_salone_est_sud',
    roomId: 'salone',
    roomName: 'Salone',
    label: 'Parete Est Salone (tratto sud vetrata)',
    wallKind: 'exterior',
    x1: saloneEastX,
    z1: saloneVetrataEndZ,
    x2: saloneEastX,
    z2: saloneEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: saloneExactLenM,
    parentWallDescription: '120cm (da parete nord-est) + Vetrata 213.5cm + 129cm = 462.5cm',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_salone_est',
  });
  pushFace({
    id: 'face_salone_sud_centro',
    roomId: 'salone',
    roomName: 'Salone',
    label: hasIngressoDoor
      ? 'Parete Sud Salone (lato videocitofono · fino a cornice)'
      : 'Parete Sud Salone (tra Ripostiglio e Cucina)',
    wallKind: 'exterior',
    x1: cucWestX,
    z1: saloneSouthWallZ,
    x2: hasIngressoDoor ? ingrDoorEastCorniceX : ripEastX + tInt,
    z2: saloneSouthWallZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    isDeduced: !hasIngressoDoor,
    ...(hasIngressoDoor
      ? {
          parentWallTotalM: saloneIngressoSpanW,
          parentWallDescription: `${formatMappaMeasurement(saloneSudOvestWallLenM)} (fino a ripostiglio) + cornice ${formatMappaMeasurement(ingrDoorCorniceWestM)} + Porta ${formatMappaMeasurement(ingrDoorWidthM)} + cornice ${formatMappaMeasurement(ingrDoorCorniceEastM)} + ${formatMappaMeasurement(saloneSudVideocitofonoWallLenM)} (videocitofono) = ${formatMappaMeasurement(saloneIngressoSpanW)}`,
          compositeGroupId: 'composite_salone_sud' as const,
        }
      : {}),
    editableThicknessKey: 'exteriorWallThicknessM',
  });
  if (hasIngressoDoor && ingrDoorWestCorniceX > ripEastX + tInt + 0.002) {
    pushFace({
      id: 'face_salone_sud_ovest',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Parete Sud Salone (ovest porta ingresso · fino a cornice)',
      wallKind: 'exterior',
      x1: ingrDoorWestCorniceX,
      z1: saloneSouthWallZ,
      x2: ripEastX + tInt,
      z2: saloneSouthWallZ,
      nx: 0,
      nz: -1,
      heightM: H,
      thicknessM: tExt,
      isExact: false,
      parentWallTotalM: saloneIngressoSpanW,
      parentWallDescription: `${formatMappaMeasurement(saloneSudOvestWallLenM)} (fino a ripostiglio) + cornice ${formatMappaMeasurement(ingrDoorCorniceWestM)} + Porta ${formatMappaMeasurement(ingrDoorWidthM)} + cornice ${formatMappaMeasurement(ingrDoorCorniceEastM)} + ${formatMappaMeasurement(saloneSudVideocitofonoWallLenM)} (videocitofono) = ${formatMappaMeasurement(saloneIngressoSpanW)}`,
      editableThicknessKey: 'exteriorWallThicknessM',
      compositeGroupId: 'composite_salone_sud',
    });
  }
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
    parentWallTotalM: r3(ripWidth + tInt),
    parentWallDescription:
      '38.5cm (da angolo est) + Pianoforte 150cm + 34cm (fino a parete ovest) = 222.5cm',
    editableThicknessKey: 'interiorWallThicknessM',
    compositeGroupId: 'composite_salone_rip_nord',
  });
  if (hasRipDoor) {
    pushFace({
      id: 'face_salone_rip_est_sud',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Parete Ripostiglio Est in Salone (2cm a sud porta)',
      wallKind: 'interior',
      x1: ripEastX + tInt,
      z1: saloneSouthWallZ,
      x2: ripEastX + tInt,
      z2: ripDoorSouthCorniceEdgeZ,
      nx: 1,
      nz: 0,
      heightM: H,
      thicknessM: tInt,
      isExact: false,
      parentWallTotalM: ripSaloneEastWallTotalM,
      parentWallDescription:
        '2cm (sud) + cornice 8.5cm + Porta 82.5cm (anta 81.5cm) + cornice 8.5cm + 10cm (nord) = 111.5cm',
      editableThicknessKey: 'interiorWallThicknessM',
      compositeGroupId: 'composite_salone_rip_est',
    });
    if (ripDoorNorthCorniceEdgeZ > ripNorthZ - tInt + 0.005) {
      pushFace({
        id: 'face_salone_rip_est_nord',
        roomId: 'salone',
        roomName: 'Salone',
        label: 'Parete Ripostiglio Est in Salone (nord porta · fino a cornice)',
        wallKind: 'interior',
        x1: ripEastX + tInt,
        z1: ripDoorNorthCorniceEdgeZ,
        x2: ripEastX + tInt,
        z2: ripNorthZ - tInt,
        nx: 1,
        nz: 0,
        heightM: H,
        thicknessM: tInt,
        isExact: false,
        parentWallTotalM: ripSaloneEastWallTotalM,
        parentWallDescription:
          '2cm (sud) + cornice 8.5cm + Porta 82.5cm (anta 81.5cm) + cornice 8.5cm + 10cm (nord) = 111.5cm',
        editableThicknessKey: 'interiorWallThicknessM',
        compositeGroupId: 'composite_salone_rip_est',
      });
    }
  } else {
    pushFace({
      id: 'face_salone_rip_est',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Parete Ripostiglio (lato est in Salone)',
      wallKind: 'interior',
      x1: ripEastX + tInt,
      z1: saloneSouthWallZ,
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
  }
  if (hasSaloneOvestVetrata) {
    pushFace({
      id: 'face_salone_ovest',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Parete Ovest Salone (tratto nord vetrata)',
      wallKind: 'exterior',
      x1: saloneWestX,
      z1: saloneOvestVetrataStartZ,
      x2: saloneWestX,
      z2: saloneStartZ,
      nx: 1,
      nz: 0,
      heightM: H,
      thicknessM: tExt,
      isExact: false,
      isDeduced: true,
      parentWallTotalM: r3(ripNorthZ - tInt - saloneStartZ),
      parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(Math.max(0, saloneOvestVetrataStartZ - saloneStartZ))} + Vetrata ${formatMappaMeasurement(saloneOvestVetrataWidthM)} + ${formatMappaMeasurement(Math.max(0, ripNorthZ - tInt - saloneOvestVetrataEndZ))}`,
      editableThicknessKey: 'exteriorWallThicknessM',
      compositeGroupId: 'composite_salone_ovest',
    });
    if (ripNorthZ - tInt > saloneOvestVetrataEndZ + 0.02) {
      pushFace({
        id: 'face_salone_ovest_sud',
        roomId: 'salone',
        roomName: 'Salone',
        label: 'Parete Ovest Salone (tratto sud vetrata)',
        wallKind: 'exterior',
        x1: saloneWestX,
        z1: ripNorthZ - tInt,
        x2: saloneWestX,
        z2: saloneOvestVetrataEndZ,
        nx: 1,
        nz: 0,
        heightM: H,
        thicknessM: tExt,
        isExact: false,
        parentWallTotalM: r3(ripNorthZ - tInt - saloneStartZ),
        parentWallDescription: `Nord → Sud: ${formatMappaMeasurement(Math.max(0, saloneOvestVetrataStartZ - saloneStartZ))} + Vetrata ${formatMappaMeasurement(saloneOvestVetrataWidthM)} + ${formatMappaMeasurement(Math.max(0, ripNorthZ - tInt - saloneOvestVetrataEndZ))}`,
        editableThicknessKey: 'exteriorWallThicknessM',
        compositeGroupId: 'composite_salone_ovest',
      });
    }
  } else {
    pushFace({
      id: 'face_salone_ovest',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Parete Ovest Salone (dedotta · non misurata)',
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
      isDeduced: true,
      editableThicknessKey: 'exteriorWallThicknessM',
    });
  }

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
    z2: saloneSouthWallZ,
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
    z1: saloneSouthWallZ,
    x2: saloneWestX,
    z2: saloneSouthWallZ,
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
    z1: saloneSouthWallZ,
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

  // --- Cucina (SE outside Salone, extends 73+15=88 cm East past Salone) ---
  pushFace({
    id: 'face_cuc_nord',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Parete Nord Cucina (tratto ovest)',
    wallKind: 'exterior',
    x1: saloneEastX,
    z1: saloneEndZ,
    x2: cucParetinaEstX,
    z2: saloneEndZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: cucNorthWallTotalM,
    parentWallDescription: '73cm (verso est da Salone) + 15cm (profondità paretina attrezzata) = 88cm',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_cuc_nord',
  });
  pushFace({
    id: 'face_cuc_paretina_nord',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Paretina attrezzata Cucina (profondità)',
    wallKind: 'interior',
    x1: cucParetinaEstX,
    z1: saloneEndZ,
    x2: cucEastX,
    z2: saloneEndZ,
    nx: 0,
    nz: 1,
    heightM: H,
    thicknessM: cucParetinaDepthM,
    isExact: false,
    parentWallTotalM: cucNorthWallTotalM,
    parentWallDescription: '73cm (verso est da Salone) + 15cm (profondità paretina attrezzata) = 88cm',
    compositeGroupId: 'composite_cuc_nord',
  });
  pushFace({
    id: 'face_cuc_est',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Parete Est Cucina (Sud → Nord)',
    wallKind: 'exterior',
    x1: cucEastX,
    z1: saloneEndZ,
    x2: cucEastX,
    z2: cucEndZ,
    nx: -1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: cucRunLenM,
    parentWallDescription:
      '1cm (muro N) + 70cm (paretina) + 1.5cm (spazio) + 88cm (pensile cappa) + 4cm (spazio) + 189cm (finestra) + 4cm (spazio) + 72cm (pensile sud) + 3cm (muro S) = 432.5cm',
    editableParamKey: 'cucinaLenM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_cuc_est',
  });
  pushFace({
    id: 'face_cuc_sud',
    roomId: 'cucina',
    roomName: 'Cucina',
    label: 'Parete Sud Cucina',
    wallKind: 'exterior',
    x1: cucEastX,
    z1: cucEndZ,
    x2: cucWestX,
    z2: cucEndZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: cucWidth,
    parentWallDescription: `${formatMappaMeasurement(cucSudBordinoM)} (bordino est) + ${formatMappaMeasurement(cucSudTopM)} (top porcellanato) + ${formatMappaMeasurement(cucSudFreeWallM)} (parete libera) + ${formatMappaMeasurement(cucSudFrigoDepthM)} (frigo) = ${formatMappaMeasurement(cucWidth)}`,
    editableParamKey: 'cucinaWidthM',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_cuc_sud',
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
    z2: saloneSouthWallZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: cucWestLenM,
    parentWallDescription:
      '80cm (colonna frigo) + 66cm (colonna forno/microonde) + 75cm (colonna dispensa) + 12cm (bordino nord) = 233cm',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_cuc_ovest',
  });

  // --- Terrazza Est (Salone East → Bagni & Maurizio East → Maurizio North West-arm) ---
  pushFace({
    id: 'face_terrazza_est',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Fronte Est Terrazza (vetro Salone + loggia Bagni/Maurizio)',
    wallKind: 'exterior',
    x1: terraceEastX,
    z1: terraceNorthZ,
    x2: terraceEastX,
    z2: terraceSouthOuterZ,
    nx: -1,
    nz: 0,
    heightM: 1.08,
    thicknessM: 0.16,
    isExact: false,
    parentWallTotalM: r3(terraceSouthOuterZ - terraceNorthZ),
    parentWallDescription:
      'Pilastro NE + loggia Maurizio + pilastro + loggia Bagno Principale + pilastro + loggia Bagno Ospiti (frangisole) + pilastro Salone + balaustra vetro Salone + muretto sud',
    editableParamKey: 'terrazzaEstDepthM',
    compositeGroupId: 'composite_terrazza_est',
  });
  pushFace({
    id: 'face_terrazza_nord',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Parapetto Nord Terrazza (vetro satinato dietro Camera Maurizio)',
    wallKind: 'exterior',
    x1: terraceNorthArmWestX,
    z1: terraceNorthZ,
    x2: terraceEastX,
    z2: terraceNorthZ,
    nx: 0,
    nz: 1,
    heightM: r3(0.29 + terraceGlassHeightM),
    thicknessM: 0.12,
    isExact: false,
    parentWallTotalM: r3(terraceEastX - terraceNorthArmWestX),
    parentWallDescription: 'Pilastro NO (26cm) + balaustra vetro satinato + Pilastro NE (24cm)',
    editableParamKey: 'terrazzaEstDepthM',
    compositeGroupId: 'composite_terrazza_nord',
  });
  pushFace({
    id: 'face_terrazza_ovest_nord',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Chiusura Ovest Terrazza Nord (vetro + frangisole nero)',
    wallKind: 'exterior',
    x1: terraceNorthArmWestX,
    z1: -tExt,
    x2: terraceNorthArmWestX,
    z2: terraceNorthZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: 0.12,
    isExact: false,
    parentWallTotalM: r3(-tExt - terraceNorthZ),
    parentWallDescription: 'Schermo privacy vetro + frangisole nero + Pilastro NO (24cm)',
    compositeGroupId: 'composite_terrazza_ovest_nord',
  });
  pushFace({
    id: 'face_terrazza_sud',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Muretto Parapetto Sud Terrazza',
    wallKind: 'exterior',
    x1: terraceEastX,
    z1: terraceSouthOuterZ,
    x2: cucOuterEastX,
    z2: terraceSouthOuterZ,
    nx: 0,
    nz: -1,
    heightM: 1.08,
    thicknessM: 0.18,
    isExact: false,
    parentWallTotalM: tSudTotalM,
    parentWallDescription: `Porzione dopo vetro (${formatMappaMeasurement(tSudAfterGlassM)}) + spessore vetro balaustra (${formatMappaMeasurement(terraceGlassThicknessM)}) + porzione fino al vetro (${formatMappaMeasurement(tSudBeforeGlassM)})`,
    editableParamKey: 'terrazzaEstDepthM',
    compositeGroupId: 'composite_terrazza_sud',
  });
  pushFace({
    id: 'face_terrazza_ovest_salone',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Parete Est Salone (lato Terrazza)',
    wallKind: 'exterior',
    x1: terraceWestX,
    z1: saloneStartZ,
    x2: terraceWestX,
    z2: terraceSouthInnerZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: r3(terraceSouthInnerZ - saloneStartZ),
    parentWallDescription:
      'Tratto nord (120 cm) + vetrata est Salone (5+5+10,5 / 80,5 / 11 / 81,5 / 12+8 cm) + tratto sud lato terrazza (99 cm)',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_terrazza_ovest_salone',
  });
  pushFace({
    id: 'face_terrazza_salone_nord',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Rientro Nord Salone (lato Terrazza)',
    wallKind: 'exterior',
    x1: terraceWestX,
    z1: saloneStartZ,
    x2: mOuterEastX,
    z2: saloneStartZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
  });
  pushFace({
    id: 'face_terrazza_casa_est',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Parete Est Bagni e Camera Maurizio (lato Terrazza)',
    wallKind: 'exterior',
    x1: mOuterEastX,
    z1: -tExt,
    x2: mOuterEastX,
    z2: saloneStartZ,
    nx: 1,
    nz: 0,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: r3(saloneStartZ + tExt),
    parentWallDescription:
      'Tratto Camera Maurizio + tratto Bagno Principale + finestra Bagno Principale + muro tra finestre + finestra Bagno Ospiti + tratto sud Bagno Ospiti',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_terrazza_casa_est',
  });
  pushFace({
    id: 'face_terrazza_casa_nord',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Parete Nord Camera Maurizio (lato Terrazza)',
    wallKind: 'exterior',
    x1: terraceNorthArmWestX,
    z1: -tExt,
    x2: mOuterEastX,
    z2: -tExt,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
    parentWallTotalM: r3(mOuterEastX - terraceNorthArmWestX),
    parentWallDescription:
      'Muro/vano caldaia e VMC + vetrata nord Camera Maurizio + tratto est lato terrazza',
    editableThicknessKey: 'exteriorWallThicknessM',
    compositeGroupId: 'composite_terrazza_casa_nord',
  });
  pushFace({
    id: 'face_terrazza_cuc_nord',
    roomId: 'terrazza_est',
    roomName: 'Terrazza Est',
    label: 'Parete Nord Cucina (lato Terrazza)',
    wallKind: 'exterior',
    x1: cucOuterEastX,
    z1: terraceSouthInnerZ,
    x2: terraceWestX,
    z2: terraceSouthInnerZ,
    nx: 0,
    nz: -1,
    heightM: H,
    thicknessM: tExt,
    isExact: false,
  });

  // --- Terrazza Ovest perimeter faces (matching Terrazza Est convention) ---
  {
    const tovMatOuterWestX = r3(matWestX - tExt);
    const tovSalOuterWestX = r3(saloneWestX - tExt);
    const tovOuterX = r3(tovMatOuterWestX - 1.15);
    const tovNorthZ = -tExt;
    const tovStepZ = saloneStartZ;
    const tovSouthZ = r3(saloneSouthWallZ + tExt);

    pushFace({
      id: 'face_tovest_ovest',
      roomId: 'terrazza_ovest',
      roomName: 'Terrazza Ovest',
      label: 'Fronte Ovest Terrazza Ovest (5 colonne + vetri)',
      wallKind: 'exterior',
      x1: tovOuterX,
      z1: tovNorthZ,
      x2: tovOuterX,
      z2: tovSouthZ,
      nx: 1,
      nz: 0,
      heightM: r3(0.29 + terraceGlassHeightM),
      thicknessM: 0.18,
      isExact: false,
      parentWallTotalM: r3(tovSouthZ - tovNorthZ),
      parentWallDescription: '5 colonne strutturali e 4 campate in vetro satinato (angolo SO stretto)',
      compositeGroupId: 'composite_tovest_ovest',
    });
    pushFace({
      id: 'face_tovest_nord',
      roomId: 'terrazza_ovest',
      roomName: 'Terrazza Ovest',
      label: 'Parapetto Nord Terrazza Ovest',
      wallKind: 'exterior',
      x1: tovOuterX,
      z1: tovNorthZ,
      x2: tovMatOuterWestX,
      z2: tovNorthZ,
      nx: 0,
      nz: 1,
      heightM: r3(0.29 + terraceGlassHeightM),
      thicknessM: 0.12,
      isExact: false,
      parentWallTotalM: r3(tovMatOuterWestX - tovOuterX),
      parentWallDescription: 'Colonna NO (18 cm) + balaustra in vetro satinato',
      compositeGroupId: 'composite_tovest_nord',
    });
    pushFace({
      id: 'face_tovest_sud',
      roomId: 'terrazza_ovest',
      roomName: 'Terrazza Ovest',
      label: 'Parapetto Sud Terrazza Ovest',
      wallKind: 'exterior',
      x1: tovOuterX,
      z1: tovSouthZ,
      x2: tovSalOuterWestX,
      z2: tovSouthZ,
      nx: 0,
      nz: -1,
      heightM: r3(0.29 + terraceGlassHeightM),
      thicknessM: 0.12,
      isExact: false,
      parentWallTotalM: r3(tovSalOuterWestX - tovOuterX),
      parentWallDescription: 'Colonna SO (18 cm) + balaustra in vetro satinato',
      compositeGroupId: 'composite_tovest_sud',
    });
    pushFace({
      id: 'face_tovest_casa_nord',
      roomId: 'terrazza_ovest',
      roomName: 'Terrazza Ovest',
      label: 'Parete Ovest Matrimoniale e Roberta (lato Terrazza Ovest)',
      wallKind: 'exterior',
      x1: tovMatOuterWestX,
      z1: tovNorthZ,
      x2: tovMatOuterWestX,
      z2: tovStepZ,
      nx: -1,
      nz: 0,
      heightM: H,
      thicknessM: tExt,
      isExact: false,
      parentWallTotalM: r3(tovStepZ - tovNorthZ),
      parentWallDescription: 'Tratti muro + vetrata Matrimoniale + tratto centrale + vetrata Roberta',
      editableThicknessKey: 'exteriorWallThicknessM',
      compositeGroupId: 'composite_tovest_casa_nord',
    });
    pushFace({
      id: 'face_tovest_rientro',
      roomId: 'terrazza_ovest',
      roomName: 'Terrazza Ovest',
      label: 'Rientro Sud Camera Roberta (lato alcova Terrazza Ovest)',
      wallKind: 'exterior',
      x1: tovMatOuterWestX,
      z1: tovStepZ,
      x2: tovSalOuterWestX,
      z2: tovStepZ,
      nx: 0,
      nz: 1,
      heightM: H,
      thicknessM: tExt,
      isExact: false,
    });
    pushFace({
      id: 'face_tovest_casa_salone',
      roomId: 'terrazza_ovest',
      roomName: 'Terrazza Ovest',
      label: 'Parete Ovest Salone e Ripostiglio (lato Terrazza Ovest)',
      wallKind: 'exterior',
      x1: tovSalOuterWestX,
      z1: tovStepZ,
      x2: tovSalOuterWestX,
      z2: tovSouthZ,
      nx: -1,
      nz: 0,
      heightM: H,
      thicknessM: tExt,
      isExact: false,
      parentWallTotalM: r3(tovSouthZ - tovStepZ),
      parentWallDescription: 'Tratto nord Salone + vetrata ovest Salone + tratto sud Ripostiglio',
      editableThicknessKey: 'exteriorWallThicknessM',
      compositeGroupId: 'composite_tovest_casa_salone',
    });
  }

  // =========================================================================
  // 4. ROOM VOLUMES (FLOOR RECTANGLES + CAMERA FOCUS METADATA)
  // =========================================================================
  rooms.push({
    id: 'camera_maurizio',
    name: 'Camera Maurizio',
    shortName: 'Maurizio',
    isExact: false,
    floorRects: [],
    floorQuads: [
      [
        { x: 0, z: 0 },
        { x: mEastX, z: 0 },
        { x: mSouthEastX, z: mSouthZ },
        { x: mDoorWallTotal, z: mSouthZ },
        { x: mDoorWallTotal, z: mDoorZ },
        { x: 0, z: mDoorZ },
      ],
    ],
    centerX: r3((mEastX + mSouthEastX) / 4),
    centerZ: r3(mSouthZ / 2),
    areaSqm:
      Math.round(
        (((mEastX + mauEastXAt(mDoorZ)) / 2) * mDoorZ +
          ((mSouthTotal + (mauEastXAt(mDoorZ) - mDoorWallTotal)) / 2) * mRientranzaLen) *
          100
      ) / 100,
    focusDistance: 5.2,
  });

  rooms.push({
    id: 'camera_matrimoniale',
    name: 'Camera Matrimoniale',
    shortName: 'Matrimoniale',
    isExact: false,
    floorRects: [
      { x1: matWestX, x2: matEastX, z1: 0, z2: matEndZ },
      { x1: matEastX, x2: 0, z1: matDoorStartZ, z2: matDoorEndZ },
    ],
    centerX: r3((matWestX + matEastX) / 2),
    centerZ: r3(matEndZ / 2),
    areaSqm: Math.round(cfg.matrimonialeWidthM * cfg.matrimonialeLenM * 10) / 10,
    focusDistance: 6.4,
  });

  const corrAvgWidthM = r3((corrRecessEastX + corrSouthEastX) / 2);
  rooms.push({
    id: 'corridoio',
    name: 'Corridoio',
    shortName: 'Corridoio',
    isExact: false,
    floorRects: [
      { x1: mDoorSpallaW, x2: r3(mDoorSpallaW + mDoorWidth), z1: mDoorZ, z2: corrStartZ },
      {
        x1: corrDoorSpallaW,
        x2: r3(corrDoorSpallaW + corrDoorWidth),
        z1: corrEndZ,
        z2: Math.max(corrDoorSouthZ, saloneStartZ),
      },
    ],
    floorQuads: [
      [
        { x: 0, z: corrStartZ },
        { x: corrRecessEastX, z: corrStartZ },
        { x: corrSouthEastX, z: corrEndZ },
        { x: 0, z: corrEndZ },
      ],
    ],
    centerX: r3(corrAvgWidthM / 2),
    centerZ: r3((corrStartZ + corrEndZ) / 2),
    areaSqm: Math.round(corrAvgWidthM * corrExactLenM * 10) / 10,
    focusDistance: 7.2,
  });

  rooms.push({
    id: 'bagno_principale',
    name: 'Bagno Principale',
    shortName: 'Bagno Princ.',
    isExact: false,
    floorRects: [],
    floorQuads: [
      [
        { x: bagnoWestXAt(bagnoStartZ), z: bagnoStartZ },
        { x: bagnoEastNorthX, z: bagnoStartZ },
        { x: bagnoEastSouthX, z: bagnoEndZ },
        { x: bagnoWestXAt(bagnoEndZ), z: bagnoEndZ },
      ],
    ],
    centerX: r3(
      (bagnoWestXAt((bagnoStartZ + bagnoEndZ) / 2) +
        eastWingBagniXAt((bagnoStartZ + bagnoEndZ) / 2)) /
        2
    ),
    centerZ: r3((bagnoStartZ + bagnoEndZ) / 2),
    areaSqm:
      Math.round(
        Math.max(
          0.5,
          eastWingBagniXAt((bagnoStartZ + bagnoEndZ) / 2) -
            bagnoWestXAt((bagnoStartZ + bagnoEndZ) / 2)
        ) *
          cfg.bagnoPrincipaleLenM *
          10
      ) / 10,
    focusDistance: 4.8,
  });

  rooms.push({
    id: 'bagno_ospiti',
    name: 'Bagno Ospiti',
    shortName: 'Bagno Ospiti',
    isExact: false,
    floorRects: [],
    floorQuads: [
      [
        { x: bagnoWestXAt(ospitiStartZ), z: ospitiStartZ },
        { x: ospitiEastNorthX, z: ospitiStartZ },
        { x: ospitiEastSouthX, z: ospitiEndZ },
        { x: bagnoWestXAt(ospitiEndZ), z: ospitiEndZ },
      ],
    ],
    centerX: r3(
      (bagnoWestXAt((ospitiStartZ + ospitiEndZ) / 2) +
        ospitiEastXAt((ospitiStartZ + ospitiEndZ) / 2)) /
        2
    ),
    centerZ: r3((ospitiStartZ + ospitiEndZ) / 2),
    areaSqm:
      Math.round(
        Math.max(
          0.5,
          ospitiEastXAt((ospitiStartZ + ospitiEndZ) / 2) -
            bagnoWestXAt((ospitiStartZ + ospitiEndZ) / 2)
        ) *
          cfg.bagnoOspitiLenM *
          10
      ) / 10,
    focusDistance: 4.8,
  });

  rooms.push({
    id: 'camera_roberta',
    name: 'Camera Roberta',
    shortName: 'Roberta',
    isExact: false,
    floorRects: [
      { x1: robWestX, x2: matEastX, z1: robStartZ, z2: robEndZ },
      { x1: matEastX, x2: 0, z1: robDoorStartZ, z2: robDoorEndZ },
    ],
    centerX: r3((robWestX + matEastX) / 2),
    centerZ: r3((robStartZ + robEndZ) / 2),
    areaSqm: Math.round(cfg.robertaWidthM * cfg.robertaLenM * 10) / 10,
    focusDistance: 6.0,
  });

  const saloneFloorRects: Array<{ x1: number; x2: number; z1: number; z2: number }> = [];
  const saloneTopBandEnd = Math.min(saloneEndZ, ripNorthZ - tInt);
  if (saloneTopBandEnd > saloneStartZ + 0.02) {
    saloneFloorRects.push({
      x1: saloneWestX,
      x2: saloneEastX,
      z1: saloneStartZ,
      z2: saloneTopBandEnd,
    });
  }
  if (ripNorthZ - tInt > saloneEndZ + 0.02) {
    saloneFloorRects.push({
      x1: saloneWestX,
      x2: cucWestX,
      z1: saloneEndZ,
      z2: ripNorthZ - tInt,
    });
  } else if (saloneEndZ > ripNorthZ - tInt + 0.02) {
    saloneFloorRects.push({
      x1: ripEastX + tInt,
      x2: saloneEastX,
      z1: ripNorthZ - tInt,
      z2: saloneEndZ,
    });
  }
  const hallStartZ = Math.max(saloneEndZ, ripNorthZ - tInt);
  if (saloneSouthWallZ > hallStartZ + 0.02) {
    saloneFloorRects.push({
      x1: ripEastX + tInt,
      x2: cucWestX,
      z1: hallStartZ,
      z2: saloneSouthWallZ,
    });
  }

  rooms.push({
    id: 'salone',
    name: 'Salone',
    shortName: 'Salone',
    isExact: false,
    floorRects: saloneFloorRects,
    centerX: r3((saloneWestX + saloneEastX) / 2),
    centerZ: r3((saloneStartZ + saloneSouthWallZ) / 2),
    areaSqm:
      Math.round(
        Math.max(
          1,
          saloneExactWidthM * saloneExactLenM +
            Math.max(0, cucWestX - saloneWestX) * Math.max(0, saloneSouthWallZ - saloneEndZ) -
            ripWidth * ripLen
        ) * 10
      ) / 10,
    focusDistance: 9.2,
  });

  rooms.push({
    id: 'ripostiglio',
    name: 'Ripostiglio',
    shortName: 'Ripostiglio',
    isExact: false,
    floorRects: [{ x1: saloneWestX, x2: ripEastX, z1: ripNorthZ, z2: saloneSouthWallZ }],
    centerX: r3((saloneWestX + ripEastX) / 2),
    centerZ: r3((ripNorthZ + saloneSouthWallZ) / 2),
    areaSqm: Math.round(ripWidth * ripLen * 10) / 10,
    focusDistance: 4.0,
  });

  rooms.push({
    id: 'cucina',
    name: 'Cucina',
    shortName: 'Cucina',
    isExact: false,
    isOpenToParent: true,
    floorRects: [{ x1: cucWestX, x2: cucEastX, z1: saloneEndZ, z2: cucEndZ }],
    centerX: r3((cucWestX + cucEastX) / 2),
    centerZ: r3((saloneEndZ + cucEndZ) / 2),
    areaSqm: Math.round(cucWidth * cfg.cucinaLenM * 10) / 10,
    focusDistance: 5.4,
  });

  const terraceRects = [
    // 0: Main wide patio outside Salone Vetrata Est
    { x1: terraceWestX, x2: terraceEastX, z1: saloneStartZ, z2: terraceSouthInnerZ },
    // 1: South-East corner beside Cucina North-East wall
    { x1: cucOuterEastX, x2: terraceEastX, z1: terraceSouthInnerZ, z2: terraceSouthOuterZ },
    // 2: East covered gallery corridor outside Bagni & Camera Maurizio
    { x1: mOuterEastX, x2: terraceEastX, z1: -tExt, z2: saloneStartZ },
    // 3: North return gallery behind Camera Maurizio Vetrata Nord
    { x1: terraceNorthArmWestX, x2: terraceEastX, z1: terraceNorthZ, z2: -tExt },
  ];
  const terraceAreaSqm = terraceRects.reduce(
    (sum, rc) => sum + Math.max(0, rc.x2 - rc.x1) * Math.max(0, rc.z2 - rc.z1),
    0
  );
  rooms.push({
    id: 'terrazza_est',
    name: 'Terrazza Est',
    shortName: 'Terrazza Est',
    isExact: false,
    isOutdoor: true,
    floorRects: terraceRects,
    centerX: r3((terraceWestX + terraceEastX) / 2),
    centerZ: r3((terraceNorthZ + terraceSouthOuterZ) / 2),
    areaSqm: Math.round(terraceAreaSqm * 10) / 10,
    focusDistance: 7.4,
  });

  const matOuterWestX = r3(matWestX - tExt);
  const saloneOuterWestX = r3(saloneWestX - tExt);
  const tOvestOuterX = r3(matOuterWestX - 1.15);
  const tOvestNorthZ = -tExt;
  const tOvestStepZ = saloneStartZ;
  const tOvestSouthZ = r3(saloneSouthWallZ + tExt);
  const terrazzaOvestRects = [
    // 0: Wide South patio outside Salone & Ripostiglio
    { x1: tOvestOuterX, x2: saloneOuterWestX, z1: tOvestStepZ, z2: tOvestSouthZ },
    // 1: Narrow North gallery outside Camera Matrimoniale & Camera Roberta
    { x1: tOvestOuterX, x2: matOuterWestX, z1: tOvestNorthZ, z2: tOvestStepZ },
  ];
  const terrazzaOvestAreaSqm = terrazzaOvestRects.reduce(
    (sum, rc) => sum + Math.max(0, rc.x2 - rc.x1) * Math.max(0, rc.z2 - rc.z1),
    0
  );
  rooms.push({
    id: 'terrazza_ovest',
    name: 'Terrazza Ovest',
    shortName: 'Terrazza Ovest',
    isExact: false,
    isOutdoor: true,
    floorRects: terrazzaOvestRects,
    centerX: r3((tOvestOuterX + saloneOuterWestX) / 2),
    centerZ: r3((tOvestNorthZ + tOvestSouthZ) / 2),
    areaSqm: Math.round(terrazzaOvestAreaSqm * 10) / 10,
    focusDistance: 7.4,
  });

  // --- SHARED SOLVED INTERIOR WALL LAYOUTS (single source of truth for compositeWalls & furniture) ---
  const mauDeskNordLayout = solveWallSegLayout(
    0,
    mNorthWestWall,
    [
      { segId: 'seg_nord_scrivania', defaultW: 1.2, defaultStart: 0.015, minW: 0.3 },
      { segId: 'seg_nord_pc', defaultW: 0.21, defaultStart: 1.235, minW: 0.08 },
    ],
    [{ segId: 'seg_nord_muro_o' }, { segId: 'seg_nord_spazio_pc' }, { segId: 'seg_nord_muro_vet' }]
  );
  const mauDeskOvestLayout = solveWallSegLayout(
    0,
    mWestLen,
    [
      { segId: 'seg_mau_ovest_scrivania', defaultW: 1.2, defaultStart: 0.015, minW: 0.3 },
      { segId: 'seg_mau_ovest_pc', defaultW: 0.21, defaultStart: 1.235, minW: 0.08 },
    ],
    [
      { segId: 'seg_mau_ovest_muro_n' },
      { segId: 'seg_mau_ovest_spazio_pc' },
      { segId: 'seg_mau_ovest_muro_s' },
    ]
  );
  const mauArmchairPairW = hasSegOv('seg_mau_est_poltrona')
    ? readSegOv('seg_mau_est_poltrona', 0.66, 0.2, 1.5)
    : hasSegOv('seg_mau_sud_poltrona')
      ? readSegOv('seg_mau_sud_poltrona', 0.66, 0.2, 1.5)
      : 0.66;
  const mauEstLayout = solveWallSegLayout(
    0,
    mSouthZ,
    [
      { segId: 'seg_mau_est_scaffale', defaultW: 0.52, defaultStart: 0.16, minW: 0.15 },
      { segId: 'seg_mau_est_chitarra_ac', defaultW: 0.4, defaultStart: 0.76, minW: 0.1 },
      { segId: 'seg_mau_est_ukulele', defaultW: 0.22, defaultStart: 1.17, minW: 0.08 },
      { segId: 'seg_mau_est_chitarra_el', defaultW: 0.34, defaultStart: 1.45, minW: 0.1 },
      { segId: 'seg_mau_est_ampli', defaultW: 0.32, defaultStart: 1.82, minW: 0.1 },
      {
        segId: 'seg_mau_est_poltrona',
        defaultW: mauArmchairPairW,
        defaultStart: r3(mSouthZ - 0.42 - mauArmchairPairW / 2),
        minW: 0.2,
      },
    ],
    [
      { segId: 'seg_mau_est_muro_n' },
      { segId: 'seg_mau_est_spazio_1' },
      { segId: 'seg_mau_est_spazio_2' },
      { segId: 'seg_mau_est_spazio_3' },
      { segId: 'seg_mau_est_spazio_4' },
      { segId: 'seg_mau_est_spazio_5' },
      { segId: 'seg_mau_est_muro_s' },
    ]
  );
  const mauSudLayout = solveWallSegLayout(
    mDoorWallTotal,
    mSouthEastX,
    [
      { segId: 'seg_mau_sud_sedie', defaultW: 0.46, defaultStart: 2.35, minW: 0.15 },
      {
        segId: 'seg_mau_sud_poltrona',
        defaultW: mauArmchairPairW,
        defaultStart: r3(mSouthEastX - 0.42 - mauArmchairPairW / 2),
        minW: 0.2,
      },
    ],
    [{ segId: 'seg_mau_sud_muro_o' }, { segId: 'seg_mau_sud_spazio' }, { segId: 'seg_mau_sud_muro_e' }]
  );

  // Bagno Principale Nord & Sud
  const bpCenterZShared = r3((bagnoStartZ + bagnoEndZ) / 2);
  const bpFixturesCxDef = r3(eastWingBagniXAt(bpCenterZShared) - 0.46);
  const bpShowerX0Def = r3(
    Math.max(bagnoWestXAt(bagnoStartZ), bagnoWestXAt(bagnoStartZ + bpShowerD))
  );
  const bpNordLayout = solveWallSegLayout(
    bagnoWestXAt(bagnoStartZ),
    bagnoEastNorthX,
    [
      {
        segId: 'seg_bagno_nord_doccia',
        defaultW: bpShowerW,
        defaultStart: bpShowerX0Def,
        minW: 0.4,
        builtinExact: true,
      },
      {
        segId: 'seg_bagno_nord_wc',
        defaultW: 0.36,
        defaultStart: r3(bpFixturesCxDef - 0.18),
        minW: 0.2,
      },
    ],
    [
      { segId: 'seg_bagno_nord_muro_o' },
      { segId: 'seg_bagno_nord_spazio' },
      { segId: 'seg_bagno_nord_muro_e' },
    ]
  );
  const bpSudLayout = solveWallSegLayout(
    bagnoWestXAt(bagnoEndZ),
    bagnoEastSouthX,
    [
      {
        segId: 'seg_bagno_sud_mobile',
        defaultW: 1.05,
        defaultStart: r3(bagnoWestXAt(bagnoEndZ) + 0.36),
        minW: 0.3,
        builtinExact: true,
      },
      {
        segId: 'seg_bagno_sud_bidet',
        defaultW: 0.36,
        defaultStart: r3(bpFixturesCxDef - 0.18),
        minW: 0.2,
      },
    ],
    [
      { segId: 'seg_bagno_sud_muro_o' },
      { segId: 'seg_bagno_sud_spazio' },
      { segId: 'seg_bagno_sud_muro_e' },
    ]
  );

  // Bagno Ospiti Nord
  const ospWestNorthXShared = bagnoWestXAt(ospitiStartZ);
  const ospVanityStartDef = r3(ospWestNorthXShared + 0.27);
  const ospWcEndDef = r3(ospitiEastNorthX - 0.21);
  const ospMidSpanDef = Math.max(0.37, ospWcEndDef - 0.37 - (ospVanityStartDef + 0.86));
  const ospBidetStartDef = r3(ospVanityStartDef + 0.86 + (ospMidSpanDef - 0.37) / 2);
  const ospNordLayout = solveWallSegLayout(
    ospWestNorthXShared,
    ospitiEastNorthX,
    [
      {
        segId: 'seg_ospiti_nord_lavabo',
        defaultW: 0.86,
        defaultStart: ospVanityStartDef,
        minW: 0.3,
        builtinExact: true,
      },
      {
        segId: 'seg_ospiti_nord_bidet',
        defaultW: 0.37,
        defaultStart: ospBidetStartDef,
        minW: 0.2,
        builtinExact: true,
      },
      {
        segId: 'seg_ospiti_nord_wc',
        defaultW: 0.37,
        defaultStart: r3(ospWcEndDef - 0.37),
        minW: 0.2,
        builtinExact: true,
      },
    ],
    [
      { segId: 'seg_ospiti_nord_muro_o' },
      { segId: 'seg_ospiti_nord_spazio_1' },
      { segId: 'seg_ospiti_nord_spazio_2' },
      { segId: 'seg_ospiti_nord_muro_e' },
    ]
  );

  // Camera Matrimoniale Nord & Sud
  const matMidXShared = r3((matWestX + matEastX) / 2);
  const matDesiredOffShared = 1.82 / 2 + 0.14 + 0.55 / 2;
  const matMaxOffShared = Math.max(
    1.82 / 2 + 0.55 / 2 + 0.03,
    cfg.matrimonialeWidthM / 2 - 0.55 / 2 - 0.08
  );
  const matNsOffDef = r3(Math.min(matDesiredOffShared, matMaxOffShared));
  const matNordLayout = solveWallSegLayout(
    matWestX,
    matEastX,
    [
      {
        segId: 'seg_mat_nord_comodino_sx',
        defaultW: 0.55,
        defaultStart: r3(matMidXShared - matNsOffDef - 0.55 / 2),
        minW: 0.2,
      },
      {
        segId: 'seg_mat_nord_letto',
        defaultW: 1.82,
        defaultStart: r3(matMidXShared - 1.82 / 2),
        minW: 0.8,
      },
      {
        segId: 'seg_mat_nord_comodino_dx',
        defaultW: 0.55,
        defaultStart: r3(matMidXShared + matNsOffDef - 0.55 / 2),
        minW: 0.2,
      },
    ],
    [
      { segId: 'seg_mat_nord_muro_o' },
      { segId: 'seg_mat_nord_spazio_sx' },
      { segId: 'seg_mat_nord_spazio_dx' },
      { segId: 'seg_mat_nord_muro_e' },
    ]
  );
  const armadioWestGapShared = readSegOvZeroOk(
    'seg_mat_sud_muro_o',
    0.22,
    Math.max(0, cfg.matrimonialeWidthM - 1.0)
  );
  const armadioEastGapShared = readSegOvZeroOk(
    'seg_mat_sud_muro_e',
    0.02,
    Math.max(0, cfg.matrimonialeWidthM - armadioWestGapShared - 0.8)
  );
  const armadioWidthShared = r3(
    Math.max(0.8, cfg.matrimonialeWidthM - armadioWestGapShared - armadioEastGapShared)
  );
  const armadioGolaDef = 0.022;
  const armadioSeamGapDef = 0.004;
  const armadioDoorWeightsEOShared = [0.132, 0.145, 0.148, 0.148, 0.148, 0.148, 0.131];
  const armadioAvailDoorsWShared =
    armadioWidthShared - 4 * armadioGolaDef - 2 * armadioSeamGapDef;
  const armadioBaseDoorOE = [
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[6],
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[5],
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[4] + armadioSeamGapDef,
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[3],
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[2] + armadioSeamGapDef,
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[1],
    armadioAvailDoorsWShared * armadioDoorWeightsEOShared[0],
  ].map((w) => r3(w));
  armadioBaseDoorOE[6] = r3(
    Math.max(
      0.1,
      armadioWidthShared -
        (armadioBaseDoorOE.slice(0, 6).reduce((s, w) => s + w, 0) + 4 * armadioGolaDef)
    )
  );
  const armadioSegDefs = [
    { id: 'seg_mat_sud_armadio_anta_1', def: armadioBaseDoorOE[0] },
    { id: 'seg_mat_sud_armadio_gola_1', def: armadioGolaDef },
    { id: 'seg_mat_sud_armadio_anta_2', def: armadioBaseDoorOE[1] },
    { id: 'seg_mat_sud_armadio_anta_3', def: armadioBaseDoorOE[2] },
    { id: 'seg_mat_sud_armadio_gola_2', def: armadioGolaDef },
    { id: 'seg_mat_sud_armadio_anta_4', def: armadioBaseDoorOE[3] },
    { id: 'seg_mat_sud_armadio_anta_5', def: armadioBaseDoorOE[4] },
    { id: 'seg_mat_sud_armadio_gola_3', def: armadioGolaDef },
    { id: 'seg_mat_sud_armadio_anta_6', def: armadioBaseDoorOE[5] },
    { id: 'seg_mat_sud_armadio_gola_4', def: armadioGolaDef },
    { id: 'seg_mat_sud_armadio_anta_7', def: armadioBaseDoorOE[6] },
  ];
  const armadioRawSegs = armadioSegDefs.map((d) =>
    readSegOv(d.id, d.def, 0.005, armadioWidthShared)
  );
  const armadioRawSegSum = armadioRawSegs.reduce((s, v) => s + v, 0) || armadioWidthShared;
  const armadioSegScale = armadioWidthShared / armadioRawSegSum;
  const armadioSolvedSegs = armadioRawSegs.map((v, idx) =>
    idx === armadioRawSegs.length - 1
      ? r3(
          Math.max(
            0.005,
            armadioWidthShared -
              armadioRawSegs
                .slice(0, armadioRawSegs.length - 1)
                .reduce((s, x) => s + r3(x * armadioSegScale), 0)
          )
        )
      : r3(v * armadioSegScale)
  );
  markDriven('seg_mat_sud_muro_o', 'seg_mat_sud_muro_e', ...armadioSegDefs.map((d) => d.id));

  // Camera Roberta Nord, Est & Sud
  const robNordLayout = solveWallSegLayout(
    robWestX,
    matEastX,
    [
      { segId: 'seg_rob_nord_mobiletto', defaultW: 0.56, defaultStart: r3(robWestX + 0.2), minW: 0.2 },
      {
        segId: 'seg_rob_nord_scrivania',
        defaultW: 1.22,
        defaultStart: r3(matEastX - 1.04 - 1.22),
        minW: 0.3,
      },
    ],
    [{ segId: 'seg_rob_nord_muro_o' }, { segId: 'seg_rob_nord_spazio' }, { segId: 'seg_rob_nord_muro_e' }]
  );
  const robEstLayout = solveWallSegLayout(
    robDoorSouthCorniceEdgeZ,
    robEndZ,
    [
      {
        segId: 'seg_rob_est_tavolino',
        defaultW: 0.48,
        defaultStart: r3(robDoorEndZ + 0.16),
        minW: 0.15,
      },
    ],
    [{ segId: 'seg_rob_est_centro' }, { segId: 'seg_rob_est_sud' }]
  );
  const robSofaX0Def = r3(matEastX - 0.44 - 1.72);
  const robSudLayout = solveWallSegLayout(
    robWestX,
    matEastX,
    [
      {
        segId: 'seg_rob_sud_piantana',
        defaultW: 0.34,
        defaultStart: r3(robWestX + 0.42 - 0.34 / 2),
        minW: 0.1,
      },
      {
        segId: 'seg_rob_sud_stampante',
        defaultW: 0.62,
        defaultStart: r3(robSofaX0Def - 0.06 - 0.62),
        minW: 0.2,
      },
      {
        segId: 'seg_rob_sud_divano',
        defaultW: 1.72,
        defaultStart: robSofaX0Def,
        minW: 0.5,
      },
    ],
    [
      { segId: 'seg_rob_sud_muro_o' },
      { segId: 'seg_rob_sud_spazio_1' },
      { segId: 'seg_rob_sud_spazio_2' },
      { segId: 'seg_rob_sud_muro_e' },
    ]
  );

  const compositeWalls: MappaCompositeWallGroup[] = [
    ...(() => {
      const mauDeskMargin =
        mauDeskOrientation === 'nord' ? mauDeskNordLayout.gaps[0] : mauDeskOvestLayout.gaps[0];
      const mauDeskW =
        mauDeskOrientation === 'nord' ? mauDeskNordLayout.widths[0] : mauDeskOvestLayout.widths[0];
      const mauPcW =
        mauDeskOrientation === 'nord' ? mauDeskNordLayout.widths[1] : mauDeskOvestLayout.widths[1];
      const mauDeskPcGap =
        mauDeskOrientation === 'nord' ? mauDeskNordLayout.gaps[1] : mauDeskOvestLayout.gaps[1];
      const mauNordPcVetGap = mauDeskNordLayout.gaps[2];
      const mauVetGlassW = r3(Math.max(0.2, mVetrataWidth - 0.06 * 2 - 0.05 * 2)); // 1.195 m
      const mauNordTitleWest =
        mauDeskOrientation === 'nord'
          ? `${formatMappaMeasurement(mauDeskMargin)} + ${formatMappaMeasurement(mauDeskW)}${mauDeskPcGap >= 0.0005 ? ` + ${formatMappaMeasurement(mauDeskPcGap)}` : ''} + ${formatMappaMeasurement(mauPcW)}${mauNordPcVetGap >= 0.0005 ? ` + ${formatMappaMeasurement(mauNordPcVetGap)}` : ''}`
          : formatMappaMeasurement(mNorthWestWall);

      const mauShelfW = mauEstLayout.widths[0];
      const mauAcW = mauEstLayout.widths[1];
      const mauUkuW = mauEstLayout.widths[2];
      const mauElW = mauEstLayout.widths[3];
      const mauAmpW = mauEstLayout.widths[4];
      const mauArmchairW = mauEstLayout.widths[5];
      const mauEstGap0 = mauEstLayout.gaps[0];
      const mauEstGap1 = mauEstLayout.gaps[1];
      const mauEstGap2 = mauEstLayout.gaps[2];
      const mauEstGap3 = mauEstLayout.gaps[3];
      const mauEstGap4 = mauEstLayout.gaps[4];
      const mauEstGap5 = mauEstLayout.gaps[5];
      const mauEstGap6 = mauEstLayout.gaps[6];

      const mauFoldW = mauSudLayout.widths[0];
      const mauSudGap0 = mauSudLayout.gaps[0];
      const mauSudGap1 = mauSudLayout.gaps[1];
      const mauSudGap2 = mauSudLayout.gaps[2];

      const mauOvestPcSouthGap = mauDeskOvestLayout.gaps[2];

      return [
        {
          id: 'composite_mau_nord' as const,
          title: `Parete Nord Camera Maurizio (${mauNordTitleWest} + 6cm + 5cm + ${formatMappaMeasurement(mauVetGlassW)} + 5cm + 6cm + ${formatMappaMeasurement(mNorthEastWall)})`,
          roomId: 'camera_maurizio' as const,
          totalLengthM: mNorthTotal,
          x1: 0,
          z1: 0,
          x2: mEastX,
          z2: 0,
          nx: 0,
          nz: 1,
          heightM: H,
          segments: [
            ...(mauDeskOrientation === 'nord'
              ? [
                  {
                    id: 'seg_nord_muro_o',
                    label: `Muro ovest → scrivania (${formatMappaMeasurement(mauDeskMargin)})`,
                    shortLabel: 'Muro O',
                    lengthM: mauDeskMargin,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_nord_ovest',
                  },
                  {
                    id: 'seg_nord_scrivania',
                    label: `Scrivania Nera (${formatMappaMeasurement(mauDeskW)})`,
                    shortLabel: 'Scrivania',
                    lengthM: mauDeskW,
                    kind: 'furniture' as const,
                    targetKind: 'furniture' as const,
                    targetId: 'furn_mau_scrivania',
                  },
                  ...(mauDeskPcGap >= 0.0005
                    ? [
                        {
                          id: 'seg_nord_spazio_pc',
                          label: `Spazio scrivania → case PC (${formatMappaMeasurement(mauDeskPcGap)})`,
                          shortLabel: 'Spazio',
                          lengthM: mauDeskPcGap,
                          kind: 'wall' as const,
                          targetKind: 'face' as const,
                          targetId: 'face_mau_nord_ovest',
                        },
                      ]
                    : []),
                  {
                    id: 'seg_nord_pc',
                    label: `Case PC Fisso (${formatMappaMeasurement(mauPcW)})`,
                    shortLabel: 'Case PC',
                    lengthM: mauPcW,
                    kind: 'furniture' as const,
                    targetKind: 'furniture' as const,
                    targetId: 'furn_mau_pc_tower',
                  },
                  ...(mauNordPcVetGap >= 0.0005
                    ? [
                        {
                          id: 'seg_nord_muro_vet',
                          label: `Spazio case PC → vetrata (${formatMappaMeasurement(mauNordPcVetGap)})`,
                          shortLabel: 'Spazio',
                          lengthM: mauNordPcVetGap,
                          kind: 'wall' as const,
                          targetKind: 'face' as const,
                          targetId: 'face_mau_nord_ovest',
                        },
                      ]
                    : []),
                ]
              : [
                  {
                    id: 'seg_nord_ovest',
                    label: `Parete Nord (tratto ovest · ${formatMappaMeasurement(mNorthWestWall)})`,
                    shortLabel: 'Muro O',
                    lengthM: mNorthWestWall,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_nord_ovest',
                  },
                ]),
            {
              id: 'seg_nord_vetrata_cornice_est_o',
              label: `Cornice esterna ovest vetrata (${formatMappaMeasurement(mauVetOuterWM)})`,
              shortLabel: 'Corn. est. O',
              lengthM: mauVetOuterWM,
              kind: 'opening' as const,
              targetKind: 'opening' as const,
              targetId: 'op_vetrata_maurizio',
            },
            {
              id: 'seg_nord_vetrata_cornice_int_o',
              label: `Cornice interna ovest vetrata (${formatMappaMeasurement(mauVetInnerWM)})`,
              shortLabel: 'Corn. int. O',
              lengthM: mauVetInnerWM,
              kind: 'opening' as const,
              targetKind: 'opening' as const,
              targetId: 'op_vetrata_maurizio',
            },
            ...splitTwoLeafCenterSegs({
              idPrefix: 'seg_nord_vetrata',
              labelPrefix: 'Vetrata Camera Maurizio',
              pane1M: mauVetPane1M,
              centerMullionM: r3(mauVetCenter1M + mauVetCenter2M),
              center1M: mauVetCenter1M,
              center2M: mauVetCenter2M,
              pane2M: mauVetPane2M,
              targetKind: 'opening',
              targetId: 'op_vetrata_maurizio',
            }),
            {
              id: 'seg_nord_vetrata_cornice_int_e',
              label: `Cornice interna est vetrata (${formatMappaMeasurement(mauVetInnerEM)})`,
              shortLabel: 'Corn. int. E',
              lengthM: mauVetInnerEM,
              kind: 'opening' as const,
              targetKind: 'opening' as const,
              targetId: 'op_vetrata_maurizio',
            },
            {
              id: 'seg_nord_vetrata_cornice_est_e',
              label: `Cornice esterna est vetrata (${formatMappaMeasurement(mauVetOuterEM)})`,
              shortLabel: 'Corn. est. E',
              lengthM: mauVetOuterEM,
              kind: 'opening' as const,
              targetKind: 'opening' as const,
              targetId: 'op_vetrata_maurizio',
            },
            {
              id: 'seg_nord_est',
              label: `Parete Nord (tratto est · ${formatMappaMeasurement(mNorthEastWall)})`,
              shortLabel: 'Muro E',
              lengthM: mNorthEastWall,
              kind: 'wall' as const,
              targetKind: 'face' as const,
              targetId: 'face_mau_nord_est',
            },
          ],
        },
        {
          id: 'composite_mau_est' as const,
          title: `Parete Est Camera Maurizio (${mauEstGap0 >= 0.0005 ? `${formatMappaMeasurement(mauEstGap0)} + ` : ''}${formatMappaMeasurement(mauShelfW)} + ${formatMappaMeasurement(mauAcW)} + ${formatMappaMeasurement(mauUkuW)} + ${formatMappaMeasurement(mauElW)} + ${formatMappaMeasurement(mauAmpW)} + ${formatMappaMeasurement(mauArmchairW)}${mauEstGap6 >= 0.0005 ? ` + ${formatMappaMeasurement(mauEstGap6)}` : ''})`,
          roomId: 'camera_maurizio' as const,
          totalLengthM: r3(mSouthZ),
          x1: mEastX,
          z1: 0,
          x2: mSouthEastX,
          z2: mSouthZ,
          nx: mEastWallNx,
          nz: mEastWallNz,
          heightM: H,
          segments: [
            ...(mauEstGap0 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_muro_n',
                    label: `Muro nord → scaffale (${formatMappaMeasurement(mauEstGap0)})`,
                    shortLabel: 'Muro N',
                    lengthM: mauEstGap0,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
            {
              id: 'seg_mau_est_scaffale',
              label: `Scaffale Metallico 4 Ripiani (${formatMappaMeasurement(mauShelfW)})`,
              shortLabel: 'Scaffale',
              lengthM: mauShelfW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_scaffale',
            },
            ...(mauEstGap1 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_spazio_1',
                    label: `Spazio scaffale → chitarra acustica (${formatMappaMeasurement(mauEstGap1)})`,
                    shortLabel: 'Spazio',
                    lengthM: mauEstGap1,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
            {
              id: 'seg_mau_est_chitarra_ac',
              label: `Chitarra Acustica (${formatMappaMeasurement(mauAcW)})`,
              shortLabel: 'Chit. Ac.',
              lengthM: mauAcW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_chitarra_acustica',
            },
            ...(mauEstGap2 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_spazio_2',
                    label: `Spazio chitarra ac. → ukulele (${formatMappaMeasurement(mauEstGap2)})`,
                    shortLabel: 'Spazio',
                    lengthM: mauEstGap2,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
            {
              id: 'seg_mau_est_ukulele',
              label: `Ukulele (${formatMappaMeasurement(mauUkuW)})`,
              shortLabel: 'Ukulele',
              lengthM: mauUkuW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_ukulele',
            },
            ...(mauEstGap3 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_spazio_3',
                    label: `Spazio ukulele → chitarra elettrica (${formatMappaMeasurement(mauEstGap3)})`,
                    shortLabel: 'Spazio',
                    lengthM: mauEstGap3,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
            {
              id: 'seg_mau_est_chitarra_el',
              label: `Chitarra Elettrica (${formatMappaMeasurement(mauElW)})`,
              shortLabel: 'Chit. El.',
              lengthM: mauElW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_chitarra_elettrica',
            },
            ...(mauEstGap4 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_spazio_4',
                    label: `Spazio chitarra el. → amplificatore (${formatMappaMeasurement(mauEstGap4)})`,
                    shortLabel: 'Spazio',
                    lengthM: mauEstGap4,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
            {
              id: 'seg_mau_est_ampli',
              label: `Amplificatore Chitarra (${formatMappaMeasurement(mauAmpW)})`,
              shortLabel: 'Ampli',
              lengthM: mauAmpW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_ampli',
            },
            ...(mauEstGap5 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_spazio_5',
                    label: `Spazio amplificatore → poltrona (${formatMappaMeasurement(mauEstGap5)})`,
                    shortLabel: 'Spazio',
                    lengthM: mauEstGap5,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
            {
              id: 'seg_mau_est_poltrona',
              label: `Poltrona Nera (${formatMappaMeasurement(mauArmchairW)})`,
              shortLabel: 'Poltrona',
              lengthM: mauArmchairW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_poltrona',
            },
            ...(mauEstGap6 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_est_muro_s',
                    label: `Poltrona → muro sud (${formatMappaMeasurement(mauEstGap6)})`,
                    shortLabel: 'Muro S',
                    lengthM: mauEstGap6,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_est',
                  },
                ]
              : []),
          ],
        },
        {
          id: 'composite_mau_sud' as const,
          title: `Parete Sud Camera Maurizio (${mauSudGap0 >= 0.0005 ? `${formatMappaMeasurement(mauSudGap0)} + ` : ''}${formatMappaMeasurement(mauFoldW)}${mauSudGap1 >= 0.0005 ? ` + ${formatMappaMeasurement(mauSudGap1)}` : ''} + ${formatMappaMeasurement(mauArmchairW)}${mauSudGap2 >= 0.0005 ? ` + ${formatMappaMeasurement(mauSudGap2)}` : ''})`,
          roomId: 'camera_maurizio' as const,
          totalLengthM: mSouthTotal,
          x1: mDoorWallTotal,
          z1: mSouthZ,
          x2: mSouthEastX,
          z2: mSouthZ,
          nx: 0,
          nz: -1,
          heightM: H,
          segments: [
            ...(mauSudGap0 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_sud_muro_o',
                    label: `Rientranza → sedie pieghevoli (${formatMappaMeasurement(mauSudGap0)})`,
                    shortLabel: 'Muro O',
                    lengthM: mauSudGap0,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_sud',
                  },
                ]
              : []),
            {
              id: 'seg_mau_sud_sedie',
              label: `Sedie Pieghevoli Bianche (${formatMappaMeasurement(mauFoldW)})`,
              shortLabel: 'Sedie',
              lengthM: mauFoldW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_sedie_pieghevoli',
            },
            ...(mauSudGap1 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_sud_spazio',
                    label: `Spazio sedie → poltrona (${formatMappaMeasurement(mauSudGap1)})`,
                    shortLabel: 'Spazio',
                    lengthM: mauSudGap1,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_sud',
                  },
                ]
              : []),
            {
              id: 'seg_mau_sud_poltrona',
              label: `Poltrona Nera (${formatMappaMeasurement(mauArmchairW)})`,
              shortLabel: 'Poltrona',
              lengthM: mauArmchairW,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_mau_poltrona',
            },
            ...(mauSudGap2 >= 0.0005
              ? [
                  {
                    id: 'seg_mau_sud_muro_e',
                    label: `Poltrona → muro est (${formatMappaMeasurement(mauSudGap2)})`,
                    shortLabel: 'Muro E',
                    lengthM: mauSudGap2,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_sud',
                  },
                ]
              : []),
          ],
        },
        ...(mauDeskOrientation === 'ovest'
          ? [
              {
                id: 'composite_mau_ovest' as const,
                title: `Parete Ovest Camera Maurizio (${formatMappaMeasurement(mauDeskMargin)} + ${formatMappaMeasurement(mauDeskW)}${mauDeskPcGap >= 0.0005 ? ` + ${formatMappaMeasurement(mauDeskPcGap)}` : ''} + ${formatMappaMeasurement(mauPcW)}${mauOvestPcSouthGap >= 0.0005 ? ` + ${formatMappaMeasurement(mauOvestPcSouthGap)}` : ''})`,
                roomId: 'camera_maurizio' as const,
                totalLengthM: mWestLen,
                x1: 0,
                z1: 0,
                x2: 0,
                z2: mDoorZ,
                nx: 1,
                nz: 0,
                heightM: H,
                segments: [
                  {
                    id: 'seg_mau_ovest_muro_n',
                    label: `Muro nord → scrivania (${formatMappaMeasurement(mauDeskMargin)})`,
                    shortLabel: 'Muro N',
                    lengthM: mauDeskMargin,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_ovest',
                  },
                  {
                    id: 'seg_mau_ovest_scrivania',
                    label: `Scrivania Nera (${formatMappaMeasurement(mauDeskW)})`,
                    shortLabel: 'Scrivania',
                    lengthM: mauDeskW,
                    kind: 'furniture' as const,
                    targetKind: 'furniture' as const,
                    targetId: 'furn_mau_scrivania',
                  },
                  ...(mauDeskPcGap >= 0.0005
                    ? [
                        {
                          id: 'seg_mau_ovest_spazio_pc',
                          label: `Spazio scrivania → case PC (${formatMappaMeasurement(mauDeskPcGap)})`,
                          shortLabel: 'Spazio',
                          lengthM: mauDeskPcGap,
                          kind: 'wall' as const,
                          targetKind: 'face' as const,
                          targetId: 'face_mau_ovest',
                        },
                      ]
                    : []),
                  {
                    id: 'seg_mau_ovest_pc',
                    label: `Case PC Fisso (${formatMappaMeasurement(mauPcW)})`,
                    shortLabel: 'Case PC',
                    lengthM: mauPcW,
                    kind: 'furniture' as const,
                    targetKind: 'furniture' as const,
                    targetId: 'furn_mau_pc_tower',
                  },
                  ...(mauOvestPcSouthGap >= 0.0005
                    ? [
                        {
                          id: 'seg_mau_ovest_muro_s',
                          label: `Case PC → porta (${formatMappaMeasurement(mauOvestPcSouthGap)})`,
                          shortLabel: 'Muro S',
                          lengthM: mauOvestPcSouthGap,
                          kind: 'wall' as const,
                          targetKind: 'face' as const,
                          targetId: 'face_mau_ovest',
                        },
                      ]
                    : []),
                ],
              },
            ]
          : []),
        {
          id: 'composite_mau_porta' as const,
          title: `Parete Porta Camera Maurizio (${mauDoorBareWestLenM >= 0.0005 ? `${formatMappaMeasurement(mauDoorBareWestLenM)} + ` : ''}${mauDoorWestCorniceLenM >= 0.0005 ? `${formatMappaMeasurement(mauDoorWestCorniceLenM)} + ` : ''}${formatMappaMeasurement(mDoorWidth)}${mauDoorEastCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(mauDoorEastCorniceLenM)}` : ''}${mauDoorBareEastLenM >= 0.0005 ? ` + ${formatMappaMeasurement(mauDoorBareEastLenM)}` : ''})`,
          roomId: 'camera_maurizio' as const,
          totalLengthM: mDoorWallTotal,
          x1: 0,
          z1: mDoorZ,
          x2: mDoorWallTotal,
          z2: mDoorZ,
          nx: 0,
          nz: -1,
          heightM: H,
          segments: [
            ...(mauDoorBareWestLenM >= 0.0005
              ? [
                  {
                    id: 'seg_porta_spalla_o',
                    label: `Spalla Ovest → cornice (${formatMappaMeasurement(mauDoorBareWestLenM)} · ${formatMappaMeasurement(mDoorSpallaW)} con cornice)`,
                    shortLabel: 'Muro O',
                    lengthM: mauDoorBareWestLenM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_spalla_ovest',
                  },
                ]
              : []),
            ...(mauDoorWestCorniceLenM >= 0.0005
              ? [
                  {
                    id: 'seg_porta_cornice_o',
                    label: `Cornice ovest porta Maurizio (${formatMappaMeasurement(mauDoorWestCorniceLenM)})`,
                    shortLabel: 'Cornice O',
                    lengthM: mauDoorWestCorniceLenM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_porta_maurizio',
                  },
                ]
              : []),
            {
              id: 'seg_porta_anta',
              label: 'Porta Camera Maurizio',
              shortLabel: 'Porta',
              lengthM: mDoorWidth,
              kind: 'opening' as const,
              targetKind: 'opening' as const,
              targetId: 'op_porta_maurizio',
            },
            ...(mauDoorEastCorniceLenM >= 0.0005
              ? [
                  {
                    id: 'seg_porta_cornice_e',
                    label: `Cornice est porta Maurizio (${formatMappaMeasurement(mauDoorEastCorniceLenM)})`,
                    shortLabel: 'Cornice E',
                    lengthM: mauDoorEastCorniceLenM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_porta_maurizio',
                  },
                ]
              : []),
            ...(mauDoorBareEastLenM >= 0.0005
              ? [
                  {
                    id: 'seg_porta_spalla_e',
                    label: `Spalla Est oltre cornice (${formatMappaMeasurement(mauDoorBareEastLenM)} · ${formatMappaMeasurement(mDoorSpallaE)} con cornice)`,
                    shortLabel: 'Muro E',
                    lengthM: mauDoorBareEastLenM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_mau_spalla_est',
                  },
                ]
              : []),
          ],
        },
      ];
    })(),
    {
      id: 'composite_corr_porta',
      title: `Parete Nord Corridoio (${corrNorthBareWestLenM >= 0.0005 ? `${formatMappaMeasurement(corrNorthBareWestLenM)} + ` : ''}${corrNorthWestCorniceLenM >= 0.0005 ? `${formatMappaMeasurement(corrNorthWestCorniceLenM)} + ` : ''}${formatMappaMeasurement(mDoorWidth)}${corrNorthEastCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(corrNorthEastCorniceLenM)}` : ''}${corrNorthBareEastLenM >= 0.0005 ? ` + ${formatMappaMeasurement(corrNorthBareEastLenM)}` : ''})`,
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
        ...(corrNorthBareWestLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_spalla_o',
                label: `Spalla Ovest → cornice (${formatMappaMeasurement(corrNorthBareWestLenM)} · ${formatMappaMeasurement(mDoorSpallaW)} con cornice)`,
                shortLabel: 'Muro O',
                lengthM: corrNorthBareWestLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_spalla_ovest',
              },
            ]
          : []),
        ...(corrNorthWestCorniceLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_porta_cornice_o',
                label: `Cornice ovest porta Maurizio (${formatMappaMeasurement(corrNorthWestCorniceLenM)})`,
                shortLabel: 'Cornice O',
                lengthM: corrNorthWestCorniceLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_maurizio_sud',
              },
            ]
          : []),
        {
          id: 'seg_corr_porta_anta',
          label: 'Porta Camera Maurizio',
          shortLabel: 'Porta',
          lengthM: mDoorWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_porta_maurizio_sud',
        },
        ...(corrNorthEastCorniceLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_porta_cornice_e',
                label: `Cornice est porta Maurizio (${formatMappaMeasurement(corrNorthEastCorniceLenM)})`,
                shortLabel: 'Cornice E',
                lengthM: corrNorthEastCorniceLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_maurizio_sud',
              },
            ]
          : []),
        ...(corrNorthBareEastLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_spalla_e',
                label: `Spalla Est oltre cornice (${formatMappaMeasurement(corrNorthBareEastLenM)} · ${formatMappaMeasurement(mCorrDoorSpallaE)} con cornice)`,
                shortLabel: 'Muro E',
                lengthM: corrNorthBareEastLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_spalla_est',
              },
            ]
          : []),
      ],
    },
    {
      id: 'composite_corr_est',
      title: `Parete Est Corridoio (${formatMappaMeasurement(corrEstBareNorthLenM)} + ${formatMappaMeasurement(corrEstBagnoCorniceNLenM)} + ${formatMappaMeasurement(bagnoDoorWidth)} + ${formatMappaMeasurement(corrEstBagnoCorniceSLenM)} + ${formatMappaMeasurement(corrEstBareCenterLenM)} + ${formatMappaMeasurement(corrEstOspitiCorniceNLenM)} + ${formatMappaMeasurement(ospitiDoorWidth)} + ${formatMappaMeasurement(corrEstOspitiCorniceSLenM)} + ${formatMappaMeasurement(corrEstBareSouthLenM)})`,
      roomId: 'corridoio',
      totalLengthM: corrExactLenM,
      x1: corrRecessEastX,
      z1: corrStartZ,
      x2: corrSouthEastX,
      z2: corrEndZ,
      nx: corrEastWallCorrNx,
      nz: corrEastWallCorrNz,
      heightM: H,
      segments: [
        ...(corrEstBareNorthLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_nord',
                label: `Parete Est → cornice Bagno Princ. (${formatMappaMeasurement(corrEstBareNorthLenM)} · ${formatMappaMeasurement(corrBagnoNorthWallLen)} con cornice)`,
                shortLabel: 'Muro N',
                lengthM: corrEstBareNorthLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_est_nord',
              },
            ]
          : []),
        ...(corrEstBagnoCorniceNLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_bagno_cornice_n',
                label: `Cornice nord porta Bagno Princ. (${formatMappaMeasurement(corrEstBagnoCorniceNLenM)})`,
                shortLabel: 'Cornice N',
                lengthM: corrEstBagnoCorniceNLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_bagno_corr',
              },
            ]
          : []),
        {
          id: 'seg_corr_est_porta_bagno',
          label: 'Porta Bagno Principale',
          shortLabel: 'B. Princ.',
          lengthM: bagnoDoorWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_porta_bagno_corr',
        },
        ...(corrEstBagnoCorniceSLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_bagno_cornice_s',
                label: `Cornice sud porta Bagno Princ. (${formatMappaMeasurement(corrEstBagnoCorniceSLenM)})`,
                shortLabel: 'Cornice S',
                lengthM: corrEstBagnoCorniceSLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_bagno_corr',
              },
            ]
          : []),
        ...(corrEstBareCenterLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_centro',
                label: `Tra cornici Bagno Princ. e Ospiti (${formatMappaMeasurement(corrEstBareCenterLenM)} · ${formatMappaMeasurement(corrBagnoInterWallLen)} con cornici)`,
                shortLabel: 'Centro',
                lengthM: corrEstBareCenterLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_est_centro',
              },
            ]
          : []),
        ...(corrEstOspitiCorniceNLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_ospiti_cornice_n',
                label: `Cornice nord porta Bagno Ospiti (${formatMappaMeasurement(corrEstOspitiCorniceNLenM)})`,
                shortLabel: 'Cornice N',
                lengthM: corrEstOspitiCorniceNLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_ospiti_corr',
              },
            ]
          : []),
        {
          id: 'seg_corr_est_porta_ospiti',
          label: 'Porta Bagno Ospiti',
          shortLabel: 'B. Ospiti',
          lengthM: ospitiDoorWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_porta_ospiti_corr',
        },
        ...(corrEstOspitiCorniceSLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_ospiti_cornice_s',
                label: `Cornice sud porta Bagno Ospiti (${formatMappaMeasurement(corrEstOspitiCorniceSLenM)})`,
                shortLabel: 'Cornice S',
                lengthM: corrEstOspitiCorniceSLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_ospiti_corr',
              },
            ]
          : []),
        ...(corrEstBareSouthLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_est_sud',
                label: `Parete Est Sud oltre cornice (${formatMappaMeasurement(corrEstBareSouthLenM)} · ${formatMappaMeasurement(corrBagnoSouthWallLen)} con cornice)`,
                shortLabel: 'Muro S',
                lengthM: corrEstBareSouthLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_est_sud',
              },
            ]
          : []),
      ],
    },
    {
      id: 'composite_corr_sud',
      title: `Parete Sud Corridoio (${corrSudBareWestLenM >= 0.0005 ? `${formatMappaMeasurement(corrSudBareWestLenM)} + ` : ''}${corrSudWestCorniceLenM >= 0.0005 ? `${formatMappaMeasurement(corrSudWestCorniceLenM)} + ` : ''}${formatMappaMeasurement(corrDoorWidth)}${corrSudEastCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(corrSudEastCorniceLenM)}` : ''}${corrSudBareEastLenM >= 0.0005 ? ` + ${formatMappaMeasurement(corrSudBareEastLenM)}` : ''})`,
      roomId: 'corridoio',
      totalLengthM: corrSouthEastX,
      x1: 0,
      z1: corrEndZ,
      x2: corrSouthEastX,
      z2: corrEndZ,
      nx: 0,
      nz: -1,
      heightM: H,
      segments: [
        ...(corrSudBareWestLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_sud_spalla_o',
                label: `Spalla Ovest → cornice (${formatMappaMeasurement(corrSudBareWestLenM)} · ${formatMappaMeasurement(corrDoorSpallaW)} con cornice)`,
                shortLabel: 'Muro O',
                lengthM: corrSudBareWestLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_sud_spalla_o',
              },
            ]
          : []),
        ...(corrSudWestCorniceLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_sud_cornice_o',
                label: `Cornice ovest porta corridoio (${formatMappaMeasurement(corrSudWestCorniceLenM)})`,
                shortLabel: 'Cornice O',
                lengthM: corrSudWestCorniceLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_corridoio',
              },
            ]
          : []),
        {
          id: 'seg_corr_sud_porta',
          label: 'Porta Corridoio',
          shortLabel: 'Porta Corr.',
          lengthM: corrDoorWidth,
          kind: 'opening',
          targetKind: 'opening',
          targetId: 'op_porta_corridoio',
        },
        ...(corrSudEastCorniceLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_sud_cornice_e',
                label: `Cornice est porta corridoio (${formatMappaMeasurement(corrSudEastCorniceLenM)})`,
                shortLabel: 'Cornice E',
                lengthM: corrSudEastCorniceLenM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_corridoio',
              },
            ]
          : []),
        ...(corrSudBareEastLenM >= 0.0005
          ? [
              {
                id: 'seg_corr_sud_spalla_e',
                label: `Spalla Est oltre cornice (${formatMappaMeasurement(corrSudBareEastLenM)} · ${formatMappaMeasurement(corrDoorSpallaE)} con cornice)`,
                shortLabel: 'Muro E',
                lengthM: corrSudBareEastLenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_corr_sud_spalla_e',
              },
            ]
          : []),
      ],
    },
      ...(() => {
        const bpShowerW = bpNordLayout.widths[0];
        const bpWcW = bpNordLayout.widths[1];
        const bagnoNordTotalM = r3(Math.max(0.2, bagnoEastNorthX - bagnoWestXAt(bagnoStartZ)));
        const bagnoNordShowerGapM = bpNordLayout.gaps[0];
        const bagnoNordShowerToWcM = bpNordLayout.gaps[1];
        const bagnoNordWcToEastM = bpNordLayout.gaps[2];

        const bagnoEstWallLenM = r3(
          Math.hypot(bagnoEastSouthX - bagnoEastNorthX, cfg.bagnoPrincipaleLenM)
        );

        const bpVanityW = bpSudLayout.widths[0];
        const bpBidetW = bpSudLayout.widths[1];
        const bagnoSudTotalM = r3(Math.max(0.2, bagnoEastSouthX - bagnoWestXAt(bagnoEndZ)));
        const bagnoSudWestToVanityM = bpSudLayout.gaps[0];
        const bagnoSudVanityToBidetM = bpSudLayout.gaps[1];
        const bagnoSudBidetToEastM = bpSudLayout.gaps[2];

        return [
          {
            id: 'composite_bagno_nord' as const,
            title: `Parete Nord Bagno Principale (${bagnoNordShowerGapM >= 0.0005 ? `${formatMappaMeasurement(bagnoNordShowerGapM)} + ` : ''}${formatMappaMeasurement(bpShowerW)}${bagnoNordShowerToWcM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoNordShowerToWcM)}` : ''} + ${formatMappaMeasurement(bpWcW)}${bagnoNordWcToEastM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoNordWcToEastM)}` : ''})`,
            roomId: 'bagno_principale' as const,
            totalLengthM: bagnoNordTotalM,
            x1: bagnoWestXAt(bagnoStartZ),
            z1: bagnoStartZ,
            x2: bagnoEastNorthX,
            z2: bagnoStartZ,
            nx: 0,
            nz: 1,
            heightM: H,
            segments: [
              ...(bagnoNordShowerGapM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_nord_muro_o',
                      label: `Muro ovest → doccia (${formatMappaMeasurement(bagnoNordShowerGapM)})`,
                      shortLabel: 'Muro O',
                      lengthM: bagnoNordShowerGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_bagno_nord_doccia',
                label: `Box Doccia (lato lungo · ${formatMappaMeasurement(bpShowerW)})`,
                shortLabel: 'Doccia',
                lengthM: bpShowerW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_bagno_box_doccia',
                isBuiltinExact: true,
              },
              ...(bagnoNordShowerToWcM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_nord_spazio',
                      label: `Spazio doccia → WC (${formatMappaMeasurement(bagnoNordShowerToWcM)})`,
                      shortLabel: 'Spazio',
                      lengthM: bagnoNordShowerToWcM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_bagno_nord_wc',
                label: `WC Sospeso (${formatMappaMeasurement(bpWcW)})`,
                shortLabel: 'WC',
                lengthM: bpWcW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_bagno_wc',
              },
              ...(bagnoNordWcToEastM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_nord_muro_e',
                      label: `Spazio WC → muro est (${formatMappaMeasurement(bagnoNordWcToEastM)})`,
                      shortLabel: 'Muro E',
                      lengthM: bagnoNordWcToEastM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_nord',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_bagno_est' as const,
            title: `Parete Est Bagno Principale (${bagnoEstNorthToPensileM >= 0.0005 ? `${formatMappaMeasurement(bagnoEstNorthToPensileM)} + ` : ''}${formatMappaMeasurement(bpPensileW)}${bagnoEstPensileToWinM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoEstPensileToWinM)}` : ''} + ${formatMappaMeasurement(bagnoWinOuterNM)} + ${formatMappaMeasurement(bagnoWinInnerNM)} + ${formatMappaMeasurement(bagnoWinGlassW)} + ${formatMappaMeasurement(bagnoWinInnerSM)} + ${formatMappaMeasurement(bagnoWinOuterSM)}${bagnoEstWinToSouthM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoEstWinToSouthM)}` : ''})`,
            roomId: 'bagno_principale' as const,
            totalLengthM: bagnoEstWallLenM,
            x1: bagnoEastNorthX,
            z1: bagnoStartZ,
            x2: bagnoEastSouthX,
            z2: bagnoEndZ,
            nx: bagniEastNx,
            nz: bagniEastNz,
            heightM: H,
            segments: [
              ...(bagnoEstNorthToPensileM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_est_muro_n',
                      label: `Muro nord → pensile (${formatMappaMeasurement(bagnoEstNorthToPensileM)})`,
                      shortLabel: 'Muro N',
                      lengthM: bagnoEstNorthToPensileM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_est',
                    },
                  ]
                : []),
              {
                id: 'seg_bagno_est_pensile',
                label: `Pensile Bagno Rovere (${formatMappaMeasurement(bpPensileW)})`,
                shortLabel: 'Pensile',
                lengthM: bpPensileW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_bagno_pensile',
              },
              ...(bagnoEstPensileToWinM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_est_spazio',
                      label: `Spazio pensile → cornice esterna (${formatMappaMeasurement(bagnoEstPensileToWinM)})`,
                      shortLabel: 'Spazio',
                      lengthM: bagnoEstPensileToWinM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_est',
                    },
                  ]
                : []),
              {
                id: 'seg_bagno_est_cornice_est_n',
                label: `Cornice esterna nord finestra (${formatMappaMeasurement(bagnoWinOuterNM)})`,
                shortLabel: 'Corn. est. N',
                lengthM: bagnoWinOuterNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_principale',
              },
              {
                id: 'seg_bagno_est_cornice_int_n',
                label: `Cornice interna nord finestra (${formatMappaMeasurement(bagnoWinInnerNM)})`,
                shortLabel: 'Corn. int. N',
                lengthM: bagnoWinInnerNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_principale',
              },
              {
                id: 'seg_bagno_est_finestra',
                label: `Finestra Bagno Principale (vetro · ${formatMappaMeasurement(bagnoWinGlassW)})`,
                shortLabel: 'Finestra',
                lengthM: bagnoWinGlassW,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_principale',
              },
              {
                id: 'seg_bagno_est_cornice_int_s',
                label: `Cornice interna sud finestra (${formatMappaMeasurement(bagnoWinInnerSM)})`,
                shortLabel: 'Corn. int. S',
                lengthM: bagnoWinInnerSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_principale',
              },
              {
                id: 'seg_bagno_est_cornice_est_s',
                label: `Cornice esterna sud finestra (${formatMappaMeasurement(bagnoWinOuterSM)})`,
                shortLabel: 'Corn. est. S',
                lengthM: bagnoWinOuterSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_principale',
              },
              ...(bagnoEstWinToSouthM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_est_muro_s',
                      label: `Muro finestra → muro sud (${formatMappaMeasurement(bagnoEstWinToSouthM)})`,
                      shortLabel: 'Muro S',
                      lengthM: bagnoEstWinToSouthM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_est',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_bagno_sud' as const,
            title: `Parete Sud Bagno Principale (${bagnoSudWestToVanityM >= 0.0005 ? `${formatMappaMeasurement(bagnoSudWestToVanityM)} + ` : ''}${formatMappaMeasurement(bpVanityW)}${bagnoSudVanityToBidetM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoSudVanityToBidetM)}` : ''} + ${formatMappaMeasurement(bpBidetW)}${bagnoSudBidetToEastM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoSudBidetToEastM)}` : ''})`,
            roomId: 'bagno_principale' as const,
            totalLengthM: bagnoSudTotalM,
            x1: bagnoWestXAt(bagnoEndZ),
            z1: bagnoEndZ,
            x2: bagnoEastSouthX,
            z2: bagnoEndZ,
            nx: 0,
            nz: -1,
            heightM: H,
            segments: [
              ...(bagnoSudWestToVanityM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_sud_muro_o',
                      label: `Muro ovest → mobile bagno (${formatMappaMeasurement(bagnoSudWestToVanityM)})`,
                      shortLabel: 'Muro O',
                      lengthM: bagnoSudWestToVanityM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_bagno_sud_mobile',
                label: `Mobile Bagno Rovere (${formatMappaMeasurement(bpVanityW)})`,
                shortLabel: 'Mobile',
                lengthM: bpVanityW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_bagno_mobile',
                isBuiltinExact: true,
              },
              ...(bagnoSudVanityToBidetM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_sud_spazio',
                      label: `Spazio mobile → bidet (${formatMappaMeasurement(bagnoSudVanityToBidetM)})`,
                      shortLabel: 'Spazio',
                      lengthM: bagnoSudVanityToBidetM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_bagno_sud_bidet',
                label: `Bidet Sospeso (${formatMappaMeasurement(bpBidetW)})`,
                shortLabel: 'Bidet',
                lengthM: bpBidetW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_bagno_bidet',
              },
              ...(bagnoSudBidetToEastM >= 0.0005
                ? [
                    {
                      id: 'seg_bagno_sud_muro_e',
                      label: `Spazio bidet → muro est (${formatMappaMeasurement(bagnoSudBidetToEastM)})`,
                      shortLabel: 'Muro E',
                      lengthM: bagnoSudBidetToEastM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_bagno_sud',
                    },
                  ]
                : []),
            ],
          },
        ];
      })(),
      {
        id: 'composite_bagno_ovest',
        title: `Parete Ovest Bagno Principale (${formatMappaMeasurement(bpShowerD)}${bagnoWestBareNorthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoWestBareNorthLenM)}` : ''}${bagnoWestNorthCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoWestNorthCorniceLenM)}` : ''} + ${formatMappaMeasurement(bagnoDoorWidth)}${bagnoWestSouthCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoWestSouthCorniceLenM)}` : ''}${bagnoWestBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(bagnoWestBareSouthLenM)}` : ''})`,
        roomId: 'bagno_principale',
        totalLengthM: bagnoOvestWallLenM,
        x1: bagnoWestXAt(bagnoStartZ),
        z1: bagnoStartZ,
        x2: bagnoWestXAt(bagnoEndZ),
        z2: bagnoEndZ,
        nx: corrEastWallBagnoNx,
        nz: corrEastWallBagnoNz,
        heightM: H,
        segments: [
          {
            id: 'seg_bagno_ovest_doccia',
            label: `Box Doccia (lato corto · ${formatMappaMeasurement(bpShowerD)})`,
            shortLabel: 'Doccia',
            lengthM: bpShowerD,
            kind: 'furniture',
            targetKind: 'furniture',
            targetId: 'furn_bagno_box_doccia',
            isBuiltinExact: true,
          },
          ...(bagnoWestBareNorthLenM >= 0.0005
            ? [
                {
                  id: 'seg_bagno_ovest_nord',
                  label: `Parete Ovest doccia → cornice (${formatMappaMeasurement(bagnoWestBareNorthLenM)} · ${formatMappaMeasurement(bagnoWestAfterShowerM)} con cornice)`,
                  shortLabel: 'Muro N',
                  lengthM: bagnoWestBareNorthLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_bagno_ovest_nord',
                },
              ]
            : []),
          ...(bagnoWestNorthCorniceLenM >= 0.0005
            ? [
                {
                  id: 'seg_bagno_ovest_cornice_n',
                  label: `Cornice nord porta Bagno Principale (${formatMappaMeasurement(bagnoWestNorthCorniceLenM)})`,
                  shortLabel: 'Cornice N',
                  lengthM: bagnoWestNorthCorniceLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_bagno',
                },
              ]
            : []),
          {
            id: 'seg_bagno_ovest_porta',
            label: 'Porta Bagno Principale',
            shortLabel: 'Porta Bagno',
            lengthM: bagnoDoorWidth,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_porta_bagno',
          },
          ...(bagnoWestSouthCorniceLenM >= 0.0005
            ? [
                {
                  id: 'seg_bagno_ovest_cornice_s',
                  label: `Cornice sud porta Bagno Principale (${formatMappaMeasurement(bagnoWestSouthCorniceLenM)})`,
                  shortLabel: 'Cornice S',
                  lengthM: bagnoWestSouthCorniceLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_bagno',
                },
              ]
            : []),
          ...(bagnoWestBareSouthLenM >= 0.0005
            ? [
                {
                  id: 'seg_bagno_ovest_sud',
                  label: `Parete Ovest tratto sud oltre cornice (${formatMappaMeasurement(bagnoWestBareSouthLenM)} · ${formatMappaMeasurement(r3(bagnoEndZ - bagnoDoorEndZ))} con cornice)`,
                  shortLabel: 'Muro S',
                  lengthM: bagnoWestBareSouthLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_bagno_ovest_sud',
                },
              ]
            : []),
        ],
      },
      ...(() => {
        const ospWestNorthX = ospWestNorthXShared;
        const ospVanityW = ospNordLayout.widths[0];
        const ospBidetW = ospNordLayout.widths[1];
        const ospWcW = ospNordLayout.widths[2];
        const ospNordMuroOM = ospNordLayout.gaps[0];
        const ospNordSpazio1M = ospNordLayout.gaps[1];
        const ospNordSpazio2M = ospNordLayout.gaps[2];
        const ospNordMuroEM = ospNordLayout.gaps[3];

        return [
          {
            id: 'composite_ospiti_nord' as const,
            title: `Parete Nord Bagno Ospiti (${ospNordMuroOM >= 0.0005 ? `${formatMappaMeasurement(ospNordMuroOM)} + ` : ''}${formatMappaMeasurement(ospVanityW)}${ospNordSpazio1M >= 0.0005 ? ` + ${formatMappaMeasurement(ospNordSpazio1M)}` : ''} + ${formatMappaMeasurement(ospBidetW)}${ospNordSpazio2M >= 0.0005 ? ` + ${formatMappaMeasurement(ospNordSpazio2M)}` : ''} + ${formatMappaMeasurement(ospWcW)}${ospNordMuroEM >= 0.0005 ? ` + ${formatMappaMeasurement(ospNordMuroEM)}` : ''})`,
            roomId: 'bagno_ospiti' as const,
            totalLengthM: ospitiNorthTotalM,
            x1: ospWestNorthX,
            z1: ospitiStartZ,
            x2: ospitiEastNorthX,
            z2: ospitiStartZ,
            nx: 0,
            nz: 1,
            heightM: H,
            segments: [
              ...(ospNordMuroOM >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_nord_muro_o',
                      label: `Muro ovest → lavabo (${formatMappaMeasurement(ospNordMuroOM)})`,
                      shortLabel: 'Muro O',
                      lengthM: ospNordMuroOM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_ospiti_nord_lavabo',
                label: `Lavabo 86 × 38cm`,
                shortLabel: 'Lavabo',
                lengthM: ospVanityW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_mobile',
                isBuiltinExact: true,
              },
              ...(ospNordSpazio1M >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_nord_spazio_1',
                      label: `Spazio lavabo → bidet (${formatMappaMeasurement(ospNordSpazio1M)})`,
                      shortLabel: 'Spazio',
                      lengthM: ospNordSpazio1M,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_ospiti_nord_bidet',
                label: `Bidet (${formatMappaMeasurement(ospBidetW)})`,
                shortLabel: 'Bidet',
                lengthM: ospBidetW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_bidet',
                isBuiltinExact: true,
              },
              ...(ospNordSpazio2M >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_nord_spazio_2',
                      label: `Spazio bidet → WC (${formatMappaMeasurement(ospNordSpazio2M)})`,
                      shortLabel: 'Spazio',
                      lengthM: ospNordSpazio2M,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_ospiti_nord_wc',
                label: `WC (${formatMappaMeasurement(ospWcW)})`,
                shortLabel: 'WC',
                lengthM: ospWcW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_wc',
                isBuiltinExact: true,
              },
              ...(ospNordMuroEM >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_nord_muro_e',
                      label: `Spazio WC → muro est (${formatMappaMeasurement(ospNordMuroEM)})`,
                      shortLabel: 'Muro E',
                      lengthM: ospNordMuroEM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_nord',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_ospiti_est' as const,
            title: `Parete Est Bagno Ospiti (${ospitiNorthEffM >= 0.0005 ? `${formatMappaMeasurement(ospitiNorthEffM)} + ` : ''}${formatMappaMeasurement(ospitiWinOuterNM)} + ${formatMappaMeasurement(ospitiWinInnerNM)} + ${formatMappaMeasurement(ospitiWinGlassW)} + ${formatMappaMeasurement(ospitiWinInnerSM)} + ${formatMappaMeasurement(ospitiWinOuterSM)}${ospitiEstMidWallLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiEstMidWallLenM)}` : ''} + ${formatMappaMeasurement(ospitiShowerEastLenM)})`,
            roomId: 'bagno_ospiti' as const,
            totalLengthM: ospitiEstWallLenM,
            x1: ospitiEastNorthX,
            z1: ospitiStartZ,
            x2: ospitiEastSouthX,
            z2: ospitiEndZ,
            nx: ospitiEastNx,
            nz: ospitiEastNz,
            heightM: H,
            segments: [
              ...(ospitiNorthEffM >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_est_muro_n',
                      label: `Muro nord → cornice esterna (${formatMappaMeasurement(ospitiNorthEffM)})`,
                      shortLabel: 'Muro N',
                      lengthM: ospitiNorthEffM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_est',
                    },
                  ]
                : []),
              {
                id: 'seg_ospiti_est_cornice_est_n',
                label: `Cornice esterna nord finestra (${formatMappaMeasurement(ospitiWinOuterNM)})`,
                shortLabel: 'Corn. est. N',
                lengthM: ospitiWinOuterNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_ospiti',
              },
              {
                id: 'seg_ospiti_est_cornice_int_n',
                label: `Cornice interna nord finestra (${formatMappaMeasurement(ospitiWinInnerNM)})`,
                shortLabel: 'Corn. int. N',
                lengthM: ospitiWinInnerNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_ospiti',
              },
              {
                id: 'seg_ospiti_est_finestra',
                label: `Finestra Bagno Ospiti (vetro · ${formatMappaMeasurement(ospitiWinGlassW)})`,
                shortLabel: 'Finestra',
                lengthM: ospitiWinGlassW,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_ospiti',
              },
              {
                id: 'seg_ospiti_est_cornice_int_s',
                label: `Cornice interna sud finestra (${formatMappaMeasurement(ospitiWinInnerSM)})`,
                shortLabel: 'Corn. int. S',
                lengthM: ospitiWinInnerSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_ospiti',
              },
              {
                id: 'seg_ospiti_est_cornice_est_s',
                label: `Cornice esterna sud finestra (${formatMappaMeasurement(ospitiWinOuterSM)})`,
                shortLabel: 'Corn. est. S',
                lengthM: ospitiWinOuterSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_finestra_bagno_ospiti',
              },
              ...(ospitiEstMidWallLenM >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_est_muro_s',
                      label: `Muro finestra → doccia (${formatMappaMeasurement(ospitiEstMidWallLenM)})`,
                      shortLabel: 'Muro',
                      lengthM: ospitiEstMidWallLenM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_est',
                    },
                  ]
                : []),
              {
                id: 'seg_ospiti_est_doccia',
                label: `Box Doccia (lato Est · ${formatMappaMeasurement(ospitiShowerEastLenM)})`,
                shortLabel: 'Doccia',
                lengthM: ospitiShowerEastLenM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_box_doccia',
              },
            ],
          },
          {
            id: 'composite_ospiti_sud' as const,
            title: `Parete Sud Bagno Ospiti (${formatMappaMeasurement(ospitiColonnaOpenW)} + ${formatMappaMeasurement(ospitiColonnaDoorW)}${ospitiSouthMidWallLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiSouthMidWallLenM)}` : ''} + ${formatMappaMeasurement(ospitiShowerSouthLenM)})`,
            roomId: 'bagno_ospiti' as const,
            totalLengthM: ospitiSouthTotalM,
            x1: bagnoWestXAt(ospitiEndZ),
            z1: ospitiEndZ,
            x2: ospitiEastSouthX,
            z2: ospitiEndZ,
            nx: 0,
            nz: -1,
            heightM: H,
            segments: [
              {
                id: 'seg_ospiti_sud_colonna_vano',
                label: `Armadio Lavanderia · vano aperto (${formatMappaMeasurement(ospitiColonnaOpenW)})`,
                shortLabel: 'Vano lav.',
                lengthM: ospitiColonnaOpenW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_colonna',
              },
              {
                id: 'seg_ospiti_sud_colonna_anta',
                label: `Armadio Lavanderia · colonna con anta (${formatMappaMeasurement(ospitiColonnaDoorW)})`,
                shortLabel: 'Anta arm.',
                lengthM: ospitiColonnaDoorW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_colonna',
              },
              ...(ospitiSouthMidWallLenM >= 0.0005
                ? [
                    {
                      id: 'seg_ospiti_sud_muro',
                      label: `Parete libera lavanderia → doccia (${formatMappaMeasurement(ospitiSouthMidWallLenM)})`,
                      shortLabel: 'Muro',
                      lengthM: ospitiSouthMidWallLenM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_ospiti_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_ospiti_sud_doccia',
                label: `Box Doccia (lato Sud · ${formatMappaMeasurement(ospitiShowerSouthLenM)})`,
                shortLabel: 'Doccia',
                lengthM: ospitiShowerSouthLenM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_ospiti_box_doccia',
              },
            ],
          },
        ];
      })(),
      {
        id: 'composite_ospiti_ovest',
        title: `Parete Ovest Bagno Ospiti (${ospitiWestBareNorthLenM >= 0.0005 ? `${formatMappaMeasurement(ospitiWestBareNorthLenM)} + ` : ''}${ospitiWestNorthCorniceLenM >= 0.0005 ? `${formatMappaMeasurement(ospitiWestNorthCorniceLenM)} + ` : ''}${formatMappaMeasurement(ospitiDoorWidth)}${ospitiWestSouthCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiWestSouthCorniceLenM)}` : ''}${ospitiWestBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiWestBareSouthLenM)}` : ''}${ospitiWestColonnaLenM >= 0.0005 ? ` + ${formatMappaMeasurement(ospitiWestColonnaLenM)}` : ''})`,
        roomId: 'bagno_ospiti',
        totalLengthM: ospitiOvestWallLenM,
        x1: bagnoWestXAt(ospitiStartZ),
        z1: ospitiStartZ,
        x2: bagnoWestXAt(ospitiEndZ),
        z2: ospitiEndZ,
        nx: corrEastWallBagnoNx,
        nz: corrEastWallBagnoNz,
        heightM: H,
        segments: [
          ...(ospitiWestBareNorthLenM >= 0.0005
            ? [
                {
                  id: 'seg_ospiti_ovest_nord',
                  label: `Parete Ovest tratto nord → cornice (${formatMappaMeasurement(ospitiWestBareNorthLenM)} · ${formatMappaMeasurement(r3(ospitiDoorStartZ - ospitiStartZ))} con cornice)`,
                  shortLabel: 'Muro N',
                  lengthM: ospitiWestBareNorthLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_ospiti_ovest_nord',
                },
              ]
            : []),
          ...(ospitiWestNorthCorniceLenM >= 0.0005
            ? [
                {
                  id: 'seg_ospiti_ovest_cornice_n',
                  label: `Cornice nord porta Bagno Ospiti (${formatMappaMeasurement(ospitiWestNorthCorniceLenM)})`,
                  shortLabel: 'Cornice N',
                  lengthM: ospitiWestNorthCorniceLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ospiti',
                },
              ]
            : []),
          {
            id: 'seg_ospiti_ovest_porta',
            label: 'Porta Bagno Ospiti',
            shortLabel: 'Porta Ospiti',
            lengthM: ospitiDoorWidth,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_porta_ospiti',
          },
          ...(ospitiWestSouthCorniceLenM >= 0.0005
            ? [
                {
                  id: 'seg_ospiti_ovest_cornice_s',
                  label: `Cornice sud porta Bagno Ospiti (${formatMappaMeasurement(ospitiWestSouthCorniceLenM)})`,
                  shortLabel: 'Cornice S',
                  lengthM: ospitiWestSouthCorniceLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ospiti',
                },
              ]
            : []),
          ...(ospitiWestBareSouthLenM >= 0.0005
            ? [
                {
                  id: 'seg_ospiti_ovest_sud',
                  label: `Parete Ovest cornice → lavanderia (${formatMappaMeasurement(ospitiWestBareSouthLenM)} · ${formatMappaMeasurement(r3(ospitiColonnaStartZ - ospitiDoorEndZ))} con cornice)`,
                  shortLabel: 'Muro S',
                  lengthM: ospitiWestBareSouthLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_ospiti_ovest_sud',
                },
              ]
            : []),
          ...(ospitiWestColonnaLenM >= 0.0005
            ? [
                {
                  id: 'seg_ospiti_ovest_colonna',
                  label: `Armadio Lavanderia Nicchia (lato Ovest · ${formatMappaMeasurement(ospitiWestColonnaLenM)})`,
                  shortLabel: 'Lavanderia',
                  lengthM: ospitiWestColonnaLenM,
                  kind: 'furniture' as const,
                  targetKind: 'furniture' as const,
                  targetId: 'furn_ospiti_colonna',
                },
              ]
            : []),
        ],
      },
      {
        id: 'composite_corr_ovest',
        title: `Parete Ovest Corridoio (${formatMappaMeasurement(corrOvestBareNorthLenM)} + ${formatMappaMeasurement(corrOvestMatCorniceNLenM)} + ${formatMappaMeasurement(matDoorWidth)} + ${formatMappaMeasurement(corrOvestMatCorniceSLenM)} + ${formatMappaMeasurement(corrOvestBareCenterLenM)} + ${formatMappaMeasurement(corrOvestRobCorniceNLenM)} + ${formatMappaMeasurement(robDoorWidth)} + ${formatMappaMeasurement(corrOvestRobCorniceSLenM)} + ${formatMappaMeasurement(corrOvestBareSouthLenM)})`,
        roomId: 'corridoio',
        totalLengthM: corrExactLenM,
        x1: 0,
        z1: corrStartZ,
        x2: 0,
        z2: corrEndZ,
        nx: 1,
        nz: 0,
        heightM: H,
        segments: [
          ...(corrOvestBareNorthLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_nord',
                  label: `Spalla Nord → cornice Matrimoniale (${formatMappaMeasurement(corrOvestBareNorthLenM)} · ${formatMappaMeasurement(corrMatNorthWallLen)} con cornice)`,
                  shortLabel: 'Muro N',
                  lengthM: corrOvestBareNorthLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_corr_ovest_nord',
                },
              ]
            : []),
          ...(corrOvestMatCorniceNLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_mat_cornice_n',
                  label: `Cornice nord porta Matrimoniale (${formatMappaMeasurement(corrOvestMatCorniceNLenM)})`,
                  shortLabel: 'Cornice N',
                  lengthM: corrOvestMatCorniceNLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_matrimoniale_corr',
                },
              ]
            : []),
          {
            id: 'seg_corr_ovest_porta_mat',
            label: 'Porta Matrimoniale',
            shortLabel: 'Porta Mat.',
            lengthM: matDoorWidth,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_porta_matrimoniale_corr',
          },
          ...(corrOvestMatCorniceSLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_mat_cornice_s',
                  label: `Cornice sud porta Matrimoniale (${formatMappaMeasurement(corrOvestMatCorniceSLenM)})`,
                  shortLabel: 'Cornice S',
                  lengthM: corrOvestMatCorniceSLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_matrimoniale_corr',
                },
              ]
            : []),
          ...(corrOvestBareCenterLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_centro',
                  label: `Tra cornici Matrimoniale e Roberta (${formatMappaMeasurement(corrOvestBareCenterLenM)} · ${formatMappaMeasurement(corrMatRobInterWallLen)} con cornici)`,
                  shortLabel: 'Centro',
                  lengthM: corrOvestBareCenterLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_corr_ovest_centro',
                },
              ]
            : []),
          ...(corrOvestRobCorniceNLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_rob_cornice_n',
                  label: `Cornice nord porta Roberta (${formatMappaMeasurement(corrOvestRobCorniceNLenM)})`,
                  shortLabel: 'Cornice N',
                  lengthM: corrOvestRobCorniceNLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_roberta_corr',
                },
              ]
            : []),
          {
            id: 'seg_corr_ovest_porta_rob',
            label: 'Porta Camera Roberta',
            shortLabel: 'Porta Rob.',
            lengthM: robDoorWidth,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_porta_roberta_corr',
          },
          ...(corrOvestRobCorniceSLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_rob_cornice_s',
                  label: `Cornice sud porta Roberta (${formatMappaMeasurement(corrOvestRobCorniceSLenM)})`,
                  shortLabel: 'Cornice S',
                  lengthM: corrOvestRobCorniceSLenM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_roberta_corr',
                },
              ]
            : []),
          ...(corrOvestBareSouthLenM >= 0.0005
            ? [
                {
                  id: 'seg_corr_ovest_sud',
                  label: `Parete Ovest oltre cornice Roberta (${formatMappaMeasurement(corrOvestBareSouthLenM)} · ${formatMappaMeasurement(r3(corrEndZ - robDoorEndZ))} con cornice)`,
                  shortLabel: 'Muro S',
                  lengthM: corrOvestBareSouthLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_corr_ovest_sud',
                },
              ]
            : []),
        ],
      },
      ...(() => {
        const matBedW = matNordLayout.widths[1];
        const matNsSxW = matNordLayout.widths[0];
        const matNsDxW = matNordLayout.widths[2];
        const matNordMuroOM = matNordLayout.gaps[0];
        const matNordSpazioSxM = matNordLayout.gaps[1];
        const matNordSpazioDxM = matNordLayout.gaps[2];
        const matNordMuroEM = matNordLayout.gaps[3];

        const armadioWestGapM = armadioWestGapShared;
        const armadioEastGapM = armadioEastGapShared;
        const armadioWidthM = armadioWidthShared;
        const armadioSegments: MappaCompositeSegment[] = armadioSegDefs.map((d, idx) => {
          const w = armadioSolvedSegs[idx];
          const isGola = d.id.includes('_gola_');
          const num = d.id.split('_').pop() || '';
          const label = isGola
            ? `Gola ${num} verticale (${formatMappaMeasurement(w)})`
            : idx === 0
              ? `Anta 1 ovest (${formatMappaMeasurement(w)})`
              : idx === armadioSegDefs.length - 1
                ? `Anta 7 est (${formatMappaMeasurement(w)})`
                : `Anta ${num} (${formatMappaMeasurement(w)})`;
          return {
            id: d.id,
            label,
            shortLabel: isGola ? `Gola ${num}` : `Anta ${num}`,
            lengthM: w,
            kind: 'furniture',
            targetKind: 'furniture',
            targetId: 'furn_mat_armadio',
          };
        });

        return [
          {
            id: 'composite_mat_nord' as const,
            title: `Parete Nord Matrimoniale (${matNordMuroOM >= 0.0005 ? `${formatMappaMeasurement(matNordMuroOM)} + ` : ''}${formatMappaMeasurement(matNsSxW)}${matNordSpazioSxM >= 0.0005 ? ` + ${formatMappaMeasurement(matNordSpazioSxM)}` : ''} + ${formatMappaMeasurement(matBedW)}${matNordSpazioDxM >= 0.0005 ? ` + ${formatMappaMeasurement(matNordSpazioDxM)}` : ''} + ${formatMappaMeasurement(matNsDxW)}${matNordMuroEM >= 0.0005 ? ` + ${formatMappaMeasurement(matNordMuroEM)}` : ''})`,
            roomId: 'camera_matrimoniale' as const,
            totalLengthM: cfg.matrimonialeWidthM,
            x1: matWestX,
            z1: 0,
            x2: matEastX,
            z2: 0,
            nx: 0,
            nz: 1,
            heightM: H,
            segments: [
              ...(matNordMuroOM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_nord_muro_o',
                      label: `Muro ovest → comodino sx (${formatMappaMeasurement(matNordMuroOM)})`,
                      shortLabel: 'Muro O',
                      lengthM: matNordMuroOM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_mat_nord_comodino_sx',
                label: `Comodino Sinistro (${formatMappaMeasurement(matNsSxW)})`,
                shortLabel: 'Comod. sx',
                lengthM: matNsSxW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_mat_comodino_sx',
              },
              ...(matNordSpazioSxM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_nord_spazio_sx',
                      label: `Spazio comodino sx → letto (${formatMappaMeasurement(matNordSpazioSxM)})`,
                      shortLabel: 'Spazio',
                      lengthM: matNordSpazioSxM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_mat_nord_letto',
                label: `Letto Matrimoniale (${formatMappaMeasurement(matBedW)})`,
                shortLabel: 'Letto',
                lengthM: matBedW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_mat_letto',
              },
              ...(matNordSpazioDxM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_nord_spazio_dx',
                      label: `Spazio letto → comodino dx (${formatMappaMeasurement(matNordSpazioDxM)})`,
                      shortLabel: 'Spazio',
                      lengthM: matNordSpazioDxM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_mat_nord_comodino_dx',
                label: `Comodino Destro (${formatMappaMeasurement(matNsDxW)})`,
                shortLabel: 'Comod. dx',
                lengthM: matNsDxW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_mat_comodino_dx',
              },
              ...(matNordMuroEM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_nord_muro_e',
                      label: `Spazio comodino dx → muro est (${formatMappaMeasurement(matNordMuroEM)})`,
                      shortLabel: 'Muro E',
                      lengthM: matNordMuroEM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_nord',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_mat_est' as const,
            title: `Parete Est Matrimoniale (${formatMappaMeasurement(matComoFromNorthM)} + ${formatMappaMeasurement(matComoWidthM)}${matEstSpazioDopoComoM >= 0.0005 ? ` + ${formatMappaMeasurement(matEstSpazioDopoComoM)}` : ''}${matEstNorthCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(matEstNorthCorniceLenM)}` : ''} + ${formatMappaMeasurement(matDoorWidth)}${matEstSouthCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(matEstSouthCorniceLenM)}` : ''}${matEstBareSouthLenM >= 0.0005 ? ` + ${formatMappaMeasurement(matEstBareSouthLenM)}` : ''})`,
            roomId: 'camera_matrimoniale' as const,
            totalLengthM: matEndZ,
            x1: matEastX,
            z1: 0,
            x2: matEastX,
            z2: matEndZ,
            nx: -1,
            nz: 0,
            heightM: H,
            segments: [
              {
                id: 'seg_mat_est_muro_n',
                label: `Muro nord → Comò (${formatMappaMeasurement(matComoFromNorthM)})`,
                shortLabel: 'Muro N',
                lengthM: matComoFromNorthM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_mat_est_nord',
              },
              {
                id: 'seg_mat_est_como',
                label: `Comò 3 cassetti tortora (${formatMappaMeasurement(matComoWidthM)})`,
                shortLabel: 'Comò',
                lengthM: matComoWidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_mat_como',
              },
              ...(matEstSpazioDopoComoM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_est_spazio',
                      label: `Spazio Comò → cornice porta (${formatMappaMeasurement(matEstSpazioDopoComoM)})`,
                      shortLabel: 'Spazio',
                      lengthM: matEstSpazioDopoComoM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_est_nord',
                    },
                  ]
                : []),
              ...(matEstNorthCorniceLenM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_est_cornice_n',
                      label: `Cornice nord porta Matrimoniale (${formatMappaMeasurement(matEstNorthCorniceLenM)})`,
                      shortLabel: 'Cornice N',
                      lengthM: matEstNorthCorniceLenM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_porta_matrimoniale',
                    },
                  ]
                : []),
              {
                id: 'seg_mat_est_porta',
                label: 'Porta Camera Matrimoniale',
                shortLabel: 'Porta',
                lengthM: matDoorWidth,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_matrimoniale',
              },
              ...(matEstSouthCorniceLenM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_est_cornice_s',
                      label: `Cornice sud porta Matrimoniale (${formatMappaMeasurement(matEstSouthCorniceLenM)})`,
                      shortLabel: 'Cornice S',
                      lengthM: matEstSouthCorniceLenM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_porta_matrimoniale',
                    },
                  ]
                : []),
              ...(matEndZ > matEstSouthCorniceEdgeZ + 0.005
                ? [
                    {
                      id: 'seg_mat_est_sud',
                      label: `Parete Est oltre cornice (${formatMappaMeasurement(matEstBareSouthLenM)} · ${formatMappaMeasurement(r3(matEndZ - matDoorEndZ))} con cornice)`,
                      shortLabel: 'Muro S',
                      lengthM: matEstBareSouthLenM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_est_sud',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_mat_sud' as const,
            title: `Parete Sud Matrimoniale (${armadioWestGapM >= 0.0005 ? `${formatMappaMeasurement(armadioWestGapM)} + ` : ''}${formatMappaMeasurement(armadioWidthM)}${armadioEastGapM >= 0.0005 ? ` + ${formatMappaMeasurement(armadioEastGapM)}` : ''})`,
            roomId: 'camera_matrimoniale' as const,
            totalLengthM: cfg.matrimonialeWidthM,
            x1: matWestX,
            z1: matEndZ,
            x2: matEastX,
            z2: matEndZ,
            nx: 0,
            nz: -1,
            heightM: H,
            segments: [
              ...(armadioWestGapM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_sud_muro_o',
                      label: `Muro ovest → armadio (${formatMappaMeasurement(armadioWestGapM)})`,
                      shortLabel: 'Muro O',
                      lengthM: armadioWestGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_sud',
                    },
                  ]
                : []),
              ...armadioSegments,
              ...(armadioEastGapM >= 0.0005
                ? [
                    {
                      id: 'seg_mat_sud_muro_e',
                      label: `Armadio → muro est (${formatMappaMeasurement(armadioEastGapM)})`,
                      shortLabel: 'Muro E',
                      lengthM: armadioEastGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_mat_sud',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_mat_ovest' as const,
            title: `Parete Ovest Matrimoniale (${formatMappaMeasurement(matVetrataNorthWallM)} + 6cm + 5cm + ${formatMappaMeasurement(matVetGlassW)} + 5cm + 6cm + ${formatMappaMeasurement(matVetrataSouthWallM)})`,
            roomId: 'camera_matrimoniale' as const,
            totalLengthM: matEndZ,
            x1: matWestX,
            z1: 0,
            x2: matWestX,
            z2: matEndZ,
            nx: 1,
            nz: 0,
            heightM: H,
            segments: [
              {
                id: 'seg_mat_ovest_nord',
                label: `Parete Ovest (tratto nord · ${formatMappaMeasurement(matVetrataNorthWallM)})`,
                shortLabel: 'Muro N',
                lengthM: matVetrataNorthWallM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_mat_ovest_nord',
              },
              {
                id: 'seg_mat_ovest_cornice_est_n',
                label: `Cornice esterna nord vetrata (${formatMappaMeasurement(matVetOuterNM)})`,
                shortLabel: 'Corn. est. N',
                lengthM: matVetOuterNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_matrimoniale',
              },
              {
                id: 'seg_mat_ovest_cornice_int_n',
                label: `Cornice interna nord vetrata (${formatMappaMeasurement(matVetInnerNM)})`,
                shortLabel: 'Corn. int. N',
                lengthM: matVetInnerNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_matrimoniale',
              },
              ...splitTwoLeafCenterSegs({
                idPrefix: 'seg_mat_ovest_vetrata',
                labelPrefix: 'Vetrata Camera Matrimoniale',
                pane1M: matVetPane1M,
                centerMullionM: r3(matVetCenter1M + matVetCenter2M),
                center1M: matVetCenter1M,
                center2M: matVetCenter2M,
                pane2M: matVetPane2M,
                targetKind: 'opening',
                targetId: 'op_vetrata_matrimoniale',
              }),
              {
                id: 'seg_mat_ovest_cornice_int_s',
                label: `Cornice interna sud vetrata (${formatMappaMeasurement(matVetInnerSM)})`,
                shortLabel: 'Corn. int. S',
                lengthM: matVetInnerSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_matrimoniale',
              },
              {
                id: 'seg_mat_ovest_cornice_est_s',
                label: `Cornice esterna sud vetrata (${formatMappaMeasurement(matVetOuterSM)})`,
                shortLabel: 'Corn. est. S',
                lengthM: matVetOuterSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_matrimoniale',
              },
              {
                id: 'seg_mat_ovest_sud',
                label: `Parete Ovest (tratto sud · ${formatMappaMeasurement(matVetrataSouthWallM)})`,
                shortLabel: 'Muro S',
                lengthM: matVetrataSouthWallM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_mat_ovest_sud',
              },
            ],
          },
        ];
      })(),
      ...(() => {
        const robMobW = robNordLayout.widths[0];
        const robDeskW = robNordLayout.widths[1];
        const robNordMuroOM = robNordLayout.gaps[0];
        const robNordSpazioM = robNordLayout.gaps[1];
        const robNordMuroEM = robNordLayout.gaps[2];

        const robSideTableW = robEstLayout.widths[0];
        const robEstCentroM = robEstLayout.gaps[0];
        const robEstMuroSM = robEstLayout.gaps[1];

        const robLampW = robSudLayout.widths[0];
        const robPrinterW = robSudLayout.widths[1];
        const robSofaW = robSudLayout.widths[2];
        const robSudMuroOM = robSudLayout.gaps[0];
        const robSudSpazio1M = robSudLayout.gaps[1];
        const robSudSpazio2M = robSudLayout.gaps[2];
        const robSudMuroEM = robSudLayout.gaps[3];

        // Parete Ovest (Nord -> Sud): 4cm + Tenda Bianca + 4cm
        const robCurtainGapM = 0.04;
        const robCurtainW = r3(Math.max(0, cfg.robertaLenM - robCurtainGapM * 2));

        return [
          {
            id: 'composite_rob_nord' as const,
            title: `Parete Nord Camera Roberta (${robNordMuroOM >= 0.0005 ? `${formatMappaMeasurement(robNordMuroOM)} + ` : ''}${formatMappaMeasurement(robMobW)}${robNordSpazioM >= 0.0005 ? ` + ${formatMappaMeasurement(robNordSpazioM)}` : ''} + ${formatMappaMeasurement(robDeskW)}${robNordMuroEM >= 0.0005 ? ` + ${formatMappaMeasurement(robNordMuroEM)}` : ''})`,
            roomId: 'camera_roberta' as const,
            totalLengthM: cfg.robertaWidthM,
            x1: robWestX,
            z1: robStartZ,
            x2: matEastX,
            z2: robStartZ,
            nx: 0,
            nz: 1,
            heightM: H,
            segments: [
              ...(robNordMuroOM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_nord_muro_o',
                      label: `Muro ovest → mobiletto (${formatMappaMeasurement(robNordMuroOM)})`,
                      shortLabel: 'Muro O',
                      lengthM: robNordMuroOM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_nord_mobiletto',
                label: `Mobiletto Alto Tortora (${formatMappaMeasurement(robMobW)})`,
                shortLabel: 'Mobiletto',
                lengthM: robMobW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_rob_mobiletto',
              },
              ...(robNordSpazioM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_nord_spazio',
                      label: `Spazio mobiletto → scrivania (${formatMappaMeasurement(robNordSpazioM)})`,
                      shortLabel: 'Spazio',
                      lengthM: robNordSpazioM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_nord',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_nord_scrivania',
                label: `Scrivania Tortora (${formatMappaMeasurement(robDeskW)})`,
                shortLabel: 'Scrivania',
                lengthM: robDeskW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_rob_scrivania',
              },
              ...(robNordMuroEM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_nord_muro_e',
                      label: `Spazio scrivania → muro est (${formatMappaMeasurement(robNordMuroEM)})`,
                      shortLabel: 'Muro E',
                      lengthM: robNordMuroEM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_nord',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_rob_est' as const,
            title: `Parete Est Camera Roberta (${robEstBareNorthLenM >= 0.0005 ? `${formatMappaMeasurement(robEstBareNorthLenM)} + ` : ''}${robEstNorthCorniceLenM >= 0.0005 ? `${formatMappaMeasurement(robEstNorthCorniceLenM)} + ` : ''}${formatMappaMeasurement(robDoorWidth)}${robEstSouthCorniceLenM >= 0.0005 ? ` + ${formatMappaMeasurement(robEstSouthCorniceLenM)}` : ''}${robEstCentroM >= 0.0005 ? ` + ${formatMappaMeasurement(robEstCentroM)}` : ''} + ${formatMappaMeasurement(robSideTableW)}${robEstMuroSM >= 0.0005 ? ` + ${formatMappaMeasurement(robEstMuroSM)}` : ''})`,
            roomId: 'camera_roberta' as const,
            totalLengthM: cfg.robertaLenM,
            x1: matEastX,
            z1: robStartZ,
            x2: matEastX,
            z2: robEndZ,
            nx: -1,
            nz: 0,
            heightM: H,
            segments: [
              ...(robEstBareNorthLenM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_est_nord',
                      label: `Parete Est tratto nord → cornice (${formatMappaMeasurement(robEstBareNorthLenM)} · ${formatMappaMeasurement(r3(robDoorStartZ - robStartZ))} con cornice)`,
                      shortLabel: 'Muro N',
                      lengthM: robEstBareNorthLenM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_est_nord',
                    },
                  ]
                : []),
              ...(robEstNorthCorniceLenM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_est_cornice_n',
                      label: `Cornice nord porta Camera Roberta (${formatMappaMeasurement(robEstNorthCorniceLenM)})`,
                      shortLabel: 'Cornice N',
                      lengthM: robEstNorthCorniceLenM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_porta_roberta',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_est_porta',
                label: 'Porta Camera Roberta',
                shortLabel: 'Porta',
                lengthM: robDoorWidth,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_porta_roberta',
              },
              ...(robEstSouthCorniceLenM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_est_cornice_s',
                      label: `Cornice sud porta Camera Roberta (${formatMappaMeasurement(robEstSouthCorniceLenM)})`,
                      shortLabel: 'Cornice S',
                      lengthM: robEstSouthCorniceLenM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_porta_roberta',
                    },
                  ]
                : []),
              ...(robEstCentroM >= 0.0005 && robEndZ > robDoorSouthCorniceEdgeZ + 0.005
                ? [
                    {
                      id: 'seg_rob_est_centro',
                      label: `Parete Est cornice → tavolino (${formatMappaMeasurement(robEstCentroM)})`,
                      shortLabel: 'Spazio',
                      lengthM: robEstCentroM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_est_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_est_tavolino',
                label: `Tavolino Tortora (${formatMappaMeasurement(robSideTableW)})`,
                shortLabel: 'Tavolino',
                lengthM: robSideTableW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_rob_tavolino',
              },
              ...(robEstMuroSM >= 0.0005 && robEndZ > robDoorSouthCorniceEdgeZ + 0.005
                ? [
                    {
                      id: 'seg_rob_est_sud',
                      label: `Parete Est tavolino → muro sud (${formatMappaMeasurement(robEstMuroSM)})`,
                      shortLabel: 'Muro S',
                      lengthM: robEstMuroSM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_est_sud',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_rob_sud' as const,
            title: `Parete Sud Camera Roberta (${robSudMuroOM >= 0.0005 ? `${formatMappaMeasurement(robSudMuroOM)} + ` : ''}${formatMappaMeasurement(robLampW)}${robSudSpazio1M >= 0.0005 ? ` + ${formatMappaMeasurement(robSudSpazio1M)}` : ''} + ${formatMappaMeasurement(robPrinterW)}${robSudSpazio2M >= 0.0005 ? ` + ${formatMappaMeasurement(robSudSpazio2M)}` : ''} + ${formatMappaMeasurement(robSofaW)}${robSudMuroEM >= 0.0005 ? ` + ${formatMappaMeasurement(robSudMuroEM)}` : ''})`,
            roomId: 'camera_roberta' as const,
            totalLengthM: cfg.robertaWidthM,
            x1: robWestX,
            z1: robEndZ,
            x2: matEastX,
            z2: robEndZ,
            nx: 0,
            nz: -1,
            heightM: H,
            segments: [
              ...(robSudMuroOM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_sud_muro_o',
                      label: `Muro ovest → piantana (${formatMappaMeasurement(robSudMuroOM)})`,
                      shortLabel: 'Muro O',
                      lengthM: robSudMuroOM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_sud_piantana',
                label: `Piantana Paralume Bianco (${formatMappaMeasurement(robLampW)})`,
                shortLabel: 'Piantana',
                lengthM: robLampW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_rob_lampada_terra',
              },
              ...(robSudSpazio1M >= 0.0005
                ? [
                    {
                      id: 'seg_rob_sud_spazio_1',
                      label: `Spazio piantana → stampante (${formatMappaMeasurement(robSudSpazio1M)})`,
                      shortLabel: 'Spazio',
                      lengthM: robSudSpazio1M,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_sud_stampante',
                label: `Mobiletto Bianco Stampante (${formatMappaMeasurement(robPrinterW)})`,
                shortLabel: 'Stampante',
                lengthM: robPrinterW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_rob_mobile_stampante',
              },
              ...(robSudSpazio2M >= 0.0005
                ? [
                    {
                      id: 'seg_rob_sud_spazio_2',
                      label: `Spazio stampante → divano (${formatMappaMeasurement(robSudSpazio2M)})`,
                      shortLabel: 'Spazio',
                      lengthM: robSudSpazio2M,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_rob_sud_divano',
                label: `Divano Rosso 2 Posti (${formatMappaMeasurement(robSofaW)})`,
                shortLabel: 'Divano',
                lengthM: robSofaW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_rob_divano',
              },
              ...(robSudMuroEM >= 0.0005
                ? [
                    {
                      id: 'seg_rob_sud_muro_e',
                      label: `Spazio divano → muro est (${formatMappaMeasurement(robSudMuroEM)})`,
                      shortLabel: 'Muro E',
                      lengthM: robSudMuroEM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_rob_sud',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_rob_ovest' as const,
            title: `Parete Ovest Camera Roberta (${formatMappaMeasurement(robVetrataNorthWallM)} + 6cm + 5cm + ${formatMappaMeasurement(robVetGlassW)} + 5cm + 6cm + ${formatMappaMeasurement(robVetrataSouthWallM)})`,
            roomId: 'camera_roberta' as const,
            totalLengthM: cfg.robertaLenM,
            x1: robWestX,
            z1: robStartZ,
            x2: robWestX,
            z2: robEndZ,
            nx: 1,
            nz: 0,
            heightM: H,
            segments: [
              {
                id: 'seg_rob_ovest_nord',
                label: `Parete Ovest (tratto nord · ${formatMappaMeasurement(robVetrataNorthWallM)})`,
                shortLabel: 'Muro N',
                lengthM: robVetrataNorthWallM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_rob_ovest_nord',
              },
              {
                id: 'seg_rob_ovest_cornice_est_n',
                label: `Cornice esterna nord vetrata (${formatMappaMeasurement(robVetOuterNM)})`,
                shortLabel: 'Corn. est. N',
                lengthM: robVetOuterNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_roberta',
              },
              {
                id: 'seg_rob_ovest_cornice_int_n',
                label: `Cornice interna nord vetrata (${formatMappaMeasurement(robVetInnerNM)})`,
                shortLabel: 'Corn. int. N',
                lengthM: robVetInnerNM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_roberta',
              },
              ...splitTwoLeafCenterSegs({
                idPrefix: 'seg_rob_ovest_vetrata',
                labelPrefix: 'Vetrata Camera Roberta',
                pane1M: robVetPane1M,
                centerMullionM: r3(robVetCenter1M + robVetCenter2M),
                center1M: robVetCenter1M,
                center2M: robVetCenter2M,
                pane2M: robVetPane2M,
                targetKind: 'opening',
                targetId: 'op_vetrata_roberta',
              }),
              {
                id: 'seg_rob_ovest_cornice_int_s',
                label: `Cornice interna sud vetrata (${formatMappaMeasurement(robVetInnerSM)})`,
                shortLabel: 'Corn. int. S',
                lengthM: robVetInnerSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_roberta',
              },
              {
                id: 'seg_rob_ovest_cornice_est_s',
                label: `Cornice esterna sud vetrata (${formatMappaMeasurement(robVetOuterSM)})`,
                shortLabel: 'Corn. est. S',
                lengthM: robVetOuterSM,
                kind: 'opening' as const,
                targetKind: 'opening' as const,
                targetId: 'op_vetrata_roberta',
              },
              {
                id: 'seg_rob_ovest_sud',
                label: `Parete Ovest (tratto sud · ${formatMappaMeasurement(robVetrataSouthWallM)})`,
                shortLabel: 'Muro S',
                lengthM: robVetrataSouthWallM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_rob_ovest_sud',
              },
            ],
          },
        ];
      })(),
      {
        id: 'composite_salone_nord',
        title: `Parete Nord Salone color mattone (27.5 + 240.5 + ${formatMappaMeasurement(r3(Math.max(0, saloneNorthWestDoorToCassettoniM - corrDoorCorniceSide)))} + ${formatMappaMeasurement(r3(Math.min(corrDoorCorniceSide, saloneNorthWestDoorToCassettoniM)))} + 80 + ${formatMappaMeasurement(r3(Math.min(corrDoorCorniceSide, saloneNorthEastDoorToMadiaM)))} + ${formatMappaMeasurement(r3(Math.max(0, saloneNorthEastDoorToMadiaM - corrDoorCorniceSide)))} + 94 + 40cm)`,
        roomId: 'salone',
        totalLengthM: saloneExactWidthM,
        x1: saloneWestX,
        z1: saloneStartZ,
        x2: saloneEastX,
        z2: saloneStartZ,
        nx: 0,
        nz: 1,
        heightM: H,
        segments: (() => {
          const salNordWestCorniceM = r3(Math.min(corrDoorCorniceSide, saloneNorthWestDoorToCassettoniM));
          const salNordWestBareM = r3(Math.max(0, saloneNorthWestDoorToCassettoniM - salNordWestCorniceM));
          const salNordEastCorniceM = r3(Math.min(corrDoorCorniceSide, saloneNorthEastDoorToMadiaM));
          const salNordEastBareM = r3(Math.max(0, saloneNorthEastDoorToMadiaM - salNordEastCorniceM));
          return [
            {
              id: 'seg_salone_nord_muro_o',
              label: 'Muro ovest → Cassettoni (27.5cm)',
              shortLabel: 'Muro O',
              lengthM: saloneNorthWestCassettoniToWallM,
              kind: 'wall' as const,
              targetKind: 'face' as const,
              targetId: 'face_salone_nord_o',
              isBuiltinExact: false,
            },
            {
              id: 'seg_salone_nord_cassettoni',
              label: 'Due Cassettoni Bianchi (240.5cm)',
              shortLabel: 'Cassettoni',
              lengthM: cassettoniWidthM,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_salone_cassettoni',
              isBuiltinExact: false,
            },
            ...(salNordWestBareM >= 0.0005
              ? [
                  {
                    id: 'seg_salone_nord_spazio_o',
                    label: `Spazio Cassettoni → cornice porta (${formatMappaMeasurement(salNordWestBareM)} · ${formatMappaMeasurement(saloneNorthWestDoorToCassettoniM)} con cornice)`,
                    shortLabel: 'Spazio O',
                    lengthM: salNordWestBareM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_salone_nord_o',
                    isBuiltinExact: false,
                  },
                ]
              : []),
            ...(salNordWestCorniceM >= 0.0005
              ? [
                  {
                    id: 'seg_salone_nord_cornice_o',
                    label: `Cornice ovest porta Corridoio (${formatMappaMeasurement(salNordWestCorniceM)})`,
                    shortLabel: 'Cornice O',
                    lengthM: salNordWestCorniceM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_porta_corridoio_salone',
                    isBuiltinExact: false,
                  },
                ]
              : []),
            {
              id: 'seg_salone_nord_porta',
              label: 'Porta Corridoio (lato Salone · 80cm)',
              shortLabel: 'Porta Corr.',
              lengthM: corrDoorWidth,
              kind: 'opening' as const,
              targetKind: 'opening' as const,
              targetId: 'op_porta_corridoio_salone',
              isBuiltinExact: false,
            },
            ...(salNordEastCorniceM >= 0.0005
              ? [
                  {
                    id: 'seg_salone_nord_cornice_e',
                    label: `Cornice est porta Corridoio (${formatMappaMeasurement(salNordEastCorniceM)})`,
                    shortLabel: 'Cornice E',
                    lengthM: salNordEastCorniceM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_porta_corridoio_salone',
                    isBuiltinExact: false,
                  },
                ]
              : []),
            ...(salNordEastBareM >= 0.0005
              ? [
                  {
                    id: 'seg_salone_nord_spazio_e',
                    label: `Spazio cornice porta → Madia (${formatMappaMeasurement(salNordEastBareM)} · ${formatMappaMeasurement(saloneNorthEastDoorToMadiaM)} con cornice)`,
                    shortLabel: 'Spazio E',
                    lengthM: salNordEastBareM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_salone_nord_e',
                    isBuiltinExact: false,
                  },
                ]
              : []),
            {
              id: 'seg_salone_nord_madia',
              label: 'Madia Bianca (94cm)',
              shortLabel: 'Madia',
              lengthM: madiaWidthM,
              kind: 'furniture' as const,
              targetKind: 'furniture' as const,
              targetId: 'furn_salone_madia',
              isBuiltinExact: false,
            },
            {
              id: 'seg_salone_nord_muro_e',
              label: 'Spazio Madia → muro est (40cm)',
              shortLabel: 'Muro E',
              lengthM: saloneNorthEastMadiaToWallM,
              kind: 'wall' as const,
              targetKind: 'face' as const,
              targetId: 'face_salone_nord_e',
              isBuiltinExact: false,
            },
          ];
        })(),
      },
      {
        id: 'composite_salone_est',
        title: 'Parete Est Salone · Vetrata (con cornici esterne e interne)',
        roomId: 'salone',
        totalLengthM: saloneExactLenM,
        x1: saloneEastX,
        z1: saloneStartZ,
        x2: saloneEastX,
        z2: saloneEndZ,
        nx: -1,
        nz: 0,
        heightM: H,
        segments: [
          {
            id: 'seg_salone_est_nord',
            label: 'Parete Est Nord (da parete nord-est a vetrata)',
            shortLabel: 'Tratto Nord',
            lengthM: saloneEstNorthWallLenM,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_salone_est_nord',
          },
          {
            id: 'seg_salone_est_cornice_est_n',
            label: 'Cornice esterna nord vetrata (5 cm)',
            shortLabel: 'Corn. est. N',
            lengthM: saloneVetrataOuterNorthM,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_vetrata_salone',
          },
          {
            id: 'seg_salone_est_cornice_int_n',
            label: 'Cornice interna nord vetrata (5 + 10,5 cm)',
            shortLabel: 'Corn. int. N',
            lengthM: r3(saloneVetrataInnerNorthM + saloneVetrataStileNorthM),
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_vetrata_salone',
          },
          ...splitTwoLeafCenterSegs({
            idPrefix: 'seg_salone_est_vetrata',
            labelPrefix: 'Vetrata Est Salone',
            pane1M: saloneVetrataGlass1M,
            centerMullionM: saloneVetrataCenterMullionM,
            center1M: saloneVetrataCenterHalf1M,
            center2M: saloneVetrataCenterHalf2M,
            pane2M: saloneVetrataGlass2M,
            targetKind: 'opening',
            targetId: 'op_vetrata_salone',
          }),
          {
            id: 'seg_salone_est_cornice_int_s',
            label: 'Cornice interna sud vetrata (12 cm)',
            shortLabel: 'Corn. int. S',
            lengthM: saloneVetrataStileSouthM,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_vetrata_salone',
          },
          {
            id: 'seg_salone_est_cornice_est_s',
            label: 'Cornice esterna sud vetrata (8 cm)',
            shortLabel: 'Corn. est. S',
            lengthM: saloneVetrataOuterSouthM,
            kind: 'opening',
            targetKind: 'opening',
            targetId: 'op_vetrata_salone',
          },
          {
            id: 'seg_salone_est_sud',
            label: 'Parete Est Sud (dopo cornice 8cm muro)',
            shortLabel: 'Tratto Sud',
            lengthM: saloneEstSouthWallLenM,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_salone_est_sud',
          },
        ],
      },
      ...(hasIngressoDoor
        ? [
            {
              id: 'composite_salone_sud' as const,
              title: `Parete Sud Salone · Ingresso (${formatMappaMeasurement(saloneSudOvestWallLenM)} + ${formatMappaMeasurement(ingrDoorCorniceWestM)} + ${formatMappaMeasurement(ingrDoorWidthM)} + ${formatMappaMeasurement(ingrDoorCorniceEastM)} + ${formatMappaMeasurement(saloneSudVideocitofonoWallLenM)})`,
              roomId: 'salone' as const,
              totalLengthM: saloneIngressoSpanW,
              x1: ripEastX + tInt,
              z1: saloneSouthWallZ,
              x2: cucWestX,
              z2: saloneSouthWallZ,
              nx: 0,
              nz: -1,
              heightM: H,
              segments: [
                {
                  id: 'seg_salone_sud_ovest',
                  label: `Muro tra ripostiglio e cornice porta ingresso (${formatMappaMeasurement(saloneSudOvestWallLenM)})`,
                  shortLabel: 'Tratto Ovest',
                  lengthM: saloneSudOvestWallLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_salone_sud_ovest',
                },
                {
                  id: 'seg_salone_sud_cornice_o',
                  label: `Cornice ovest porta ingresso (${formatMappaMeasurement(ingrDoorCorniceWestM)})`,
                  shortLabel: 'Cornice O',
                  lengthM: ingrDoorCorniceWestM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ingresso',
                },
                {
                  id: 'seg_salone_sud_porta',
                  label: `Porta blindata d’ingresso (${formatMappaMeasurement(ingrDoorWidthM)})`,
                  shortLabel: 'Porta',
                  lengthM: ingrDoorWidthM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ingresso',
                },
                {
                  id: 'seg_salone_sud_cornice_e',
                  label: `Cornice est porta ingresso (${formatMappaMeasurement(ingrDoorCorniceEastM)})`,
                  shortLabel: 'Cornice E',
                  lengthM: ingrDoorCorniceEastM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ingresso',
                },
                {
                  id: 'seg_salone_sud_est',
                  label: `Parete videocitofono fino a cucina (${formatMappaMeasurement(saloneSudVideocitofonoWallLenM)})`,
                  shortLabel: 'Videocitof.',
                  lengthM: saloneSudVideocitofonoWallLenM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_salone_sud_centro',
                },
              ],
            },
          ]
        : []),
      ...(hasRipDoor
        ? [
            {
              id: 'composite_salone_rip_est' as const,
              title: `Parete Ripostiglio Est in Salone (${formatMappaMeasurement(ripDoorSouthOffsetM)} + ${formatMappaMeasurement(ripDoorCorniceSouthM)} + ${formatMappaMeasurement(ripDoorWidthM)} + ${formatMappaMeasurement(ripDoorCorniceNorthM)} + ${formatMappaMeasurement(ripDoorNorthOffsetM)})`,
              roomId: 'salone' as const,
              totalLengthM: ripSaloneEastWallTotalM,
              x1: ripEastX + tInt,
              z1: saloneSouthWallZ,
              x2: ripEastX + tInt,
              z2: ripNorthZ - tInt,
              nx: 1,
              nz: 0,
              heightM: H,
              segments: [
                {
                  id: 'seg_salone_rip_est_sud',
                  label: `Stacco da parete sud salone (${formatMappaMeasurement(ripDoorSouthOffsetM)})`,
                  shortLabel: 'Sud',
                  lengthM: ripDoorSouthOffsetM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_salone_rip_est_sud',
                },
                {
                  id: 'seg_salone_rip_cornice_s',
                  label: `Cornice sud porta ripostiglio (${formatMappaMeasurement(ripDoorCorniceSouthM)})`,
                  shortLabel: 'Cornice S',
                  lengthM: ripDoorCorniceSouthM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ripostiglio',
                },
                {
                  id: 'seg_salone_rip_porta',
                  label: `Porta ripostiglio (${formatMappaMeasurement(ripDoorWidthM)} · anta 81.5cm)`,
                  shortLabel: 'Porta',
                  lengthM: ripDoorWidthM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ripostiglio',
                },
                {
                  id: 'seg_salone_rip_cornice_n',
                  label: `Cornice nord porta ripostiglio (${formatMappaMeasurement(ripDoorCorniceNorthM)})`,
                  shortLabel: 'Cornice N',
                  lengthM: ripDoorCorniceNorthM,
                  kind: 'opening' as const,
                  targetKind: 'opening' as const,
                  targetId: 'op_porta_ripostiglio',
                },
                {
                  id: 'seg_salone_rip_est_nord',
                  label: `Tratto nord fino a fine parete ripostiglio (${formatMappaMeasurement(ripDoorNorthOffsetM)})`,
                  shortLabel: 'Nord',
                  lengthM: ripDoorNorthOffsetM,
                  kind: 'wall' as const,
                  targetKind: 'face' as const,
                  targetId: 'face_salone_rip_est_nord',
                },
              ],
            },
          ]
        : []),
      ...(() => {
        const saloneOvestTotalM = r3(ripNorthZ - tInt - saloneStartZ);
        const saloneOvestNorthWallM = r3(
          Math.max(0, saloneOvestVetrataStartZ - saloneStartZ)
        );
        const saloneOvestVetrataGlassW = r3(
          saloneOvestVetrataGlass1M +
            saloneOvestVetrataCenterMullionM +
            saloneOvestVetrataGlass2M
        );
        const saloneOvestSouthWallM = r3(
          Math.max(0, ripNorthZ - tInt - saloneOvestVetrataEndZ)
        );
        return [
          {
            id: 'composite_salone_rip_nord' as const,
            title: `Parete Ripostiglio Nord Salone (${formatMappaMeasurement(ripNordEastGapM)} + ${formatMappaMeasurement(ripNordPianoW)} + ${formatMappaMeasurement(ripNordWestGapM)})`,
            roomId: 'salone' as const,
            totalLengthM: ripNordTotalM,
            x1: ripEastX + tInt,
            z1: ripNorthZ - tInt,
            x2: saloneWestX,
            z2: ripNorthZ - tInt,
            nx: 0,
            nz: -1,
            heightM: H,
            segments: [
              {
                id: 'seg_salone_rip_nord_est',
                label: `Muro est → pianoforte (${formatMappaMeasurement(ripNordEastGapM)})`,
                shortLabel: 'Muro E',
                lengthM: ripNordEastGapM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_salone_rip_nord',
              },
              {
                id: 'seg_salone_rip_nord_pianoforte',
                label: `Pianoforte Verticale (${formatMappaMeasurement(ripNordPianoW)})`,
                shortLabel: 'Pianoforte',
                lengthM: ripNordPianoW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_salone_pianoforte',
              },
              ...(ripNordWestGapM >= 0.0005
                ? [
                    {
                      id: 'seg_salone_rip_nord_ovest',
                      label: `Pianoforte → parete ovest (${formatMappaMeasurement(ripNordWestGapM)})`,
                      shortLabel: 'Muro O',
                      lengthM: ripNordWestGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_salone_rip_nord',
                    },
                  ]
                : []),
            ],
          },
          ...(hasSaloneOvestVetrata
            ? [
                {
                  id: 'composite_salone_ovest' as const,
                  title: `Parete Ovest Salone · Vetrata (${formatMappaMeasurement(saloneOvestNorthWallM)} + 8cm + 12cm + ${formatMappaMeasurement(saloneOvestVetrataGlassW)} + 12cm + 8cm + ${formatMappaMeasurement(saloneOvestSouthWallM)})`,
                  roomId: 'salone' as const,
                  totalLengthM: saloneOvestTotalM,
                  x1: saloneWestX,
                  z1: saloneStartZ,
                  x2: saloneWestX,
                  z2: ripNorthZ - tInt,
                  nx: 1,
                  nz: 0,
                  heightM: H,
                  segments: [
                    ...(saloneOvestNorthWallM >= 0.0005
                      ? [
                          {
                            id: 'seg_salone_ovest_nord',
                            label: `Parete Ovest Nord (${formatMappaMeasurement(saloneOvestNorthWallM)})`,
                            shortLabel: 'Muro N',
                            lengthM: saloneOvestNorthWallM,
                            kind: 'wall' as const,
                            targetKind: 'face' as const,
                            targetId: 'face_salone_ovest',
                          },
                        ]
                      : []),
                    {
                      id: 'seg_salone_ovest_cornice_est_n',
                      label: 'Cornice esterna nord vetrata (8 cm)',
                      shortLabel: 'Corn. est. N',
                      lengthM: saloneOvestVetrataOuterNorthM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_vetrata_salone_ovest',
                    },
                    {
                      id: 'seg_salone_ovest_cornice_int_n',
                      label: 'Cornice interna nord vetrata (12 cm)',
                      shortLabel: 'Corn. int. N',
                      lengthM: saloneOvestVetrataStileNorthM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_vetrata_salone_ovest',
                    },
                    ...splitTwoLeafCenterSegs({
                      idPrefix: 'seg_salone_ovest_vetrata',
                      labelPrefix: 'Vetrata Ovest Salone',
                      pane1M: saloneOvestVetrataGlass1M,
                      centerMullionM: saloneOvestVetrataCenterMullionM,
                      center1M: saloneOvestVetrataCenterHalf1M,
                      center2M: saloneOvestVetrataCenterHalf2M,
                      pane2M: saloneOvestVetrataGlass2M,
                      targetKind: 'opening',
                      targetId: 'op_vetrata_salone_ovest',
                    }),
                    {
                      id: 'seg_salone_ovest_cornice_int_s',
                      label: 'Cornice interna sud vetrata (12 cm)',
                      shortLabel: 'Corn. int. S',
                      lengthM: saloneOvestVetrataStileSouthM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_vetrata_salone_ovest',
                    },
                    {
                      id: 'seg_salone_ovest_cornice_est_s',
                      label: 'Cornice esterna sud vetrata (8 cm)',
                      shortLabel: 'Corn. est. S',
                      lengthM: saloneOvestVetrataOuterSouthM,
                      kind: 'opening' as const,
                      targetKind: 'opening' as const,
                      targetId: 'op_vetrata_salone_ovest',
                    },
                    ...(saloneOvestSouthWallM >= 0.0005
                      ? [
                          {
                            id: 'seg_salone_ovest_sud',
                            label: `Parete Ovest Sud fino a ripostiglio (${formatMappaMeasurement(saloneOvestSouthWallM)})`,
                            shortLabel: 'Muro S',
                            lengthM: saloneOvestSouthWallM,
                            kind: 'wall' as const,
                            targetKind: 'face' as const,
                            targetId: 'face_salone_ovest_sud',
                          },
                        ]
                      : []),
                  ],
                },
              ]
            : []),
        ];
      })(),
      {
        id: 'composite_cuc_nord',
        title: `Parete Nord Cucina (${formatMappaMeasurement(cucNorthWallFreeLenM)} + ${formatMappaMeasurement(cucParetinaDepthM)})`,
        roomId: 'cucina',
        totalLengthM: cucNorthWallTotalM,
        x1: saloneEastX,
        z1: saloneEndZ,
        x2: cucEastX,
        z2: saloneEndZ,
        nx: 0,
        nz: 1,
        heightM: H,
        segments: [
          {
            id: 'seg_cuc_nord_parete',
            label: `Parete verso Est (${formatMappaMeasurement(cucNorthWallFreeLenM)})`,
            shortLabel: 'Parete',
            lengthM: cucNorthWallFreeLenM,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_cuc_nord',
          },
          {
            id: 'seg_cuc_nord_paretina',
            label: `Paretina attrezzata (profondità ${formatMappaMeasurement(cucParetinaDepthM)})`,
            shortLabel: 'Paretina',
            lengthM: cucParetinaDepthM,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_cuc_paretina_nord',
          },
        ],
      },
      ...(() => {

        const cucWinSegScale =
          cucEstWinRawW > 0.001 ? cucEstWinW / cucEstWinRawW : 1;
        const sOuterN = r3(cucEstWinOuterNorthM * cucWinSegScale);
        const sInnerN = r3(cucEstWinInnerNorthM * cucWinSegScale);
        const sPane1 = r3(cucEstWinPane1M * cucWinSegScale);
        const sCenter1 = r3(cucEstWinCenterHalf1M * cucWinSegScale);
        const sCenter2 = r3(cucEstWinCenterHalf2M * cucWinSegScale);
        const sInnerS = r3(cucEstWinInnerSouthM * cucWinSegScale);
        const sOuterS = r3(cucEstWinOuterSouthM * cucWinSegScale);
        const sPane2 = r3(
          Math.max(
            0.001,
            cucEstWinW - (sOuterN + sInnerN + sPane1 + sCenter1 + sCenter2 + sInnerS + sOuterS)
          )
        );

        return [
          {
            id: 'composite_cuc_est' as const,
            title: `Parete Est Cucina (${formatMappaMeasurement(cucEstParetinaWidthM)} + ${formatMappaMeasurement(cucEstHoodW)} + ${formatMappaMeasurement(cucEstWinW)} + ${formatMappaMeasurement(cucEstRightPensileW)})`,
            roomId: 'cucina' as const,
            totalLengthM: cucRunLenM,
            x1: cucEastX,
            z1: saloneEndZ,
            x2: cucEastX,
            z2: cucEndZ,
            nx: -1,
            nz: 0,
            heightM: H,
            segments: [
              ...(cucEstParetinaNorthGapM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_muro_n',
                      label: `Muro nord → paretina (${formatMappaMeasurement(cucEstParetinaNorthGapM)})`,
                      shortLabel: 'Muro N',
                      lengthM: cucEstParetinaNorthGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_est',
                    },
                  ]
                : []),
              {
                id: 'seg_cuc_est_paretina',
                label: `Paretina attrezzata (${formatMappaMeasurement(cucEstParetinaWidthM)})`,
                shortLabel: 'Paretina',
                lengthM: cucEstParetinaWidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_paretina',
              },
              ...(cucEstHoodGapM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_spazio_cappa',
                      label: `Spazio paretina → pensile cappa (${formatMappaMeasurement(cucEstHoodGapM)})`,
                      shortLabel: 'Spazio',
                      lengthM: cucEstHoodGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_est',
                    },
                  ]
                : []),
              {
                id: 'seg_cuc_est_cappa',
                label: `Pensile cappa e induzione (${formatMappaMeasurement(cucEstHoodW)})`,
                shortLabel: 'Cappa',
                lengthM: cucEstHoodW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_pensile_cappa',
              },
              ...(cucEstWinPreGapM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_spazio_fin_n',
                      label: `Spazio cappa → finestra (${formatMappaMeasurement(cucEstWinPreGapM)})`,
                      shortLabel: 'Spazio',
                      lengthM: cucEstWinPreGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_est',
                    },
                  ]
                : []),
              ...(sOuterN >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_cornice_est_n',
                      label: `Cornice esterna nord finestra (${formatMappaMeasurement(sOuterN)})`,
                      shortLabel: 'Corn. est. N',
                      lengthM: sOuterN,
                      kind: 'opening' as const,
                      targetKind: 'furniture' as const,
                      targetId: 'furn_cuc_finestra',
                    },
                  ]
                : []),
              ...(sInnerN >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_cornice_int_n',
                      label: `Cornice interna nord finestra (${formatMappaMeasurement(sInnerN)})`,
                      shortLabel: 'Corn. int. N',
                      lengthM: sInnerN,
                      kind: 'opening' as const,
                      targetKind: 'furniture' as const,
                      targetId: 'furn_cuc_finestra',
                    },
                  ]
                : []),
              {
                id: 'seg_cuc_est_finestra_vetro1',
                label: `Finestra cucina - vetro 1 (${formatMappaMeasurement(sPane1)})`,
                shortLabel: 'Vetro 1',
                lengthM: sPane1,
                kind: 'opening' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_finestra',
              },
              {
                id: 'seg_cuc_est_finestra_cornice_vetro1',
                label: `Finestra cucina - cornice vetro 1 (${formatMappaMeasurement(sCenter1)})`,
                shortLabel: 'Corn. v. 1',
                lengthM: sCenter1,
                kind: 'opening' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_finestra',
              },
              {
                id: 'seg_cuc_est_finestra_cornice_vetro2',
                label: `Finestra cucina - cornice vetro 2 (${formatMappaMeasurement(sCenter2)})`,
                shortLabel: 'Corn. v. 2',
                lengthM: sCenter2,
                kind: 'opening' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_finestra',
              },
              {
                id: 'seg_cuc_est_finestra_vetro2',
                label: `Finestra cucina - vetro 2 (${formatMappaMeasurement(sPane2)})`,
                shortLabel: 'Vetro 2',
                lengthM: sPane2,
                kind: 'opening' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_finestra',
              },
              ...(sInnerS >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_cornice_int_s',
                      label: `Cornice interna sud finestra (${formatMappaMeasurement(sInnerS)})`,
                      shortLabel: 'Corn. int. S',
                      lengthM: sInnerS,
                      kind: 'opening' as const,
                      targetKind: 'furniture' as const,
                      targetId: 'furn_cuc_finestra',
                    },
                  ]
                : []),
              ...(sOuterS >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_cornice_est_s',
                      label: `Cornice esterna sud finestra (${formatMappaMeasurement(sOuterS)})`,
                      shortLabel: 'Corn. est. S',
                      lengthM: sOuterS,
                      kind: 'opening' as const,
                      targetKind: 'furniture' as const,
                      targetId: 'furn_cuc_finestra',
                    },
                  ]
                : []),
              ...(cucEstWinPostGapM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_spazio_fin_s',
                      label: `Spazio finestra → pensile sud (${formatMappaMeasurement(cucEstWinPostGapM)})`,
                      shortLabel: 'Spazio',
                      lengthM: cucEstWinPostGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_est',
                    },
                  ]
                : []),
              {
                id: 'seg_cuc_est_pensile_sud',
                label: `Pensile sud (${formatMappaMeasurement(cucEstRightPensileW)})`,
                shortLabel: 'Pensile S',
                lengthM: cucEstRightPensileW,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_pensile_sud',
              },
              ...(cucEstSouthGapM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_est_muro_s',
                      label: `Spazio pensile sud → parete sud (${formatMappaMeasurement(cucEstSouthGapM)})`,
                      shortLabel: 'Muro S',
                      lengthM: cucEstSouthGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_est',
                    },
                  ]
                : []),
            ],
          },
          {
            id: 'composite_cuc_sud' as const,
            title: `Parete Sud Cucina (${formatMappaMeasurement(cucSudBordinoM)} + ${formatMappaMeasurement(cucSudTopM)} + ${formatMappaMeasurement(cucSudFreeWallM)} + ${formatMappaMeasurement(cucSudFrigoDepthM)})`,
            roomId: 'cucina' as const,
            totalLengthM: cucWidth,
            x1: cucEastX,
            z1: cucEndZ,
            x2: cucWestX,
            z2: cucEndZ,
            nx: 0,
            nz: -1,
            heightM: H,
            segments: [
              {
                id: 'seg_cuc_sud_bordino',
                label: `Bordino est cucina (${formatMappaMeasurement(cucSudBordinoM)})`,
                shortLabel: 'Bordino',
                lengthM: cucSudBordinoM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_cuc_sud',
              },
              {
                id: 'seg_cuc_sud_top',
                label: `Top cucina porcellanato (${formatMappaMeasurement(cucSudTopM)})`,
                shortLabel: 'Top cucina',
                lengthM: cucSudTopM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_veneta',
              },
              ...(cucSudFreeWallM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_sud_parete',
                      label: `Parete libera (${formatMappaMeasurement(cucSudFreeWallM)})`,
                      shortLabel: 'Parete',
                      lengthM: cucSudFreeWallM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_sud',
                    },
                  ]
                : []),
              {
                id: 'seg_cuc_sud_frigo',
                label: `Profondità colonna frigo (${formatMappaMeasurement(cucSudFrigoDepthM)})`,
                shortLabel: 'Frigo',
                lengthM: cucSudFrigoDepthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_frigo',
              },
            ],
          },
          {
            id: 'composite_cuc_ovest' as const,
            title: `Parete Ovest Cucina (${formatMappaMeasurement(cucColFrigoCorniceSudM)} + ${formatMappaMeasurement(cucColFrigoWidthM)} + ${formatMappaMeasurement(cucColGola1WidthM)} + ${formatMappaMeasurement(cucColApplianceWidthM)} + ${formatMappaMeasurement(cucColGola2WidthM)} + ${formatMappaMeasurement(cucColDispensaWidthM)} + ${formatMappaMeasurement(cucColNorthGapM)})`,
            roomId: 'cucina' as const,
            totalLengthM: cucWestLenM,
            x1: cucWestX,
            z1: cucEndZ,
            x2: cucWestX,
            z2: r3(cucEndZ - cucWestLenM),
            nx: 1,
            nz: 0,
            heightM: H,
            segments: [
              ...(cucColFrigoCorniceSudM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_ovest_cornice_s',
                      label: `Cornice sud frigo (${formatMappaMeasurement(cucColFrigoCorniceSudM)})`,
                      shortLabel: 'Cornice S',
                      lengthM: cucColFrigoCorniceSudM,
                      kind: 'furniture' as const,
                      targetKind: 'furniture' as const,
                      targetId: 'furn_cuc_frigo',
                    },
                  ]
                : []),
              {
                id: 'seg_cuc_ovest_frigo',
                label: `Colonna Frigo (${formatMappaMeasurement(cucColFrigoWidthM)})`,
                shortLabel: 'Frigo',
                lengthM: cucColFrigoWidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_frigo',
              },
              {
                id: 'seg_cuc_ovest_gola_1',
                label: `Gola metallica frigo–forno (${formatMappaMeasurement(cucColGola1WidthM)})`,
                shortLabel: 'Gola 1',
                lengthM: cucColGola1WidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_forno',
              },
              {
                id: 'seg_cuc_ovest_forno',
                label: `Colonna Forno e Microonde (${formatMappaMeasurement(cucColApplianceWidthM)})`,
                shortLabel: 'Forno',
                lengthM: cucColApplianceWidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_forno',
              },
              {
                id: 'seg_cuc_ovest_gola_2',
                label: `Gola metallica forno–dispensa (${formatMappaMeasurement(cucColGola2WidthM)})`,
                shortLabel: 'Gola 2',
                lengthM: cucColGola2WidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_forno',
              },
              {
                id: 'seg_cuc_ovest_dispensa',
                label: `Colonna Dispensa (${formatMappaMeasurement(cucColDispensaWidthM)})`,
                shortLabel: 'Dispensa',
                lengthM: cucColDispensaWidthM,
                kind: 'furniture' as const,
                targetKind: 'furniture' as const,
                targetId: 'furn_cuc_dispensa',
              },
              ...(cucColNorthGapM >= 0.0005
                ? [
                    {
                      id: 'seg_cuc_ovest_bordino_n',
                      label: `Bordino muro nord → salone (${formatMappaMeasurement(cucColNorthGapM)})`,
                      shortLabel: 'Bordino N',
                      lengthM: cucColNorthGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_cuc_ovest',
                    },
                  ]
                : []),
            ],
          },
        ];
      })(),
      ...(() => {
        const tEstPillarNeD = 0.28;
        const tEstPillarBmD = 0.28;
        const tEstPillarMidBagniD = 0.32;
        const tEstPillarSalD = 0.36;
        const tEstSouthWallT = 0.16;
        const tEstLoggiaMidZ = (mSouthZ + saloneStartZ) / 2;
        const tEstPillarBmCenterZ = mSouthZ + 0.06;

        const terrFurnDims = (
          id: MappaFurnitureId,
          defW: number,
          defD: number,
          defH: number
        ) => {
          const ov = cfg.furnitureMeasureOverrides?.[id];
          return {
            w: ov?.widthM && ov.widthM > 0 ? r3(ov.widthM) : defW,
            d: ov?.depthM && ov.depthM > 0 ? r3(ov.depthM) : defD,
            h: ov?.heightM && ov.heightM > 0 ? r3(ov.heightM) : defH,
          };
        };
        const tAristonDims = terrFurnDims('furn_terrazza_ariston', 0.82, 0.32, 0.78);
        const tArmadioMauDims = terrFurnDims('furn_terrazza_armadio_mau', 0.72, 0.38, 1.66);
        const tPiantaBpDims = terrFurnDims('furn_terrazza_pianta_bp', 0.28, 0.28, 0.96);
        const tMobBo2Dims = terrFurnDims('furn_terrazza_mobiletto_bo_2', 0.68, 0.34, 0.64);
        const tMobSalDims = terrFurnDims('furn_terrazza_mobile_salone', 0.56, 0.42, 0.68);

        const tEstLoggiaMauStartZ = r3(terraceNorthZ + tEstPillarNeD);
        const tEstLoggiaMauEndZ = r3(tEstPillarBmCenterZ - tEstPillarBmD / 2);
        const tEstLoggiaMauM = r3(Math.max(0.05, tEstLoggiaMauEndZ - tEstLoggiaMauStartZ));
        const tEstAristonStartZ = r3(
          Math.max(tEstLoggiaMauStartZ, Math.min(tEstLoggiaMauEndZ - tAristonDims.w, -0.45 - tAristonDims.w / 2))
        );
        const tEstAristonEndZ = r3(Math.min(tEstLoggiaMauEndZ, tEstAristonStartZ + tAristonDims.w));
        const tEstLoggiaMauNorthM = r3(Math.max(0, tEstAristonStartZ - tEstLoggiaMauStartZ));
        const tEstAristonLenM = r3(Math.max(0.05, tEstAristonEndZ - tEstAristonStartZ));
        const tEstLoggiaMauSouthM = r3(Math.max(0, tEstLoggiaMauEndZ - tEstAristonEndZ));
        const tEstLoggiaBagnoM = r3(
          Math.max(
            0.05,
            tEstLoggiaMidZ - tEstPillarMidBagniD / 2 - (tEstPillarBmCenterZ + tEstPillarBmD / 2)
          )
        );
        const tEstLoggiaOspitiM = r3(
          Math.max(0.05, saloneStartZ - tEstPillarSalD / 2 - (tEstLoggiaMidZ + tEstPillarMidBagniD / 2))
        );
        const tEstOspitiGapM = tEstLoggiaOspitiM > 0.6 ? 0.03 : 0;
        const tEstOspitiFrangisoleM =
          tEstLoggiaOspitiM > 0.6 ? r3(tEstLoggiaOspitiM * 0.54) : 0;
        const tEstOspitiOpenM = r3(
          Math.max(0, tEstLoggiaOspitiM - tEstOspitiGapM - tEstOspitiFrangisoleM)
        );

        const tEstVetroSaloneM = r3(
          Math.max(0.05, terraceSouthOuterZ - tEstSouthWallT - (saloneStartZ + tEstPillarSalD / 2))
        );
        const salPaneCount = Math.max(1, Math.round(tEstVetroSaloneM / 1.05));
        const salPaneBaseW = r3(tEstVetroSaloneM / salPaneCount);
        const salPaneSegments = Array.from({ length: salPaneCount }, (_, idx) => {
          const isLast = idx === salPaneCount - 1;
          const paneW = isLast
            ? r3(Math.max(0.05, tEstVetroSaloneM - salPaneBaseW * (salPaneCount - 1)))
            : salPaneBaseW;
          return {
            id: `seg_terr_est_vetro_${idx + 1}`,
            label: `Vetro ${idx + 1} balaustra Salone (${formatMappaMeasurement(paneW)})`,
            shortLabel: `Vetro ${idx + 1}`,
            lengthM: paneW,
            kind: 'opening' as const,
            targetKind: 'face' as const,
            targetId: 'face_terrazza_est',
          };
        });
        const tEstTotalM = r3(terraceSouthOuterZ - terraceNorthZ);

        const tNordPillarNwW = 0.26;
        const tNordPillarNeW = 0.24;
        const tNordTotalM = r3(terraceEastX - terraceNorthArmWestX);
        const tNordGlassM = r3(Math.max(0.05, tNordTotalM - tNordPillarNwW - tNordPillarNeW));
        const nordPaneCount = Math.max(1, Math.round(tNordGlassM / 1.05));
        const nordPaneBaseW = r3(tNordGlassM / nordPaneCount);
        const nordPaneSegments = Array.from({ length: nordPaneCount }, (_, idx) => {
          const isLast = idx === nordPaneCount - 1;
          const paneW = isLast
            ? r3(Math.max(0.05, tNordGlassM - nordPaneBaseW * (nordPaneCount - 1)))
            : nordPaneBaseW;
          return {
            id: `seg_terr_nord_vetro_${idx + 1}`,
            label: `Vetro ${idx + 1} parapetto Nord (${formatMappaMeasurement(paneW)})`,
            shortLabel: `Vetro N${idx + 1}`,
            lengthM: paneW,
            kind: 'opening' as const,
            targetKind: 'face' as const,
            targetId: 'face_terrazza_nord',
          };
        });

        const tOvestNordPillarNwD = 0.24;
        const tOvestNordTotalM = r3(-tExt - terraceNorthZ);
        const tOvestNordScreenM = r3(Math.max(0.05, tOvestNordTotalM - tOvestNordPillarNwD));
        const ovestPaneCount = Math.max(1, Math.round(tOvestNordScreenM / 1.05));
        const ovestPaneBaseW = r3(tOvestNordScreenM / ovestPaneCount);
        const ovestPaneSegments = Array.from({ length: ovestPaneCount }, (_, idx) => {
          const isLast = idx === ovestPaneCount - 1;
          const paneW = isLast
            ? r3(Math.max(0.05, tOvestNordScreenM - ovestPaneBaseW * (ovestPaneCount - 1)))
            : ovestPaneBaseW;
          return {
            id: ovestPaneCount === 1 ? 'seg_terr_ovest_schermo' : `seg_terr_ovest_vetro_${idx + 1}`,
            label:
              ovestPaneCount === 1
                ? `Schermo privacy vetro + frangisole (${formatMappaMeasurement(paneW)})`
                : `Vetro + frangisole ${idx + 1} (${formatMappaMeasurement(paneW)})`,
            shortLabel: ovestPaneCount === 1 ? 'Frangisole' : `Vetro O${idx + 1}`,
            lengthM: paneW,
            kind: 'opening' as const,
            targetKind: 'face' as const,
            targetId: 'face_terrazza_ovest_nord',
          };
        });

        return [
          {
            id: 'composite_terrazza_est' as const,
            title: `Fronte Est Terrazza (4 colonne rosse · logge · ${salPaneCount} vetri Salone)`,
            roomId: 'terrazza_est' as const,
            totalLengthM: tEstTotalM,
            x1: terraceEastX,
            z1: terraceNorthZ,
            x2: terraceEastX,
            z2: terraceSouthOuterZ,
            nx: -1,
            nz: 0,
            heightM: 1.08,
            segments: [
              {
                id: 'seg_terr_est_pilastro_ne',
                label: `Colonna rossa angolo Nord-Est (${formatMappaMeasurement(tEstPillarNeD)})`,
                shortLabel: 'Colonna NE',
                lengthM: tEstPillarNeD,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
              ...(tEstLoggiaMauM > 0.2
                ? [
                    ...(tEstLoggiaMauNorthM > 0.01
                      ? [
                          {
                            id: 'seg_terr_est_loggia_mau_n',
                            label: `Muretto loggia Mau. → unità Ariston (${formatMappaMeasurement(tEstLoggiaMauNorthM)})`,
                            shortLabel: 'Loggia N',
                            lengthM: tEstLoggiaMauNorthM,
                            kind: 'wall' as const,
                            targetKind: 'face' as const,
                            targetId: 'face_terrazza_est',
                          },
                        ]
                      : []),
                    {
                      id: 'seg_terr_est_ariston',
                      label: `Unità esterna Ariston (${formatMappaMeasurement(tEstAristonLenM)})`,
                      shortLabel: 'Ariston',
                      lengthM: tEstAristonLenM,
                      kind: 'furniture' as const,
                      targetKind: 'furniture' as const,
                      targetId: 'furn_terrazza_ariston',
                    },
                    ...(tEstLoggiaMauSouthM > 0.01
                      ? [
                          {
                            id: 'seg_terr_est_loggia_mau_s',
                            label: `Muretto loggia Mau. da Ariston a colonna (${formatMappaMeasurement(tEstLoggiaMauSouthM)})`,
                            shortLabel: 'Loggia Mau.',
                            lengthM: tEstLoggiaMauSouthM,
                            kind: 'wall' as const,
                            targetKind: 'face' as const,
                            targetId: 'face_terrazza_est',
                          },
                        ]
                      : []),
                  ]
                : [
                    {
                      id: 'seg_terr_est_loggia_mau',
                      label: `Muretto loggia Camera Maurizio (${formatMappaMeasurement(tEstLoggiaMauM)})`,
                      shortLabel: 'Loggia Mau.',
                      lengthM: tEstLoggiaMauM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_terrazza_est',
                    },
                  ]),
              {
                id: 'seg_terr_est_pilastro_bm',
                label: `Colonna rossa Bagno / Maurizio (${formatMappaMeasurement(tEstPillarBmD)})`,
                shortLabel: 'Colonna',
                lengthM: tEstPillarBmD,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
              {
                id: 'seg_terr_est_loggia_bagno',
                label: `Muretto loggia Bagno Principale (${formatMappaMeasurement(tEstLoggiaBagnoM)})`,
                shortLabel: 'Loggia BP',
                lengthM: tEstLoggiaBagnoM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
              {
                id: 'seg_terr_est_pilastro_bagni',
                label: `Colonna rossa centrale Bagni (${formatMappaMeasurement(tEstPillarMidBagniD)})`,
                shortLabel: 'Colonna',
                lengthM: tEstPillarMidBagniD,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
              ...(tEstOspitiGapM >= 0.0005
                ? [
                    {
                      id: 'seg_terr_est_ospiti_gap',
                      label: `Stacco colonna → frangisole (${formatMappaMeasurement(tEstOspitiGapM)})`,
                      shortLabel: 'Stacco',
                      lengthM: tEstOspitiGapM,
                      kind: 'wall' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_terrazza_est',
                    },
                  ]
                : []),
              ...(tEstOspitiFrangisoleM > 0.05
                ? [
                    {
                      id: 'seg_terr_est_frangisole',
                      label: `Frangisole verticale nero Bagno Ospiti (${formatMappaMeasurement(tEstOspitiFrangisoleM)})`,
                      shortLabel: 'Frangisole',
                      lengthM: tEstOspitiFrangisoleM,
                      kind: 'opening' as const,
                      targetKind: 'face' as const,
                      targetId: 'face_terrazza_est',
                    },
                  ]
                : []),
              {
                id: 'seg_terr_est_loggia_ospiti',
                label: `Muretto aperto loggia Bagno Ospiti (${formatMappaMeasurement(tEstOspitiOpenM)})`,
                shortLabel: 'Loggia BO',
                lengthM: tEstOspitiOpenM,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
              {
                id: 'seg_terr_est_pilastro_sal',
                label: `Colonna rossa passaggio Salone / loggia (${formatMappaMeasurement(tEstPillarSalD)})`,
                shortLabel: 'Colonna',
                lengthM: tEstPillarSalD,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
              ...salPaneSegments,
              {
                id: 'seg_terr_est_muro_sud',
                label: `Spessore muretto parapetto sud (${formatMappaMeasurement(tEstSouthWallT)})`,
                shortLabel: 'Muro S',
                lengthM: tEstSouthWallT,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_est',
              },
            ],
          },
          {
            id: 'composite_terrazza_nord' as const,
            title: `Parapetto Nord Terrazza (2 colonne rosse · ${nordPaneCount} vetri)`,
            roomId: 'terrazza_est' as const,
            totalLengthM: tNordTotalM,
            x1: terraceNorthArmWestX,
            z1: terraceNorthZ,
            x2: terraceEastX,
            z2: terraceNorthZ,
            nx: 0,
            nz: 1,
            heightM: r3(0.29 + terraceGlassHeightM),
            segments: [
              {
                id: 'seg_terr_nord_pilastro_no',
                label: `Colonna rossa angolo Nord-Ovest (${formatMappaMeasurement(tNordPillarNwW)})`,
                shortLabel: 'Colonna NO',
                lengthM: tNordPillarNwW,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_nord',
              },
              ...nordPaneSegments,
              {
                id: 'seg_terr_nord_pilastro_ne',
                label: `Colonna rossa angolo Nord-Est (${formatMappaMeasurement(tNordPillarNeW)})`,
                shortLabel: 'Colonna NE',
                lengthM: tNordPillarNeW,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_nord',
              },
            ],
          },
          {
            id: 'composite_terrazza_ovest_nord' as const,
            title: `Chiusura Ovest Terrazza Nord (vetro + frangisole · colonna NO)`,
            roomId: 'terrazza_est' as const,
            totalLengthM: tOvestNordTotalM,
            x1: terraceNorthArmWestX,
            z1: -tExt,
            x2: terraceNorthArmWestX,
            z2: terraceNorthZ,
            nx: 1,
            nz: 0,
            heightM: H,
            segments: [
              ...ovestPaneSegments,
              {
                id: 'seg_terr_ovest_pilastro_no',
                label: `Colonna rossa angolo Nord-Ovest (${formatMappaMeasurement(tOvestNordPillarNwD)})`,
                shortLabel: 'Colonna NO',
                lengthM: tOvestNordPillarNwD,
                kind: 'wall' as const,
                targetKind: 'face' as const,
                targetId: 'face_terrazza_ovest_nord',
              },
            ],
          },
          ...(() => {
            const tOvestSalSouthM = r3(Math.max(0.05, terraceSouthInnerZ - saloneVetrataEndZ));
            const tOvestSalTotalM = r3(terraceSouthInnerZ - saloneStartZ);

            return [
              {
                id: 'composite_terrazza_sud' as const,
                title: `Muretto Parapetto Sud (${formatMappaMeasurement(tSudAfterGlassM)} + ${formatMappaMeasurement(terraceGlassThicknessM)} vetro + ${formatMappaMeasurement(tSudBeforeGlassM)})`,
                roomId: 'terrazza_est' as const,
                totalLengthM: tSudTotalM,
                x1: terraceEastX,
                z1: terraceSouthOuterZ,
                x2: cucOuterEastX,
                z2: terraceSouthOuterZ,
                nx: 0,
                nz: -1,
                heightM: 1.097,
                segments: [
                  {
                    id: 'seg_terr_sud_dopo_vetro',
                    label: `Porzione muretto sud dopo il vetro (${formatMappaMeasurement(tSudAfterGlassM)})`,
                    shortLabel: 'Dopo vetro',
                    lengthM: tSudAfterGlassM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_terrazza_sud',
                  },
                  {
                    id: 'seg_terr_sud_vetro_spessore',
                    label: `Spessore vetro balaustra Est (${formatMappaMeasurement(terraceGlassThicknessM)})`,
                    shortLabel: 'Vetro',
                    lengthM: terraceGlassThicknessM,
                    kind: 'opening' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_terrazza_sud',
                  },
                  {
                    id: 'seg_terr_sud_fino_vetro',
                    label: `Porzione muretto sud fino al vetro (${formatMappaMeasurement(tSudBeforeGlassM)})`,
                    shortLabel: 'Fino al vetro',
                    lengthM: tSudBeforeGlassM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_terrazza_sud',
                  },
                ],
              },
              {
                id: 'composite_terrazza_ovest_salone' as const,
                title: `Parete Est Salone lato Terrazza (${formatMappaMeasurement(saloneEstNorthWallLenM)} + vetrata + ${formatMappaMeasurement(tOvestSalSouthM)})`,
                roomId: 'terrazza_est' as const,
                totalLengthM: tOvestSalTotalM,
                x1: terraceWestX,
                z1: saloneStartZ,
                x2: terraceWestX,
                z2: terraceSouthInnerZ,
                nx: 1,
                nz: 0,
                heightM: H,
                segments: [
                  ...(() => {
                    const salMobStartZ = r3(
                      Math.max(
                        saloneStartZ,
                        Math.min(
                          saloneStartZ + saloneEstNorthWallLenM - tMobSalDims.w,
                          saloneStartZ + 0.04
                        )
                      )
                    );
                    const salMobEndZ = r3(
                      Math.min(saloneStartZ + saloneEstNorthWallLenM, salMobStartZ + tMobSalDims.w)
                    );
                    const salMobGapN = r3(Math.max(0, salMobStartZ - saloneStartZ));
                    const salMobLen = r3(Math.max(0.05, salMobEndZ - salMobStartZ));
                    const salMobSouthM = r3(
                      Math.max(0, saloneStartZ + saloneEstNorthWallLenM - salMobEndZ)
                    );
                    const segs: MappaCompositeSegment[] = [];
                    if (salMobGapN > 0.01) {
                      segs.push({
                        id: 'seg_terr_ovest_sal_gap_n',
                        label: `Spazio angolo → mobile bianco (${formatMappaMeasurement(salMobGapN)})`,
                        shortLabel: 'Stacco',
                        lengthM: salMobGapN,
                        kind: 'wall',
                        targetKind: 'face',
                        targetId: 'face_terrazza_ovest_salone',
                      });
                    }
                    segs.push({
                      id: 'seg_terr_ovest_sal_mobile',
                      label: `Mobile bianco + scaffale Salone (${formatMappaMeasurement(salMobLen)})`,
                      shortLabel: 'Mobile Sal.',
                      lengthM: salMobLen,
                      kind: 'furniture',
                      targetKind: 'furniture',
                      targetId: 'furn_terrazza_mobile_salone',
                    });
                    if (salMobSouthM > 0.01) {
                      segs.push({
                        id: 'seg_terr_ovest_sal_nord',
                        label: `Parete Est Salone dopo mobile (${formatMappaMeasurement(salMobSouthM)})`,
                        shortLabel: 'Tratto Nord',
                        lengthM: salMobSouthM,
                        kind: 'wall',
                        targetKind: 'face',
                        targetId: 'face_terrazza_ovest_salone',
                      });
                    }
                    return segs;
                  })(),
                  {
                    id: 'seg_terr_ovest_sal_cornice_est_n',
                    label: 'Cornice esterna nord vetrata lato terrazza (5 cm)',
                    shortLabel: 'Corn. est. N',
                    lengthM: saloneVetrataOuterNorthM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_vetrata_salone',
                  },
                  {
                    id: 'seg_terr_ovest_sal_cornice_int_n',
                    label: 'Cornice interna nord vetrata lato terrazza (5 + 10,5 cm)',
                    shortLabel: 'Corn. int. N',
                    lengthM: r3(saloneVetrataInnerNorthM + saloneVetrataStileNorthM),
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_vetrata_salone',
                  },
                  ...splitTwoLeafCenterSegs({
                    idPrefix: 'seg_terr_ovest_sal_vetrata',
                    labelPrefix: 'Vetrata Est Salone (lato terrazza)',
                    pane1M: saloneVetrataGlass1M,
                    centerMullionM: saloneVetrataCenterMullionM,
                    center1M: saloneVetrataCenterHalf1M,
                    center2M: saloneVetrataCenterHalf2M,
                    pane2M: saloneVetrataGlass2M,
                    targetKind: 'opening',
                    targetId: 'op_vetrata_salone',
                  }),
                  {
                    id: 'seg_terr_ovest_sal_cornice_int_s',
                    label: 'Cornice interna sud vetrata lato terrazza (12 cm)',
                    shortLabel: 'Corn. int. S',
                    lengthM: saloneVetrataStileSouthM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_vetrata_salone',
                  },
                  {
                    id: 'seg_terr_ovest_sal_cornice_est_s',
                    label: 'Cornice esterna sud vetrata lato terrazza (8 cm)',
                    shortLabel: 'Corn. est. S',
                    lengthM: saloneVetrataOuterSouthM,
                    kind: 'opening' as const,
                    targetKind: 'opening' as const,
                    targetId: 'op_vetrata_salone',
                  },
                  {
                    id: 'seg_terr_ovest_sal_sud',
                    label: 'Parete Est Sud (dopo cornice 8cm muro · lato terrazza)',
                    shortLabel: 'Tratto Sud',
                    lengthM: tOvestSalSouthM,
                    kind: 'wall' as const,
                    targetKind: 'face' as const,
                    targetId: 'face_terrazza_ovest_salone',
                  },
                ],
              },
              ...(() => {
                const opBp = openings.find((o) => o.id === 'op_finestra_bagno_principale');
                const opBo = openings.find((o) => o.id === 'op_finestra_bagno_ospiti');
                const opVm = openings.find((o) => o.id === 'op_vetrata_maurizio');
                const winSashStile = 0.064;
                const houseEastTotalM = r3(saloneStartZ + tExt);
                const houseEastSegs: MappaCompositeSegment[] = [];
                if (opBp && opBo) {
                  const bpStartZ = r3(opBp.cz - opBp.widthM / 2);
                  const bpEndZ = r3(opBp.cz + opBp.widthM / 2);
                  const bpCSide = opBp.corniceSideM ?? 0.055;
                  const bpOak = bpCSide >= 0.1 ? r3(Math.max(0.02, bpCSide - winSashStile)) : r3(bpCSide);
                  const bpPane = r3(Math.max(0.05, opBp.widthM - bpOak * 2 - winSashStile * 2));

                  const boStartZ = r3(opBo.cz - opBo.widthM / 2);
                  const boEndZ = r3(opBo.cz + opBo.widthM / 2);
                  const boCSide = opBo.corniceSideM ?? 0.14;
                  const boOak = boCSide >= 0.1 ? r3(Math.max(0.02, boCSide - winSashStile)) : r3(boCSide);
                  const boPane = r3(Math.max(0.05, opBo.widthM - boOak * 2 - winSashStile * 2));

                  const mauWallM = r3(Math.max(0.05, mSouthZ + tExt));
                  const bpNordM = r3(Math.max(0.02, bpStartZ - mSouthZ));
                  const midWinsM = r3(Math.max(0.02, boStartZ - bpEndZ));
                  const boSudM = r3(Math.max(0.02, saloneStartZ - boEndZ));

                  const mauAndBpStartZ = r3(-tExt);
                  const armadioStartZ = r3(
                    Math.max(
                      mauAndBpStartZ,
                      Math.min(bpStartZ - tArmadioMauDims.w - tPiantaBpDims.w - 0.1, mSouthZ - 0.48)
                    )
                  );
                  const armadioEndZ = r3(Math.min(bpStartZ, armadioStartZ + tArmadioMauDims.w));
                  const mauWallSegM = r3(Math.max(0.05, armadioStartZ - mauAndBpStartZ));
                  const armadioSegM = r3(Math.max(0.05, armadioEndZ - armadioStartZ));
                  const piantaStartZ = r3(
                    Math.max(
                      armadioEndZ,
                      Math.min(bpStartZ - tPiantaBpDims.w, bagnoStartZ + 0.36 - tPiantaBpDims.w / 2)
                    )
                  );
                  const piantaEndZ = r3(Math.min(bpStartZ, piantaStartZ + tPiantaBpDims.w));
                  const bpGapNM = r3(Math.max(0, piantaStartZ - armadioEndZ));
                  const piantaSegM = r3(Math.max(0.05, piantaEndZ - piantaStartZ));
                  const bpNordSegM = r3(Math.max(0.02, bpStartZ - piantaEndZ));

                  houseEastSegs.push(
                    {
                      id: 'seg_terr_casa_est_mau',
                      label: `Parete Est Maurizio → armadio grigio (${formatMappaMeasurement(mauWallSegM)})`,
                      shortLabel: 'Maurizio',
                      lengthM: mauWallSegM,
                      kind: 'wall',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_armadio_mau',
                      label: `Armadio alto grigio esterno (${formatMappaMeasurement(armadioSegM)})`,
                      shortLabel: 'Armadio',
                      lengthM: armadioSegM,
                      kind: 'furniture',
                      targetKind: 'furniture',
                      targetId: 'furn_terrazza_armadio_mau',
                    },
                    ...(bpGapNM > 0.01
                      ? [
                          {
                            id: 'seg_terr_casa_est_bp_gap_n',
                            label: `Spazio armadio → pianta (${formatMappaMeasurement(bpGapNM)})`,
                            shortLabel: 'Stacco',
                            lengthM: bpGapNM,
                            kind: 'wall' as const,
                            targetKind: 'face' as const,
                            targetId: 'face_terrazza_casa_est',
                          },
                        ]
                      : []),
                    {
                      id: 'seg_terr_casa_est_pianta_bp',
                      label: `Pianta tropicale in vaso (${formatMappaMeasurement(piantaSegM)})`,
                      shortLabel: 'Pianta',
                      lengthM: piantaSegM,
                      kind: 'furniture',
                      targetKind: 'furniture',
                      targetId: 'furn_terrazza_pianta_bp',
                    },
                    {
                      id: 'seg_terr_casa_est_bp_nord',
                      label: `Tratto pianta → finestra BP (${formatMappaMeasurement(bpNordSegM)})`,
                      shortLabel: 'BP Nord',
                      lengthM: bpNordSegM,
                      kind: 'wall',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bp_cornice_est_n',
                      label: `Cornice est. nord finestra Bagno Princ. (${formatMappaMeasurement(bpOak)})`,
                      shortLabel: 'Corn. est. N',
                      lengthM: bpOak,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bp_cornice_int_n',
                      label: `Cornice int. nord finestra Bagno Princ. (${formatMappaMeasurement(winSashStile)})`,
                      shortLabel: 'Corn. int. N',
                      lengthM: winSashStile,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bp_finestra',
                      label: `Finestra Bagno Principale lato terrazza (${formatMappaMeasurement(bpPane)})`,
                      shortLabel: 'Fin. BP',
                      lengthM: bpPane,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bp_cornice_int_s',
                      label: `Cornice int. sud finestra Bagno Princ. (${formatMappaMeasurement(winSashStile)})`,
                      shortLabel: 'Corn. int. S',
                      lengthM: winSashStile,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bp_cornice_est_s',
                      label: `Cornice est. sud finestra Bagno Princ. (${formatMappaMeasurement(bpOak)})`,
                      shortLabel: 'Corn. est. S',
                      lengthM: bpOak,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_tra_finestre',
                      label: `Muro tra finestre Bagno Princ. e Ospiti (${formatMappaMeasurement(midWinsM)})`,
                      shortLabel: 'Tra fin.',
                      lengthM: midWinsM,
                      kind: 'wall',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bo_cornice_est_n',
                      label: `Cornice est. nord finestra Bagno Ospiti (${formatMappaMeasurement(boOak)})`,
                      shortLabel: 'Corn. est. N',
                      lengthM: boOak,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bo_cornice_int_n',
                      label: `Cornice int. nord finestra Bagno Ospiti (${formatMappaMeasurement(winSashStile)})`,
                      shortLabel: 'Corn. int. N',
                      lengthM: winSashStile,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bo_finestra',
                      label: `Finestra Bagno Ospiti lato terrazza (${formatMappaMeasurement(boPane)})`,
                      shortLabel: 'Fin. BO',
                      lengthM: boPane,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bo_cornice_int_s',
                      label: `Cornice int. sud finestra Bagno Ospiti (${formatMappaMeasurement(winSashStile)})`,
                      shortLabel: 'Corn. int. S',
                      lengthM: winSashStile,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    {
                      id: 'seg_terr_casa_est_bo_cornice_est_s',
                      label: `Cornice est. sud finestra Bagno Ospiti (${formatMappaMeasurement(boOak)})`,
                      shortLabel: 'Corn. est. S',
                      lengthM: boOak,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_est',
                    },
                    ...(() => {
                      const cab2StartZ = r3(
                        Math.max(boEndZ, Math.min(saloneStartZ - tMobBo2Dims.w, boEndZ + 0.05))
                      );
                      const cab2EndZ = r3(Math.min(saloneStartZ, cab2StartZ + tMobBo2Dims.w));
                      const cab2GapN = r3(Math.max(0, cab2StartZ - boEndZ));
                      const cab2LenM = r3(Math.max(0.05, cab2EndZ - cab2StartZ));
                      const boAfterCabM = r3(Math.max(0, saloneStartZ - cab2EndZ));
                      const boSudSegs: MappaCompositeSegment[] = [];
                      if (cab2GapN > 0.01) {
                        boSudSegs.push({
                          id: 'seg_terr_casa_est_bo_gap_cab',
                          label: `Spazio finestra → mobiletto (${formatMappaMeasurement(cab2GapN)})`,
                          shortLabel: 'Stacco',
                          lengthM: cab2GapN,
                          kind: 'wall',
                          targetKind: 'face',
                          targetId: 'face_terrazza_casa_est',
                        });
                      }
                      boSudSegs.push({
                        id: 'seg_terr_casa_est_mobiletto_bo_2',
                        label: `Mobiletto bianco sud Bagno Ospiti (${formatMappaMeasurement(cab2LenM)})`,
                        shortLabel: 'Mob. BO 2',
                        lengthM: cab2LenM,
                        kind: 'furniture',
                        targetKind: 'furniture',
                        targetId: 'furn_terrazza_mobiletto_bo_2',
                      });
                      if (boAfterCabM > 0.01) {
                        boSudSegs.push({
                          id: 'seg_terr_casa_est_bo_sud',
                          label: `Tratto mobiletto → angolo Salone (${formatMappaMeasurement(boAfterCabM)})`,
                          shortLabel: 'BO Sud',
                          lengthM: boAfterCabM,
                          kind: 'wall',
                          targetKind: 'face',
                          targetId: 'face_terrazza_casa_est',
                        });
                      }
                      return boSudSegs;
                    })()
                  );
                } else {
                  houseEastSegs.push({
                    id: 'seg_terr_casa_est_mau',
                    label: `Parete Est Bagni e Camera Maurizio (${formatMappaMeasurement(houseEastTotalM)})`,
                    shortLabel: 'Parete Est',
                    lengthM: houseEastTotalM,
                    kind: 'wall',
                    targetKind: 'face',
                    targetId: 'face_terrazza_casa_est',
                  });
                }

                const houseNorthTotalM = r3(mOuterEastX - terraceNorthArmWestX);
                const houseNorthSegs: MappaCompositeSegment[] = [];
                if (opVm) {
                  const vmStartX = r3(opVm.cx - opVm.widthM / 2);
                  const vmEndX = r3(opVm.cx + opVm.widthM / 2);
                  const vmOuter = r3(opVm.corniceSideM ?? 0.06);
                  const vmInner = 0.05;
                  const vmPane = r3(Math.max(0.05, opVm.widthM - vmOuter * 2 - vmInner * 2));
                  const utilSpan = r3(vmStartX - terraceNorthArmWestX - 0.18);
                  if (utilSpan > 0.45) {
                    houseNorthSegs.push(
                      {
                        id: 'seg_terr_casa_nord_muro_o',
                        label: 'Muro ovest vano caldaia (9 cm)',
                        shortLabel: 'Muro O',
                        lengthM: 0.09,
                        kind: 'wall',
                        targetKind: 'face',
                        targetId: 'face_terrazza_casa_nord',
                      },
                      {
                        id: 'seg_terr_casa_nord_caldaia',
                        label: `Sportelli vano caldaia e VMC (${formatMappaMeasurement(utilSpan)})`,
                        shortLabel: 'Caldaia / VMC',
                        lengthM: utilSpan,
                        kind: 'wall',
                        targetKind: 'face',
                        targetId: 'face_terrazza_casa_nord',
                      },
                      {
                        id: 'seg_terr_casa_nord_spazio_vet',
                        label: 'Muro tra vano caldaia e vetrata (9 cm)',
                        shortLabel: 'Stacco',
                        lengthM: 0.09,
                        kind: 'wall',
                        targetKind: 'face',
                        targetId: 'face_terrazza_casa_nord',
                      }
                    );
                  } else {
                    const westM = r3(Math.max(0.05, vmStartX - terraceNorthArmWestX));
                    houseNorthSegs.push({
                      id: 'seg_terr_casa_nord_muro_o',
                      label: `Parete nord tratto ovest (${formatMappaMeasurement(westM)})`,
                      shortLabel: 'Tratto O',
                      lengthM: westM,
                      kind: 'wall',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    });
                  }
                  const eastM = r3(Math.max(0.05, mOuterEastX - vmEndX));
                  houseNorthSegs.push(
                    {
                      id: 'seg_terr_casa_nord_cornice_est_o',
                      label: `Cornice esterna ovest vetrata Maurizio (${formatMappaMeasurement(vmOuter)})`,
                      shortLabel: 'Corn. est. O',
                      lengthM: vmOuter,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    },
                    {
                      id: 'seg_terr_casa_nord_cornice_int_o',
                      label: `Cornice interna ovest vetrata Maurizio (${formatMappaMeasurement(vmInner)})`,
                      shortLabel: 'Corn. int. O',
                      lengthM: vmInner,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    },
                    ...splitTwoLeafCenterSegs({
                      idPrefix: 'seg_terr_casa_nord_vetrata',
                      labelPrefix: 'Vetrata Maurizio (lato terrazza)',
                      pane1M: Math.max(0.05, (vmPane - Math.min(0.1, vmPane * 0.25)) / 2),
                      centerMullionM: Math.min(0.1, vmPane * 0.25),
                      pane2M: Math.max(0.05, (vmPane - Math.min(0.1, vmPane * 0.25)) / 2),
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    }),
                    {
                      id: 'seg_terr_casa_nord_cornice_int_e',
                      label: `Cornice interna est vetrata Maurizio (${formatMappaMeasurement(vmInner)})`,
                      shortLabel: 'Corn. int. E',
                      lengthM: vmInner,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    },
                    {
                      id: 'seg_terr_casa_nord_cornice_est_e',
                      label: `Cornice esterna est vetrata Maurizio (${formatMappaMeasurement(vmOuter)})`,
                      shortLabel: 'Corn. est. E',
                      lengthM: vmOuter,
                      kind: 'opening',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    },
                    {
                      id: 'seg_terr_casa_nord_muro_e',
                      label: `Parete nord-est Camera Maurizio lato terrazza (${formatMappaMeasurement(eastM)})`,
                      shortLabel: 'Tratto E',
                      lengthM: eastM,
                      kind: 'wall',
                      targetKind: 'face',
                      targetId: 'face_terrazza_casa_nord',
                    }
                  );
                } else {
                  houseNorthSegs.push({
                    id: 'seg_terr_casa_nord_muro_o',
                    label: `Parete Nord Camera Maurizio (${formatMappaMeasurement(houseNorthTotalM)})`,
                    shortLabel: 'Parete Nord',
                    lengthM: houseNorthTotalM,
                    kind: 'wall',
                    targetKind: 'face',
                    targetId: 'face_terrazza_casa_nord',
                  });
                }

                return [
                  {
                    id: 'composite_terrazza_casa_est' as const,
                    title: 'Parete Est Bagni e Camera Maurizio (lato Terrazza)',
                    roomId: 'terrazza_est' as const,
                    totalLengthM: houseEastTotalM,
                    x1: mOuterEastX,
                    z1: -tExt,
                    x2: mOuterEastX,
                    z2: saloneStartZ,
                    nx: 1,
                    nz: 0,
                    heightM: H,
                    segments: houseEastSegs,
                  },
                  {
                    id: 'composite_terrazza_casa_nord' as const,
                    title: 'Parete Nord Camera Maurizio (lato Terrazza)',
                    roomId: 'terrazza_est' as const,
                    totalLengthM: houseNorthTotalM,
                    x1: terraceNorthArmWestX,
                    z1: -tExt,
                    x2: mOuterEastX,
                    z2: -tExt,
                    nx: 0,
                    nz: -1,
                    heightM: H,
                    segments: houseNorthSegs,
                  },
                ];
              })(),
            ];
          })(),
        ];
      })(),
      ...(() => {
        const tovMatOuterWestX = r3(matWestX - tExt);
        const tovSalOuterWestX = r3(saloneWestX - tExt);
        const tovOuterX = r3(tovMatOuterWestX - 1.15);
        const tovNorthZ = -tExt;
        const tovStepZ = saloneStartZ;
        const tovSouthZ = r3(saloneSouthWallZ + tExt);
        const tovPillarW = 0.18;
        const tovSmallSwBayW = 0.95;
        const tovGlassH = r3(0.29 + terraceGlassHeightM);
        const tovPillarZList = [
          tovNorthZ + 0.09,
          (tovNorthZ + tovStepZ) / 2,
          tovStepZ,
          Math.max(tovStepZ + 1.0, tovSouthZ - 0.09 - tovPillarW - tovSmallSwBayW),
          tovSouthZ - 0.09,
        ];

        const makeGlassPaneSegs = (
          prefix: string,
          totalLen: number,
          faceId: string,
          labelCtx: string
        ): MappaCompositeSegment[] => {
          const cleanLen = r3(Math.max(0.05, totalLen));
          const count = Math.max(1, Math.round(cleanLen / 1.1));
          const baseW = r3(cleanLen / count);
          return Array.from({ length: count }, (_, idx) => {
            const w =
              idx === count - 1
                ? r3(Math.max(0.05, cleanLen - baseW * (count - 1)))
                : baseW;
            return {
              id: `${prefix}_${idx + 1}`,
              label:
                count === 1
                  ? `Vetro ${labelCtx} (${formatMappaMeasurement(w)})`
                  : `Vetro ${idx + 1} ${labelCtx} (${formatMappaMeasurement(w)})`,
              shortLabel: count === 1 ? 'Vetro' : `Vetro ${idx + 1}`,
              lengthM: w,
              kind: 'opening' as const,
              targetKind: 'face' as const,
              targetId: faceId,
            };
          });
        };

        // 1) Fronte Ovest: 5 columns + 4 frosted glass balustrade bays
        const ovestSegs: MappaCompositeSegment[] = [];
        const pillarLabels = ['Colonna NO', 'Colonna 2', 'Colonna 3', 'Colonna 4', 'Colonna SO'];
        for (let pi = 0; pi < tovPillarZList.length; pi++) {
          ovestSegs.push({
            id: `seg_tovest_ovest_pilastro_${pi + 1}`,
            label: `${pillarLabels[pi]} fronte ovest (${formatMappaMeasurement(tovPillarW)})`,
            shortLabel: pillarLabels[pi],
            lengthM: tovPillarW,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_tovest_ovest',
          });
          if (pi < tovPillarZList.length - 1) {
            const bayLen = r3(
              tovPillarZList[pi + 1] - tovPillarW / 2 - (tovPillarZList[pi] + tovPillarW / 2)
            );
            const bayDesc =
              pi === 3 ? 'angolo piccolo SO' : `campata ${pi + 1}`;
            ovestSegs.push(
              ...makeGlassPaneSegs(
                `seg_tovest_ovest_vetro_${pi + 1}`,
                bayLen,
                'face_tovest_ovest',
                bayDesc
              )
            );
          }
        }

        // 2) North return balustrade
        const nordTotalM = r3(Math.max(0.25, tovMatOuterWestX - tovOuterX));
        const nordGlassM = r3(Math.max(0.05, nordTotalM - tovPillarW));
        const nordSegs: MappaCompositeSegment[] = [
          {
            id: 'seg_tovest_nord_pilastro_no',
            label: `Colonna NO (${formatMappaMeasurement(tovPillarW)})`,
            shortLabel: 'Colonna NO',
            lengthM: tovPillarW,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_tovest_nord',
          },
          ...makeGlassPaneSegs('seg_tovest_nord_vetro', nordGlassM, 'face_tovest_nord', 'parapetto Nord'),
        ];

        // 3) South return balustrade
        const sudTotalM = r3(Math.max(0.25, tovSalOuterWestX - tovOuterX));
        const sudGlassM = r3(Math.max(0.05, sudTotalM - tovPillarW));
        const sudSegs: MappaCompositeSegment[] = [
          {
            id: 'seg_tovest_sud_pilastro_so',
            label: `Colonna SO (${formatMappaMeasurement(tovPillarW)})`,
            shortLabel: 'Colonna SO',
            lengthM: tovPillarW,
            kind: 'wall',
            targetKind: 'face',
            targetId: 'face_tovest_sud',
          },
          ...makeGlassPaneSegs('seg_tovest_sud_vetro', sudGlassM, 'face_tovest_sud', 'parapetto Sud'),
        ];

        // 4) House West wall along North corridor (Matrimoniale + Roberta)
        const cnSegs: MappaCompositeSegment[] = [];
        const opVMat = openings.find((o) => o.id === 'op_vetrata_matrimoniale');
        const opVRob = openings.find((o) => o.id === 'op_vetrata_roberta');
        const pushWallSpan = (
          arr: MappaCompositeSegment[],
          id: string,
          label: string,
          shortLabel: string,
          len: number,
          faceId: string
        ) => {
          if (len > 0.01) {
            arr.push({
              id,
              label: `${label} (${formatMappaMeasurement(r3(len))})`,
              shortLabel,
              lengthM: r3(len),
              kind: 'wall',
              targetKind: 'face',
              targetId: faceId,
            });
          }
        };
        let cnCursor = tovNorthZ;
        if (opVMat) {
          const s = r3(opVMat.cz - opVMat.widthM / 2);
          const e = r3(opVMat.cz + opVMat.widthM / 2);
          const outerM = Math.min(0.06, r3(opVMat.widthM * 0.15));
          const innerM = Math.min(0.05, r3(Math.max(0, (opVMat.widthM - outerM * 2) * 0.15)));
          const glassM = r3(Math.max(0, opVMat.widthM - (outerM + innerM) * 2));
          pushWallSpan(cnSegs, 'seg_tovest_cn_mat_n', 'Parete nord Matrimoniale', 'Muro N', s - cnCursor, 'face_tovest_casa_nord');
          cnSegs.push(
            {
              id: 'seg_tovest_cn_mat_cornice_est_n',
              label: `Cornice esterna nord vetrata Matrimoniale (${formatMappaMeasurement(matVetOuterNM)})`,
              shortLabel: 'Corn. est. N',
              lengthM: matVetOuterNM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_matrimoniale',
            },
            {
              id: 'seg_tovest_cn_mat_cornice_int_n',
              label: `Cornice interna nord vetrata Matrimoniale (${formatMappaMeasurement(matVetInnerNM)})`,
              shortLabel: 'Corn. int. N',
              lengthM: matVetInnerNM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_matrimoniale',
            },
            ...splitTwoLeafCenterSegs({
              idPrefix: 'seg_tovest_cn_vet_mat',
              labelPrefix: 'Vetrata Matrimoniale',
              pane1M: matVetPane1M,
              centerMullionM: r3(matVetCenter1M + matVetCenter2M),
              center1M: matVetCenter1M,
              center2M: matVetCenter2M,
              pane2M: matVetPane2M,
              targetKind: 'opening',
              targetId: 'op_vetrata_matrimoniale',
            }),
            {
              id: 'seg_tovest_cn_mat_cornice_int_s',
              label: `Cornice interna sud vetrata Matrimoniale (${formatMappaMeasurement(matVetInnerSM)})`,
              shortLabel: 'Corn. int. S',
              lengthM: matVetInnerSM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_matrimoniale',
            },
            {
              id: 'seg_tovest_cn_mat_cornice_est_s',
              label: `Cornice esterna sud vetrata Matrimoniale (${formatMappaMeasurement(matVetOuterSM)})`,
              shortLabel: 'Corn. est. S',
              lengthM: matVetOuterSM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_matrimoniale',
            }
          );
          cnCursor = e;
        }
        if (opVRob) {
          const s = r3(opVRob.cz - opVRob.widthM / 2);
          const e = r3(opVRob.cz + opVRob.widthM / 2);
          const outerM = Math.min(0.06, r3(opVRob.widthM * 0.15));
          const innerM = Math.min(0.05, r3(Math.max(0, (opVRob.widthM - outerM * 2) * 0.15)));
          const glassM = r3(Math.max(0, opVRob.widthM - (outerM + innerM) * 2));
          pushWallSpan(cnSegs, 'seg_tovest_cn_centro', 'Parete tra le vetrate', 'Muro centro', s - cnCursor, 'face_tovest_casa_nord');
          cnSegs.push(
            {
              id: 'seg_tovest_cn_rob_cornice_est_n',
              label: `Cornice esterna nord vetrata Roberta (${formatMappaMeasurement(robVetOuterNM)})`,
              shortLabel: 'Corn. est. N',
              lengthM: robVetOuterNM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_roberta',
            },
            {
              id: 'seg_tovest_cn_rob_cornice_int_n',
              label: `Cornice interna nord vetrata Roberta (${formatMappaMeasurement(robVetInnerNM)})`,
              shortLabel: 'Corn. int. N',
              lengthM: robVetInnerNM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_roberta',
            },
            ...splitTwoLeafCenterSegs({
              idPrefix: 'seg_tovest_cn_vet_rob',
              labelPrefix: 'Vetrata Roberta',
              pane1M: robVetPane1M,
              centerMullionM: r3(robVetCenter1M + robVetCenter2M),
              center1M: robVetCenter1M,
              center2M: robVetCenter2M,
              pane2M: robVetPane2M,
              targetKind: 'opening',
              targetId: 'op_vetrata_roberta',
            }),
            {
              id: 'seg_tovest_cn_rob_cornice_int_s',
              label: `Cornice interna sud vetrata Roberta (${formatMappaMeasurement(robVetInnerSM)})`,
              shortLabel: 'Corn. int. S',
              lengthM: robVetInnerSM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_roberta',
            },
            {
              id: 'seg_tovest_cn_rob_cornice_est_s',
              label: `Cornice esterna sud vetrata Roberta (${formatMappaMeasurement(robVetOuterSM)})`,
              shortLabel: 'Corn. est. S',
              lengthM: robVetOuterSM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_roberta',
            }
          );
          cnCursor = e;
        }
        pushWallSpan(cnSegs, 'seg_tovest_cn_rob_s', 'Parete sud Roberta', 'Muro S', tovStepZ - cnCursor, 'face_tovest_casa_nord');

        // 5) House West wall along wide South patio (Salone + Ripostiglio) — split vetrata into cornici + glass matching Salone
        const csSegs: MappaCompositeSegment[] = [];
        let csCursor = tovStepZ;
        if (hasSaloneOvestVetrata) {
          const salOvestGlassW = r3(
            saloneOvestVetrataGlass1M +
              saloneOvestVetrataCenterMullionM +
              saloneOvestVetrataGlass2M
          );
          pushWallSpan(csSegs, 'seg_tovest_cs_sal_n', 'Parete nord Salone lato terrazza', 'Muro N', saloneOvestVetrataStartZ - csCursor, 'face_tovest_casa_salone');
          csSegs.push(
            {
              id: 'seg_tovest_cs_cornice_est_n',
              label: 'Cornice esterna nord vetrata lato terrazza (8 cm)',
              shortLabel: 'Corn. est. N',
              lengthM: saloneOvestVetrataOuterNorthM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_salone_ovest',
            },
            {
              id: 'seg_tovest_cs_cornice_int_n',
              label: 'Cornice interna nord vetrata lato terrazza (12 cm)',
              shortLabel: 'Corn. int. N',
              lengthM: saloneOvestVetrataStileNorthM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_salone_ovest',
            },
            ...splitTwoLeafCenterSegs({
              idPrefix: 'seg_tovest_cs_vetrata',
              labelPrefix: 'Vetrata Ovest Salone (lato terrazza)',
              pane1M: saloneOvestVetrataGlass1M,
              centerMullionM: saloneOvestVetrataCenterMullionM,
              center1M: saloneOvestVetrataCenterHalf1M,
              center2M: saloneOvestVetrataCenterHalf2M,
              pane2M: saloneOvestVetrataGlass2M,
              targetKind: 'opening',
              targetId: 'op_vetrata_salone_ovest',
            }),
            {
              id: 'seg_tovest_cs_cornice_int_s',
              label: 'Cornice interna sud vetrata lato terrazza (12 cm)',
              shortLabel: 'Corn. int. S',
              lengthM: saloneOvestVetrataStileSouthM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_salone_ovest',
            },
            {
              id: 'seg_tovest_cs_cornice_est_s',
              label: 'Cornice esterna sud vetrata lato terrazza (8 cm)',
              shortLabel: 'Corn. est. S',
              lengthM: saloneOvestVetrataOuterSouthM,
              kind: 'opening',
              targetKind: 'opening',
              targetId: 'op_vetrata_salone_ovest',
            }
          );
          csCursor = saloneOvestVetrataEndZ;
        }
        pushWallSpan(csSegs, 'seg_tovest_cs_sal_s', 'Parete sud Salone / Ripostiglio', 'Muro S', tovSouthZ - csCursor, 'face_tovest_casa_salone');

        return [
          {
            id: 'composite_tovest_ovest' as const,
            title: 'Fronte Ovest Terrazza Ovest (5 colonne · 4 campate vetrate)',
            roomId: 'terrazza_ovest' as const,
            totalLengthM: r3(tovSouthZ - tovNorthZ),
            x1: tovOuterX,
            z1: tovNorthZ,
            x2: tovOuterX,
            z2: tovSouthZ,
            nx: 1,
            nz: 0,
            heightM: tovGlassH,
            segments: ovestSegs,
          },
          {
            id: 'composite_tovest_nord' as const,
            title: 'Parapetto Nord Terrazza Ovest (colonna NO · vetri)',
            roomId: 'terrazza_ovest' as const,
            totalLengthM: nordTotalM,
            x1: tovOuterX,
            z1: tovNorthZ,
            x2: tovMatOuterWestX,
            z2: tovNorthZ,
            nx: 0,
            nz: 1,
            heightM: tovGlassH,
            segments: nordSegs,
          },
          {
            id: 'composite_tovest_sud' as const,
            title: 'Parapetto Sud Terrazza Ovest (colonna SO · vetri)',
            roomId: 'terrazza_ovest' as const,
            totalLengthM: sudTotalM,
            x1: tovOuterX,
            z1: tovSouthZ,
            x2: tovSalOuterWestX,
            z2: tovSouthZ,
            nx: 0,
            nz: -1,
            heightM: tovGlassH,
            segments: sudSegs,
          },
          {
            id: 'composite_tovest_casa_nord' as const,
            title: 'Parete Ovest Matrimoniale e Roberta (lato Terrazza Ovest)',
            roomId: 'terrazza_ovest' as const,
            totalLengthM: r3(tovStepZ - tovNorthZ),
            x1: tovMatOuterWestX,
            z1: tovNorthZ,
            x2: tovMatOuterWestX,
            z2: tovStepZ,
            nx: -1,
            nz: 0,
            heightM: H,
            segments: cnSegs,
          },
          {
            id: 'composite_tovest_casa_salone' as const,
            title: 'Parete Ovest Salone e Ripostiglio (lato Terrazza Ovest)',
            roomId: 'terrazza_ovest' as const,
            totalLengthM: r3(tovSouthZ - tovStepZ),
            x1: tovSalOuterWestX,
            z1: tovStepZ,
            x2: tovSalOuterWestX,
            z2: tovSouthZ,
            nx: -1,
            nz: 0,
            heightM: H,
            segments: csSegs,
          },
        ];
      })(),
    ];

  const targetFaceSegCount = new Map<string, number>();
  const targetOpeningSegCount = new Map<string, number>();
  for (const cg of compositeWalls) {
    for (const seg of cg.segments) {
      if (seg.targetKind === 'face') {
        targetFaceSegCount.set(seg.targetId, (targetFaceSegCount.get(seg.targetId) || 0) + 1);
      } else if (seg.kind === 'opening' && !seg.id.includes('cornice')) {
        targetOpeningSegCount.set(
          seg.targetId,
          (targetOpeningSegCount.get(seg.targetId) || 0) + 1
        );
      }
    }
  }
  const confirmedSegIdSet = new Set(cfg.confirmedSegmentIds || []);
  const segOverrides = cfg.segmentMeasureOverrides || {};
  const unlockedOverrideSet = new Set(cfg.unlockedOverrideKeys || []);
  for (const cg of compositeWalls) {
    let anySegLenOverridden = false;
    for (const seg of cg.segments) {
      const builtin = seg.isBuiltinExact ?? false;
      const customLen =
        !builtin || unlockedOverrideSet.has(`seg:${seg.id}`) ? segOverrides[seg.id] : undefined;
      if (
        !drivenSegIdSet.has(seg.id) &&
        typeof customLen === 'number' &&
        Number.isFinite(customLen) &&
        (seg.kind === 'wall' ? customLen >= 0 : customLen > 0)
      ) {
        if (Math.abs(seg.lengthM - customLen) >= 0.0005) {
          seg.lengthM = customLen;
          anySegLenOverridden = true;
        }
      }
      const uniqueFaceConfirmed =
        seg.targetKind === 'face' &&
        targetFaceSegCount.get(seg.targetId) === 1 &&
        confirmedIdSet.has(seg.targetId);
      const uniqueOpeningConfirmed =
        seg.targetKind === 'opening' &&
        !seg.id.includes('cornice') &&
        targetOpeningSegCount.get(seg.targetId) === 1 &&
        confirmedIdSet.has(seg.targetId);
      const linkedFurnWidthConfirmed =
        seg.id === 'seg_cuc_ovest_frigo' &&
        (Boolean(cfg.confirmedFurnitureMeasureIds?.includes('furn_cuc_frigo:w')) ||
          typeof cfg.furnitureMeasureOverrides?.furn_cuc_frigo?.widthM === 'number');
      seg.isBuiltinExact = builtin;
      seg.isExact = Boolean(
        builtin ||
          confirmedSegIdSet.has(seg.id) ||
          typeof customLen === 'number' ||
          uniqueFaceConfirmed ||
          uniqueOpeningConfirmed ||
          linkedFurnWidthConfirmed
      );
      if (
        seg.isExact &&
        seg.targetKind === 'opening' &&
        !seg.id.includes('cornice') &&
        targetOpeningSegCount.get(seg.targetId) === 1
      ) {
        const opMatch = openings.find((o) => o.id === seg.targetId);
        if (opMatch) opMatch.isExact = true;
      }
    }
    if (anySegLenOverridden) {
      cg.segments = cg.segments.filter((s) => !(s.kind === 'wall' && s.lengthM < 0.0005));
      cg.totalLengthM = r3(cg.segments.reduce((acc, s) => acc + s.lengthM, 0));
    }
  }

  // Scrivania Nera in Camera Maurizio NW corner (guidata da mauDeskNordLayout / mauDeskOvestLayout)
  const links = cfg.furnitureLinks || {};
  const deskOrientation = cfg.deskOrientation === 'ovest' ? 'ovest' : 'nord';
  const mauDeskLayout = deskOrientation === 'nord' ? mauDeskNordLayout : mauDeskOvestLayout;
  const deskW = mauDeskLayout.widths[0];
  const deskSpanX = deskOrientation === 'nord' ? deskW : 0.6;
  const deskSpanZ = deskOrientation === 'nord' ? 0.6 : deskW;
  const deskMargin = 0.015;
  const deskCx = deskOrientation === 'nord' ? mauDeskLayout.centers[0] : r3(deskMargin + deskSpanX / 2);
  const deskCz = deskOrientation === 'nord' ? r3(deskMargin + deskSpanZ / 2) : mauDeskLayout.centers[0];
  const deskScaleX = deskW / 1.2;
  const deskLocalToWorld = (lx: number, lz: number) =>
    deskOrientation === 'nord'
      ? { cx: r3(deskCx + lx * deskScaleX), cz: r3(deskCz + lz) }
      : { cx: r3(deskCx + lz), cz: r3(deskCz - lx * deskScaleX) };
  const mauPcW = mauDeskLayout.widths[1];
  const mauPcCx = deskOrientation === 'nord' ? mauDeskLayout.centers[1] : 0.285;
  const mauPcCz = deskOrientation === 'nord' ? 0.285 : mauDeskLayout.centers[1];

  // Camera Matrimoniale Bed, Nightstands & Wallpaper behind bed (guidati da matNordLayout)
  const bedW = matNordLayout.widths[1];
  const bedD = 2.16;
  const bedH = 1.12;
  const nsSxW = matNordLayout.widths[0];
  const nsDxW = matNordLayout.widths[2];
  const nsD = 0.47;
  const nsH = 0.5;
  const wallGap = 0.02;

  const bedCx = matNordLayout.centers[1];
  const bedCz = r3(wallGap + bedD / 2);
  const bedSpanX = bedW;
  const bedSpanZ = bedD;
  const bedFacing = 'sud' as const;

  const nsSxCx = matNordLayout.centers[0];
  const nsSxCz = r3(wallGap + nsD / 2);
  const nsDxCx = matNordLayout.centers[2];
  const nsDxCz = r3(wallGap + nsD / 2);
  const nsSpanZ = nsD;

  const wallpapers: MappaWallpaperItem[] = [
    {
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
    },
  ];

  const febalPrimaryLinkedId =
    links.furn_salone_madia ??
    links.furn_salone_cassettoni ??
    links.furn_salone_pensili_tv ??
    links.furn_mat_letto ??
    links.furn_mat_armadio;

  const sharedCamProductId =
    links.furn_salone_telecamera ??
    links.furn_mat_telecamera ??
    links.furn_rob_telecamera ??
    links.furn_mau_telecamera;

  const furniture: MappaFurnitureItem[] = [
    {
      id: 'furn_mau_scrivania',
      kind: 'desk',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Scrivania Nera',
      subtitle: `Angolo Nord-Ovest · ${Math.round(deskW * 100)} × 60cm`,
      widthM: deskW,
      depthM: 0.6,
      heightM: 0.75,
      spanX: deskSpanX,
      spanZ: deskSpanZ,
      cx: deskCx,
      cz: deskCz,
      orientation: deskOrientation,
      colorHex: '#171717',
      linkedProductId: links.furn_mau_scrivania ?? cfg.deskLinkedProductId,
      compositeGroupId: deskOrientation === 'nord' ? 'composite_mau_nord' : 'composite_mau_ovest',
    },
    (() => {
      const pos = deskLocalToWorld(0.04, 0.44);
      return {
        id: 'furn_mau_sedia' as const,
        kind: 'desk_chair' as const,
        roomId: 'camera_maurizio' as const,
        roomName: 'Camera Maurizio',
        label: 'Sedia Gaming Scrivania',
        subtitle: 'Sedia ergonomica nero/rosso davanti alla scrivania',
        widthM: 0.56,
        depthM: 0.56,
        heightM: 1.22,
        baseY: 0,
        spanX: 0.56,
        spanZ: 0.56,
        cx: pos.cx,
        cz: pos.cz,
        orientation: deskOrientation,
        colorHex: '#b91c1c',
        linkedProductId: links.furn_mau_sedia,
      };
    })(),
    (() => {
      const pos = deskLocalToWorld(-0.25, -0.14);
      return {
        id: 'furn_mau_monitor_sx' as const,
        kind: 'monitor' as const,
        roomId: 'camera_maurizio' as const,
        roomName: 'Camera Maurizio',
        label: 'Monitor Sinistro',
        subtitle: 'Schermo sinistro sulla scrivania · 50 × 12 × H 39cm',
        widthM: 0.5,
        depthM: 0.14,
        heightM: 0.39,
        baseY: 0.75,
        spanX: deskOrientation === 'nord' ? 0.5 : 0.18,
        spanZ: deskOrientation === 'nord' ? 0.18 : 0.5,
        cx: pos.cx,
        cz: pos.cz,
        orientation: deskOrientation,
        colorHex: '#18181b',
        linkedProductId: links.furn_mau_monitor_sx,
      };
    })(),
    (() => {
      const pos = deskLocalToWorld(0.25, -0.14);
      return {
        id: 'furn_mau_monitor_dx' as const,
        kind: 'monitor' as const,
        roomId: 'camera_maurizio' as const,
        roomName: 'Camera Maurizio',
        label: 'Monitor Destro',
        subtitle: 'Schermo destro sulla scrivania · 50 × 12 × H 39cm',
        widthM: 0.5,
        depthM: 0.14,
        heightM: 0.39,
        baseY: 0.75,
        spanX: deskOrientation === 'nord' ? 0.5 : 0.18,
        spanZ: deskOrientation === 'nord' ? 0.18 : 0.5,
        cx: pos.cx,
        cz: pos.cz,
        orientation: deskOrientation,
        colorHex: '#18181b',
        linkedProductId: links.furn_mau_monitor_dx,
      };
    })(),
    (() => {
      const pos = deskLocalToWorld(-0.04, 0.1);
      return {
        id: 'furn_mau_laptop_hp' as const,
        kind: 'laptop' as const,
        roomId: 'camera_maurizio' as const,
        roomName: 'Camera Maurizio',
        label: 'PC Portatile Aziendale HP',
        subtitle: 'Portatile aziendale chiuso sulla scrivania · 32 × 22 × H 1,8cm',
        widthM: 0.32,
        depthM: 0.22,
        heightM: 0.018,
        baseY: 0.754,
        spanX: deskOrientation === 'nord' ? 0.32 : 0.22,
        spanZ: deskOrientation === 'nord' ? 0.22 : 0.32,
        cx: pos.cx,
        cz: pos.cz,
        orientation: deskOrientation,
        colorHex: '#d4d4d8',
        linkedProductId: links.furn_mau_laptop_hp,
      };
    })(),
    (() => {
      const pos = deskLocalToWorld(-0.4, 0.1);
      return {
        id: 'furn_mau_macbook' as const,
        kind: 'laptop' as const,
        roomId: 'camera_maurizio' as const,
        roomName: 'Camera Maurizio',
        label: 'MacBook Pro 16" (2021)',
        subtitle: 'Grigio siderale · Lato sinistro scrivania · 35,6 × 24,8 × H 1,7cm',
        widthM: 0.356,
        depthM: 0.248,
        heightM: 0.017,
        baseY: 0.75,
        spanX: deskOrientation === 'nord' ? 0.356 : 0.248,
        spanZ: deskOrientation === 'nord' ? 0.248 : 0.356,
        cx: pos.cx,
        cz: pos.cz,
        orientation: deskOrientation,
        colorHex: '#5c6066',
        linkedProductId: links.furn_mau_macbook,
      };
    })(),
    (() => {
      const pos = deskLocalToWorld(0.43, 0.12);
      return {
        id: 'furn_mau_iphone' as const,
        kind: 'smartphone' as const,
        roomId: 'camera_maurizio' as const,
        roomName: 'Camera Maurizio',
        label: 'iPhone 17 Pro Max',
        subtitle: 'Arancione cosmico · Lato destro scrivania · 7,8 × 16,3 × H 0,9cm',
        widthM: 0.078,
        depthM: 0.163,
        heightM: 0.009,
        baseY: 0.75,
        spanX: deskOrientation === 'nord' ? 0.078 : 0.163,
        spanZ: deskOrientation === 'nord' ? 0.163 : 0.078,
        cx: pos.cx,
        cz: pos.cz,
        orientation: deskOrientation,
        colorHex: '#ea580c',
        linkedProductId: links.furn_mau_iphone,
      };
    })(),
    {
      id: 'furn_mau_pc_tower',
      kind: 'pc_tower',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Case PC Fisso',
      subtitle: 'Torre desktop nera a pavimento lato destro scrivania',
      widthM: mauPcW,
      depthM: 0.46,
      heightM: 0.45,
      baseY: 0,
      spanX: deskOrientation === 'nord' ? mauPcW : 0.46,
      spanZ: deskOrientation === 'nord' ? 0.46 : mauPcW,
      cx: mauPcCx,
      cz: mauPcCz,
      orientation: deskOrientation,
      colorHex: '#18181b',
      linkedProductId: links.furn_mau_pc_tower,
      compositeGroupId: deskOrientation === 'nord' ? 'composite_mau_nord' : 'composite_mau_ovest',
    },
    {
      id: 'furn_mau_scaffale',
      kind: 'wire_rack',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Scaffale Metallico 4 Ripiani',
      subtitle: 'Angolo Nord-Est · griglia nera con contenitori',
      widthM: mauEstLayout.widths[0],
      depthM: 0.34,
      heightM: 0.72,
      baseY: 0,
      spanX: 0.34,
      spanZ: mauEstLayout.widths[0],
      cx: r3(mauEastXAt(mauEstLayout.centers[0]) - 0.02 - 0.34 / 2),
      cz: mauEstLayout.centers[0],
      orientation: 'ovest',
      colorHex: '#27272a',
      linkedProductId: links.furn_mau_scaffale,
      compositeGroupId: 'composite_mau_est',
    },
    {
      id: 'furn_mau_chitarra_acustica',
      kind: 'guitar',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Chitarra Acustica Sunburst',
      subtitle: 'Su supporto a pavimento · Parete Est',
      widthM: mauEstLayout.widths[1],
      depthM: 0.28,
      heightM: 1.02,
      baseY: 0,
      spanX: 0.28,
      spanZ: mauEstLayout.widths[1],
      cx: r3(mauEastXAt(mauEstLayout.centers[1]) - 0.22),
      cz: mauEstLayout.centers[1],
      orientation: 'ovest',
      colorHex: '#b45309',
      linkedProductId: links.furn_mau_chitarra_acustica,
      compositeGroupId: 'composite_mau_est',
    },
    {
      id: 'furn_mau_ukulele',
      kind: 'ukulele',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Ukulele in Legno',
      subtitle: 'Su supporto basso tra le due chitarre · Parete Est',
      widthM: mauEstLayout.widths[2],
      depthM: 0.18,
      heightM: 0.58,
      baseY: 0,
      spanX: 0.18,
      spanZ: mauEstLayout.widths[2],
      cx: r3(mauEastXAt(mauEstLayout.centers[2]) - 0.16),
      cz: mauEstLayout.centers[2],
      orientation: 'ovest',
      colorHex: '#78350f',
      linkedProductId: links.furn_mau_ukulele,
      compositeGroupId: 'composite_mau_est',
    },
    {
      id: 'furn_mau_chitarra_elettrica',
      kind: 'guitar',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Chitarra Elettrica Blu Ibanez',
      subtitle: 'Su supporto a pavimento · Parete Est',
      widthM: mauEstLayout.widths[3],
      depthM: 0.28,
      heightM: 1.0,
      baseY: 0,
      spanX: 0.28,
      spanZ: mauEstLayout.widths[3],
      cx: r3(mauEastXAt(mauEstLayout.centers[3]) - 0.22),
      cz: mauEstLayout.centers[3],
      orientation: 'ovest',
      colorHex: '#1e3a8a',
      linkedProductId: links.furn_mau_chitarra_elettrica,
      compositeGroupId: 'composite_mau_est',
    },
    {
      id: 'furn_mau_ampli',
      kind: 'guitar_amp',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Amplificatore Chitarra Ibanez',
      subtitle: 'Nero a pavimento · lato sud chitarre',
      widthM: mauEstLayout.widths[4],
      depthM: 0.22,
      heightM: 0.32,
      baseY: 0,
      spanX: 0.22,
      spanZ: mauEstLayout.widths[4],
      cx: r3(mauEastXAt(mauEstLayout.centers[4]) - 0.02 - 0.22 / 2),
      cz: mauEstLayout.centers[4],
      orientation: 'ovest',
      colorHex: '#18181b',
      linkedProductId: links.furn_mau_ampli,
      compositeGroupId: 'composite_mau_est',
    },
    {
      id: 'furn_mau_mensole_est',
      kind: 'wall_shelves_group',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Mensole Nere Parete Est',
      subtitle: 'Mensola lunga manga/libri + 3 mensole nere con collezionabili',
      widthM: 2.86,
      depthM: 0.24,
      heightM: 1.18,
      baseY: 1.22,
      spanX: 0.24,
      spanZ: 2.86,
      cx: r3(mauEastXAt(1.54) - 0.24 / 2),
      cz: 1.54,
      orientation: 'ovest',
      colorHex: '#18181b',
      linkedProductId: links.furn_mau_mensole_est,
    },
    {
      id: 'furn_mau_poltrona',
      kind: 'armchair',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Poltrona Nera',
      subtitle: 'Angolo Sud-Est · ecopelle nera con braccioli',
      widthM: mauSudLayout.widths[1],
      depthM: mauEstLayout.widths[5],
      heightM: 0.88,
      baseY: 0,
      spanX: mauSudLayout.widths[1],
      spanZ: mauEstLayout.widths[5],
      cx: mauSudLayout.centers[1],
      cz: mauEstLayout.centers[5],
      orientation: 'nord',
      colorHex: '#18181b',
      linkedProductId: links.furn_mau_poltrona,
    },
    {
      id: 'furn_mau_sedie_pieghevoli',
      kind: 'folding_chairs',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Sedie Pieghevoli Bianche',
      subtitle: 'Appoggiate alla parete Sud · accanto alla poltrona',
      widthM: mauSudLayout.widths[0],
      depthM: 0.16,
      heightM: 0.82,
      baseY: 0,
      spanX: mauSudLayout.widths[0],
      spanZ: 0.16,
      cx: mauSudLayout.centers[0],
      cz: r3(mSouthZ - 0.11),
      orientation: 'nord',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_mau_sedie_pieghevoli,
      compositeGroupId: 'composite_mau_sud',
    },
    {
      id: 'furn_mau_cyclette',
      kind: 'exercise_bike',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Cyclette Pieghevole',
      subtitle: 'Ultrasport bianca e giallo/arancio davanti alla parete Sud',
      widthM: 0.46,
      depthM: 0.84,
      heightM: 1.14,
      baseY: 0,
      spanX: 0.84,
      spanZ: 0.46,
      cx: 1.98,
      cz: r3(mSouthZ - 0.56),
      orientation: 'ovest',
      colorHex: '#f59e0b',
      linkedProductId: links.furn_mau_cyclette,
    },
    {
      id: 'furn_mau_telecamera',
      kind: 'security_camera',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Telecamerina Wi-Fi',
      subtitle: 'Parete Sud dopo la cyclette pieghevole · punta verso la Vetrata Camera Maurizio',
      widthM: 0.07,
      depthM: 0.07,
      heightM: 0.08,
      baseY: 0.016,
      spanX: 0.07,
      spanZ: 0.07,
      cx: 1.34,
      cz: r3(mSouthZ - 0.14),
      orientation: 'sud',
      colorHex: '#f8fafc',
      linkedProductId: sharedCamProductId,
      groupId: 'group_telecamerina',
      groupLabel: 'Telecamerina Wi-Fi',
      groupPrimaryId: 'furn_salone_telecamera',
      groupRoleLabel: 'Camera Maurizio',
    },
    {
      id: 'furn_mau_tenda',
      kind: 'curtain',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Tenda Bianca',
      subtitle: 'Parete Nord · tenda a soffitto su Vetrata Nord',
      widthM: r3(mEastX - 0.12 - 1.44),
      depthM: 0.08,
      heightM: r3(H - 0.08),
      baseY: 0.04,
      spanX: r3(mEastX - 0.12 - 1.44),
      spanZ: 0.08,
      cx: r3((1.44 + mEastX - 0.12) / 2),
      cz: 0.14,
      orientation: 'nord',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_mau_tenda,
    },
    {
      id: 'furn_mau_scatola_derivazione',
      kind: 'storage_prop',
      roomId: 'camera_maurizio',
      roomName: 'Camera Maurizio',
      label: 'Scatola di derivazione (coperchio con 4 viti)',
      subtitle:
        'Parete Ovest · chiusura bianca a 4 viti; svitandola si vedono corrugati, cavo antenna TV e cavo ethernet',
      widthM: 0.6,
      depthM: 0.016,
      heightM: 0.32,
      baseY: 0.18,
      spanX: 0.016,
      spanZ: 0.6,
      cx: 0.008,
      cz: 1.24,
      orientation: 'ovest',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_mau_scatola_derivazione,
    },
    {
      id: 'furn_rob_scrivania',
      kind: 'desk',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Scrivania Tortora',
      subtitle: 'Parete Nord · avorio/tortora con gambe sagomate e mensole sopra',
      widthM: robNordLayout.widths[1],
      depthM: 0.56,
      heightM: 0.77,
      baseY: 0,
      spanX: robNordLayout.widths[1],
      spanZ: 0.56,
      cx: robNordLayout.centers[1],
      cz: r3(robStartZ + 0.02 + 0.56 / 2),
      orientation: 'nord',
      colorHex: '#dcd4c8',
      linkedProductId: links.furn_rob_scrivania,
      compositeGroupId: 'composite_rob_nord',
    },
    {
      id: 'furn_rob_sedia',
      kind: 'desk_chair',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Sedia Ufficio Beige',
      subtitle: 'Girevole beige/avorio in rete con ruote davanti alla scrivania',
      widthM: 0.58,
      depthM: 0.58,
      heightM: 1.04,
      baseY: 0,
      spanX: 0.58,
      spanZ: 0.58,
      cx: r3(robNordLayout.centers[1] + 0.06),
      cz: r3(robStartZ + 0.94),
      orientation: 'nord',
      colorHex: '#e7e0d4',
      linkedProductId: links.furn_rob_sedia,
    },
    {
      id: 'furn_rob_mobiletto',
      kind: 'cabinet_tall',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Mobiletto Alto Tortora',
      subtitle: 'Angolo Nord-Ovest · anta chiusa e stampa d’epoca appesa',
      widthM: robNordLayout.widths[0],
      depthM: 0.42,
      heightM: 1.48,
      baseY: 0,
      spanX: robNordLayout.widths[0],
      spanZ: 0.42,
      cx: robNordLayout.centers[0],
      cz: r3(robStartZ + 0.02 + 0.42 / 2),
      orientation: 'nord',
      colorHex: '#dcd4c8',
      linkedProductId: links.furn_rob_mobiletto,
      compositeGroupId: 'composite_rob_nord',
    },
    {
      id: 'furn_rob_tv',
      kind: 'tv',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'TV Nera Camera Roberta',
      subtitle: 'Sopra il mobiletto alto nell’angolo Nord-Ovest',
      widthM: 0.58,
      depthM: 0.16,
      heightM: 0.4,
      baseY: 1.48,
      spanX: 0.58,
      spanZ: 0.16,
      cx: robNordLayout.centers[0],
      cz: r3(robStartZ + 0.02 + 0.42 / 2),
      orientation: 'nord',
      colorHex: '#18181b',
      linkedProductId: links.furn_rob_tv,
    },
    {
      id: 'furn_rob_tavolino',
      kind: 'side_table',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Tavolino Tortora con Abat-jour',
      subtitle: 'Parete Est accanto alla porta · gambe sagomate',
      widthM: robEstLayout.widths[0],
      depthM: 0.38,
      heightM: 0.7,
      baseY: 0,
      spanX: 0.38,
      spanZ: robEstLayout.widths[0],
      cx: r3(matEastX - 0.02 - 0.38 / 2),
      cz: robEstLayout.centers[0],
      orientation: 'ovest',
      colorHex: '#dcd4c8',
      linkedProductId: links.furn_rob_tavolino,
      compositeGroupId: 'composite_rob_est',
    },
    {
      id: 'furn_rob_telecamera',
      kind: 'security_camera',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Telecamerina Wi-Fi',
      subtitle: 'Sopra il tavolino tortora accanto all’ingresso',
      widthM: 0.07,
      depthM: 0.07,
      heightM: 0.08,
      baseY: 0.7,
      spanX: 0.07,
      spanZ: 0.07,
      cx: r3(matEastX - 0.02 - 0.38 / 2 - 0.05),
      cz: r3(robEstLayout.centers[0] - 0.08),
      orientation: 'ovest',
      colorHex: '#f8fafc',
      linkedProductId: sharedCamProductId,
      groupId: 'group_telecamerina',
      groupLabel: 'Telecamerina Wi-Fi',
      groupPrimaryId: 'furn_salone_telecamera',
      groupRoleLabel: 'Camera Roberta',
    },
    {
      id: 'furn_rob_divano',
      kind: 'sofa',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Divano Rosso 2 Posti',
      subtitle: 'Parete Sud · tessuto rosso con cuscini e quadro floreale sopra',
      widthM: robSudLayout.widths[2],
      depthM: 0.86,
      heightM: 0.84,
      baseY: 0,
      spanX: robSudLayout.widths[2],
      spanZ: 0.86,
      cx: robSudLayout.centers[2],
      cz: r3(robEndZ - 0.02 - 0.86 / 2),
      orientation: 'sud',
      colorHex: '#b91c1c',
      linkedProductId: links.furn_rob_divano,
      compositeGroupId: 'composite_rob_sud',
    },
    {
      id: 'furn_rob_mobile_stampante',
      kind: 'printer_stand',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Mobiletto Bianco Stampante',
      subtitle: 'Parete Sud · ripiani aperti sotto la stampante',
      widthM: robSudLayout.widths[1],
      depthM: 0.4,
      heightM: 0.72,
      baseY: 0,
      spanX: robSudLayout.widths[1],
      spanZ: 0.4,
      cx: robSudLayout.centers[1],
      cz: r3(robEndZ - 0.02 - 0.4 / 2),
      orientation: 'sud',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_rob_mobile_stampante,
      compositeGroupId: 'composite_rob_sud',
    },
    {
      id: 'furn_rob_stampante',
      kind: 'printer',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Stampante Nera',
      subtitle: 'Sopra il mobiletto bianco · Parete Sud Camera Roberta',
      widthM: 0.42,
      depthM: 0.3,
      heightM: 0.16,
      baseY: 0.72,
      spanX: 0.42,
      spanZ: 0.3,
      cx: robSudLayout.centers[1],
      cz: r3(robEndZ - 0.02 - 0.4 / 2),
      orientation: 'sud',
      colorHex: '#18181b',
      linkedProductId: links.furn_rob_stampante,
    },
    {
      id: 'furn_rob_lampada_terra',
      kind: 'floor_lamp',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Piantana Paralume Bianco',
      subtitle: 'Angolo Sud-Ovest · davanti alla tenda bianca',
      widthM: robSudLayout.widths[0],
      depthM: 0.34,
      heightM: 1.62,
      baseY: 0,
      spanX: robSudLayout.widths[0],
      spanZ: 0.34,
      cx: robSudLayout.centers[0],
      cz: r3(robEndZ - 0.32),
      orientation: 'nord',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_rob_lampada_terra,
      compositeGroupId: 'composite_rob_sud',
    },
    {
      id: 'furn_rob_lampadario',
      kind: 'chandelier',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Lampadario a Sospensione',
      subtitle: 'Soffitto centro stanza · paralume cilindrico avorio',
      widthM: 0.42,
      depthM: 0.42,
      heightM: r3(Math.max(0.45, H - 2.08)),
      baseY: 2.08,
      spanX: 0.42,
      spanZ: 0.42,
      cx: r3((robWestX + matEastX) / 2),
      cz: r3((robStartZ + robEndZ) / 2),
      orientation: 'nord',
      colorHex: '#fef3c7',
      linkedProductId: links.furn_rob_lampadario,
    },
    {
      id: 'furn_rob_tenda',
      kind: 'curtain',
      roomId: 'camera_roberta',
      roomName: 'Camera Roberta',
      label: 'Tenda Bianca',
      subtitle: 'Parete Ovest · tenda a soffitto a tutta altezza',
      widthM: r3(robEndZ - robStartZ - 0.08),
      depthM: 0.08,
      heightM: r3(H - 0.08),
      baseY: 0.04,
      spanX: 0.08,
      spanZ: r3(robEndZ - robStartZ - 0.08),
      cx: r3(robWestX + 0.14),
      cz: r3((robStartZ + robEndZ) / 2),
      orientation: 'ovest',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_rob_tenda,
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
      linkedProductId: links.furn_mat_letto ?? febalPrimaryLinkedId,
      groupId: 'group_febal',
      groupLabel: 'Febal Casa',
      groupPrimaryId: 'furn_salone_madia',
      groupRoleLabel: 'Struttura Letto',
      compositeGroupId: 'composite_mat_nord',
    },
    {
      id: 'furn_mat_comodino_sx',
      kind: 'nightstand',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Comodino Sinistro',
      subtitle: `Grigio tortora · 2 cassetti · ${Math.round(nsSxW * 100)} × 47 × 50cm`,
      widthM: nsSxW,
      depthM: nsD,
      heightM: nsH,
      spanX: nsSxW,
      spanZ: nsSpanZ,
      cx: nsSxCx,
      cz: nsSxCz,
      orientation: bedFacing,
      colorHex: '#c2bfb8',
      linkedProductId: links.furn_mat_comodino_sx,
      compositeGroupId: 'composite_mat_nord',
    },
    {
      id: 'furn_mat_comodino_dx',
      kind: 'nightstand',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Comodino Destro',
      subtitle: `Grigio tortora · 2 cassetti · ${Math.round(nsDxW * 100)} × 47 × 50cm`,
      widthM: nsDxW,
      depthM: nsD,
      heightM: nsH,
      spanX: nsDxW,
      spanZ: nsSpanZ,
      cx: nsDxCx,
      cz: nsDxCz,
      orientation: bedFacing,
      colorHex: '#c2bfb8',
      linkedProductId: links.furn_mat_comodino_dx,
      compositeGroupId: 'composite_mat_nord',
    },
    (() => {
      const armadioWestGapM = armadioWestGapShared;
      const armadioEastGapM = armadioEastGapShared;
      const armadioWidthM = armadioWidthShared;
      const armadioDepthM = 0.6;
      const armadioHeightM = r3(Math.min(H - 0.14, 2.54));
      return {
        id: 'furn_mat_armadio' as const,
        kind: 'wardrobe' as const,
        roomId: 'camera_matrimoniale' as const,
        roomName: 'Camera Matrimoniale',
        label: 'Armadio 7 ante tortora',
        subtitle: 'Parete Sud · 7 ante tortora con profili verticali a tutta altezza · H 254cm',
        widthM: armadioWidthM,
        depthM: armadioDepthM,
        heightM: armadioHeightM,
        baseY: 0,
        spanX: armadioWidthM,
        spanZ: armadioDepthM,
        cx: r3((matWestX + armadioWestGapM + matEastX - armadioEastGapM) / 2),
        cz: r3(matEndZ - armadioDepthM / 2 - 0.01),
        orientation: 'sud' as const,
        colorHex: '#bcb0a3',
        linkedProductId: links.furn_mat_armadio ?? febalPrimaryLinkedId,
        groupId: 'group_febal' as const,
        groupLabel: 'Febal Casa',
        groupPrimaryId: 'furn_salone_madia' as const,
        groupRoleLabel: 'Armadio 7 ante',
        compositeGroupId: 'composite_mat_sud' as const,
      };
    })(),
    (() => {
      const comoWidthM = matComoWidthM;
      const comoDepthM = 0.48; // 48 cm
      const comoHeightM = 0.78; // 78 cm (3 cassetti)
      const comoWallGapM = 0.015; // 1.5 cm da parete est
      const comoFromNorthM = matComoFromNorthM;
      return {
        id: 'furn_mat_como' as const,
        kind: 'dresser' as const,
        roomId: 'camera_matrimoniale' as const,
        roomName: 'Camera Matrimoniale',
        label: 'Comò 3 cassetti tortora',
        subtitle: `Parete Est · ${Math.round(comoWidthM * 100)} × 48cm · ${Math.round(comoFromNorthM * 100)}cm da Nord · Specchio rotondo`,
        widthM: comoWidthM,
        depthM: comoDepthM,
        heightM: comoHeightM,
        baseY: 0,
        spanX: comoDepthM,
        spanZ: comoWidthM,
        cx: r3(matEastX - comoWallGapM - comoDepthM / 2),
        cz: r3(comoFromNorthM + comoWidthM / 2),
        orientation: 'ovest' as const,
        colorHex: '#bcb0a3',
        linkedProductId: links.furn_mat_como,
        compositeGroupId: 'composite_mat_est' as const,
      };
    })(),
    (() => {
      const comoWidthM = matComoWidthM;
      const comoDepthM = 0.48;
      const comoHeightM = 0.78;
      const comoWallGapM = 0.015;
      const comoFromNorthM = matComoFromNorthM;
      const comoCx = r3(matEastX - comoWallGapM - comoDepthM / 2);
      const comoCz = r3(comoFromNorthM + comoWidthM / 2);
      return {
        id: 'furn_mat_telecamera' as const,
        kind: 'security_camera' as const,
        roomId: 'camera_matrimoniale' as const,
        roomName: 'Camera Matrimoniale',
        label: 'Telecamerina Wi-Fi',
        subtitle: 'Sopra mini-cassettiera sul comò · stesso modello di quella in Salone',
        widthM: 0.07,
        depthM: 0.07,
        heightM: 0.08,
        baseY: r3(comoHeightM + 0.3),
        spanX: 0.07,
        spanZ: 0.07,
        cx: r3(comoCx + 0.02),
        cz: r3(comoCz - 0.27),
        orientation: 'ovest' as const,
        colorHex: '#f8fafc',
        linkedProductId: sharedCamProductId,
        groupId: 'group_telecamerina' as const,
        groupLabel: 'Telecamerina Wi-Fi',
        groupPrimaryId: 'furn_salone_telecamera' as const,
        groupRoleLabel: 'Camera Matrimoniale',
      };
    })(),
    {
      id: 'furn_mat_tenda',
      kind: 'curtain',
      roomId: 'camera_matrimoniale',
      roomName: 'Camera Matrimoniale',
      label: 'Tenda Bianca',
      subtitle: 'Parete Ovest · tenda ondulata a soffitto davanti a Vetrata Camera Matrimoniale',
      widthM: r3(matVetrataWidth + 0.16),
      depthM: 0.08,
      heightM: r3(H - 0.08),
      baseY: 0.04,
      spanX: 0.08,
      spanZ: r3(matVetrataWidth + 0.16),
      cx: r3(matWestX + 0.095),
      cz: r3(matVetrataStartZ + matVetrataWidth / 2),
      orientation: 'ovest',
      curtainMode: 'drape',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_mat_tenda,
    },
    {
      id: 'furn_salone_madia',
      kind: 'sideboard',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Madia Bianca',
      subtitle: 'Push-pull · Parete Nord-Est · 48.5cm da porta · 40cm da muro · 1.5cm staccata',
      widthM: madiaWidthM,
      depthM: madiaDepthM,
      heightM: madiaHeightM,
      spanX: madiaWidthM,
      spanZ: madiaDepthM,
      cx: r3(saloneNorthEastStartX + saloneNorthEastDoorToMadiaM + madiaWidthM / 2),
      cz: r3(saloneStartZ + madiaWallGapM + madiaDepthM / 2),
      orientation: 'nord',
      colorHex: '#f8fafc',
      linkedProductId: febalPrimaryLinkedId,
      compositeGroupId: 'composite_salone_nord',
      groupId: 'group_febal',
      groupLabel: 'Febal Casa',
      groupPrimaryId: 'furn_salone_madia',
      groupRoleLabel: 'Madia Bianca',
    },
    {
      id: 'furn_salone_cassettoni',
      kind: 'lowboard',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Due Cassettoni Bianchi',
      subtitle: '2 moduli · Parete Nord-Ovest · 24.5cm da porta · 27.5cm da muro · 1.5cm staccati',
      widthM: cassettoniWidthM,
      depthM: cassettoniDepthM,
      heightM: cassettoniHeightM,
      spanX: cassettoniWidthM,
      spanZ: cassettoniDepthM,
      cx: cassettoniCx,
      cz: cassettoniCz,
      orientation: 'nord',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_salone_cassettoni ?? febalPrimaryLinkedId,
      compositeGroupId: 'composite_salone_nord',
      groupId: 'group_febal',
      groupLabel: 'Febal Casa',
      groupPrimaryId: 'furn_salone_madia',
      groupRoleLabel: 'Due Cassettoni',
    },
    {
      id: 'furn_salone_pensili_tv',
      kind: 'tv_wall_unit',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Pensili Cassettoni sopra TV',
      subtitle: '2 moduli sospesi bianchi + 4 vani aperti noce sopra TV · Parete Nord-Ovest',
      widthM: r3(cassettoniWidthM - 0.02),
      depthM: 0.34,
      heightM: 0.64,
      baseY: 1.66,
      spanX: r3(cassettoniWidthM - 0.02),
      spanZ: 0.34,
      cx: cassettoniCx,
      cz: r3(saloneStartZ + 0.34 / 2),
      orientation: 'nord',
      colorHex: '#3e2d24',
      linkedProductId: links.furn_salone_pensili_tv ?? febalPrimaryLinkedId,
      groupId: 'group_febal',
      groupLabel: 'Febal Casa',
      groupPrimaryId: 'furn_salone_madia',
      groupRoleLabel: 'Pensili sopra TV',
    },
    {
      id: 'furn_salone_telecamera',
      kind: 'security_camera',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Telecamerina Wi-Fi',
      subtitle: 'Sopra i due cassettoni bianchi · stesso modello di quella in Camera Matrimoniale',
      widthM: 0.07,
      depthM: 0.07,
      heightM: 0.08,
      baseY: cassettoniHeightM,
      spanX: 0.07,
      spanZ: 0.07,
      cx: r3(cassettoniCx + cassettoniWidthM / 2 - 0.1),
      cz: r3(cassettoniCz + 0.08),
      orientation: 'nord',
      colorHex: '#f8fafc',
      linkedProductId: sharedCamProductId,
      groupId: 'group_telecamerina',
      groupLabel: 'Telecamerina Wi-Fi',
      groupPrimaryId: 'furn_salone_telecamera',
      groupRoleLabel: 'Salone (su cassettoni)',
    },
    {
      id: 'furn_salone_lampada_rossa',
      kind: 'table_lamp',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Lampada Rossa Pigna',
      subtitle: 'Ceramica siciliana bordeaux con paralume · Lato sinistro sopra i cassettoni TV',
      widthM: 0.34,
      depthM: 0.34,
      heightM: 0.66,
      baseY: cassettoniHeightM,
      spanX: 0.34,
      spanZ: 0.34,
      cx: r3(cassettoniCx - cassettoniWidthM / 2 + 0.25),
      cz: r3(cassettoniCz - 0.055),
      orientation: 'nord',
      colorHex: '#6b1020',
      linkedProductId: links.furn_salone_lampada_rossa,
    },
    {
      id: 'furn_salone_alexa_bianca',
      kind: 'smart_speaker',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Alexa Bianca (Echo Dot)',
      subtitle: 'Altoparlante smart bianco · Dietro la pigna rossa a sinistra della TV',
      widthM: 0.11,
      depthM: 0.11,
      heightM: 0.1,
      baseY: cassettoniHeightM,
      spanX: 0.11,
      spanZ: 0.11,
      cx: r3(cassettoniCx - cassettoniWidthM / 2 + 0.495),
      cz: r3(cassettoniCz - 0.1),
      orientation: 'nord',
      colorHex: '#f1f5f9',
      linkedProductId: links.furn_salone_alexa_bianca,
    },
    {
      id: 'furn_salone_tv',
      kind: 'tv',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'TV TCL 75"',
      subtitle: 'Base su cassettone dx dalla riga centrale · Top a 142cm da terra',
      widthM: tvWidthM,
      depthM: tvDepthM,
      heightM: tvHeightM,
      baseY: cassettoniHeightM,
      spanX: tvWidthM,
      spanZ: tvDepthM,
      cx: tvCx,
      cz: tvCz,
      orientation: 'nord',
      colorHex: '#18181b',
      linkedProductId: links.furn_salone_tv,
    },
    {
      id: 'furn_salone_narwal',
      kind: 'robot_dock',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Stazione Narwal Flow 2',
      subtitle: 'Base nera · 7.5cm da muro · 5.5cm ovest da madia · 7cm da porta',
      widthM: narwalWidthM,
      depthM: narwalDepthM,
      heightM: narwalHeightM,
      spanX: narwalWidthM,
      spanZ: narwalDepthM,
      cx: narwalCx,
      cz: r3(saloneStartZ + narwalWallOffsetM + narwalDepthM / 2),
      orientation: 'nord',
      colorHex: '#111827',
      linkedProductId: links.furn_salone_narwal,
    },
    {
      id: 'furn_salone_tavolo',
      kind: 'dining_table',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Tavolo da Pranzo',
      subtitle: 'Legno noce e metallo · con vaso centrotavola',
      widthM: 0.9,
      depthM: 1.6,
      heightM: 0.76,
      spanX: 0.9,
      spanZ: 1.6,
      cx: r3(saloneEastX - 1.12),
      cz: r3(saloneStartZ + 1.85),
      orientation: 'nord',
      colorHex: '#5d4a3e',
      linkedProductId: links.furn_salone_tavolo,
    },
    {
      id: 'furn_salone_sedie',
      kind: 'dining_chairs',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Set 4 Sedie Sala da Pranzo',
      subtitle: '4 sedie velluto beige intorno al tavolo da pranzo (44 × 43cm cad.)',
      widthM: 0.44,
      depthM: 0.43,
      heightM: 0.9,
      baseY: 0,
      spanX: 1.74,
      spanZ: 1.2,
      cx: r3(saloneEastX - 1.12),
      cz: r3(saloneStartZ + 1.85),
      orientation: 'nord',
      colorHex: '#d8ccb7',
      linkedProductId: links.furn_salone_sedie,
    },
    {
      id: 'furn_salone_lampadario',
      kind: 'chandelier',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Lampadario Salone',
      subtitle: 'Sospensione in ottone e tubi di vetro sopra tavolo da pranzo',
      widthM: 0.52,
      depthM: 0.52,
      heightM: r3(H - 1.88),
      baseY: 1.88,
      spanX: 0.52,
      spanZ: 0.52,
      cx: r3(saloneEastX - 1.12),
      cz: r3(saloneStartZ + 1.85),
      orientation: 'nord',
      colorHex: '#c59f4e',
      linkedProductId: links.furn_salone_lampadario,
    },
    {
      id: 'furn_salone_statua',
      kind: 'statue',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Statua Bianca sopra Madia',
      subtitle: 'Busto classico scolpito bianco sopra Madia Bianca',
      widthM: 0.28,
      depthM: 0.22,
      heightM: 0.42,
      baseY: madiaHeightM,
      spanX: 0.28,
      spanZ: 0.22,
      cx: r3(saloneNorthEastStartX + saloneNorthEastDoorToMadiaM + madiaWidthM / 2 + 0.22),
      cz: r3(saloneStartZ + madiaWallGapM + madiaDepthM / 2 + 0.02),
      orientation: 'nord',
      colorHex: '#f3f1ec',
      linkedProductId: links.furn_salone_statua,
    },
    ...(() => {
      const cassettoniSouthEdgeZ = r3(cassettoniCz + cassettoniDepthM / 2);
      const pianoNorthEdgeZ = r3(ripNorthZ - tInt - 0.02 - 0.58);
      const sofaNorthEdgeZ = r3(cassettoniSouthEdgeZ + 0.8);
      const sofaSouthEdgeZ = r3(Math.max(sofaNorthEdgeZ + 1.4, pianoNorthEdgeZ - 1.3));
      const saloneSofaWidthM = 2.6; // Schienale 2 m 60 cm (Divano Madeira di Federici Sofà)
      const saloneSofaDepthM = r3(sofaSouthEdgeZ - sofaNorthEdgeZ);
      const saloneSofaCz = r3((sofaNorthEdgeZ + sofaSouthEdgeZ) / 2);
      const saloneSofaCx = r3(saloneWestX + 0.14 + saloneSofaWidthM / 2);
      const saloneRugWidthM = 2.78; // 278 cm Est-Ovest
      const saloneRugDepthM = 2.01; // 201 cm lato corto Est (Nord-Sud)
      const saloneRugNorthEdgeZ = r3(cassettoniSouthEdgeZ + 0.3); // 30 cm di distanza dai cassettoni TV
      const saloneRugCz = r3(saloneRugNorthEdgeZ + saloneRugDepthM / 2);
      const saloneRugCx = r3(saloneWestX + 0.14 + saloneRugWidthM / 2);

      return [
        {
          id: 'furn_salone_divano' as const,
          kind: 'sofa' as const,
          roomId: 'salone' as const,
          roomName: 'Salone',
          label: 'Divano Madeira Beige',
          subtitle:
            'Federici Sofà · schienale 260cm, bracciolo est 100 × 7cm, cuscini 70 × 60cm · ~80cm dai cassettoni',
          widthM: saloneSofaWidthM,
          depthM: saloneSofaDepthM,
          heightM: 0.94,
          spanX: saloneSofaWidthM,
          spanZ: saloneSofaDepthM,
          cx: saloneSofaCx,
          cz: saloneSofaCz,
          orientation: 'nord' as const,
          colorHex: '#cfc2ae',
          linkedProductId: links.furn_salone_divano,
        },
        {
          id: 'furn_salone_tappeto' as const,
          kind: 'rug' as const,
          roomId: 'salone' as const,
          roomName: 'Salone',
          label: 'Tappeto Rosso Salone',
          subtitle: '278 × 201cm (lato est) · a 30cm dai cassettoni TV, parzialmente sotto il divano',
          widthM: saloneRugWidthM,
          depthM: saloneRugDepthM,
          heightM: 0.012,
          baseY: 0.016,
          spanX: saloneRugWidthM,
          spanZ: saloneRugDepthM,
          cx: saloneRugCx,
          cz: saloneRugCz,
          orientation: 'nord' as const,
          colorHex: '#7f1122',
          linkedProductId: links.furn_salone_tappeto,
        },
      ];
    })(),
    {
      id: 'furn_salone_pianoforte',
      kind: 'piano',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Pianoforte Verticale',
      subtitle: `Legno scuro lucido su parete Ripostiglio (${formatMappaMeasurement(ripNordPianoW)} · ${formatMappaMeasurement(ripNordEastGapM)} da angolo est, ${formatMappaMeasurement(ripNordWestGapM)} da parete ovest) e pouf grigio`,
      widthM: ripNordPianoW,
      depthM: 0.58,
      heightM: 1.12,
      spanX: ripNordPianoW,
      spanZ: 0.58,
      cx: r3(ripEastX + tInt - ripNordEastGapM - ripNordPianoW / 2),
      cz: r3(ripNorthZ - tInt - 0.02 - 0.58 / 2),
      orientation: 'sud',
      colorHex: '#4a2816',
      linkedProductId: links.furn_salone_pianoforte,
      compositeGroupId: 'composite_salone_rip_nord',
    },
    {
      id: 'furn_salone_medaglione',
      kind: 'wall_medallion',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Medaglione Traforato',
      subtitle: 'Decorazione murale bronzo antico sopra il pianoforte',
      widthM: 1.11,
      depthM: 0.04,
      heightM: 1.11,
      baseY: 1.205,
      spanX: 1.11,
      spanZ: 0.04,
      cx: r3(ripEastX + tInt - 0.385 - 1.5 / 2),
      cz: r3(ripNorthZ - tInt - 0.012),
      orientation: 'sud',
      colorHex: '#8b7251',
      linkedProductId: links.furn_salone_medaglione,
    },
    {
      id: 'furn_salone_tenda_est',
      kind: 'curtain',
      roomId: 'salone',
      roomName: 'Salone',
      label: 'Tenda Bianca Vetrata Est',
      subtitle: 'Parete Est · tenda ondulata a soffitto davanti a Vetrata Est Salone',
      widthM: r3(saloneVetrataWidthM + 0.16),
      depthM: 0.08,
      heightM: r3(H - 0.08),
      baseY: 0.04,
      spanX: 0.08,
      spanZ: r3(saloneVetrataWidthM + 0.16),
      cx: r3(saloneEastX - 0.12),
      cz: r3(saloneVetrataStartZ + saloneVetrataWidthM / 2),
      orientation: 'ovest',
      curtainMode: 'drape',
      colorHex: '#f8fafc',
      linkedProductId: links.furn_salone_tenda_est,
    },
    ...(hasSaloneOvestVetrata
      ? [
          {
            id: 'furn_salone_tenda_ovest' as const,
            kind: 'curtain' as const,
            roomId: 'salone' as const,
            roomName: 'Salone',
            label: 'Tenda Bianca Vetrata Ovest',
            subtitle: 'Parete Ovest · tenda ondulata a soffitto davanti a Vetrata Ovest Salone',
            widthM: r3(saloneOvestVetrataWidthM + 0.16),
            depthM: 0.08,
            heightM: r3(H - 0.08),
            baseY: 0.04,
            spanX: 0.08,
            spanZ: r3(saloneOvestVetrataWidthM + 0.16),
            cx: r3(saloneWestX + 0.095),
            cz: r3(saloneOvestVetrataStartZ + saloneOvestVetrataWidthM / 2),
            orientation: 'ovest' as const,
            curtainMode: 'drape' as const,
            colorHex: '#f8fafc',
            linkedProductId: links.furn_salone_tenda_ovest,
          },
        ]
      : []),
    ...(() => {
      const cucWinW = cucEstWinW;
      const cucWinH = cucEstWinH;
      const cucWinRawSum =
        cucEstWinOuterNorthM +
        cucEstWinInnerNorthM +
        cucEstWinPane1M +
        cucEstWinCenterHalf1M +
        cucEstWinCenterHalf2M +
        cucEstWinPane2M +
        cucEstWinInnerSouthM +
        cucEstWinOuterSouthM;
      const cucWinScale = cucWinRawSum > 0.001 ? cucWinW / cucWinRawSum : 1;
      const kWinOuterN = cucEstWinOuterNorthM * cucWinScale;
      const kWinInnerN = cucEstWinInnerNorthM * cucWinScale;
      const kWinPane1 = cucEstWinPane1M * cucWinScale;
      const kWinCenter1 = cucEstWinCenterHalf1M * cucWinScale;
      const kWinCenter2 = cucEstWinCenterHalf2M * cucWinScale;
      const kWinPane2 = cucEstWinPane2M * cucWinScale;
      const cucShadePane1W = r3(Math.max(0.05, kWinPane1));
      const cucShadePane2W = r3(Math.max(0.05, kWinPane2));
      const cucShadePane1Cz = r3(cucEstWinCutZ1 + kWinOuterN + kWinInnerN + kWinPane1 / 2);
      const cucShadePane2Cz = r3(
        cucEstWinCutZ1 + kWinOuterN + kWinInnerN + kWinPane1 + kWinCenter1 + kWinCenter2 + kWinPane2 / 2
      );
      const kWinOuterFrameY = Math.min(0.055, cucWinH * 0.15);
      const kWinInnerOpenH = Math.max(0.08, cucWinH - kWinOuterFrameY * 2);
      const kWinSashRailY = Math.min(0.09, kWinInnerOpenH * 0.25);
      const kWinGlassH = Math.max(0.06, kWinInnerOpenH - kWinSashRailY * 2);
      const cucShadePaneH = r3(kWinGlassH + kWinSashRailY);
      const cucShadeBaseY = r3(cucEstWinCutY1 + kWinOuterFrameY + kWinSashRailY);
      // Inner frame spans x = [cucEastX - 0.04, cucEastX - 0.02]; hang pleats cleanly in front (covering top rail of inner frame)
      const cucShadeCx = r3(cucEastX - 0.0475);
      return [
        {
          id: 'furn_cuc_tenda_nord' as const,
          kind: 'curtain' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Tenda Finestra Nord',
          subtitle: 'Appoggiata sui 2 cm superiori della cornice interna · copre la parte alta e il vetro nord',
          widthM: cucShadePane1W,
          depthM: 0.04,
          heightM: cucShadePaneH,
          baseY: cucShadeBaseY,
          spanX: 0.04,
          spanZ: cucShadePane1W,
          cx: cucShadeCx,
          cz: cucShadePane1Cz,
          orientation: 'ovest' as const,
          curtainMode: 'roman_vertical' as const,
          colorHex: '#fdfcf9',
          linkedProductId: links.furn_cuc_tenda_nord,
        },
        {
          id: 'furn_cuc_tenda_sud' as const,
          kind: 'curtain' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Tenda Finestra Sud',
          subtitle: 'Appoggiata sui 2 cm superiori della cornice interna · copre la parte alta e il vetro sud',
          widthM: cucShadePane2W,
          depthM: 0.04,
          heightM: cucShadePaneH,
          baseY: cucShadeBaseY,
          spanX: 0.04,
          spanZ: cucShadePane2W,
          cx: cucShadeCx,
          cz: cucShadePane2Cz,
          orientation: 'ovest' as const,
          curtainMode: 'roman_vertical' as const,
          colorHex: '#fdfcf9',
          linkedProductId: links.furn_cuc_tenda_sud,
        },
      ];
    })(),
    {
      id: 'furn_cuc_veneta',
      kind: 'kitchen_run',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Cucina Veneta Cucine',
      subtitle: `H 89.5cm · P ${formatMappaMeasurement(cucBaseDepthM)} (${formatMappaMeasurement(cucSudBordinoM)} bordino est + ${formatMappaMeasurement(cucSudTopM)} top), gole antracite, penisola noce, cappa, lavello, pensili, colonne e paretina`,
      widthM: cucRunLenM,
      depthM: cucBaseDepthM,
      heightM: cucBaseHeightM,
      baseY: 0,
      spanX: cucBaseDepthM,
      spanZ: cucRunLenM,
      cx: r3(cucEastX - cucBaseDepthM / 2),
      cz: r3(saloneEndZ + cucRunLenM / 2),
      orientation: 'est',
      colorHex: '#fafaf9',
      linkedProductId: links.furn_cuc_veneta ?? links.furn_cuc_paretina,
      groupId: 'group_cucina_veneta',
      groupLabel: 'Cucina Veneta Cucine',
      groupPrimaryId: 'furn_cuc_veneta',
      groupRoleLabel: 'Top marmo, bordini e alzatina',
    },
    ...(() => {
      const floorY = 0.016;
      const topThick = 0.022;
      const golaH = 0.03;
      const plinthH = 0.123;
      const baseDoorH = r3(Math.max(0.4, cucBaseHeightM - floorY - topThick - golaH - plinthH));
      const baseY = r3(floorY + plinthH);
      const modGap = 0.005;
      const southFillerW = Math.min(0.11, Math.max(0, cucRunLenM - 1.5));
      const readFixedModW = (id: MappaFurnitureId, defW: number, minW = 0.25, maxW = 1.4) => {
        const ovW = cfg.furnitureMeasureOverrides?.[id]?.widthM;
        return r3(ovW && ovW > 0 ? clamp(ovW, minW, maxW) : defW);
      };
      const drawer40W = readFixedModW('furn_cuc_cassettone_40', 0.40, 0.2, 1.0);
      const sinkDrawersW = readFixedModW('furn_cuc_cassettoni_lavello', 0.90, 0.45, 1.5);
      const dishwasherW = readFixedModW('furn_cuc_lavastoviglie', 0.60, 0.4, 1.0);
      const southDrawersW = readFixedModW('furn_cuc_cassettoni_sud', 0.70, 0.35, 1.4);
      const totalModCount = 6;
      const northUsableW = Math.max(
        0.6,
        cucRunLenM -
          southFillerW -
          drawer40W -
          sinkDrawersW -
          dishwasherW -
          southDrawersW -
          modGap * (totalModCount - 1)
      );
      const northFracSum = 0.18 + 0.24;
      const fracs: Array<{
        id: MappaFurnitureId;
        frac: number;
        fixedW?: number;
        label: string;
        subtitle: string;
        role: string;
      }> = [
        {
          id: 'furn_cuc_base_angolo',
          frac: 0.18 / northFracSum,
          label: 'Base Angolo Penisola',
          subtitle: 'Modulo base angolare nord cucina sotto piano snack (misure stimate)',
          role: 'Base angolo nord',
        },
        {
          id: 'furn_cuc_cassettoni_induzione',
          frac: 0.24 / northFracSum,
          label: 'Cassettoni sotto Induzione',
          subtitle: '2 cassettoni bianchi opachi con gola antracite sotto il piano induzione (misure stimate)',
          role: 'Cassettoni induzione',
        },
        {
          id: 'furn_cuc_cassettone_40',
          frac: 0,
          fixedW: drawer40W,
          label: 'Cassettone 40cm',
          subtitle:
            'Cassettone estraibile bianco opaco (40 cm) con olio e cassetta di patate',
          role: 'Cassettone 40cm',
        },
        {
          id: 'furn_cuc_cassettoni_lavello',
          frac: 0,
          fixedW: sinkDrawersW,
          label: 'Cassettoni sotto Lavello',
          subtitle:
            '90 cm · cassetto superiore con pastiglie lavastoviglie · cassettone inferiore con 3 bidoni della spazzatura',
          role: 'Cassettoni lavello',
        },
        {
          id: 'furn_cuc_lavastoviglie',
          frac: 0,
          fixedW: dishwasherW,
          label: 'Anta Lavastoviglie',
          subtitle: 'Modulo incasso lavastoviglie a destra (sud) dei cassettoni del lavello (60 cm)',
          role: 'Lavastoviglie',
        },
        {
          id: 'furn_cuc_cassettoni_sud',
          frac: 0,
          fixedW: southDrawersW,
          label: 'Cassettoni Finali Sud',
          subtitle:
            '70 cm · 2 cassettoni bianchi opachi con gola antracite · 11 cm di colonna/fascia di chiusura fino alla parete libera sud',
          role: 'Cassettoni sud',
        },
      ];
      let curZ = saloneEndZ;
      const baseItems = fracs.map((spec) => {
        const mw = spec.fixedW ?? r3(northUsableW * spec.frac);
        const cz = r3(curZ + mw / 2);
        curZ += mw + modGap;
        return {
          id: spec.id,
          kind: 'kitchen_module' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: spec.label,
          subtitle: spec.subtitle,
          widthM: mw,
          depthM: cucBaseDepthM,
          heightM: baseDoorH,
          baseY,
          spanX: cucBaseDepthM,
          spanZ: mw,
          cx: r3(cucEastX - cucBaseDepthM / 2),
          cz,
          orientation: 'est' as const,
          colorHex: '#fafaf9',
          linkedProductId: links[spec.id],
          groupId: 'group_cucina_veneta' as const,
          groupLabel: 'Cucina Veneta Cucine',
          groupPrimaryId: 'furn_cuc_veneta' as const,
          groupRoleLabel: spec.role,
        };
      });

      const hoodStartRel = cucEstHoodStartRel;
      const hoodW = cucEstHoodW;
      const alzatinaH = 0.36; // 36 cm paretina antischizzi in gres porcellanato
      const hoodWallGapH = 0.31; // 31 cm parete color mattoncino tra antischizzi e pensile cappa
      const hoodTopYM = r3(cucParetinaBaseYM + cucParetinaHeightM); // 2,155 m allineato a paretina e colonne
      const hoodBaseYM = r3(cucBaseHeightM + alzatinaH + hoodWallGapH); // 1,565 m
      const hoodH = r3(Math.max(0.3, hoodTopYM - hoodBaseYM)); // 0,59 m
      const hoodD = 0.34;
      const hoodCz = r3(saloneEndZ + hoodStartRel + hoodW / 2);

      const rpW = cucEstRightPensileW;
      const rpH = hoodH; // 0,59 m allineato al pensile cappa (36cm antischizzi + 31cm parete color mattoncino sotto)
      const rpD = 0.34;
      const southGap = cucEstSouthGapM;
      const rpTopY = r3(hoodBaseYM + hoodH);
      const rpCz = r3(saloneEndZ + cucRunLenM - southGap - rpW / 2);

      const winW = cucEstWinW;
      const winH = cucEstWinH;
      const winD = 0.04;
      const winCz = cucEstWinCenterZ;
      const winBaseY = cucEstWinCutY1;
      const sinkW = 0.82;
      const sinkD = 0.46;
      const sinkH = 0.18;
      const sinkCz = r3(winCz - 0.02);

      const snackOv = cfg.furnitureMeasureOverrides?.furn_cuc_piano_snack;
      const penW =
        snackOv?.widthM && snackOv.widthM > 0 ? r3(snackOv.widthM) : 0.91; // 91 cm Sud–Nord
      const penDepth =
        snackOv?.depthM && snackOv.depthM > 0 ? r3(snackOv.depthM) : 1.405; // 140,5 cm Ovest–Est (dopo i 64 cm di top porcellanato)
      const penNorthOffsetM = r3(Math.min(0.26, Math.max(0, penW - 0.2))); // 26 cm più a nord ad angolo sulla parete est sud salone
      const penH =
        snackOv?.heightM && snackOv.heightM > 0
          ? r3(snackOv.heightM)
          : r3(cucBaseHeightM - 0.02 - floorY);

      return [
        ...baseItems,
        {
          id: 'furn_cuc_pensile_cappa' as const,
          kind: 'kitchen_module' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Pensile Cappa',
          subtitle:
            'Pensile bianco opaco push-pull con apertura verso l’alto sopra piano a induzione · 36cm antischizzi gres + 31cm parete color mattoncino sotto',
          widthM: hoodW,
          depthM: hoodD,
          heightM: hoodH,
          baseY: hoodBaseYM,
          spanX: hoodD,
          spanZ: hoodW,
          cx: r3(cucEastX - hoodD / 2),
          cz: hoodCz,
          orientation: 'est' as const,
          colorHex: '#fafaf9',
          linkedProductId: links.furn_cuc_pensile_cappa,
          groupId: 'group_cucina_veneta' as const,
          groupLabel: 'Cucina Veneta Cucine',
          groupPrimaryId: 'furn_cuc_veneta' as const,
          groupRoleLabel: 'Pensile cappa',
          compositeGroupId: 'composite_cuc_est' as const,
        },
        {
          id: 'furn_cuc_pensile_sud' as const,
          kind: 'kitchen_module' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Pensile Sud',
          subtitle:
            'Pensile bianco opaco push-pull con apertura verso l’alto a destra della finestra · 36cm antischizzi gres + 31cm parete color mattoncino sotto',
          widthM: rpW,
          depthM: rpD,
          heightM: rpH,
          baseY: r3(rpTopY - rpH),
          spanX: rpD,
          spanZ: rpW,
          cx: r3(cucEastX - rpD / 2),
          cz: rpCz,
          orientation: 'est' as const,
          colorHex: '#fafaf9',
          linkedProductId: links.furn_cuc_pensile_sud,
          groupId: 'group_cucina_veneta' as const,
          groupLabel: 'Cucina Veneta Cucine',
          groupPrimaryId: 'furn_cuc_veneta' as const,
          groupRoleLabel: 'Pensile sud',
          compositeGroupId: 'composite_cuc_est' as const,
        },
        {
          id: 'furn_cuc_finestra' as const,
          kind: 'kitchen_module' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Finestra Cucina',
          subtitle: 'Finestra sopra il lavello con cornice esterna (2 cm) e interna (2 cm, tot. 4 cm dalla parete)',
          widthM: winW,
          depthM: winD,
          heightM: winH,
          baseY: winBaseY,
          spanX: winD,
          spanZ: winW,
          cx: r3(cucEastX - 0.02),
          cz: winCz,
          orientation: 'est' as const,
          colorHex: '#c2a586',
          linkedProductId: links.furn_cuc_finestra,
          groupId: 'group_cucina_veneta' as const,
          groupLabel: 'Cucina Veneta Cucine',
          groupPrimaryId: 'furn_cuc_veneta' as const,
          groupRoleLabel: 'Finestra cucina',
          compositeGroupId: 'composite_cuc_est' as const,
        },
        {
          id: 'furn_cuc_lavello' as const,
          kind: 'kitchen_module' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Lavello 2 Vasche',
          subtitle: 'Lavello incasso doppia vasca tortora con miscelatore alto (misure stimate)',
          widthM: sinkW,
          depthM: sinkD,
          heightM: sinkH,
          baseY: r3(cucBaseHeightM - sinkH),
          spanX: sinkD,
          spanZ: sinkW,
          cx: r3(cucEastX - cucBaseDepthM / 2 - 0.01),
          cz: sinkCz,
          orientation: 'est' as const,
          colorHex: '#9b948b',
          linkedProductId: links.furn_cuc_lavello,
          groupId: 'group_cucina_veneta' as const,
          groupLabel: 'Cucina Veneta Cucine',
          groupPrimaryId: 'furn_cuc_veneta' as const,
          groupRoleLabel: 'Lavello 2 vasche',
        },
        {
          id: 'furn_cuc_piano_snack' as const,
          kind: 'kitchen_module' as const,
          roomId: 'cucina' as const,
          roomName: 'Cucina',
          label: 'Piano Snack (Penisola Noce)',
          subtitle: `Penisola in noce scuro ad angolo (${formatMappaMeasurement(penNorthOffsetM)} più a nord su parete est sud salone) dopo i ${formatMappaMeasurement(cucBaseDepthM)} del piano porcellanato · ${formatMappaMeasurement(penW)} (Sud–Nord) × ${formatMappaMeasurement(penDepth)} (Ovest–Est)`,
          widthM: penW,
          depthM: penDepth,
          heightM: penH,
          baseY: floorY,
          spanX: penDepth,
          spanZ: penW,
          cx: r3(cucEastX - cucBaseDepthM - penDepth / 2),
          cz: r3(saloneEndZ - penNorthOffsetM + penW / 2),
          orientation: 'est' as const,
          colorHex: '#5c402c',
          linkedProductId: links.furn_cuc_piano_snack,
          groupId: 'group_cucina_veneta' as const,
          groupLabel: 'Cucina Veneta Cucine',
          groupPrimaryId: 'furn_cuc_veneta' as const,
          groupRoleLabel: 'Piano snack',
        },
      ];
    })(),
    (() => {
      const hoodStartRel = 0.725;
      const hoodW = Math.min(0.88, Math.max(0.75, cucRunLenM * 0.25));
      return {
        id: 'furn_cuc_induzione' as const,
        kind: 'induction_hob' as const,
        roomId: 'cucina' as const,
        roomName: 'Cucina',
        label: 'Piano a Induzione',
        subtitle: 'Incasso su top marmo sotto Pensile Cappa · vetroceramica nero 64 × 51cm',
        widthM: 0.64,
        depthM: 0.51,
        heightM: 0.01,
        baseY: cucBaseHeightM,
        spanX: 0.51,
        spanZ: 0.64,
        cx: r3(cucEastX - cucBaseDepthM / 2 - 0.01),
        cz: r3(saloneEndZ + hoodStartRel + hoodW / 2),
        orientation: 'est' as const,
        colorHex: '#09090b',
        linkedProductId: links.furn_cuc_induzione,
      };
    })(),
    (() => {
      const ov = cfg.furnitureMeasureOverrides?.furn_cuc_fornetto;
      const miniW = ov?.widthM && ov.widthM > 0 ? r3(clamp(ov.widthM, 0.2, 0.9)) : 0.42;
      const miniD = ov?.depthM && ov.depthM > 0 ? r3(clamp(ov.depthM, 0.15, 0.6)) : 0.30;
      const miniH = ov?.heightM && ov.heightM > 0 ? r3(clamp(ov.heightM, 0.12, 0.6)) : 0.24;
      return {
        id: 'furn_cuc_fornetto' as const,
        kind: 'kitchen_mini_oven' as const,
        roomId: 'cucina' as const,
        roomName: 'Cucina',
        label: 'Fornetto Nero',
        subtitle: `Appoggiato sul top marmo sotto Pensile Sud · ${formatMappaMeasurement(miniW)} × ${formatMappaMeasurement(miniD)} × H ${formatMappaMeasurement(miniH)}`,
        widthM: miniW,
        depthM: miniD,
        heightM: miniH,
        baseY: cucBaseHeightM,
        spanX: miniD,
        spanZ: miniW,
        cx: r3(cucEastX - 0.03 - miniD / 2),
        cz: r3(saloneEndZ + cucRunLenM - 0.05 - miniW / 2),
        orientation: 'est' as const,
        colorHex: '#18181b',
        linkedProductId: links.furn_cuc_fornetto,
      };
    })(),
    (() => {
      const snackOv = cfg.furnitureMeasureOverrides?.furn_cuc_piano_snack;
      const penW =
        snackOv?.widthM && snackOv.widthM > 0 ? r3(snackOv.widthM) : 0.91;
      const penDepth =
        snackOv?.depthM && snackOv.depthM > 0 ? r3(snackOv.depthM) : 1.405;
      const penNorthOffsetM = r3(Math.min(0.26, Math.max(0, penW - 0.2)));
      const penCabDepth = Math.min(0.46, Math.max(0.24, penDepth - 0.22));
      const stoolDistFromTop = r3(penCabDepth + Math.max(0.18, (penDepth - penCabDepth) * 0.5));
      return {
        id: 'furn_cuc_sgabelli' as const,
        kind: 'barstools' as const,
        roomId: 'cucina' as const,
        roomName: 'Cucina',
        label: 'Set 2 Sgabelli Rossi Cucina',
        subtitle:
          '2 sgabelli in velluto bordeaux sui due lati opposti della penisola in noce (36 × 36 × H 88cm cad.)',
        widthM: 0.36,
        depthM: 0.36,
        heightM: 0.88,
        baseY: 0,
        spanX: 0.38,
        spanZ: r3(penW + 0.44),
        cx: r3(cucEastX - cucBaseDepthM - Math.min(Math.max(0.2, penDepth - 0.2), stoolDistFromTop)),
        cz: r3(saloneEndZ - penNorthOffsetM + penW / 2),
        orientation: 'sud' as const,
        colorHex: '#881337',
        linkedProductId: links.furn_cuc_sgabelli,
      };
    })(),
    {
      id: 'furn_cuc_paretina',
      kind: 'wall_shelf_unit',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Paretina attrezzata',
      subtitle: 'Parte di Cucina Veneta Cucine · Noce scuro con LED e tubolari · 70 × 15cm · 1cm da parete nord',
      widthM: cucParetinaWidthM,
      depthM: cucParetinaDepthM,
      heightM: cucParetinaHeightM,
      baseY: cucParetinaBaseYM,
      spanX: cucParetinaDepthM,
      spanZ: cucParetinaWidthM,
      cx: r3(cucEastX - cucParetinaDepthM / 2),
      cz: r3(saloneEndZ + cucParetinaNorthGapM + cucParetinaWidthM / 2),
      orientation: 'est',
      colorHex: '#6b4b34',
      linkedProductId:
        links.furn_cuc_paretina &&
        links.furn_cuc_veneta &&
        links.furn_cuc_paretina !== links.furn_cuc_veneta
          ? links.furn_cuc_paretina
          : undefined,
      groupId: 'group_cucina_veneta',
      groupLabel: 'Cucina Veneta Cucine',
      groupPrimaryId: 'furn_cuc_veneta',
      groupRoleLabel: 'Paretina attrezzata',
      compositeGroupId: 'composite_cuc_est',
    },
    {
      id: 'furn_cuc_dispensa',
      kind: 'kitchen_pantry',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Colonna Dispensa',
      subtitle:
        'Parte di Cucina Veneta Cucine · Parete Ovest (nord) · Dispensa 75 × 63.5cm (12cm da salone)',
      widthM: cucColDispensaWidthM,
      depthM: cucColDepthM,
      heightM: cucColHeightM,
      baseY: 0,
      spanX: cucColDepthM,
      spanZ: cucColDispensaWidthM,
      cx: cucColCx,
      cz: cucColDispensaCz,
      orientation: 'ovest',
      colorHex: '#fafaf9',
      linkedProductId: links.furn_cuc_dispensa,
      groupId: 'group_cucina_veneta',
      groupLabel: 'Cucina Veneta Cucine',
      groupPrimaryId: 'furn_cuc_veneta',
      groupRoleLabel: 'Dispensa',
      compositeGroupId: 'composite_cuc_ovest',
    },
    {
      id: 'furn_cuc_forno',
      kind: 'kitchen_oven',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Forno Incassato',
      subtitle: `Colonna centrale ${formatMappaMeasurement(cucColFornoWidthM)} × 63.5cm (gola sud ${formatMappaMeasurement(cucColGola1WidthM)} + vano ${formatMappaMeasurement(cucColApplianceWidthM)} + gola nord ${formatMappaMeasurement(cucColGola2WidthM)}) · tacco metallo 12.3cm · gola metallo 2cm sotto · vetro nero e acciaio`,
      widthM: cucColApplianceWidthM,
      depthM: cucColDepthM,
      heightM: 0.59,
      baseY: 0.519,
      spanX: cucColDepthM,
      spanZ: cucColApplianceWidthM,
      cx: cucColCx,
      cz: cucColFornoCz,
      orientation: 'ovest',
      colorHex: '#18181b',
      linkedProductId: links.furn_cuc_forno,
      compositeGroupId: 'composite_cuc_ovest',
    },
    {
      id: 'furn_cuc_microonde',
      kind: 'kitchen_microwave',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Microonde Incassato',
      subtitle: 'Sopra il forno in colonna centrale · 59 × 63.5cm · vetro nero e acciaio',
      widthM: cucColApplianceWidthM,
      depthM: cucColDepthM,
      heightM: 0.38,
      baseY: 1.121,
      spanX: cucColDepthM,
      spanZ: cucColApplianceWidthM,
      cx: cucColCx,
      cz: cucColFornoCz,
      orientation: 'ovest',
      colorHex: '#18181b',
      linkedProductId: links.furn_cuc_microonde,
    },
    {
      id: 'furn_cuc_forno_cassettone',
      kind: 'kitchen_module',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Cassettone sotto Forno',
      subtitle:
        'Colonna centrale · cassetto estraibile 36cm sotto il forno (tacco metallo 12.3cm, gola metallo 2cm sopra) · bianco opaco',
      widthM: cucColApplianceWidthM,
      depthM: cucColDepthM,
      heightM: 0.36,
      baseY: 0.139,
      spanX: cucColDepthM,
      spanZ: cucColApplianceWidthM,
      cx: cucColCx,
      cz: cucColFornoCz,
      orientation: 'ovest',
      colorHex: '#fafaf9',
      linkedProductId: links.furn_cuc_forno_cassettone,
      groupId: 'group_cucina_veneta',
      groupLabel: 'Cucina Veneta Cucine',
      groupPrimaryId: 'furn_cuc_veneta',
      groupRoleLabel: 'Cassettone forno',
    },
    {
      id: 'furn_cuc_forno_dispensa',
      kind: 'kitchen_module',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Dispensa sopra Microonde',
      subtitle:
        'Colonna centrale · anta superiore sopra il microonde · bianco opaco',
      widthM: cucColApplianceWidthM,
      depthM: cucColDepthM,
      heightM: r3(Math.max(0.25, cucColHeightM - 1.509)),
      baseY: 1.509,
      spanX: cucColDepthM,
      spanZ: cucColApplianceWidthM,
      cx: cucColCx,
      cz: cucColFornoCz,
      orientation: 'ovest',
      colorHex: '#fafaf9',
      linkedProductId: links.furn_cuc_forno_dispensa,
      groupId: 'group_cucina_veneta',
      groupLabel: 'Cucina Veneta Cucine',
      groupPrimaryId: 'furn_cuc_veneta',
      groupRoleLabel: 'Dispensa microonde',
    },
    {
      id: 'furn_cuc_frigo',
      kind: 'kitchen_fridge',
      roomId: 'cucina',
      roomName: 'Cucina',
      label: 'Colonna Frigo',
      subtitle: `Parte di Cucina Veneta Cucine · Parete Ovest (sud) · Frigo ${formatMappaMeasurement(cucColFrigoWidthM)} + cornice sud ${formatMappaMeasurement(cucColFrigoCorniceSudM)} × 63.5cm bianco opaco`,
      widthM: cucColFrigoWidthM,
      depthM: cucColDepthM,
      heightM: cucColHeightM,
      baseY: 0,
      spanX: cucColDepthM,
      spanZ: cucColFrigoWidthM,
      cx: cucColCx,
      cz: cucColFrigoCz,
      orientation: 'ovest',
      colorHex: '#fafaf9',
      linkedProductId: links.furn_cuc_frigo,
      groupId: 'group_cucina_veneta',
      groupLabel: 'Cucina Veneta Cucine',
      groupPrimaryId: 'furn_cuc_veneta',
      groupRoleLabel: 'Frigo',
      compositeGroupId: 'composite_cuc_ovest',
    },
    // --- Bagno Ospiti (da foto IMG_7459 e IMG_7460) ---
    ...(() => {
      const ospCenterZ = r3((ospitiStartZ + ospitiEndZ) / 2);
      const ospCenterX = r3((bagnoWestXAt(ospCenterZ) + ospitiEastXAt(ospCenterZ)) / 2);
      const ospVanityW = ospNordLayout.widths[0];
      const ospVanityD = 0.38; // 38 cm profondità mobile lavandino
      const ospVanityCx = ospNordLayout.centers[0];
      const ospBidetW = ospNordLayout.widths[1];
      const ospBidetCx = ospNordLayout.centers[1];
      const ospWcW = ospNordLayout.widths[2];
      const ospWcCx = ospNordLayout.centers[2];
      const ospColonnaOpenW = ospitiColonnaOpenW; // 75 cm vano aperto con lavatrice e asciugatrice
      const ospColonnaW = ospitiColonnaW; // 111,5 cm totali
      const ospColonnaD = ospitiColonnaD; // 65 cm profondità nicchia
      const ospColonnaCx = r3(bagnoWestXAt(ospitiEndZ - ospColonnaD / 2) + ospColonnaW / 2);
      const ospColonnaCz = r3(ospitiEndZ - ospColonnaD / 2);
      const ospLaundryCx = r3(bagnoWestXAt(ospitiEndZ - 0.32) + ospColonnaOpenW / 2);
      const ospLaundryCz = r3(ospitiEndZ - 0.31);
      const ospShowerW = ospitiShowerSouthLenM; // 0.85 m lato sud
      const ospShowerD = ospitiShowerEastLenM; // 0.65 m lato est
      const ospShowerCx = r3(ospitiEastSouthX - ospShowerW / 2);
      const ospShowerCz = r3(ospitiEndZ - ospShowerD / 2);

      return [
        {
          id: 'furn_ospiti_mobile' as const,
          kind: 'bath_vanity' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Mobile Bagno con Lavabo',
          subtitle:
            '86 × 38cm · a 27cm da parete ovest · mobile sospeso 2 cassetti grigio opaco con lavabo d’appoggio',
          widthM: ospVanityW,
          depthM: ospVanityD,
          heightM: 0.65,
          baseY: 0.3,
          spanX: ospVanityW,
          spanZ: ospVanityD,
          cx: ospVanityCx,
          cz: r3(ospitiStartZ + 0.01 + ospVanityD / 2),
          orientation: 'nord' as const,
          colorHex: '#dcd9d3',
          linkedProductId: links.furn_ospiti_mobile,
          compositeGroupId: 'composite_ospiti_nord' as const,
        },
        {
          id: 'furn_ospiti_specchio' as const,
          kind: 'bath_mirror' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Specchio Tondo Bagno',
          subtitle: 'Specchio rotondo retroilluminato Ø 80cm sopra lavabo (con bordo scuro)',
          widthM: 0.8,
          depthM: 0.03,
          heightM: 0.8,
          baseY: 1.06,
          spanX: 0.8,
          spanZ: 0.03,
          cx: ospVanityCx,
          cz: r3(ospitiStartZ + 0.018),
          orientation: 'nord' as const,
          colorHex: '#cbd5e1',
          linkedProductId: links.furn_ospiti_specchio,
        },
        {
          id: 'furn_ospiti_bidet' as const,
          kind: 'bidet' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Bidet Sospeso',
          subtitle: 'Ceramica bianca sospesa (L 37cm · 21cm da lavabo e 21cm da WC)',
          widthM: ospBidetW,
          depthM: 0.52,
          heightM: 0.35,
          baseY: 0.1,
          spanX: ospBidetW,
          spanZ: 0.52,
          cx: ospBidetCx,
          cz: r3(ospitiStartZ + 0.26),
          orientation: 'nord' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_ospiti_bidet,
          compositeGroupId: 'composite_ospiti_nord' as const,
        },
        {
          id: 'furn_ospiti_wc' as const,
          kind: 'toilet' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'WC Sospeso',
          subtitle: 'Vaso sospeso in ceramica bianca (L 37cm · a 21cm da parete est)',
          widthM: ospWcW,
          depthM: 0.53,
          heightM: 0.36,
          baseY: 0.09,
          spanX: ospWcW,
          spanZ: 0.53,
          cx: ospWcCx,
          cz: r3(ospitiStartZ + 0.265),
          orientation: 'nord' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_ospiti_wc,
          compositeGroupId: 'composite_ospiti_nord' as const,
        },
        {
          id: 'furn_ospiti_box_doccia' as const,
          kind: 'shower_enclosure' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Box Doccia Angolare',
          subtitle: '85.5 × 65cm (angolo Sud-Est) · vetro con fascia centrale satinata, profili cromati e colonna doccia',
          widthM: ospShowerW,
          depthM: ospShowerD,
          heightM: 2.0,
          baseY: 0.016,
          spanX: ospShowerW,
          spanZ: ospShowerD,
          cx: ospShowerCx,
          cz: ospShowerCz,
          orientation: 'sud' as const,
          colorHex: '#d4d4d8',
          linkedProductId: links.furn_ospiti_box_doccia,
        },
        {
          id: 'furn_ospiti_lavatrice' as const,
          kind: 'washing_machine' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Lavatrice AEG',
          subtitle: 'Base colonna lavanderia nicchia Sud-Ovest (60 × 62 × H 85cm)',
          widthM: 0.6,
          depthM: 0.62,
          heightM: 0.85,
          baseY: 0.016,
          spanX: 0.6,
          spanZ: 0.62,
          cx: ospLaundryCx,
          cz: ospLaundryCz,
          orientation: 'sud' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_ospiti_lavatrice,
        },
        {
          id: 'furn_ospiti_asciugatrice' as const,
          kind: 'dryer' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Asciugatrice AEG',
          subtitle: 'Impilata sopra lavatrice in nicchia Sud-Ovest (60 × 62 × H 85cm)',
          widthM: 0.6,
          depthM: 0.62,
          heightM: 0.85,
          baseY: 0.88,
          spanX: 0.6,
          spanZ: 0.62,
          cx: ospLaundryCx,
          cz: ospLaundryCz,
          orientation: 'sud' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_ospiti_asciugatrice,
        },
        {
          id: 'furn_ospiti_colonna' as const,
          kind: 'laundry_cabinet' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Armadio Lavanderia Nicchia',
          subtitle:
            'Nicchia Sud-Ovest P 65cm: vano aperto 75cm (lavatrice + asciugatrice) + colonna 36.5cm con anta apribile',
          widthM: ospColonnaW,
          depthM: ospColonnaD,
          heightM: 2.24,
          baseY: 0.016,
          spanX: ospColonnaW,
          spanZ: ospColonnaD,
          cx: ospColonnaCx,
          cz: ospColonnaCz,
          orientation: 'sud' as const,
          colorHex: '#d2ccc1',
          linkedProductId: links.furn_ospiti_colonna,
          compositeGroupId: 'composite_ospiti_sud' as const,
        },
        {
          id: 'furn_ospiti_plafoniera' as const,
          kind: 'ceiling_light' as const,
          roomId: 'bagno_ospiti' as const,
          roomName: 'Bagno Ospiti',
          label: 'Plafoniera LED Tonda',
          subtitle: 'Plafoniera tonda bianca da soffitto Ø 44cm',
          widthM: 0.44,
          depthM: 0.44,
          heightM: 0.065,
          baseY: r3(H - 0.065),
          spanX: 0.44,
          spanZ: 0.44,
          cx: ospCenterX,
          cz: ospCenterZ,
          orientation: 'nord' as const,
          colorHex: '#ffffff',
          linkedProductId: links.furn_ospiti_plafoniera,
        },
      ];
    })(),
    ...(() => {
      const bpCenterZ = r3((bagnoStartZ + bagnoEndZ) / 2);
      const bpCenterX = r3((bagnoWestXAt(bpCenterZ) + eastWingBagniXAt(bpCenterZ)) / 2);
      const bpShowerWAct = bpNordLayout.widths[0];
      const bpShowerCx = bpNordLayout.centers[0];
      const bpShowerCz = r3(bagnoStartZ + bpShowerD / 2);
      const bpWcW = bpNordLayout.widths[1];
      const bpWcCx = bpNordLayout.centers[1];
      const bpVanityW = bpSudLayout.widths[0];
      const bpMirrorW = 1.04;
      const bpMirrorH = 0.91;
      const bpVanityD = 0.5;
      const bpVanityCx = bpSudLayout.centers[0];
      const bpVanityCz = r3(bagnoEndZ - bpVanityD / 2 - 0.005);
      const bpBidetW = bpSudLayout.widths[1];
      const bpBidetCx = bpSudLayout.centers[1];

      return [
        {
          id: 'furn_bagno_box_doccia' as const,
          kind: 'shower_enclosure' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'Box Doccia Angolare',
          subtitle:
            '118.5 × 79cm (angolo Nord-Ovest) · cristallo trasparente, profili cromati, soffione pioggia e 2 accappatoi su parete Nord',
          widthM: bpShowerWAct,
          depthM: bpShowerD,
          heightM: 2.0,
          baseY: 0.016,
          spanX: bpShowerWAct,
          spanZ: bpShowerD,
          cx: bpShowerCx,
          cz: bpShowerCz,
          orientation: 'nord' as const,
          colorHex: '#d4d4d8',
          linkedProductId: links.furn_bagno_box_doccia,
          compositeGroupId: 'composite_bagno_ovest' as const,
        },
        {
          id: 'furn_bagno_mobile' as const,
          kind: 'bath_vanity' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'Mobile Bagno Rovere Doppio Miscelatore',
          subtitle: 'Mobile a terra 2 cassetti rovere naturale con consolle bianca e 2 rubinetti',
          widthM: bpVanityW,
          depthM: bpVanityD,
          heightM: 0.85,
          baseY: 0.016,
          spanX: bpVanityW,
          spanZ: bpVanityD,
          cx: bpVanityCx,
          cz: bpVanityCz,
          orientation: 'sud' as const,
          colorHex: '#c4a47c',
          linkedProductId: links.furn_bagno_mobile,
          compositeGroupId: 'composite_bagno_sud' as const,
        },
        {
          id: 'furn_bagno_specchio' as const,
          kind: 'bath_mirror' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'Specchio Rettangolare con 2 Faretti LED',
          subtitle: 'Specchio 104 × 91cm sopra lavabo con 2 applique cromate e specchietto tondo',
          widthM: bpMirrorW,
          depthM: 0.03,
          heightM: bpMirrorH,
          baseY: 0.96,
          spanX: bpMirrorW,
          spanZ: 0.03,
          cx: bpVanityCx,
          cz: r3(bagnoEndZ - 0.018),
          orientation: 'sud' as const,
          colorHex: '#cbd5e1',
          linkedProductId: links.furn_bagno_specchio,
          compositeGroupId: 'composite_bagno_sud' as const,
        },
        {
          id: 'furn_bagno_pensile' as const,
          kind: 'bath_cabinet' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'Pensile Bagno Rovere a Giorno',
          subtitle: 'Pensile in rovere con anta e vani a giorno su parete Est',
          widthM: bpPensileW,
          depthM: 0.22,
          heightM: 0.45,
          baseY: 1.48,
          spanX: 0.22,
          spanZ: bpPensileW,
          cx: r3(eastWingBagniXAt(bpPensileCz) - 0.11),
          cz: bpPensileCz,
          orientation: 'est' as const,
          colorHex: '#c4a47c',
          linkedProductId: links.furn_bagno_pensile,
          compositeGroupId: 'composite_bagno_est' as const,
        },
        {
          id: 'furn_bagno_wc' as const,
          kind: 'toilet' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'WC Sospeso',
          subtitle: 'Vaso sospeso in ceramica bianca su parete Nord fronte bidet',
          widthM: bpWcW,
          depthM: 0.54,
          heightM: 0.38,
          baseY: 0.09,
          spanX: bpWcW,
          spanZ: 0.54,
          cx: bpWcCx,
          cz: r3(bagnoStartZ + 0.27),
          orientation: 'nord' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_bagno_wc,
          compositeGroupId: 'composite_bagno_nord' as const,
        },
        {
          id: 'furn_bagno_bidet' as const,
          kind: 'bidet' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'Bidet Sospeso',
          subtitle: 'Bidet sospeso in ceramica bianca su parete Sud fronte WC',
          widthM: bpBidetW,
          depthM: 0.52,
          heightM: 0.35,
          baseY: 0.1,
          spanX: bpBidetW,
          spanZ: 0.52,
          cx: bpBidetCx,
          cz: r3(bagnoEndZ - 0.26),
          orientation: 'sud' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_bagno_bidet,
          compositeGroupId: 'composite_bagno_sud' as const,
        },
        {
          id: 'furn_bagno_plafoniera' as const,
          kind: 'ceiling_light' as const,
          roomId: 'bagno_principale' as const,
          roomName: 'Bagno Principale',
          label: 'Plafoniera LED Tonda Satinata',
          subtitle: 'Plafoniera tonda a soffitto Ø 36cm bordo acciaio satinato',
          widthM: 0.36,
          depthM: 0.36,
          heightM: 0.085,
          baseY: r3(H - 0.085),
          spanX: 0.36,
          spanZ: 0.36,
          cx: bpCenterX,
          cz: bpCenterZ,
          orientation: 'nord' as const,
          colorHex: '#e4e4e7',
          linkedProductId: links.furn_bagno_plafoniera,
        },
      ];
    })(),
    ...(() => {
      const opBo = openings.find((o) => o.id === 'op_finestra_bagno_ospiti');
      const boEndZ = opBo ? r3(opBo.cz + opBo.widthM / 2) : 6.291;
      const aristonW = 0.82;
      const aristonD = 0.32;
      const aristonCz = -0.45;
      const armadioW = 0.72;
      const armadioD = 0.38;
      const armadioCz = r3(mSouthZ - 0.12);
      const piantaW = 0.28;
      const piantaD = 0.28;
      const piantaCz = r3(bagnoStartZ + 0.36);
      const panchinaW = 1.14;
      const panchinaD = 0.44;
      const panchinaCz = r3(bagnoStartZ + 1.15);
      const mobBo1W = 0.68;
      const mobBo1D = 0.34;
      const mobBo1Cz = r3(ospitiStartZ + 0.48);
      const mobBo2W = 0.68;
      const mobBo2D = 0.34;
      const mobBo2Cz = r3(Math.max(boEndZ + 0.05 + mobBo2W / 2, Math.min(saloneStartZ - mobBo2W / 2, boEndZ + 0.05 + mobBo2W / 2)));
      const mobSalW = 0.56;
      const mobSalD = 0.42;
      const mobSalCz = r3(saloneStartZ + 0.04 + mobSalW / 2);
      const bidoniW = 0.76;
      const bidoniD = 0.36;
      const bidoniCz = r3(terraceSouthOuterZ - 0.58);

      return [
        {
          id: 'furn_terrazza_ariston' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Unità Esterna Ariston',
          subtitle: 'Pompa di calore esterna bianca lungo muretto Est (misure stimate)',
          widthM: aristonW,
          depthM: aristonD,
          heightM: 0.78,
          baseY: 0.08,
          spanX: aristonD,
          spanZ: aristonW,
          cx: r3(terraceEastX - 0.26 - aristonD / 2),
          cz: aristonCz,
          orientation: 'ovest' as const,
          colorHex: '#eff2f5',
          linkedProductId: links.furn_terrazza_ariston,
          compositeGroupId: 'composite_terrazza_est' as const,
        },
        {
          id: 'furn_terrazza_armadio_mau' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Armadio Alto Grigio Esterno',
          subtitle: 'Armadio 2 ante grigio chiaro su parete Est Maurizio / Bagno (misure stimate)',
          widthM: armadioW,
          depthM: armadioD,
          heightM: 1.66,
          baseY: 0.012,
          spanX: armadioD,
          spanZ: armadioW,
          cx: r3(mOuterEastX + 0.02 + armadioD / 2),
          cz: armadioCz,
          orientation: 'est' as const,
          colorHex: '#c4c9ce',
          linkedProductId: links.furn_terrazza_armadio_mau,
          compositeGroupId: 'composite_terrazza_casa_est' as const,
        },
        {
          id: 'furn_terrazza_pianta_bp' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Pianta Tropicale in Vaso',
          subtitle: 'Pianta alta in cesto intrecciato parete Est Bagno Principale (misure stimate)',
          widthM: piantaW,
          depthM: piantaD,
          heightM: 0.96,
          baseY: 0.012,
          spanX: piantaD,
          spanZ: piantaW,
          cx: r3(mOuterEastX + 0.06 + piantaD / 2),
          cz: piantaCz,
          orientation: 'est' as const,
          colorHex: '#2f6f28',
          linkedProductId: links.furn_terrazza_pianta_bp,
          compositeGroupId: 'composite_terrazza_casa_est' as const,
        },
        {
          id: 'furn_terrazza_panchina_bp' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Panchina Nera con Cuscino',
          subtitle: 'Panchina in ferro nero sotto finestra Bagno Principale (misure stimate)',
          widthM: panchinaW,
          depthM: panchinaD,
          heightM: 0.85,
          baseY: 0.012,
          spanX: panchinaD,
          spanZ: panchinaW,
          cx: r3(mOuterEastX + 0.02 + panchinaD / 2),
          cz: panchinaCz,
          orientation: 'est' as const,
          colorHex: '#18181b',
          linkedProductId: links.furn_terrazza_panchina_bp,
        },
        {
          id: 'furn_terrazza_mobiletto_bo_1' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Mobiletto Bianco 1 (Bagno Ospiti)',
          subtitle: 'Mobiletto basso 2 ante sotto finestra Bagno Ospiti (misure stimate)',
          widthM: mobBo1W,
          depthM: mobBo1D,
          heightM: 0.64,
          baseY: 0.072,
          spanX: mobBo1D,
          spanZ: mobBo1W,
          cx: r3(mOuterEastX + 0.02 + mobBo1D / 2),
          cz: mobBo1Cz,
          orientation: 'est' as const,
          colorHex: '#f1f5f9',
          linkedProductId: links.furn_terrazza_mobiletto_bo_1,
        },
        {
          id: 'furn_terrazza_mobiletto_bo_2' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Mobiletto Bianco 2 (Bagno Ospiti)',
          subtitle: 'Mobiletto basso 2 ante sud finestra Bagno Ospiti (misure stimate)',
          widthM: mobBo2W,
          depthM: mobBo2D,
          heightM: 0.64,
          baseY: 0.072,
          spanX: mobBo2D,
          spanZ: mobBo2W,
          cx: r3(mOuterEastX + 0.02 + mobBo2D / 2),
          cz: mobBo2Cz,
          orientation: 'est' as const,
          colorHex: '#f1f5f9',
          linkedProductId: links.furn_terrazza_mobiletto_bo_2,
          compositeGroupId: 'composite_terrazza_casa_est' as const,
        },
        {
          id: 'furn_terrazza_mobile_salone' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Mobile Bianco Salone',
          subtitle: 'Mobiletto bianco con scaffale parete Est Nord Salone (misure stimate)',
          widthM: mobSalW,
          depthM: mobSalD,
          heightM: 0.68,
          baseY: 0.012,
          spanX: mobSalD,
          spanZ: mobSalW,
          cx: r3(terraceWestX + 0.02 + mobSalD / 2),
          cz: mobSalCz,
          orientation: 'est' as const,
          colorHex: '#f1f5f9',
          linkedProductId: links.furn_terrazza_mobile_salone,
          compositeGroupId: 'composite_terrazza_ovest_salone' as const,
        },
        {
          id: 'furn_terrazza_bidoni' as const,
          kind: 'terrace_prop' as const,
          roomId: 'terrazza_est' as const,
          roomName: 'Terrazza Est',
          label: 'Bidoni Raccolta Esterni',
          subtitle: 'Coppia di bidoni grigi angolo Sud-Est terrazza (misure stimate)',
          widthM: bidoniW,
          depthM: bidoniD,
          heightM: 0.77,
          baseY: 0.012,
          spanX: bidoniD,
          spanZ: bidoniW,
          cx: r3(terraceEastX - 0.16 - bidoniD / 2),
          cz: bidoniCz,
          orientation: 'ovest' as const,
          colorHex: '#cbd5e1',
          linkedProductId: links.furn_terrazza_bidoni,
        },
        ...(() => {
          const rackW = 0.8;
          const rackD = 0.34;
          const rackH = 1.52;
          const chairW = 0.62;
          const chairD = 0.56;
          const chairH = 0.72;
          const tapW = 0.09;
          const tapD = 0.14;
          const tapH = 0.11;
          const boxW = 0.16;
          const boxD = 0.08;
          const boxH = 0.24;
          const alcoveCx = r3((matOuterWestX + saloneOuterWestX) / 2);
          const chairCz = r3(Math.min(tOvestSouthZ - 0.85, saloneOvestVetrataEndZ + 0.45));
          return [
            {
              id: 'furn_tovest_scaffale_piante' as const,
              kind: 'terrace_prop' as const,
              roomId: 'terrazza_ovest' as const,
              roomName: 'Terrazza Ovest',
              label: 'Scaffale Metallico Portapiante',
              subtitle: 'Scaffale zincato 4 ripiani con serretta bianca, vasi e cestini (misure stimate)',
              widthM: rackW,
              depthM: rackD,
              heightM: rackH,
              baseY: 0.012,
              spanX: rackW,
              spanZ: rackD,
              cx: alcoveCx,
              cz: r3(tOvestStepZ + rackD / 2 + 0.01),
              orientation: 'nord' as const,
              colorHex: '#94a3b8',
              linkedProductId: links.furn_tovest_scaffale_piante,
            },
            {
              id: 'furn_tovest_sdraio_blu' as const,
              kind: 'terrace_prop' as const,
              roomId: 'terrazza_ovest' as const,
              roomName: 'Terrazza Ovest',
              label: 'Sdraio Pieghevole Blu',
              subtitle: 'Lettino pieghevole blu telaio chiaro lato vetrata salone (misure stimate)',
              widthM: chairW,
              depthM: chairD,
              heightM: chairH,
              baseY: 0.012,
              spanX: chairD,
              spanZ: chairW,
              cx: r3(saloneOuterWestX - chairD / 2 - 0.01),
              cz: chairCz,
              orientation: 'ovest' as const,
              colorHex: '#1e3a5f',
              linkedProductId: links.furn_tovest_sdraio_blu,
            },
            {
              id: 'furn_tovest_rubinetto' as const,
              kind: 'terrace_prop' as const,
              roomId: 'terrazza_ovest' as const,
              roomName: 'Terrazza Ovest',
              label: 'Rubinetto Esterno',
              subtitle: 'Rubinetto acqua esterno con leva rossa angolo sud (misure stimate)',
              widthM: tapW,
              depthM: tapD,
              heightM: tapH,
              baseY: 0.58,
              spanX: tapD,
              spanZ: tapW,
              cx: r3(saloneOuterWestX - tapD / 2),
              cz: r3(tOvestSouthZ - 0.42),
              orientation: 'ovest' as const,
              colorHex: '#dc2626',
              linkedProductId: links.furn_tovest_rubinetto,
            },
            {
              id: 'furn_tovest_cassetta_muro' as const,
              kind: 'terrace_prop' as const,
              roomId: 'terrazza_ovest' as const,
              roomName: 'Terrazza Ovest',
              label: 'Allarme Esterno',
              subtitle: 'Allarme esterno bianco a parete angolo sud-ovest sopra rubinetto (misure stimate)',
              widthM: boxW,
              depthM: boxD,
              heightM: boxH,
              baseY: 1.88,
              spanX: boxD,
              spanZ: boxW,
              cx: r3(saloneOuterWestX - boxD / 2),
              cz: r3(tOvestSouthZ - 0.42),
              orientation: 'ovest' as const,
              colorHex: '#f1f5f9',
              linkedProductId: links.furn_tovest_cassetta_muro,
            },
            ...(() => {
              const tovPillarW = 0.18;
              const tovSmallSwBayW = 0.95;
              const tovPillarZList = [
                tOvestNorthZ + 0.09,
                (tOvestNorthZ + tOvestStepZ) / 2,
                tOvestStepZ,
                Math.max(tOvestStepZ + 1.0, tOvestSouthZ - 0.09 - tovPillarW - tovSmallSwBayW),
                tOvestSouthZ - 0.09,
              ];
              const tovAwningTopY = H - 0.14;
              const tovAwningDropH = r3(Math.max(1.2, tovAwningTopY - 0.11));
              const tovAwningRollerX = r3(tOvestOuterX + tovPillarW + 0.025);
              const meta: Array<{
                id: 'furn_tovest_tenda_1' | 'furn_tovest_tenda_2' | 'furn_tovest_tenda_3' | 'furn_tovest_tenda_4';
                label: string;
                subtitle: string;
              }> = [
                {
                  id: 'furn_tovest_tenda_1',
                  label: 'Tenda Sole Nord',
                  subtitle: 'Tenda a caduta esterna bianca davanti a Camera Matrimoniale',
                },
                {
                  id: 'furn_tovest_tenda_2',
                  label: 'Tenda Sole Centro-Nord',
                  subtitle: 'Tenda a caduta esterna bianca davanti a Camera Roberta',
                },
                {
                  id: 'furn_tovest_tenda_3',
                  label: 'Tenda Sole Salone',
                  subtitle: 'Tenda a caduta esterna bianca campata ampia Salone',
                },
                {
                  id: 'furn_tovest_tenda_4',
                  label: 'Tenda Sole Sud-Ovest',
                  subtitle: 'Tenda a caduta esterna bianca angolo piccolo sud-ovest tra le due colonne',
                },
              ];
              return meta.map((m, idx) => {
                const zA = tovPillarZList[idx] + tovPillarW / 2 + 0.02;
                const zB = tovPillarZList[idx + 1] - tovPillarW / 2 - 0.02;
                const aLen = r3(Math.max(0.4, zB - zA));
                return {
                  id: m.id,
                  kind: 'curtain' as const,
                  roomId: 'terrazza_ovest' as const,
                  roomName: 'Terrazza Ovest',
                  label: m.label,
                  subtitle: m.subtitle,
                  widthM: aLen,
                  depthM: 0.11,
                  heightM: tovAwningDropH,
                  baseY: 0.11,
                  spanX: 0.11,
                  spanZ: aLen,
                  cx: tovAwningRollerX,
                  cz: r3((zA + zB) / 2),
                  orientation: 'ovest' as const,
                  colorHex: '#f4f1ea',
                  linkedProductId:
                    links[m.id] ??
                    links.furn_tovest_tenda_1 ??
                    links.furn_tovest_tenda_2 ??
                    links.furn_tovest_tenda_3 ??
                    links.furn_tovest_tenda_4,
                  groupId: 'group_tende_sole' as const,
                };
              });
            })(),
          ];
        })(),
      ];
    })(),
    ...(() => {
      const ripWallLeftX = saloneWestX;
      const ripWallRightX = ripEastX;
      const ripZ1 = ripNorthZ;
      const ripZ2 = saloneSouthWallZ;

      const shelfBaseY = 2.19;
      const shelfH = 0.025;
      const torreW = Math.min(0.46, r3(ripLen * 0.52));
      const torreD = 0.36;
      const torreH = 1.92;
      const lowCabW = Math.min(1.18, r3(ripWidth * 0.58));
      const lowCabD = 0.34;
      const lowCabH = 0.64;
      const rodW = r3(Math.max(1.2, ripWidth - 0.14));
      const rodD = 0.44;
      const rodH = 1.4;
      const rodBaseY = 0.76;
      const panelW = 0.56;
      const panelD = 0.028;
      const panelH = 0.64;
      const thermoW = 0.13;
      const thermoD = 0.028;
      const thermoH = 0.11;
      const alarmW = 0.36;
      const alarmD = 0.16;
      const alarmH = 0.42;
      const wifiW = 0.11;
      const wifiD = 0.11;
      const wifiH = 0.24;

      return [
        {
          id: 'furn_rip_scarpiera_torre' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Scarpiera Torre 6 Cubi',
          subtitle: 'Scarpiera modulare bianca 6 cubi con 2 scatole bianche sopra (misure stimate)',
          widthM: torreW,
          depthM: torreD,
          heightM: torreH,
          baseY: 0,
          spanX: torreD,
          spanZ: torreW,
          cx: r3(ripWallLeftX + torreD / 2),
          cz: r3(ripZ2 - torreW / 2 - 0.01),
          orientation: 'ovest' as const,
          colorHex: '#f1f5f9',
          linkedProductId: links.furn_rip_scarpiera_torre,
        },
        {
          id: 'furn_rip_mensola_ovest' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Mensola Alta Ovest',
          subtitle: 'Mensola bianca parete fondo con scatole stivali e scarpe (misure stimate)',
          widthM: ripLen,
          depthM: 0.46,
          heightM: shelfH,
          baseY: shelfBaseY,
          spanX: 0.46,
          spanZ: ripLen,
          cx: r3(ripWallLeftX + 0.23),
          cz: r3((ripZ1 + ripZ2) / 2),
          orientation: 'ovest' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_mensola_ovest,
        },
        {
          id: 'furn_rip_mensola_nord' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Mensola Alta Nord',
          subtitle: 'Mensola bianca lunga con fila di scatole scarpe fino a soffitto (misure stimate)',
          widthM: ripWidth,
          depthM: 0.38,
          heightM: shelfH,
          baseY: shelfBaseY,
          spanX: ripWidth,
          spanZ: 0.38,
          cx: r3((ripWallLeftX + ripWallRightX) / 2),
          cz: r3(ripZ1 + 0.19),
          orientation: 'nord' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_mensola_nord,
        },
        {
          id: 'furn_rip_barra_appendiabiti' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Barra Appendiabiti e Cappotti',
          subtitle: 'Asta con cappotti, organizer grigio 4 ripiani e zaini ingresso (misure stimate)',
          widthM: rodW,
          depthM: rodD,
          heightM: rodH,
          baseY: rodBaseY,
          spanX: rodW,
          spanZ: rodD,
          cx: r3((ripWallLeftX + ripWallRightX) / 2),
          cz: r3(ripZ1 + rodD / 2 + 0.02),
          orientation: 'nord' as const,
          colorHex: '#94a3b8',
          linkedProductId: links.furn_rip_barra_appendiabiti,
        },
        {
          id: 'furn_rip_scarpiera_bassa' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Scarpiera Bassa Nord',
          subtitle: 'Scarpiera modulare bassa 3x2 con cestino e ombrelli appesi (misure stimate)',
          widthM: lowCabW,
          depthM: lowCabD,
          heightM: lowCabH,
          baseY: 0,
          spanX: lowCabW,
          spanZ: lowCabD,
          cx: r3(ripWallRightX - 0.1 - lowCabW / 2),
          cz: r3(ripZ1 + lowCabD / 2),
          orientation: 'nord' as const,
          colorHex: '#f1f5f9',
          linkedProductId: links.furn_rip_scarpiera_bassa,
        },
        {
          id: 'furn_rip_pannelli_derivazione' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Pannelli di Derivazione Radiante (2 sportelli con viti)',
          subtitle:
            'Parete Nord in basso · chiusura bianca a 4 viti; svitandoli si vedono collettore, flussimetri, testine e tubi riscaldamento/raffrescamento a pavimento',
          widthM: 0.77,
          depthM: 0.024,
          heightM: 0.42,
          baseY: 0.14,
          spanX: 0.77,
          spanZ: 0.024,
          cx: r3(ripWallLeftX + 0.03 + 0.77 / 2),
          cz: r3(ripZ1 + 0.012),
          orientation: 'nord' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_pannelli_derivazione,
        },
        {
          id: 'furn_corr_grata_deumidificatore' as const,
          kind: 'storage_prop' as const,
          roomId: 'corridoio' as const,
          roomName: 'Corridoio',
          label: 'Grata Deumidificatore (apribile)',
          subtitle:
            'Parete Ovest bassa tra Porta Roberta e Porta Corridoio · grata doppia 90 × 80 cm a lamelle bianche orizzontali; aprendola si vedono filtro aria, batteria alettata, vaschetta condensa, tubi isolati e ventola',
          widthM: 0.90,
          depthM: 0.026,
          heightM: 0.80,
          baseY: 0.14,
          spanX: 0.026,
          spanZ: 0.90,
          cx: 0.013,
          cz: 5.92,
          orientation: 'ovest' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_corr_grata_deumidificatore,
        },
        {
          id: 'furn_rip_mensola_est' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Mensola Alta Sopra Porta',
          subtitle: 'Mensola bianca sopra cornice porta ingresso con scatole (misure stimate)',
          widthM: ripLen,
          depthM: 0.36,
          heightM: shelfH,
          baseY: shelfBaseY,
          spanX: 0.36,
          spanZ: ripLen,
          cx: r3(ripWallRightX - 0.18),
          cz: r3((ripZ1 + ripZ2) / 2),
          orientation: 'est' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_mensola_est,
        },
        {
          id: 'furn_rip_quadro_elettrico' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Quadro Elettrico / Cassetta Incasso',
          subtitle: 'Sportello bianco lucido incassato parete sud ingresso (misure stimate)',
          widthM: panelW,
          depthM: panelD,
          heightM: panelH,
          baseY: 1.12,
          spanX: panelW,
          spanZ: panelD,
          cx: r3(ripWallRightX - 0.62),
          cz: r3(ripZ2 - panelD / 2),
          orientation: 'sud' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_quadro_elettrico,
        },
        {
          id: 'furn_rip_termostato' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Termostato Ariston',
          subtitle: 'Cronotermostato digitale nero parete sud vicino porta (misure stimate)',
          widthM: thermoW,
          depthM: thermoD,
          heightM: thermoH,
          baseY: 1.48,
          spanX: thermoW,
          spanZ: thermoD,
          cx: r3(ripWallRightX - 0.14),
          cz: r3(ripZ2 - thermoD / 2),
          orientation: 'sud' as const,
          colorHex: '#18181b',
          linkedProductId: links.furn_rip_termostato,
        },
        {
          id: 'furn_rip_cassetta_alta' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Cassetta Bianca Alta',
          subtitle: 'Cassetta impianti parete sud-ovest vicino mensola alta (misure stimate)',
          widthM: alarmW,
          depthM: alarmD,
          heightM: alarmH,
          baseY: 2.22,
          spanX: alarmW,
          spanZ: alarmD,
          cx: r3(ripWallLeftX + 0.34),
          cz: r3(ripZ2 - alarmD / 2),
          orientation: 'sud' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_cassetta_alta,
        },
        {
          id: 'furn_rip_ripetitore_wifi' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Ripetitore Wi-Fi a Terra',
          subtitle: 'Torretta mesh bianca angolo sud-ovest pavimento (misure stimate)',
          widthM: wifiW,
          depthM: wifiD,
          heightM: wifiH,
          baseY: 0,
          spanX: wifiW,
          spanZ: wifiD,
          cx: r3(ripWallLeftX + 0.44),
          cz: r3(ripZ2 - 0.11),
          orientation: 'sud' as const,
          colorHex: '#f8fafc',
          linkedProductId: links.furn_rip_ripetitore_wifi,
        },
        {
          id: 'furn_rip_ganci_cappotti' as const,
          kind: 'storage_prop' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Ganci Appendiabiti (3+3)',
          subtitle: '6 ganci grigi pieghevoli parete sud (3 sopra e 3 sotto) · chiusi in verticale di default',
          widthM: r3(ripWallRightX - 0.85 - (ripWallLeftX + 0.54) + 0.036),
          depthM: 0.032,
          heightM: 1.08,
          baseY: 0.84,
          spanX: r3(ripWallRightX - 0.85 - (ripWallLeftX + 0.54) + 0.036),
          spanZ: 0.032,
          cx: r3(((ripWallLeftX + 0.54) + (ripWallRightX - 0.85)) / 2),
          cz: r3(ripZ2 - 0.016),
          orientation: 'sud' as const,
          colorHex: '#9ca3af',
          linkedProductId: links.furn_rip_ganci_cappotti,
        },
        {
          id: 'furn_rip_plafoniera' as const,
          kind: 'ceiling_light' as const,
          roomId: 'ripostiglio' as const,
          roomName: 'Ripostiglio',
          label: 'Plafoniera LED Tonda',
          subtitle: 'Plafoniera tonda bianca a soffitto Ø 32cm (misure stimate)',
          widthM: 0.32,
          depthM: 0.32,
          heightM: 0.036,
          baseY: r3(H - 0.036),
          spanX: 0.32,
          spanZ: 0.32,
          cx: r3((ripWallLeftX + ripWallRightX) / 2 - 0.12),
          cz: r3((ripZ1 + ripZ2) / 2),
          orientation: 'nord' as const,
          colorHex: '#e4e4e7',
          linkedProductId: links.furn_rip_plafoniera,
        },
      ];
    })(),
  ];

  const confirmedFurnAxisSet = new Set(cfg.confirmedFurnitureMeasureIds || []);
  const furnOverrides = cfg.furnitureMeasureOverrides || {};
  for (const item of furniture) {
    const ov = furnOverrides[item.id];
    const builtin = BUILTIN_CONFIRMED_FURNITURE_AXES[item.id];
    const origW = item.widthM;
    const origD = item.depthM;
    // furn_cuc_frigo width is already driven by cucColFrigoWidthM (synced with seg_cuc_ovest_frigo)
    const nextW =
      item.id === 'furn_cuc_frigo'
        ? origW
        : (!builtin?.w || unlockedOverrideSet.has(`furn:${item.id}:w`)) && ov?.widthM && ov.widthM > 0
          ? ov.widthM
          : origW;
    // furn_cuc_veneta depth is already driven by cucBaseDepthM (synced with seg_cuc_sud_bordino + seg_cuc_sud_top)
    const nextD =
      item.id === 'furn_cuc_veneta'
        ? origD
        : (!builtin?.d || unlockedOverrideSet.has(`furn:${item.id}:d`)) && ov?.depthM && ov.depthM > 0
          ? ov.depthM
          : origD;
    const nextH =
      (!builtin?.h || unlockedOverrideSet.has(`furn:${item.id}:h`)) && ov?.heightM && ov.heightM > 0
        ? ov.heightM
        : item.heightM;
    if (nextW !== origW || nextD !== origD || nextH !== item.heightM) {
      const isRotatedEW = item.orientation === 'est' || item.orientation === 'ovest';
      const oldSpanX = item.spanX;
      const oldSpanZ = item.spanZ;
      const canSwapSpanDirectly =
        item.kind !== 'dining_chairs' && item.kind !== 'barstools';
      if (canSwapSpanDirectly) {
        item.spanX = isRotatedEW ? nextD : nextW;
        item.spanZ = isRotatedEW ? nextW : nextD;
      } else {
        if (origW > 0 && nextW !== origW) {
          item.spanX = r3(oldSpanX * (nextW / origW));
        }
        if (origD > 0 && nextD !== origD) {
          item.spanZ = r3(oldSpanZ * (nextD / origD));
        }
      }
      if (item.spanZ !== oldSpanZ) {
        if (item.orientation === 'nord') {
          item.cz = r3(item.cz + (item.spanZ - oldSpanZ) / 2);
        } else if (item.orientation === 'sud') {
          item.cz = r3(item.cz - (item.spanZ - oldSpanZ) / 2);
        }
      }
      if (item.spanX !== oldSpanX) {
        if (item.orientation === 'ovest') {
          item.cx = r3(item.cx - (item.spanX - oldSpanX) / 2);
        } else if (item.orientation === 'est') {
          item.cx = r3(item.cx + (item.spanX - oldSpanX) / 2);
        }
      }
      item.widthM = nextW;
      item.depthM = nextD;
      item.heightM = nextH;
      if (item.kind === 'ceiling_light' || item.kind === 'chandelier') {
        item.baseY = r3(Math.max(0.2, H - nextH));
      }
    }
    const builtinConfirmed: MappaFurnitureConfirmedAxes = {
      w: Boolean(builtin?.w),
      d: Boolean(builtin?.d),
      h: Boolean(builtin?.h),
    };
    item.builtinConfirmedAxes = builtinConfirmed;
    const linkedSegConfirmedW =
      item.id === 'furn_cuc_frigo' &&
      (confirmedSegIdSet.has('seg_cuc_ovest_frigo') ||
        typeof segOverrides.seg_cuc_ovest_frigo === 'number');
    item.confirmedAxes = {
      w: Boolean(
        builtinConfirmed.w ||
          confirmedFurnAxisSet.has(`${item.id}:w`) ||
          ov?.widthM !== undefined ||
          linkedSegConfirmedW
      ),
      d: Boolean(
        builtinConfirmed.d ||
          confirmedFurnAxisSet.has(`${item.id}:d`) ||
          ov?.depthM !== undefined
      ),
      h: Boolean(
        builtinConfirmed.h ||
          confirmedFurnAxisSet.has(`${item.id}:h`) ||
          ov?.heightM !== undefined
      ),
    };
  }

  const venetaGroupMembers = furniture.filter((f) => f.groupId === 'group_cucina_veneta');
  const febalGroupMembers = furniture.filter((f) => f.groupId === 'group_febal');
  const camGroupMembers = furniture.filter((f) => f.groupId === 'group_telecamerina');
  const tendeSoleGroupMembers = furniture.filter((f) => f.groupId === 'group_tende_sole');
  const furnitureGroups: MappaFurnitureGroup[] = [
    ...(venetaGroupMembers.length > 0
      ? [
          {
            id: 'group_cucina_veneta' as const,
            roomId: 'cucina' as const,
            roomName: 'Cucina',
            label: 'Cucina Veneta Cucine',
            subtitle:
              'Composizione Veneta Cucine (parete est + paretina attrezzata + colonne frigo e dispensa)',
            primaryFurnitureId: 'furn_cuc_veneta' as const,
            memberIds: venetaGroupMembers.map((m) => m.id),
          },
        ]
      : []),
    ...(febalGroupMembers.length > 0
      ? [
          {
            id: 'group_febal' as const,
            roomId: 'salone' as const,
            roomName: 'Salone · Camera Matrimoniale',
            label: 'Febal Casa',
            subtitle:
              'Acquisto unico Febal (madia, due cassettoni, pensili sopra TV, struttura letto e armadio)',
            primaryFurnitureId: 'furn_salone_madia' as const,
            memberIds: febalGroupMembers.map((m) => m.id),
          },
        ]
      : []),
    ...(camGroupMembers.length > 0
      ? [
          {
            id: 'group_telecamerina' as const,
            roomId: 'salone' as const,
            roomName: 'Salone · Matrimoniale · Roberta · Maurizio',
            label: 'Telecamerina Wi-Fi (×4)',
            subtitle:
              'Stesso modello di telecamera in Salone, Camera Matrimoniale, Camera Roberta e Camera Maurizio (dopo la cyclette, verso la vetrata)',
            primaryFurnitureId: 'furn_salone_telecamera' as const,
            memberIds: camGroupMembers.map((m) => m.id),
          },
        ]
      : []),
    ...(tendeSoleGroupMembers.length > 0
      ? [
          {
            id: 'group_tende_sole' as const,
            roomId: 'terrazza_ovest' as const,
            roomName: 'Terrazza Ovest',
            label: 'Tende da sole (×4)',
            subtitle:
              'Stesso modello di tenda a caduta esterna sulle 4 campate di Terrazza Ovest',
            primaryFurnitureId: 'furn_tovest_tenda_1' as const,
            memberIds: tendeSoleGroupMembers.map((m) => m.id),
          },
        ]
      : []),
  ];

  const ospTileTopY = r3(Math.min(H - 0.05, 2.36));
  const ospCenterZForFinish = r3((ospitiStartZ + ospitiEndZ) / 2);

  const wallFinishes: MappaWallFinishItem[] = [
    {
      id: 'wf_salone_nord_mattone',
      roomId: 'salone',
      label: 'Parete Nord Salone tinta calda pesca/terracotta (bordino bianco 2.7cm)',
      z: saloneStartZ,
      x1: saloneWestX,
      x2: saloneEastX,
      yBottom: 0.016,
      yTop: H,
      nx: 0,
      nz: 1,
      colorHex: '#cf986e',
      borderColorHex: '#f8fafc',
      borderWidthM: 0.027,
      cutout: {
        x1: corrDoorSpallaW,
        x2: saloneNorthEastStartX,
        yBottom: 0,
        yTop: 2.1,
      },
    },
    {
      id: 'wf_cuc_nord_pesca',
      roomId: 'cucina',
      label: 'Parete Nord Cucina tinta calda pesca/terracotta (bordino bianco 2.7cm)',
      orientation: 'h',
      z: saloneEndZ,
      x1: saloneEastX,
      x2: cucEastX,
      yBottom: 0.016,
      yTop: H,
      nx: 0,
      nz: 1,
      colorHex: '#cf986e',
      borderColorHex: '#f8fafc',
      borderWidthM: 0.027,
      skipLeftBorder: true,
      skipRightBorder: true,
    },
    {
      id: 'wf_cuc_est_pesca',
      roomId: 'cucina',
      label: 'Parete Est Cucina tinta calda pesca/terracotta (bordino bianco 2.7cm)',
      orientation: 'v',
      x: cucEastX,
      z: r3(saloneEndZ + cucRunLenM / 2),
      x1: cucEastX,
      x2: cucEastX,
      z1: saloneEndZ,
      z2: cucEndZ,
      yBottom: 0.016,
      yTop: H,
      nx: -1,
      nz: 0,
      colorHex: '#cf986e',
      borderColorHex: '#f8fafc',
      borderWidthM: 0.027,
      skipLeftBorder: true,
      skipRightBorder: true,
      cutoutZ: {
        z1: cucWinCutZ1,
        z2: cucWinCutZ2,
        yBottom: cucWinCutY1,
        yTop: cucWinCutY2,
      },
    },
    {
      id: 'wf_cuc_sud_pesca',
      roomId: 'cucina',
      label: 'Parete Sud Cucina tinta calda pesca/terracotta (bordino bianco 2.7cm)',
      orientation: 'h',
      z: cucEndZ,
      x1: cucWestX,
      x2: cucEastX,
      yBottom: 0.016,
      yTop: H,
      nx: 0,
      nz: -1,
      colorHex: '#cf986e',
      borderColorHex: '#f8fafc',
      borderWidthM: 0.027,
      skipLeftBorder: true,
      skipRightBorder: true,
    },
    {
      id: 'wf_cuc_ovest_pesca',
      roomId: 'cucina',
      label: 'Parete Ovest Cucina tinta calda pesca/terracotta (bordino bianco 2.7cm)',
      orientation: 'v',
      x: cucWestX,
      z: r3((saloneSouthWallZ + cucEndZ) / 2),
      x1: cucWestX,
      x2: cucWestX,
      z1: saloneSouthWallZ,
      z2: cucEndZ,
      yBottom: 0.016,
      yTop: H,
      nx: 1,
      nz: 0,
      colorHex: '#cf986e',
      borderColorHex: '#f8fafc',
      borderWidthM: 0.027,
      skipLeftBorder: true,
      skipRightBorder: true,
    },
    {
      id: 'wf_ospiti_nord_piastrelle',
      roomId: 'bagno_ospiti',
      style: 'tiles_bagno_ospiti',
      label: 'Rivestimento grès grigio chiaro Parete Nord Bagno Ospiti (H 236cm)',
      orientation: 'h',
      z: ospitiStartZ,
      x1: bagnoWestXAt(ospitiStartZ),
      x2: ospitiEastNorthX,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: 0,
      nz: 1,
      colorHex: '#cbc8c2',
    },
    {
      id: 'wf_ospiti_est_piastrelle',
      roomId: 'bagno_ospiti',
      style: 'tiles_bagno_ospiti',
      label: 'Rivestimento grès grigio chiaro Parete Est Bagno Ospiti (H 236cm)',
      orientation: 'v',
      x: ospitiEastXAt(ospCenterZForFinish),
      z: ospCenterZForFinish,
      x1: ospitiEastNorthX,
      x2: ospitiEastSouthX,
      z1: ospitiStartZ,
      z2: ospitiEndZ,
      yawOffsetRad: ospitiEastYawRad,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: ospitiEastNx,
      nz: ospitiEastNz,
      colorHex: '#cbc8c2',
      cutoutZ: {
        z1: ospitiWinStartZ,
        z2: ospitiWinEndZ,
        yBottom: ospitiWinSillM,
        yTop: ospitiWinTopM,
      },
    },
    {
      id: 'wf_ospiti_sud_piastrelle',
      roomId: 'bagno_ospiti',
      style: 'tiles_bagno_ospiti',
      label: 'Rivestimento grès grigio chiaro Parete Sud Bagno Ospiti (H 236cm)',
      orientation: 'h',
      z: ospitiEndZ,
      x1: bagnoWestXAt(ospitiEndZ),
      x2: ospitiEastSouthX,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: 0,
      nz: -1,
      colorHex: '#cbc8c2',
    },
    {
      id: 'wf_ospiti_ovest_piastrelle',
      roomId: 'bagno_ospiti',
      style: 'tiles_bagno_ospiti',
      label: 'Rivestimento grès grigio chiaro Parete Ovest Bagno Ospiti (H 236cm)',
      orientation: 'v',
      x: bagnoWestXAt(ospCenterZForFinish),
      z: ospCenterZForFinish,
      x1: bagnoWestXAt(ospitiStartZ),
      x2: bagnoWestXAt(ospitiEndZ),
      z1: ospitiStartZ,
      z2: ospitiEndZ,
      yawOffsetRad: corrEastWallYawRad,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: corrEastWallBagnoNx,
      nz: corrEastWallBagnoNz,
      colorHex: '#cbc8c2',
      cutoutZ: {
        z1: ospitiDoorStartZ,
        z2: ospitiDoorEndZ,
        yBottom: 0,
        yTop: 2.1,
      },
    },
    {
      id: 'wf_bagno_nord_piastrelle',
      roomId: 'bagno_principale',
      style: 'tiles_bagno_principale',
      label: 'Rivestimento marmo grigio venato Parete Nord Bagno Principale (H 236cm)',
      orientation: 'h',
      z: bagnoStartZ,
      x1: bagnoWestXAt(bagnoStartZ),
      x2: bagnoEastNorthX,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: 0,
      nz: 1,
      colorHex: '#6c7075',
    },
    {
      id: 'wf_bagno_est_piastrelle',
      roomId: 'bagno_principale',
      style: 'tiles_bagno_principale',
      label: 'Rivestimento marmo grigio venato Parete Est Bagno Principale (H 236cm)',
      orientation: 'v',
      x: eastWingBagniXAt(r3((bagnoStartZ + bagnoEndZ) / 2)),
      z: r3((bagnoStartZ + bagnoEndZ) / 2),
      x1: bagnoEastNorthX,
      x2: bagnoEastSouthX,
      z1: bagnoStartZ,
      z2: bagnoEndZ,
      yawOffsetRad: bagniEastYawRad,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: bagniEastNx,
      nz: bagniEastNz,
      colorHex: '#6c7075',
      cutoutZ: {
        z1: bagnoWinStartZ,
        z2: bagnoWinEndZ,
        yBottom: bagnoWinSillM,
        yTop: bagnoWinTopM,
      },
    },
    {
      id: 'wf_bagno_sud_piastrelle',
      roomId: 'bagno_principale',
      style: 'tiles_bagno_principale',
      label: 'Rivestimento marmo grigio venato Parete Sud Bagno Principale (H 236cm)',
      orientation: 'h',
      z: bagnoEndZ,
      x1: bagnoWestXAt(bagnoEndZ),
      x2: bagnoEastSouthX,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: 0,
      nz: -1,
      colorHex: '#6c7075',
    },
    {
      id: 'wf_bagno_ovest_piastrelle',
      roomId: 'bagno_principale',
      style: 'tiles_bagno_principale',
      label: 'Rivestimento marmo grigio venato Parete Ovest Bagno Principale (H 236cm)',
      orientation: 'v',
      x: bagnoWestXAt(r3((bagnoStartZ + bagnoEndZ) / 2)),
      z: r3((bagnoStartZ + bagnoEndZ) / 2),
      x1: bagnoWestXAt(bagnoStartZ),
      x2: bagnoWestXAt(bagnoEndZ),
      z1: bagnoStartZ,
      z2: bagnoEndZ,
      yawOffsetRad: corrEastWallYawRad,
      yBottom: 0.016,
      yTop: ospTileTopY,
      nx: corrEastWallBagnoNx,
      nz: corrEastWallBagnoNz,
      colorHex: '#6c7075',
      cutoutZ: {
        z1: bagnoDoorStartZ,
        z2: bagnoDoorEndZ,
        yBottom: 0,
        yTop: 2.1,
      },
    },
  ];

  const minX = Math.min(matWestX, robWestX, saloneWestX) - tExt;
  const maxX = Math.max(eastWingOuterX, saloneEastX + tExt, cucEastX + tExt, terraceEastX);
  const minZ = Math.min(-tExt, terraceNorthZ);
  const maxZ = cucEndZ + tExt;

  // Apply user-editable opening dimension overrides & confirmations (synced across paired physical sides)
  const confirmedOpeningAxisSet = new Set(cfg.confirmedOpeningMeasureIds || []);
  const openingOverrides = cfg.openingMeasureOverrides || {};
  for (const op of openings) {
    const physKey = getMappaPhysicalOpeningKey(op);
    const ov = openingOverrides[physKey];
    const origCor = op.corniceSideM;
    if (ov) {
      if (ov.widthM !== undefined && ov.widthM > 0) op.widthM = ov.widthM;
      if (ov.heightM !== undefined && ov.heightM > 0) op.heightM = ov.heightM;
      if (ov.wallThicknessM !== undefined && ov.wallThicknessM > 0) {
        op.wallThicknessM = ov.wallThicknessM;
      }
      if (ov.leafThicknessM !== undefined && ov.leafThicknessM > 0) {
        op.leafThicknessM = ov.leafThicknessM;
      }
      if (ov.corniceSideM !== undefined && ov.corniceSideM >= 0) {
        const sameTopSide = Math.abs(origCor - op.corniceTopM) < 0.002;
        op.corniceSideM = ov.corniceSideM;
        if (sameTopSide) op.corniceTopM = ov.corniceSideM;
      }
    }
    if (op.kind === 'vetrata' && !op.vetrataSpec) {
      const innerW = Math.max(0.2, op.widthM - op.corniceSideM * 2);
      const sashStile = 0.05;
      const paneW = Math.max(0.05, innerW / 2 - sashStile * 2);
      op.vetrataSpec = {
        outerStartM: op.corniceSideM,
        innerStartM: 0,
        stileStartM: sashStile,
        pane1WidthM: paneW,
        centerMullionM: sashStile * 2,
        pane2WidthM: paneW,
        stileEndM: sashStile,
        outerEndM: op.corniceSideM,
      };
      const paneFmt = formatMappaMeasurement(paneW);
      const modeDesc =
        op.doorStyle === 'sliding'
          ? `Scorrevole 2 ante${op.slideDirection === -1 ? ' verso nord' : op.slideDirection === 1 ? ' verso sud' : ''}`
          : '2 ante apertura interna';
      op.openingNote = `${modeDesc} · bordi beige/marroncino · cornici ${formatMappaMeasurement(op.corniceSideM)} · telaio 5 + 10 + 5cm · vetri ${paneFmt} e ${paneFmt}`;
    }
    const builtinOpConfirmed: MappaOpeningConfirmedAxes = {
      w: op.isExact,
      h: op.isExact,
      wall: op.isExact,
      leaf: op.isExact,
      cornice: op.isExact,
    };
    op.builtinConfirmedAxes = builtinOpConfirmed;
    op.confirmedAxes = {
      w: Boolean(builtinOpConfirmed.w) || confirmedOpeningAxisSet.has(`${physKey}:w`),
      h: Boolean(builtinOpConfirmed.h) || confirmedOpeningAxisSet.has(`${physKey}:h`),
      wall: Boolean(builtinOpConfirmed.wall) || confirmedOpeningAxisSet.has(`${physKey}:wall`),
      leaf: Boolean(builtinOpConfirmed.leaf) || confirmedOpeningAxisSet.has(`${physKey}:leaf`),
      cornice:
        Boolean(builtinOpConfirmed.cornice) || confirmedOpeningAxisSet.has(`${physKey}:cornice`),
    };
  }

  return {
    config: cfg,
    walls,
    faces,
    openings,
    compositeWalls,
    furniture,
    furnitureGroups,
    wallpapers,
    wallFinishes,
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
