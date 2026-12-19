import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  BusinessSettings,
  FinancialEntry,
  Ingredient,
  MeasurementUnit,
  Quote,
  QuoteItem,
  Recipe,
  RecipeItem,
  StockMovement,
  StockMovementSource,
  StockMovementType,
} from '../types/models';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firebaseErrors';
import { removeGasSplit, saveGasSplit } from './gasSplitStorage';
import { calculateGasCostPerMinute, parseUnitInfo } from './pricing';

function clamp(value: number, min: number, max: number): number {
  const num = Number.isFinite(value) ? value : min;
  return Math.max(min, Math.min(max, num));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.round(clamp(value, min, max));
}

export async function saveBusinessSettings(
  uid: string,
  settings: BusinessSettings,
  existsInFirestore: boolean,
): Promise<void> {
  const path = `users/${uid}/settings/business`;
  const ref = doc(db, 'users', uid, 'settings', 'business');

  const safeTemp = clampInt(settings.defaultOvenTempCelsius, 100, 320);
  const safeGrams = clamp(settings.gasGramsPer30MinAt180, 50, 600);
  const safeCylinderPrice = Math.max(0, settings.gasCylinderPrice || 0);
  const safeHourlyRate = Math.max(0, settings.hourlyRate || 0);

  const normalized: BusinessSettings = {
    ...settings,
    userId: uid,
    businessName: settings.businessName.trim() || 'Minha Confeitaria',
    hourlyRate: safeHourlyRate,
    gasCylinderPrice: safeCylinderPrice,
    gasGramsPer30MinAt180: safeGrams,
    defaultOvenTempCelsius: safeTemp,
    defaultOverheadPercent: clamp(settings.defaultOverheadPercent, 0, 200),
    defaultProfitMarkupPercent: clamp(settings.defaultProfitMarkupPercent, 0, 500),
    defaultCardFeePercent: clamp(settings.defaultCardFeePercent, 0, 50),
    productCategories: settings.productCategories.map((c) => c.trim()).filter(Boolean),
    ingredientCategories: settings.ingredientCategories.map((c) => c.trim()).filter(Boolean),
    gasCostPerMinute: 0,
  };
  normalized.gasCostPerMinute = calculateGasCostPerMinute(normalized, safeTemp);

  const payload: Record<string, unknown> = {
    userId: uid,
    businessName: normalized.businessName,
    hourlyRate: normalized.hourlyRate,
    gasCostPerMinute: normalized.gasCostPerMinute,
    gasCylinderType: normalized.gasCylinderType,
    gasCylinderPrice: normalized.gasCylinderPrice,
    gasGramsPer30MinAt180: normalized.gasGramsPer30MinAt180,
    defaultOvenTempCelsius: normalized.defaultOvenTempCelsius,
    defaultOverheadPercent: normalized.defaultOverheadPercent,
    defaultProfitMarkupPercent: normalized.defaultProfitMarkupPercent,
    defaultCardFeePercent: normalized.defaultCardFeePercent,
    themeMode: normalized.themeMode,
    productCategories: normalized.productCategories,
    ingredientCategories: normalized.ingredientCategories,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsInFirestore) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsInFirestore ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function createIngredient(
  uid: string,
  data: Omit<Ingredient, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const path = `users/${uid}/ingredients`;
  const payload: Record<string, unknown> = {
    userId: uid,
    name: data.name.trim(),
    category: data.category.trim() || 'Outros',
    packageQuantity: Math.max(0.0001, data.packageQuantity),
    packageUnit: data.packageUnit,
    packagePrice: Math.max(0, data.packagePrice),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.brand && data.brand.trim()) {
    payload.brand = data.brand.trim();
  }
  if (data.purchaseLocation && data.purchaseLocation.trim()) {
    payload.purchaseLocation = data.purchaseLocation.trim();
  }
  if (typeof data.stockQuantity === 'number' && Number.isFinite(data.stockQuantity)) {
    payload.stockQuantity = Math.max(0, data.stockQuantity);
  }
  if (typeof data.minStockAlert === 'number' && Number.isFinite(data.minStockAlert)) {
    payload.minStockAlert = Math.max(0, data.minStockAlert);
  }

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'ingredients'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIngredient(
  uid: string,
  id: string,
  data: Omit<Ingredient, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/ingredients/${id}`;
  const trimmedBrand = data.brand?.trim() ?? '';
  const trimmedLocation = data.purchaseLocation?.trim() ?? '';

  const payload: Record<string, unknown> = {
    userId: uid,
    name: data.name.trim(),
    category: data.category.trim() || 'Outros',
    packageQuantity: Math.max(0.0001, data.packageQuantity),
    packageUnit: data.packageUnit,
    packagePrice: Math.max(0, data.packagePrice),
    brand: trimmedBrand ? trimmedBrand : deleteField(),
    purchaseLocation: trimmedLocation ? trimmedLocation : deleteField(),
    updatedAt: serverTimestamp(),
  };

  // Preserva stockQuantity e minStockAlert existentes caso não sejam informados explicitamente
  if (typeof data.stockQuantity === 'number' && Number.isFinite(data.stockQuantity)) {
    payload.stockQuantity = Math.max(0, data.stockQuantity);
  }
  if (typeof data.minStockAlert === 'number' && Number.isFinite(data.minStockAlert)) {
    payload.minStockAlert = Math.max(0, data.minStockAlert);
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'ingredients', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteIngredient(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/ingredients/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'ingredients', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createRecipe(
  uid: string,
  data: Omit<Recipe, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const path = `users/${uid}/recipes`;
  const payload: Record<string, unknown> = {
    userId: uid,
    name: data.name.trim(),
    category: data.category.trim() || 'Bolos',
    yieldQuantity: clamp(data.yieldQuantity, 1, 100000),
    yieldUnit: data.yieldUnit.trim() || 'un',
    prepTimeMinutes: Math.max(0, Math.round(data.prepTimeMinutes)),
    gasMinutes: Math.max(0, Math.round(data.gasMinutes)),
    ovenTempCelsius: clampInt(data.ovenTempCelsius, 100, 320),
    packagingCost: Math.max(0, data.packagingCost),
    wastePercent: clamp(data.wastePercent, 0, 100),
    overheadPercent: clamp(data.overheadPercent, 0, 200),
    profitMarkupPercent: clamp(data.profitMarkupPercent, 0, 500),
    cardFeePercent: clamp(data.cardFeePercent, 0, 50),
    notes: data.notes ?? '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.photoPath && data.photoPath.trim()) {
    payload.photoPath = data.photoPath.trim();
  }

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'recipes'), payload);
    if (
      data.gasEquipment !== undefined ||
      data.ovenMinutes !== undefined ||
      data.stoveMinutes !== undefined
    ) {
      saveGasSplit(uid, docRef.id, {
        gasEquipment: data.gasEquipment ?? 'OVEN',
        ovenMinutes: Math.max(0, Math.round(data.ovenMinutes ?? data.gasMinutes ?? 0)),
        stoveMinutes: Math.max(0, Math.round(data.stoveMinutes ?? 0)),
        stoveGramsPer30Min: Math.max(30, Math.min(400, data.stoveGramsPer30Min ?? 100)),
        equivalentGasMinutes: Math.max(0, Math.round(data.gasMinutes)),
      });
    }
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecipe(
  uid: string,
  id: string,
  data: Omit<Recipe, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/recipes/${id}`;
  const payload: Record<string, unknown> = {
    userId: uid,
    name: data.name.trim(),
    category: data.category.trim() || 'Bolos',
    yieldQuantity: clamp(data.yieldQuantity, 1, 100000),
    yieldUnit: data.yieldUnit.trim() || 'un',
    prepTimeMinutes: Math.max(0, Math.round(data.prepTimeMinutes)),
    gasMinutes: Math.max(0, Math.round(data.gasMinutes)),
    ovenTempCelsius: clampInt(data.ovenTempCelsius, 100, 320),
    packagingCost: Math.max(0, data.packagingCost),
    wastePercent: clamp(data.wastePercent, 0, 100),
    overheadPercent: clamp(data.overheadPercent, 0, 200),
    profitMarkupPercent: clamp(data.profitMarkupPercent, 0, 500),
    cardFeePercent: clamp(data.cardFeePercent, 0, 50),
    notes: data.notes ?? '',
    updatedAt: serverTimestamp(),
  };
  if (data.photoPath && data.photoPath.trim()) {
    payload.photoPath = data.photoPath.trim();
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'recipes', id), payload);
    if (
      data.gasEquipment !== undefined ||
      data.ovenMinutes !== undefined ||
      data.stoveMinutes !== undefined
    ) {
      saveGasSplit(uid, id, {
        gasEquipment: data.gasEquipment ?? 'OVEN',
        ovenMinutes: Math.max(0, Math.round(data.ovenMinutes ?? data.gasMinutes ?? 0)),
        stoveMinutes: Math.max(0, Math.round(data.stoveMinutes ?? 0)),
        stoveGramsPer30Min: Math.max(30, Math.min(400, data.stoveGramsPer30Min ?? 100)),
        equivalentGasMinutes: Math.max(0, Math.round(data.gasMinutes)),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function duplicateRecipe(
  uid: string,
  source: Recipe,
  sourceItems: RecipeItem[],
): Promise<string> {
  const newRecipeId = await createRecipe(uid, {
    name: `${source.name} (Cópia)`,
    category: source.category,
    yieldQuantity: source.yieldQuantity,
    yieldUnit: source.yieldUnit,
    prepTimeMinutes: source.prepTimeMinutes,
    gasMinutes: source.gasMinutes,
    ovenTempCelsius: source.ovenTempCelsius,
    packagingCost: source.packagingCost,
    wastePercent: source.wastePercent,
    overheadPercent: source.overheadPercent,
    profitMarkupPercent: source.profitMarkupPercent,
    cardFeePercent: source.cardFeePercent,
    notes: source.notes,
    photoPath: source.photoPath,
    gasEquipment: source.gasEquipment,
    ovenMinutes: source.ovenMinutes,
    stoveMinutes: source.stoveMinutes,
    stoveGramsPer30Min: source.stoveGramsPer30Min,
  });

  if (sourceItems.length > 0) {
    const path = `users/${uid}/recipe_items`;
    try {
      const batch = writeBatch(db);
      for (const item of sourceItems) {
        const itemRef = doc(collection(db, 'users', uid, 'recipe_items'));
        const itemPayload: Record<string, unknown> = {
          userId: uid,
          recipeId: newRecipeId,
          itemType: item.itemType,
          quantityUsed: Math.max(0.0001, item.quantityUsed),
          unitUsed: item.unitUsed,
          gasMinutes: clampInt(item.gasMinutes || 0, 0, 1440),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (item.itemType === 'INGREDIENT' && item.ingredientId) {
          itemPayload.ingredientId = item.ingredientId;
        }
        if (item.itemType === 'PRODUCT' && item.subRecipeId) {
          itemPayload.subRecipeId = item.subRecipeId;
        }
        batch.set(itemRef, itemPayload);
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return newRecipeId;
}

export async function deleteRecipeAndItems(
  uid: string,
  recipeId: string,
  allRecipeItems: RecipeItem[],
): Promise<void> {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'recipes', recipeId));

    const relatedItems = allRecipeItems.filter(
      (it) => it.recipeId === recipeId || it.subRecipeId === recipeId,
    );
    for (const item of relatedItems) {
      batch.delete(doc(db, 'users', uid, 'recipe_items', item.id));
    }
    await batch.commit();
    removeGasSplit(uid, recipeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addRecipeItem(
  uid: string,
  data: Omit<RecipeItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const path = `users/${uid}/recipe_items`;
  const payload: Record<string, unknown> = {
    userId: uid,
    recipeId: data.recipeId,
    itemType: data.itemType,
    quantityUsed: Math.max(0.0001, data.quantityUsed),
    unitUsed: data.unitUsed,
    gasMinutes: clampInt(data.gasMinutes || 0, 0, 1440),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.itemType === 'INGREDIENT' && data.ingredientId) {
    payload.ingredientId = data.ingredientId;
  } else if (data.itemType === 'PRODUCT' && data.subRecipeId) {
    payload.subRecipeId = data.subRecipeId;
  }

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'recipe_items'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecipeItem(
  uid: string,
  id: string,
  data: Pick<RecipeItem, 'quantityUsed' | 'unitUsed' | 'gasMinutes'>,
): Promise<void> {
  const path = `users/${uid}/recipe_items/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recipe_items', id), {
      userId: uid,
      quantityUsed: Math.max(0.0001, data.quantityUsed),
      unitUsed: data.unitUsed,
      gasMinutes: clampInt(data.gasMinutes || 0, 0, 1440),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecipeItem(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/recipe_items/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'recipe_items', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createQuote(
  uid: string,
  data: Omit<Quote, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const path = `users/${uid}/quotes`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'quotes'), {
      userId: uid,
      customerName: data.customerName.trim(),
      eventDateText: data.eventDateText.trim(),
      deliveryFee: Math.max(0, data.deliveryFee),
      discountAmount: Math.max(0, data.discountAmount),
      notes: data.notes ?? '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuote(
  uid: string,
  id: string,
  data: Omit<Quote, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/quotes/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'quotes', id), {
      userId: uid,
      customerName: data.customerName.trim(),
      eventDateText: data.eventDateText.trim(),
      deliveryFee: Math.max(0, data.deliveryFee),
      discountAmount: Math.max(0, data.discountAmount),
      notes: data.notes ?? '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuoteAndItems(
  uid: string,
  quoteId: string,
  quoteItems: QuoteItem[],
): Promise<void> {
  const path = `users/${uid}/quotes/${quoteId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'quotes', quoteId));
    for (const item of quoteItems.filter((it) => it.quoteId === quoteId)) {
      batch.delete(doc(db, 'users', uid, 'quote_items', item.id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addQuoteItem(
  uid: string,
  data: Omit<QuoteItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const path = `users/${uid}/quote_items`;
  const payload: Record<string, unknown> = {
    userId: uid,
    quoteId: data.quoteId,
    itemName: data.itemName.trim(),
    quantity: Math.max(1, Math.round(data.quantity)),
    unitCost: Math.max(0, data.unitCost),
    unitPrice: Math.max(0, data.unitPrice),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.recipeId && data.recipeId.trim()) {
    payload.recipeId = data.recipeId.trim();
  }

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'quote_items'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuoteItem(
  uid: string,
  id: string,
  data: Pick<QuoteItem, 'itemName' | 'quantity' | 'unitCost' | 'unitPrice'>,
): Promise<void> {
  const path = `users/${uid}/quote_items/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'quote_items', id), {
      userId: uid,
      itemName: data.itemName.trim(),
      quantity: Math.max(1, Math.round(data.quantity)),
      unitCost: Math.max(0, data.unitCost),
      unitPrice: Math.max(0, data.unitPrice),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuoteItem(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/quote_items/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'quote_items', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function normalizeFinancialDates(
  granularity: FinancialEntry['granularity'],
  monthKey: string,
  entryDate: string,
): { monthKey: string; entryDate: string } {
  const validMonth = /^\d{4}-\d{2}$/.test(monthKey)
    ? monthKey
    : new Date().toISOString().slice(0, 7);

  if (granularity === 'MONTHLY') {
    return {
      monthKey: validMonth,
      entryDate: `${validMonth}-01`,
    };
  }

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(entryDate)
    ? entryDate
    : `${validMonth}-01`;

  return {
    monthKey: validDate.slice(0, 7),
    entryDate: validDate,
  };
}

export async function createFinancialEntry(
  uid: string,
  data: Omit<FinancialEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const path = `users/${uid}/financial_entries`;
  const { monthKey, entryDate } = normalizeFinancialDates(
    data.granularity,
    data.monthKey,
    data.entryDate,
  );

  const payload: Record<string, unknown> = {
    userId: uid,
    type: data.type,
    granularity: data.granularity,
    monthKey,
    entryDate,
    title: data.title.trim().slice(0, 120),
    category: (data.category.trim() || 'Outros').slice(0, 60),
    amount: Math.max(0.01, Number(data.amount) || 0.01),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (data.ingredientId && data.ingredientId.trim()) {
    payload.ingredientId = data.ingredientId.trim();
  }
  if (typeof data.purchasedQuantity === 'number' && data.purchasedQuantity > 0) {
    payload.purchasedQuantity = data.purchasedQuantity;
  }
  if (typeof data.packageQuantity === 'number' && data.packageQuantity > 0) {
    payload.packageQuantity = data.packageQuantity;
  }
  if (data.packageUnit) {
    payload.packageUnit = data.packageUnit;
  }
  if (data.brand && data.brand.trim()) {
    payload.brand = data.brand.trim().slice(0, 100);
  }
  if (data.purchaseLocation && data.purchaseLocation.trim()) {
    payload.purchaseLocation = data.purchaseLocation.trim().slice(0, 120);
  }
  if (data.notes && data.notes.trim()) {
    payload.notes = data.notes.trim().slice(0, 500);
  }

  try {
    const docRef = await addDoc(
      collection(db, 'users', uid, 'financial_entries'),
      payload,
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFinancialEntry(
  uid: string,
  id: string,
  data: Omit<FinancialEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/financial_entries/${id}`;
  const { monthKey, entryDate } = normalizeFinancialDates(
    data.granularity,
    data.monthKey,
    data.entryDate,
  );

  const trimmedIngredientId = data.ingredientId?.trim() ?? '';
  const trimmedBrand = data.brand?.trim().slice(0, 100) ?? '';
  const trimmedLocation = data.purchaseLocation?.trim().slice(0, 120) ?? '';
  const trimmedNotes = data.notes?.trim().slice(0, 500) ?? '';

  const payload: Record<string, unknown> = {
    userId: uid,
    type: data.type,
    granularity: data.granularity,
    monthKey,
    entryDate,
    title: data.title.trim().slice(0, 120),
    category: (data.category.trim() || 'Outros').slice(0, 60),
    amount: Math.max(0.01, Number(data.amount) || 0.01),
    ingredientId: trimmedIngredientId ? trimmedIngredientId : deleteField(),
    purchasedQuantity:
      typeof data.purchasedQuantity === 'number' && data.purchasedQuantity > 0
        ? data.purchasedQuantity
        : deleteField(),
    packageQuantity:
      typeof data.packageQuantity === 'number' && data.packageQuantity > 0
        ? data.packageQuantity
        : deleteField(),
    packageUnit: data.packageUnit ? data.packageUnit : deleteField(),
    brand: trimmedBrand ? trimmedBrand : deleteField(),
    purchaseLocation: trimmedLocation ? trimmedLocation : deleteField(),
    notes: trimmedNotes ? trimmedNotes : deleteField(),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid, 'financial_entries', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFinancialEntry(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/financial_entries/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'financial_entries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function convertStockQuantity(
  quantity: number,
  fromUnit: MeasurementUnit,
  toUnit: MeasurementUnit,
): number {
  const safeQty = Number.isFinite(quantity) ? quantity : 0;
  if (fromUnit === toUnit) return safeQty;
  const from = parseUnitInfo(fromUnit);
  const to = parseUnitInfo(toUnit);
  if (from.family === to.family) {
    return safeQty * (from.factor / to.factor);
  }
  return safeQty;
}

export interface RecordStockMovementInput {
  existingIngredient?: Ingredient | null;
  productName: string;
  category: string;
  movementType: StockMovementType;
  unitsCount: number;
  unitQuantity: number;
  unit: MeasurementUnit;
  source: StockMovementSource;
  brand?: string;
  minStockAlert?: number;
  notes?: string;
}

export async function recordStockMovement(
  uid: string,
  input: RecordStockMovementInput,
): Promise<{ ingredientId: string; movementId: string; newStockQuantity: number }> {
  const trimmedName = input.productName.trim().slice(0, 120);
  const trimmedBrand = (input.brand ?? '').trim().slice(0, 80);
  const trimmedNotes = (input.notes ?? '').trim().slice(0, 300);
  const trimmedCategory = (input.category || 'Outros').trim() || 'Outros';

  const unitsCount = Math.max(0.0001, Number(input.unitsCount) || 0);
  const unitQuantity = Math.max(0.0001, Number(input.unitQuantity) || 0);
  const totalQuantity = Number((unitsCount * unitQuantity).toFixed(4));

  if (!trimmedName) {
    throw new Error('Informe o nome do produto.');
  }
  if (totalQuantity <= 0) {
    throw new Error('A quantidade total deve ser maior que zero.');
  }
  if (input.movementType === 'OUT' && !input.existingIngredient) {
    throw new Error('Selecione um insumo existente do catálogo para dar baixa.');
  }

  const batch = writeBatch(db);
  const movementRef = doc(collection(db, 'users', uid, 'stock_movements'));

  let targetIngredientId: string;
  let newStockQuantity: number;

  if (input.existingIngredient) {
    const ing = input.existingIngredient;
    targetIngredientId = ing.id;
    const ingRef = doc(db, 'users', uid, 'ingredients', ing.id);

    const currentStock = Math.max(0, Number(ing.stockQuantity) || 0);
    const delta = convertStockQuantity(totalQuantity, input.unit, ing.packageUnit);
    newStockQuantity =
      input.movementType === 'IN'
        ? Number((currentStock + delta).toFixed(4))
        : Number(Math.max(0, currentStock - delta).toFixed(4));

    const ingUpdate: Record<string, unknown> = {
      stockQuantity: newStockQuantity,
      updatedAt: serverTimestamp(),
    };
    if (trimmedBrand) {
      ingUpdate.brand = trimmedBrand;
    }
    if (
      typeof input.minStockAlert === 'number' &&
      Number.isFinite(input.minStockAlert)
    ) {
      ingUpdate.minStockAlert = Math.max(0, input.minStockAlert);
    }

    batch.update(ingRef, ingUpdate);
  } else {
    const newIngRef = doc(collection(db, 'users', uid, 'ingredients'));
    targetIngredientId = newIngRef.id;
    newStockQuantity = totalQuantity;

    const newIngPayload: Record<string, unknown> = {
      userId: uid,
      name: trimmedName,
      category: trimmedCategory,
      packageQuantity: unitQuantity,
      packageUnit: input.unit,
      packagePrice: 0,
      stockQuantity: totalQuantity,
      minStockAlert:
        typeof input.minStockAlert === 'number' && Number.isFinite(input.minStockAlert)
          ? Math.max(0, input.minStockAlert)
          : 0,
      purchaseLocation: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (trimmedBrand) {
      newIngPayload.brand = trimmedBrand;
    }

    batch.set(newIngRef, newIngPayload);
  }

  // Documento imutável estritamente conforme hasAll / hasOnly das regras do Firestore
  const movementPayload: Record<string, unknown> = {
    userId: uid,
    ingredientId: targetIngredientId,
    ingredientName: trimmedName,
    movementType: input.movementType,
    unitsCount,
    unitQuantity,
    totalQuantity,
    unit: input.unit,
    source: input.source,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (trimmedBrand) {
    movementPayload.brand = trimmedBrand;
  }
  if (trimmedNotes) {
    movementPayload.notes = trimmedNotes;
  }

  batch.set(movementRef, movementPayload);

  try {
    await batch.commit();
    return {
      ingredientId: targetIngredientId,
      movementId: movementRef.id,
      newStockQuantity,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/stock_movements`);
  }
}

export async function deleteStockMovement(uid: string, movementId: string): Promise<void> {
  const path = `users/${uid}/stock_movements/${movementId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'stock_movements', movementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type { StockMovement };

