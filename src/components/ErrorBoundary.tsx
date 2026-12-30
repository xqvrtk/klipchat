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
      <div className="studio-ground flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] p-6 text-[var(--kc-ink)] shadow-[var(--kc-shadow-modal)]">
          <h1 className="font-display text-2xl text-[var(--kc-ink)]">Something went wrong</h1>
          <p className="mt-2 text-sm text-[var(--kc-body)]">
            KlipChat hit an unexpected browser error while rendering. Your ElevenLabs key and account are safe.
          </p>
          {this.state.message && (
            <p className="font-mono-tech mt-3 rounded-xl border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-3 py-2 text-xs text-[var(--kc-err-text)]">
              {this.state.message}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--kc-accent)] px-4.5 py-2 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload KlipChat
            </button>
            <button
              type="button"
              onClick={this.handleResetDraft}
              className="rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-4.5 py-2 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)]"
            >
              Reset local draft
            </button>
          </div>
        </div>
      </div>
    );
  }
}
