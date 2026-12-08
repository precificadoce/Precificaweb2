import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Copy, Flame, Plus, Save, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getSafeRecipePhotoSrc } from '../lib/recipeImage';
import { RecipePhoto } from './RecipePhoto';
import {
  addRecipeItem,
  createRecipe,
  deleteRecipeAndItems,
  deleteRecipeItem,
  duplicateRecipe,
  saveBusinessSettings,
  updateRecipe,
  updateRecipeItem,
} from '../lib/firestoreService';
import {
  calculateFullGasBreakdown,
  calculateIngredientItemCost,
  calculateRecipeCostBreakdown,
  calculateRecipeItemCost,
  convertQuantity,
  CYLINDER_LABELS,
  formatBRL,
  formatNumber,
  getCompatibleUnits,
  STOVE_CONSUMPTION_PRESETS,
  wouldCreateCycle,
} from '../lib/pricing';
import type {
  BusinessSettings,
  GasCylinderType,
  GasEquipmentMode,
  MeasurementUnit,
  Recipe,
  RecipeItem,
  RecipeItemType,
} from '../types/models';

const ALL_UNITS: MeasurementUnit[] = ['g', 'kg', 'ml', 'L', 'un'];

export function RecipeDetailView({
  recipeId,
  onBack,
}: {
  recipeId: string;
  onBack: () => void;
}) {
  const {
    user,
    settings,
    settingsExists,
    recipes,
    recipeItems,
    ingredients,
    setSelectedRecipeId,
    showToast,
  } = useApp();

  const isNew = recipeId === '__NEW__';
  const existingRecipe = useMemo(
    () => (isNew ? null : recipes.find((r) => r.id === recipeId) ?? null),
    [isNew, recipes, recipeId],
  );

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState(
    settings.productCategories[0] || 'Bolos',
  );
  const [newCategory, setNewCategory] = useState('');
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [yieldQuantity, setYieldQuantity] = useState('1');
  const [yieldUnit, setYieldUnit] = useState('un');
  const [prepTimeMinutes, setPrepTimeMinutes] = useState('30');
  const [gasEquipment, setGasEquipment] = useState<GasEquipmentMode>('OVEN');
  const [ovenMinutes, setOvenMinutes] = useState('0');
  const [ovenTempCelsius, setOvenTempCelsius] = useState(
    String(settings.defaultOvenTempCelsius || 180),
  );
  const [customOvenTemp, setCustomOvenTemp] = useState(false);
  const [stoveMinutes, setStoveMinutes] = useState('0');
  const [stoveGramsPer30Min, setStoveGramsPer30Min] = useState('100');
  const [customStoveGrams, setCustomStoveGrams] = useState(false);

  const [cylinderTypeDraft, setCylinderTypeDraft] = useState<GasCylinderType>(
    settings.gasCylinderType,
  );
  const [cylinderPriceDraft, setCylinderPriceDraft] = useState(
    String(settings.gasCylinderPrice),
  );
  const [showCylinderPicker, setShowCylinderPicker] = useState(false);

  const [packagingCost, setPackagingCost] = useState('0');
  const [wastePercent, setWastePercent] = useState('5');
  const [overheadPercent, setOverheadPercent] = useState(
    String(settings.defaultOverheadPercent),
  );
  const [profitMarkupPercent, setProfitMarkupPercent] = useState(
    String(settings.defaultProfitMarkupPercent),
  );
  const [cardFeePercent, setCardFeePercent] = useState(
    String(settings.defaultCardFeePercent),
  );
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const safePhotoSrc = useMemo(
    () => getSafeRecipePhotoSrc(existingRecipe?.photoPath),
    [existingRecipe?.photoPath],
  );

  useEffect(() => {
    setCylinderTypeDraft(settings.gasCylinderType);
    setCylinderPriceDraft(String(settings.gasCylinderPrice));
  }, [settings.gasCylinderType, settings.gasCylinderPrice]);

  // Sync form when existingRecipe loads/changes
  useEffect(() => {
    if (existingRecipe) {
      setName(existingRecipe.name);
      setCategory(existingRecipe.category || settings.productCategories[0] || 'Bolos');
      setYieldQuantity(String(existingRecipe.yieldQuantity));
      setYieldUnit(existingRecipe.yieldUnit || 'un');
      setPrepTimeMinutes(String(existingRecipe.prepTimeMinutes));

      const eq: GasEquipmentMode = existingRecipe.gasEquipment ?? 'OVEN';
      const ovMin = existingRecipe.ovenMinutes ?? existingRecipe.gasMinutes ?? 0;
      const stMin = existingRecipe.stoveMinutes ?? 0;
      const stGrams = existingRecipe.stoveGramsPer30Min ?? 100;

      setGasEquipment(eq);
      setOvenMinutes(String(ovMin));
      setOvenTempCelsius(String(existingRecipe.ovenTempCelsius || 180));
      setCustomOvenTemp((existingRecipe.ovenTempCelsius || 180) !== 180);
      setStoveMinutes(String(stMin));
      setStoveGramsPer30Min(String(stGrams));
      setCustomStoveGrams(
        !STOVE_CONSUMPTION_PRESETS.some((p) => p.gramsPer30Min === stGrams),
      );

      setPackagingCost(String(existingRecipe.packagingCost));
      setWastePercent(String(existingRecipe.wastePercent));
      setOverheadPercent(String(existingRecipe.overheadPercent));
      setProfitMarkupPercent(String(existingRecipe.profitMarkupPercent));
      setCardFeePercent(String(existingRecipe.cardFeePercent));
      setNotes(existingRecipe.notes || '');
    } else if (isNew) {
      setName('');
      setCategory(settings.productCategories[0] || 'Bolos');
      setYieldQuantity('1');
      setYieldUnit('un');
      setPrepTimeMinutes('30');
      setGasEquipment('OVEN');
      setOvenMinutes('0');
      const defTemp = settings.defaultOvenTempCelsius || 180;
      setOvenTempCelsius(String(defTemp));
      setCustomOvenTemp(defTemp !== 180);
      setStoveMinutes('0');
      setStoveGramsPer30Min('100');
      setCustomStoveGrams(false);
      setPackagingCost('0');
      setWastePercent('5');
      setOverheadPercent(String(settings.defaultOverheadPercent));
      setProfitMarkupPercent(String(settings.defaultProfitMarkupPercent));
      setCardFeePercent(String(settings.defaultCardFeePercent));
      setNotes('');
    }
  }, [existingRecipe, isNew, settings]);

  // Add item form state
  const [newItemType, setNewItemType] = useState<RecipeItemType>('INGREDIENT');
  const [selectedIngredientId, setSelectedIngredientId] = useState('');
  const [selectedSubRecipeId, setSelectedSubRecipeId] = useState('');
  const [itemQuantity, setItemQuantity] = useState('100');
  const [itemUnit, setItemUnit] = useState<MeasurementUnit>('g');
  const [itemGasMinutes, setItemGasMinutes] = useState('0');
  const [addingItem, setAddingItem] = useState(false);

  const currentItems = useMemo(
    () => (isNew ? [] : recipeItems.filter((it) => it.recipeId === recipeId)),
    [isNew, recipeItems, recipeId],
  );

  const availableSubRecipes = useMemo(() => {
    if (isNew) return recipes;
    return recipes.filter(
      (r) => r.id !== recipeId && !wouldCreateCycle(recipeId, r.id, recipeItems),
    );
  }, [isNew, recipes, recipeId, recipeItems]);

  useEffect(() => {
    if (newItemType === 'INGREDIENT' && !selectedIngredientId && ingredients.length > 0) {
      setSelectedIngredientId(ingredients[0].id);
      setItemUnit(ingredients[0].packageUnit);
    }
    if (newItemType === 'PRODUCT' && !selectedSubRecipeId && availableSubRecipes.length > 0) {
      setSelectedSubRecipeId(availableSubRecipes[0].id);
      const compat = getCompatibleUnits(availableSubRecipes[0].yieldUnit);
      setItemUnit(compat[0]);
    }
  }, [
    newItemType,
    ingredients,
    availableSubRecipes,
    selectedIngredientId,
    selectedSubRecipeId,
  ]);

  const categories = useMemo(() => {
    const set = new Set<string>(settings.productCategories);
    if (category) set.add(category);
    return Array.from(set);
  }, [settings.productCategories, category]);

  const effectiveSettings: BusinessSettings = useMemo(
    () => ({
      ...settings,
      gasCylinderType: cylinderTypeDraft,
      gasCylinderPrice: Math.max(0, Number(cylinderPriceDraft) || 0),
    }),
    [settings, cylinderTypeDraft, cylinderPriceDraft],
  );

  const extraItemsGasMinutes = useMemo(
    () => currentItems.reduce((acc, it) => acc + Math.max(0, it.gasMinutes || 0), 0),
    [currentItems],
  );

  const parsedOvenTemp = Math.max(
    100,
    Math.min(320, Math.round(Number(ovenTempCelsius) || 180)),
  );
  const parsedOvenMinutes = Math.max(0, Math.round(Number(ovenMinutes) || 0));
  const parsedStoveMinutes = Math.max(0, Math.round(Number(stoveMinutes) || 0));
  const parsedStoveGrams = Math.max(
    30,
    Math.min(400, Number(stoveGramsPer30Min) || 100),
  );

  const gasBreakdown = useMemo(
    () =>
      calculateFullGasBreakdown(effectiveSettings, {
        gasEquipment,
        ovenMinutes: parsedOvenMinutes,
        ovenTempCelsius: parsedOvenTemp,
        stoveMinutes: parsedStoveMinutes,
        stoveGramsPer30Min: parsedStoveGrams,
        extraItemsGasMinutes,
      }),
    [
      effectiveSettings,
      gasEquipment,
      parsedOvenMinutes,
      parsedOvenTemp,
      parsedStoveMinutes,
      parsedStoveGrams,
      extraItemsGasMinutes,
    ],
  );

  const draftRecipe: Recipe = useMemo(
    () => ({
      id: isNew ? '__DRAFT__' : recipeId,
      userId: user?.uid || '',
      name: name || 'Nova receita',
      category,
      yieldQuantity: Math.max(1, Math.min(100000, Number(yieldQuantity) || 1)),
      yieldUnit: yieldUnit || 'un',
      prepTimeMinutes: Math.max(0, Math.round(Number(prepTimeMinutes) || 0)),
      gasMinutes: gasBreakdown.equivalentGasMinutes,
      ovenTempCelsius: parsedOvenTemp,
      packagingCost: Math.max(0, Number(packagingCost) || 0),
      wastePercent: Math.max(0, Math.min(100, Number(wastePercent) || 0)),
      overheadPercent: Math.max(0, Math.min(200, Number(overheadPercent) || 0)),
      profitMarkupPercent: Math.max(
        0,
        Math.min(500, Number(profitMarkupPercent) || 0),
      ),
      cardFeePercent: Math.max(0, Math.min(50, Number(cardFeePercent) || 0)),
      notes,
      photoPath: existingRecipe?.photoPath,
      gasEquipment,
      ovenMinutes: parsedOvenMinutes,
      stoveMinutes: parsedStoveMinutes,
      stoveGramsPer30Min: parsedStoveGrams,
    }),
    [
      isNew,
      recipeId,
      user?.uid,
      name,
      category,
      yieldQuantity,
      yieldUnit,
      prepTimeMinutes,
      gasBreakdown.equivalentGasMinutes,
      parsedOvenTemp,
      packagingCost,
      wastePercent,
      overheadPercent,
      profitMarkupPercent,
      cardFeePercent,
      notes,
      existingRecipe?.photoPath,
      gasEquipment,
      parsedOvenMinutes,
      parsedStoveMinutes,
      parsedStoveGrams,
    ],
  );

  const breakdown = useMemo(() => {
    return calculateRecipeCostBreakdown(
      draftRecipe,
      recipes,
      recipeItems,
      ingredients,
      effectiveSettings,
    );
  }, [draftRecipe, recipes, recipeItems, ingredients, effectiveSettings]);

  const newItemCostPreview = useMemo(() => {
    const qty = Number(itemQuantity) || 0;
    if (qty <= 0) return 0;
    if (newItemType === 'INGREDIENT' && selectedIngredientId) {
      const ing = ingredients.find((i) => i.id === selectedIngredientId);
      return ing ? calculateIngredientItemCost(ing, qty, itemUnit) : 0;
    }
    if (newItemType === 'PRODUCT' && selectedSubRecipeId) {
      const sub = recipes.find((r) => r.id === selectedSubRecipeId);
      if (!sub) return 0;
      const subBreakdown = calculateRecipeCostBreakdown(
        sub,
        recipes,
        recipeItems,
        ingredients,
        settings,
      );
      return convertQuantity(qty, itemUnit, sub.yieldUnit) * subBreakdown.unitCost;
    }
    return 0;
  }, [
    itemQuantity,
    newItemType,
    selectedIngredientId,
    selectedSubRecipeId,
    itemUnit,
    ingredients,
    recipes,
    recipeItems,
    settings,
  ]);

  const handleSaveRecipe = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;
    if (!name.trim()) {
      showToast('Informe o nome da receita.');
      return;
    }

    setSaving(true);
    try {
      let finalCategory = category;
      let nextCategories = settings.productCategories;
      if (showNewCategory && newCategory.trim()) {
        finalCategory = newCategory.trim();
        if (!settings.productCategories.includes(finalCategory)) {
          nextCategories = [...settings.productCategories, finalCategory];
        }
      }

      const cylinderChanged =
        cylinderTypeDraft !== settings.gasCylinderType ||
        Math.abs((Number(cylinderPriceDraft) || 0) - settings.gasCylinderPrice) > 0.001;

      if (nextCategories !== settings.productCategories || cylinderChanged) {
        await saveBusinessSettings(
          user.uid,
          {
            ...settings,
            gasCylinderType: cylinderTypeDraft,
            gasCylinderPrice: Math.max(0, Number(cylinderPriceDraft) || 0),
            productCategories: nextCategories,
          },
          settingsExists,
        );
      }
      if (showNewCategory && newCategory.trim()) {
        setShowNewCategory(false);
        setNewCategory('');
      }

      const payload = {
        name: name.trim(),
        category: finalCategory,
        yieldQuantity: draftRecipe.yieldQuantity,
        yieldUnit: draftRecipe.yieldUnit,
        prepTimeMinutes: draftRecipe.prepTimeMinutes,
        gasMinutes: gasBreakdown.equivalentGasMinutes,
        ovenTempCelsius: draftRecipe.ovenTempCelsius,
        packagingCost: draftRecipe.packagingCost,
        wastePercent: draftRecipe.wastePercent,
        overheadPercent: draftRecipe.overheadPercent,
        profitMarkupPercent: draftRecipe.profitMarkupPercent,
        cardFeePercent: draftRecipe.cardFeePercent,
        notes: draftRecipe.notes,
        photoPath: existingRecipe?.photoPath,
        gasEquipment,
        ovenMinutes: parsedOvenMinutes,
        stoveMinutes: parsedStoveMinutes,
        stoveGramsPer30Min: parsedStoveGrams,
      };

      if (isNew) {
        const createdId = await createRecipe(user.uid, payload);
        setSelectedRecipeId(createdId);
        showToast('Receita criada! Agora adicione os ingredientes na ficha técnica.');
      } else {
        await updateRecipe(user.uid, recipeId, payload);
        showToast('Ficha técnica salva.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async () => {
    if (!user || isNew) return;
    const qty = Number(itemQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('Informe uma quantidade maior que zero.');
      return;
    }

    if (newItemType === 'INGREDIENT' && !selectedIngredientId) return;
    if (newItemType === 'PRODUCT' && !selectedSubRecipeId) return;

    setAddingItem(true);
    try {
      await addRecipeItem(user.uid, {
        recipeId,
        itemType: newItemType,
        ingredientId: newItemType === 'INGREDIENT' ? selectedIngredientId : undefined,
        subRecipeId: newItemType === 'PRODUCT' ? selectedSubRecipeId : undefined,
        quantityUsed: qty,
        unitUsed: itemUnit,
        gasMinutes: Math.max(0, Math.min(1440, Math.round(Number(itemGasMinutes) || 0))),
      });
      setItemQuantity('100');
      setItemGasMinutes('0');
      showToast('Item adicionado à receita.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleDuplicate = async () => {
    if (!user || !existingRecipe) return;
    const newId = await duplicateRecipe(user.uid, existingRecipe, currentItems);
    setSelectedRecipeId(newId);
    showToast('Receita duplicada com todos os itens.');
  };

  const handleDelete = async () => {
    if (!user || isNew) return;
    await deleteRecipeAndItems(user.uid, recipeId, recipeItems);
    showToast('Receita excluída.');
    onBack();
  };

  const applyDefaultMargins = () => {
    setOverheadPercent(String(settings.defaultOverheadPercent));
    setProfitMarkupPercent(String(settings.defaultProfitMarkupPercent));
    setCardFeePercent(String(settings.defaultCardFeePercent));
    setOvenTempCelsius(String(settings.defaultOvenTempCelsius));
    showToast('Margens padrão aplicadas (clique em Salvar para gravar).');
  };

  return (
    <div className="space-y-6">
      {/* Barra superior da ficha */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E7DDD0] dark:border-[#3A2C26]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-xs font-medium shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>
          <RecipePhoto
            photoPath={existingRecipe?.photoPath}
            alt={name || 'Foto da receita'}
            onClick={() => setPhotoModalOpen(true)}
            containerClassName="w-11 h-11 rounded-lg overflow-hidden bg-[#F5EFE6] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] shrink-0 cursor-pointer"
            className="w-full h-full object-cover"
          />
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB] truncate">
              {isNew ? 'Nova Receita' : name || 'Ficha Técnica'}
            </h1>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              {category} · Rendimento {formatNumber(draftRecipe.yieldQuantity)}{' '}
              {draftRecipe.yieldUnit}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isNew && existingRecipe && (
            <>
              <button
                type="button"
                onClick={() => void handleDuplicate()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-xs font-medium cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicar
              </button>

              {confirmDelete ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                  >
                    Confirmar exclusão
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-2 rounded-lg text-xs text-[#6E5A50] dark:text-[#B9A69C] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] text-xs font-medium text-[#B91C1C] dark:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => void handleSaveRecipe()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : isNew ? 'Criar receita' : 'Salvar ficha'}
          </button>
        </div>
      </div>

      {/* Corpo: 2 colunas */}
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Dados básicos */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
              Identificação e rendimento
            </h2>

            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <RecipePhoto
                photoPath={existingRecipe?.photoPath}
                alt={name || 'Foto do produto'}
                onClick={() => setPhotoModalOpen(true)}
                containerClassName="w-full h-48 sm:w-40 sm:h-40 rounded-xl overflow-hidden bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] shrink-0 cursor-pointer relative group"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              >
                <span className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/70 to-transparent text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  Ampliar foto
                </span>
              </RecipePhoto>

              <div className="grid sm:grid-cols-2 gap-4 items-end flex-1 min-w-0 w-full">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Nome do produto ou massa base
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Bolo Red Velvet 20cm ou Brigadeiro Gourmet"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] whitespace-nowrap">
                      Categoria
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewCategory((v) => !v)}
                      className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {showNewCategory ? 'Escolher existente' : '+ Nova categoria'}
                    </button>
                  </div>
                  {showNewCategory ? (
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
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

                <div className="grid grid-cols-2 gap-3 items-end">
                  <div className="space-y-1.5">
                    <label
                      title="Valor entre 1 e 100.000"
                      className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] whitespace-nowrap"
                    >
                      Rendimento
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100000"
                      step="any"
                      value={yieldQuantity}
                      onChange={(e) => setYieldQuantity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] whitespace-nowrap truncate">
                      Unidade (un, g...)
                    </label>
                    <input
                      type="text"
                      value={yieldUnit}
                      onChange={(e) => setYieldUnit(e.target.value)}
                      placeholder="un"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Composição: Ingredientes e Sub-receitas */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                  Ingredientes e massas base
                </h2>
                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                  Adicione insumos do estoque ou outras receitas como sub-receita (recheio, massa, calda).
                </p>
              </div>
              <span className="font-mono tabular-nums text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                {formatBRL(breakdown.ingredientsCost)}
              </span>
            </div>

            {isNew ? (
              <div className="p-6 text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                Clique em <strong>Criar receita</strong> acima para salvar os dados iniciais e liberar a adição de ingredientes e massas base.
              </div>
            ) : (
              <>
                {/* Formulário de adição */}
                <div className="p-5 bg-[#FBF8F3] dark:bg-[#1A1310] border-b border-[#E7DDD0] dark:border-[#3A2C26] space-y-3">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EDE4D8] dark:bg-[#2A1F1B] w-fit">
                    <button
                      type="button"
                      onClick={() => setNewItemType('INGREDIENT')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        newItemType === 'INGREDIENT'
                          ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Insumo
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewItemType('PRODUCT')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        newItemType === 'PRODUCT'
                          ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Massa base / Sub-receita
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-5 space-y-1">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        {newItemType === 'INGREDIENT' ? 'Selecionar insumo' : 'Selecionar receita'}
                      </label>
                      {newItemType === 'INGREDIENT' ? (
                        <select
                          value={selectedIngredientId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setSelectedIngredientId(id);
                            const ing = ingredients.find((i) => i.id === id);
                            if (ing) {
                              setItemUnit(getCompatibleUnits(ing.packageUnit)[0]);
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                        >
                          {ingredients.length === 0 && (
                            <option value="">Nenhum insumo cadastrado</option>
                          )}
                          {ingredients.map((ing) => (
                            <option key={ing.id} value={ing.id}>
                              {ing.name} ({formatNumber(ing.packageQuantity)} {ing.packageUnit} ·{' '}
                              {formatBRL(ing.packagePrice)})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={selectedSubRecipeId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setSelectedSubRecipeId(id);
                            const sub = availableSubRecipes.find((r) => r.id === id);
                            if (sub) {
                              setItemUnit(getCompatibleUnits(sub.yieldUnit)[0]);
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                        >
                          {availableSubRecipes.length === 0 && (
                            <option value="">Nenhuma outra receita disponível</option>
                          )}
                          {availableSubRecipes.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.name} (rende {formatNumber(sub.yieldQuantity)} {sub.yieldUnit})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Qtd. usada
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={itemQuantity}
                        onChange={(e) => setItemQuantity(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Unidade
                      </label>
                      <select
                        value={itemUnit}
                        onChange={(e) => setItemUnit(e.target.value as MeasurementUnit)}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                      >
                        {ALL_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAddItem()}
                        disabled={
                          addingItem ||
                          (newItemType === 'INGREDIENT' && !selectedIngredientId) ||
                          (newItemType === 'PRODUCT' && !selectedSubRecipeId)
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2C1B14] hover:bg-[#3F281E] dark:bg-[#F7F1EB] dark:hover:bg-[#E7DDD0] text-[#FBF8F3] dark:text-[#2C1B14] disabled:opacity-50 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Adicionar ({formatBRL(newItemCostPreview)})
                      </button>
                    </div>
                  </div>
                </div>

                {/* Lista de itens da ficha */}
                {currentItems.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                    Nenhum item adicionado à ficha técnica ainda.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                    {currentItems.map((item) => (
                      <RecipeItemRow
                        key={item.id}
                        item={item}
                        parentRecipeId={recipeId}
                        onUpdate={async (qty, unit, gMin) => {
                          if (!user) return;
                          await updateRecipeItem(user.uid, item.id, {
                            quantityUsed: qty,
                            unitUsed: unit,
                            gasMinutes: gMin,
                          });
                        }}
                        onDelete={async () => {
                          if (!user) return;
                          await deleteRecipeItem(user.uid, item.id);
                          showToast('Item removido da ficha.');
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </section>

          {/* Consumo de Gás de Cozinha (Forno + Fogão) */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Flame className="w-5 h-5 text-[#B91C4A] dark:text-[#E14B75] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                    Consumo de Gás de Cozinha
                  </h2>
                  <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                    Divida entre forno (massa) e fogão (recheio/cobertura)
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                {formatBRL(gasBreakdown.totalGasCost)}
              </span>
            </div>

            {/* Tipo e valor do botijão */}
            <div className="grid sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Tipo do botijão
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCylinderTypeDraft(settings.gasCylinderType);
                      setShowCylinderPicker(false);
                    }}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      !showCylinderPicker
                        ? 'bg-[#FCEBF0] dark:bg-[#3B1925] border-[#B91C4A] dark:border-[#E14B75] text-[#9B153C] dark:text-[#F9D5DF]'
                        : 'bg-[#FBF8F3] dark:bg-[#16100E] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                    }`}
                  >
                    {CYLINDER_LABELS[cylinderTypeDraft]}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCylinderPicker((v) => !v)}
                    className="px-3 py-2 rounded-lg text-xs font-medium border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#FBF8F3] dark:bg-[#16100E] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-[#6E5A50] dark:text-[#B9A69C] cursor-pointer"
                  >
                    {showCylinderPicker ? 'Fechar opções' : '+ Outro tipo'}
                  </button>
                </div>
                {showCylinderPicker && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(['P5', 'P8', 'P13', 'P20', 'P45'] as GasCylinderType[]).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            setCylinderTypeDraft(type);
                            setShowCylinderPicker(false);
                          }}
                          className={`px-2.5 py-1 rounded text-xs font-medium border cursor-pointer ${
                            cylinderTypeDraft === type
                              ? 'bg-[#B91C4A] border-[#B91C4A] text-white'
                              : 'bg-[#FBF8F3] dark:bg-[#16100E] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                          }`}
                        >
                          {CYLINDER_LABELS[type]}
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Valor do botijão (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cylinderPriceDraft}
                  onChange={(e) => setCylinderPriceDraft(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>
            </div>

            {/* Equipamento utilizado */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Equipamento utilizado
              </label>
              <div className="grid grid-cols-3 p-1 rounded-lg bg-[#F5EFE6] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] gap-1">
                {(
                  [
                    { value: 'OVEN', label: 'Forno' },
                    { value: 'STOVE', label: 'Fogão' },
                    { value: 'BOTH', label: 'Forno + Fogão' },
                  ] as { value: GasEquipmentMode; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGasEquipment(opt.value)}
                    className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      gasEquipment === opt.value
                        ? 'bg-[#B91C4A] text-white'
                        : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Seção Forno */}
            {(gasEquipment === 'OVEN' || gasEquipment === 'BOTH') && (
              <div className="p-4 rounded-xl bg-[#FBF8F3] dark:bg-[#1A1310] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                    Forno (Massa)
                  </h3>
                  <span className="font-mono tabular-nums text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                    {formatNumber(gasBreakdown.ovenGramsPer30Min)}g / 30 min
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 items-start">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Tempo forno (min)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={ovenMinutes}
                      onChange={(e) => setOvenMinutes(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Temperatura
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOvenTempCelsius('180');
                          setCustomOvenTemp(false);
                        }}
                        className={`px-3.5 py-2 rounded-lg text-xs font-mono font-medium border cursor-pointer ${
                          !customOvenTemp && parsedOvenTemp === 180
                            ? 'bg-[#FCEBF0] dark:bg-[#3B1925] border-[#B91C4A] dark:border-[#E14B75] text-[#9B153C] dark:text-[#F9D5DF]'
                            : 'bg-white dark:bg-[#211815] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                        }`}
                      >
                        180°C
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomOvenTemp(true)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                          customOvenTemp || parsedOvenTemp !== 180
                            ? 'bg-[#FCEBF0] dark:bg-[#3B1925] border-[#B91C4A] dark:border-[#E14B75] text-[#9B153C] dark:text-[#F9D5DF]'
                            : 'bg-white dark:bg-[#211815] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                        }`}
                      >
                        Outra
                      </button>
                      {(customOvenTemp || parsedOvenTemp !== 180) && (
                        <input
                          type="number"
                          min="100"
                          max="320"
                          step="5"
                          value={ovenTempCelsius}
                          onChange={(e) => setOvenTempCelsius(e.target.value)}
                          aria-label="Temperatura do forno em Celsius"
                          className="w-20 px-2.5 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Seção Fogão */}
            {(gasEquipment === 'STOVE' || gasEquipment === 'BOTH') && (
              <div className="p-4 rounded-xl bg-[#FBF8F3] dark:bg-[#1A1310] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                    Fogão (Recheio e Cobertura)
                  </h3>
                  <span className="font-mono tabular-nums text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                    {formatNumber(gasBreakdown.stoveGramsPer30Min)}g / 30 min
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 items-start">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Tempo fogão (min)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={stoveMinutes}
                      onChange={(e) => setStoveMinutes(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                      Média de consumo
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {STOVE_CONSUMPTION_PRESETS.map((preset) => {
                        const active =
                          !customStoveGrams &&
                          parsedStoveGrams === preset.gramsPer30Min;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setStoveGramsPer30Min(String(preset.gramsPer30Min));
                              setCustomStoveGrams(false);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                              active
                                ? 'bg-[#FCEBF0] dark:bg-[#3B1925] border-[#B91C4A] dark:border-[#E14B75] text-[#9B153C] dark:text-[#F9D5DF]'
                                : 'bg-white dark:bg-[#211815] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setCustomStoveGrams(true)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          customStoveGrams
                            ? 'bg-[#FCEBF0] dark:bg-[#3B1925] border-[#B91C4A] dark:border-[#E14B75] text-[#9B153C] dark:text-[#F9D5DF]'
                            : 'bg-white dark:bg-[#211815] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                        }`}
                      >
                        Outro
                      </button>
                      {customStoveGrams && (
                        <input
                          type="number"
                          min="30"
                          max="400"
                          step="5"
                          value={stoveGramsPer30Min}
                          onChange={(e) => setStoveGramsPer30Min(e.target.value)}
                          aria-label="Gramas por 30 minutos no fogão"
                          className="w-20 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Resumo do consumo de gás */}
            <div className="p-4 rounded-xl bg-[#F5EFE6] dark:bg-[#2A1F1B] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-2 text-xs">
              {(gasEquipment === 'OVEN' || gasEquipment === 'BOTH') && (
                <div className="flex justify-between items-center">
                  <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                    Forno ({parsedOvenTemp}°C · {gasBreakdown.ovenActiveMinutes} min): ~
                    {formatNumber(Math.round(gasBreakdown.ovenGrams))} g
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                    {formatBRL(gasBreakdown.ovenCost)}
                  </span>
                </div>
              )}

              {(gasEquipment === 'STOVE' || gasEquipment === 'BOTH') && (
                <div className="flex justify-between items-center">
                  <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                    Fogão ({formatNumber(gasBreakdown.stoveGramsPer30Min)}g/30m ·{' '}
                    {gasBreakdown.stoveActiveMinutes} min): ~
                    {formatNumber(Math.round(gasBreakdown.stoveGrams))} g
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                    {formatBRL(gasBreakdown.stoveCost)}
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-[#E7DDD0] dark:border-[#3A2C26] flex items-end justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                    Consumo total estimado:{' '}
                    <span className="font-mono tabular-nums">
                      {formatNumber(Math.round(gasBreakdown.totalGrams))} g
                    </span>
                  </p>
                  <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C] font-mono tabular-nums">
                    {cylinderTypeDraft}: {formatBRL(gasBreakdown.costPerKg)}/kg · Total{' '}
                    {gasBreakdown.totalMinutes} min
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">
                    Custo do gás
                  </p>
                  <p className="font-mono tabular-nums text-base font-bold text-[#9B153C] dark:text-[#F8B4C8]">
                    {formatBRL(gasBreakdown.totalGasCost)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Mão de obra e margens */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Mão de obra, embalagem e margens
              </h2>
              <button
                type="button"
                onClick={applyDefaultMargins}
                className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer"
              >
                Aplicar margens padrão
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Tempo de preparo (min)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={prepTimeMinutes}
                  onChange={(e) => setPrepTimeMinutes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
                <p className="text-[11px] font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                  Mão de obra: {formatBRL(breakdown.laborCost)}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Embalagem (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={packagingCost}
                  onChange={(e) => setPackagingCost(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Desperdício (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={wastePercent}
                  onChange={(e) => setWastePercent(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Indiretos (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="200"
                  step="0.5"
                  value={overheadPercent}
                  onChange={(e) => setOverheadPercent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Lucro / Markup (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="500"
                  step="1"
                  value={profitMarkupPercent}
                  onChange={(e) => setProfitMarkupPercent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Taxa cartão (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.01"
                  value={cardFeePercent}
                  onChange={(e) => setCardFeePercent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Modo de preparo e observações
              </label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Passo a passo, validade, tamanho da forma ou dicas de montagem..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
              />
            </div>
          </section>
        </div>

        {/* Coluna direita: Demonstrativo de Precificação */}
        <aside className="lg:sticky lg:top-6 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
              Resumo de precificação
            </h2>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              Cálculo em tempo real para lote de {formatNumber(draftRecipe.yieldQuantity)}{' '}
              {draftRecipe.yieldUnit}
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">Ingredientes</span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.ingredientsCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                Desperdício ({formatNumber(draftRecipe.wastePercent)}%)
              </span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.wasteCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                Gás (
                {gasEquipment === 'BOTH'
                  ? `Forno + Fogão · ${gasBreakdown.totalMinutes} min`
                  : gasEquipment === 'STOVE'
                    ? `Fogão · ${gasBreakdown.stoveActiveMinutes} min`
                    : `Forno ${parsedOvenTemp}°C · ${gasBreakdown.ovenActiveMinutes} min`}
                )
              </span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.gasCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                Custos indiretos ({formatNumber(draftRecipe.overheadPercent)}%)
              </span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.overheadCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                Mão de obra ({draftRecipe.prepTimeMinutes} min)
              </span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.laborCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">Embalagem</span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.packagingCost)}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26] space-y-2">
            <div className="flex justify-between text-sm font-semibold">
              <span>Custo total do lote</span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.totalBatchCost)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              <span>Custo por {draftRecipe.yieldUnit}</span>
              <span className="font-mono tabular-nums font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                {formatBRL(breakdown.unitCost)}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26] space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                Lucro desejado ({formatNumber(draftRecipe.profitMarkupPercent)}%)
              </span>
              <span className="font-mono tabular-nums text-[#15803D] dark:text-[#4ADE80] font-medium">
                {formatBRL(breakdown.desiredProfit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                Preço no cartão ({formatNumber(draftRecipe.cardFeePercent)}% taxa)
              </span>
              <span className="font-mono tabular-nums font-medium">
                {formatBRL(breakdown.finalSellingTotal)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              <span>Cartão por {draftRecipe.yieldUnit}</span>
              <span className="font-mono tabular-nums">
                {formatBRL(breakdown.finalSellingUnit)}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FCEBF0] dark:bg-[#331722] border border-[#F3C6D4] dark:border-[#6B263F] space-y-2">
            <div className="flex items-center justify-between text-xs text-[#7D1433] dark:text-[#F8B4C8]">
              <span>Preço sugerido</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono tabular-nums text-2xl font-bold text-[#9B153C] dark:text-[#F9D5DF]">
                {formatBRL(breakdown.baseSellingUnit)}
              </span>
              <span className="text-xs text-[#7D1433] dark:text-[#F8B4C8]">
                por {draftRecipe.yieldUnit}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[#7D1433] dark:text-[#F8B4C8] pt-1 border-t border-[#F3C6D4] dark:border-[#6B263F]">
              <span>Total do lote</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatBRL(breakdown.baseSellingTotal)}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {photoModalOpen && safePhotoSrc && (
        <div
          onClick={() => setPhotoModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full flex flex-col items-center gap-3"
          >
            <button
              type="button"
              onClick={() => setPhotoModalOpen(false)}
              aria-label="Fechar imagem"
              className="self-end inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium cursor-pointer"
            >
              <X className="w-4 h-4" />
              Fechar
            </button>
            <img
              src={safePhotoSrc}
              alt={name || 'Foto do produto'}
              referrerPolicy="no-referrer"
              className="max-h-[82vh] w-auto max-w-full rounded-xl object-contain border border-white/15"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function RecipeItemRow({
  item,
  parentRecipeId,
  onUpdate,
  onDelete,
}: {
  item: RecipeItem;
  parentRecipeId: string;
  onUpdate: (qty: number, unit: MeasurementUnit, gasMinutes: number) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const { ingredients, recipes, recipeItems, settings } = useApp();
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(String(item.quantityUsed));
  const [unit, setUnit] = useState<MeasurementUnit>(item.unitUsed);
  const [gasMin, setGasMin] = useState(String(item.gasMinutes || 0));

  const itemName = useMemo(() => {
    if (item.itemType === 'INGREDIENT') {
      return (
        ingredients.find((i) => i.id === item.ingredientId)?.name ||
        'Insumo removido'
      );
    }
    return (
      recipes.find((r) => r.id === item.subRecipeId)?.name ||
      'Sub-receita removida'
    );
  }, [item, ingredients, recipes]);

  const itemCost = useMemo(
    () =>
      calculateRecipeItemCost(
        item,
        recipes,
        recipeItems,
        ingredients,
        settings,
        parentRecipeId,
      ),
    [item, recipes, recipeItems, ingredients, settings, parentRecipeId],
  );

  const handleSaveInline = async () => {
    const parsedQty = Number(qty);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) return;
    await onUpdate(parsedQty, unit, Math.max(0, Math.round(Number(gasMin) || 0)));
    setEditing(false);
  };

  return (
    <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
          {itemName}
        </p>
        <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
          {item.itemType === 'PRODUCT' ? 'Massa base / Sub-receita' : 'Insumo'}
          {item.gasMinutes > 0 && ` · +${item.gasMinutes} min de gás`}
        </p>
      </div>

      {editing ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            step="any"
            min="0.001"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-20 px-2.5 py-1.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono tabular-nums"
          />
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
            className="px-2 py-1.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs"
          >
            {ALL_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            max="1440"
            value={gasMin}
            onChange={(e) => setGasMin(e.target.value)}
            title="Minutos extras de gás (opcional)"
            className="w-16 px-2 py-1.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono tabular-nums"
          />
          <button
            type="button"
            onClick={() => void handleSaveInline()}
            className="px-2.5 py-1.5 rounded-lg bg-[#B91C4A] text-white text-xs font-medium cursor-pointer"
          >
            OK
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-2 py-1.5 text-xs text-[#6E5A50] dark:text-[#B9A69C] cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <button
            type="button"
            onClick={() => {
              setQty(String(item.quantityUsed));
              setUnit(item.unitUsed);
              setGasMin(String(item.gasMinutes || 0));
              setEditing(true);
            }}
            className="font-mono tabular-nums text-xs px-2.5 py-1 rounded border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
          >
            {formatNumber(item.quantityUsed)} {item.unitUsed}
          </button>
          <span className="font-mono tabular-nums text-sm font-semibold w-24 text-right">
            {formatBRL(itemCost)}
          </span>
          <button
            type="button"
            onClick={() => void onDelete()}
            aria-label={`Remover ${itemName}`}
            className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
