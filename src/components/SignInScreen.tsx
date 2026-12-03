import { useState } from 'react';
import { Calculator, ChefHat, RefreshCw, ScrollText } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function SignInScreen() {
  const { signInWithGoogle, authError } = useApp();
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 items-stretch bg-[#FBF8F3] dark:bg-[#16100E]">
      <div className="flex flex-col justify-between p-8 sm:p-12 lg:p-16">
        <div>
          <span className="font-display text-2xl font-bold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB]">
            PrecificaDoce
          </span>
        </div>

        <div className="max-w-md w-full mx-auto lg:mx-0 my-12 space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#2C1B14] dark:text-[#F7F1EB] [text-wrap:balance]">
              Precificação exata para a sua confeitaria artesanal.
            </h1>
            <p className="text-base text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
              Acesse fichas técnicas, insumos, cálculo de gás, mão de obra e orçamentos em
              tempo real, totalmente sincronizados com o aplicativo Android.
            </p>
          </div>

          <div className="space-y-3 border-t border-b border-[#E7DDD0] dark:border-[#3A2C26] py-5">
            <div className="flex items-start gap-3">
              <RefreshCw className="w-4 h-4 mt-1 text-[#B91C4A] dark:text-[#E14B75] shrink-0" />
              <p className="text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                Sincronização instantânea com a mesma conta Google do seu celular.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Calculator className="w-4 h-4 mt-1 text-[#B91C4A] dark:text-[#E14B75] shrink-0" />
              <p className="text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                Fórmulas idênticas de gás por temperatura, desperdício, indiretos e taxa de cartão.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <ScrollText className="w-4 h-4 mt-1 text-[#B91C4A] dark:text-[#E14B75] shrink-0" />
              <p className="text-sm text-[#2C1B14] dark:text-[#F7F1EB]">
                Geração de orçamentos prontos para enviar ao cliente no WhatsApp.
              </p>
            </div>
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
            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C4A]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {signingIn ? 'Conectando...' : 'Entrar com Google'}
            </button>
            <p className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
              Use a mesma conta Google utilizada no app PrecificaDoce para acessar seus dados.
            </p>
          </div>
        </div>

        <div className="text-xs text-[#6E5A50] dark:text-[#B9A69C]">
          PrecificaDoce Web · Gestão de Confeitaria Artesanal
        </div>
      </div>

      <div className="relative hidden lg:block min-h-[540px] bg-[#2C1B14]">
        <img
          src="/src/assets/images/patisserie_atelier_hero_1796299477049.jpg"
          alt="Bancada de confeitaria artesanal com cacau, framboesas frescas e folhados"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1C100C]/85 via-[#1C100C]/25 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-[#FBF8F3] space-y-2 max-w-lg">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F5D0DA]">
            <ChefHat className="w-4 h-4" />
            <span>Ateliê de Precificação</span>
          </div>
          <p className="font-display text-2xl font-medium leading-snug">
            Do custo por grama de cada insumo à margem líquida no cartão, tudo calculado com clareza.
          </p>
        </div>
      </div>
    </div>
  );
}
