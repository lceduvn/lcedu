import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  currentPath: string;
  onRetry?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class AppViewErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[AppViewErrorBoundary] View rendering error:', error, errorInfo);
  }

  public componentDidUpdate(prevProps: Props) {
    // When currentPath changes (user clicks another nav link), automatically reset the error state!
    if (prevProps.currentPath !== this.props.currentPath && this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    if (typeof (window as any).navigateTo === 'function') {
      (window as any).navigateTo('/');
    } else {
      window.location.href = '/';
    }
  };

  public render() {
    if (this.state.hasError) {
      const errorMessage =
        this.state.error?.message || 'Đã xảy ra sự cố không xác định khi tải giao diện phân hệ này.';

      return (
        <div className="flex-1 w-full min-h-[65vh] flex items-center justify-center p-4 sm:p-6 font-['Nunito',sans-serif]">
          <div className="bg-white rounded-3xl border border-red-200/90 shadow-xl max-w-lg w-full p-6 sm:p-8 text-center space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto shadow-sm">
              <AlertCircle size={28} />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Không thể tải nội dung trang
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                Phân hệ tại đường dẫn{' '}
                <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                  {this.props.currentPath}
                </span>{' '}
                gặp sự cố khi nạp. Thanh điều hướng và các tính năng khác của hệ thống vẫn hoạt động bình thường.
              </p>
            </div>

            <div className="bg-red-50/70 border border-red-200/80 rounded-2xl p-3.5 text-left">
              <span className="text-[10px] font-mono font-bold text-red-500 uppercase tracking-wider block mb-1">
                Chi tiết sự cố:
              </span>
              <p className="text-xs font-mono font-semibold text-red-700 break-words line-clamp-3">
                {errorMessage}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-sm transition-all cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Thử tải lại</span>
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition-all cursor-pointer"
              >
                <Home size={14} />
                <span>Về Trang Chủ</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
