import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Camera,
  ImagePlus,
  Link2,
  Loader2,
  Sparkles,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  convertStockQuantity,
  recordStockMovement,
} from '../lib/firestoreService';
import { formatNumber } from '../lib/pricing';
import type {
  Ingredient,
  MeasurementUnit,
  StockAiIdentificationResult,
  StockMovementSource,
  StockMovementType,
} from '../types/models';

const UNITS: { value: MeasurementUnit; label: string }[] = [
  { value: 'g', label: 'Gramas (g)' },
  { value: 'kg', label: 'Quilos (kg)' },
  { value: 'ml', label: 'Mililitros (ml)' },
  { value: 'L', label: 'Litros (L)' },
  { value: 'un', label: 'Unidade (un)' },
];

interface StockMovementModalProps {
  isOpen: boolean;
  initialType: StockMovementType;
  initialIngredient: Ingredient | null;
  onClose: () => void;
}

async function compressImageToJpeg(file: File): Promise<{
  dataUrl: string;
  base64: string;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido ou corrompido.'));
      img.onload = () => {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Falha ao preparar imagem para análise.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const commaIndex = dataUrl.indexOf(',');
        const base64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;
        resolve({ dataUrl, base64, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

function parseDecimalInput(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return NaN;
  return Number(normalized);
}

export function StockMovementModal({
  isOpen,
  initialType,
  initialIngredient,
  onClose,
}: StockMovementModalProps) {
  const { user, settings, ingredients, showToast } = useApp();

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [movementType, setMovementType] = useState<StockMovementType>(initialType);
  const [linkedIngredientId, setLinkedIngredientId] = useState<string>('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Outros');
  const [unitsCount, setUnitsCount] = useState('1');
  const [unitQuantity, setUnitQuantity] = useState('1');
  const [unit, setUnit] = useState<MeasurementUnit>('un');
  const [minStockAlert, setMinStockAlert] = useState('');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState<StockMovementSource>('MANUAL');

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string>('image/jpeg');
  const [hint, setHint] = useState('');
  const [identifying, setIdentifying] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccessMessage, setAiSuccessMessage] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(settings.ingredientCategories);
    for (const ing of ingredients) {
      if (ing.category) set.add(ing.category);
    }
    if (set.size === 0) set.add('Outros');
    return Array.from(set);
  }, [settings.ingredientCategories, ingredients]);

  const linkedIngredient = useMemo(
    () => ingredients.find((ing) => ing.id === linkedIngredientId) ?? null,
    [ingredients, linkedIngredientId],
  );

  useEffect(() => {
    if (!isOpen) return;
    setMovementType(initialType);
    setAiError(null);
    setAiSuccessMessage(null);
    setFormError(null);
    setIdentifying(false);
    setSaving(false);
    setPhotoPreviewUrl(null);
    setPhotoBase64(null);
    setPhotoMimeType('image/jpeg');
    setHint('');
    setSource('MANUAL');
    setNotes('');

    if (initialIngredient) {
      setLinkedIngredientId(initialIngredient.id);
      setProductName(initialIngredient.name);
      setBrand(initialIngredient.brand ?? '');
      setCategory(initialIngredient.category || categories[0] || 'Outros');
      setUnitsCount('1');
      setUnitQuantity(String(initialIngredient.packageQuantity));
      setUnit(initialIngredient.packageUnit);
      setMinStockAlert(
        typeof initialIngredient.minStockAlert === 'number' &&
          initialIngredient.minStockAlert > 0
          ? String(initialIngredient.minStockAlert)
          : '',
      );
    } else {
      setLinkedIngredientId('');
      setProductName('');
      setBrand('');
      setCategory(categories[0] || 'Outros');
      setUnitsCount('1');
      setUnitQuantity('1');
      setUnit('un');
      setMinStockAlert('');
    }
  }, [isOpen, initialType, initialIngredient, categories]);

  const handleSelectLinkedIngredient = (id: string) => {
    setLinkedIngredientId(id);
    setFormError(null);
    if (!id) {
      return;
    }
    const found = ingredients.find((item) => item.id === id);
    if (!found) return;
    setProductName(found.name);
    setBrand(found.brand ?? '');
    setCategory(found.category || categories[0] || 'Outros');
    setUnitQuantity(String(found.packageQuantity));
    setUnit(found.packageUnit);
    setMinStockAlert(
      typeof found.minStockAlert === 'number' && found.minStockAlert > 0
        ? String(found.minStockAlert)
        : '',
    );
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAiError(null);
    setAiSuccessMessage(null);
    try {
      const compressed = await compressImageToJpeg(file);
      setPhotoPreviewUrl(compressed.dataUrl);
      setPhotoBase64(compressed.base64);
      setPhotoMimeType(compressed.mimeType);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Erro ao processar a foto selecionada.',
      );
    }
  };

  const handleRemovePhoto = () => {
    setPhotoPreviewUrl(null);
    setPhotoBase64(null);
    setAiError(null);
    setAiSuccessMessage(null);
  };

  const handleIdentifyWithAi = async () => {
    if (!photoBase64) {
      setAiError('Tire ou selecione uma foto antes de identificar com IA.');
      return;
    }

    setIdentifying(true);
    setAiError(null);
    setAiSuccessMessage(null);
    setFormError(null);

    try {
      const response = await fetch('/api/stock/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photoBase64,
          mimeType: photoMimeType,
          movementType,
          hint: hint.trim(),
          categories,
          catalog: ingredients.map((ing) => ({
            id: ing.id,
            name: ing.name,
            brand: ing.brand,
            category: ing.category,
            packageQuantity: ing.packageQuantity,
            packageUnit: ing.packageUnit,
            stockQuantity: ing.stockQuantity ?? 0,
          })),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'A rota de leitura por IA não está disponível neste endereço. Preencha os dados manualmente ou use o app pelo servidor completo.',
        );
      }

      const payload = (await response.json()) as Partial<StockAiIdentificationResult> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.error || 'Não foi possível identificar o produto pela foto.',
        );
      }

      const matched = payload.matchedIngredientId
        ? ingredients.find((item) => item.id === payload.matchedIngredientId) ?? null
        : null;

      if (matched) {
        setLinkedIngredientId(matched.id);
        setProductName(matched.name);
        setBrand((payload.brand || matched.brand || '').trim());
        setCategory(matched.category || payload.category || categories[0] || 'Outros');
        setMinStockAlert(
          typeof matched.minStockAlert === 'number' && matched.minStockAlert > 0
            ? String(matched.minStockAlert)
            : '',
        );
      } else {
        setLinkedIngredientId('');
        if (payload.productName) setProductName(payload.productName);
        if (payload.brand) setBrand(payload.brand);
        if (payload.category) setCategory(payload.category);
      }

      if (typeof payload.packageQuantity === 'number' && payload.packageQuantity > 0) {
        setUnitQuantity(String(payload.packageQuantity));
      }
      if (
        payload.packageUnit === 'g' ||
        payload.packageUnit === 'kg' ||
        payload.packageUnit === 'ml' ||
        payload.packageUnit === 'L' ||
        payload.packageUnit === 'un'
      ) {
        setUnit(payload.packageUnit);
      }
      if (typeof payload.unitsCount === 'number' && payload.unitsCount > 0) {
        setUnitsCount(String(payload.unitsCount));
      }
      if (typeof payload.notes === 'string') {
        setNotes(payload.notes);
      }

      setSource('AI_PHOTO');
      setAiSuccessMessage(
        matched
          ? `Produto identificado e vinculado a "${matched.name}". Confira os dados antes de confirmar.`
          : 'Produto identificado pela foto. Confira os campos abaixo antes de confirmar.',
      );
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Erro ao consultar o serviço de IA. Você pode preencher os dados manualmente.',
      );
    } finally {
      setIdentifying(false);
    }
  };

  const parsedUnitsCount = parseDecimalInput(unitsCount);
  const parsedUnitQty = parseDecimalInput(unitQuantity);
  const validAmounts =
    Number.isFinite(parsedUnitsCount) &&
    parsedUnitsCount > 0 &&
    Number.isFinite(parsedUnitQty) &&
    parsedUnitQty > 0;
  const totalMovement = validAmounts
    ? Number((parsedUnitsCount * parsedUnitQty).toFixed(4))
    : 0;

  const balancePreview = useMemo(() => {
    if (!validAmounts || totalMovement <= 0) return null;
    if (linkedIngredient) {
      const current = Math.max(0, linkedIngredient.stockQuantity ?? 0);
      const delta = convertStockQuantity(
        totalMovement,
        unit,
        linkedIngredient.packageUnit,
      );
      const next =
        movementType === 'IN'
          ? Number((current + delta).toFixed(4))
          : Number(Math.max(0, current - delta).toFixed(4));
      return {
        current,
        next,
        displayUnit: linkedIngredient.packageUnit,
        delta: Number(delta.toFixed(4)),
        isNew: false,
      };
    }
    if (movementType === 'IN') {
      return {
        current: 0,
        next: totalMovement,
        displayUnit: unit,
        delta: totalMovement,
        isNew: true,
      };
    }
    return null;
  }, [validAmounts, totalMovement, linkedIngredient, unit, movementType]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmedName = productName.trim();
    if (!trimmedName) {
      setFormError('Informe o nome do produto.');
      return;
    }
    if (!validAmounts || totalMovement <= 0) {
      setFormError('Quantidade e tamanho da embalagem devem ser maiores que zero.');
      return;
    }
    if (movementType === 'OUT' && !linkedIngredient) {
      setFormError('Para dar baixa, vincule a um insumo existente no catálogo.');
      return;
    }

    const rawAlert = minStockAlert.trim();
    let parsedAlert: number | undefined;
    if (rawAlert) {
      const n = parseDecimalInput(rawAlert);
      if (!Number.isFinite(n) || n < 0) {
        setFormError('O alerta mínimo deve ser um número válido (zero ou maior).');
        return;
      }
      parsedAlert = n;
    }

    setSaving(true);
    setFormError(null);
    try {
      await recordStockMovement(user.uid, {
        existingIngredient: linkedIngredient,
        productName: trimmedName,
        category: linkedIngredient ? linkedIngredient.category : category,
        movementType,
        unitsCount: parsedUnitsCount,
        unitQuantity: parsedUnitQty,
        unit,
        source,
        brand: brand.trim() || undefined,
        minStockAlert: parsedAlert,
        notes: notes.trim() || undefined,
      });

      showToast(
        movementType === 'IN'
          ? linkedIngredient
            ? `Entrada registrada em ${linkedIngredient.name}.`
            : `${trimmedName} adicionado ao catálogo e estoque.`
          : `Baixa registrada em ${linkedIngredient?.name ?? trimmedName}.`,
      );
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao registrar movimentação.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
    >
      <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between shrink-0">
          <h2
            id="stock-modal-title"
            className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]"
          >
            {movementType === 'IN' ? 'Entrada de estoque' : 'Baixa de estoque'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="p-6 space-y-5 overflow-y-auto"
        >
          {/* Toggle Entrada / Baixa */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F5EFE6] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26]">
            <button
              type="button"
              onClick={() => {
                setMovementType('IN');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                movementType === 'IN'
                  ? 'bg-[#15803D] text-white'
                  : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
              }`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              Entrada (+)
            </button>
            <button
              type="button"
              onClick={() => {
                setMovementType('OUT');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                movementType === 'OUT'
                  ? 'bg-[#B91C4A] text-white'
                  : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
              }`}
            >
              <ArrowDownCircle className="w-3.5 h-3.5" />
              Baixa (−)
            </button>
          </div>

          {/* Foto + IA */}
          <div className="p-4 rounded-xl bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                <Sparkles className="w-3.5 h-3.5 text-[#B91C4A] dark:text-[#E14B75]" />
                Identificar por foto com IA (opcional)
              </div>
              {source === 'AI_PHOTO' && (
                <span className="text-[11px] font-medium text-[#B91C4A] dark:text-[#E14B75]">
                  Preenchido por IA
                </span>
              )}
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />

            {!photoPreviewUrl ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] bg-white dark:bg-[#211815] text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] hover:border-[#B91C4A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
                  Tirar foto
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] bg-white dark:bg-[#211815] text-xs font-medium text-[#2C1B14] dark:text-[#F7F1EB] hover:border-[#B91C4A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#6E5A50] dark:text-[#B9A69C]" />
                  Galeria
                </button>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <img
                  src={photoPreviewUrl}
                  alt="Prévia do insumo"
                  className="w-20 h-20 rounded-lg object-cover border border-[#E7DDD0] dark:border-[#3A2C26] shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] cursor-pointer"
                    >
                      Trocar foto
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remover
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={identifying}
                    onClick={() => void handleIdentifyWithAi()}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {identifying ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Analisando foto...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Identificar com IA
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <input
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Dica opcional (ex.: 3 latas de 395g, caixa fechada)"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs text-[#2C1B14] dark:text-[#F7F1EB] placeholder:text-[#9A8579] focus:outline-none focus:border-[#B91C4A]"
            />

            {aiError && (
              <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{aiError}</p>
            )}
            {aiSuccessMessage && (
              <p className="text-xs text-[#15803D] dark:text-[#4ADE80]">
                {aiSuccessMessage}
              </p>
            )}
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1616] border border-[#FECACA] dark:border-[#5C2626] text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
              {formError}
            </div>
          )}

          {/* Vínculo com catálogo */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                <Link2 className="w-3.5 h-3.5" />
                {movementType === 'OUT'
                  ? 'Insumo no catálogo (obrigatório)'
                  : 'Vincular ao catálogo (opcional)'}
              </label>
              {linkedIngredient && (
                <button
                  type="button"
                  onClick={() => handleSelectLinkedIngredient('')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer"
                >
                  <Unlink className="w-3 h-3" />
                  Desvincular
                </button>
              )}
            </div>
            <select
              value={linkedIngredientId}
              onChange={(e) => handleSelectLinkedIngredient(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm text-[#2C1B14] dark:text-[#F7F1EB] focus:outline-none focus:border-[#B91C4A]"
            >
              <option value="">
                {movementType === 'OUT'
                  ? 'Selecione um insumo do catálogo...'
                  : 'Criar como novo insumo no catálogo'}
              </option>
              {ingredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name}
                  {ing.brand ? ` (${ing.brand})` : ''} — saldo:{' '}
                  {formatNumber(ing.stockQuantity ?? 0)} {ing.packageUnit}
                </option>
              ))}
            </select>
          </div>

          {/* Produto e Marca */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Produto
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Ex.: Leite condensado"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Marca (opcional)
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ex.: Moça, Piracanjuba"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
              />
            </div>
          </div>

          {/* Categoria (apenas novo produto em Entrada) */}
          {!linkedIngredient && movementType === 'IN' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Categoria do novo insumo
              </label>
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
                {!categories.includes(category) && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </div>
          )}

          {/* Quantidades */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Qtd. emb./un.
              </label>
              <input
                type="number"
                step="any"
                min="0.001"
                required
                value={unitsCount}
                onChange={(e) => setUnitsCount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Tam. embalagem
              </label>
              <input
                type="number"
                step="any"
                min="0.001"
                required
                value={unitQuantity}
                onChange={(e) => setUnitQuantity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Unidade
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
              >
                {UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Alerta mínimo e Observação */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Alerta mínimo (opc. em {linkedIngredient?.packageUnit ?? unit})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={minStockAlert}
                onChange={(e) => setMinStockAlert(e.target.value)}
                placeholder="Ex.: 500"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                Obs. (opcional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Compra no Atacadão"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
              />
            </div>
          </div>

          {/* Prévia de saldo */}
          {balancePreview && (
            <div className="p-3.5 rounded-lg bg-[#F5EFE6] dark:bg-[#2A1F1B] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                  Total da movimentação:
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                  {movementType === 'IN' ? '+' : '−'}
                  {formatNumber(totalMovement)} {unit}
                  {unit !== balancePreview.displayUnit &&
                    ` (${formatNumber(balancePreview.delta)} ${balancePreview.displayUnit})`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                  {balancePreview.isNew
                    ? 'Saldo inicial do novo insumo:'
                    : 'Saldo projetado:'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                  {formatNumber(balancePreview.current)} →{' '}
                  <span
                    className={
                      movementType === 'IN'
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : 'text-[#B91C4A] dark:text-[#E14B75]'
                    }
                  >
                    {formatNumber(balancePreview.next)} {balancePreview.displayUnit}
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="pt-1 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-medium text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-5 py-2 rounded-lg disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                movementType === 'IN'
                  ? 'bg-[#15803D] hover:bg-[#166534]'
                  : 'bg-[#B91C4A] hover:bg-[#9B153C]'
              }`}
            >
              {saving
                ? 'Salvando...'
                : movementType === 'IN'
                  ? 'Confirmar entrada'
                  : 'Confirmar baixa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
