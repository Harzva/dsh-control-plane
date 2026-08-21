const remoteClient = require("../../remote-client/src/client.cjs");
const runtimeCatalog = require("../../runtime-catalog/src/client.cjs");
const sessionBoard = require("../../session-board/src/client.cjs");
const planPanel = require("../../plan-panel/src/client.cjs");
const artifactBoard = require("../../artifact-board/src/client.cjs");
const knowledgeReferenceCatalog = require("../../knowledge-reference-catalog/src/client.cjs");
const scenarioCatalog = require("../../scenario-catalog/src/client.cjs");

async function apply(ctx) {
  const disposeRemote = await remoteClient.apply(ctx);
  runtimeCatalog.apply(ctx);
  sessionBoard.apply(ctx);
  planPanel.apply(ctx);
  artifactBoard.apply(ctx);
  knowledgeReferenceCatalog.apply(ctx);
  scenarioCatalog.apply(ctx);
  return async () => {
    await disposeRemote?.();
  };
}

module.exports = { apply, inject: ["slots", "remote"] };
