const React = require("react");
const { DataPanel, PanelErrorBoundary, styles } = require("../../shared/panel-helpers.cjs");

function RuntimeCatalogPanel({ load }) {
  return React.createElement(PanelErrorBoundary, null,
    React.createElement(DataPanel, {
      load,
      title: "Runtime Catalog",
      emptyText: "No local runtimes are configured.",
      renderItem: (runtime) => React.createElement("li", { key: runtime.runtimeId, style: styles.item },
        React.createElement("div", { style: styles.row },
          React.createElement("strong", { style: styles.strong }, runtime.runtimeId),
          React.createElement("span", { style: styles.secondary }, runtime.status)),
        React.createElement("div", { style: styles.secondary }, `${runtime.adapterId} · ${runtime.profileId}`),
        React.createElement("div", { style: styles.secondary }, runtime.summary)),
    }));
}

const inject = ["slots", "remote"];

function apply(ctx) {
  ctx.effect(() => {
    const dispose = ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
      name: "settings.plugins.tab",
      id: "dsh-control-plane-runtime-catalog",
      order: 20,
      label: () => "Runtime Catalog",
      inject: () => ({
        load: async () => {
          const controlPlane = ctx.get("remote.controlPlane");
          if (!controlPlane) throw new Error("control-plane Remote unavailable");
          const result = await controlPlane.runtimeCatalog();
          if (!result.ok) throw new Error("control-plane Remote unavailable");
          return result.value.runtimes;
        },
      }),
    }, RuntimeCatalogPanel));
    return dispose;
  }, "dsh-control-plane: runtime catalog registration");
}

module.exports = { apply, inject };
