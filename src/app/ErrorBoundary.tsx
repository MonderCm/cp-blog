import { Component, type ErrorInfo, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[app-error-boundary]", error, info.componentStack);
  }

  private reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="grid min-h-[100dvh] place-items-center bg-[var(--background)] px-5 text-[var(--text-primary)]">
        <section
          aria-live="assertive"
          className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <p className="text-xs text-[var(--accent-text)]">Application error</p>
          <h1 className="mt-3 text-2xl tracking-tight">界面暂时无法继续显示</h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            当前错误已被隔离，没有触碰本地数据。可以先重试界面；若问题持续存在，再重新启动应用。
          </p>
          <details className="mt-5 text-xs text-[var(--text-tertiary)]">
            <summary className="cursor-pointer">查看错误信息</summary>
            <pre className="mt-2 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--surface-muted)] p-3">
              {this.state.error.message}
            </pre>
          </details>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="primary" onClick={this.reset}>
              重试界面
            </Button>
            <Button onClick={() => window.location.reload()}>
              重新加载应用
            </Button>
          </div>
        </section>
      </main>
    );
  }
}
