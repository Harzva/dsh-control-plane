const React = require("react");
const { DataPanel, PanelErrorBoundary, styles } = require("../../shared/panel-helpers.cjs");

function PlanPanel({ load }) {
  return React.createElement(PanelErrorBoundary, null,
    React.createElement(DataPanel, {
      load,
      title: "Plan Panel",
      emptyText: "No plans are available.",
      renderItem: (plan) => React.createElement("li", { key: plan.planId, style: styles.item },
        React.createElement("div", { style: styles.row },
          React.createElement("strong", { style: styles.strong }, plan.title || plan.planId),
          React.createElement("span", { style: styles.secondary }, `${plan.status} · ${plan.progress}%`)),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } }, plan.planId),
        React.createElement("div", { style: { ...styles.secondary, marginTop: "4px" } },
          `${plan.artifactIds?.length ?? 0} artifact(s) · ${plan.knowledgeReferenceIds?.length ?? 0} knowledge reference(s)`),
        React.createElement("div", {
          role: "progressbar",
          "aria-valuemin": 0,
          "aria-valuemax": 100,
          "aria-valuenow": plan.progress,
          style: { height: "4px", marginTop: "8px", background: "var(--dsw-alias-bg-layer-1)", borderRadius: "3px" },
        }, React.createElement("span", {
          style: { display: "block", width: `${plan.progress}%`, height: "100%", background: "var(--dsw-alias-state-business-primary)", borderRadius: "3px" },
        })),
      ),
    }));
}

const inject = ["slots", "remote"];

function apply(ctx) {
  ctx.effect(() => {
    const dispose = ctx.slots.inject("settings.plugins.tab", () => ctx.slots.register({
      name: "settings.plugins.tab",
      id: "dsh-control-plane-plan-panel",
      order: 40,
      label: () => "Plan Panel",
      inject: () => ({
        load: async () => {
          const controlPlane = ctx.get("remote.controlPlane");
          if (!controlPlane) throw new Error("control-plane Remote unavailable");
          const result = await controlPlane.planPanel();
          if (!result.ok) throw new Error("control-plane Remote unavailable");
          return result.value.plans;
        },
      }),
    }, PlanPanel));
    return dispose;
  }, "dsh-control-plane: plan panel registration");
}

module.exports = { apply, inject };
