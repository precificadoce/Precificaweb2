import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addQuoteItem,
  createQuote,
  deleteQuoteAndItems,
  deleteQuoteItem,
  updateQuote,
  updateQuoteItem,
} from '../lib/firestoreService';
import {
  calculateRecipeCostBreakdown,
  formatBRL,
  formatQuoteWhatsAppMessage,
} from '../lib/pricing';
import type { Quote, QuoteItem } from '../types/models';

export function QuotesView() {
  const {
    user,
    settings,
    quotes,
    quoteItems,
    selectedQuoteId,
    setSelectedQuoteId,
    showToast,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const enrichedQuotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return quotes
      .filter((quote) => {
        if (!q) return true;
        return (
          quote.customerName.toLowerCase().includes(q) ||
          quote.eventDateText.toLowerCase().includes(q)
        );
      })
      .map((quote) => {
        const items = quoteItems.filter((it) => it.quoteId === quote.id);
        const subtotal = items.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0);
        const total = Math.max(
          0,
          subtotal + (quote.deliveryFee || 0) - (quote.discountAmount || 0),
        );
        return { quote, items, subtotal, total };
      });
  }, [quotes, quoteItems, searchTerm]);

  if (selectedQuoteId) {
    return (
      <QuoteDetailView
        quoteId={selectedQuoteId}
        onBack={() => setSelectedQuoteId(null)}
      />
    );
  }

  const handleCopyListWhatsApp = async (
    quote: Quote,
    items: QuoteItem[],
  ) => {
    const text = formatQuoteWhatsAppMessage(quote, items, settings.businessName);
    await navigator.clipboard.writeText(text);
    setCopiedId(quote.id);
    showToast('Resumo copiado para o WhatsApp.');
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteQuote = async (id: string) => {
    if (!user) return;
    await deleteQuoteAndItems(user.uid, id, quoteItems);
    setConfirmDeleteId(null);
    showToast('Orçamento excluído.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            Orçamentos
          </h1>
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            Monte pedidos com entrega e desconto e copie o resumo formatado para enviar no WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSelectedQuoteId('__NEW__')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo orçamento
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#6E5A50] dark:text-[#B9A69C] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar por cliente ou data..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm text-[#2C1B14] dark:text-[#F7F1EB] placeholder:text-[#9A8579] focus:outline-none focus:border-[#B91C4A]"
        />
      </div>

      <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
        {enrichedQuotes.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
              {quotes.length === 0
                ? 'Nenhum orçamento criado ainda.'
                : 'Nenhum orçamento encontrado para essa busca.'}
            </p>
            {quotes.length === 0 && (
              <button
                type="button"
                onClick={() => setSelectedQuoteId('__NEW__')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Criar primeiro orçamento
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
            {enrichedQuotes.map(({ quote, items, total }) => {
              const totalCost = items.reduce(
                (acc, it) => acc + it.quantity * it.unitCost,
                0,
              );
              const estimatedProfit = total - totalCost;
              return (
                <div
                  key={quote.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId(quote.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="font-medium text-base text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                      {quote.customerName || 'Cliente sem nome'}
                    </p>
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                      {quote.eventDateText || 'Data a definir'} · {items.length}{' '}
                      {items.length === 1 ? 'item' : 'itens'}
                      {quote.deliveryFee > 0 &&
                        ` · Entrega ${formatBRL(quote.deliveryFee)}`}
                    </p>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-right">
                      <p className="font-mono tabular-nums text-base font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                        {formatBRL(total)}
                      </p>
                      <p className="font-mono tabular-nums text-xs text-[#15803D] dark:text-[#4ADE80]">
                        Lucro est.: {formatBRL(estimatedProfit)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyListWhatsApp(quote, items)}
                        title="Copiar para WhatsApp"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#3A2C26] text-xs font-medium cursor-pointer"
                      >
                        {copiedId === quote.id ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        WhatsApp
                      </button>

                      {confirmDeleteId === quote.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteQuote(quote.id)}
                            className="px-2.5 py-1.5 rounded bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-xs text-[#6E5A50] cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(quote.id)}
                          aria-label="Excluir orçamento"
                          className="p-2 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] cursor-pointer"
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
        )}
      </div>
    </div>
  );
}

function QuoteDetailView({
  quoteId,
  onBack,
}: {
  quoteId: string;
  onBack: () => void;
}) {
  const {
    user,
    settings,
    recipes,
    recipeItems,
    ingredients,
    quotes,
    quoteItems,
    setSelectedQuoteId,
    showToast,
  } = useApp();

  const isNew = quoteId === '__NEW__';
  const existingQuote = useMemo(
    () => (isNew ? null : quotes.find((q) => q.id === quoteId) ?? null),
    [isNew, quotes, quoteId],
  );

  const [customerName, setCustomerName] = useState('');
  const [eventDateText, setEventDateText] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  // Add quote item state
  const [itemSource, setItemSource] = useState<'RECIPE' | 'MANUAL'>('RECIPE');
  const [selectedRecipeForItem, setSelectedRecipeForItem] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualUnitCost, setManualUnitCost] = useState('0');
  const [manualUnitPrice, setManualUnitPrice] = useState('0');
  const [itemQty, setItemQty] = useState('1');
  const [addingItem, setAddingItem] = useState(false);

  useEffect(() => {
    if (existingQuote) {
      setCustomerName(existingQuote.customerName);
      setEventDateText(existingQuote.eventDateText);
      setDeliveryFee(String(existingQuote.deliveryFee));
      setDiscountAmount(String(existingQuote.discountAmount));
      setNotes(existingQuote.notes);
    } else if (isNew) {
      setCustomerName('');
      setEventDateText('');
      setDeliveryFee('0');
      setDiscountAmount('0');
      setNotes('');
    }
  }, [existingQuote, isNew]);

  useEffect(() => {
    if (!selectedRecipeForItem && recipes.length > 0) {
      setSelectedRecipeForItem(recipes[0].id);
    }
  }, [recipes, selectedRecipeForItem]);

  const currentItems = useMemo(
    () => (isNew ? [] : quoteItems.filter((it) => it.quoteId === quoteId)),
    [isNew, quoteItems, quoteId],
  );

  const recipeBreakdownsMap = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof calculateRecipeCostBreakdown>
    >();
    for (const r of recipes) {
      map.set(
        r.id,
        calculateRecipeCostBreakdown(r, recipes, recipeItems, ingredients, settings),
      );
    }
    return map;
  }, [recipes, recipeItems, ingredients, settings]);

  const draftQuote: Quote = useMemo(
    () => ({
      id: isNew ? '__DRAFT__' : quoteId,
      userId: user?.uid || '',
      customerName,
      eventDateText,
      deliveryFee: Math.max(0, Number(deliveryFee) || 0),
      discountAmount: Math.max(0, Number(discountAmount) || 0),
      notes,
    }),
    [
      isNew,
      quoteId,
      user?.uid,
      customerName,
      eventDateText,
      deliveryFee,
      discountAmount,
      notes,
    ],
  );

  const subtotal = useMemo(
    () => currentItems.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0),
    [currentItems],
  );
  const totalCost = useMemo(
    () => currentItems.reduce((acc, it) => acc + it.quantity * it.unitCost, 0),
    [currentItems],
  );
  const finalTotal = Math.max(
    0,
    subtotal + draftQuote.deliveryFee - draftQuote.discountAmount,
  );
  const estimatedProfit = finalTotal - totalCost;

  const whatsappPreview = useMemo(
    () =>
      formatQuoteWhatsAppMessage(draftQuote, currentItems, settings.businessName),
    [draftQuote, currentItems, settings.businessName],
  );

  const handleSaveQuote = async () => {
    if (!user) return;
    if (!customerName.trim()) {
      showToast('Informe o nome do cliente.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        eventDateText: eventDateText.trim(),
        deliveryFee: Math.max(0, Number(deliveryFee) || 0),
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        notes,
      };
      if (isNew) {
        const newId = await createQuote(user.uid, payload);
        setSelectedQuoteId(newId);
        showToast('Orçamento criado! Agora adicione os produtos do pedido.');
      } else {
        await updateQuote(user.uid, quoteId, payload);
        showToast('Orçamento salvo.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async () => {
    if (!user || isNew) return;
    const quantity = Math.max(1, Math.round(Number(itemQty) || 1));

    setAddingItem(true);
    try {
      if (itemSource === 'RECIPE') {
        const recipe = recipes.find((r) => r.id === selectedRecipeForItem);
        if (!recipe) return;
        const b = recipeBreakdownsMap.get(recipe.id);
        await addQuoteItem(user.uid, {
          quoteId,
          recipeId: recipe.id,
          itemName: recipe.name,
          quantity,
          unitCost: b ? b.unitCost : 0,
          unitPrice: b ? b.finalSellingUnit : 0,
        });
      } else {
        if (!manualName.trim()) {
          showToast('Informe o nome do item.');
          return;
        }
        await addQuoteItem(user.uid, {
          quoteId,
          itemName: manualName.trim(),
          quantity,
          unitCost: Math.max(0, Number(manualUnitCost) || 0),
          unitPrice: Math.max(0, Number(manualUnitPrice) || 0),
        });
        setManualName('');
        setManualUnitCost('0');
        setManualUnitPrice('0');
      }
      setItemQty('1');
      showToast('Item adicionado ao orçamento.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleDeleteQuote = async () => {
    if (!user || isNew) return;
    await deleteQuoteAndItems(user.uid, quoteId, quoteItems);
    showToast('Orçamento excluído.');
    onBack();
  };

  const handleCopyWhatsApp = async () => {
    await navigator.clipboard.writeText(whatsappPreview);
    setCopiedWhatsApp(true);
    showToast('Mensagem copiada para o WhatsApp.');
    window.setTimeout(() => setCopiedWhatsApp(false), 2000);
  };

  return (
    <div className="space-y-6">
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
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB] truncate">
              {isNew ? 'Novo Orçamento' : customerName || 'Orçamento'}
            </h1>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              {eventDateText || 'Sem data informada'} · {currentItems.length}{' '}
              {currentItems.length === 1 ? 'item' : 'itens'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isNew && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyWhatsApp()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                {copiedWhatsApp ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedWhatsApp ? 'Copiado!' : 'Copiar p/ WhatsApp'}
              </button>

              {confirmDelete ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleDeleteQuote()}
                    className="px-3 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-2 text-xs text-[#6E5A50] cursor-pointer"
                  >
                    Não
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
            onClick={() => void handleSaveQuote()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : isNew ? 'Criar orçamento' : 'Salvar'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Dados do Cliente */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
              Dados do pedido
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Nome do cliente
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex.: Mariana Silva"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Data do evento ou entrega
                </label>
                <input
                  type="text"
                  value={eventDateText}
                  onChange={(e) => setEventDateText(e.target.value)}
                  placeholder="Ex.: 15/08 às 14h"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Taxa de entrega (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Desconto (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums focus:outline-none focus:border-[#B91C4A]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                  Observações (sinal, tema, endereço de entrega)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: Sinal de 50% na confirmação do pedido..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                />
              </div>
            </div>
          </section>

          {/* Itens do Orçamento */}
          <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Itens do orçamento
              </h2>
              <span className="font-mono tabular-nums text-sm font-semibold">
                {formatBRL(subtotal)}
              </span>
            </div>

            {isNew ? (
              <div className="p-6 text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                Informe o nome do cliente e clique em <strong>Criar orçamento</strong> acima para começar a adicionar os produtos.
              </div>
            ) : (
              <>
                <div className="p-5 bg-[#FBF8F3] dark:bg-[#1A1310] border-b border-[#E7DDD0] dark:border-[#3A2C26] space-y-3">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EDE4D8] dark:bg-[#2A1F1B] w-fit">
                    <button
                      type="button"
                      onClick={() => setItemSource('RECIPE')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        itemSource === 'RECIPE'
                          ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Do meu catálogo
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemSource('MANUAL')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        itemSource === 'MANUAL'
                          ? 'bg-white dark:bg-[#211815] text-[#2C1B14] dark:text-[#F7F1EB]'
                          : 'text-[#6E5A50] dark:text-[#B9A69C]'
                      }`}
                    >
                      Item avulso
                    </button>
                  </div>

                  {itemSource === 'RECIPE' ? (
                    <div className="grid sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-7 space-y-1">
                        <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          Produto / Receita
                        </label>
                        <select
                          value={selectedRecipeForItem}
                          onChange={(e) => setSelectedRecipeForItem(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm focus:outline-none focus:border-[#B91C4A]"
                        >
                          {recipes.length === 0 && (
                            <option value="">Nenhuma receita cadastrada</option>
                          )}
                          {recipes.map((r) => {
                            const b = recipeBreakdownsMap.get(r.id);
                            return (
                              <option key={r.id} value={r.id}>
                                {r.name} — {formatBRL(b ? b.finalSellingUnit : 0)} / {r.yieldUnit}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          Qtd.
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={itemQty}
                          onChange={(e) => setItemQty(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          onClick={() => void handleAddItem()}
                          disabled={addingItem || !selectedRecipeForItem}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2C1B14] hover:bg-[#3F281E] dark:bg-[#F7F1EB] dark:hover:bg-[#E7DDD0] text-[#FBF8F3] dark:text-[#2C1B14] disabled:opacity-50 text-xs font-medium transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-5 space-y-1">
                        <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          Descrição do item
                        </label>
                        <input
                          type="text"
                          value={manualName}
                          onChange={(e) => setManualName(e.target.value)}
                          placeholder="Ex.: Topo de bolo personalizado"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          Qtd.
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={itemQty}
                          onChange={(e) => setItemQty(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          Custo un.
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={manualUnitCost}
                          onChange={(e) => setManualUnitCost(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          Preço un. (R$)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={manualUnitPrice}
                            onChange={(e) => setManualUnitPrice(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm font-mono tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAddItem()}
                            disabled={addingItem}
                            className="px-3 py-2 rounded-lg bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14] text-xs font-medium shrink-0 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {currentItems.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                    Nenhum item adicionado neste orçamento ainda.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                    {currentItems.map((item) => (
                      <QuoteItemRow
                        key={item.id}
                        item={item}
                        onUpdate={async (quantity, unitPrice) => {
                          if (!user) return;
                          await updateQuoteItem(user.uid, item.id, {
                            itemName: item.itemName,
                            quantity,
                            unitCost: item.unitCost,
                            unitPrice,
                          });
                        }}
                        onDelete={async () => {
                          if (!user) return;
                          await deleteQuoteItem(user.uid, item.id);
                          showToast('Item removido do orçamento.');
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Coluna direita: Totais e WhatsApp */}
        <aside className="lg:sticky lg:top-6 space-y-4">
          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
              Totais do pedido
            </h2>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6E5A50] dark:text-[#B9A69C]">Subtotal produtos</span>
                <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5A50] dark:text-[#B9A69C]">Taxa de entrega</span>
                <span className="font-mono tabular-nums">
                  +{formatBRL(draftQuote.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5A50] dark:text-[#B9A69C]">Desconto</span>
                <span className="font-mono tabular-nums">
                  -{formatBRL(draftQuote.discountAmount)}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26] space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-sm font-semibold">Total ao cliente</span>
                <span className="font-mono tabular-nums text-2xl font-bold text-[#B91C4A] dark:text-[#E14B75]">
                  {formatBRL(finalTotal)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                <span>Custo de produção</span>
                <span className="font-mono tabular-nums">{formatBRL(totalCost)}</span>
              </div>
              <div className="flex justify-between text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                <span>Lucro estimado</span>
                <span className="font-mono tabular-nums">{formatBRL(estimatedProfit)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Prévia para WhatsApp
              </h3>
              <button
                type="button"
                onClick={() => void handleCopyWhatsApp()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] hover:underline cursor-pointer"
              >
                {copiedWhatsApp ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedWhatsApp ? 'Copiado!' : 'Copiar texto'}
              </button>
            </div>
            <pre className="p-3.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-sans whitespace-pre-wrap text-[#2C1B14] dark:text-[#F7F1EB] leading-relaxed">
              {whatsappPreview}
            </pre>
          </div>
        </aside>
      </div>
    </div>
  );
}

function QuoteItemRow({
  item,
  onUpdate,
  onDelete,
}: {
  item: QuoteItem;
  onUpdate: (quantity: number, unitPrice: number) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(String(item.quantity));
  const [price, setPrice] = useState(String(item.unitPrice));

  const saveEdit = async () => {
    const q = Math.max(1, Math.round(Number(qty) || 1));
    const p = Math.max(0, Number(price) || 0);
    await onUpdate(q, p);
    setEditing(false);
  };

  return (
    <div className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
          {item.itemName}
        </p>
        <p className="font-mono tabular-nums text-xs text-[#6E5A50] dark:text-[#B9A69C]">
          Custo un.: {formatBRL(item.unitCost)} · Venda un.: {formatBRL(item.unitPrice)}
        </p>
      </div>

      {editing ? (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="1"
            step="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-16 px-2 py-1.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono tabular-nums"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-24 px-2 py-1.5 rounded-lg bg-[#FBF8F3] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono tabular-nums"
          />
          <button
            type="button"
            onClick={() => void saveEdit()}
            className="px-2.5 py-1.5 rounded-lg bg-[#B91C4A] text-white text-xs font-medium cursor-pointer"
          >
            OK
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-2 py-1.5 text-xs text-[#6E5A50] cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <button
            type="button"
            onClick={() => {
              setQty(String(item.quantity));
              setPrice(String(item.unitPrice));
              setEditing(true);
            }}
            className="font-mono tabular-nums text-xs px-2.5 py-1 rounded border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
          >
            {item.quantity}x {formatBRL(item.unitPrice)}
          </button>
          <span className="font-mono tabular-nums text-sm font-semibold w-24 text-right">
            {formatBRL(item.quantity * item.unitPrice)}
          </span>
          <button
            type="button"
            onClick={() => void onDelete()}
            aria-label={`Remover ${item.itemName}`}
            className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
