import React from 'react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  stackSummary: string;
}

function clearAllLocalCachesAndReboot(): void {
  try {
    window.localStorage.clear();
  } catch {
    // ignore storage errors
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // ignore storage errors
  }
  try {
    if ('caches' in window) {
      void window.caches.keys().then((keys) => {
        keys.forEach((k) => {
          void window.caches.delete(k);
        });
      });
    }
  } catch {
    // ignore CacheStorage errors
  }
  window.location.reload();
}

function formatStackSummary(error: unknown, componentStack?: string): string {
  const parts: string[] = [];
  if (error instanceof Error && error.stack) {
    parts.push(
      error.stack
        .split('\n')
        .slice(0, 8)
        .join('\n'),
    );
  }
  if (componentStack) {
    const trimmed = componentStack
      .trim()
      .split('\n')
      .slice(0, 6)
      .join('\n');
    if (trimmed) {
      parts.push(`[Component Stack]\n${trimmed}`);
    }
  }
  return parts.join('\n\n') || '스택 정보 없음';
}

/**
 * MDSMEDICINE · 쥐룡기어 V1.03 최상위 React AppErrorBoundary
 * - 부팅/렌더링 중 어떤 예외가 발생해도 어두운 빈 화면(Dark Screen) 상태로 멈추지 않고
 *   정확한 에러 메시지·스택 요약과 [로컬 캐시 초기화 후 재부팅] 복구 UI를 즉시 표시한다.
 * - 외부 CSS 로드 실패 시에도 보이도록 인라인 고대비 스타일을 사용한다.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      stackSummary: '',
    };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const errorMessage =
      error instanceof Error
        ? `${error.name}: ${error.message}`
        : String(error ?? '알 수 없는 부팅 오류');
    return {
      hasError: true,
      errorMessage,
      stackSummary: formatStackSummary(error),
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[MDSMEDICINE AppErrorBoundary]', error, info);
    this.setState({
      stackSummary: formatStackSummary(error, info?.componentStack ?? undefined),
    });
  }

  handleRetryMount = (): void => {
    this.setState({ hasError: false, errorMessage: '', stackSummary: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        aria-live="assertive"
        data-testid="app_error_boundary_overlay"
        style={{
          minHeight: '100vh',
          width: '100%',
          boxSizing: 'border-box',
          background: '#0b1020',
          color: '#f8fafc',
          padding: '24px 16px',
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '560px',
            background: '#131b31',
            border: '1px solid #ef4444',
            borderRadius: '16px',
            padding: '20px',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              padding: '4px 10px',
              borderRadius: '999px',
              background: 'rgba(239, 68, 68, 0.2)',
              color: '#fca5a5',
              fontSize: '12px',
              fontWeight: 700,
              marginBottom: '10px',
            }}
          >
            🛡️ MDSMEDICINE V1.04 부팅 안전 복구 모드
          </div>

          <h1
            style={{
              margin: '0 0 8px 0',
              fontSize: '18px',
              fontWeight: 800,
              color: '#ffffff',
            }}
          >
            앱 렌더링 중 오류가 감지되었습니다
          </h1>

          <p
            style={{
              margin: '0 0 14px 0',
              fontSize: '13px',
              lineHeight: 1.5,
              color: '#cbd5e1',
            }}
          >
            어두운 빈 화면 대신 진단 정보를 표시합니다. 아래 버튼으로 로컬 캐시를 초기화하고
            안전하게 재부팅할 수 있습니다.
          </p>

          <div
            style={{
              background: '#0a0f1d',
              border: '1px solid #334155',
              borderRadius: '10px',
              padding: '12px',
              marginBottom: '12px',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#f87171',
                marginBottom: '6px',
              }}
            >
              오류 메시지
            </div>
            <div
              style={{
                fontSize: '13px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                color: '#fecaca',
                wordBreak: 'break-word',
              }}
            >
              {this.state.errorMessage}
            </div>
          </div>

          <details
            open
            style={{
              background: '#0a0f1d',
              border: '1px solid #334155',
              borderRadius: '10px',
              padding: '10px 12px',
              marginBottom: '16px',
            }}
          >
            <summary
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#94a3b8',
                cursor: 'pointer',
              }}
            >
              스택 요약 보기
            </summary>
            <pre
              style={{
                margin: '8px 0 0 0',
                fontSize: '11px',
                lineHeight: 1.45,
                color: '#cbd5e1',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                maxHeight: '180px',
                overflowY: 'auto',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              {this.state.stackSummary}
            </pre>
          </details>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button
              type="button"
              data-testid="boot_clear_cache_reboot_btn"
              onClick={clearAllLocalCachesAndReboot}
              style={{
                flex: '1 1 220px',
                minHeight: '48px',
                padding: '12px 16px',
                borderRadius: '12px',
                border: 'none',
                background: '#ef4444',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              🔄 로컬 캐시 초기화 후 재부팅
            </button>
            <button
              type="button"
              data-testid="boot_retry_mount_btn"
              onClick={this.handleRetryMount}
              style={{
                flex: '0 1 130px',
                minHeight: '48px',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid #475569',
                background: '#1e293b',
                color: '#e2e8f0',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              다시 시도
            </button>
          </div>
        </div>
      </div>
    );
  }
}
