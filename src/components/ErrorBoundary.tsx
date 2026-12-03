import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const raw = error.message || 'Erro inesperado na aplicação.';
    const isQuotaError = raw.toLowerCase().includes('quota exceeded');
    return {
      hasError: true,
      errorMessage: raw,
      isQuotaError,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Erro capturado pelo ErrorBoundary:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      let friendlyDetails = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          friendlyDetails = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
        }
      } catch {
        // Keep raw message if not JSON
      }

      return (
        <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#16100E] text-[#2C1B14] dark:text-[#F7F1EB] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#211815] border border-[#E7DDD0] dark:border-[#3A2C26] rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#B91C1C] dark:text-[#F87171]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-semibold">
                {this.state.isQuotaError
                  ? 'Limite diário do Firestore atingido'
                  : 'Não foi possível concluir a operação'}
              </h1>
            </div>

            <p className="text-sm text-[#6E5A50] dark:text-[#B9A69C] leading-relaxed">
              {this.state.isQuotaError
                ? 'A cota gratuita diária de leituras ou gravações do Firestore foi atingida. A cota é redefinida automaticamente no dia seguinte.'
                : 'Ocorreu um problema ao sincronizar os dados com o banco Firestore. Verifique sua conexão e permissões da conta Google.'}
            </p>

            <div className="p-3.5 rounded-lg bg-[#F5EFE6] dark:bg-[#2A1F1B] border border-[#E7DDD0] dark:border-[#3A2C26] text-xs font-mono text-[#6E5A50] dark:text-[#B9A69C] break-words">
              {friendlyDetails}
            </div>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C4A] hover:bg-[#9B153C] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
