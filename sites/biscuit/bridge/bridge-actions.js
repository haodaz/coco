// The reads Biscuit's twin shares with other agent sites. Biscuit's page is public, so both go to every site.
import { BiscuitActions } from "../site-actions.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    const shared = { availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE };
    actions.register(BiscuitActions.profileAction(shared));
    actions.register(BiscuitActions.memoriesAction(shared));
  }
}

export const registerActions = BridgeActions.registerActions;
