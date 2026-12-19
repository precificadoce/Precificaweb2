import { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  History,
  Minus,
  PackageCheck,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { deleteStockMovement } from '../lib/firestoreService';
import { formatNumber } from '../lib/pricing';
import type { Ingredient, StockMovementType } from '../types/models';

type StockSubTab = 'balances' | 'history';
type BalanceFilter = 'ALL' | 'LOW' | 'ZERO';

interface StockPanelProps {
  onOpenMovementModal: (
    type: StockMovementType,
    ingredient: Ingredient | null,
  ) => void;
}

export function isLowStock(ing: Ingredient): boolean {
  const alert = ing.minStockAlert ?? 0;
  const qty = ing.stockQuantity ?? 0;
  return alert > 0 && qty <= alert;
}

function formatMovementTimestamp(
  createdAt?: { toDate?: () => Date } | null,
): string {
  if (!createdAt || typeof createdAt.toDate !== 'function') {
    return 'Agora';
  }
  const date = createdAt.toDate();
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function StockPanel({ onOpenMovementModal }: StockPanelProps) {
  const { user, ingredients, stockMovements, showToast } = useApp();

  const [subTab, setSubTab] = useState<StockSubTab>('balances');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let inStock = 0;
    let low = 0;
    let zero = 0;
    for (const ing of ingredients) {
      const qty = ing.stockQuantity ?? 0;
      if (qty > 0) {
        inStock += 1;
      } else {
        zero += 1;
      }
      if (isLowStock(ing)) {
        low += 1;
      }
    }
    return { inStock, low, zero };
  }, [ingredients]);

  const filteredIngredients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ingredients.filter((ing) => {
      const qty = ing.stockQuantity ?? 0;
      const matchesFilter =
        balanceFilter === 'ALL' ||
        (balanceFilter === 'LOW' && isLowStock(ing)) ||
        (balanceFilter === 'ZERO' && qty <= 0);
      const matchesSearch =
        !q ||
        ing.name.toLowerCase().includes(q) ||
        (ing.brand ?? '').toLowerCase().includes(q) ||
        ing.category.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [ingredients, balanceFilter, searchTerm]);

  const filteredMovements = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return stockMovements;
    return stockMovements.filter(
      (mov) =>
        mov.ingredientName.toLowerCase().includes(q) ||
        (mov.brand ?? '').toLowerCase().includes(q) ||
        (mov.notes ?? '').toLowerCase().includes(q),
    );
  }, [stockMovements, searchTerm]);

  const handleDeleteMovement = async (movementId: string) => {
    if (!user) return;
    setDeletingId(movementId);
    try {
      await deleteStockMovement(user.uid, movementId);
      setConfirmDeleteId(null);
      showToast('Registro removido do histórico.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao excluir movimentação.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Card de resumo e ações IA */}
      <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="grid grid-cols-3 gap-4 sm:gap-8">
          <div>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">Com saldo</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {summary.inStock}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">Baixo</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#B45309] dark:text-[#FBBF24]">
              {summary.low}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">Zerados</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#6E5A50] dark:text-[#B9A69C]">
              {summary.zero}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenMovementModal('IN', null)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Entrada IA
          </button>
          <button
            type="button"
            onClick={() => onOpenMovementModal('OUT', null)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Baixa IA
          </button>
        </div>
      </div>

      {/* Sub-abas Saldos | Histórico + busca */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F5EFE6] dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] self-start">
          <button
            type="button"
            onClick={() => setSubTab('balances')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'balances'
                ? 'bg-white dark:bg-[#3A2C26] text-[#2C1B14] dark:text-[#F7F1EB]'
                : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            Saldos ({ingredients.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'history'
                ? 'bg-white dark:bg-[#3A2C26] text-[#2C1B14] dark:text-[#F7F1EB]'
                : 'text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Histórico ({stockMovements.length})
          </button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-[#6E5A50] dark:text-[#B9A69C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              subTab === 'balances'
                ? 'Buscar insumo ou marca...'
                : 'Buscar no histórico...'
            }
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm text-[#2C1B14] dark:text-[#F7F1EB] placeholder:text-[#9A8579] focus:outline-none focus:border-[#B91C4A]"
          />
        </div>
      </div>

      {subTab === 'balances' ? (
        <div className="space-y-4">
          {/* Filtros de saldo */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'ALL', label: `Todos (${ingredients.length})` },
                { id: 'LOW', label: `Estoque baixo (${summary.low})` },
                { id: 'ZERO', label: `Zerados (${summary.zero})` },
              ] as const
            ).map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setBalanceFilter(filter.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  balanceFilter === filter.id
                    ? 'bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14]'
                    : 'bg-[#F5EFE6] dark:bg-[#211815] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
            {filteredIngredients.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                  {ingredients.length === 0
                    ? 'Nenhum insumo cadastrado ainda. Use "Entrada IA" para adicionar o primeiro.'
                    : 'Nenhum item encontrado para este filtro.'}
                </p>
              </div>
            ) : (
              filteredIngredients.map((ing) => {
                const qty = ing.stockQuantity ?? 0;
                const low = isLowStock(ing);
                const approxPackages =
                  ing.packageQuantity > 0 && qty > 0
                    ? qty / ing.packageQuantity
                    : 0;
                const minAlert = ing.minStockAlert ?? 0;

                return (
                  <div
                    key={ing.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                          {ing.name}
                        </span>
                        {low && (
                          <span className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                            Baixo
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                        {ing.category}
                        {ing.brand && ` · ${ing.brand}`}
                        {minAlert > 0 &&
                          ` · Mínimo: ${formatNumber(minAlert)} ${ing.packageUnit}`}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="text-left sm:text-right">
                        <div
                          className={`font-mono tabular-nums text-sm font-semibold ${
                            qty <= 0
                              ? 'text-[#6E5A50] dark:text-[#B9A69C]'
                              : low
                                ? 'text-[#B45309] dark:text-[#FBBF24]'
                                : 'text-[#2C1B14] dark:text-[#F7F1EB]'
                          }`}
                        >
                          {formatNumber(qty)} {ing.packageUnit}
                        </div>
                        {approxPackages > 0 && (
                          <div className="font-mono tabular-nums text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                            ≈ {formatNumber(approxPackages)}{' '}
                            {approxPackages >= 0.95 && approxPackages <= 1.05
                              ? 'emb.'
                              : 'embs.'}
                          </div>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenMovementModal('OUT', ing)}
                          aria-label={`Dar baixa em ${ing.name}`}
                          className="w-8 h-8 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#FBF8F3] dark:bg-[#16100E] hover:border-[#B91C4A] text-[#B91C4A] dark:text-[#E14B75] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenMovementModal('IN', ing)}
                          aria-label={`Dar entrada em ${ing.name}`}
                          className="w-8 h-8 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#FBF8F3] dark:bg-[#16100E] hover:border-[#15803D] text-[#15803D] dark:text-[#4ADE80] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden divide-y divide-[#E7DDD0] dark:divide-[#3A2C26]">
          {filteredMovements.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                {stockMovements.length === 0
                  ? 'Nenhuma movimentação registrada ainda.'
                  : 'Nenhuma movimentação corresponde à busca.'}
              </p>
            </div>
          ) : (
            filteredMovements.map((mov) => {
              const isIn = mov.movementType === 'IN';
              return (
                <div
                  key={mov.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FBF8F3] dark:hover:bg-[#2A1F1B] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 shrink-0 ${
                        isIn
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : 'text-[#B91C4A] dark:text-[#E14B75]'
                      }`}
                    >
                      {isIn ? (
                        <ArrowUpCircle className="w-5 h-5" />
                      ) : (
                        <ArrowDownCircle className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                          {mov.ingredientName}
                        </span>
                        <span className="text-[11px] font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                          {mov.source === 'AI_PHOTO' ? 'IA' : 'Manual'}
                        </span>
                      </div>
                      <div className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                        {formatMovementTimestamp(mov.createdAt)}
                        {mov.brand && ` · ${mov.brand}`}
                        {mov.notes && ` · ${mov.notes}`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-8 sm:pl-0">
                    <div className="text-left sm:text-right">
                      <div
                        className={`font-mono tabular-nums text-sm font-semibold ${
                          isIn
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#B91C4A] dark:text-[#E14B75]'
                        }`}
                      >
                        {isIn ? '+' : '−'}
                        {formatNumber(mov.totalQuantity)} {mov.unit}
                      </div>
                      <div className="font-mono tabular-nums text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                        ({formatNumber(mov.unitsCount)} ×{' '}
                        {formatNumber(mov.unitQuantity)} {mov.unit})
                      </div>
                    </div>

                    {confirmDeleteId === mov.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === mov.id}
                          onClick={() => void handleDeleteMovement(mov.id)}
                          className="px-2.5 py-1 rounded bg-[#B91C1C] text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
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
                        onClick={() => setConfirmDeleteId(mov.id)}
                        aria-label={`Excluir registro de ${mov.ingredientName}`}
                        title="Remover do histórico (não altera o saldo atual)"
                        className="p-2 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {stockMovements.length > 0 && (
            <div className="px-6 py-3 bg-[#FBF8F3] dark:bg-[#16100E] text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              Exibindo até 150 movimentações mais recentes. Excluir um registro do histórico não altera o saldo atual do insumo.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
