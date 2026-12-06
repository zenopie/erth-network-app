import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page failed to render:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page-wrap" role="alert">
        <div className="card card-pad" style={{ maxWidth: 560, margin: "40px auto" }}>
          <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>This page could not be shown</h2>
          <p style={{ color: "var(--ink-secondary)", fontSize: 14.5, marginBottom: 18 }}>
            Something read from the chain could not be displayed:{" "}
            {String(this.state.error?.message ?? this.state.error).slice(0, 200)}
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
}
