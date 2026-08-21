const React = require("react");
const { DataPanel, PanelErrorBoundary, styles } = require("../../shared/panel-helpers.cjs");

function ScenarioCatalogPanel({ load }) {
  return React.createElement(PanelErrorBoundary, null,
    React.createElement(DataPanel, {
      load,
      title: "Scenario Catalog",
      emptyText: "No scenario adapters are available.",
      renderItem: (scenario) => React.createElement("li", { key: scenario.scenarioId, style: styles.item },
        React.createElement("div", { style: styles.row },
          React.createElement("strong", { style: styles.strong }, scenario.title || scenario.scenarioId),
          React.createElement("span", { style: styles.secondary }, `${scenario.adapterId} · ${scenario.status}`)),
        React.createElement("div", { style: styles.secondary }, `${scenario.scenarioId} · plan ${scenario.planId}`),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } },
          `${scenario.topics.length} topic(s) · ${scenario.questionSet.total} question(s) · ${scenario.questionSet.answered} answered`),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } },
          `${scenario.source.sourceType} · ${scenario.source.license} · ${scenario.source.commit}`),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } },
          `${scenario.sessionIds.length} session(s) · ${scenario.artifactIds.length} artifact(s) · ${scenario.knowledgeReferenceIds.length} knowledge reference(s)`),
      ),
    }));
}

const inject = ["slots", "remote"];

function apply(ctx) {
  ctx.effect(() => {
    const dispose = ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
      name: "settings.plugins.tab",
      id: "dsh-control-plane-scenario-catalog",
      order: 70,
      label: () => "Scenario Catalog",
      inject: () => ({
        load: async () => {
          const controlPlane = ctx.get("remote.controlPlane");
          if (!controlPlane) throw new Error("control-plane Remote unavailable");
          const result = await controlPlane.scenarioCatalog();
          if (!result.ok) throw new Error("control-plane Remote unavailable");
          return result.value.scenarios;
        },
      }),
    }, ScenarioCatalogPanel));
    return dispose;
  }, "dsh-control-plane: scenario catalog registration");
}

module.exports = { apply, inject };
