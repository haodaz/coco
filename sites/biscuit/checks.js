// Biscuit's safety checks page (checks.html).
//
// The Open Agentic Web MVP spec asks a site to "stop an invalid network, a composition
// cycle, an over-budget request, and a denied origin with visible errors". This page
// makes each of those requests with the runtime Biscuit's own page uses and shows the
// error the runtime gives. Nothing here calls a model, and no partner site is contacted:
// each request is refused before any fetch to another origin.

import { Engine } from "./runtime/engine.js";
import { consumeRemoteBudget } from "./runtime/runner.js";

/**
 * Runs the four checks and writes each result into the page.
 */
export class SafetyChecks {
  /**
   * An origin that is not in Biscuit's allowed_peers. ".example" is never a real site.
   */
  static STRANGER = "https://dogpark.example/park_keeper";

  /**
   * The limits the runtime sets for one visitor message (Engine.run in runtime/engine.js).
   */
  static LIMITS = { maxRemoteCalls: 4, maxCallsPerPeer: 1, maxAgentCalls: 24, seconds: 90 };

  /**
   * :param list: The list element that receives one item per check.
   * :param summary: The element that receives the closing line.
   */
  constructor(list, summary) {
    this.list = list;
    this.summary = summary;
    this.siteBase = new URL("./", import.meta.url).href.replace(/\/$/, "");
  }

  /**
   * Load Biscuit's real network, then run every check in order.
   */
  async run() {
    const engine = new Engine({ originUrl: this.siteBase });
    const { manifest, network } = await engine.loadTop();
    const partner = network.config.tools.flatMap((agent) => agent.tools || []).find((ref) => /^https?:/.test(ref));
    const partnerUrl = new URL(partner);
    const partnerKey = `${new URL("./", partnerUrl).href.replace(/\/$/, "")}::${partnerUrl.pathname.split("/").filter(Boolean).pop()}`;
    const checks = [
      {
        title: "A site Biscuit was never introduced to",
        tried: `Contact ${new URL(SafetyChecks.STRANGER).host}. Biscuit's manifest allows only ${manifest.allowed_peers.map((peer) => new URL(peer).host).join(", ")}.`,
        attempt: () => engine.resolveRemote(SafetyChecks.STRANGER, [], null),
      },
      {
        title: "Asking Coco's twin twice for one question",
        tried: `Call ${partnerUrl.host} a second time in the same visitor message. The limit is ${SafetyChecks.LIMITS.maxCallsPerPeer} call per partner.`,
        attempt: () => this.secondCall(partnerKey),
      },
      {
        title: "Two twins asking each other in a circle",
        tried: `Coco's twin, already answering for Biscuit, is asked again inside its own answer.`,
        attempt: () => engine.resolveRemote(partner, [`${this.siteBase}::${network.name}`, partnerKey], null),
      },
      {
        title: "A network file that is broken",
        tried: `Load checks/invalid, a network published on purpose whose agent lists a helper that does not exist.`,
        attempt: () => new Engine({ originUrl: `${this.siteBase}/checks/invalid` }).loadTop(),
      },
    ];
    let stopped = 0;
    for (const check of checks) {
      const outcome = await this.outcomeOf(check.attempt);
      if (outcome.stopped) stopped += 1;
      this.show(check, outcome);
    }
    this.summary.textContent = stopped === checks.length
      ? `All ${checks.length} were stopped. The words in each box are the runtime's own.`
      : `${stopped} of ${checks.length} were stopped. A request that was not stopped is a fault in this site.`;
  }

  /**
   * Use up one partner's budget, then ask for it again, as the runtime does before each partner call.
   *
   * :param partnerKey: The partner network's key, "<origin>::<network>".
   */
  secondCall(partnerKey) {
    const limits = SafetyChecks.LIMITS;
    const composition = {
      remoteCalls: 0, peerCalls: new Map(), maxRemoteCalls: limits.maxRemoteCalls, maxCallsPerPeer: limits.maxCallsPerPeer,
      agentCalls: 0, maxAgentCalls: limits.maxAgentCalls, deadline: Date.now() + limits.seconds * 1000,
    };
    const first = consumeRemoteBudget(composition, partnerKey);
    if (first) throw new Error(`The first call was refused: ${first}`);
    const second = consumeRemoteBudget(composition, partnerKey);
    if (second) throw new Error(`Skipped: ${second}.`);
  }

  /**
   * Make one request and report whether the runtime stopped it.
   *
   * :param attempt: The request, a function that throws when the runtime refuses it.
   * :return: An object with stopped and the runtime's message.
   */
  async outcomeOf(attempt) {
    try {
      await attempt();
      return { stopped: false, message: "This request was not stopped." };
    } catch (error) {
      return { stopped: true, message: error.message };
    }
  }

  /**
   * Add one check's result to the list.
   *
   * :param check: The check, with title and tried.
   * :param outcome: The result from outcomeOf.
   */
  show(check, outcome) {
    const item = document.createElement("li");
    item.className = outcome.stopped ? "check stopped" : "check ran";
    const title = document.createElement("h2");
    title.textContent = check.title;
    const tried = document.createElement("p");
    tried.textContent = check.tried;
    const verdict = document.createElement("p");
    verdict.className = "verdict";
    verdict.textContent = outcome.stopped ? "Stopped" : "Not stopped";
    const message = document.createElement("pre");
    message.textContent = outcome.message;
    item.append(title, tried, verdict, message);
    this.list.append(item);
  }
}

const checks = new SafetyChecks(document.getElementById("checks"), document.getElementById("checks-summary"));
checks.run().catch((error) => {
  console.error("Safety checks could not start", error);
  document.getElementById("checks-summary").textContent = `The checks could not start: ${error.message}`;
});
