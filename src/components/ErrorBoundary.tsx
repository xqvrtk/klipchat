import { RotateCcw } from 'lucide-react';
import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleResetDraft = () => {
    try {
      localStorage.removeItem('klipchat_studio_project_v1');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="table-surface flex min-h-screen items-center justify-center p-4">
        <div className="kc-sheet w-full max-w-md overflow-hidden border-2 border-[#111214] bg-[#F4F2EC] text-[#111214] shadow-[0_28px_80px_rgba(0,0,0,0.65)]">
          <div className="clapper-strip h-4 w-full border-b-2 border-[#111214]" />
          <div className="p-6">
            <h1 className="font-display text-2xl text-[#111214] uppercase">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#484A52]">
              KlipChat hit an unexpected browser error while rendering. Your ElevenLabs key and account are safe.
            </p>
            {this.state.message && (
              <p className="font-mono-tech mt-3 rounded border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-3 py-2 text-xs text-[var(--kc-err-text)]">
                {this.state.message}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded border-2 border-[#111214] bg-[#0060CC] px-4 py-2 text-xs font-bold text-white hover:bg-[#004BA3]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reload KlipChat
              </button>
              <button
                type="button"
                onClick={this.handleResetDraft}
                className="rounded border-2 border-[#111214]/40 bg-[#ECE9E0] px-4 py-2 text-xs font-bold text-[#111214] hover:border-[#111214]"
              >
                Reset local draft
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
