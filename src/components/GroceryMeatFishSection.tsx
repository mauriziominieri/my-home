import React, { useEffect, useMemo, useState } from 'react';
import {
  Beef,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Fish,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
} from 'lucide-react';
import {
  ButcherOrderItem,
  FishStoreItem,
  FreezerDivisionItem,
  GroceryMeatFishState,
  MeatOrderGroup,
} from '../types/home';
import {
  computeButcherCycleStatus,
  createDefaultGroceryMeatFishState,
  formatButcherOrderCopyText,
  formatFishOrderCopyText,
} from '../utils/carGroceryStore';
import { triggerHaptic } from '../utils/haptics';
import {
  SplitSortControl,
  SplitSortDirection,
  SplitSortOption,
} from './SplitSortControl';

interface GroceryMeatFishSectionProps {
  state: GroceryMeatFishState;
  readOnly?: boolean;
  onUpdateState: (nextState: GroceryMeatFishState) => void;
}

type MeatFishFocusFilter = 'all' | 'meat' | 'fish';
type MeatFishSortKey = 'default' | 'name' | 'quantity';

const MEAT_FISH_SORT_OPTIONS: readonly SplitSortOption<MeatFishSortKey>[] = [
  { key: 'default', label: 'Ordine base', shortLabel: 'Ordine', defaultDir: 'asc' },
  {
    key: 'name',
    label: 'Nome',
    shortLabel: 'Nome',
    defaultDir: 'asc',
    ascLabel: 'A → Z',
    descLabel: 'Z → A',
  },
  {
    key: 'quantity',
    label: 'Quantità',
    shortLabel: 'Q.tà',
    defaultDir: 'desc',
    ascLabel: 'Crescente',
    descLabel: 'Decrescente',
  },
];

function formatMeatFishProductName(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!collapsed) return '';
  const allUpper =
    collapsed.length > 1 &&
    collapsed === collapsed.toUpperCase() &&
    /[A-ZÀ-ÖØ-Þ]/.test(collapsed);
  const normalized = allUpper ? collapsed.toLowerCase() : collapsed;
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function normalizeMeatFishCompareKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function parseMeatFishQuantitySortValue(rawQty?: string): number | null {
  const clean = (rawQty || '').trim().toLowerCase();
  if (!clean) return null;
  const m = clean.match(
    /^(\d+(?:[.,]\d+)?)\s*(kg|chil[io]|g|gr|gramm[io]|l|lt|litr[io]|ml)?\b/i
  );
  if (!m) return null;
  const num = Number(m[1].replace(',', '.'));
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = (m[2] || '').toLowerCase();
  if (unit === 'g' || unit === 'gr' || unit === 'grammo' || unit === 'grammi' || unit === 'ml') {
    return num / 1000;
  }
  return num;
}

function sortMeatFishItems<T extends { name: string; quantityLabel?: string }>(
  items: readonly T[],
  sortKey: MeatFishSortKey,
  sortDir: SplitSortDirection
): T[] {
  if (sortKey === 'default') {
    return sortDir === 'desc' ? [...items].reverse() : [...items];
  }
  const factor = sortDir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    if (sortKey === 'quantity') {
      const qa = parseMeatFishQuantitySortValue(a.quantityLabel);
      const qb = parseMeatFishQuantitySortValue(b.quantityLabel);
      if (qa === null && qb !== null) return 1;
      if (qa !== null && qb === null) return -1;
      if (qa !== null && qb !== null && Math.abs(qa - qb) >= 0.0001) {
        return (qa - qb) * factor;
      }
      return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
    }
    const nameDiff = a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
    if (nameDiff !== 0) return nameDiff * factor;
    const qa = parseMeatFishQuantitySortValue(a.quantityLabel);
    const qb = parseMeatFishQuantitySortValue(b.quantityLabel);
    if (qa !== null && qb !== null && Math.abs(qa - qb) >= 0.0001) {
      return qa - qb;
    }
    return 0;
  });
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const GroceryMeatFishSection: React.FC<GroceryMeatFishSectionProps> = ({
  state,
  readOnly = false,
  onUpdateState,
}) => {
  const [focusFilter, setFocusFilter] = useState<MeatFishFocusFilter>('all');
  const [sortKey, setSortKey] = useState<MeatFishSortKey>('default');
  const [sortDir, setSortDir] = useState<SplitSortDirection>('asc');
  const [copiedTarget, setCopiedTarget] = useState<'butcher' | 'fish' | null>(null);

  // Store metadata editing
  const [editingButcherMeta, setEditingButcherMeta] = useState(false);
  const [butcherNameDraft, setButcherNameDraft] = useState(state.butcherName);
  const [butcherPhoneDraft, setButcherPhoneDraft] = useState(state.butcherPhone);
  const [butcherCadenceDraft, setButcherCadenceDraft] = useState(state.butcherCadence);
  const [butcherLastOrderDraft, setButcherLastOrderDraft] = useState(
    state.lastButcherOrderDate || ''
  );

  const [editingFishMeta, setEditingFishMeta] = useState(false);
  const [fishStoreNameDraft, setFishStoreNameDraft] = useState(state.fishStoreName);
  const [fishStoreLocationDraft, setFishStoreLocationDraft] = useState(state.fishStoreLocation);
  const [fishStorePhoneDraft, setFishStorePhoneDraft] = useState(state.fishStorePhone || '');
  const [fishStoreNotesDraft, setFishStoreNotesDraft] = useState(state.fishStoreNotes || '');

  // Butcher item add / edit
  const [addingButcherGroup, setAddingButcherGroup] = useState<MeatOrderGroup | null>(null);
  const [newMeatQty, setNewMeatQty] = useState('');
  const [newMeatName, setNewMeatName] = useState('');
  const [newMeatNote, setNewMeatNote] = useState('');
  const [newMeatSelfPrep, setNewMeatSelfPrep] = useState(false);

  const [editingMeatId, setEditingMeatId] = useState<string | null>(null);
  const [editMeatGroup, setEditMeatGroup] = useState<MeatOrderGroup>('bottega');
  const [editMeatQty, setEditMeatQty] = useState('');
  const [editMeatName, setEditMeatName] = useState('');
  const [editMeatNote, setEditMeatNote] = useState('');
  const [editMeatSelfPrep, setEditMeatSelfPrep] = useState(false);

  // Division item add / edit
  const [addingDivision, setAddingDivision] = useState(false);
  const [newDivProduct, setNewDivProduct] = useState('');
  const [newDivSummary, setNewDivSummary] = useState('');
  const [editingDivisionId, setEditingDivisionId] = useState<string | null>(null);
  const [editDivProduct, setEditDivProduct] = useState('');
  const [editDivSummary, setEditDivSummary] = useState('');

  // Fish item add / edit
  const [newFishQty, setNewFishQty] = useState('');
  const [newFishName, setNewFishName] = useState('');
  const [newFishNote, setNewFishNote] = useState('');
  const [showNewFishNoteInput, setShowNewFishNoteInput] = useState(false);
  const [editingFishId, setEditingFishId] = useState<string | null>(null);
  const [editFishQty, setEditFishQty] = useState('');
  const [editFishName, setEditFishName] = useState('');
  const [editFishNote, setEditFishNote] = useState('');

  // Two-tap delete confirmation (no window.confirm)
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  useEffect(() => {
    if (!copiedTarget) return;
    const timer = window.setTimeout(() => setCopiedTarget(null), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedTarget]);

  useEffect(() => {
    if (!confirmDeleteKey) return;
    const timer = window.setTimeout(() => setConfirmDeleteKey(null), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmDeleteKey]);

  useEffect(() => {
    if (!editingButcherMeta) {
      setButcherNameDraft(state.butcherName);
      setButcherPhoneDraft(state.butcherPhone);
      setButcherCadenceDraft(state.butcherCadence);
      setButcherLastOrderDraft(state.lastButcherOrderDate || '');
    }
  }, [
    editingButcherMeta,
    state.butcherName,
    state.butcherPhone,
    state.butcherCadence,
    state.lastButcherOrderDate,
  ]);

  useEffect(() => {
    if (!editingFishMeta) {
      setFishStoreNameDraft(state.fishStoreName);
      setFishStoreLocationDraft(state.fishStoreLocation);
      setFishStorePhoneDraft(state.fishStorePhone || '');
      setFishStoreNotesDraft(state.fishStoreNotes || '');
    }
  }, [
    editingFishMeta,
    state.fishStoreName,
    state.fishStoreLocation,
    state.fishStorePhone,
    state.fishStoreNotes,
  ]);

  const commitState = (patch: Partial<GroceryMeatFishState>) => {
    if (readOnly) return;
    onUpdateState({
      ...state,
      ...patch,
      updatedAt: Date.now(),
    });
  };

  const bottegaItems = useMemo(
    () =>
      sortMeatFishItems(
        state.butcherItems.filter((item) => item.group === 'bottega'),
        sortKey,
        sortDir
      ),
    [state.butcherItems, sortKey, sortDir]
  );
  const longatoItems = useMemo(
    () =>
      sortMeatFishItems(
        state.butcherItems.filter((item) => item.group === 'longato'),
        sortKey,
        sortDir
      ),
    [state.butcherItems, sortKey, sortDir]
  );
  const butcherCheckedCount = useMemo(
    () => state.butcherItems.filter((item) => Boolean(item.checked)).length,
    [state.butcherItems]
  );
  const divisionBagCheckedCount = useMemo(
    () =>
      state.divisionItems.reduce(
        (acc, div) => acc + (div.bags ? div.bags.filter((b) => Boolean(b.checked)).length : 0),
        0
      ),
    [state.divisionItems]
  );
  const anyButcherChecked = butcherCheckedCount > 0 || divisionBagCheckedCount > 0;

  const fishListItems = useMemo(
    () => sortMeatFishItems(state.fishItems, sortKey, sortDir),
    [state.fishItems, sortKey, sortDir]
  );
  const anyFishChecked = useMemo(
    () => state.fishItems.some((item) => Boolean(item.checked)),
    [state.fishItems]
  );

  const matchingNewMeatItem = useMemo(() => {
    const key = normalizeMeatFishCompareKey(newMeatName);
    if (!key) return null;
    return state.butcherItems.find((item) => normalizeMeatFishCompareKey(item.name) === key) ?? null;
  }, [newMeatName, state.butcherItems]);

  const matchingEditMeatConflict = useMemo(() => {
    if (!editingMeatId) return null;
    const key = normalizeMeatFishCompareKey(editMeatName);
    if (!key) return null;
    return (
      state.butcherItems.find(
        (item) => item.id !== editingMeatId && normalizeMeatFishCompareKey(item.name) === key
      ) ?? null
    );
  }, [editMeatName, editingMeatId, state.butcherItems]);

  const matchingNewFishItem = useMemo(() => {
    const key = normalizeMeatFishCompareKey(newFishName);
    if (!key) return null;
    return state.fishItems.find((item) => normalizeMeatFishCompareKey(item.name) === key) ?? null;
  }, [newFishName, state.fishItems]);

  const matchingEditFishConflict = useMemo(() => {
    if (!editingFishId) return null;
    const key = normalizeMeatFishCompareKey(editFishName);
    if (!key) return null;
    return (
      state.fishItems.find(
        (item) => item.id !== editingFishId && normalizeMeatFishCompareKey(item.name) === key
      ) ?? null
    );
  }, [editFishName, editingFishId, state.fishItems]);

  const matchingNewDivisionItem = useMemo(() => {
    const key = normalizeMeatFishCompareKey(newDivProduct);
    if (!key) return null;
    return (
      state.divisionItems.find((div) => normalizeMeatFishCompareKey(div.productLabel) === key) ??
      null
    );
  }, [newDivProduct, state.divisionItems]);

  const matchingEditDivisionConflict = useMemo(() => {
    if (!editingDivisionId) return null;
    const key = normalizeMeatFishCompareKey(editDivProduct);
    if (!key) return null;
    return (
      state.divisionItems.find(
        (div) => div.id !== editingDivisionId && normalizeMeatFishCompareKey(div.productLabel) === key
      ) ?? null
    );
  }, [editDivProduct, editingDivisionId, state.divisionItems]);

  const butcherCycle = useMemo(
    () => computeButcherCycleStatus(state),
    [state.lastButcherOrderDate, state.butcherCadence]
  );
  const butcherTelHref = useMemo(() => {
    const clean = state.butcherPhone.replace(/[^+\d]/g, '');
    return clean ? `tel:${clean}` : null;
  }, [state.butcherPhone]);
  const fishTelHref = useMemo(() => {
    const clean = (state.fishStorePhone || '').replace(/[^+\d]/g, '');
    return clean ? `tel:${clean}` : null;
  }, [state.fishStorePhone]);

  const handleCopyText = async (target: 'butcher' | 'fish', text: string) => {
    triggerHaptic('success');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedTarget(target);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const toggleButcherItemChecked = (id: string) => {
    if (readOnly) return;
    triggerHaptic('selection');
    commitState({
      butcherItems: state.butcherItems.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    });
  };

  const resetButcherChecks = () => {
    if (readOnly) return;
    triggerHaptic('light');
    commitState({
      butcherItems: state.butcherItems.map((item) => ({ ...item, checked: false })),
      divisionItems: state.divisionItems.map((div) => ({
        ...div,
        ...(div.bags
          ? {
              bags: div.bags.map((bag) => ({ ...bag, checked: false })),
            }
          : {}),
      })),
    });
  };

  const markButcherOrderToday = () => {
    if (readOnly) return;
    triggerHaptic('success');
    commitState({
      lastButcherOrderDate: getTodayIsoDate(),
    });
  };

  const handleSaveButcherMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    triggerHaptic('success');
    commitState({
      butcherName: butcherNameDraft.trim() || 'La Bottega della Carne',
      butcherPhone: butcherPhoneDraft.trim() || '049 768049',
      butcherCadence: butcherCadenceDraft.trim() || '1 mese e mezzo',
      lastButcherOrderDate: /^\d{4}-\d{2}-\d{2}$/.test(butcherLastOrderDraft.trim())
        ? butcherLastOrderDraft.trim()
        : undefined,
    });
    setEditingButcherMeta(false);
  };

  const handleAddButcherItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !addingButcherGroup) return;
    const cleanName = formatMeatFishProductName(newMeatName);
    if (!cleanName) return;
    if (matchingNewMeatItem) {
      triggerHaptic('warning');
      return;
    }
    triggerHaptic('success');
    const newItem: ButcherOrderItem = {
      id: `${addingButcherGroup}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      group: addingButcherGroup,
      quantityLabel: newMeatQty.trim() || '1',
      name: cleanName,
      ...(newMeatNote.trim() ? { note: newMeatNote.trim().slice(0, 140) } : {}),
      ...(newMeatSelfPrep ? { selfPrep: true } : {}),
    };
    commitState({
      butcherItems: [...state.butcherItems, newItem],
    });
    setNewMeatQty('');
    setNewMeatName('');
    setNewMeatNote('');
    setNewMeatSelfPrep(false);
    setAddingButcherGroup(null);
  };

  const startEditMeatItem = (item: ButcherOrderItem) => {
    triggerHaptic('light');
    setConfirmDeleteKey(null);
    setEditingMeatId((prev) => (prev === item.id ? null : item.id));
    setEditMeatGroup(item.group);
    setEditMeatQty(item.quantityLabel);
    setEditMeatName(item.name);
    setEditMeatNote(item.note || '');
    setEditMeatSelfPrep(Boolean(item.selfPrep));
  };

  const handleSaveEditMeatItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingMeatId) return;
    const cleanName = formatMeatFishProductName(editMeatName);
    if (!cleanName) return;
    if (matchingEditMeatConflict) {
      triggerHaptic('warning');
      return;
    }
    triggerHaptic('success');
    commitState({
      butcherItems: state.butcherItems.map((item) =>
        item.id === editingMeatId
          ? {
              ...item,
              group: editMeatGroup,
              quantityLabel: editMeatQty.trim() || '1',
              name: cleanName,
              note: editMeatNote.trim() ? editMeatNote.trim().slice(0, 140) : undefined,
              selfPrep: editMeatSelfPrep || undefined,
            }
          : item
      ),
    });
    setEditingMeatId(null);
  };

  const handleDeleteMeatItem = (id: string) => {
    if (readOnly) return;
    const key = `meat:${id}`;
    if (confirmDeleteKey !== key) {
      triggerHaptic('warning');
      setConfirmDeleteKey(key);
      return;
    }
    triggerHaptic('success');
    setConfirmDeleteKey(null);
    commitState({
      butcherItems: state.butcherItems.filter((item) => item.id !== id),
    });
    if (editingMeatId === id) setEditingMeatId(null);
  };

  const toggleDivisionBagChecked = (divId: string, bagId: string) => {
    if (readOnly) return;
    triggerHaptic('selection');
    commitState({
      divisionItems: state.divisionItems.map((div) =>
        div.id === divId && div.bags
          ? {
              ...div,
              bags: div.bags.map((bag) =>
                bag.id === bagId ? { ...bag, checked: !bag.checked } : bag
              ),
            }
          : div
      ),
    });
  };

  const handleAddDivision = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const cleanProd = formatMeatFishProductName(newDivProduct);
    const cleanSummary = newDivSummary.trim();
    if (!cleanProd || !cleanSummary) return;
    if (matchingNewDivisionItem) {
      triggerHaptic('warning');
      return;
    }
    triggerHaptic('success');
    const entry: FreezerDivisionItem = {
      id: `div_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      productLabel: cleanProd,
      summary: cleanSummary.slice(0, 140),
    };
    commitState({
      divisionItems: [...state.divisionItems, entry],
    });
    setNewDivProduct('');
    setNewDivSummary('');
    setAddingDivision(false);
  };

  const handleSaveEditDivision = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingDivisionId) return;
    const cleanProd = formatMeatFishProductName(editDivProduct);
    const cleanSummary = editDivSummary.trim();
    if (!cleanProd || !cleanSummary) return;
    if (matchingEditDivisionConflict) {
      triggerHaptic('warning');
      return;
    }
    triggerHaptic('success');
    commitState({
      divisionItems: state.divisionItems.map((div) =>
        div.id === editingDivisionId
          ? {
              ...div,
              productLabel: cleanProd,
              summary: cleanSummary.slice(0, 140),
            }
          : div
      ),
    });
    setEditingDivisionId(null);
  };

  const handleDeleteDivision = (divId: string) => {
    if (readOnly) return;
    const key = `div:${divId}`;
    if (confirmDeleteKey !== key) {
      triggerHaptic('warning');
      setConfirmDeleteKey(key);
      return;
    }
    triggerHaptic('success');
    setConfirmDeleteKey(null);
    commitState({
      divisionItems: state.divisionItems.filter((d) => d.id !== divId),
    });
    if (editingDivisionId === divId) setEditingDivisionId(null);
  };

  const handleRestoreDefaultButcher = () => {
    if (readOnly) return;
    const key = 'reset:butcher';
    if (confirmDeleteKey !== key) {
      triggerHaptic('warning');
      setConfirmDeleteKey(key);
      return;
    }
    triggerHaptic('success');
    setConfirmDeleteKey(null);
    const defaults = createDefaultGroceryMeatFishState();
    commitState({
      butcherName: defaults.butcherName,
      butcherPhone: defaults.butcherPhone,
      butcherCadence: defaults.butcherCadence,
      butcherItems: defaults.butcherItems,
      divisionItems: defaults.divisionItems,
    });
  };

  const handleSaveFishMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    triggerHaptic('success');
    commitState({
      fishStoreName: fishStoreNameDraft.trim() || 'Sapore di Mare',
      fishStoreLocation: fishStoreLocationDraft.trim() || 'Limena',
      fishStorePhone: fishStorePhoneDraft.trim() || undefined,
      fishStoreNotes: fishStoreNotesDraft.trim() || undefined,
    });
    setEditingFishMeta(false);
  };

  const handleAddFishItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const cleanName = formatMeatFishProductName(newFishName);
    if (!cleanName) return;
    if (matchingNewFishItem) {
      triggerHaptic('warning');
      return;
    }
    triggerHaptic('success');
    const newItem: FishStoreItem = {
      id: `fish_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      ...(newFishQty.trim() ? { quantityLabel: newFishQty.trim().slice(0, 32) } : {}),
      ...(newFishNote.trim() ? { note: newFishNote.trim().slice(0, 140) } : {}),
      toBuy: true,
      checked: false,
    };
    commitState({
      fishItems: [newItem, ...state.fishItems],
    });
    setNewFishQty('');
    setNewFishName('');
    setNewFishNote('');
    setShowNewFishNoteInput(false);
  };

  const toggleFishChecked = (id: string) => {
    if (readOnly) return;
    triggerHaptic('selection');
    commitState({
      fishItems: state.fishItems.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    });
  };

  const resetFishChecks = () => {
    if (readOnly) return;
    triggerHaptic('light');
    commitState({
      fishItems: state.fishItems.map((item) => ({ ...item, checked: false })),
    });
  };

  const startEditFishItem = (item: FishStoreItem) => {
    triggerHaptic('light');
    setConfirmDeleteKey(null);
    setEditingFishId((prev) => (prev === item.id ? null : item.id));
    setEditFishQty(item.quantityLabel || '');
    setEditFishName(item.name);
    setEditFishNote(item.note || '');
  };

  const handleSaveEditFishItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingFishId) return;
    const cleanName = formatMeatFishProductName(editFishName);
    if (!cleanName) return;
    if (matchingEditFishConflict) {
      triggerHaptic('warning');
      return;
    }
    triggerHaptic('success');
    commitState({
      fishItems: state.fishItems.map((item) =>
        item.id === editingFishId
          ? {
              ...item,
              name: cleanName,
              quantityLabel: editFishQty.trim() ? editFishQty.trim().slice(0, 32) : undefined,
              note: editFishNote.trim() ? editFishNote.trim().slice(0, 140) : undefined,
            }
          : item
      ),
    });
    setEditingFishId(null);
  };

  const handleDeleteFishItem = (id: string) => {
    if (readOnly) return;
    const key = `fish:${id}`;
    if (confirmDeleteKey !== key) {
      triggerHaptic('warning');
      setConfirmDeleteKey(key);
      return;
    }
    triggerHaptic('success');
    setConfirmDeleteKey(null);
    commitState({
      fishItems: state.fishItems.filter((item) => item.id !== id),
    });
    if (editingFishId === id) setEditingFishId(null);
  };

  const showMeatColumn = focusFilter === 'all' || focusFilter === 'meat';
  const showFishColumn = focusFilter === 'all' || focusFilter === 'fish';

  const renderButcherRow = (item: ButcherOrderItem) => {
    const isEditing = editingMeatId === item.id;
    const isConfirmDelete = confirmDeleteKey === `meat:${item.id}`;

    if (isEditing && !readOnly) {
      return (
        <form
          key={item.id}
          onSubmit={handleSaveEditMeatItem}
          className="px-3.5 sm:px-4 py-3 bg-rose-50/45 dark:bg-spesa-subtle/45 space-y-2.5"
        >
          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={editMeatQty}
              onChange={(e) => setEditMeatQty(e.target.value)}
              placeholder="Q.tà (es. 500g)"
              className="col-span-4 sm:col-span-3 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
            />
            <input
              type="text"
              value={editMeatName}
              onChange={(e) => setEditMeatName(e.target.value)}
              placeholder="Taglio / prodotto"
              required
              className="col-span-8 sm:col-span-9 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
            />
          </div>
          <input
            type="text"
            value={editMeatNote}
            onChange={(e) => setEditMeatNote(e.target.value)}
            placeholder="Nota (es. 4 peperone e 4 salvia)"
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-xs text-slate-700 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-700 dark:text-stone-300 pt-0.5">
            <label className="min-h-[36px] inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={editMeatGroup === 'longato'}
                onChange={(e) => setEditMeatGroup(e.target.checked ? 'longato' : 'bottega')}
                className="w-4 h-4 rounded border-slate-300 dark:border-spesa-border-strong text-rose-600 focus:ring-rose-500"
              />
              <span>Sezione Longato</span>
            </label>
            <label className="min-h-[36px] inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={editMeatSelfPrep}
                onChange={(e) => setEditMeatSelfPrep(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 dark:border-spesa-border-strong text-rose-600 focus:ring-rose-500"
              />
              <span>Faccio io a mano</span>
            </label>
          </div>
          {matchingEditMeatConflict && (
            <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
              {matchingEditMeatConflict.name} è già presente in macelleria.
            </p>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleDeleteMeatItem(item.id)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isConfirmDelete
                  ? 'bg-rose-600 text-white'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isConfirmDelete ? 'Conferma elimina' : 'Elimina'}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingMeatId(null)}
                className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300 hover:bg-slate-200/60 dark:hover:bg-spesa-subtle"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={Boolean(matchingEditMeatConflict)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white"
              >
                Salva
              </button>
            </div>
          </div>
        </form>
      );
    }

    return (
      <div
        key={item.id}
        className={`group flex items-center justify-between gap-1.5 px-3.5 sm:px-4 py-2 transition-colors ${
          item.checked
            ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
            : 'hover:bg-slate-50/75 dark:hover:bg-spesa-subtle/30'
        }`}
      >
        <button
          type="button"
          disabled={readOnly}
          onClick={() => toggleButcherItemChecked(item.id)}
          className="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 text-left py-1 active:opacity-75 transition-opacity"
        >
          <span
            className={`w-5 h-5 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors ${
              item.checked
                ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-stone-950'
                : 'border-slate-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
              <span
                className={`text-[13.5px] font-bold font-mono tabular-nums shrink-0 ${
                  item.checked
                    ? 'text-emerald-700 dark:text-emerald-400 line-through opacity-75'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {item.quantityLabel}
              </span>
              <span
                className={`text-[14px] font-semibold ${
                  item.checked
                    ? 'text-slate-500 dark:text-stone-400 line-through'
                    : 'text-slate-900 dark:text-stone-100'
                }`}
              >
                {item.name}
              </span>
              {item.selfPrep && (
                <span className="text-[11.5px] font-medium text-amber-700 dark:text-amber-300 whitespace-nowrap">
                  · Faccio io
                </span>
              )}
            </div>
            {item.note && (
              <p
                className={`text-xs mt-0.5 leading-snug ${
                  item.checked
                    ? 'text-slate-400 dark:text-stone-500'
                    : 'text-slate-500 dark:text-stone-400'
                }`}
              >
                {item.note}
              </p>
            )}
          </div>
        </button>

        {!readOnly && (
          <button
            type="button"
            onClick={() => startEditMeatItem(item)}
            aria-label={`Modifica ${item.name}`}
            title="Modifica taglio"
            className="-mr-1.5 w-11 h-11 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-100 active:bg-slate-200/60 dark:active:bg-spesa-subtle transition-colors shrink-0"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Focus filter + sort bar: single horizontal row on both mobile and desktop */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <div
          role="tablist"
          aria-label="Filtra Carne o Pesce"
          className="inline-flex sm:inline-grid sm:grid-cols-3 items-center p-1 rounded-2xl bg-slate-100/90 dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border gap-0.5 sm:gap-1 min-w-0"
        >
          {(
            [
              { id: 'all' as const, label: 'Tutto' },
              { id: 'meat' as const, label: `Carne (${state.butcherItems.length})` },
              { id: 'fish' as const, label: `Pesce (${state.fishItems.length})` },
            ] as const
          ).map((tab) => {
            const active = focusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  triggerHaptic('light');
                  setFocusFilter(tab.id);
                }}
                className={`min-h-[36px] px-2 sm:px-3 rounded-xl text-[12px] sm:text-xs font-bold transition-all whitespace-nowrap tabular-nums active:scale-[0.98] ${
                  active
                    ? 'bg-white dark:bg-spesa-subtle text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {butcherCheckedCount > 0 && (
            <div className="hidden md:block text-xs font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
              {butcherCheckedCount}/{state.butcherItems.length} macelleria spuntati
            </div>
          )}
          <SplitSortControl<MeatFishSortKey>
            value={sortKey}
            direction={sortDir}
            options={MEAT_FISH_SORT_OPTIONS}
            onChangeKey={(nextKey, defaultDir) => {
              setSortKey(nextKey);
              setSortDir(defaultDir);
            }}
            onToggleDirection={() => {
              setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
            }}
            size="sm"
            warmSurface
            ariaLabel="Ordina carne e pesce"
            arrowClassName="text-rose-700 dark:text-rose-300"
          />
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-4 items-start ${
          focusFilter === 'all' ? 'lg:grid-cols-12' : ''
        }`}
      >
        {/* ==================== LA BOTTEGA DELLA CARNE ==================== */}
        {showMeatColumn && (
          <section
            className={`${
              focusFilter === 'all' ? 'lg:col-span-7' : ''
            } rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-card shadow-xs overflow-hidden`}
          >
            {/* Header & Primary Actions */}
            <div className="p-3.5 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-rose-500/12 dark:bg-rose-400/15 text-rose-700 dark:text-rose-300 inline-flex items-center justify-center shrink-0">
                    <Beef className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-stone-100 leading-tight truncate">
                      {state.butcherName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
                      <span className="font-mono font-semibold text-slate-700 dark:text-stone-200">
                        {state.butcherPhone}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Scorta {state.butcherCadence}</span>
                    </div>
                  </div>
                </div>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setEditingButcherMeta((v) => !v);
                    }}
                    aria-label="Modifica dati macelleria"
                    title="Modifica nome, numero e cadenza"
                    className={`-mr-1 -mt-0.5 w-11 h-11 rounded-xl border inline-flex items-center justify-center shrink-0 transition-colors ${
                      editingButcherMeta
                        ? 'border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300'
                        : 'border-transparent hover:border-slate-200 dark:hover:border-spesa-border-strong text-slate-500 dark:text-stone-300 active:bg-slate-100 dark:active:bg-spesa-subtle'
                    }`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Primary CTA Strip: Chiama, Copia ordine, Ordine fatto */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                {butcherTelHref && (
                  <a
                    href={butcherTelHref}
                    className={`${
                      !readOnly ? 'col-span-2 sm:col-span-1' : 'col-span-1'
                    } sm:flex-initial min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-xl bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-400 text-white dark:text-stone-950 text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all`}
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">Chiama {state.butcherPhone}</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText('butcher', formatButcherOrderCopyText(state))
                  }
                  className={`${
                    !butcherTelHref && readOnly ? 'col-span-2 sm:col-span-1' : ''
                  } sm:flex-initial min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/80 dark:bg-spesa-subtle/65 hover:bg-slate-100 dark:hover:bg-spesa-subtle text-slate-800 dark:text-stone-100 text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all`}
                >
                  {copiedTarget === 'butcher' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-emerald-700 dark:text-emerald-300">Copiato!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-stone-300 shrink-0" />
                      <span>Copia ordine</span>
                    </>
                  )}
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={markButcherOrderToday}
                    title={`Segna l'ordine come fatto oggi e attiva l'avviso tra ${state.butcherCadence || '1 mese e mezzo'}`}
                    className={`${
                      !butcherTelHref ? 'col-span-1' : ''
                    } sm:flex-initial min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-xl border text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all ${
                      butcherCycle?.isOrderedToday
                        ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/85 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80'
                        : 'border-rose-200 dark:border-rose-500/35 bg-rose-50/70 dark:bg-rose-950/25 text-rose-800 dark:text-rose-200 hover:bg-rose-100/75 dark:hover:bg-rose-950/45'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{butcherCycle?.isOrderedToday ? 'Ordinato oggi' : 'Ordine fatto'}</span>
                  </button>
                )}
              </div>

              {butcherCycle && (
                butcherCycle.isDue ? (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-500/45 bg-rose-50/90 dark:bg-rose-950/35 px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs text-rose-900 dark:text-rose-100">
                    <div className="flex items-start gap-2 min-w-0">
                      <BellRing className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 leading-snug">
                        <span className="font-bold">È ora di rifare l’ordine</span>
                        <span className="text-rose-800 dark:text-rose-200">
                          {' '}
                          · Ultimo il {butcherCycle.lastOrderIt} ({butcherCycle.daysElapsed}g fa): probabilmente la scorta in freezer è finita.
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`flex items-center gap-1.5 text-[11.5px] leading-snug tabular-nums ${
                      butcherCycle.isDueSoon
                        ? 'font-semibold text-amber-700 dark:text-amber-300'
                        : 'text-slate-500 dark:text-stone-400'
                    }`}
                  >
                    {butcherCycle.isDueSoon ? (
                      <BellRing className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>
                      Ordinato il {butcherCycle.lastOrderIt} · avviso riordino tra{' '}
                      {butcherCycle.daysRemaining}g ({butcherCycle.nextOrderIt}) in Promemoria
                    </span>
                  </div>
                )
              )}

              {editingButcherMeta && !readOnly && (
                <form
                  onSubmit={handleSaveButcherMeta}
                  className="rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-subtle/45 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Nome macelleria
                      </label>
                      <input
                        type="text"
                        value={butcherNameDraft}
                        onChange={(e) => setButcherNameDraft(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Telefono
                      </label>
                      <input
                        type="tel"
                        value={butcherPhoneDraft}
                        onChange={(e) => setButcherPhoneDraft(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm font-mono tabular-nums text-slate-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Durata scorta / cadenza
                      </label>
                      <input
                        type="text"
                        value={butcherCadenceDraft}
                        onChange={(e) => setButcherCadenceDraft(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Data ultimo ordine
                      </label>
                      <input
                        type="date"
                        value={butcherLastOrderDraft}
                        onChange={(e) => setButcherLastOrderDraft(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleRestoreDefaultButcher}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                        confirmDeleteKey === 'reset:butcher'
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400'
                      }`}
                    >
                      {confirmDeleteKey === 'reset:butcher'
                        ? 'Conferma ripristino lista base?'
                        : 'Ripristina ordine base'}
                    </button>
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        onClick={() => setEditingButcherMeta(false)}
                        className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                      >
                        Annulla
                      </button>
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                      >
                        Salva
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Gruppo 1: 1 mese e mezzo */}
            <div className="border-t border-slate-100 dark:border-spesa-border">
              <div className="px-3.5 sm:px-4 py-2 bg-slate-50/75 dark:bg-spesa-subtle/35 flex items-center justify-between gap-2">
                <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 tabular-nums">
                  {state.butcherCadence} ({bottegaItems.length})
                </h3>
                {!readOnly && (
                  <div className="flex items-center gap-1 -mr-1">
                    {anyButcherChecked && (
                      <button
                        type="button"
                        onClick={resetButcherChecks}
                        className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-700 dark:text-stone-200 hover:bg-slate-200/60 dark:hover:bg-spesa-subtle inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400" />
                        <span>Azzera</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setAddingButcherGroup((prev) => (prev === 'bottega' ? null : 'bottega'));
                        setNewMeatQty('');
                        setNewMeatName('');
                        setNewMeatNote('');
                        setNewMeatSelfPrep(false);
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Aggiungi</span>
                    </button>
                  </div>
                )}
              </div>

              {addingButcherGroup === 'bottega' && !readOnly && (
                <form
                  onSubmit={handleAddButcherItem}
                  className="px-3.5 sm:px-4 py-3 border-b border-slate-100 dark:border-spesa-border bg-rose-50/45 dark:bg-spesa-subtle/40 space-y-2.5"
                >
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={newMeatQty}
                      onChange={(e) => setNewMeatQty(e.target.value)}
                      placeholder="Q.tà (1kg)"
                      className="col-span-4 sm:col-span-3 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm tabular-nums text-slate-900 dark:text-stone-100"
                    />
                    <input
                      type="text"
                      value={newMeatName}
                      onChange={(e) => setNewMeatName(e.target.value)}
                      placeholder="Es. Petto di pollo"
                      required
                      className="col-span-8 sm:col-span-9 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                    />
                  </div>
                  <input
                    type="text"
                    value={newMeatNote}
                    onChange={(e) => setNewMeatNote(e.target.value)}
                    placeholder="Nota opzionale"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-xs text-slate-700 dark:text-stone-200"
                  />
                  {matchingNewMeatItem && (
                    <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                      {matchingNewMeatItem.name} è già presente in macelleria.
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <label className="min-h-[36px] inline-flex items-center gap-2 text-xs text-slate-700 dark:text-stone-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newMeatSelfPrep}
                        onChange={(e) => setNewMeatSelfPrep(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-spesa-border-strong text-rose-600 focus:ring-rose-500"
                      />
                      <span>Faccio io a mano</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAddingButcherGroup(null)}
                        className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                      >
                        Annulla
                      </button>
                      <button
                        type="submit"
                        disabled={Boolean(matchingNewMeatItem)}
                        className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white"
                      >
                        Aggiungi
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-spesa-border/80">
                {bottegaItems.map(renderButcherRow)}
              </div>
            </div>

            {/* Gruppo 2: Longato */}
            <div className="border-t border-slate-200/80 dark:border-spesa-border-strong/60">
              <div className="px-3.5 sm:px-4 py-2 bg-slate-50/75 dark:bg-spesa-subtle/35 flex items-center justify-between gap-2">
                <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 tabular-nums">
                  Longato ({longatoItems.length})
                </h3>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setAddingButcherGroup((prev) => (prev === 'longato' ? null : 'longato'));
                      setNewMeatQty('');
                      setNewMeatName('');
                      setNewMeatNote('');
                      setNewMeatSelfPrep(false);
                    }}
                    className="min-h-[36px] px-2.5 -mr-1 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Aggiungi</span>
                  </button>
                )}
              </div>

              {addingButcherGroup === 'longato' && !readOnly && (
                <form
                  onSubmit={handleAddButcherItem}
                  className="px-3.5 sm:px-4 py-3 border-b border-slate-100 dark:border-spesa-border bg-rose-50/45 dark:bg-spesa-subtle/40 space-y-2.5"
                >
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={newMeatQty}
                      onChange={(e) => setNewMeatQty(e.target.value)}
                      placeholder="Q.tà (8)"
                      className="col-span-4 sm:col-span-3 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm tabular-nums text-slate-900 dark:text-stone-100"
                    />
                    <input
                      type="text"
                      value={newMeatName}
                      onChange={(e) => setNewMeatName(e.target.value)}
                      placeholder="Es. Salsicce suino"
                      required
                      className="col-span-8 sm:col-span-9 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                    />
                  </div>
                  {matchingNewMeatItem && (
                    <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                      {matchingNewMeatItem.name} è già presente in macelleria.
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingButcherGroup(null)}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={Boolean(matchingNewMeatItem)}
                      className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white"
                    >
                      Aggiungi
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-spesa-border/80">
                {longatoItems.map(renderButcherRow)}
              </div>
            </div>

            {/* Gruppo 3: Divisione freezer */}
            <div className="border-t border-slate-200/80 dark:border-spesa-border-strong/60">
              <div className="px-3.5 sm:px-4 py-2 bg-slate-50/75 dark:bg-spesa-subtle/35 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400" />
                  <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 tabular-nums">
                    Divisione freezer ({state.divisionItems.length})
                  </h3>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setAddingDivision((v) => !v);
                      setNewDivProduct('');
                      setNewDivSummary('');
                    }}
                    className="min-h-[36px] px-2.5 -mr-1 rounded-lg text-xs font-bold text-slate-700 dark:text-stone-200 hover:bg-slate-200/60 dark:hover:bg-spesa-subtle inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Aggiungi</span>
                  </button>
                )}
              </div>

              {addingDivision && !readOnly && (
                <form
                  onSubmit={handleAddDivision}
                  className="px-3.5 sm:px-4 py-3 border-b border-slate-100 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-subtle/40 space-y-2.5"
                >
                  <input
                    type="text"
                    value={newDivProduct}
                    onChange={(e) => setNewDivProduct(e.target.value)}
                    placeholder="Prodotto (es. Fette petto pollo)"
                    required
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                  />
                  <input
                    type="text"
                    value={newDivSummary}
                    onChange={(e) => setNewDivSummary(e.target.value)}
                    placeholder="Porzionatura (es. 3 da 400g pranzi e 3 da 600g cene)"
                    required
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-xs text-slate-800 dark:text-stone-200"
                  />
                  {matchingNewDivisionItem && (
                    <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                      {matchingNewDivisionItem.productLabel} è già presente nella divisione freezer.
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingDivision(false)}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={Boolean(matchingNewDivisionItem)}
                      className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-stone-950"
                    >
                      Salva
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-spesa-border/80">
                {state.divisionItems.map((div) => {
                  const isEditingDiv = editingDivisionId === div.id;
                  const isConfirmDivDelete = confirmDeleteKey === `div:${div.id}`;
                  if (isEditingDiv && !readOnly) {
                    return (
                      <form
                        key={div.id}
                        onSubmit={handleSaveEditDivision}
                        className="px-3.5 sm:px-4 py-3 bg-slate-50/75 dark:bg-spesa-subtle/45 space-y-2.5"
                      >
                        <input
                          type="text"
                          value={editDivProduct}
                          onChange={(e) => setEditDivProduct(e.target.value)}
                          required
                          className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={editDivSummary}
                          onChange={(e) => setEditDivSummary(e.target.value)}
                          required
                          className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-xs text-slate-800 dark:text-stone-200"
                        />
                        {matchingEditDivisionConflict && (
                          <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                            {matchingEditDivisionConflict.productLabel} è già presente nella divisione freezer.
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteDivision(div.id)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                              isConfirmDivDelete
                                ? 'bg-rose-600 text-white'
                                : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isConfirmDivDelete ? 'Conferma elimina' : 'Elimina'}</span>
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingDivisionId(null)}
                              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                            >
                              Annulla
                            </button>
                            <button
                              type="submit"
                              disabled={Boolean(matchingEditDivisionConflict)}
                              className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-slate-900 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:bg-stone-100 dark:text-stone-950"
                            >
                              Salva
                            </button>
                          </div>
                        </div>
                      </form>
                    );
                  }
                  return (
                    <div key={div.id} className="px-3.5 sm:px-4 py-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100">
                            {div.productLabel}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                            {div.summary}
                          </div>
                        </div>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setConfirmDeleteKey(null);
                              setEditingDivisionId(div.id);
                              setEditDivProduct(div.productLabel);
                              setEditDivSummary(div.summary);
                            }}
                            aria-label={`Modifica divisione ${div.productLabel}`}
                            className="-mr-1.5 -mt-1 w-11 h-11 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-100 shrink-0"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {div.bags && div.bags.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {div.bags.map((bag) => (
                            <button
                              key={bag.id}
                              type="button"
                              disabled={readOnly}
                              onClick={() => toggleDivisionBagChecked(div.id, bag.id)}
                              className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left text-[13px] font-semibold tabular-nums active:scale-[0.985] transition-all ${
                                bag.checked
                                  ? 'border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 line-through'
                                  : 'border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-subtle/50 text-slate-800 dark:text-stone-100 hover:border-slate-300'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded border inline-flex items-center justify-center shrink-0 ${
                                  bag.checked
                                    ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-stone-950'
                                    : 'border-slate-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-card'
                                }`}
                              >
                                {bag.checked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                              </span>
                              <span className="truncate">{bag.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ==================== SAPORE DI MARE · LIMENA ==================== */}
        {showFishColumn && (
          <section
            className={`${
              focusFilter === 'all' ? 'lg:col-span-5' : ''
            } rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-card shadow-xs overflow-hidden`}
          >
            {/* Header Sapore di Mare */}
            <div className="p-3.5 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-sky-500/12 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0">
                    <Fish className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-stone-100 leading-tight truncate">
                      {state.fishStoreName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-stone-200">
                        <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{state.fishStoreLocation}</span>
                      </span>
                      {state.fishStorePhone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{state.fishStorePhone}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{state.fishItems.length} da prendere</span>
                    </div>
                    {state.fishStoreNotes && (
                      <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                        {state.fishStoreNotes}
                      </p>
                    )}
                  </div>
                </div>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setEditingFishMeta((v) => !v);
                    }}
                    aria-label="Modifica info Sapore di Mare"
                    title="Modifica info pescheria"
                    className={`-mr-1 -mt-0.5 w-11 h-11 rounded-xl border inline-flex items-center justify-center shrink-0 transition-colors ${
                      editingFishMeta
                        ? 'border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-950/35 text-sky-700 dark:text-sky-300'
                        : 'border-transparent hover:border-slate-200 dark:hover:border-spesa-border-strong text-slate-500 dark:text-stone-300 active:bg-slate-100 dark:active:bg-spesa-subtle'
                    }`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>

              {(fishTelHref || state.fishItems.length > 0) && (
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  {fishTelHref && (
                    <a
                      href={fishTelHref}
                      className={`min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-stone-950 text-[13px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all ${
                        state.fishItems.length === 0 ? 'col-span-2 sm:col-span-1' : ''
                      }`}
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span>Chiama</span>
                    </a>
                  )}

                  {state.fishItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleCopyText('fish', formatFishOrderCopyText(state))}
                      className={`min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/80 dark:bg-spesa-subtle/65 hover:bg-slate-100 dark:hover:bg-spesa-subtle text-slate-800 dark:text-stone-100 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all ${
                        !fishTelHref ? 'col-span-2 sm:col-span-1' : ''
                      }`}
                    >
                      {copiedTarget === 'fish' ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-emerald-700 dark:text-emerald-300">Copiata!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-slate-500 dark:text-stone-300 shrink-0" />
                          <span>Copia lista</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

              {editingFishMeta && !readOnly && (
                <form
                  onSubmit={handleSaveFishMeta}
                  className="rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-subtle/45 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Nome negozio
                      </label>
                      <input
                        type="text"
                        value={fishStoreNameDraft}
                        onChange={(e) => setFishStoreNameDraft(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Località
                      </label>
                      <input
                        type="text"
                        value={fishStoreLocationDraft}
                        onChange={(e) => setFishStoreLocationDraft(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Telefono (opzionale)
                      </label>
                      <input
                        type="tel"
                        value={fishStorePhoneDraft}
                        onChange={(e) => setFishStorePhoneDraft(e.target.value)}
                        placeholder="Es. 049 ..."
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm font-mono tabular-nums text-slate-900 dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300 mb-1">
                        Note / orari (opzionale)
                      </label>
                      <input
                        type="text"
                        value={fishStoreNotesDraft}
                        onChange={(e) => setFishStoreNotesDraft(e.target.value)}
                        placeholder="Es. chiuso lunedì mattina"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingFishMeta(false)}
                      className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white"
                    >
                      Salva
                    </button>
                  </div>
                </form>
              )}

              {/* Compact Quick Add Pesce (1 row by default, expandable note) */}
              {!readOnly && (
                <form onSubmit={handleAddFishItem} className="space-y-2 pt-0.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newFishQty}
                      onChange={(e) => setNewFishQty(e.target.value)}
                      placeholder="Q.tà"
                      aria-label="Quantità pesce"
                      className="w-[74px] sm:w-[88px] shrink-0 min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-subtle/50 text-base sm:text-sm tabular-nums text-slate-900 dark:text-stone-100 focus:bg-white dark:focus:bg-spesa-card focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                    />
                    <input
                      type="text"
                      value={newFishName}
                      onChange={(e) => setNewFishName(e.target.value)}
                      placeholder="Aggiungi pesce (es. Orata)"
                      aria-label="Nome pesce da aggiungere"
                      required
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-subtle/50 text-base sm:text-sm text-slate-900 dark:text-stone-100 focus:bg-white dark:focus:bg-spesa-card focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                    />
                    <button
                      type="submit"
                      disabled={Boolean(matchingNewFishItem)}
                      aria-label="Aggiungi pesce in lista"
                      className="w-11 h-11 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-stone-950 inline-flex items-center justify-center shrink-0 active:scale-[0.96] transition-all"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

                  {matchingNewFishItem && (
                    <p className="text-[11.5px] font-medium px-0.5 text-rose-600 dark:text-rose-400">
                      {matchingNewFishItem.name} è già presente in lista.
                    </p>
                  )}

                  {(showNewFishNoteInput || (newFishName.trim().length > 0 && !matchingNewFishItem)) && (
                    <input
                      type="text"
                      value={newFishNote}
                      onChange={(e) => setNewFishNote(e.target.value)}
                      placeholder="Nota opzionale (es. busta blu, senza spine)"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-subtle/50 text-base sm:text-xs text-slate-700 dark:text-stone-200 focus:bg-white dark:focus:bg-spesa-card focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                    />
                  )}
                </form>
              )}
            </div>

            {/* Lista Da prendere da Sapore di Mare */}
            <div className="border-t border-slate-100 dark:border-spesa-border">
              <div className="px-3.5 sm:px-4 py-2 bg-slate-50/75 dark:bg-spesa-subtle/35 flex items-center justify-between gap-2">
                <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 tabular-nums">
                  Da prendere ({fishListItems.length})
                </h3>
                {!readOnly && anyFishChecked && (
                  <button
                    type="button"
                    onClick={resetFishChecks}
                    className="min-h-[34px] px-2.5 -mr-1 rounded-lg text-xs font-bold text-slate-700 dark:text-stone-200 hover:bg-slate-200/60 dark:hover:bg-spesa-subtle inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400" />
                    <span>Azzera</span>
                  </button>
                )}
              </div>

              {fishListItems.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs text-slate-500 dark:text-stone-400">
                  Nessun prodotto in lista per {state.fishStoreName} ({state.fishStoreLocation}).
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-spesa-border/80">
                  {fishListItems.map((item) => {
                    const isEditing = editingFishId === item.id;
                    const isConfirmDelete = confirmDeleteKey === `fish:${item.id}`;
                    if (isEditing && !readOnly) {
                      return (
                        <form
                          key={item.id}
                          onSubmit={handleSaveEditFishItem}
                          className="px-3.5 sm:px-4 py-3 bg-sky-50/45 dark:bg-spesa-subtle/45 space-y-2.5"
                        >
                          <div className="grid grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={editFishQty}
                              onChange={(e) => setEditFishQty(e.target.value)}
                              placeholder="Q.tà"
                              className="col-span-4 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm tabular-nums text-slate-900 dark:text-stone-100"
                            />
                            <input
                              type="text"
                              value={editFishName}
                              onChange={(e) => setEditFishName(e.target.value)}
                              required
                              className="col-span-8 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-sm text-slate-900 dark:text-stone-100"
                            />
                          </div>
                          <input
                            type="text"
                            value={editFishNote}
                            onChange={(e) => setEditFishNote(e.target.value)}
                            placeholder="Nota opzionale"
                            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-base sm:text-xs text-slate-700 dark:text-stone-200"
                          />
                          {matchingEditFishConflict && (
                            <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                              {matchingEditFishConflict.name} è già presente in pescheria.
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteFishItem(item.id)}
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                                isConfirmDelete
                                  ? 'bg-rose-600 text-white'
                                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isConfirmDelete ? 'Conferma elimina' : 'Elimina'}</span>
                            </button>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingFishId(null)}
                                className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
                              >
                                Annulla
                              </button>
                              <button
                                type="submit"
                                disabled={Boolean(matchingEditFishConflict)}
                                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-sky-600 disabled:opacity-45 disabled:cursor-not-allowed text-white"
                              >
                                Salva
                              </button>
                            </div>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-1 px-3.5 sm:px-4 py-2 transition-colors ${
                          item.checked
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                            : 'hover:bg-slate-50/75 dark:hover:bg-spesa-subtle/30'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => toggleFishChecked(item.id)}
                          className="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 text-left py-1 active:opacity-75 transition-opacity"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors ${
                              item.checked
                                ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-stone-950'
                                : 'border-slate-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-1.5 leading-snug">
                              {item.quantityLabel && (
                                <span
                                  className={`text-[13.5px] font-bold font-mono tabular-nums shrink-0 ${
                                    item.checked
                                      ? 'text-emerald-700 dark:text-emerald-400 line-through opacity-75'
                                      : 'text-sky-700 dark:text-sky-300'
                                  }`}
                                >
                                  {item.quantityLabel}
                                </span>
                              )}
                              <span
                                className={`text-[14px] font-semibold ${
                                  item.checked
                                    ? 'text-slate-500 dark:text-stone-400 line-through'
                                    : 'text-slate-900 dark:text-stone-100'
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>
                            {item.note && (
                              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 leading-snug">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </button>

                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => startEditFishItem(item)}
                            aria-label={`Modifica ${item.name}`}
                            className="-mr-1.5 w-11 h-11 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-100 shrink-0"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
