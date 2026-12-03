import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Flame, LogOut, Plus, Save, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { saveBusinessSettings } from '../lib/firestoreService';
import {
  calculateGasDetails,
  CYLINDER_LABELS,
  formatBRL,
  formatBRLPrecise,
  formatNumber,
} from '../lib/pricing';
import type { GasCylinderType, ThemeMode } from '../types/models';

const CYLINDER_TYPES: GasCylinderType[] = ['P5', 'P8', 'P13', 'P20', 'P45'];
const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'SYSTEM', label: 'Automático (sistema)' },
  { value: 'LIGHT', label: 'Claro' },
  { value: 'DARK', label: 'Escuro' },
];

export function SettingsView() {
  const {
    user,
    settings,
    settingsExists,
    signOutUser,
    showToast,
  } = useApp();

  const [businessName, setBusinessName] = useState(settings.businessName);
  const [hourlyRate, setHourlyRate] = useState(String(settings.hourlyRate));
  const [gasCylinderType, setGasCylinderType] = useState<GasCylinderType>(
    settings.gasCylinderType,
  );
  const [gasCylinderPrice, setGasCylinderPrice] = useState(
    String(settings.gasCylinderPrice),
  );
  const [gasGramsPer30MinAt180, setGasGramsPer30MinAt180] = useState(
    String(settings.gasGramsPer30MinAt180),
  );
  const [defaultOvenTempCelsius, setDefaultOvenTempCelsius] = useState(
    String(settings.defaultOvenTempCelsius),
  );
  const [defaultOverheadPercent, setDefaultOverheadPercent] = useState(
    String(settings.defaultOverheadPercent),
  );
  const [defaultProfitMarkupPercent, setDefaultProfitMarkupPercent] = useState(
    String(settings.defaultProfitMarkupPercent),
  );
  const [defaultCardFeePercent, setDefaultCardFeePercent] = useState(
    String(settings.defaultCardFeePercent),
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>(settings.themeMode);
  const [productCategories, setProductCategories] = useState<string[]>(
    settings.productCategories,
  );
  const [ingredientCategories, setIngredientCategories] = useState<string[]>(
    settings.ingredientCategories,
  );
  const [newProductCat, setNewProductCat] = useState('');
  const [newIngredientCat, setNewIngredientCat] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBusinessName(settings.businessName);
    setHourlyRate(String(settings.hourlyRate));
    setGasCylinderType(settings.gasCylinderType);
    setGasCylinderPrice(String(settings.gasCylinderPrice));
    setGasGramsPer30MinAt180(String(settings.gasGramsPer30MinAt180));
    setDefaultOvenTempCelsius(String(settings.defaultOvenTempCelsius));
    setDefaultOverheadPercent(String(settings.defaultOverheadPercent));
    setDefaultProfitMarkupPercent(String(settings.defaultProfitMarkupPercent));
    setDefaultCardFeePercent(String(settings.defaultCardFeePercent));
    setThemeMode(settings.themeMode);
    setProductCategories(settings.productCategories);
    setIngredientCategories(settings.ingredientCategories);
  }, [settings]);

  const gasPreview = useMemo(() => {
    const draft = {
      ...settings,
      gasCylinderType,
      gasCylinderPrice: Math.max(0, Number(gasCylinderPrice) || 0),
      gasGramsPer30MinAt180: Math.max(
        50,
        Math.min(600, Number(gasGramsPer30MinAt180) || 150),
      ),
      defaultOvenTempCelsius: Math.max(
        100,
        Math.min(320, Math.round(Number(defaultOvenTempCelsius) || 180)),
      ),
    };
    const at180 = calculateGasDetails(draft, 180, 60);
    const atDefault = calculateGasDetails(draft, draft.defaultOvenTempCelsius, 60);
    return { at180, atDefault, defaultTemp: draft.defaultOvenTempCelsius };
  }, [
    settings,
    gasCylinderType,
    gasCylinderPrice,
    gasGramsPer30MinAt180,
    defaultOvenTempCelsius,
  ]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveBusinessSettings(
        user.uid,
        {
          ...settings,
          userId: user.uid,
          businessName: businessName.trim() || 'Minha Confeitaria',
          hourlyRate: Math.max(0, Number(hourlyRate) || 0),
          gasCylinderType,
          gasCylinderPrice: Math.max(0, Number(gasCylinderPrice) || 0),
          gasGramsPer30MinAt180: Math.max(
            50,
            Math.min(600, Number(gasGramsPer30MinAt180) || 150),
          ),
          defaultOvenTempCelsius: Math.max(
            100,
            Math.min(320, Math.round(Number(defaultOvenTempCelsius) || 180)),
          ),
          defaultOverheadPercent: Math.max(
            0,
            Math.min(200, Number(defaultOverheadPercent) || 0),
          ),
          defaultProfitMarkupPercent: Math.max(
            0,
            Math.min(500, Number(defaultProfitMarkupPercent) || 0),
          ),
          defaultCardFeePercent: Math.max(
            0,
            Math.min(50, Number(defaultCardFeePercent) || 0),
          ),
          themeMode,
          productCategories,
          ingredientCategories,
        },
        settingsExists,
      );
      showToast('Configurações salvas e sincronizadas.');
    } finally {
      setSaving(false);
    }
  };

  const addProductCategory = () => {
    const val = newProductCat.trim();
    if (!val || productCategories.includes(val)) return;
    setProductCategories((prev) => [...prev, val]);
    setNewProductCat('');
  };

  const addIngredientCategory = () => {
    const val = newIngredientCat.trim();
    if (!val || ingredientCategories.includes(val)) return;
    setIngredientCategories((prev) => [...prev, val]);
    setNewIngredientCat('');
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            Configurações da Confeitaria
          </h1>
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            Parâmetros de mão de obra, botijão de gás, margens padrão e categorias sincronizados com o app Android.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar configurações'}
        </button>
      </div>

      {/* Identidade & Mão de obra */}
      <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
          Dados do ateliê e hora trabalhada
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Nome da confeitaria
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Valor da hora trabalhada (R$/h)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>
        </div>
      </section>

      {/* Botijão de gás */}
      <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
          <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            Botijão de gás e consumo do forno
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Tipo de botijão
            </label>
            <select
              value={gasCylinderType}
              onChange={(e) => setGasCylinderType(e.target.value as GasCylinderType)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
            >
              {CYLINDER_TYPES.map((type) => (
                <option key={type} value={type}>
                  {CYLINDER_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Preço do botijão (R$)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={gasCylinderPrice}
              onChange={(e) => setGasCylinderPrice(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Consumo a 180°C (g / 30 min)
            </label>
            <input
              type="number"
              min="50"
              max="600"
              step="5"
              value={gasGramsPer30MinAt180}
              onChange={(e) => setGasGramsPer30MinAt180(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Temp. padrão (°C)
            </label>
            <input
              type="number"
              min="100"
              max="320"
              step="5"
              value={defaultOvenTempCelsius}
              onChange={(e) => setDefaultOvenTempCelsius(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-xl bg-[#F5EFE6] dark:bg-[#2A1F1B] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs">
          <div>
            <p className="text-[#6E5A50] dark:text-[#B9A69C]">Custo por grama</p>
            <p className="font-mono tabular-nums text-sm font-semibold mt-0.5">
              {formatBRLPrecise(gasPreview.at180.costPerGram)} / g
            </p>
          </div>
          <div>
            <p className="text-[#6E5A50] dark:text-[#B9A69C]">
              Custo por minuto ({gasPreview.defaultTemp}°C)
            </p>
            <p className="font-mono tabular-nums text-sm font-semibold mt-0.5">
              {formatBRLPrecise(gasPreview.atDefault.costPerMinute)} / min
            </p>
          </div>
          <div>
            <p className="text-[#6E5A50] dark:text-[#B9A69C]">
              1 hora de forno ({gasPreview.defaultTemp}°C)
            </p>
            <p className="font-mono tabular-nums text-sm font-semibold mt-0.5">
              {formatBRL(gasPreview.atDefault.gasCost)} (
              {formatNumber(gasPreview.atDefault.gramsPer30Min * 2)} g)
            </p>
          </div>
        </div>
      </section>

      {/* Margens Padrão */}
      <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
          Margens padrão para novas receitas
        </h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Custos indiretos padrão (%)
            </label>
            <input
              type="number"
              min="0"
              max="200"
              step="0.5"
              value={defaultOverheadPercent}
              onChange={(e) => setDefaultOverheadPercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Lucro / Markup padrão (%)
            </label>
            <input
              type="number"
              min="0"
              max="500"
              step="1"
              value={defaultProfitMarkupPercent}
              onChange={(e) => setDefaultProfitMarkupPercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
              Taxa de cartão padrão (%)
            </label>
            <input
              type="number"
              min="0"
              max="50"
              step="0.01"
              value={defaultCardFeePercent}
              onChange={(e) => setDefaultCardFeePercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
            />
          </div>
        </div>
      </section>

      {/* Categorias Editáveis */}
      <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-6">
        <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
          Categorias
        </h2>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#6E5A50] dark:text-[#B9A69C]">
              Categorias de Produtos e Receitas
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newProductCat}
                onChange={(e) => setNewProductCat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addProductCategory();
                  }
                }}
                placeholder="Nova categoria de produto..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm"
              />
              <button
                type="button"
                onClick={addProductCategory}
                className="px-3 py-2 rounded-lg bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <ul className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-lg">
              {productCategories.map((cat) => (
                <li
                  key={cat}
                  className="px-3.5 py-2 flex items-center justify-between text-sm"
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setProductCategories((prev) => prev.filter((c) => c !== cat))
                    }
                    aria-label={`Remover categoria ${cat}`}
                    className="p-1 text-[#6E5A50] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#6E5A50] dark:text-[#B9A69C]">
              Categorias de Insumos
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newIngredientCat}
                onChange={(e) => setNewIngredientCat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addIngredientCategory();
                  }
                }}
                placeholder="Nova categoria de insumo..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm"
              />
              <button
                type="button"
                onClick={addIngredientCategory}
                className="px-3 py-2 rounded-lg bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <ul className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-lg">
              {ingredientCategories.map((cat) => (
                <li
                  key={cat}
                  className="px-3.5 py-2 flex items-center justify-between text-sm"
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredientCategories((prev) =>
                        prev.filter((c) => c !== cat),
                      )
                    }
                    aria-label={`Remover categoria ${cat}`}
                    className="p-1 text-[#6E5A50] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Tema e Conta Google */}
      <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
        <div className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            Aparência
          </h2>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setThemeMode(opt.value)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  themeMode === opt.value
                    ? 'bg-[#B91C4A] border-[#B91C4A] text-white'
                    : 'bg-[#FBF8F3] dark:bg-[#16100E] border-[#E7DDD0] dark:border-[#3A2C26] text-[#6E5A50] dark:text-[#B9A69C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-[#E7DDD0] dark:border-[#3A2C26] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Usuário'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-[#E7DDD0] dark:border-[#3A2C26]"
              />
            ) : null}
            <div>
              <p className="text-sm font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                {user?.displayName || 'Conta Google conectada'}
              </p>
              <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                {user?.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] text-xs font-medium text-[#B91C1C] dark:text-[#F87171] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta Google
          </button>
        </div>
      </section>
    </form>
  );
}
