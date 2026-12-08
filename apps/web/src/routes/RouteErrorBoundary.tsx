import { Component, type PropsWithChildren } from 'react';
import { ErrorState } from '../components/feedback';

class RouteLoadError extends Error {}

export async function routeModule<T>(module: Promise<T>): Promise<T> {
  try { return await module; }
  catch (cause) { throw new RouteLoadError('Route module unavailable', { cause }); }
}

export class RouteErrorBoundary extends Component<PropsWithChildren, { failure?: 'render' | 'chunk' }> {
  state: { failure?: 'render' | 'chunk' } = {};
  static getDerivedStateFromError(error: unknown) {
    return { failure: error instanceof RouteLoadError || (error instanceof Error && /dynamically imported module|module script|loading chunk/i.test(error.message)) ? 'chunk' : 'render' };
  }
  render() {
    if (!this.state.failure) return this.props.children;
    return <main className="mx-auto max-w-xl p-6"><ErrorState
      title={this.state.failure === 'chunk' ? 'Không tải được mã giao diện' : 'Không thể hiển thị trang'}
      onRetry={() => location.reload()} /><a className="cc-link" href="/">Về trang chủ</a></main>;
  }
}
