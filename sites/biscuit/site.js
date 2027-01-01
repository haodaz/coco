// Mounts the assistant inside the existing page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from assistant-section.html.
// Biscuit's page shows its cards from the same data the assistant reads.
import { BiscuitData } from "./biscuit-data.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = "Hi, I am Biscuit. Ask me about me, or ask whether Coco and I would get along. I will ask Coco's twin first, if you say yes.";

  /**
   * The confirmation dialog's words for each irreversible action. Name each button after
   * what it does, so that "Cancel" never has two meanings. With no irreversible action,
   * leave this empty.
   */
  static DIALOGS = {};

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      // Without a key the chat cannot answer yet. This is the same test as the
      // runtime's "API key required" badge in runtime/ui.js.
      const needsKey = !booted.engine.mockLLM
        && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? ""
        : "";
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   * Focus the card while it waits, then put focus back in the chat.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer, unchanged: "allow", "always" or "decline". The runtime
   *   allows the call when this returns nothing.
   */
  static async consent(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action, such as items, total, name,
   * email and what undoing it would cost, from the page's own read-only operations, so
   * no rule is copied here. When the operation's own check refuses the call, return
   * {refusal: reason}, and review() opens no dialog.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {} when the action has none.
   */
  static reviewDetails(action, args) {
    // The twin has no irreversible actions: both of its tools only read.
    return {};
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
/**
 * Biscuit on the page: its six cards, the wake card, and the first questions.
 * All of it is decoration over the runtime's chat: if it fails, the chat still works.
 */
export class BiscuitStage {
  /**
   * The question this site exists for. It gets its own look among the first questions.
   */
  static PLAYDATE = "Would you and Coco get along on a playdate?";

  static QUESTIONS = ["Who are you, Biscuit?", "What do you love to play?", BiscuitStage.PLAYDATE];

  /**
   * Lay out the cards, the first questions and the wake card, and follow the chat's state.
   */
  static start() {
    const fan = document.querySelector("#cards");
    BiscuitData.MEMORIES.forEach((memory) => {
      const card = BiscuitStage.cardFace(memory, "button");
      card.addEventListener("click", BiscuitStage.open.bind(null, memory));
      fan.append(card);
    });
    const row = document.querySelector("#suggest");
    for (const question of BiscuitStage.QUESTIONS) {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: question });
      if (question === BiscuitStage.PLAYDATE) {
        button.className = "bk-playdate";
      }
      button.addEventListener("click", BiscuitStage.ask.bind(null, question));
      row.append(button);
    }
    for (const button of document.querySelectorAll("#wake [data-wake]")) {
      button.addEventListener("click", BiscuitStage.wake.bind(null, button.dataset.wake));
    }
    BiscuitStage.linkPartner();
    new MutationObserver(BiscuitStage.follow).observe(document.querySelector("#agent-app"), { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    BiscuitStage.follow();
  }

  /**
   * One card as a collectible: the photo, its name on it, a warm rim, and a tilt toward the pointer.
   *
   * :param memory: One of BiscuitData.MEMORIES.
   * :param tag: "button" for a card that opens, "div" for the opened card.
   * :return: The card element.
   */
  static cardFace(memory, tag) {
    const card = document.createElement(tag);
    card.className = "bk-card";
    if (tag === "button") {
      card.type = "button";
      card.setAttribute("aria-label", `${memory.card}, ${memory.kind}. Open this card.`);
    }
    const inner = Object.assign(document.createElement("span"), { className: "bk-card-in" });
    const img = Object.assign(document.createElement("img"), { src: memory.image, alt: tag === "button" ? "" : memory.seen, draggable: false });
    const text = Object.assign(document.createElement("span"), { className: "bk-card-text" });
    text.append(Object.assign(document.createElement("b"), { textContent: memory.card }), Object.assign(document.createElement("small"), { textContent: memory.kind }));
    inner.append(img, Object.assign(document.createElement("span"), { className: "bk-card-rim" }), text, Object.assign(document.createElement("span"), { className: "bk-card-glare" }));
    card.append(inner);
    card.addEventListener("pointermove", BiscuitStage.turn.bind(null, card));
    card.addEventListener("pointerleave", BiscuitStage.rest.bind(null, card));
    card.addEventListener("pointercancel", BiscuitStage.rest.bind(null, card));
    return card;
  }

  /**
   * Turn a card toward the pointer and move the light on it.
   *
   * :param card: The card element.
   * :param event: The pointer event.
   */
  static turn(card, event) {
    const box = card.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    card.style.setProperty("--px", `${x * 100}%`);
    card.style.setProperty("--py", `${y * 100}%`);
    card.style.setProperty("--rx", `${((0.5 - y) * 18).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${((x - 0.5) * 22).toFixed(2)}deg`);
    card.style.setProperty("--on", "1");
  }

  /**
   * Let a card settle back when the pointer leaves it.
   *
   * :param card: The card element.
   */
  static rest(card) {
    for (const name of ["--rx", "--ry", "--on"]) {
      card.style.removeProperty(name);
    }
  }

  /**
   * Open one card large, with Biscuit's line, and a way to ask Biscuit about that moment.
   *
   * :param memory: One of BiscuitData.MEMORIES.
   */
  static open(memory) {
    const dialog = document.querySelector("#open-card");
    document.querySelector("#open-card-face").replaceChildren(BiscuitStage.cardFace(memory, "div"));
    document.querySelector("#open-card-kind").textContent = memory.kind;
    document.querySelector("#open-card-name").textContent = memory.card;
    document.querySelector("#open-card-line").textContent = `\u201c${memory.line}\u201d`;
    const asleep = document.body.classList.contains("bk-asleep");
    const ask = document.querySelector("#open-card-ask");
    ask.textContent = asleep ? "Wake Biscuit to ask" : "Ask Biscuit about this";
    ask.onclick = () => {
      dialog.close();
      if (asleep) {
        document.querySelector("#wake").scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        BiscuitStage.ask(`Tell me about ${memory.card}.`);
      }
    };
    document.querySelector("#open-card-close").onclick = dialog.close.bind(dialog);
    dialog.onclick = (event) => {
      if (event.target === dialog) {
        dialog.close(); // a click on the veil
      }
    };
    dialog.showModal();
  }

  /**
   * Send a question through the runtime's own composer.
   *
   * :param question: The question text.
   */
  static ask(question) {
    const input = document.querySelector("#ns-input");
    const send = document.querySelector("#agent-app .ns-send");
    if (!input || !send) {
      return;
    }
    input.value = question;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    send.click();
  }

  /**
   * A wake card button presses the runtime's own, so signing in and keys stay the runtime's work.
   *
   * :param way: The id of the runtime's button, or "own" to open the full settings.
   */
  static wake(way) {
    if (way !== "own") {
      document.getElementById(way)?.click();
      return;
    }
    const settings = document.querySelector("#agent-app .ns-settings");
    if (settings) {
      settings.open = true;
      settings.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /**
   * Point the "Coco's twin" link at the partner's own page, read from this site's published network.
   */
  static async linkPartner() {
    try {
      const network = await (await fetch(new URL("./biscuit.network.json", import.meta.url))).json();
      const partner = Object.keys(network.link_labels || {})[0];
      if (partner) {
        document.querySelector("#partner-link").href = partner.replace(/\/[^/]+$/, "/chat");
      }
    } catch (error) {
      console.warn("The partner link keeps its default", error);
    }
  }

  /**
   * Keep the page in step with the runtime: asleep without an AI, awake with one, talking after the first message.
   */
  static follow() {
    const app = document.querySelector("#agent-app");
    // The runtime's badge says "API key required" without a key. The same badge turns red for a
    // provider error too, and then the chat must stay in sight with the error in it.
    const asleep = /key required/i.test(app.querySelector(".ns-llmbadge.error")?.textContent || "");
    document.body.classList.toggle("bk-asleep", asleep);
    document.body.classList.toggle("bk-awake", !asleep && !!app.querySelector(".ns-llmbadge"));
    document.body.classList.toggle("bk-talking", app.querySelectorAll("#ns-msgs .ns-msg.user").length > 0);
    const settings = app.querySelector(".ns-settings");
    if (asleep && settings && !BiscuitStage.tucked) {
      BiscuitStage.tucked = true;
      settings.open = false; // the wake card leads; the full settings stay one tap away
    }
    // the first questions belong in the room, just above the composer
    const composer = app.querySelector(".ns-chat > .ns-inputbar");
    const suggest = document.querySelector("#suggest");
    if (composer && suggest && suggest.nextElementSibling !== composer) {
      composer.before(suggest);
    }
  }
}

if (typeof window !== "undefined") {
  BiscuitStage.start();
  await AssistantMount.start();
}
