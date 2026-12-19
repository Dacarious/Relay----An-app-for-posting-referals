import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-gutter-xl">
          <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-xl max-w-md w-full flex flex-col gap-gutter-md text-center">
            <h1 className="font-headline text-headline-md text-on-surface">
              Something went wrong
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              We hit an unexpected error loading Relay. Reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-gutter-md py-gutter-sm bg-primary text-on-primary rounded-sm border border-primary hover:bg-primary-container font-label text-label-lg cursor-pointer self-center"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
