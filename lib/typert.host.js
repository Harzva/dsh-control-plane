import { TYPERT as childManifest } from "../packages/host/lib/typert.host.js";

const packageName = "dsh-control-plane";

export const TYPERT = {
  ...childManifest,
  package: packageName,
  invocations: childManifest.invocations.map((invocation) => ({
    ...invocation,
    id: invocation.id.replace("dsh-control-plane-host", packageName),
    result: {
      ...invocation.result,
      typeSymbol: invocation.result.typeSymbol.replace("dsh-control-plane-host", packageName),
    },
  })),
};

export default TYPERT;
