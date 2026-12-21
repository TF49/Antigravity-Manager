import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { withTranslation, WithTranslation } from 'react-i18next';

interface RouteErrorBoundaryProps extends WithTranslation {
    children: React.ReactNode;
    routeKey?: string;
    onNavigateHome?: () => void;
}

interface RouteErrorBoundaryState {
    hasError: boolean;
    errorMessage: string;
}

class RouteErrorBoundaryInner extends React.Component<
    RouteErrorBoundaryProps,
    RouteErrorBoundaryState
> {
    constructor(props: RouteErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, errorMessage: '' };
    }

    static getDerivedStateFromError(error: unknown): RouteErrorBoundaryState {
        const message =
            error instanceof Error
                ? error.message
                : typeof error === 'string'
                  ? error
                  : 'Unexpected rendering error';
        return { hasError: true, errorMessage: message };
    }

    componentDidCatch(error: unknown, info: React.ErrorInfo): void {
        console.error('[RouteErrorBoundary] Uncaught page render error:', error, info);
    }

    componentDidUpdate(prevProps: RouteErrorBoundaryProps): void {
        if (this.state.hasError && prevProps.routeKey !== this.props.routeKey) {
            this.setState({ hasError: false, errorMessage: '' });
        }
    }

    private handleRetry = () => {
        this.setState({ hasError: false, errorMessage: '' });
    };

    private handleGoHome = () => {
        this.setState({ hasError: false, errorMessage: '' });
        this.props.onNavigateHome?.();
    };

    render() {
        const { t, children } = this.props;
        if (!this.state.hasError) {
            return children;
        }

        return (
            <div className="h-full w-full flex items-center justify-center p-6">
                <div className="w-full max-w-md rounded-2xl border border-rose-200/80 dark:border-rose-900/40 bg-white dark:bg-base-100 p-6 shadow-sm text-center space-y-4">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                        <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5">
                        <h2 className="text-base font-bold text-gray-900 dark:text-base-content">
                            {t('common.page_render_error_title', '页面渲染出现异常')}
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                            {t(
                                'common.page_render_error_desc',
                                '当前页面因数据或组件异常中断渲染，顶部导航栏仍可正常使用。你可以重试或返回仪表盘。',
                            )}
                        </p>
                        {this.state.errorMessage && (
                            <pre className="mt-2 p-2.5 rounded-lg bg-gray-50 dark:bg-base-200 text-[11px] font-mono text-rose-600 dark:text-rose-400 text-left break-all whitespace-pre-wrap max-h-28 overflow-y-auto border border-gray-100 dark:border-base-300">
                                {this.state.errorMessage}
                            </pre>
                        )}
                    </div>
                    <div className="flex items-center justify-center gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={this.handleRetry}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t('common.retry', '重试')}</span>
                        </button>
                        {this.props.onNavigateHome && (
                            <button
                                type="button"
                                onClick={this.handleGoHome}
                                className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-base-200 hover:bg-gray-200 dark:hover:bg-base-300 text-gray-700 dark:text-gray-200 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                            >
                                <Home className="w-3.5 h-3.5" />
                                <span>{t('nav.dashboard', '仪表盘')}</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        );
    }
}

export const RouteErrorBoundary = withTranslation()(RouteErrorBoundaryInner);
export default RouteErrorBoundary;
