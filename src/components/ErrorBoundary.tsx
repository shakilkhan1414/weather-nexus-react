import { Component, type ReactNode } from 'react';

/** Keeps search and saved places usable if a forecast fails to render. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section role="alert" className="card lg:col-span-12">
        <h1 className="text-xl font-bold">This forecast could not be shown</h1>
        <p className="mt-2 text-mute">Try another place, or reload the page.</p>
        <button type="button" className="btn mt-4" onClick={() => location.reload()}>Reload</button>
      </section>
    );
  }
}
