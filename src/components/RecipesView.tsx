import { useMemo, useState } from 'react';
import { Copy, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  deleteRecipeAndItems,
  duplicateRecipe,
} from '../lib/firestoreService';
import {
  calculateRecipeCostBreakdown,
  formatBRL,
  formatNumber,
} from '../lib/pricing';
import { RecipeDetailView } from './RecipeDetailView';
import { RecipePhoto } from './RecipePhoto';

export function RecipesView() {
  const {
    user,
    settings,
    recipes,
    recipeItems,
    ingredients,
    selectedRecipeId,
    setSelectedRecipeId,
    showToast,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(settings.productCategories);
    for (const r of recipes) {
      if (r.category) set.add(r.category);
    }
    return Array.from(set);
  }, [settings.productCategories, recipes]);

  const enrichedRecipes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return recipes
      .filter((r) => {
        const matchesCat =
          selectedCategory === 'ALL' || r.category === selectedCategory;
        const matchesSearch =
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q);
        return matchesCat && matchesSearch;
      })
      .map((recipe) => ({
        recipe,
        itemCount: recipeItems.filter((it) => it.recipeId === recipe.id).length,
        breakdown: calculateRecipeCostBreakdown(
          recipe,
          recipes,
          recipeItems,
          ingredients,
          settings,
        ),
      }));
  }, [recipes, recipeItems, ingredients, settings, searchTerm, selectedCategory]);

  if (selectedRecipeId) {
    return (
      <RecipeDetailView
        recipeId={selectedRecipeId}
        onBack={() => setSelectedRecipeId(null)}
      />
    );
  }

  const handleDuplicate = async (recipeId: string) => {
    if (!user) return;
    const source = recipes.find((r) => r.id === recipeId);
    if (!source) return;
    const items = recipeItems.filter((it) => it.recipeId === recipeId);
    const newId = await duplicateRecipe(user.uid, source, items);
    setSelectedRecipeId(newId);
    showToast('Receita duplicada.');
  };

  const handleDelete = async (recipeId: string) => {
    if (!user) return;
    await deleteRecipeAndItems(user.uid, recipeId, recipeItems);
    setConfirmDeleteId(null);
    showToast('Receita excluída.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            Produtos e Receitas
          </h1>
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            Fichas técnicas completas com insumos, massas base, gás, mão de obra e preço no cartão.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSelectedRecipeId('__NEW__')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova receita
        </button>
      </div>

      {/* Busca e Categorias */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#6E5A50] dark:text-[#B9A69C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar receita ou categoria..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] text-sm text-[#2C1B14] dark:text-[#F7F1EB] placeholder:text-[#9A8579] focus:outline-none focus:border-[#B91C4A]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14]'
                : 'bg-[#F5EFE6] dark:bg-[#211815] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
            }`}
          >
            Todas ({recipes.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#2C1B14] dark:bg-[#F7F1EB] text-[#FBF8F3] dark:text-[#2C1B14]'
                  : 'bg-[#F5EFE6] dark:bg-[#211815] text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#2C1B14] dark:hover:text-[#F7F1EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de receitas */}
      {enrichedRecipes.length === 0 ? (
        <div className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
            {recipes.length === 0
              ? 'Nenhuma receita cadastrada ainda.'
              : 'Nenhuma receita encontrada com os filtros atuais.'}
          </p>
          {recipes.length === 0 && (
            <button
              type="button"
              onClick={() => setSelectedRecipeId('__NEW__')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Criar primeira receita
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {enrichedRecipes.map(({ recipe, itemCount, breakdown }) => {
            const unitProfit = breakdown.baseSellingUnit - breakdown.unitCost;
            return (
              <div
                key={recipe.id}
                className="bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#C7B8A5] dark:hover:border-[#524038] transition-colors group"
              >
                <RecipePhoto
                  photoPath={recipe.photoPath}
                  alt={recipe.name}
                  onClick={() => setSelectedRecipeId(recipe.id)}
                  containerClassName="h-44 w-full overflow-hidden bg-[#F5EFE6] dark:bg-[#16100E] border-b border-[#E7DDD0] dark:border-[#3A2C26] cursor-pointer shrink-0"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div
                    onClick={() => setSelectedRecipeId(recipe.id)}
                    className="space-y-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                        {recipe.category} · {formatNumber(recipe.yieldQuantity)}{' '}
                        {recipe.yieldUnit} · {itemCount}{' '}
                        {itemCount === 1 ? 'item' : 'itens'}
                      </p>
                      <h2 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB] mt-1">
                        {recipe.name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
                      <div>
                        <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">
                          Custo un.
                        </p>
                        <p className="font-mono tabular-nums text-sm font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                          {formatBRL(breakdown.unitCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">
                          Preço cartão
                        </p>
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#B91C4A] dark:text-[#E14B75]">
                          {formatBRL(breakdown.finalSellingUnit)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">
                          Lucro un.
                        </p>
                        <p className="font-mono tabular-nums text-sm font-medium text-[#15803D] dark:text-[#4ADE80]">
                          {formatBRL(unitProfit)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
                    <button
                      type="button"
                      onClick={() => setSelectedRecipeId(recipe.id)}
                      className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75] hover:underline cursor-pointer"
                    >
                      Abrir ficha técnica
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(recipe.id)}
                        title="Duplicar receita"
                        aria-label={`Duplicar ${recipe.name}`}
                        className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {confirmDeleteId === recipe.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDelete(recipe.id)}
                            className="px-2 py-1 rounded bg-[#B91C1C] text-white text-[11px] font-medium cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 text-[11px] text-[#6E5A50] cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(recipe.id)}
                          title="Excluir receita"
                          aria-label={`Excluir ${recipe.name}`}
                          className="p-1.5 rounded-lg text-[#6E5A50] dark:text-[#B9A69C] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1616] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
