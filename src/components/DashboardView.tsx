import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  FileText,
  Package,
  Plus,
  Wallet,
} from 'lucide-react';
import entremetImg from '../assets/images/raspberry_cacao_entremets_1796299476797.jpg';
import { useApp } from '../context/AppContext';
import {
  calculateRecipeCostBreakdown,
  formatBRL,
  formatNumber,
  formatQuoteWhatsAppMessage,
} from '../lib/pricing';
import { RecipePhoto } from './RecipePhoto';

export function DashboardView() {
  const {
    settings,
    ingredients,
    recipes,
    recipeItems,
    quotes,
    quoteItems,
    financialEntries,
    setActiveTab,
    setSelectedRecipeId,
    setSelectedQuoteId,
    showToast,
  } = useApp();

  const [copiedQuoteId, setCopiedQuoteId] = useState<string | null>(null);

  const currentMonthSummary = useMemo(() => {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let income = 0;
    let expense = 0;
    let count = 0;
    for (const entry of financialEntries) {
      if (entry.monthKey === monthKey) {
        count += 1;
        if (entry.type === 'INCOME') income += entry.amount;
        else expense += entry.amount;
      }
    }
    return { income, expense, net: income - expense, count };
  }, [financialEntries]);

  const recipeBreakdowns = useMemo(() => {
    return recipes.map((recipe) => ({
      recipe,
      breakdown: calculateRecipeCostBreakdown(
        recipe,
        recipes,
        recipeItems,
        ingredients,
        settings,
      ),
    }));
  }, [recipes, recipeItems, ingredients, settings]);

  const quoteTotals = useMemo(() => {
    return quotes.map((quote) => {
      const items = quoteItems.filter((it) => it.quoteId === quote.id);
      const subtotal = items.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0);
      const total = Math.max(0, subtotal + (quote.deliveryFee || 0) - (quote.discountAmount || 0));
      return { quote, items, total };
    });
  }, [quotes, quoteItems]);

  const totalQuotedSum = useMemo(
    () => quoteTotals.reduce((acc, q) => acc + q.total, 0),
    [quoteTotals],
  );

  const averageMarkup = useMemo(() => {
    if (recipes.length === 0) return settings.defaultProfitMarkupPercent;
    const sum = recipes.reduce((acc, r) => acc + (r.profitMarkupPercent || 0), 0);
    return sum / recipes.length;
  }, [recipes, settings.defaultProfitMarkupPercent]);

  const handleCopyWhatsApp = async (quoteId: string) => {
    const found = quoteTotals.find((q) => q.quote.id === quoteId);
    if (!found) return;
    const message = formatQuoteWhatsAppMessage(found.quote, found.items, settings.businessName);
    await navigator.clipboard.writeText(message);
    setCopiedQuoteId(quoteId);
    showToast('Resumo do orçamento copiado para o WhatsApp.');
    window.setTimeout(() => setCopiedQuoteId(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
            Visão geral · {settings.businessName}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            Painel da Confeitaria
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedRecipeId('__NEW__');
              setActiveTab('recipes');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova receita
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ingredients')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-[#2C1B14] dark:text-[#F7F1EB] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Package className="w-4 h-4" />
            Insumos
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedQuoteId('__NEW__');
              setActiveTab('quotes');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-[#2C1B14] dark:text-[#F7F1EB] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Novo orçamento
          </button>
        </div>
      </div>

      {/* Indicadores principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
            Produtos e receitas
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            {recipes.length}
          </p>
          <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
            {settings.productCategories.length} categorias ativas
          </p>
        </div>

        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
            Insumos cadastrados
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            {ingredients.length}
          </p>
          <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
            {settings.ingredientCategories.length} categorias de estoque
          </p>
        </div>

        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
            Orçamentos salvos
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            {quotes.length}
          </p>
          <p className="font-mono tabular-nums text-xs text-[#6E5A50] dark:text-[#B9A69C]">
            Total: {formatBRL(totalQuotedSum)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
            Hora e markup médio
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
            {formatBRL(settings.hourlyRate)}/h
          </p>
          <p className="font-mono tabular-nums text-xs text-[#6E5A50] dark:text-[#B9A69C]">
            Markup médio: {formatNumber(averageMarkup)}%
          </p>
        </div>
      </div>

      {/* Resumo mensal do Caixa */}
      <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
            <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
              Caixa do mês atual
            </h2>
          </div>
          <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
            {currentMonthSummary.count}{' '}
            {currentMonthSummary.count === 1 ? 'lançamento registrado' : 'lançamentos registrados'} neste mês
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:gap-8">
          <div>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">Receitas</p>
            <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {formatBRL(currentMonthSummary.income)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">Despesas</p>
            <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#B91C1C] dark:text-[#F87171]">
              {formatBRL(currentMonthSummary.expense)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">Saldo</p>
            <p
              className={`font-mono tabular-nums text-base sm:text-lg font-semibold ${
                currentMonthSummary.net >= 0
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {formatBRL(currentMonthSummary.net)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('cashier')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-sm font-medium text-[#2C1B14] dark:text-[#F7F1EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Abrir Caixa
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Onboarding caso não haja receitas nem insumos ainda */}
      {recipes.length === 0 && ingredients.length === 0 && (
        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden grid md:grid-cols-3 items-stretch">
          <div className="md:col-span-2 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Comece estruturando sua ficha técnica
              </h2>
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed max-w-xl">
                Cadastre primeiro os insumos que você compra (chocolate, leite condensado,
                farinha, embalagens), ajuste sua hora trabalhada e o botijão de gás em
                Configurações, e monte suas receitas com preço automático no Pix e no cartão.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('ingredients')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Cadastrar primeiro insumo
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-sm font-medium transition-colors cursor-pointer"
              >
                Configurar gás e hora-trabalho
              </button>
            </div>
          </div>
          <div className="relative min-h-[200px] bg-[#2C1B14]">
            <img
              src={entremetImg}
              alt="Entremet artesanal de chocolate e framboesa"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Grade principal: Produtos + Orçamentos */}
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* Lista de produtos e preços */}
        <section className="lg:col-span-2 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
              <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Produtos e margens
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('recipes')}
              className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver todos
            </button>
          </div>

          {recipeBreakdowns.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                Nenhuma receita cadastrada ainda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedRecipeId('__NEW__');
                  setActiveTab('recipes');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Criar primeira receita
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E7DDD0] dark:border-[#3A2C26] text-left text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                    <th className="py-3 px-6 font-medium">Produto</th>
                    <th className="py-3 px-4 font-medium text-right">Custo un.</th>
                    <th className="py-3 px-4 font-medium text-right">Preço cartão</th>
                    <th className="py-3 px-6 font-medium text-right">Lucro un.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
                  {recipeBreakdowns.slice(0, 7).map(({ recipe, breakdown }) => {
                    const unitProfit = breakdown.baseSellingUnit - breakdown.unitCost;
                    return (
                      <tr
                        key={recipe.id}
                        onClick={() => {
                          setSelectedRecipeId(recipe.id);
                          setActiveTab('recipes');
                        }}
                        className="hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3 min-w-0">
                            <RecipePhoto
                              photoPath={recipe.photoPath}
                              alt={recipe.name}
                              containerClassName="w-10 h-10 rounded-lg overflow-hidden bg-[#F5EFE6] dark:bg-[#16100E] border border-[#E7DDD0] dark:border-[#3A2C26] shrink-0"
                              className="w-full h-full object-cover"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                                {recipe.name}
                              </div>
                              <div className="text-xs text-[#6E5A50] dark:text-[#B9A69C] truncate">
                                {recipe.category} · {formatNumber(recipe.yieldQuantity)}{' '}
                                {recipe.yieldUnit}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                          {formatBRL(breakdown.unitCost)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                          {formatBRL(breakdown.finalSellingUnit)}
                        </td>
                        <td className="py-3.5 px-6 text-right font-mono tabular-nums font-medium text-[#15803D] dark:text-[#4ADE80]">
                          {formatBRL(unitProfit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Orçamentos recentes */}
        <section className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
              <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Orçamentos recentes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('quotes')}
              className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver todos
            </button>
          </div>

          {quoteTotals.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                Nenhum orçamento criado ainda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedQuoteId('__NEW__');
                  setActiveTab('quotes');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Montar orçamento
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
              {quoteTotals.slice(0, 5).map(({ quote, items, total }) => (
                <div
                  key={quote.id}
                  className="px-6 py-4 flex items-center justify-between gap-3 hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuoteId(quote.id);
                      setActiveTab('quotes');
                    }}
                    className="min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <p className="font-medium text-sm text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                      {quote.customerName || 'Cliente sem nome'}
                    </p>
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] truncate">
                      {quote.eventDateText || 'Sem data definida'} · {items.length}{' '}
                      {items.length === 1 ? 'item' : 'itens'}
                    </p>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                      {formatBRL(total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyWhatsApp(quote.id)}
                      title="Copiar resumo para WhatsApp"
                      aria-label="Copiar resumo para WhatsApp"
                      className="p-2 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] transition-colors cursor-pointer"
                    >
                      {copiedQuoteId === quote.id ? (
                        <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
