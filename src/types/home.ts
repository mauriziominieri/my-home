export type AristonMode = 'riscaldamento' | 'raffrescamento' | 'acs_solo' | 'spento';
export type AristonProfile = 'eco' | 'comfort' | 'boost';
export type NeaSmartFanSpeed = 'auto' | 'bassa' | 'media' | 'alta';
export type ReadingSource = 'e-distribuzione-csv' | 'e-distribuzione-api' | 'manuale';
export type ClimateMode = 'riscaldamento' | 'raffrescamento';

export type NavSection =
  | 'home'
  | 'panoramica'
  | 'domotica'
  | 'mappa'
  | 'consumi'
  | 'bollette'
  | 'ricerche'
  | 'documenti'
  | 'macchina'
  | 'lavoro'
  | 'promemoria'
  | 'vinted'
  | 'spesa'
  | 'ricette'
  | 'pasticci'
  | 'valigia'
  | 'info'
  | 'impostazioni';

export interface BillRecord {
  invoiceNumber: string;
  issueDate: string;
  sortKey: string;
  year: number;
  period: string;
  supplier: string;
  offerName: string;
  kwh: number;
  punText: string;
  variableCostPerKwh: number;
  canoneTv: number;
  electricityOnly: number;
  totalPaid: number;
  note?: string;
  pdfFileKey?: string;
}

export interface WaterBillRecord {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  year: number;
  period: string;
  cubicMeters: number;
  fixedCostEur: number;
  totalPaid: number;
  note?: string;
  pdfFileKey?: string;
}

export interface TariBillRecord {
  id: string;
  noticeNumber: string;
  issueDate: string;
  dueDate: string;
  year: number;
  period: string;
  supplier: string;
  totalPaid: number;
  paid: boolean;
  source: 'gmail-pdf' | 'manuale';
  note?: string;
  pdfFileKey?: string;
}

export type GsePaymentType = 'acconto' | 'conguaglio' | 'altro';

export interface GsePaymentRecord {
  id: string;
  paymentDate: string;
  year: number;
  paymentType: GsePaymentType;
  period: string;
  amountEur: number;
  kwhInjected?: number;
  reference?: string;
  note?: string;
  attachmentFileKey?: string;
}

export type HomeArticleCategory =
  | 'elettrodomestici'
  | 'elettronica'
  | 'sicurezza'
  | 'fotovoltaico'
  | 'clima'
  | 'altro';

export interface HomeArticleRecord {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: HomeArticleCategory;
  room: string;
  purchaseDate?: string;
  purchasePriceEur?: number;
  warrantyEnd?: string;
  familyWarranty: boolean;
  serialNumber?: string;
  specs?: string;
  notes?: string;
  manualFileKey?: string;
  manualFileName?: string;
  manualExtractText?: string;
}

export interface SupplierMarketOffer {
  supplier: string;
  offerName: string;
  rateEurKwh: number | null;
  fixedEurMonth: number | null;
  estAnnualEur: number | null;
  url: string;
  status: 'ok' | 'unavailable';
}

export interface EnergyOffer {
  id: string;
  supplier: string;
  offerName: string;
  yearLabel: string;
  status: 'attuale' | 'prossima' | 'passata';
  pricingType: 'indicizzata' | 'fissa';
  /** Se fissa: prezzo materia energia €/kWh. Se indicizzata: spread sopra il PUN (€/kWh). */
  energyRateOrSpread: number;
  /** Quota fissa commercializzazione fornitore (PCV) €/mese IVA inclusa */
  commercializationEurMonth: number;
  /** Altri fissi (trasporto, contatore 6 kW, IVA) €/mese - fissati da ARERA */
  networkFixedEurMonth: number;
  /** Sconto / bonus una tantum anno (€) */
  annualBonusEur: number;
  billingFrequency: 'Mensile' | 'Bimestrale';
  notes: string;
}

export type RoomId =
  | 'salone'
  | 'roberta'
  | 'bagno1'
  | 'matrimoniale'
  | 'bagno2'
  | 'maurizio';

export const HOME_ROOMS: { id: RoomId; label: string }[] = [
  { id: 'salone', label: 'Salone' },
  { id: 'roberta', label: 'Roberta' },
  { id: 'bagno1', label: 'Bagno 1' },
  { id: 'matrimoniale', label: 'Matrimoniale' },
  { id: 'bagno2', label: 'Bagno 2' },
  { id: 'maurizio', label: 'Maurizio' },
];

export type ClimateScheduleKind = 'legacy' | 'presenza_assenza';

export type ClimateRoomTempMap = Partial<Record<RoomId, number>>;

export interface ClimateTimeSlot {
  startTime: string; // e.g. "09:00"
  endTime: string; // e.g. "12:00"
}

export interface ClimateSession {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  mode: ClimateMode;
  scheduleKind?: ClimateScheduleKind;
  startTime: string; // e.g. "09:00"
  endTime: string; // e.g. "20:00" (or "24:00" / "00:00" when all day, or "ASSENZA" for 24h assenza)
  timeSlots?: string[]; // e.g. ["09:00-12:00", "15:00-20:00"]
  vmcMax?: boolean;
  targetTemp: number; // °C (legacy target or weighted/summary target in presenza_assenza)
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
  rooms: RoomId[];
  notes?: string;
}

export interface VmcDayRecord {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  enabled: boolean;
  note?: string;
}

export interface EnergyReading {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  f1Kwh: number;
  f2Kwh: number;
  f3Kwh: number;
  totalKwh: number;
  peakKw: number;
  estimatedCostEur: number;
  source: ReadingSource;
  notes?: string;
}

export interface HomeSystemConfig {
  ownerId: string;
  aristonMode: AristonMode;
  aristonProfile: AristonProfile;
  floorFlowTemp: number;
  dhwTargetTemp: number;
  zoneLivingTarget: number;
  zoneBedroomTarget: number;
  neasmartPower: boolean;
  neasmartTargetHumidity: number;
  neasmartFanSpeed: NeaSmartFanSpeed;
  dewPointProtection: boolean;
  tariffEurPerKwh: number;
  podCode: string;
}

export const DEFAULT_HOME_CONFIG: Omit<HomeSystemConfig, 'ownerId'> = {
  aristonMode: 'riscaldamento',
  aristonProfile: 'eco',
  floorFlowTemp: 34,
  dhwTargetTemp: 48,
  zoneLivingTarget: 20.5,
  zoneBedroomTarget: 19.0,
  neasmartPower: true,
  neasmartTargetHumidity: 50,
  neasmartFanSpeed: 'auto',
  dewPointProtection: true,
  tariffEurPerKwh: 0.31,
  podCode: 'IT001E11251419',
};

export interface CarProfile {
  id: string;
  brand: string;
  model: string;
  plate: string;
  year?: string;
  fuelType?: string;
  engine?: string;
  vin?: string;
  tireSize?: string;
  currentKm?: number;
  insuranceCompany?: string;
  insuranceExpiry?: string;
  bolloExpiry?: string;
  revisioneExpiry?: string;
  notes?: string;
  // Dettagli tecnici, impianto GPL & manutenzione programmata
  lpgTankLiters?: number;
  petrolTankLiters?: number;
  lpgSystemBrand?: string;
  lpgTankExpiry?: string;
  euroClass?: string;
  oilSpec?: string;
  oilCapacityLiters?: number;
  lastOilChangeDate?: string;
  lastOilChangeKm?: number;
  oilIntervalKm?: number;
  oilIntervalMonths?: number;
  batterySpec?: string;
  batteryInstalledDate?: string;
  batteryIntervalMonths?: number;
  batteryCapacityPct?: number;
  batteryCapacityDate?: string;
  timingBeltDate?: string;
  timingBeltKm?: number;
  sparkPlugsDate?: string;
  sparkPlugsKm?: number;
  brakeFluidDate?: string;
  coolantDate?: string;
  tirePressure?: string;
  paintCode?: string;
  radioCode?: string;
  spareKeyNote?: string;
}

export interface CarInsuranceCoverage {
  id: string;
  name: string;
  premiumEur: number;
  active: boolean;
  note?: string;
}

export interface CarInsuranceSubject {
  role: string;
  fullName: string;
  gender: string;
  birthDate: string;
  birthPlace: string;
  taxCode: string;
  birthCountry: string;
  residence: string;
  profession: string;
  maritalStatus: string;
  childrenCount: number;
  education: string;
}

export interface CarInsurancePolicy {
  company: string;
  policyNumber?: string;
  startDate: string;
  endDate: string;
  totalPremiumEur: number;
  paymentFrequency: string;
  insuranceSituation: string;
  classCu: string;
  classInternal: string;
  licenseSuspensions5y: number;
  duiFines: number;
  atFaultClaims5y: number;
  noFaultClaims5y: number;
  vehicleFullName: string;
  registrationDate: string;
  vehicleValueEur: number;
  overnightParking: string;
  annualKm: number;
  vehicleUsage: string;
  vehicleModified: string;
  antiTheft: string;
  coverages: CarInsuranceCoverage[];
  subject?: CarInsuranceSubject;
  lastDocUpdatedAt?: string;
}

export type CarDocumentSlotType =
  | 'certificato_assicurazione'
  | 'attestato_rischio'
  | 'polizza_contratto'
  | 'carta_verde'
  | 'quietanza'
  | 'libretto_circolazione'
  | 'altro';

export interface ParsedCarStructuredData {
  documentKind?:
    | 'libretto'
    | 'revisione'
    | 'bollo'
    | 'polizza'
    | 'quietanza'
    | 'attestato'
    | 'carta_verde'
    | 'gpl'
    | 'manutenzione'
    | 'patente'
    | 'altro';
  plate?: string;
  vin?: string;
  brand?: string;
  model?: string;
  registrationDate?: string;
  year?: string;
  fuelType?: string;
  engine?: string;
  euroClass?: string;
  tireSize?: string;
  currentKm?: number;
  revisionDate?: string;
  revisionResult?: string;
  revisioneExpiry?: string;
  bolloExpiry?: string;
  bolloPaidEur?: number;
  lpgSystemBrand?: string;
  lpgTankLiters?: number;
  lpgTankExpiry?: string;
  insuranceCompany?: string;
  policyNumber?: string;
  insuranceStartDate?: string;
  insuranceExpiry?: string;
  totalPremiumEur?: number;
  classCu?: string;
  classInternal?: string;
  annualKm?: number;
  vehicleValueEur?: number;
  overnightParking?: string;
  paymentFrequency?: string;
  oilSpec?: string;
  lastOilChangeDate?: string;
  lastOilChangeKm?: number;
  batterySpec?: string;
  batteryInstalledDate?: string;
  timingBeltDate?: string;
  timingBeltKm?: number;
  sparkPlugsDate?: string;
  sparkPlugsKm?: number;
  brakeFluidDate?: string;
  coolantDate?: string;
  workshop?: string;
  maintenanceCostEur?: number;
}

export type ArticleAttachmentType =
  | 'manuale'
  | 'scontrino_fattura'
  | 'garanzia_extra_family'
  | 'targhetta_pnc'
  | 'altro';

export type CarEntryType =
  | 'manutenzione'
  | 'scadenza'
  | 'gomme'
  | 'rifornimento'
  | 'spesa_auto';

export interface CarLogEntry {
  id: string;
  entryType: CarEntryType;
  title: string;
  date: string;
  dueDate?: string;
  km?: number;
  costEur?: number;
  workshop?: string;
  notes?: string;
}

export type SupermarketId = 'ins' | 'md' | 'conad';

export interface GroceryPlacePrice {
  place: string;
  price: number;
}

export interface GroceryVariantFormatPrice {
  unit?: string;
  packKg?: number | null;
  packKgByStore?: Partial<Record<SupermarketId, number>>;
  priceIns: number | null;
  priceMd: number | null;
  priceConad: number | null;
  buyPlace?: string;
  pricePlace?: number | null;
  placePrices?: GroceryPlacePrice[];
}

export interface GroceryProductFormat extends GroceryVariantFormatPrice {
  id: string;
  label: string;
}

export interface GroceryProductVariant {
  id: string;
  label: string;
  unit?: string;
  packKg?: number | null;
  packKgByStore?: Partial<Record<SupermarketId, number>>;
  priceIns: number | null;
  priceMd: number | null;
  priceConad: number | null;
  buyPlace?: string;
  pricePlace?: number | null;
  placePrices?: GroceryPlacePrice[];
  formats?: GroceryProductFormat[];
  formatPrices?: Record<string, GroceryVariantFormatPrice>;
  notes?: string;
}

export interface GroceryProduct {
  id: string;
  name: string;
  category: string;
  unit: string;
  packKg?: number | null;
  packKgByStore?: Partial<Record<SupermarketId, number>>;
  packSize?: string;
  priceIns: number | null;
  priceMd: number | null;
  priceConad: number | null;
  inShoppingList: boolean;
  nonFood?: boolean;
  loose?: boolean;
  buyPlace?: string;
  pricePlace?: number | null;
  placePrices?: GroceryPlacePrice[];
  notes?: string;
  photoDataUrl?: string;
  variants?: GroceryProductVariant[];
  activeVariantId?: string;
  formats?: GroceryProductFormat[];
  activeFormatId?: string;
  groupName?: string;
  brand?: string;
}

export type MeatOrderGroup = 'bottega' | 'longato';

export interface ButcherOrderItem {
  id: string;
  group: MeatOrderGroup;
  name: string;
  quantityLabel: string;
  note?: string;
  checked?: boolean;
  selfPrep?: boolean;
}

export interface FreezerDivisionBag {
  id: string;
  label: string;
  checked?: boolean;
}

export interface FreezerDivisionItem {
  id: string;
  productLabel: string;
  summary: string;
  bags?: FreezerDivisionBag[];
}

export interface FishStoreItem {
  id: string;
  name: string;
  quantityLabel?: string;
  note?: string;
  toBuy: boolean;
  checked?: boolean;
  priceEur?: number | null;
}

export interface GroceryMeatFishState {
  butcherName: string;
  butcherPhone: string;
  butcherCadence: string;
  lastButcherOrderDate?: string;
  butcherItems: ButcherOrderItem[];
  divisionItems: FreezerDivisionItem[];
  fishStoreName: string;
  fishStoreLocation: string;
  fishStorePhone?: string;
  fishStoreNotes?: string;
  fishItems: FishStoreItem[];
  updatedAt: number;
}

export type HomeDocumentCategory =
  | 'Casa & Mutuo'
  | 'Utenze & Connettività'
  | 'Manuali & Istruzioni'
  | 'Acquisti & Garanzie'
  | 'Assicurazioni'
  | 'Auto & Veicoli'
  | 'Identità & Fisco'
  | 'Altro';

export interface HomeDocumentRecord {
  id: string;
  title: string;
  category: HomeDocumentCategory;
  provider: string;
  referenceCode?: string;
  issueDate?: string;
  expiryDate?: string;
  cloudUrl?: string;
  fileName?: string;
  fileMime?: string;
  fileSize?: number;
  attachmentKey?: string;
  encrypted?: boolean;
  pinned: boolean;
  notes?: string;
  linkedReminderId?: string;
}

export interface ClimateAutopilotConfig {
  active: boolean;
  mode: ClimateMode;
  scheduleKind?: ClimateScheduleKind;
  startTime: string;
  endTime: string;
  timeSlots?: ClimateTimeSlot[];
  vmcMax?: boolean;
  targetTemp: number;
  presenceRoomTemps?: ClimateRoomTempMap;
  absenceRoomTemps?: ClimateRoomTempMap;
  rooms: RoomId[];
  startDate: string; // YYYY-MM-DD
  lastAppliedDate: string; // YYYY-MM-DD
  notes?: string;
}

export type ProductResearchCategory =
  | 'elettrodomestici'
  | 'elettronica'
  | 'casa_arredo'
  | 'lavori_casa'
  | 'fai_da_te'
  | 'auto'
  | 'abbigliamento'
  | 'altro';

export type ProductResearchStatus =
  | 'da_valutare'
  | 'da_acquistare'
  | 'acquistato';

export type ProductComponentRole =
  | 'cpu'
  | 'gpu'
  | 'motherboard'
  | 'ram'
  | 'storage'
  | 'psu'
  | 'cooler'
  | 'case'
  | 'fan'
  | 'other';

export interface ProductResearchComponent {
  id: string;
  role: ProductComponentRole;
  name: string;
  priceEur?: number;
  url?: string;
  imageUrl?: string;
  store?: string;
  notes?: string;
  purchased?: boolean;
}

export type ProductPeripheralRole =
  | 'monitor'
  | 'controller'
  | 'keyboard'
  | 'mouse'
  | 'audio'
  | 'webcam'
  | 'mic'
  | 'dock'
  | 'desk_mat'
  | 'other';

export interface ProductResearchPeripheral {
  id: string;
  role: ProductPeripheralRole;
  name: string;
  priceEur?: number;
  url?: string;
  imageUrl?: string;
  store?: string;
  notes?: string;
  purchased?: boolean;
}

export interface ProductResearchRecord {
  id: string;
  ownerId: string;
  url: string;
  title: string;
  store: string;
  category: ProductResearchCategory;
  status: ProductResearchStatus;
  room?: string;
  priceEur?: number;
  paidPriceEur?: number;
  imageUrl?: string;
  brand?: string;
  color?: string;
  availableColors?: string[];
  colorImages?: Record<string, string>;
  size?: string;
  availableSizes?: string[];
  sizePrices?: Record<string, number>;
  model?: string;
  specs?: string;
  notes?: string;
  components?: ProductResearchComponent[];
  desiredComponents?: ProductResearchComponent[];
  peripherals?: ProductResearchPeripheral[];
  parentProductId?: string;
  familyWarranty?: boolean;
  createdAtMs?: number;
}

export type ReminderCategory =
  | 'auto_manutenzione'
  | 'auto_pagamento'
  | 'reso_garanzia'
  | 'casa_mutuo'
  | 'altro';

export interface ReminderLink {
  label?: string;
  url: string;
}

export interface HomeReminderRecord {
  id: string;
  title: string;
  category: ReminderCategory;
  startDate: string; // YYYY-MM-DD
  durationYears?: number;
  durationMonths?: number;
  durationDays?: number;
  customEndDate?: string; // YYYY-MM-DD (opzionale, sovrascrive durata)
  isQuick?: boolean;
  dueTime?: string; // HH:mm
  targetAtMs?: number;
  createdAtMs?: number;
  alertStartDate?: string; // YYYY-MM-DD (data di partenza avviso)
  repeatDaily?: boolean; // ripeti avviso ogni giorno
  postponeMonths?: number; // intervallo mensile predefinito per posticipo rapido (es. 1, 3, 6 mesi)
  trackKm?: boolean;
  startKm?: number;
  intervalKm?: number;
  notifyEnabled: boolean;
  leadMonths: number;
  leadDays: number;
  notifyEmail: boolean;
  notifyWhatsapp: boolean;
  customEmail?: string;
  customWhatsappPhone?: string;
  renewable: boolean;
  completed: boolean;
  completedDate?: string;
  renewalCount?: number;
  lastNotifiedDate?: string; // YYYY-MM-DD
  paidPriceEur?: number;
  bankName?: string;
  lastRenewalDate?: string; // YYYY-MM-DD
  quietanzaDocId?: string;
  quietanzaFileKey?: string;
  quietanzaFileName?: string;
  quietanzaFileMime?: string;
  quietanzaFileSize?: number;
  links?: ReminderLink[];
  capacityPct?: number; // 0-100 (es. stato capacità batteria auto)
  capacityCheckedDate?: string; // YYYY-MM-DD
  notes?: string;
  vehiclePlate?: string;
  sourceDocId?: string;
  sourceCarDeadlineKey?:
    | 'insurance'
    | 'bollo'
    | 'revisione'
    | 'lpg_tank'
    | 'battery'
    | 'oil'
    | 'tires'
    | 'license'
    | 'timing_belt'
    | 'spark_plugs'
    | 'brake_fluid'
    | 'coolant';
  sourceCarLogId?: string;
}

export interface ReminderNotificationConfig {
  defaultEmail: string;
  whatsappPhone: string;
  callmebotApiKey?: string;
  autoEmailOnOpen: boolean;
  lastAutoDigestDate?: string; // YYYY-MM-DD
  lastDailyReminderRunDate?: string; // YYYY-MM-DD (lock anti-duplicato Apps Script + GitHub Actions)
  lastDailyReminderRunAt?: number;
  lastDailyReminderSource?: string;
  lastDailyReminderSentCount?: number;
  whatsappBotStatus?: 'ok' | 'paused' | 'error';
  whatsappBotStatusMessage?: string;
  whatsappBotResumeUrl?: string;
  whatsappBotResumePhone?: string;
  whatsappBotLastCheckedAt?: number;
  whatsappBotLastErrorHttp?: number;
  preferredViewMode?: 'grid' | 'list';
}

export type VintedItemCategory =
  | 'Abbigliamento'
  | 'Scarpe'
  | 'Accessori'
  | 'Elettronica'
  | 'Casa & Arredo'
  | 'Libri & Giochi'
  | 'Altro';

export type VintedSaleStatus = 'venduto' | 'spedito' | 'completato';

export interface VintedSaleRecord {
  id: string;
  title: string;
  category: VintedItemCategory;
  brand?: string;
  size?: string;
  saleDate: string; // DD/MM/YYYY
  salePriceEur: number;
  originalCostEur?: number;
  extraCostsEur?: number;
  netProfitEur: number;
  status: VintedSaleStatus;
  buyerName?: string;
  notes?: string;
}

export type WorkHolderId = 'maurizio' | 'roberta';

export interface WorkRalHistoryItem {
  year: number;
  ralEur: number;
  netAnnualEur?: number;
  taxableIrpefEur?: number;
  inpsWorkerEur?: number;
  irpefPaidEur?: number;
  regionalSurtaxEur?: number;
  municipalSurtaxEur?: number;
  irpefGrossEur?: number;
  irpefDeductionsEur?: number;
  trattamentoIntegrativoEur?: number;
  tfrAccruedAziendaEur?: number;
  tfrAccruedFondoEur?: number;
  welfareBenefitEur?: number;
  healthFundEur?: number;
  workedDays?: number;
  sourceDocId?: string;
  company?: string;
  level?: string;
  notes?: string;
}

export type WorkLockableProfileField =
  | 'birthYear'
  | 'gender'
  | 'companyName'
  | 'contractType'
  | 'ccnlName'
  | 'currentLevel'
  | 'workStartYear'
  | 'tfrDestination'
  | 'fondoPensioneName'
  | 'mensilitaCount';

export interface WorkProfileFieldLock {
  value: string | number;
  sourceLabel: string;
  sourceDocId?: string;
}

export interface WorkCareerProfile {
  holder: WorkHolderId;
  birthYear: number;
  gender: 'M' | 'F';
  workStartYear: number;
  priorContributiveYears: number;
  priorInpsMontanteEur: number;
  inpsTotalContributiveYears?: number;
  inpsMontanteRefDate?: string;
  inpsSourceDocId?: string;
  inpsSourceDocLabel?: string;
  cuTfrAziendaEur?: number;
  cuTfrRefYear?: number;
  cuTfrSourceDocId?: string;
  cuTfrSourceDocLabel?: string;
  fondoSourceDocId?: string;
  fondoSourceDocLabel?: string;
  syncedCareerDocIds?: string[];
  officialCareerSyncVersion?: number;
  contractType: 'indeterminato' | 'determinato' | 'pa' | 'apprendistato' | 'autonomo';
  ccnlName?: string;
  companyName?: string;
  currentLevel?: string;
  mensilitaCount: 12 | 13 | 14;
  tfrDestination: 'azienda' | 'inps_tesoreria' | 'fondo_pensione';
  fondoPensioneName?: string;
  fondoPensioneBalanceEur: number;
  fondoPensioneExtraPct: number;
  expectedSalaryGrowthPct: number;
  expectedPilGrowthPct: number;
  expectedFundYieldPct: number;
  targetRetirementAge: number;
  ralHistory: WorkRalHistoryItem[];
}

export type WorkHealthCategory =
  | 'visita'
  | 'diagnostica'
  | 'odontoiatria'
  | 'occhiali'
  | 'fisioterapia'
  | 'ricovero'
  | 'prevenzione'
  | 'ticket_ssn'
  | 'altro';

export type WorkHealthClaimType = 'diretta' | 'rimborso' | 'voucher' | 'prevenzione' | 'altro';

export type WorkHealthClaimStatus =
  | 'bozza'
  | 'inviata'
  | 'approvata'
  | 'rimborsata'
  | 'rifiutata'
  | 'scaduta';

export interface WorkHealthPolicyInfo {
  holder: WorkHolderId;
  providerName: string;
  companyName: string;
  planName: string;
  policyNumber?: string;
  memberCode?: string;
  validUntil?: string;
  annualCeilingEur?: number;
  familyCovered: boolean;
  dependentsNote?: string;
  portalUrl?: string;
  phoneNumber?: string;
  notes?: string;
  updatedAtMs?: number;
}

export interface WorkHealthClaimRecord {
  id: string;
  holder: WorkHolderId;
  date: string;
  title: string;
  category: WorkHealthCategory;
  claimType: WorkHealthClaimType;
  status: WorkHealthClaimStatus;
  beneficiary?: string;
  providerStructure?: string;
  practiceCode?: string;
  totalCostEur: number;
  reimbursedEur: number;
  franchigiaEur?: number;
  notes?: string;
  updatedAtMs?: number;
}

export type WorkWelfareEntryKind = 'credito' | 'utilizzo';

export type WorkWelfareCategory =
  | 'welfare_aziendale'
  | 'premio_risultato'
  | 'buoni_acquisto'
  | 'sanita'
  | 'istruzione'
  | 'trasporti'
  | 'viaggi'
  | 'sport_benessere'
  | 'altro';

export interface WorkWelfareConfig {
  holder: WorkHolderId;
  companyName: string;
  welfareAppName: string;
  welfarePortalUrl?: string;
  discountsAppName: string;
  discountsPortalUrl?: string;
  annualTargetEur?: number;
  notes?: string;
  updatedAtMs?: number;
}

export interface WorkWelfareEntry {
  id: string;
  holder: WorkHolderId;
  date: string;
  expiryDate?: string;
  kind: WorkWelfareEntryKind;
  title: string;
  category: WorkWelfareCategory;
  amountEur: number;
  appName?: string;
  notes?: string;
  updatedAtMs?: number;
}

export interface WorkPayslipFixedElement {
  label: string;
  amountEur: number;
}

export type WorkPayslipLineKind = 'competenza' | 'trattenuta' | 'ticket' | 'informativa';

export interface WorkPayslipLineItem {
  code?: string;
  description: string;
  quantityOrBase?: string;
  competenzeEur?: number;
  trattenuteEur?: number;
  kind?: WorkPayslipLineKind;
  informativeEur?: number;
}

export interface WorkPayslipLeaveBalance {
  feriePrev?: number;
  ferieMaturate?: number;
  ferieGodute?: number;
  ferieResiduo?: number;
  rolPrev?: number;
  rolMaturate?: number;
  rolGodute?: number;
  rolResiduo?: number;
  exFestResiduo?: number;
  unit?: 'ore' | 'giorni';
}

export interface WorkPayslipEntry {
  id: string;
  holder: WorkHolderId;
  year: number;
  month: number; // 1-12 (o 12 per Tredicesima / 6-7 per Quattordicesima se associata, oppure 13/14 per cedolino dedicato)
  specialTag?: 'Tredicesima' | 'Quattordicesima' | null;
  sourceDocId?: string;
  deepVersion?: number;
  netPayEur: number;
  grossPayEur?: number;
  totalDeductionsEur?: number;
  taxableInpsEur?: number;
  taxableIrpefEur?: number;
  irpefPaidEur?: number;
  irpefGrossEur?: number;
  irpefDeductionsEur?: number;
  regionalSurtaxEur?: number;
  municipalSurtaxEur?: number;
  inpsWorkerEur?: number;
  tfrMonthEur?: number;
  tfrFundTotalEur?: number;
  overtimeEur?: number;
  mealVouchersCount?: number;
  mealVoucherUnitEur?: number;
  mealVouchersTotalEur?: number;
  trattamentoIntegrativoOrUltDetrEur?: number;
  empHealthFundName?: string;
  empHealthFundEur?: number;
  ytdGrossEur?: number;
  ytdInpsEur?: number;
  ytdIrpefEur?: number;
  birthYear?: number;
  gender?: 'M' | 'F';
  company?: string;
  contractType?: WorkCareerProfile['contractType'];
  ccnlName?: string;
  level?: string;
  hireDate?: string;
  hireYear?: number;
  partTimePct?: number;
  workedDays?: number;
  workedHours?: number;
  tfrDestinationDetected?: WorkCareerProfile['tfrDestination'];
  fondoPensioneName?: string;
  mensilitaDetected?: 12 | 13 | 14;
  paymentDate?: string;
  ibanMasked?: string;
  fixedElements?: WorkPayslipFixedElement[];
  lineItems?: WorkPayslipLineItem[];
  leaveBalances?: WorkPayslipLeaveBalance;
  notes?: string;
  parsedFromPdf?: boolean;
  updatedAtMs?: number;
}

export type RecipeCategory =
  | 'Primi'
  | 'Secondi'
  | 'Contorni'
  | 'Dolci';

export type RecipeAuthor = 'Maurizio' | 'Roberta' | 'Entrambi';

export interface RecipeRecord {
  id: string;
  title: string;
  category: RecipeCategory;
  author: RecipeAuthor;
  servings?: string;
  prepMinutes?: number;
  cookMinutes?: number;
  ingredients: string[];
  preparation: string;
  linkUrl?: string;
  photoFileKey?: string;
  photoFileName?: string;
  photoFileMime?: string;
  favorite?: boolean;
  notes?: string;
  updatedAt?: string;
}

export type PasticcioCategory =
  | 'Cucina & Spesa'
  | 'Oggetti persi'
  | 'Viaggi & Trasporti'
  | 'Scuola & Lavoro'
  | 'Salute & Impegni'
  | 'Altro';

export type PasticcioAuthor = 'Roberta' | 'Maurizio';

export interface PasticcioRecord {
  id: string;
  orderIndex?: number;
  title: string;
  category: PasticcioCategory;
  author: PasticcioAuthor;
  dateIso?: string;
  notes?: string;
  iconic?: boolean;
  photoFileKey?: string;
  photoFileName?: string;
  photoFileMime?: string;
}



