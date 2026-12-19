import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  createIngredient,
  deleteIngredient,
  saveBusinessSettings,
  updateIngredient,
} from '../lib/firestoreService';
import {
  formatBRL,
  formatNumber,
  getIngredientReferenceCosts,
} from '../lib/pricing';
import { isLowStock, StockPanel } from './StockPanel';
import { StockMovementModal } from './StockMovementModal';
import type {
  Ingredient,
  MeasurementUnit,
  StockMovementType,
} from '../types/models';

const UNITS: { value: MeasurementUnit; label: string }[] = [
  { value: 'g', label: 'Gramas (g)' },
  { value: 'kg', label: 'Quilos (kg)' },
  { value: 'ml', label: 'Mililitros (ml)' },
  { value: 'L', label: 'Litros (L)' },
  { value: 'un', label: 'Unidade (un)' },
];

export function IngredientsView() {
  const {
    user,
    settings,
    settingsExists,
    ingredients,
    recipeItems,
    showToast,
  } = useApp();

  const [activeSubView, setActiveSubView] = useState<'catalog' | 'stock'>('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockModalType, setStockModalType] = useState<StockMovementType>('IN');
  const [stockModalIngredient, setStockModalIngredient] = useState<Ingredient | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(
    settings.ingredientCategories[0] || 'Outros',
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [packageQuantity, setPackageQuantity] = useState('1000');
  const [packageUnit, setPackageUnit] = useState<MeasurementUnit>('g');
  const [packagePrice, setPackagePrice] = useState('0');
  const [brand, setBrand] = useState('');
  const [purchaseLocation, setPurchaseLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(settings.ingredientCategories);
    for (const ing of ingredients) {
      if (ing.category) set.add(ing.category);
    }
    return Array.from(set);
  }, [settings.ingredientCategories, ingredients]);

  const filteredIngredients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ingredients.filter((ing) => {
      const matchesCat =
        selectedCategory === 'ALL' || ing.category === selectedCategory;
      const matchesSearch =
        !q ||
        ing.name.toLowerCase().includes(q) ||
        ing.category.toLowerCase().includes(q) ||
        (ing.brand ?? '').toLowerCase().includes(q) ||
        (ing.purchaseLocation ?? '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [ingredients, selectedCategory, searchTerm]);

  const openNewModal = () => {
    setEditingIngredient(null);
    setName('');
    setCategory(categories[0] || 'Outros');
    setNewCategoryName('');
    setShowNewCategoryInput(false);
    setPackageQuantity('1000');
    setPackageUnit('g');
    setPackagePrice('');
    setBrand('');
    setPurchaseLocation('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (ing: Ingredient) => {
    setEditingIngredient(ing);
    setName(ing.name);
    setCategory(ing.category || categories[0] || 'Outros');
    setNewCategoryName('');
    setShowNewCategoryInput(false);
    setPackageQuantity(String(ing.packageQuantity));
    setPackageUnit(ing.packageUnit);
    setPackagePrice(String(ing.packagePrice));
    setBrand(ing.brand || '');
    setPurchaseLocation(ing.purchaseLocation || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const previewRefCosts = useMemo(() => {
    const qty = Number(packageQuantity.replace(',', '.'));
    const price = Number(packagePrice.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
      return null;
    }
    return getIngredientReferenceCosts({
      id: 'preview',
      userId: user?.uid || '',
      name: name || 'Preview',
      category,
      packageQuantity: qty,
      packageUnit,
      packagePrice: price,
    });
  }, [packageQuantity, packageUnit, packagePrice, user?.uid, name, category]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmedName = name.trim();
    const qty = Number(packageQuantity.replace(',', '.'));
    const price = Number(packagePrice.replace(',', '.'));

    if (!trimmedName) {
      setFormError('Informe o nome do insumo.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('A quantidade da embalagem deve ser maior que zero.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setFormError('O preço da embalagem não pode ser negativo.');
      return;
    }

    let finalCategory = category;
    if (showNewCategoryInput && newCategoryName.trim()) {
      finalCategory = newCategoryName.trim();
      if (!settings.ingredientCategories.includes(finalCategory)) {
        await saveBusinessSettings(
          user.uid,
          {
            ...settings,
            ingredientCategories: [...settings.ingredientCategories, finalCategory],
          },
          settingsExists,
        );
      }
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingIngredient) {
        await updateIngredient(user.uid, editingIngredient.id, {
          name: trimmedName,
          category: finalCategory,
          packageQuantity: qty,
          packageUnit,
          packagePrice: price,
          brand: brand.trim() || undefined,
          purchaseLocation: purchaseLocation.trim() || undefined,
        });
        showToast('Insumo atualizado.');
      } else {
        await createIngredient(user.uid, {
          name: trimmedName,
          category: finalCategory,
          packageQuantity: qty,
          packageUnit,
          packagePrice: price,
          brand: brand.trim() || undefined,
          purchaseLocation: purchaseLocation.trim() || undefined,
        });
        showToast('Insumo cadastrado.');
      }
      setIsModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar insumo.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    await deleteIngredient(user.uid, id);
    setConfirmDeleteId(null);
    showToast('Insumo excluído.');
  };

  const usageCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of recipeItems) {
      if (item.itemType === 'INGREDIENT' && item.ingredientId) {
        map.set(item.ingredientId, (map.get(item.ingredientId) || 0) + 1);
      }
    }
    return map;
  }, [recipeItems]);

  const lowStockCount = useMemo(
    () => ingredients.filter(isLowStock).length,
    [ingredients],
  );

  const openStockMovementModal = (
    type: StockMovementType,
    ingredient: Ingredient | null,
  ) => {
    setStockModalType(type);
    setStockModalIngredient(ingredient);
    setStockModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            Insumos e Embalagens
          </h1>
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            {activeSubView === 'catalog'
              ? 'Cadastre o preço pago por embalagem para calcular automaticamente por kg, 100g, L, 100ml ou unidade.'
              : 'Controle entradas, baixas e alertas de estoque mínimo com leitura por foto ou lançamento manual.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F5EFE6] dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26]">
            <button
              type="button"
              onClick={() => setActiveSubView('catalog')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeSubView === 'catalog'
                  ? 'bg-white dark:bg-[#3A2C26] text-[#2C1B14] dark:text-[#F7F1EB]'
                  : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
              }`}
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => setActiveSubView('stock')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeSubView === 'stock'
                  ? 'bg-white dark:bg-[#3A2C26] text-[#2C1B14] dark:text-[#F7F1EB]'
                  : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
              }`}
            >
              Estoque
              {lowStockCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  ({lowStockCount})
                </span>
              )}
            </button>
          </div>

          {activeSubView === 'catalog' && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo insumo
            </button>
          )}
        </div>
      </div>

      {activeSubView === 'stock' ? (
        <StockPanel onOpenMovementModal={openStockMovementModal} />
      ) : (
        <>
          {/* Busca e Filtros */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#6E5A50] dark:text-[#B9A69C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar insumo, marca, local ou categoria..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm text-[#2C1B14] dark:text-[#F7F1EB] placeholder:text-[#9A8579] focus:outline-none focus:border-[#B91C4A] dark:focus:border-[#E14B75]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14]'
                : 'bg-[#F5EFE6] dark:bg-[#211815] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
            }`}
          >
            Todos ({ingredients.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14]'
                  : 'bg-[#F5EFE6] dark:bg-[#211815] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela de Insumos */}
      <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
        {filteredIngredients.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
              {ingredients.length === 0
                ? 'Você ainda não cadastrou nenhum insumo.'
                : 'Nenhum insumo encontrado com os filtros atuais.'}
            </p>
            {ingredients.length === 0 && (
              <button
                type="button"
                onClick={openNewModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeiro insumo
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E7DDD0] dark:border-[#3A2C26] text-left text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                  <th className="py-3.5 px-6 font-medium">Insumo</th>
                  <th className="py-3.5 px-4 font-medium">Embalagem</th>
                  <th className="py-3.5 px-4 font-medium text-right">Preço pago</th>
                  <th className="py-3.5 px-4 font-medium text-right">Custo de referência</th>
                  <th className="py-3.5 px-6 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                {filteredIngredients.map((ing) => {
                  const ref = getIngredientReferenceCosts(ing);
                  const usedInCount = usageCountMap.get(ing.id) || 0;
                  return (
                    <tr
                      key={ing.id}
                      className="hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                          {ing.name}
                        </div>
                        <div className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                          {ing.category}
                          {ing.brand && ` · ${ing.brand}`}
                          {ing.purchaseLocation && ` · ${ing.purchaseLocation}`}
                          {usedInCount > 0 &&
                            ` · Usado em ${usedInCount} ${usedInCount === 1 ? 'receita' : 'receitas'}`}
                          {(ing.stockQuantity ?? 0) > 0 && (
                            <>
                              {' · '}
                              <span
                                className={
                                  isLowStock(ing)
                                    ? 'font-medium text-[#B45309] dark:text-[#FBBF24]'
                                    : 'font-medium text-[#15803D] dark:text-[#4ADE80]'
                                }
                              >
                                Estoque: {formatNumber(ing.stockQuantity ?? 0)}{' '}
                                {ing.packageUnit}
                                {isLowStock(ing) ? ' (baixo)' : ''}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#2C1B14] dark:text-[#F7F1EB]">
                        {formatNumber(ing.packageQuantity)} {ing.packageUnit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#2C1B14] dark:text-[#F7F1EB]">
                        {formatBRL(ing.packagePrice)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-mono tabular-nums font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                          {formatBRL(ref.primaryValue)}{' '}
                          <span className="font-sans text-xs font-normal text-[#6E5A50] dark:text-[#B9A69C]">
                            {ref.primaryLabel}
                          </span>
                        </div>
                        {ref.secondaryLabel && ref.secondaryValue !== null && (
                          <div className="font-mono tabular-nums text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                            {formatBRL(ref.secondaryValue)} {ref.secondaryLabel}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(ing)}
                            aria-label={`Editar ${ing.name}`}
                            className="p-2 rounded-lg hover:bg-[#F5EFE6] dark:hover:bg-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          {confirmDeleteId === ing.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDelete(ing.id)}
                                className="px-2.5 py-1 rounded bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                              >
                                Excluir
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded text-xs text-[#6E5A50] dark:text-[#B9A69C] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ing.id)}
                              aria-label={`Excluir ${ing.name}`}
                              className="p-2 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}

      {/* Modal Criar / Editar Insumo */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ingredient-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between">
              <h2
                id="ingredient-modal-title"
                className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]"
              >
                {editingIngredient ? 'Editar insumo' : 'Novo insumo'}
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

            <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1616] border border-[#FECACA] dark:border-[#5C2626] text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Nome do insumo
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Chocolate meio amargo 50% cacau"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Categoria
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCategoryInput((v) => !v)}
                    className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer"
                  >
                    {showNewCategoryInput ? 'Usar existente' : '+ Nova categoria'}
                  </button>
                </div>

                {showNewCategoryInput ? (
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nome da nova categoria"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  />
                ) : (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Quantidade na embalagem
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    value={packageQuantity}
                    onChange={(e) => setPackageQuantity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Unidade da embalagem
                  </label>
                  <select
                    value={packageUnit}
                    onChange={(e) =>
                      setPackageUnit(e.target.value as MeasurementUnit)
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
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Ex.: Nestlé, Piracanjuba"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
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
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Preço pago na embalagem (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={packagePrice}
                  onChange={(e) => setPackagePrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              {previewRefCosts && (
                <div className="p-3.5 rounded-lg bg-[#F5EFE6] dark:bg-[#2A1F1B] border border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between text-xs">
                  <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                    Custo calculado:
                  </span>
                  <div className="text-right font-mono tabular-nums font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                    <span>
                      {formatBRL(previewRefCosts.primaryValue)}{' '}
                      {previewRefCosts.primaryLabel}
                    </span>
                    {previewRefCosts.secondaryLabel &&
                      previewRefCosts.secondaryValue !== null && (
                        <span className="text-[#6E5A50] dark:text-[#B9A69C] ml-2">
                          ({formatBRL(previewRefCosts.secondaryValue)}{' '}
                          {previewRefCosts.secondaryLabel})
                        </span>
                      )}
                  </div>
                </div>
              )}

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
                  {saving ? 'Salvando...' : 'Salvar insumo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <StockMovementModal
        isOpen={stockModalOpen}
        initialType={stockModalType}
        initialIngredient={stockModalIngredient}
        onClose={() => setStockModalOpen(false)}
      />
    </div>
  );
}
