import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  Flame,
  Package,
  RefreshCw,
  ScrollText,
  Smartphone,
  Wallet,
} from 'lucide-react';
import patisserieHeroImg from '../assets/images/patisserie_atelier_hero_1796299477049.jpg';
import atelierCakeImg from '../assets/images/atelier_cake_decorating_1797525976712.jpg';
import brigadeirosBoxImg from '../assets/images/artisan_brigadeiros_box_1797525978736.jpg';
import entremetImg from '../assets/images/raspberry_cacao_entremets_1796299476797.jpg';
import { useApp } from '../context/AppContext';
import { formatBRL, formatNumber } from '../lib/pricing';

interface DemoProduct {
  id: string;
  name: string;
  category: string;
  yieldQty: number;
  yieldUnit: string;
  ingredientsCost: number;
  wastePercent: number;
  packagingCost: number;
  prepMinutes: number;
  ovenMinutes: number;
  stoveMinutes: number;
}

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: 'red-velvet',
    name: 'Bolo Red Velvet 20cm',
    category: 'Bolos Recheados',
    yieldQty: 16,
    yieldUnit: 'fatias',
    ingredientsCost: 46.8,
    wastePercent: 5,
    packagingCost: 11.5,
    prepMinutes: 75,
    ovenMinutes: 40,
    stoveMinutes: 20,
  },
  {
    id: 'brigadeiro-cento',
    name: 'Brigadeiro Gourmet Belga',
    category: 'Docinhos',
    yieldQty: 100,
    yieldUnit: 'un',
    ingredientsCost: 58.4,
    wastePercent: 4,
    packagingCost: 16.0,
    prepMinutes: 60,
    ovenMinutes: 0,
    stoveMinutes: 35,
  },
  {
    id: 'caixa-trufas',
    name: 'Caixa Presenteável de Bombons',
    category: 'Páscoa e Kits',
    yieldQty: 12,
    yieldUnit: 'caixas',
    ingredientsCost: 84.0,
    wastePercent: 3,
    packagingCost: 42.0,
    prepMinutes: 90,
    ovenMinutes: 0,
    stoveMinutes: 25,
  },
];

export function SignInScreen() {
  const { signInWithGoogle, authError } = useApp();
  const [signingIn, setSigningIn] = useState(false);

  // Interactive pricing showcase state
  const [demoId, setDemoId] = useState<string>(DEMO_PRODUCTS[0].id);
  const [demoMarkup, setDemoMarkup] = useState<number>(100);
  const [demoCardFee, setDemoCardFee] = useState<number>(4.99);

  const selectedDemo = useMemo(
    () => DEMO_PRODUCTS.find((p) => p.id === demoId) ?? DEMO_PRODUCTS[0],
    [demoId],
  );

  const demoCalculation = useMemo(() => {
    const ingredientsCost = selectedDemo.ingredientsCost;
    const wasteCost = ingredientsCost * (selectedDemo.wastePercent / 100);
    // P13 R$ 110 -> ~R$ 8,46/kg; forno 180°C (150g/30min) + fogão médio (100g/30min)
    const ovenCost = (selectedDemo.ovenMinutes / 30) * 0.15 * (110 / 13);
    const stoveCost = (selectedDemo.stoveMinutes / 30) * 0.1 * (110 / 13);
    const gasCost = ovenCost + stoveCost;
    const overheadCost = ingredientsCost * 0.1; // 10% indiretos
    const laborCost = (selectedDemo.prepMinutes / 60) * 25; // R$ 25/h exemplo
    const packagingCost = selectedDemo.packagingCost;

    const totalBatchCost =
      ingredientsCost + wasteCost + gasCost + overheadCost + laborCost + packagingCost;
    const unitCost = totalBatchCost / selectedDemo.yieldQty;

    const desiredProfit = totalBatchCost * (demoMarkup / 100);
    const baseSellingTotal = totalBatchCost + desiredProfit;
    const baseSellingUnit = baseSellingTotal / selectedDemo.yieldQty;

    const divisor = Math.max(0.05, 1 - demoCardFee / 100);
    const finalSellingTotal = baseSellingTotal / divisor;
    const finalSellingUnit = finalSellingTotal / selectedDemo.yieldQty;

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
    };
  }, [selectedDemo, demoMarkup, demoCardFee]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#16100E] text-[#2C1B14] dark:text-[#F7F1EB]">
      {/* Barra superior: contrato 3 zonas */}
      <header className="sticky top-0 z-40 bg-[#FBF8F3]/95 dark:bg-[#16100E]/95 backdrop-blur border-b border-[#E7DDD0] dark:border-[#3A2C26]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-8">
          <a
            href="#topo"
            className="font-display text-xl font-bold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] whitespace-nowrap shrink-0"
          >
            PrecificaDoce
          </a>

          <nav
            aria-label="Seções de apresentação"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#6E5A50] dark:text-[#B9A69C]"
          >
            <a
              href="#calculo"
              className="hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Cálculo real
            </a>
            <a
              href="#recursos"
              className="hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Recursos
            </a>
            <a
              href="#caixa"
              className="hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Fluxo de caixa
            </a>
            <a
              href="#sincronizacao"
              className="hover:text-[#2C1B14] dark:hover:text-[#F7F1EB] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Android + Web
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C4A]"
            >
              {signingIn ? 'Conectando...' : 'Entrar com Google'}
            </button>
          </div>
        </div>
      </header>

      <main id="topo">
        {/* Hero Editorial */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-18 space-y-12">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                  Sistema de gestão e precificação para confeitaria artesanal
                </p>
                <h1 className="font-display text-[clamp(2.2rem,4vw,3.5rem)] font-semibold tracking-tight leading-[1.08] text-[#2C1B14] dark:text-[#F7F1EB] [text-wrap:balance]">
                  Saiba exatamente quanto custa cada doce e lucre com segurança.
                </h1>
                <p className="text-base text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed max-w-xl">
                  Monte fichas técnicas com sub-receitas, calcule gás de forno e fogão
                  por temperatura, controle o caixa mensal integrado às compras e envie
                  orçamentos prontos para o WhatsApp — sincronizado entre celular Android
                  e computador.
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1616] border border-[#FECACA] dark:border-[#5C2626] text-sm text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  {authError}
                </div>
              )}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleLogin}
                    disabled={signingIn}
                    className="inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C4A]"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                    {signingIn ? 'Conectando...' : 'Acessar com conta Google'}
                  </button>

                  <a
                    href="#calculo"
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-[#E7DDD0] dark:border-[#3A2C26] bg-white dark:bg-[#211815] hover:bg-[#F5EFE6] dark:hover:bg-[#2A1F1B] text-sm font-medium text-[#2C1B14] dark:text-[#F7F1EB] transition-colors whitespace-nowrap shrink-0"
                  >
                    Simular cálculo real
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>

                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                  Já usa o aplicativo Android? Entre com o mesmo e-mail Google para ver suas receitas, fotos e caixa na hora.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#2C1B14] min-h-[340px] lg:min-h-[480px]">
              <img
                src={patisserieHeroImg}
                alt="Bancada de confeitaria artesanal com cacau, framboesas frescas e folhados"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1C100C]/85 via-[#1C100C]/20 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 sm:bottom-8 sm:left-8 sm:right-8 text-[#FBF8F3] space-y-1.5">
                <p className="text-xs font-medium text-[#F5D0DA]">
                  Precisão de ponta a ponta
                </p>
                <p className="font-display text-xl sm:text-2xl font-medium leading-snug max-w-md">
                  Do custo por grama de cada ingrediente ao valor final na maquininha.
                </p>
              </div>
            </div>
          </div>

          {/* Faixa de pilares em 4 colunas */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Sub-receitas em cascata
              </p>
              <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Cadastre massas, recheios e caldas uma única vez e reutilize em vários bolos.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Gás real (forno + fogão)
              </p>
              <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Calcula botijão P5 a P45 por minuto de forno, temperatura e intensidade do fogão.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Caixa ligado ao estoque
              </p>
              <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Registre compras e avise na hora se o preço do insumo subiu no mercado.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Celular e Web em tempo real
              </p>
              <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Fotos, receitas, orçamentos e caixa sincronizados na mesma conta Google.
              </p>
            </div>
          </div>
        </section>

        {/* Demonstração interativa de cálculo real */}
        <section
          id="calculo"
          className="border-y border-[#E7DDD0] dark:border-[#3A2C26] bg-[#F5EFE6]/60 dark:bg-[#1E1613]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                Demonstração prática
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] [text-wrap:balance]">
                Veja como o sistema forma seu preço sem achismo
              </h2>
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C]">
                Escolha um exemplo abaixo e ajuste a margem de lucro e a taxa do cartão para ver o demonstrativo atualizado na hora.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-6">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                    Escolha uma receita de exemplo
                  </label>
                  <div className="grid gap-2">
                    {DEMO_PRODUCTS.map((item) => {
                      const active = item.id === selectedDemo.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDemoId(item.id)}
                          className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                            active
                              ? 'bg-[#FCEBF0] dark:bg-[#331722] border-[#B91C4A] dark:border-[#E14B75]'
                              : 'bg-[#FBF8F3] dark:bg-[#16100E] border-[#E7DDD0] dark:border-[#3A2C26] hover:border-[#C7B8A5] dark:hover:border-[#524038]'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                              {item.category} · Rende {item.yieldQty} {item.yieldUnit} · Forno{' '}
                              {item.ovenMinutes} min / Fogão {item.stoveMinutes} min
                            </p>
                          </div>
                          {active && (
                            <Check className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-5 pt-2 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="demo-markup" className="font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Lucro / Markup desejado
                      </label>
                      <span className="font-mono tabular-nums font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                        {demoMarkup}%
                      </span>
                    </div>
                    <input
                      id="demo-markup"
                      type="range"
                      min="30"
                      max="250"
                      step="10"
                      value={demoMarkup}
                      onChange={(e) => setDemoMarkup(Number(e.target.value))}
                      className="w-full accent-[#B91C4A] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="demo-card" className="font-medium text-[#6E5A50] dark:text-[#B9A69C]">
                        Taxa da maquininha
                      </label>
                      <span className="font-mono tabular-nums font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                        {formatNumber(demoCardFee)}%
                      </span>
                    </div>
                    <input
                      id="demo-card"
                      type="range"
                      min="0"
                      max="15"
                      step="0.5"
                      value={demoCardFee}
                      onChange={(e) => setDemoCardFee(Number(e.target.value))}
                      className="w-full accent-[#B91C4A] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-5">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                      {selectedDemo.name}
                    </h3>
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                      Lote de {selectedDemo.yieldQty} {selectedDemo.yieldUnit} · Mão de obra R$ 25,00/h · Botijão P13 R$ 110,00
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#6E5A50] dark:text-[#B9A69C]">Ingredientes</span>
                    <span className="font-mono tabular-nums">{formatBRL(demoCalculation.ingredientsCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                      Desperdício ({selectedDemo.wastePercent}%) + Indiretos (10%)
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatBRL(demoCalculation.wasteCost + demoCalculation.overheadCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                      Gás ({selectedDemo.ovenMinutes} min forno · {selectedDemo.stoveMinutes} min fogão)
                    </span>
                    <span className="font-mono tabular-nums">{formatBRL(demoCalculation.gasCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                      Mão de obra ({selectedDemo.prepMinutes} min) + Embalagem
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatBRL(demoCalculation.laborCost + demoCalculation.packagingCost)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26] space-y-2 text-sm">
                  <div className="flex justify-between font-semibold">
                    <span>Custo total do lote</span>
                    <span className="font-mono tabular-nums">{formatBRL(demoCalculation.totalBatchCost)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                    <span>Custo por {selectedDemo.yieldUnit === 'fatias' ? 'fatia' : 'unidade'}</span>
                    <span className="font-mono tabular-nums font-medium text-[#2C1B14] dark:text-[#F7F1EB]">
                      {formatBRL(demoCalculation.unitCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E5A50] dark:text-[#B9A69C]">
                      Preço no cartão ({formatNumber(demoCardFee)}% taxa)
                    </span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatBRL(demoCalculation.finalSellingTotal)} ({formatBRL(demoCalculation.finalSellingUnit)}/un)
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#FCEBF0] dark:bg-[#331722] border border-[#F3C6D4] dark:border-[#6B263F] flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#7D1433] dark:text-[#F8B4C8]">
                      Preço sugerido por {selectedDemo.yieldUnit === 'fatias' ? 'fatia' : 'unidade'}
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-[#9B153C] dark:text-[#F9D5DF]">
                      {formatBRL(demoCalculation.baseSellingUnit)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#7D1433] dark:text-[#F8B4C8]">Lucro líquido do lote</p>
                    <p className="font-mono tabular-nums text-base font-semibold text-[#15803D] dark:text-[#4ADE80]">
                      {formatBRL(demoCalculation.desiredProfit)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bento Assimétrico de Recursos */}
        <section id="recursos" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
              Tudo o que o programa faz
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] [text-wrap:balance]">
              Cada etapa da sua produção organizada em um só lugar
            </h2>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* 01 - Destaque largo com foto */}
            <article className="lg:col-span-7 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden flex flex-col">
              <div className="h-64 w-full overflow-hidden bg-[#2C1B14]">
                <img
                  src={atelierCakeImg}
                  alt="Confeiteira finalizando bolo artesanal com frutas vermelhas e ficha de receita na bancada"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                    <BookOpen className="w-4 h-4" />
                    <span>01. Fichas técnicas e sub-receitas</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                    Cadastre massas, recheios e caldas uma única vez
                  </h3>
                  <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                    Use receitas prontas como base dentro de outros produtos com conversão
                    automática entre gramas, quilos, ml, litros e unidades. Se o leite
                    condensado subir, todas as fichas recalculam sozinhas.
                  </p>
                </div>
                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
                  Suporta fotos do celular · Duplicação com 1 toque · Cálculo de desperdício e embalagem
                </p>
              </div>
            </article>

            {/* 02 - Card complementar com foto */}
            <article className="lg:col-span-5 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden flex flex-col">
              <div className="h-64 w-full overflow-hidden bg-[#2C1B14]">
                <img
                  src={brigadeirosBoxImg}
                  alt="Caixa artesanal com brigadeiros e bombons finos sobre pedra natural"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                    <Calculator className="w-4 h-4" />
                    <span>02. Lucro real e taxa do cartão</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                    Preço sugerido e valor no cartão separados
                  </h3>
                  <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                    Veja o custo por unidade, fatia ou cento, o lucro líquido garantido e o
                    acréscimo exato para não perder margem ao vender na maquininha.
                  </p>
                </div>
                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] pt-3 border-t border-[#E7DDD0] dark:border-[#3A2C26]">
                  Markup configurável · Taxa embutida pela fórmula real da operadora
                </p>
              </div>
            </article>

            {/* 03 - Gás */}
            <article className="lg:col-span-4 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                <Flame className="w-4 h-4" />
                <span>03. Consumo de gás</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Forno e fogão medidos em gramas reais
              </h3>
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Informe o tipo e preço do seu botijão (P5, P8, P13, P20 ou P45), os minutos de
                forno por temperatura (°C) e o tempo de fogão em fogo baixo, médio ou alto.
              </p>
            </article>

            {/* 04 - Insumos */}
            <article className="lg:col-span-4 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                <Package className="w-4 h-4" />
                <span>04. Estoque de insumos</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Custo por kg, 100g, litro e fornecedor
              </h3>
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Cadastre cada ingrediente ou embalagem com marca e local onde comprou. O sistema
                converte automaticamente quanto custa por grama, 100 ml ou unidade.
              </p>
            </article>

            {/* 05 - Orçamentos */}
            <article className="lg:col-span-4 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                <ScrollText className="w-4 h-4" />
                <span>05. Orçamentos no WhatsApp</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                Pedido completo pronto para copiar e enviar
              </h3>
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                Adicione produtos do catálogo, taxa de entrega, desconto e data do evento. Copie
                o resumo profissional formatado direto para o WhatsApp da cliente.
              </p>
            </article>
          </div>
        </section>

        {/* Seção Fluxo de Caixa Integrado */}
        <section
          id="caixa"
          className="border-y border-[#E7DDD0] dark:border-[#3A2C26] bg-[#F5EFE6]/60 dark:bg-[#1E1613]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                  <Wallet className="w-4 h-4" />
                  <span>06. Controle Financeiro e Compras</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] [text-wrap:balance]">
                  Caixa do mês conectado direto ao seu catálogo de insumos
                </h2>
                <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                  Lance vendas mensais, encomendas e despesas do dia a dia com visão em lista
                  ou tabela resumida por categoria. Ao comprar um insumo no mercado, o sistema
                  calcula o lote e avisa se o valor mudou.
                </p>
              </div>

              <ul className="space-y-3 text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] mt-0.5 shrink-0" />
                  <span>
                    <strong>Quantidade comprada × embalagem:</strong> lance 5 caixas de 395 g
                    e veja o preço unitário e o total pago sincronizados nos dois sentidos.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] mt-0.5 shrink-0" />
                  <span>
                    <strong>Alerta inteligente de preço:</strong> se pagou mais caro ou mais
                    barato, escolha entre atualizar o catálogo ou registrar só no Caixa.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] mt-0.5 shrink-0" />
                  <span>
                    <strong>Cadastro rápido sem sair do Caixa:</strong> comprou um item novo?
                    Salve no catálogo ali mesmo e ele já fica pronto para as receitas.
                  </span>
                </li>
              </ul>
            </div>

            {/* Prévia fiel do Caixa */}
            <div className="lg:col-span-6 bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E7DDD0] dark:border-[#3A2C26] flex items-center justify-between">
                <span className="font-display text-base font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                  Resumo do Caixa · Dezembro
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
                  Saldo + R$ 4.380,50
                </span>
              </div>

              <div className="grid grid-cols-3 divide-x divide-[#E7DDD0] dark:divide-[#3A2C26] border-b border-[#E7DDD0] dark:border-[#3A2C26] bg-[#FBF8F3] dark:bg-[#16100E]">
                <div className="p-4">
                  <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">Receitas</p>
                  <p className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#15803D] dark:text-[#4ADE80]">
                    R$ 6.240,00
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">Despesas</p>
                  <p className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#B91C1C] dark:text-[#F87171]">
                    R$ 1.859,50
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-[#6E5A50] dark:text-[#B9A69C]">Resultado</p>
                  <p className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                    70% margem
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#E7DDD0] dark:divide-[#3A2C26] text-sm">
                <div className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                      <span className="text-[#15803D] dark:text-[#4ADE80] font-medium">Receita</span> · No mês · Encomendas
                    </p>
                    <p className="font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                      Bolos e kits de Natal
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#15803D] dark:text-[#4ADE80] shrink-0">
                    + R$ 3.850,00
                  </span>
                </div>

                <div className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                      <span className="text-[#B91C1C] dark:text-[#F87171] font-medium">Despesa</span> · 11/12 · Insumos · Atacadão
                    </p>
                    <p className="font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                      Leite Condensado Integral
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                      12 × 395 g = 4.740 g · R$ 5,45/emb.
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#B91C1C] dark:text-[#F87171] shrink-0">
                    - R$ 65,40
                  </span>
                </div>

                <div className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
                      <span className="text-[#B91C1C] dark:text-[#F87171] font-medium">Despesa</span> · 09/12 · Embalagens
                    </p>
                    <p className="font-medium text-[#2C1B14] dark:text-[#F7F1EB] truncate">
                      Caixas acetato 20cm com berço
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#6E5A50] dark:text-[#B9A69C]">
                      20 × 1 un = 20 un · R$ 4,90/emb.
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#B91C1C] dark:text-[#F87171] shrink-0">
                    - R$ 98,00
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Seção Sincronização Android + Web */}
        <section
          id="sincronizacao"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center"
        >
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E7DDD0] dark:border-[#3A2C26] bg-[#2C1B14] h-72 sm:h-80">
            <img
              src={entremetImg}
              alt="Entremet artesanal de chocolate e framboesa fotografado para ficha técnica"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B91C4A] dark:text-[#E14B75]">
                <RefreshCw className="w-4 h-4" />
                <span>Mesma conta, zero retrabalho</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] [text-wrap:balance]">
                Fotografe no celular, organize com conforto na tela grande
              </h2>
              <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                O PrecificaDoce Web compartilha o mesmo banco de dados em tempo real com o
                aplicativo Android. Tudo o que você lança no mercado ou na cozinha aparece
                instantaneamente no computador.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                  <Smartphone className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
                  <span>No celular Android</span>
                </div>
                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                  Tire fotos dos doces, lance compras direto do supermercado e envie orçamentos
                  pelo WhatsApp em segundos.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#2C1B14] dark:text-[#F7F1EB]">
                  <Calculator className="w-4 h-4 text-[#B91C4A] dark:text-[#E14B75]" />
                  <span>No computador (Web)</span>
                </div>
                <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
                  Edite fichas técnicas completas, analise tabelas do Caixa mensal e visualize
                  todas as margens lado a lado.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="bg-[#2C1B14] dark:bg-[#211815] border border-[#3A2C26] rounded-2xl p-8 sm:p-12 text-center space-y-5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#FBF8F3] [text-wrap:balance] max-w-2xl mx-auto">
              Comece hoje a precificar com clareza e acompanhar o lucro real da sua confeitaria.
            </h2>
            <p className="text-sm text-[#D7C7BA] max-w-xl mx-auto">
              Entre com sua conta Google para criar suas primeiras fichas técnicas ou acessar os dados já sincronizados do seu celular.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white font-medium text-sm transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Conectando...' : 'Entrar com Google'}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé discreto */}
      <footer className="border-t border-[#E7DDD0] dark:border-[#3A2C26]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E5A50] dark:text-[#B9A69C]">
          <span>
            <strong className="font-display text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
              PrecificaDoce
            </strong>{' '}
            · Gestão e Precificação para Confeitaria Artesanal
          </span>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#calculo" className="hover:underline">
              Cálculo real
            </a>
            <a href="#recursos" className="hover:underline">
              Recursos
            </a>
            <a href="#caixa" className="hover:underline">
              Fluxo de caixa
            </a>
            <a href="#sincronizacao" className="hover:underline">
              Android + Web
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
