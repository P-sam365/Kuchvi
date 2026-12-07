import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected studio error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('QUIZVERSE ErrorBoundary caught:', error);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while synchronizing studio data.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.operationType) {
          friendly = `Database permission or sync issue during ${parsed.operationType} on ${parsed.path || 'studio record'}.`;
        }
      } catch {
        if (this.state.errorMessage.length < 180) {
          friendly = this.state.errorMessage;
        }
      }

      return (
        <div className="min-h-screen bg-[#F6F5F0] dark:bg-[#0B1120] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#131C31] border border-[#E2DFD5] dark:border-[#23304A] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 flex items-center justify-center mx-auto mb-5">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white mb-2">
              Studio Session Interrupted
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
              {friendly}
            </p>
            <button
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0369A1] text-white text-sm font-medium hover:bg-[#075985] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Return to Studio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
