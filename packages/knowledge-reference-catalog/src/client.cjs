const React = require("react");
const { DataPanel, PanelErrorBoundary, styles } = require("../../shared/panel-helpers.cjs");

function KnowledgeReferenceCatalogPanel({ load }) {
  return React.createElement(PanelErrorBoundary, null,
    React.createElement(DataPanel, {
      load,
      title: "Knowledge References",
      emptyText: "No knowledge references are available.",
      renderItem: (reference) => React.createElement("li", { key: reference.referenceId, style: styles.item },
        React.createElement("div", { style: styles.row },
          React.createElement("strong", { style: styles.strong }, reference.title || reference.referenceId),
          React.createElement("span", { style: styles.secondary }, `${reference.provider} · ${reference.visibility}`)),
        React.createElement("div", { style: styles.secondary }, reference.referenceId),
        React.createElement("div", { style: styles.secondary }, reference.ref),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } },
          `${reference.planIds?.length ?? 0} plan(s) · ${reference.artifactIds?.length ?? 0} artifact(s)`)),
    }));
}

const inject = ["slots", "remote"];

function apply(ctx) {
  ctx.effect(() => {
    const dispose = ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
      name: "settings.plugins.tab",
      id: "dsh-control-plane-knowledge-reference-catalog",
      order: 60,
      label: () => "Knowledge References",
      inject: () => ({
        load: async () => {
          const controlPlane = ctx.get("remote.controlPlane");
          if (!controlPlane) throw new Error("control-plane Remote unavailable");
          const result = await controlPlane.knowledgeReferenceCatalog();
          if (!result.ok) throw new Error("control-plane Remote unavailable");
          return result.value.references;
        },
      }),
    }, KnowledgeReferenceCatalogPanel));
    return dispose;
  }, "dsh-control-plane: knowledge reference catalog registration");
}

module.exports = { apply, inject };
