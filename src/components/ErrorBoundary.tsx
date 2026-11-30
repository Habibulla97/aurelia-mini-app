import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Kutilmagan xato yuz berdi' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--tg-bg)] text-[var(--tg-text)]">
          <div className="max-w-md w-full surface-card border rounded-3xl p-6 text-center space-y-3">
            <h2 className="text-base font-bold">Ilovada xatolik yuz berdi</h2>
            <p className="text-xs text-muted-app break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="glow-btn px-4 py-2 rounded-xl accent-fill text-white text-xs font-bold"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
