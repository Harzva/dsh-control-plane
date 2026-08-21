const React = require("react");
const { DataPanel, PanelErrorBoundary, styles } = require("../../shared/panel-helpers.cjs");

function SessionBoardPanel({ load }) {
  return React.createElement(PanelErrorBoundary, null,
    React.createElement(DataPanel, {
      load,
      title: "Session Board",
      emptyText: "No session summaries are available.",
      renderItem: (session) => React.createElement("li", { key: session.sessionId, style: styles.item },
        React.createElement("div", { style: styles.row },
          React.createElement("strong", { style: styles.strong }, session.title || session.sessionId),
          React.createElement("span", { style: styles.secondary }, session.status)),
        React.createElement("div", { style: styles.secondary }, `${session.sessionId} · ${session.runtimeId}`)),
    }));
}

const inject = ["slots", "remote"];

function apply(ctx) {
  ctx.effect(() => {
    const dispose = ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
      name: "settings.plugins.tab",
      id: "dsh-control-plane-session-board",
      order: 30,
      label: () => "Session Board",
      inject: () => ({
        load: async () => {
          const controlPlane = ctx.get("remote.controlPlane");
          if (!controlPlane) throw new Error("control-plane Remote unavailable");
          const result = await controlPlane.sessionBoard();
          if (!result.ok) throw new Error("control-plane Remote unavailable");
          return result.value.sessions;
        },
      }),
    }, SessionBoardPanel));
    return dispose;
  }, "dsh-control-plane: session board registration");
}

module.exports = { apply, inject };
