import type { Timestamp } from 'firebase/firestore';

export type MeasurementUnit = 'g' | 'kg' | 'ml' | 'L' | 'un';
export type GasCylinderType = 'P5' | 'P8' | 'P13' | 'P20' | 'P45';
export type GasEquipmentMode = 'OVEN' | 'STOVE' | 'BOTH';
export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';
export type RecipeItemType = 'INGREDIENT' | 'PRODUCT';

export interface BusinessSettings {
  userId: string;
  businessName: string;
  hourlyRate: number;
  gasCostPerMinute: number;
  gasCylinderType: GasCylinderType;
  gasCylinderPrice: number;
  gasGramsPer30MinAt180: number;
  defaultOvenTempCelsius: number;
  defaultOverheadPercent: number;
  defaultProfitMarkupPercent: number;
  defaultCardFeePercent: number;
  themeMode: ThemeMode;
  productCategories: string[];
  ingredientCategories: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type FinancialEntryType = 'INCOME' | 'EXPENSE';
export type FinancialGranularity = 'DAILY' | 'MONTHLY';
export type StockMovementType = 'IN' | 'OUT';
export type StockMovementSource = 'AI_PHOTO' | 'MANUAL';

export interface Ingredient {
  id: string;
  userId: string;
  name: string;
  category: string;
  packageQuantity: number;
  packageUnit: MeasurementUnit;
  packagePrice: number;
  brand?: string;
  purchaseLocation?: string;
  stockQuantity?: number;
  minStockAlert?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StockMovement {
  id: string;
  userId: string;
  ingredientId: string;
  ingredientName: string;
  movementType: StockMovementType;
  unitsCount: number;
  unitQuantity: number;
  totalQuantity: number;
  unit: MeasurementUnit;
  source: StockMovementSource;
  brand?: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StockAiIdentificationResult {
  matchedIngredientId: string | null;
  productName: string;
  brand: string;
  category: string;
  packageQuantity: number;
  packageUnit: MeasurementUnit;
  unitsCount: number;
  notes: string;
}

export interface FinancialEntry {
  id: string;
  userId: string;
  type: FinancialEntryType;
  granularity: FinancialGranularity;
  monthKey: string; // yyyy-MM
  entryDate: string; // yyyy-MM-dd
  title: string;
  category: string;
  amount: number;
  ingredientId?: string;
  purchasedQuantity?: number;
  packageQuantity?: number;
  packageUnit?: MeasurementUnit;
  brand?: string;
  purchaseLocation?: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Recipe {
  id: string;
  userId: string;
  name: string;
  category: string;
  yieldQuantity: number;
  yieldUnit: string;
  prepTimeMinutes: number;
  gasMinutes: number;
  ovenTempCelsius: number;
  packagingCost: number;
  wastePercent: number;
  overheadPercent: number;
  profitMarkupPercent: number;
  cardFeePercent: number;
  notes: string;
  photoPath?: string;
  gasEquipment?: GasEquipmentMode;
  ovenMinutes?: number;
  stoveMinutes?: number;
  stoveGramsPer30Min?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RecipeItem {
  id: string;
  userId: string;
  recipeId: string;
  itemType: RecipeItemType;
  ingredientId?: string;
  subRecipeId?: string;
  quantityUsed: number;
  unitUsed: MeasurementUnit;
  gasMinutes: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Quote {
  id: string;
  userId: string;
  customerName: string;
  eventDateText: string;
  deliveryFee: number;
  discountAmount: number;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface QuoteItem {
  id: string;
  userId: string;
  quoteId: string;
  recipeId?: string;
  itemName: string;
  quantity: number;
  unitCost: number;
  unitPrice: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RecipeCostBreakdown {
  ingredientsCost: number;
  wasteCost: number;
  gasCost: number;
  overheadCost: number;
  laborCost: number;
  packagingCost: number;
  totalBatchCost: number;
  unitCost: number;
  desiredProfit: number;
  baseSellingTotal: number;
  baseSellingUnit: number;
  finalSellingTotal: number;
  finalSellingUnit: number;
  cardFeeAmount: number;
  effectiveGasMinutes: number;
}
