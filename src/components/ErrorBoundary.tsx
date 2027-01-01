import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'Si è verificato un errore imprevisto.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          message = 'Quota giornaliera di Firestore raggiunta. Riprova domani dopo il reset automatico.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          message = `Permesso negato su ${parsed.path || 'database'} (${parsed.operationType || 'operazione'}). Verifica i tuoi permessi nella lega.`;
        } else {
          message = parsed.error;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--ff-surface-2)] text-[var(--ff-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[var(--ff-border)] rounded-xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-4 text-red-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold font-display text-[var(--ff-text)] mb-2">Errore dell&apos;applicazione</h2>
            <p className="text-sm text-[var(--ff-text-muted)] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Ricarica pagina
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
