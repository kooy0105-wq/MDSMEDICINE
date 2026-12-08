import React from 'react';

interface A35ErrorBoundaryProps {
  sectionTitle: string;
  children: React.ReactNode;
  onReset?: () => void;
}

interface A35ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Galaxy A35 제3보호층 — 크래시 방어 React ErrorBoundary
 * 7개 메인 탭 및 B07 피테르 코치 카드에서 예기치 않은 런타임 오류가 발생해도
 * 앱 전체 화이트스크린 대신 "안전 복구" 카드로 즉시 복구할 수 있게 보호한다.
 */
export class A35ErrorBoundary extends React.Component<
  A35ErrorBoundaryProps,
  A35ErrorBoundaryState
> {
  constructor(props: A35ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): A35ErrorBoundaryState {
    const msg = error instanceof Error ? error.message : String(error ?? '알 수 없는 오류');
    return { hasError: true, errorMessage: msg };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error(`[MDSMEDICINE A35 ErrorBoundary - ${this.props.sectionTitle}]`, error, info);
  }

  handleSafeRecover = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <section
          className="mds-error-boundary-card"
          role="alert"
          aria-live="assertive"
          data-testid="a35_error_boundary_fallback"
        >
          <div className="mds-error-boundary-header">
            <span className="mds-error-boundary-badge">🛡️ A35 안전 보호 모드</span>
            <h3 className="mds-error-boundary-title">{this.props.sectionTitle} 일시 오류 감지</h3>
          </div>
          <p className="mds-error-boundary-desc">
            화면 표시 중 일시적 오류가 발생했으나 앱 전체를 안전하게 보호했습니다.
            {this.state.errorMessage ? ` (${this.state.errorMessage.slice(0, 120)})` : ''}
          </p>
          <button
            type="button"
            className="mds-error-boundary-btn"
            onClick={this.handleSafeRecover}
          >
            🔄 안전 복구
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}
