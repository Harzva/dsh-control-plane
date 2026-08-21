const React = require("react");

class PanelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Keep optional panel failures local and do not echo transport details.
    if (typeof console !== "undefined" && typeof console.warn === "function") {
      console.warn("dsh-control-plane: optional panel disabled after a render failure");
    }
  }

  render() {
    if (this.state.failed) {
      return React.createElement("p", { role: "alert", style: styles.muted }, "Panel unavailable");
    }
    return this.props.children;
  }
}

function DataPanel({ load, title, emptyText, renderItem }) {
  const [request, setRequest] = React.useState(0);
  const [state, setState] = React.useState({ status: "loading", items: [] });

  React.useEffect(() => {
    let active = true;
    setState({ status: "loading", items: [] });
    Promise.resolve().then(load).then((items) => {
      if (active) setState({ status: "ready", items: Array.isArray(items) ? items : [] });
    }, () => {
      if (active) setState({ status: "error", items: [] });
    });
    return () => {
      active = false;
    };
  }, [load, request]);

  return React.createElement("section", {
    "data-dsh-control-plane-panel": title,
    "aria-busy": state.status === "loading",
    style: styles.panel,
  },
    React.createElement("div", { style: styles.heading },
      React.createElement("h3", { style: styles.title }, title),
      React.createElement("button", {
        type: "button",
        onClick: () => setRequest((value) => value + 1),
        style: styles.button,
      }, "Refresh")),
    state.status === "loading" ? React.createElement("p", { style: styles.muted }, "Loading…") : null,
    state.status === "error" ? React.createElement("p", { role: "alert", style: styles.error }, "Unable to load this panel.") : null,
    state.status === "ready" && state.items.length === 0 ? React.createElement("p", { style: styles.muted }, emptyText) : null,
    state.status === "ready" && state.items.length > 0 ? React.createElement("ul", { style: styles.list }, state.items.map(renderItem)) : null,
  );
}

const styles = {
  panel: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    width: "100%",
    maxWidth: "760px",
    color: "var(--dsw-alias-label-primary)",
  },
  heading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
  },
  title: { margin: 0, fontSize: "14px", lineHeight: "20px" },
  button: {
    border: "1px solid var(--dsw-alias-border-l2)",
    borderRadius: "6px",
    background: "var(--dsw-alias-bg-layer-1)",
    color: "var(--dsw-alias-label-primary)",
    cursor: "pointer",
    padding: "4px 9px",
  },
  list: { display: "flex", flexDirection: "column", gap: "8px", listStyle: "none", margin: 0, padding: 0 },
  item: {
    border: "1px solid var(--dsw-alias-border-l2)",
    borderRadius: "8px",
    background: "var(--dsw-alias-bg-layer-3)",
    padding: "10px 12px",
  },
  row: { display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "baseline" },
  strong: { fontSize: "13px", lineHeight: "18px" },
  secondary: { color: "var(--dsw-alias-label-secondary)", fontSize: "12px", lineHeight: "17px" },
  muted: { color: "var(--dsw-alias-label-tertiary)", fontSize: "12px", lineHeight: "18px", margin: 0 },
  error: { color: "var(--dsw-alias-state-error-primary)", fontSize: "12px", lineHeight: "18px", margin: 0 },
};

module.exports = { DataPanel, PanelErrorBoundary, styles };
