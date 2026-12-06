// The reads this pet twin shares with other agent sites, through its action bridge.
// When another site's assistant asks this twin, the bridge loads this module in a hidden
// frame on cocoverse's origin. It reads only what the link already shows to anyone who
// holds it, so the owner chose to share it with every site ("*"). Writes: none.
import { TwinActions } from "../site-actions.js";

class BridgeActions {
  /**
   * Every site on the web. The owner confirmed it for both reads: they return only what
   * the link's own page shows, and the owner can turn the link off at any time.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    const shared = { availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE };
    actions.register(TwinActions.profileAction(shared));
    actions.register(TwinActions.memoriesAction(shared));
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
