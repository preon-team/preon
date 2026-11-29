import { Component, type ReactNode } from "react";
import { STORAGE_KEY } from "../demo/engine";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class DemoErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private handleRecover = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors during recovery reset.
    }
    window.location.assign("/admin");
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="recovery-shell" role="alert">
          <div className="card recovery-card">
            <p className="eyebrow">PreOn 시연 상태 복구</p>
            <h1>화면 렌더링 중 예기치 않은 오류가 발생했습니다</h1>
            <p className="muted">
              브라우저에 저장된 시연 데이터가 손상되었거나 호환되지 않을 수
              있습니다. 아래 버튼을 누르면 합성 시연 기준선으로 안전하게
              초기화합니다.
            </p>
            <div className="hero-actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={this.handleRecover}
              >
                시연 데이터 초기화 및 복구
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
