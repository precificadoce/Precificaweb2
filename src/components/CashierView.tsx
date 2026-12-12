import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Package,
  Pencil,
  Plus,
  Search,
  Table2,
  List,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  createFinancialEntry,
  createIngredient,
  deleteFinancialEntry,
  updateFinancialEntry,
  updateIngredient,
} from '../lib/firestoreService';
import { formatBRL, formatNumber } from '../lib/pricing';
import type {
  FinancialEntry,
  FinancialEntryType,
  FinancialGranularity,
  Ingredient,
  MeasurementUnit,
} from '../types/models';

const EXPENSE_CATEGORIES = [
  'Insumos',
  'Embalagens',
  'Gás / Energia',
  'Entregas / Frete',
  'Taxas / Anúncios',
  'Equipamentos',
  'Outros',
];

const INCOME_CATEGORIES = [
  'Vendas do Mês',
  'Encomendas',
  'Delivery / Apps',
  'Outros',
];

const UNITS: { value: MeasurementUnit; label: string }[] = [
  { value: 'g', label: 'Gramas (g)' },
  { value: 'kg', label: 'Quilos (kg)' },
  { value: 'ml', label: 'Mililitros (ml)' },
  { value: 'L', label: 'Litros (L)' },
  { value: 'un', label: 'Unidade (un)' },
];

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function getLocalTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalMonthKey(): string {
  return getLocalTodayString().slice(0, 7);
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1 + delta;
  const date = new Date(y, m, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const monthIdx = (Number(mStr) || 1) - 1;
  const name = MONTH_NAMES_PT[monthIdx] || mStr;
  return `${name} ${yStr}`;
}

function formatDateBR(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function parseDecimal(val: string): number {
  const parsed = Number(val.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : NaN;
}

function formatInputDecimal(num: number): string {
  if (!Number.isFinite(num)) return '';
  return Number(num.toFixed(2)).toString();
}

export function CashierView() {
  const {
    user,
    settings,
    ingredients,
    financialEntries,
    showToast,
  } = useApp();

  const currentMonthKey = useMemo(() => getLocalMonthKey(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getLocalMonthKey());
  const [viewMode, setViewMode] = useState<'LIST' | 'TABLE'>('LIST');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FinancialEntryType>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal state for creating / editing entry
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FinancialEntry | null>(null);

  const [entryType, setEntryType] = useState<FinancialEntryType>('EXPENSE');
  const [granularity, setGranularity] = useState<FinancialGranularity>('DAILY');
  const [entryDate, setEntryDate] = useState<string>(() => getLocalTodayString());
  const [entryMonthKey, setEntryMonthKey] = useState<string>(() => getLocalMonthKey());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Insumos');
  const [customCategory, setCustomCategory] = useState('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);

  // Ingredient link & purchase fields (for EXPENSE)
  const [selectedIngredientId, setSelectedIngredientId] = useState<string>('');
  const [showIngredientPicker, setShowIngredientPicker] = useState(false);
  const [ingredientPickerSearch, setIngredientPickerSearch] = useState('');
  const [purchasedQuantity, setPurchasedQuantity] = useState('1');
  const [packageQuantity, setPackageQuantity] = useState('');
  const [packageUnit, setPackageUnit] = useState<MeasurementUnit>('g');
  const [brand, setBrand] = useState('');
  const [purchaseLocation, setPurchaseLocation] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [notes, setNotes] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Price variation alert state
  const [priceVariationAlert, setPriceVariationAlert] = useState<{
    ingredient: Ingredient;
    previousPrice: number;
    newUnitPrice: number;
  } | null>(null);

  // Quick-insert Ingredient sub-modal state
  const [isQuickIngModalOpen, setIsQuickIngModalOpen] = useState(false);
  const [quickIngName, setQuickIngName] = useState('');
  const [quickIngCategory, setQuickIngCategory] = useState(
    settings.ingredientCategories[0] || 'Outros',
  );
  const [quickIngPkgQty, setQuickIngPkgQty] = useState('1000');
  const [quickIngPkgUnit, setQuickIngPkgUnit] = useState<MeasurementUnit>('g');
  const [quickIngPkgPrice, setQuickIngPkgPrice] = useState('');
  const [quickIngBrand, setQuickIngBrand] = useState('');
  const [quickIngLocation, setQuickIngLocation] = useState('');
  const [quickIngError, setQuickIngError] = useState<string | null>(null);
  const [savingQuickIng, setSavingQuickIng] = useState(false);

  // Entries filtered for selected month
  const monthEntries = useMemo(() => {
    return financialEntries.filter((entry) => entry.monthKey === selectedMonth);
  }, [financialEntries, selectedMonth]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const e of monthEntries) {
      if (e.type === 'INCOME') {
        income += e.amount;
        incomeCount += 1;
      } else {
        expense += e.amount;
        expenseCount += 1;
      }
    }
    const net = income - expense;
    const sum = income + expense;
    const incomePct = sum > 0 ? (income / sum) * 100 : 0;
    const expensePct = sum > 0 ? (expense / sum) * 100 : 0;
    return {
      income,
      expense,
      net,
      incomeCount,
      expenseCount,
      incomePct,
      expensePct,
    };
  }, [monthEntries]);

  const visibleEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return monthEntries.filter((entry) => {
      const matchesType =
        viewMode === 'TABLE' || typeFilter === 'ALL' || entry.type === typeFilter;
      const matchesSearch =
        !q ||
        entry.title.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        (entry.brand ?? '').toLowerCase().includes(q) ||
        (entry.purchaseLocation ?? '').toLowerCase().includes(q) ||
        (entry.notes ?? '').toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [monthEntries, viewMode, typeFilter, searchTerm]);

  const categorySummary = useMemo(() => {
    const map = new Map<
      string,
      { type: FinancialEntryType; category: string; count: number; total: number }
    >();
    for (const entry of visibleEntries) {
      const key = `${entry.type}__${entry.category}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.total += entry.amount;
      } else {
        map.set(key, {
          type: entry.type,
          category: entry.category,
          count: 1,
          total: entry.amount,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.type !== b.type) return a.type === 'INCOME' ? -1 : 1;
      return b.total - a.total;
    });
  }, [visibleEntries]);

  const linkedIngredient = useMemo(
    () =>
      selectedIngredientId
        ? ingredients.find((i) => i.id === selectedIngredientId) ?? null
        : null,
    [ingredients, selectedIngredientId],
  );

  // Autocomplete suggestions when typing in expense description
  const titleSuggestions = useMemo(() => {
    if (entryType !== 'EXPENSE' || selectedIngredientId || showIngredientPicker) {
      return [];
    }
    const q = title.trim().toLowerCase();
    if (!q) return [];
    return ingredients
      .filter(
        (ing) =>
          ing.name.toLowerCase().includes(q) ||
          (ing.brand ?? '').toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [entryType, selectedIngredientId, showIngredientPicker, title, ingredients]);

  const pickerIngredients = useMemo(() => {
    const q = ingredientPickerSearch.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (ing) =>
        ing.name.toLowerCase().includes(q) ||
        ing.category.toLowerCase().includes(q) ||
        (ing.brand ?? '').toLowerCase().includes(q) ||
        (ing.purchaseLocation ?? '').toLowerCase().includes(q),
    );
  }, [ingredients, ingredientPickerSearch]);

  const defaultDateForMonth = (monthKey: string) => {
    const today = getLocalTodayString();
    if (today.startsWith(monthKey)) return today;
    return `${monthKey}-01`;
  };

  const openNewEntryModal = (initialType: FinancialEntryType) => {
    const initialGranularity: FinancialGranularity =
      initialType === 'INCOME' ? 'MONTHLY' : 'DAILY';
    setEditingEntry(null);
    setEntryType(initialType);
    setGranularity(initialGranularity);
    setEntryMonthKey(selectedMonth);
    setEntryDate(defaultDateForMonth(selectedMonth));
    setTitle('');
    setCategory(initialType === 'INCOME' ? 'Vendas do Mês' : 'Insumos');
    setCustomCategory('');
    setUseCustomCategory(false);
    setSelectedIngredientId('');
    setShowIngredientPicker(false);
    setIngredientPickerSearch('');
    setPurchasedQuantity('1');
    setPackageQuantity('');
    setPackageUnit('g');
    setBrand('');
    setPurchaseLocation('');
    setUnitPrice('');
    setTotalAmount('');
    setNotes('');
    setFormError(null);
    setPriceVariationAlert(null);
    setIsModalOpen(true);
  };

  const openEditEntryModal = (entry: FinancialEntry) => {
    setEditingEntry(entry);
    setEntryType(entry.type);
    setGranularity(entry.granularity);
    setEntryMonthKey(entry.monthKey);
    setEntryDate(entry.entryDate);
    setTitle(entry.title);

    const suggestions =
      entry.type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (suggestions.includes(entry.category)) {
      setCategory(entry.category);
      setUseCustomCategory(false);
      setCustomCategory('');
    } else {
      setUseCustomCategory(true);
      setCustomCategory(entry.category);
      setCategory(suggestions[0]);
    }

    setSelectedIngredientId(entry.ingredientId ?? '');
    setShowIngredientPicker(false);
    setIngredientPickerSearch('');

    const qty = entry.purchasedQuantity && entry.purchasedQuantity > 0
      ? entry.purchasedQuantity
      : 1;
    setPurchasedQuantity(
      entry.purchasedQuantity && entry.purchasedQuantity > 0
        ? String(entry.purchasedQuantity)
        : '1',
    );
    setPackageQuantity(
      entry.packageQuantity && entry.packageQuantity > 0
        ? String(entry.packageQuantity)
        : '',
    );
    setPackageUnit(entry.packageUnit ?? 'g');
    setBrand(entry.brand ?? '');
    setPurchaseLocation(entry.purchaseLocation ?? '');
    setTotalAmount(formatInputDecimal(entry.amount));
    setUnitPrice(formatInputDecimal(entry.amount / qty));
    setNotes(entry.notes ?? '');
    setFormError(null);
    setPriceVariationAlert(null);
    setIsModalOpen(true);
  };

  const handleSwitchType = (nextType: FinancialEntryType) => {
    setEntryType(nextType);
    if (!editingEntry) {
      setGranularity(nextType === 'INCOME' ? 'MONTHLY' : 'DAILY');
      setCategory(nextType === 'INCOME' ? 'Vendas do Mês' : 'Insumos');
      setUseCustomCategory(false);
    } else {
      const list = nextType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      if (!list.includes(category)) {
        setCategory(list[0]);
      }
    }
    if (nextType === 'INCOME') {
      setSelectedIngredientId('');
      setShowIngredientPicker(false);
    }
  };

  const handleSwitchGranularity = (nextGran: FinancialGranularity) => {
    setGranularity(nextGran);
    if (nextGran === 'MONTHLY') {
      const m = /^\d{4}-\d{2}-\d{2}$/.test(entryDate)
        ? entryDate.slice(0, 7)
        : entryMonthKey;
      setEntryMonthKey(m);
    } else {
      setEntryDate(defaultDateForMonth(entryMonthKey));
    }
  };

  const selectIngredientForExpense = (ing: Ingredient) => {
    setSelectedIngredientId(ing.id);
    setTitle(ing.name);
    if (ing.category === 'Embalagens') {
      setCategory('Embalagens');
      setUseCustomCategory(false);
    } else {
      setCategory('Insumos');
      setUseCustomCategory(false);
    }
    setPackageQuantity(String(ing.packageQuantity));
    setPackageUnit(ing.packageUnit);
    setBrand(ing.brand || '');
    setPurchaseLocation(ing.purchaseLocation || '');
    const qtyNum = parseDecimal(purchasedQuantity);
    const effectiveQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 1;
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setPurchasedQuantity('1');
    }
    setUnitPrice(formatInputDecimal(ing.packagePrice));
    setTotalAmount(formatInputDecimal(ing.packagePrice * effectiveQty));
    setShowIngredientPicker(false);
    setIngredientPickerSearch('');
  };

  // Bidirectional calculation handlers
  const handlePurchasedQuantityChange = (val: string) => {
    setPurchasedQuantity(val);
    const qty = parseDecimal(val);
    if (!Number.isFinite(qty) || qty <= 0) return;

    const uPrice = parseDecimal(unitPrice);
    if (Number.isFinite(uPrice) && uPrice >= 0 && unitPrice.trim() !== '') {
      setTotalAmount(formatInputDecimal(uPrice * qty));
      return;
    }

    const tot = parseDecimal(totalAmount);
    if (Number.isFinite(tot) && tot > 0 && totalAmount.trim() !== '') {
      setUnitPrice(formatInputDecimal(tot / qty));
    }
  };

  const handleUnitPriceChange = (val: string) => {
    setUnitPrice(val);
    const uPrice = parseDecimal(val);
    if (!Number.isFinite(uPrice) || uPrice < 0) return;
    const qty = parseDecimal(purchasedQuantity);
    const effectiveQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
    setTotalAmount(formatInputDecimal(uPrice * effectiveQty));
  };

  const handleTotalAmountChange = (val: string) => {
    setTotalAmount(val);
    const tot = parseDecimal(val);
    if (!Number.isFinite(tot) || tot < 0) return;
    const qty = parseDecimal(purchasedQuantity);
    const effectiveQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
    setUnitPrice(formatInputDecimal(tot / effectiveQty));
  };

  const openQuickIngredientModal = () => {
    setQuickIngName(title.trim());
    setQuickIngCategory(settings.ingredientCategories[0] || 'Outros');
    setQuickIngPkgQty(packageQuantity.trim() || '1000');
    setQuickIngPkgUnit(packageUnit);
    setQuickIngPkgPrice(unitPrice.trim() || totalAmount.trim() || '');
    setQuickIngBrand(brand.trim());
    setQuickIngLocation(purchaseLocation.trim());
    setQuickIngError(null);
    setIsQuickIngModalOpen(true);
  };

  const handleSaveQuickIngredient = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmedName = quickIngName.trim();
    const qty = parseDecimal(quickIngPkgQty);
    const price = parseDecimal(quickIngPkgPrice || '0');

    if (!trimmedName) {
      setQuickIngError('Informe o nome do insumo.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setQuickIngError('A quantidade da embalagem deve ser maior que zero.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setQuickIngError('O preço não pode ser negativo.');
      return;
    }

    setSavingQuickIng(true);
    setQuickIngError(null);
    try {
      const newId = await createIngredient(user.uid, {
        name: trimmedName,
        category: quickIngCategory,
        packageQuantity: qty,
        packageUnit: quickIngPkgUnit,
        packagePrice: price,
        brand: quickIngBrand.trim() || undefined,
        purchaseLocation: quickIngLocation.trim() || undefined,
      });

      const createdIng: Ingredient = {
        id: newId,
        userId: user.uid,
        name: trimmedName,
        category: quickIngCategory,
        packageQuantity: qty,
        packageUnit: quickIngPkgUnit,
        packagePrice: price,
        brand: quickIngBrand.trim() || undefined,
        purchaseLocation: quickIngLocation.trim() || undefined,
      };
      selectIngredientForExpense(createdIng);
      setIsQuickIngModalOpen(false);
      showToast('Insumo cadastrado e vinculado à despesa.');
    } catch (err) {
      setQuickIngError(
        err instanceof Error ? err.message : 'Erro ao cadastrar insumo.',
      );
    } finally {
      setSavingQuickIng(false);
    }
  };

  const persistEntry = async (alsoUpdateCatalog: boolean) => {
    if (!user) return;
    const trimmedTitle = title.trim();
    const finalCat = (useCustomCategory ? customCategory.trim() : category).trim() || 'Outros';
    const parsedAmount = parseDecimal(totalAmount);
    const parsedQty = parseDecimal(purchasedQuantity);
    const parsedPkgQty = parseDecimal(packageQuantity);
    const parsedUnitPrice = parseDecimal(unitPrice);

    const activeMonthKey =
      granularity === 'MONTHLY'
        ? entryMonthKey
        : entryDate.slice(0, 7);
    const activeDate =
      granularity === 'MONTHLY' ? `${activeMonthKey}-01` : entryDate;

    setSaving(true);
    setFormError(null);
    try {
      if (alsoUpdateCatalog && linkedIngredient && Number.isFinite(parsedUnitPrice) && parsedUnitPrice >= 0) {
        await updateIngredient(user.uid, linkedIngredient.id, {
          name: linkedIngredient.name,
          category: linkedIngredient.category,
          packageQuantity:
            Number.isFinite(parsedPkgQty) && parsedPkgQty > 0
              ? parsedPkgQty
              : linkedIngredient.packageQuantity,
          packageUnit: packageQuantity.trim() ? packageUnit : linkedIngredient.packageUnit,
          packagePrice: Number(parsedUnitPrice.toFixed(2)),
          brand: brand.trim() || linkedIngredient.brand,
          purchaseLocation: purchaseLocation.trim() || linkedIngredient.purchaseLocation,
        });
      }

      const payload: Omit<FinancialEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
        type: entryType,
        granularity,
        monthKey: activeMonthKey,
        entryDate: activeDate,
        title: trimmedTitle,
        category: finalCat,
        amount: Number(parsedAmount.toFixed(2)),
        notes: notes.trim() || undefined,
      };

      if (entryType === 'EXPENSE') {
        if (selectedIngredientId) {
          payload.ingredientId = selectedIngredientId;
        }
        if (Number.isFinite(parsedQty) && parsedQty > 0) {
          payload.purchasedQuantity = parsedQty;
        }
        if (Number.isFinite(parsedPkgQty) && parsedPkgQty > 0) {
          payload.packageQuantity = parsedPkgQty;
          payload.packageUnit = packageUnit;
        }
        if (brand.trim()) {
          payload.brand = brand.trim();
        }
        if (purchaseLocation.trim()) {
          payload.purchaseLocation = purchaseLocation.trim();
        }
      }

      if (editingEntry) {
        await updateFinancialEntry(user.uid, editingEntry.id, payload);
        showToast(
          alsoUpdateCatalog
            ? 'Lançamento salvo e preço do insumo atualizado!'
            : 'Lançamento atualizado.',
        );
      } else {
        await createFinancialEntry(user.uid, payload);
        showToast(
          alsoUpdateCatalog
            ? 'Lançamento salvo e preço do insumo atualizado!'
            : 'Lançamento registrado no Caixa.',
        );
      }

      // Jump month view to match saved entry so user immediately sees it
      setSelectedMonth(activeMonthKey);
      setPriceVariationAlert(null);
      setIsModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar lançamento.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitEntry = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmedTitle = title.trim();
    const parsedAmount = parseDecimal(totalAmount);

    if (!trimmedTitle) {
      setFormError('Informe a descrição do lançamento.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Informe um valor total maior que zero.');
      return;
    }
    if (granularity === 'DAILY' && !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      setFormError('Informe uma data válida.');
      return;
    }
    if (granularity === 'MONTHLY' && !/^\d{4}-\d{2}$/.test(entryMonthKey)) {
      setFormError('Informe um mês válido.');
      return;
    }

    if (entryType === 'EXPENSE' && linkedIngredient) {
      const parsedQty = parseDecimal(purchasedQuantity);
      const effectiveQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
      const computedUnitPrice =
        Number.isFinite(parseDecimal(unitPrice)) && unitPrice.trim() !== ''
          ? parseDecimal(unitPrice)
          : parsedAmount / effectiveQty;

      if (Math.abs(computedUnitPrice - linkedIngredient.packagePrice) > 0.009) {
        setPriceVariationAlert({
          ingredient: linkedIngredient,
          previousPrice: linkedIngredient.packagePrice,
          newUnitPrice: Number(computedUnitPrice.toFixed(2)),
        });
        return;
      }
    }

    await persistEntry(false);
  };

  const handleDeleteEntry = async (id: string) => {
    if (!user) return;
    await deleteFinancialEntry(user.uid, id);
    setConfirmDeleteId(null);
    showToast('Lançamento excluído.');
  };

  const parsedPurchasedQtyNum = parseDecimal(purchasedQuantity);
  const parsedPkgQtyNum = parseDecimal(packageQuantity);
  const totalPurchasedDisplay =
    entryType === 'EXPENSE' &&
    Number.isFinite(parsedPurchasedQtyNum) &&
    parsedPurchasedQtyNum > 0 &&
    Number.isFinite(parsedPkgQtyNum) &&
    parsedPkgQtyNum > 0
      ? `${formatNumber(parsedPurchasedQtyNum)} × ${formatNumber(parsedPkgQtyNum)} ${packageUnit} = ${formatNumber(
          parsedPurchasedQtyNum * parsedPkgQtyNum,
        )} ${packageUnit}`
      : null;

  const availableCategories =
    entryType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const ingredientCatalogOptions = useMemo(() => {
    const set = new Set<string>(settings.ingredientCategories);
    for (const ing of ingredients) {
      if (ing.category) set.add(ing.category);
    }
    return Array.from(set);
  }, [settings.ingredientCategories, ingredients]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            Caixa
          </h1>
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            Controle mensal de receitas, despesas fixas e compras integradas ao catálogo de insumos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openNewEntryModal('INCOME')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-[#15803D] dark:text-[#4ADE80] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Lançar receita
          </button>
          <button
            type="button"
            onClick={() => openNewEntryModal('EXPENSE')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Lançar despesa
          </button>
        </div>
      </div>

      {/* Seletor de Mês */}
      <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] whitespace-nowrap cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Mês anterior
        </button>

        <div className="flex items-center gap-3">
          <span className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            {formatMonthLabel(selectedMonth)}
          </span>
          {selectedMonth !== currentMonthKey && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonthKey)}
              className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ir para mês atual
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] whitespace-nowrap cursor-pointer"
        >
          Próximo mês
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Cards de Resumo Mensal + Barra Comparativa */}
      <div className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
            <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Receitas do mês
            </p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {formatBRL(totals.income)}
            </p>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              {totals.incomeCount}{' '}
              {totals.incomeCount === 1 ? 'lançamento' : 'lançamentos'}
            </p>
          </div>

          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
            <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Despesas do mês
            </p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] dark:text-[#F87171]">
              {formatBRL(totals.expense)}
            </p>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              {totals.expenseCount}{' '}
              {totals.expenseCount === 1 ? 'lançamento' : 'lançamentos'}
            </p>
          </div>

          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
            <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Saldo líquido
            </p>
            <p
              className={`font-mono tabular-nums text-2xl font-semibold ${
                totals.net >= 0
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {formatBRL(totals.net)}
            </p>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              {totals.income === 0 && totals.expense === 0
                ? 'Sem movimentações no período'
                : totals.net > 0
                  ? 'Resultado positivo'
                  : totals.net < 0
                    ? 'Despesas acima das receitas'
                    : 'Equilíbrio entre receitas e despesas'}
            </p>
          </div>
        </div>

        {(totals.income > 0 || totals.expense > 0) && (
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl px-5 py-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                Proporção Entradas × Saídas
              </span>
              <span className="font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                Receitas {formatNumber(Math.round(totals.incomePct))}% · Despesas{' '}
                {formatNumber(Math.round(totals.expensePct))}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#EDE4D8] dark:bg-[#2A1F1B] flex">
              {totals.incomePct > 0 && (
                <div
                  style={{ width: `${totals.incomePct}%` }}
                  className="bg-[#15803D] dark:bg-[#4ADE80] h-full transition-all"
                />
              )}
              {totals.expensePct > 0 && (
                <div
                  style={{ width: `${totals.expensePct}%` }}
                  className="bg-[#B91C1C] dark:bg-[#F87171] h-full transition-all"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controles de visualização, filtro e busca */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Modo Lista / Tabela */}
          <div className="inline-flex items-center p-1 rounded-lg bg-[#EDE4D8] dark:bg-[#2A1F1B]">
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'LIST'
                  ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                  : 'text-[#6E5A50] dark:text-[#B9A69C]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lançamentos
            </button>
            <button
              type="button"
              onClick={() => setViewMode('TABLE')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'TABLE'
                  ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                  : 'text-[#6E5A50] dark:text-[#B9A69C]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Tabela do mês
            </button>
          </div>

          {/* Filtro Todos / Receitas / Despesas (no modo Lançamentos) */}
          {viewMode === 'LIST' && (
            <div className="inline-flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Todos' },
                  { id: 'INCOME', label: 'Receitas' },
                  { id: 'EXPENSE', label: 'Despesas' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    typeFilter === f.id
                      ? 'bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14]'
                      : 'bg-[#F5EFE6] dark:bg-[#211815] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6E5A50] dark:text-[#B9A69C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar descrição, marca, local..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm text-[#2C1B14] dark:text-[#F7F1EB] placeholder:text-[#9A8579] focus:outline-none focus:border-[#B91C4A]"
          />
        </div>
      </div>

      {/* Conteúdo principal: Lista ou Tabela do mês */}
      {visibleEntries.length === 0 ? (
        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            {monthEntries.length === 0
              ? `Nenhum lançamento registrado em ${formatMonthLabel(selectedMonth)}.`
              : 'Nenhum lançamento encontrado com os filtros atuais.'}
          </p>
          {monthEntries.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openNewEntryModal('INCOME')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-sm font-medium text-[#15803D] dark:text-[#4ADE80] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Lançar receita
              </button>
              <button
                type="button"
                onClick={() => openNewEntryModal('EXPENSE')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Lançar despesa
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'LIST' ? (
        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
          {visibleEntries.map((entry) => {
            const isIncome = entry.type === 'INCOME';
            const qtySummary =
              entry.purchasedQuantity &&
              entry.packageQuantity &&
              entry.packageUnit
                ? `${formatNumber(entry.purchasedQuantity)} × ${formatNumber(
                    entry.packageQuantity,
                  )} ${entry.packageUnit} = ${formatNumber(
                    entry.purchasedQuantity * entry.packageQuantity,
                  )} ${entry.packageUnit}`
                : entry.packageQuantity && entry.packageUnit
                  ? `${formatNumber(entry.packageQuantity)} ${entry.packageUnit}`
                  : null;
            const unitCostPaid =
              entry.purchasedQuantity && entry.purchasedQuantity > 1
                ? entry.amount / entry.purchasedQuantity
                : null;

            return (
              <div
                key={entry.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                    <span
                      className={`font-medium ${
                        isIncome
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : 'text-[#B91C1C] dark:text-[#F87171]'
                      }`}
                    >
                      {isIncome ? 'Receita' : 'Despesa'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {entry.granularity === 'MONTHLY'
                        ? 'No mês'
                        : formatDateBR(entry.entryDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.category}</span>
                    {entry.brand && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.brand}</span>
                      </>
                    )}
                    {entry.purchaseLocation && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.purchaseLocation}</span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                    {entry.title}
                  </h3>

                  {(qtySummary || unitCostPaid !== null) && (
                    <p className="text-xs font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                      {qtySummary}
                      {qtySummary && unitCostPaid !== null && ' · '}
                      {unitCostPaid !== null &&
                        `${formatBRL(unitCostPaid)}/emb.`}
                    </p>
                  )}

                  {entry.notes && (
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                      {entry.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span
                    className={`font-mono tabular-nums text-base font-semibold ${
                      isIncome
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : 'text-[#B91C1C] dark:text-[#F87171]'
                    }`}
                  >
                    {isIncome ? '+' : '-'} {formatBRL(entry.amount)}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditEntryModal(entry)}
                      aria-label={`Editar ${entry.title}`}
                      className="p-2 rounded-lg hover:bg-[#F5EFE6] dark:hover:bg-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {confirmDeleteId === entry.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(entry.id)}
                          className="px-2.5 py-1 rounded bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                        >
                          Excluir
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-[#6E5A50] dark:text-[#B9A69C] cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        aria-label={`Excluir ${entry.title}`}
                        className="p-2 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Modo Tabela do Mês */
        <div className="space-y-6">
          {/* Resumo por categoria */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26]">
              <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Resumo por categoria
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E7DDD0] dark:border-[#3A2C26] text-left text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                    <th className="py-3 px-6 font-medium">Tipo</th>
                    <th className="py-3 px-4 font-medium">Categoria</th>
                    <th className="py-3 px-4 font-medium text-right">Qtd.</th>
                    <th className="py-3 px-4 font-medium text-right">% do grupo</th>
                    <th className="py-3 px-6 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                  {categorySummary.map((row) => {
                    const groupTotal =
                      row.type === 'INCOME' ? totals.income : totals.expense;
                    const pct = groupTotal > 0 ? (row.total / groupTotal) * 100 : 0;
                    return (
                      <tr key={`${row.type}-${row.category}`}>
                        <td className="py-3 px-6 text-xs font-medium">
                          <span
                            className={
                              row.type === 'INCOME'
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : 'text-[#B91C1C] dark:text-[#F87171]'
                            }
                          >
                            {row.type === 'INCOME' ? 'Receita' : 'Despesa'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                          {row.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                          {row.count}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                          {formatNumber(Math.round(pct))}%
                        </td>
                        <td
                          className={`py-3 px-6 text-right font-mono tabular-nums font-semibold ${
                            row.type === 'INCOME'
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }`}
                        >
                          {formatBRL(row.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Tabela detalhada do período */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26]">
              <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Lançamentos detalhados do período
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E7DDD0] dark:border-[#3A2C26] text-left text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                    <th className="py-3 px-6 font-medium">Data / Período</th>
                    <th className="py-3 px-4 font-medium">Descrição</th>
                    <th className="py-3 px-4 font-medium">Categoria</th>
                    <th className="py-3 px-4 font-medium text-right">Valor</th>
                    <th className="py-3 px-6 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                  {visibleEntries.map((entry) => {
                    const isIncome = entry.type === 'INCOME';
                    const details: string[] = [];
                    if (
                      entry.purchasedQuantity &&
                      entry.packageQuantity &&
                      entry.packageUnit
                    ) {
                      details.push(
                        `${formatNumber(entry.purchasedQuantity)} × ${formatNumber(
                          entry.packageQuantity,
                        )} ${entry.packageUnit} = ${formatNumber(
                          entry.purchasedQuantity * entry.packageQuantity,
                        )} ${entry.packageUnit}`,
                      );
                    }
                    if (entry.brand) details.push(entry.brand);
                    if (entry.purchaseLocation) details.push(entry.purchaseLocation);

                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
                      >
                        <td className="py-3 px-6 whitespace-nowrap text-xs font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                          {entry.granularity === 'MONTHLY'
                            ? 'Mensal'
                            : formatDateBR(entry.entryDate)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                            {entry.title}
                          </div>
                          {details.length > 0 && (
                            <div className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                              {details.join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6E5A50] dark:text-[#B9A69C] whitespace-nowrap">
                          {entry.category}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                            isIncome
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }`}
                        >
                          {isIncome ? '+' : '-'} {formatBRL(entry.amount)}
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditEntryModal(entry)}
                              aria-label={`Editar ${entry.title}`}
                              className="p-1.5 rounded-lg hover:bg-[#F5EFE6] dark:hover:bg-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteEntry(entry.id)}
                              aria-label={`Excluir ${entry.title}`}
                              className="p-1.5 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal Criar / Editar Lançamento */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashier-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs overflow-y-auto"
        >
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl w-full max-w-xl my-auto overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between">
              <h2
                id="cashier-modal-title"
                className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]"
              >
                {editingEntry
                  ? 'Editar lançamento'
                  : entryType === 'INCOME'
                    ? 'Nova receita no Caixa'
                    : 'Nova despesa no Caixa'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fechar janela"
                className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmitEntry(e)}
              className="p-6 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {formError && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1616] border border-[#FECACA] dark:border-[#5C2626] text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                  {formError}
                </div>
              )}

              {/* Tipo e Frequência */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Tipo de lançamento
                  </label>
                  <div className="grid grid-cols-2 p-1 rounded-lg bg-[#F5EFE6] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] gap-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchType('EXPENSE')}
                      className={`py-2 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        entryType === 'EXPENSE'
                          ? 'bg-[#B91C4A] text-white'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Despesa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchType('INCOME')}
                      className={`py-2 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        entryType === 'INCOME'
                          ? 'bg-[#15803D] text-white'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Receita
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Lançamento
                  </label>
                  <div className="grid grid-cols-2 p-1 rounded-lg bg-[#F5EFE6] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] gap-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchGranularity('DAILY')}
                      className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        granularity === 'DAILY'
                          ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Dia a dia
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchGranularity('MONTHLY')}
                      className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        granularity === 'MONTHLY'
                          ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      No mês
                    </button>
                  </div>
                </div>
              </div>

              {/* Data ou Mês */}
              <div className="grid sm:grid-cols-2 gap-3">
                {granularity === 'DAILY' ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Data do lançamento
                    </label>
                    <input
                      type="date"
                      required
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono focus:outline-none focus:border-[#B91C4A]"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Mês de referência
                    </label>
                    <input
                      type="month"
                      required
                      value={entryMonthKey}
                      onChange={(e) => setEntryMonthKey(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono focus:outline-none focus:border-[#B91C4A]"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Categoria
                    </label>
                    <button
                      type="button"
                      onClick={() => setUseCustomCategory((v) => !v)}
                      className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer"
                    >
                      {useCustomCategory ? 'Sugestões' : '+ Outra'}
                    </button>
                  </div>
                  {useCustomCategory ? (
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Nome da categoria"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                    />
                  ) : (
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                    >
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Descrição + Seletor / Cadastro de Insumos (para Despesa) */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Descrição
                  </label>
                  {entryType === 'EXPENSE' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowIngredientPicker((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <Package className="w-3.5 h-3.5" />
                        {showIngredientPicker ? 'Fechar insumos' : 'Insumos'}
                      </button>
                      <span aria-hidden="true" className="text-xs text-[#C7B8A5]">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={openQuickIngredientModal}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Inserir insumo
                      </button>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    entryType === 'INCOME'
                      ? 'Ex.: Encomendas da semana ou Vendas do mês'
                      : 'Ex.: Leite condensado, Chocolate em pó, Conta de luz...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />

                {/* Sugestões automáticas enquanto digita na descrição */}
                {titleSuggestions.length > 0 && (
                  <div className="rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#FBF8F3] dark:bg-[#16100E] divide-y divide-[#E7DDD0] dark:divide-[#3A2C26] overflow-hidden">
                    {titleSuggestions.map((ing) => (
                      <button
                        key={ing.id}
                        type="button"
                        onClick={() => selectIngredientForExpense(ing)}
                        className="w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-xs cursor-pointer"
                      >
                        <span className="truncate font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                          {ing.name}
                          {ing.brand && ` · ${ing.brand}`}
                        </span>
                        <span className="font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C] shrink-0">
                          {formatNumber(ing.packageQuantity)} {ing.packageUnit} ·{' '}
                          {formatBRL(ing.packagePrice)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Picker de insumos cadastrados */}
                {entryType === 'EXPENSE' && showIngredientPicker && (
                  <div className="p-3 rounded-xl border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#FBF8F3] dark:bg-[#16100E] space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#6E5A50] dark:text-[#B9A69C] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={ingredientPickerSearch}
                        onChange={(e) => setIngredientPickerSearch(e.target.value)}
                        placeholder="Filtrar insumos cadastrados..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                      {pickerIngredients.length === 0 ? (
                        <div className="py-3 text-center space-y-2">
                          <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                            Nenhum insumo encontrado no catálogo.
                          </p>
                          <button
                            type="button"
                            onClick={openQuickIngredientModal}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#B91C4A] text-white text-xs font-medium cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Cadastrar novo insumo
                          </button>
                        </div>
                      ) : (
                        pickerIngredients.map((ing) => (
                          <button
                            key={ing.id}
                            type="button"
                            onClick={() => selectIngredientForExpense(ing)}
                            className="w-full py-2 px-1 text-left flex items-center justify-between gap-2 hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] rounded text-xs cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                                {ing.name}
                              </p>
                              <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C] truncate">
                                {ing.category}
                                {ing.brand && ` · ${ing.brand}`}
                                {ing.purchaseLocation && ` · ${ing.purchaseLocation}`}
                              </p>
                            </div>
                            <span className="font-mono tabular-nums text-[#2C1B14] dark:text-[#F7F1EB] shrink-0">
                              {formatNumber(ing.packageQuantity)} {ing.packageUnit} ·{' '}
                              {formatBRL(ing.packagePrice)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Indicação de insumo vinculado */}
                {entryType === 'EXPENSE' && linkedIngredient && (
                  <div className="px-3 py-2 rounded-lg bg-[#F5EFE6] dark:bg-[#2A1F1B] border border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                      Vinculado a <strong>{linkedIngredient.name}</strong> (catálogo:{' '}
                      <span className="font-mono tabular-nums">
                        {formatBRL(linkedIngredient.packagePrice)}
                      </span>
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIngredientId('')}
                      className="text-[#B91C4A] dark:text-[#E14B75] font-medium hover:underline shrink-0 cursor-pointer"
                    >
                      Desvincular
                    </button>
                  </div>
                )}
              </div>

              {/* Campos detalhados de compra (Despesa) vs valor simples (Receita) */}
              {entryType === 'EXPENSE' ? (
                <div className="space-y-3 pt-1 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] whitespace-nowrap">
                        Qtd. comprada
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={purchasedQuantity}
                        onChange={(e) => handlePurchasedQuantityChange(e.target.value)}
                        placeholder="1"
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] whitespace-nowrap">
                        Tam. embalagem
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={packageQuantity}
                        onChange={(e) => setPackageQuantity(e.target.value)}
                        placeholder="Ex.: 395"
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Unidade
                      </label>
                      <select
                        value={packageUnit}
                        onChange={(e) =>
                          setPackageUnit(e.target.value as MeasurementUnit)
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                      >
                        {UNITS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.value}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {totalPurchasedDisplay && (
                    <p className="text-xs font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                      Total comprado: <strong className="text-[#2C1B14] dark:text-[#F7F1EB]">{totalPurchasedDisplay}</strong>
                    </p>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Marca (opcional)
                      </label>
                      <input
                        type="text"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="Ex.: Nestlé, Italac"
                        className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Onde foi comprado (opcional)
                      </label>
                      <input
                        type="text"
                        value={purchaseLocation}
                        onChange={(e) => setPurchaseLocation(e.target.value)}
                        placeholder="Ex.: Atacadão, Assaí"
                        className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Preço un. / embalagem (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={unitPrice}
                        onChange={(e) => handleUnitPriceChange(e.target.value)}
                        placeholder="0,00"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Total pago (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={totalAmount}
                        onChange={(e) => handleTotalAmountChange(e.target.value)}
                        placeholder="0,00"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums font-semibold focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Valor da receita (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="0,00"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums font-semibold focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Forma de pagamento, fornecedor, detalhes do pedido..."
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-medium text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {saving
                    ? 'Salvando...'
                    : editingEntry
                      ? 'Salvar alterações'
                      : 'Salvar lançamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sub-modal Inserir Insumo sem sair do Caixa */}
      {isQuickIngModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-ingredient-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between">
              <h3
                id="quick-ingredient-title"
                className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]"
              >
                Inserir novo insumo no catálogo
              </h3>
              <button
                type="button"
                onClick={() => setIsQuickIngModalOpen(false)}
                aria-label="Fechar janela"
                className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveQuickIngredient(e)}
              className="p-6 space-y-4"
            >
              {quickIngError && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1616] border border-[#FECACA] dark:border-[#5C2626] text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                  {quickIngError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Nome do insumo
                </label>
                <input
                  type="text"
                  required
                  value={quickIngName}
                  onChange={(e) => setQuickIngName(e.target.value)}
                  placeholder="Ex.: Leite condensado integral"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Categoria
                </label>
                <select
                  value={quickIngCategory}
                  onChange={(e) => setQuickIngCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                >
                  {ingredientCatalogOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Qtd. da embalagem
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    value={quickIngPkgQty}
                    onChange={(e) => setQuickIngPkgQty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Unidade
                  </label>
                  <select
                    value={quickIngPkgUnit}
                    onChange={(e) =>
                      setQuickIngPkgUnit(e.target.value as MeasurementUnit)
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  >
                    {UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Marca (opcional)
                  </label>
                  <input
                    type="text"
                    value={quickIngBrand}
                    onChange={(e) => setQuickIngBrand(e.target.value)}
                    placeholder="Ex.: Nestlé"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Onde foi comprado (opcional)
                  </label>
                  <input
                    type="text"
                    value={quickIngLocation}
                    onChange={(e) => setQuickIngLocation(e.target.value)}
                    placeholder="Ex.: Atacadão"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Preço pago por embalagem (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={quickIngPkgPrice}
                  onChange={(e) => setQuickIngPkgPrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsQuickIngModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-medium text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingQuickIng}
                  className="px-5 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {savingQuickIng ? 'Salvando...' : 'Salvar e vincular'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Diálogo de confirmação de variação de preço no insumo */}
      {priceVariationAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="price-variation-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl w-full max-w-md overflow-hidden p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FEF3C7] dark:bg-[#3A2812] text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3
                  id="price-variation-title"
                  className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]"
                >
                  Atualizar preço do insumo?
                </h3>
                <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                  O insumo <strong className="text-[#2C1B14] dark:text-[#F7F1EB]">{priceVariationAlert.ingredient.name}</strong>{' '}
                  estava cadastrado por{' '}
                  <strong className="font-mono tabular-nums text-[#2C1B14] dark:text-[#F7F1EB]">
                    {formatBRL(priceVariationAlert.previousPrice)}
                  </strong>{' '}
                  por embalagem e agora você informou{' '}
                  <strong className="font-mono tabular-nums text-[#B91C4A] dark:text-[#E14B75]">
                    {formatBRL(priceVariationAlert.newUnitPrice)}
                  </strong>
                  .
                </p>
                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                  Atualizar o catálogo recalcula automaticamente o custo das suas receitas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPriceVariationAlert(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistEntry(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
              >
                Salvar só no Caixa
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistEntry(true)}
                className="px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Atualizar catálogo e salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
