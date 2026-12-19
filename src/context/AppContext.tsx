import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firebaseErrors';
import {
  calculateGasCostPerMinute,
  createDefaultBusinessSettings,
  DEFAULT_INGREDIENT_CATEGORIES,
  DEFAULT_PRODUCT_CATEGORIES,
} from '../lib/pricing';
import { loadGasSplit } from '../lib/gasSplitStorage';
import type {
  BusinessSettings,
  FinancialEntry,
  GasCylinderType,
  GasEquipmentMode,
  Ingredient,
  MeasurementUnit,
  Quote,
  QuoteItem,
  Recipe,
  RecipeItem,
  StockMovement,
  StockMovementSource,
  StockMovementType,
  ThemeMode,
} from '../types/models';

export type AppTab =
  | 'dashboard'
  | 'cashier'
  | 'recipes'
  | 'ingredients'
  | 'quotes'
  | 'settings';

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  settings: BusinessSettings;
  settingsExists: boolean;
  ingredients: Ingredient[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
  quotes: Quote[];
  quoteItems: QuoteItem[];
  financialEntries: FinancialEntry[];
  stockMovements: StockMovement[];
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  selectedRecipeId: string | null;
  setSelectedRecipeId: (id: string | null) => void;
  selectedQuoteId: string | null;
  setSelectedQuoteId: (id: string | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeUnit(unit: unknown): MeasurementUnit {
  if (unit === 'g' || unit === 'kg' || unit === 'ml' || unit === 'L' || unit === 'un') {
    return unit;
  }
  return 'g';
}

function normalizeCylinder(type: unknown): GasCylinderType {
  if (type === 'P5' || type === 'P8' || type === 'P13' || type === 'P20' || type === 'P45') {
    return type;
  }
  return 'P13';
}

function normalizeThemeMode(mode: unknown): ThemeMode {
  if (mode === 'LIGHT' || mode === 'DARK' || mode === 'SYSTEM') {
    return mode;
  }
  return 'SYSTEM';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [settings, setSettings] = useState<BusinessSettings>(() =>
    createDefaultBusinessSettings(''),
  );
  const [settingsExists, setSettingsExists] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeItems, setRecipeItems] = useState<RecipeItem[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>([]);
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);

  const [loadedFlags, setLoadedFlags] = useState({
    settings: false,
    ingredients: false,
    recipes: false,
    recipeItems: false,
    quotes: false,
    quoteItems: false,
    financialEntries: false,
    stockMovements: false,
  });

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Sincroniza tema LIGHT / DARK / SYSTEM com <html class="dark">
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const mode = settings.themeMode;
      const shouldBeDark =
        mode === 'DARK' || (mode === 'SYSTEM' && mediaQuery.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [settings.themeMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setSettings(createDefaultBusinessSettings(''));
        setSettingsExists(false);
        setIngredients([]);
        setRecipes([]);
        setRecipeItems([]);
        setQuotes([]);
        setQuoteItems([]);
        setFinancialEntries([]);
        setStockMovements([]);
        setLoadedFlags({
          settings: false,
          ingredients: false,
          recipes: false,
          recipeItems: false,
          quotes: false,
          quoteItems: false,
          financialEntries: false,
          stockMovements: false,
        });
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const settingsPath = `users/${uid}/settings/business`;
    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'settings', 'business'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const parsed: BusinessSettings = {
            userId: typeof d.userId === 'string' ? d.userId : uid,
            businessName:
              typeof d.businessName === 'string' && d.businessName.trim()
                ? d.businessName
                : 'Minha Confeitaria',
            hourlyRate: Number(d.hourlyRate) || 0,
            gasCostPerMinute: Number(d.gasCostPerMinute) || 0,
            gasCylinderType: normalizeCylinder(d.gasCylinderType),
            gasCylinderPrice: Number(d.gasCylinderPrice) || 0,
            gasGramsPer30MinAt180: Number(d.gasGramsPer30MinAt180) || 150,
            defaultOvenTempCelsius: Number(d.defaultOvenTempCelsius) || 180,
            defaultOverheadPercent: Number(d.defaultOverheadPercent) || 0,
            defaultProfitMarkupPercent: Number(d.defaultProfitMarkupPercent) || 0,
            defaultCardFeePercent: Number(d.defaultCardFeePercent) || 0,
            themeMode: normalizeThemeMode(d.themeMode),
            productCategories: Array.isArray(d.productCategories) && d.productCategories.length > 0
              ? d.productCategories.map(String)
              : [...DEFAULT_PRODUCT_CATEGORIES],
            ingredientCategories:
              Array.isArray(d.ingredientCategories) && d.ingredientCategories.length > 0
                ? d.ingredientCategories.map(String)
                : [...DEFAULT_INGREDIENT_CATEGORIES],
            createdAt: (d.createdAt as Timestamp | undefined) ?? null,
            updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
          };
          if (!parsed.gasCostPerMinute) {
            parsed.gasCostPerMinute = calculateGasCostPerMinute(
              parsed,
              parsed.defaultOvenTempCelsius,
            );
          }
          setSettings(parsed);
          setSettingsExists(true);
        } else {
          setSettings(createDefaultBusinessSettings(uid));
          setSettingsExists(false);
        }
        setLoadedFlags((prev) => ({ ...prev, settings: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, settingsPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const ingredientsPath = `users/${uid}/ingredients`;
    const unsubIngredients = onSnapshot(
      query(collection(db, 'users', uid, 'ingredients'), orderBy('name', 'asc')),
      (snap) => {
        setIngredients(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              name: String(d.name ?? ''),
              category: String(d.category ?? 'Outros'),
              packageQuantity: Number(d.packageQuantity) || 1,
              packageUnit: normalizeUnit(d.packageUnit),
              packagePrice: Number(d.packagePrice) || 0,
              brand: typeof d.brand === 'string' && d.brand.trim() ? d.brand.trim() : undefined,
              purchaseLocation:
                typeof d.purchaseLocation === 'string' && d.purchaseLocation.trim()
                  ? d.purchaseLocation.trim()
                  : undefined,
              stockQuantity:
                typeof d.stockQuantity === 'number' && Number.isFinite(d.stockQuantity)
                  ? Math.max(0, d.stockQuantity)
                  : undefined,
              minStockAlert:
                typeof d.minStockAlert === 'number' && Number.isFinite(d.minStockAlert)
                  ? Math.max(0, d.minStockAlert)
                  : undefined,
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, ingredients: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, ingredientsPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const recipesPath = `users/${uid}/recipes`;
    const unsubRecipes = onSnapshot(
      query(collection(db, 'users', uid, 'recipes'), orderBy('name', 'asc')),
      (snap) => {
        setRecipes(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const rawGasMinutes = Number(d.gasMinutes) || 0;
            const localSplit = loadGasSplit(uid, docSnap.id, rawGasMinutes);
            const remoteEquipment: GasEquipmentMode | undefined =
              d.gasEquipment === 'OVEN' ||
              d.gasEquipment === 'STOVE' ||
              d.gasEquipment === 'BOTH'
                ? d.gasEquipment
                : undefined;

            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              name: String(d.name ?? ''),
              category: String(d.category ?? 'Bolos'),
              yieldQuantity: Number(d.yieldQuantity) || 1,
              yieldUnit: String(d.yieldUnit ?? 'un'),
              prepTimeMinutes: Number(d.prepTimeMinutes) || 0,
              gasMinutes: rawGasMinutes,
              ovenTempCelsius: Number(d.ovenTempCelsius) || 180,
              packagingCost: Number(d.packagingCost) || 0,
              wastePercent: Number(d.wastePercent) || 0,
              overheadPercent: Number(d.overheadPercent) || 0,
              profitMarkupPercent: Number(d.profitMarkupPercent) || 0,
              cardFeePercent: Number(d.cardFeePercent) || 0,
              notes: String(d.notes ?? ''),
              photoPath: typeof d.photoPath === 'string' ? d.photoPath : undefined,
              gasEquipment: remoteEquipment ?? localSplit?.gasEquipment,
              ovenMinutes:
                typeof d.ovenMinutes === 'number'
                  ? d.ovenMinutes
                  : localSplit?.ovenMinutes,
              stoveMinutes:
                typeof d.stoveMinutes === 'number'
                  ? d.stoveMinutes
                  : localSplit?.stoveMinutes,
              stoveGramsPer30Min:
                typeof d.stoveGramsPer30Min === 'number'
                  ? d.stoveGramsPer30Min
                  : localSplit?.stoveGramsPer30Min,
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, recipes: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, recipesPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const recipeItemsPath = `users/${uid}/recipe_items`;
    const unsubRecipeItems = onSnapshot(
      collection(db, 'users', uid, 'recipe_items'),
      (snap) => {
        setRecipeItems(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              recipeId: String(d.recipeId ?? ''),
              itemType: d.itemType === 'PRODUCT' ? 'PRODUCT' : 'INGREDIENT',
              ingredientId: typeof d.ingredientId === 'string' ? d.ingredientId : undefined,
              subRecipeId: typeof d.subRecipeId === 'string' ? d.subRecipeId : undefined,
              quantityUsed: Number(d.quantityUsed) || 0,
              unitUsed: normalizeUnit(d.unitUsed),
              gasMinutes: Number(d.gasMinutes) || 0,
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, recipeItems: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, recipeItemsPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const quotesPath = `users/${uid}/quotes`;
    const unsubQuotes = onSnapshot(
      query(collection(db, 'users', uid, 'quotes'), orderBy('updatedAt', 'desc')),
      (snap) => {
        setQuotes(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              customerName: String(d.customerName ?? ''),
              eventDateText: String(d.eventDateText ?? ''),
              deliveryFee: Number(d.deliveryFee) || 0,
              discountAmount: Number(d.discountAmount) || 0,
              notes: String(d.notes ?? ''),
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, quotes: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, quotesPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const quoteItemsPath = `users/${uid}/quote_items`;
    const unsubQuoteItems = onSnapshot(
      collection(db, 'users', uid, 'quote_items'),
      (snap) => {
        setQuoteItems(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              quoteId: String(d.quoteId ?? ''),
              recipeId: typeof d.recipeId === 'string' ? d.recipeId : undefined,
              itemName: String(d.itemName ?? ''),
              quantity: Math.max(1, Math.round(Number(d.quantity) || 1)),
              unitCost: Number(d.unitCost) || 0,
              unitPrice: Number(d.unitPrice) || 0,
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, quoteItems: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, quoteItemsPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const financialPath = `users/${uid}/financial_entries`;
    const unsubFinancial = onSnapshot(
      query(collection(db, 'users', uid, 'financial_entries'), orderBy('entryDate', 'desc')),
      (snap) => {
        setFinancialEntries(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const entryDate = String(d.entryDate ?? '');
            const monthKey =
              typeof d.monthKey === 'string' && /^\d{4}-\d{2}$/.test(d.monthKey)
                ? d.monthKey
                : entryDate.slice(0, 7);
            const rawUnit = d.packageUnit;
            const packageUnit =
              rawUnit === 'g' ||
              rawUnit === 'kg' ||
              rawUnit === 'ml' ||
              rawUnit === 'L' ||
              rawUnit === 'un'
                ? rawUnit
                : undefined;

            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              type: d.type === 'INCOME' ? 'INCOME' : 'EXPENSE',
              granularity: d.granularity === 'MONTHLY' ? 'MONTHLY' : 'DAILY',
              monthKey,
              entryDate,
              title: String(d.title ?? ''),
              category: String(d.category ?? 'Outros'),
              amount: Number(d.amount) || 0,
              ingredientId:
                typeof d.ingredientId === 'string' && d.ingredientId.trim()
                  ? d.ingredientId.trim()
                  : undefined,
              purchasedQuantity:
                typeof d.purchasedQuantity === 'number' && d.purchasedQuantity > 0
                  ? d.purchasedQuantity
                  : undefined,
              packageQuantity:
                typeof d.packageQuantity === 'number' && d.packageQuantity > 0
                  ? d.packageQuantity
                  : undefined,
              packageUnit,
              brand:
                typeof d.brand === 'string' && d.brand.trim()
                  ? d.brand.trim()
                  : undefined,
              purchaseLocation:
                typeof d.purchaseLocation === 'string' && d.purchaseLocation.trim()
                  ? d.purchaseLocation.trim()
                  : undefined,
              notes:
                typeof d.notes === 'string' && d.notes.trim()
                  ? d.notes.trim()
                  : undefined,
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, financialEntries: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, financialPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const stockMovementsPath = `users/${uid}/stock_movements`;
    const unsubStockMovements = onSnapshot(
      query(
        collection(db, 'users', uid, 'stock_movements'),
        orderBy('createdAt', 'desc'),
        limit(150),
      ),
      (snap) => {
        setStockMovements(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const movementType: StockMovementType =
              d.movementType === 'OUT' ? 'OUT' : 'IN';
            const source: StockMovementSource =
              d.source === 'AI_PHOTO' ? 'AI_PHOTO' : 'MANUAL';
            return {
              id: docSnap.id,
              userId: typeof d.userId === 'string' ? d.userId : uid,
              ingredientId: String(d.ingredientId ?? ''),
              ingredientName: String(d.ingredientName ?? ''),
              movementType,
              unitsCount: Number(d.unitsCount) || 0,
              unitQuantity: Number(d.unitQuantity) || 0,
              totalQuantity: Number(d.totalQuantity) || 0,
              unit: normalizeUnit(d.unit),
              source,
              brand:
                typeof d.brand === 'string' && d.brand.trim()
                  ? d.brand.trim()
                  : undefined,
              notes:
                typeof d.notes === 'string' && d.notes.trim()
                  ? d.notes.trim()
                  : undefined,
              createdAt: (d.createdAt as Timestamp | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
            };
          }),
        );
        setLoadedFlags((prev) => ({ ...prev, stockMovements: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, stockMovementsPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => {
      unsubSettings();
      unsubIngredients();
      unsubRecipes();
      unsubRecipeItems();
      unsubQuotes();
      unsubQuoteItems();
      unsubFinancial();
      unsubStockMovements();
    };
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erro ao entrar com Google.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('A janela de login foi fechada antes da conclusão.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('O navegador bloqueou o pop-up de login. Permita pop-ups e tente novamente.');
      } else {
        setAuthError('Não foi possível autenticar com o Google. Tente novamente.');
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const dataLoading = useMemo(() => {
    if (!user) return false;
    return !(
      loadedFlags.settings &&
      loadedFlags.ingredients &&
      loadedFlags.recipes &&
      loadedFlags.recipeItems &&
      loadedFlags.quotes &&
      loadedFlags.quoteItems &&
      loadedFlags.financialEntries &&
      loadedFlags.stockMovements
    );
  }, [user, loadedFlags]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authReady,
      dataLoading,
      authError,
      signInWithGoogle,
      signOutUser,
      settings,
      settingsExists,
      ingredients,
      recipes,
      recipeItems,
      quotes,
      quoteItems,
      financialEntries,
      stockMovements,
      activeTab,
      setActiveTab,
      selectedRecipeId,
      setSelectedRecipeId,
      selectedQuoteId,
      setSelectedQuoteId,
      toastMessage,
      showToast,
    }),
    [
      user,
      authReady,
      dataLoading,
      authError,
      signInWithGoogle,
      signOutUser,
      settings,
      settingsExists,
      ingredients,
      recipes,
      recipeItems,
      quotes,
      quoteItems,
      financialEntries,
      stockMovements,
      activeTab,
      selectedRecipeId,
      selectedQuoteId,
      toastMessage,
      showToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp deve ser usado dentro de AppProvider');
  }
  return ctx;
}
