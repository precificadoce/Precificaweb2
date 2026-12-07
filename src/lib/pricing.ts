import type {
  BusinessSettings,
  GasCylinderType,
  GasEquipmentMode,
  Ingredient,
  MeasurementUnit,
  Quote,
  QuoteItem,
  Recipe,
  RecipeCostBreakdown,
  RecipeItem,
} from '../types/models';

export const CYLINDER_WEIGHT_KG: Record<GasCylinderType, number> = {
  P5: 5,
  P8: 8,
  P13: 13,
  P20: 20,
  P45: 45,
};

export const CYLINDER_LABELS: Record<GasCylinderType, string> = {
  P5: 'P5 (5 kg)',
  P8: 'P8 (8 kg)',
  P13: 'P13 (13 kg)',
  P20: 'P20 (20 kg)',
  P45: 'P45 (45 kg)',
};

export const STOVE_CONSUMPTION_PRESETS: {
  id: string;
  label: string;
  gramsPer30Min: number;
}[] = [
  { id: 'LOW', label: 'Baixo (70g)', gramsPer30Min: 70 },
  { id: 'MEDIUM', label: 'Médio (100g)', gramsPer30Min: 100 },
  { id: 'HIGH', label: 'Alto (140g)', gramsPer30Min: 140 },
];

export const DEFAULT_PRODUCT_CATEGORIES = [
  'Bolos',
  'Doces',
  'Tortas',
  'Massas Base',
  'Recheios',
  'Sobremesas',
  'Salgados',
];

export const DEFAULT_INGREDIENT_CATEGORIES = [
  'Laticínios',
  'Chocolates e Cacau',
  'Farinhas e Grãos',
  'Açúcares',
  'Frutas',
  'Ovos e Gorduras',
  'Embalagens',
  'Outros',
];

export function createDefaultBusinessSettings(userId: string): BusinessSettings {
  const defaultSettings: BusinessSettings = {
    userId,
    businessName: 'Minha Confeitaria',
    hourlyRate: 25,
    gasCostPerMinute: 0,
    gasCylinderType: 'P13',
    gasCylinderPrice: 115,
    gasGramsPer30MinAt180: 150,
    defaultOvenTempCelsius: 180,
    defaultOverheadPercent: 15,
    defaultProfitMarkupPercent: 100,
    defaultCardFeePercent: 4.99,
    themeMode: 'SYSTEM',
    productCategories: [...DEFAULT_PRODUCT_CATEGORIES],
    ingredientCategories: [...DEFAULT_INGREDIENT_CATEGORIES],
  };
  defaultSettings.gasCostPerMinute = calculateGasCostPerMinute(
    defaultSettings,
    defaultSettings.defaultOvenTempCelsius,
  );
  return defaultSettings;
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const currencyPreciseFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

const numberFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
});

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return currencyFormatter.format(safe);
}

export function formatBRLPrecise(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return currencyPreciseFormatter.format(safe);
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return numberFormatter.format(safe);
}

type UnitFamily = 'mass' | 'volume' | 'unit';

interface UnitInfo {
  family: UnitFamily;
  factor: number;
}

export function parseUnitInfo(unitRaw: string): UnitInfo {
  const normalized = (unitRaw || 'un').trim().toLowerCase();
  if (normalized === 'kg' || normalized === 'quilo' || normalized === 'quilos') {
    return { family: 'mass', factor: 1000 };
  }
  if (normalized === 'g' || normalized === 'grama' || normalized === 'gramas') {
    return { family: 'mass', factor: 1 };
  }
  if (normalized === 'l' || normalized === 'litro' || normalized === 'litros') {
    return { family: 'volume', factor: 1000 };
  }
  if (normalized === 'ml' || normalized === 'mililitro' || normalized === 'mililitros') {
    return { family: 'volume', factor: 1 };
  }
  return { family: 'unit', factor: 1 };
}

export function convertQuantity(quantity: number, fromUnit: string, toUnit: string): number {
  const safeQty = Number.isFinite(quantity) ? quantity : 0;
  const from = parseUnitInfo(fromUnit);
  const to = parseUnitInfo(toUnit);

  if (from.family === to.family) {
    return safeQty * (from.factor / to.factor);
  }
  if (
    (from.family === 'mass' && to.family === 'volume') ||
    (from.family === 'volume' && to.family === 'mass')
  ) {
    return safeQty * (from.factor / to.factor);
  }
  return safeQty;
}

export function getCompatibleUnits(baseUnit: string): MeasurementUnit[] {
  const info = parseUnitInfo(baseUnit);
  if (info.family === 'mass') return ['g', 'kg'];
  if (info.family === 'volume') return ['ml', 'L'];
  return ['un'];
}

export function getIngredientReferenceCosts(ingredient: Ingredient): {
  primaryLabel: string;
  primaryValue: number;
  secondaryLabel: string | null;
  secondaryValue: number | null;
} {
  const qty = ingredient.packageQuantity > 0 ? ingredient.packageQuantity : 1;
  const price = ingredient.packagePrice >= 0 ? ingredient.packagePrice : 0;
  const unitInfo = parseUnitInfo(ingredient.packageUnit);

  if (unitInfo.family === 'mass') {
    const totalGrams = qty * unitInfo.factor;
    const costPerGram = price / totalGrams;
    return {
      primaryLabel: 'por 1 kg',
      primaryValue: costPerGram * 1000,
      secondaryLabel: 'por 100 g',
      secondaryValue: costPerGram * 100,
    };
  }
  if (unitInfo.family === 'volume') {
    const totalMl = qty * unitInfo.factor;
    const costPerMl = price / totalMl;
    return {
      primaryLabel: 'por 1 L',
      primaryValue: costPerMl * 1000,
      secondaryLabel: 'por 100 ml',
      secondaryValue: costPerMl * 100,
    };
  }
  return {
    primaryLabel: 'por 1 un',
    primaryValue: price / qty,
    secondaryLabel: null,
    secondaryValue: null,
  };
}

export function calculateIngredientItemCost(
  ingredient: Ingredient,
  quantityUsed: number,
  unitUsed: MeasurementUnit,
): number {
  if (ingredient.packageQuantity <= 0 || quantityUsed <= 0) return 0;
  const convertedQty = convertQuantity(quantityUsed, unitUsed, ingredient.packageUnit);
  return (convertedQty / ingredient.packageQuantity) * ingredient.packagePrice;
}

export function calculateGasDetails(
  settings: BusinessSettings,
  ovenTempCelsius: number,
  gasMinutes: number,
): {
  gramsPer30Min: number;
  costPerGram: number;
  costPerMinute: number;
  gasCost: number;
} {
  const cylinderWeightKg = CYLINDER_WEIGHT_KG[settings.gasCylinderType] ?? 13;
  const cylinderPrice = Math.max(0, settings.gasCylinderPrice || 0);
  const baseGramsPer30MinAt180 = Math.max(50, Math.min(600, settings.gasGramsPer30MinAt180 || 150));
  const safeTemp = Math.max(100, Math.min(320, ovenTempCelsius || 180));
  const safeMinutes = Math.max(0, gasMinutes || 0);

  const gramsPer30Min = baseGramsPer30MinAt180 * (safeTemp / 180);
  const costPerGram = cylinderPrice / (cylinderWeightKg * 1000);
  const costPerMinute = (gramsPer30Min / 30) * costPerGram;
  const gasCost = safeMinutes * (gramsPer30Min / 30) * costPerGram;

  return {
    gramsPer30Min,
    costPerGram,
    costPerMinute,
    gasCost,
  };
}

export function calculateFullGasBreakdown(
  settings: BusinessSettings,
  params: {
    gasEquipment: GasEquipmentMode;
    ovenMinutes: number;
    ovenTempCelsius: number;
    stoveMinutes: number;
    stoveGramsPer30Min: number;
    extraItemsGasMinutes?: number;
  },
): {
  ovenGramsPer30Min: number;
  ovenActiveMinutes: number;
  ovenGrams: number;
  ovenCost: number;
  stoveGramsPer30Min: number;
  stoveActiveMinutes: number;
  stoveGrams: number;
  stoveCost: number;
  totalGrams: number;
  totalMinutes: number;
  totalGasCost: number;
  costPerKg: number;
  costPerGram: number;
  equivalentGasMinutes: number;
} {
  const cylinderWeightKg = CYLINDER_WEIGHT_KG[settings.gasCylinderType] ?? 13;
  const cylinderPrice = Math.max(0, settings.gasCylinderPrice || 0);
  const costPerKg = cylinderPrice / cylinderWeightKg;
  const costPerGram = cylinderPrice / (cylinderWeightKg * 1000);

  const baseGramsAt180 = Math.max(
    50,
    Math.min(600, settings.gasGramsPer30MinAt180 || 150),
  );
  const safeTemp = Math.max(100, Math.min(320, params.ovenTempCelsius || 180));
  const ovenGramsPer30Min = baseGramsAt180 * (safeTemp / 180);

  const useOven = params.gasEquipment === 'OVEN' || params.gasEquipment === 'BOTH';
  const useStove = params.gasEquipment === 'STOVE' || params.gasEquipment === 'BOTH';

  const extraMin = Math.max(0, params.extraItemsGasMinutes || 0);
  const ovenActiveMinutes = useOven
    ? Math.max(0, params.ovenMinutes || 0) + extraMin
    : extraMin;
  const stoveActiveMinutes = useStove ? Math.max(0, params.stoveMinutes || 0) : 0;

  const safeStoveGramsPer30Min = Math.max(
    30,
    Math.min(400, params.stoveGramsPer30Min || 100),
  );

  const ovenGrams = ovenActiveMinutes * (ovenGramsPer30Min / 30);
  const stoveGrams = stoveActiveMinutes * (safeStoveGramsPer30Min / 30);

  const ovenCost = ovenGrams * costPerGram;
  const stoveCost = stoveGrams * costPerGram;
  const totalGrams = ovenGrams + stoveGrams;
  const totalMinutes = ovenActiveMinutes + stoveActiveMinutes;
  const totalGasCost = ovenCost + stoveCost;

  const ovenGramsPerMinute = ovenGramsPer30Min / 30;
  const equivalentGasMinutes =
    ovenGramsPerMinute > 0 ? Math.round(totalGrams / ovenGramsPerMinute) : 0;

  return {
    ovenGramsPer30Min,
    ovenActiveMinutes,
    ovenGrams,
    ovenCost,
    stoveGramsPer30Min: safeStoveGramsPer30Min,
    stoveActiveMinutes,
    stoveGrams,
    stoveCost,
    totalGrams,
    totalMinutes,
    totalGasCost,
    costPerKg,
    costPerGram,
    equivalentGasMinutes,
  };
}

export function calculateGasCostPerMinute(
  settings: BusinessSettings,
  ovenTempCelsius: number,
): number {
  return calculateGasDetails(settings, ovenTempCelsius, 1).costPerMinute;
}

export function calculateRecipeCostBreakdown(
  recipe: Recipe,
  allRecipes: Recipe[],
  allRecipeItems: RecipeItem[],
  allIngredients: Ingredient[],
  settings: BusinessSettings,
  visited = new Set<string>(),
): RecipeCostBreakdown {
  if (visited.has(recipe.id)) {
    return {
      ingredientsCost: 0,
      wasteCost: 0,
      gasCost: 0,
      overheadCost: 0,
      laborCost: 0,
      packagingCost: 0,
      totalBatchCost: 0,
      unitCost: 0,
      desiredProfit: 0,
      baseSellingTotal: 0,
      baseSellingUnit: 0,
      finalSellingTotal: 0,
      finalSellingUnit: 0,
      cardFeeAmount: 0,
      effectiveGasMinutes: recipe.gasMinutes || 0,
    };
  }

  const nextVisited = new Set(visited);
  nextVisited.add(recipe.id);

  const ingredientMap = new Map(allIngredients.map((ing) => [ing.id, ing]));
  const recipeMap = new Map(allRecipes.map((rec) => [rec.id, rec]));
  const items = allRecipeItems.filter((item) => item.recipeId === recipe.id);

  let ingredientsCost = 0;
  let itemsGasMinutes = 0;

  for (const item of items) {
    itemsGasMinutes += Math.max(0, item.gasMinutes || 0);
    if (item.itemType === 'INGREDIENT' && item.ingredientId) {
      const ing = ingredientMap.get(item.ingredientId);
      if (ing) {
        ingredientsCost += calculateIngredientItemCost(ing, item.quantityUsed, item.unitUsed);
      }
    } else if (item.itemType === 'PRODUCT' && item.subRecipeId) {
      const subRecipe = recipeMap.get(item.subRecipeId);
      if (subRecipe && !nextVisited.has(subRecipe.id)) {
        const subBreakdown = calculateRecipeCostBreakdown(
          subRecipe,
          allRecipes,
          allRecipeItems,
          allIngredients,
          settings,
          nextVisited,
        );
        const convertedQty = convertQuantity(
          item.quantityUsed,
          item.unitUsed,
          subRecipe.yieldUnit,
        );
        ingredientsCost += convertedQty * subBreakdown.unitCost;
      }
    }
  }

  const wasteCost = ingredientsCost * ((recipe.wastePercent || 0) / 100);
  const overheadCost = ingredientsCost * ((recipe.overheadPercent || 0) / 100);

  const hasSplit =
    recipe.gasEquipment !== undefined ||
    recipe.ovenMinutes !== undefined ||
    recipe.stoveMinutes !== undefined;

  let effectiveGasMinutes = Math.max(0, (recipe.gasMinutes || 0) + itemsGasMinutes);
  let gasCost = 0;

  if (hasSplit) {
    const fullGas = calculateFullGasBreakdown(settings, {
      gasEquipment: recipe.gasEquipment ?? 'OVEN',
      ovenMinutes: recipe.ovenMinutes ?? recipe.gasMinutes ?? 0,
      ovenTempCelsius: recipe.ovenTempCelsius || settings.defaultOvenTempCelsius || 180,
      stoveMinutes: recipe.stoveMinutes ?? 0,
      stoveGramsPer30Min: recipe.stoveGramsPer30Min ?? 100,
      extraItemsGasMinutes: itemsGasMinutes,
    });
    gasCost = fullGas.totalGasCost;
    effectiveGasMinutes = fullGas.totalMinutes;
  } else {
    gasCost = calculateGasDetails(
      settings,
      recipe.ovenTempCelsius || settings.defaultOvenTempCelsius || 180,
      effectiveGasMinutes,
    ).gasCost;
  }

  const laborCost = ((recipe.prepTimeMinutes || 0) / 60) * (settings.hourlyRate || 0);
  const packagingCost = Math.max(0, recipe.packagingCost || 0);

  const totalBatchCost =
    ingredientsCost + wasteCost + gasCost + overheadCost + laborCost + packagingCost;

  const yieldQuantity = Math.max(1, recipe.yieldQuantity || 1);
  const unitCost = totalBatchCost / yieldQuantity;

  const desiredProfit = totalBatchCost * ((recipe.profitMarkupPercent || 0) / 100);
  const baseSellingTotal = totalBatchCost + desiredProfit;
  const baseSellingUnit = baseSellingTotal / yieldQuantity;

  const cardFeePercent = Math.max(0, Math.min(50, recipe.cardFeePercent || 0));
  const finalSellingTotal =
    cardFeePercent > 0 ? baseSellingTotal / (1 - cardFeePercent / 100) : baseSellingTotal;
  const finalSellingUnit = finalSellingTotal / yieldQuantity;
  const cardFeeAmount = finalSellingTotal - baseSellingTotal;

  return {
    ingredientsCost,
    wasteCost,
    gasCost,
    overheadCost,
    laborCost,
    packagingCost,
    totalBatchCost,
    unitCost,
    desiredProfit,
    baseSellingTotal,
    baseSellingUnit,
    finalSellingTotal,
    finalSellingUnit,
    cardFeeAmount,
    effectiveGasMinutes,
  };
}

export function calculateRecipeItemCost(
  item: RecipeItem,
  allRecipes: Recipe[],
  allRecipeItems: RecipeItem[],
  allIngredients: Ingredient[],
  settings: BusinessSettings,
  parentRecipeId?: string,
): number {
  if (item.itemType === 'INGREDIENT' && item.ingredientId) {
    const ing = allIngredients.find((i) => i.id === item.ingredientId);
    return ing ? calculateIngredientItemCost(ing, item.quantityUsed, item.unitUsed) : 0;
  }
  if (item.itemType === 'PRODUCT' && item.subRecipeId) {
    const subRecipe = allRecipes.find((r) => r.id === item.subRecipeId);
    if (!subRecipe) return 0;
    const visited = new Set<string>();
    if (parentRecipeId) visited.add(parentRecipeId);
    const subBreakdown = calculateRecipeCostBreakdown(
      subRecipe,
      allRecipes,
      allRecipeItems,
      allIngredients,
      settings,
      visited,
    );
    const convertedQty = convertQuantity(item.quantityUsed, item.unitUsed, subRecipe.yieldUnit);
    return convertedQty * subBreakdown.unitCost;
  }
  return 0;
}

export function wouldCreateCycle(
  parentRecipeId: string,
  candidateSubRecipeId: string,
  allRecipeItems: RecipeItem[],
): boolean {
  if (parentRecipeId === candidateSubRecipeId) return true;
  const visited = new Set<string>();
  const stack = [candidateSubRecipeId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === parentRecipeId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const children = allRecipeItems.filter(
      (it) => it.recipeId === current && it.itemType === 'PRODUCT' && it.subRecipeId,
    );
    for (const child of children) {
      if (child.subRecipeId) {
        stack.push(child.subRecipeId);
      }
    }
  }
  return false;
}

export function formatQuoteWhatsAppMessage(
  quote: Quote,
  items: QuoteItem[],
  businessName: string,
): string {
  const subtotal = items.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0);
  const delivery = Math.max(0, quote.deliveryFee || 0);
  const discount = Math.max(0, quote.discountAmount || 0);
  const total = Math.max(0, subtotal + delivery - discount);

  const lines: string[] = [];
  lines.push(`*Orçamento — ${businessName || 'Minha Confeitaria'}*`);
  lines.push('');
  if (quote.customerName.trim()) {
    lines.push(`*Cliente:* ${quote.customerName.trim()}`);
  }
  if (quote.eventDateText.trim()) {
    lines.push(`*Data do evento / entrega:* ${quote.eventDateText.trim()}`);
  }
  lines.push('');
  lines.push('*Itens do pedido:*');
  if (items.length === 0) {
    lines.push('• (Nenhum item adicionado)');
  } else {
    for (const item of items) {
      const lineTotal = item.quantity * item.unitPrice;
      lines.push(
        `• ${item.quantity}x ${item.itemName} — ${formatBRL(item.unitPrice)} un. (${formatBRL(lineTotal)})`,
      );
    }
  }
  lines.push('');
  lines.push(`Subtotal dos produtos: ${formatBRL(subtotal)}`);
  if (delivery > 0) {
    lines.push(`Taxa de entrega: ${formatBRL(delivery)}`);
  }
  if (discount > 0) {
    lines.push(`Desconto: -${formatBRL(discount)}`);
  }
  lines.push(`*Total do orçamento: ${formatBRL(total)}*`);

  if (quote.notes.trim()) {
    lines.push('');
    lines.push(`*Observações:* ${quote.notes.trim()}`);
  }

  return lines.join('\n');
}
