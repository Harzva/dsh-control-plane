const remoteClient = require("../../remote-client/src/client.cjs");
const runtimeCatalog = require("../../runtime-catalog/src/client.cjs");
const sessionBoard = require("../../session-board/src/client.cjs");
const planPanel = require("../../plan-panel/src/client.cjs");

async function apply(ctx) {
  const disposeRemote = await remoteClient.apply(ctx);
  runtimeCatalog.apply(ctx);
  sessionBoard.apply(ctx);
  planPanel.apply(ctx);
  return async () => {
    await disposeRemote?.();
  };
}

module.exports = { apply, inject: ["slots", "remote"] };
