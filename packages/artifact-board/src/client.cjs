const React = require("react");
const { DataPanel, PanelErrorBoundary, styles } = require("../../shared/panel-helpers.cjs");

function ArtifactBoardPanel({ load }) {
  return React.createElement(PanelErrorBoundary, null,
    React.createElement(DataPanel, {
      load,
      title: "Artifact Board",
      emptyText: "No artifact references are available.",
      renderItem: (artifact) => React.createElement("li", { key: artifact.artifactId, style: styles.item },
        React.createElement("div", { style: styles.row },
          React.createElement("strong", { style: styles.strong }, artifact.title || artifact.artifactId),
          React.createElement("span", { style: styles.secondary }, `${artifact.artifactType} · ${artifact.visibility}`)),
        React.createElement("div", { style: styles.secondary }, artifact.artifactId),
        React.createElement("div", { style: styles.secondary }, artifact.ref),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } },
          `${artifact.planIds?.length ?? 0} plan(s) · ${artifact.knowledgeReferenceIds?.length ?? 0} knowledge reference(s)`)),
    }));
}

const inject = ["slots", "remote"];

function apply(ctx) {
  ctx.effect(() => {
    const dispose = ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
      name: "settings.plugins.tab",
      id: "dsh-control-plane-artifact-board",
      order: 50,
      label: () => "Artifact Board",
      inject: () => ({
        load: async () => {
          const controlPlane = ctx.get("remote.controlPlane");
          if (!controlPlane) throw new Error("control-plane Remote unavailable");
          const result = await controlPlane.artifactBoard();
          if (!result.ok) throw new Error("control-plane Remote unavailable");
          return result.value.artifacts;
        },
      }),
    }, ArtifactBoardPanel));
    return dispose;
  }, "dsh-control-plane: artifact board registration");
}

module.exports = { apply, inject };
