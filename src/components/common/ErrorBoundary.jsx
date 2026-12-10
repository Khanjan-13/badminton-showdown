import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { clearSession } from '../../services/authService';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Application render error:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetSession = () => {
    clearSession();
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F5F7] p-4">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-7 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-[#1D1D1F]">
              Unable to render this view
            </h1>
            <p className="mt-2 text-sm text-[#6E6E73]">
              {this.state.error?.message || 'An unexpected rendering error occurred.'}
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
              >
                <RefreshCw className="h-4 w-4" />
                Reload page
              </button>
              <button
                type="button"
                onClick={this.handleResetSession}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-[#1D1D1F] hover:bg-neutral-50"
              >
                Return to Live Board
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
