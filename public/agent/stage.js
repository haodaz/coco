// The pet on the page: its living character, its name and its cards, so a visitor talks to the pet,
// not to a chat window. Reads the same link data as the twin's tools; changes nothing in cocoverse.
// Everything here is decoration over the runtime's chat: if it fails, the chat still works.
import { TwinData } from "./twin-data.js";

/** How each mood loops through its frames: [frame index, milliseconds], as in cocoverse's Character. */
const TIMELINE = {
  idle: [[0, 3600], [1, 160], [0, 2600], [1, 160]],
  happy: [[0, 900], [2, 700]],
  confused: [[0, 2200], [1, 150]],
  thinking: [[0, 1100], [1, 1100]],
  close: [[0, 1600], [1, 1800]],
  busy: [[0, 650], [1, 650]],
};

/**
 * The pet's character: stacked frames that loop like a GIF, with a body motion per mood.
 */
class Character {
  constructor(host, moods) {
    this.host = host;
    this.moods = moods;
    this.mood = null;
    this.timer = null;
    this.img = document.createElement("img");
    this.img.alt = "";
    this.img.decoding = "async";
    host.append(this.img);
    for (const frames of Object.values(moods)) {
      for (const src of frames) {
        new Image().src = src; // warm the cache so mood changes never flash
      }
    }
    this.set("idle");
  }

  set(asked) {
    const mood = this.moods[asked]?.length ? asked : "idle";
    if (mood === this.mood) {
      return;
    }
    this.mood = mood;
    this.host.dataset.mood = mood;
    clearTimeout(this.timer);
    const frames = this.moods[mood] || [];
    const steps = (TIMELINE[mood] || TIMELINE.idle).filter(([f]) => f < frames.length);
    let i = 0;
    const show = () => {
      const [frame, ms] = steps[i] || [0, 1000];
      this.img.src = frames[frame] || frames[0] || "";
      if (steps.length < 2) {
        return;
      }
      const hold = ms > 600 ? ms * (0.6 + Math.random() * 0.9) : ms;
      this.timer = setTimeout(() => { i = (i + 1) % steps.length; show(); }, hold);
    };
    show();
  }
}

/**
 * Builds the stage beside the chat and keeps it in step with the conversation.
 */
export class Stage {
  static async start() {
    const data = await TwinData.load();
    const pet = data.pet;
    document.title = `Talk with ${pet.name} · cocoverse`;
    for (const el of document.querySelectorAll("[data-pet-name]")) {
      el.textContent = pet.name;
    }
    const kinds = document.querySelector("#pet-kinds");
    kinds.replaceChildren(...data.sharedKinds.map((kind) => Object.assign(document.createElement("li"), { textContent: kind })));
    const host = document.querySelector("#pet-character");
    Stage.character = Object.keys(data.moods || {}).length ? new Character(host, data.moods) : null;
    if (!Stage.character) {
      host.remove();
    }
    Stage.pet = pet;
    Stage.cards = data.memories.filter((memory) => memory.art);
    const strip = document.querySelector("#pet-cards");
    strip.replaceChildren(...Stage.cards.map((memory) => {
      const tile = Stage.cardFace(memory, "button");
      tile.addEventListener("click", () => Stage.open(memory));
      return tile;
    }));
    Stage.wake();
    Stage.suggest(pet);
    Stage.watchChat();
  }

  /**
   * One shared card as a collectible: the painting, its name on it, a rim that catches the light,
   * and a tilt toward the pointer, like the cards inside cocoverse.
   *
   * :param memory: The shared memory, with card, kind and art.
   * :param tag: "button" for a card that opens, "div" for the opened card.
   * :return: The card element.
   */
  static cardFace(memory, tag) {
    const card = document.createElement(tag);
    card.className = "cv-card";
    if (tag === "button") {
      card.type = "button";
      card.setAttribute("aria-label", `${memory.card}, ${memory.kind}. Open this card.`);
    }
    const inner = Object.assign(document.createElement("span"), { className: "cv-card-in" });
    const img = Object.assign(document.createElement("img"), { src: memory.art, alt: tag === "button" ? "" : memory.card, loading: "lazy", draggable: false });
    const text = Object.assign(document.createElement("span"), { className: "cv-card-text" });
    text.append(Object.assign(document.createElement("b"), { textContent: memory.card }), Object.assign(document.createElement("small"), { textContent: memory.kind }));
    inner.append(img, Object.assign(document.createElement("span"), { className: "cv-card-rim" }), text, Object.assign(document.createElement("span"), { className: "cv-card-glare" }));
    card.append(inner);
    const turn = (event) => {
      const box = card.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
      card.style.setProperty("--px", `${x * 100}%`);
      card.style.setProperty("--py", `${y * 100}%`);
      card.style.setProperty("--rx", `${((0.5 - y) * 18).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${((x - 0.5) * 22).toFixed(2)}deg`);
      card.style.setProperty("--on", "1");
    };
    const rest = () => {
      for (const name of ["--rx", "--ry", "--on"]) {
        card.style.removeProperty(name);
      }
    };
    card.addEventListener("pointermove", turn);
    card.addEventListener("pointerleave", rest);
    card.addEventListener("pointercancel", rest);
    return card;
  }

  /** Open one card large, with the pet's own line, and a way to ask the pet about that moment. */
  static open(memory) {
    const dialog = document.querySelector("#pet-card");
    document.querySelector("#pet-card-face").replaceChildren(Stage.cardFace(memory, "div"));
    document.querySelector("#pet-card-kind").textContent = memory.kind;
    document.querySelector("#pet-card-name").textContent = memory.card;
    document.querySelector("#pet-card-line").textContent = memory.line ? `\u201c${memory.line}\u201d` : "";
    const ask = document.querySelector("#pet-card-ask");
    const asleep = document.body.classList.contains("cv-asleep");
    ask.textContent = asleep ? `Wake ${Stage.pet.name} to ask` : `Ask ${Stage.pet.name} about this`;
    ask.onclick = () => {
      dialog.close();
      if (asleep) {
        document.querySelector("#pet-wake").scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        Stage.ask(`Tell me about ${memory.card}.`);
      }
    };
    document.querySelector("#pet-card-close").onclick = () => dialog.close();
    dialog.onclick = (event) => {
      if (event.target === dialog) {
        dialog.close(); // a click on the veil
      }
    };
    dialog.showModal();
  }

  /**
   * The wake card's buttons press the runtime's own, so signing in and keys stay the runtime's work.
   */
  static wake() {
    for (const button of document.querySelectorAll("#pet-wake [data-wake]")) {
      button.addEventListener("click", () => {
        const settings = document.querySelector("#agent-app .ns-settings");
        if (button.dataset.wake === "own") {
          if (settings) {
            settings.open = true;
            settings.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          return;
        }
        document.getElementById(button.dataset.wake)?.click();
      });
    }
  }

  /** Questions a stranger can tap, so nobody has to think of the first one. */
  static suggest(pet) {
    const row = document.querySelector("#pet-suggest");
    const questions = [`Hi ${pet.name}, who are you?`, "What do you love to play with?", "What are you like on walks?", "How are you with other dogs?"];
    row.replaceChildren(...questions.map((question) => {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: question });
      button.addEventListener("click", () => Stage.ask(question));
      return button;
    }));
  }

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

  /** The character thinks while the twin works, leans in on a consent card, and lights up when it answers. */
  static watchChat() {
    const app = document.querySelector("#agent-app");
    let seen = 0;
    const update = () => {
      const msgs = document.querySelector("#ns-msgs");
      if (!msgs) {
        return;
      }
      const busy = !!msgs.querySelector(".ns-turn-status") || !!app.querySelector(".ns-status.busy");
      const asking = [...msgs.querySelectorAll(".ns-consent")].some((card) => !card.querySelector(".ns-consent-done"));
      const answers = [...msgs.querySelectorAll(".ns-msg.bot")].filter((m) => !m.matches(".ns-turn-status, .ns-consent, .ns-linker"));
      if (!busy) {
        // only once an answer has finished streaming, so the runtime never rewrites over the chips
        for (const answer of answers.slice(1)) {
          Stage.cite(answer);
        }
      }
      document.body.classList.toggle("cv-talking", msgs.querySelectorAll(".ns-msg.user").length > 0);
      // the first questions belong in the room, just above the composer
      const composer = app.querySelector(".ns-chat > .ns-inputbar");
      const suggest = document.querySelector("#pet-suggest");
      if (composer && suggest && suggest.nextElementSibling !== composer) {
        composer.before(suggest);
      }
      // asleep: no AI connected yet. The runtime's badge says "API key required"; the same badge turns
      // red for a provider error too, and then the chat must stay in sight with the error in it.
      const asleep = /key required/i.test(app.querySelector(".ns-llmbadge.error")?.textContent || "");
      document.body.classList.toggle("cv-asleep", asleep);
      document.body.classList.toggle("cv-awake", !asleep && !!app.querySelector(".ns-llmbadge"));
      const settings = app.querySelector(".ns-settings");
      if (asleep && settings && !Stage.tucked) {
        Stage.tucked = true;
        settings.open = false; // the wake card leads; the full settings stay one tap away
      }
      if (!Stage.character) {
        return;
      }
      if (asking) {
        Stage.character.set("close");
      } else if (busy) {
        Stage.character.set("thinking");
      } else if (answers.length > seen) {
        const text = answers[answers.length - 1].innerText.toLowerCase();
        const unsure = /no memory|no card|don't have a card|do not have a card|not shared|don't know|do not know/.test(text) && !/i remember this from/.test(text);
        Stage.character.set(unsure ? "confused" : "happy");
        clearTimeout(Stage.back);
        Stage.back = setTimeout(() => Stage.character.set("idle"), 2600);
      }
      seen = answers.length;
    };
    new MutationObserver(update).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    update();
  }

  /** Under an answer, show the cards it names, as small paintings: the evidence, in sight. */
  static cite(answer) {
    if (answer.dataset.cited) {
      return;
    }
    const text = answer.innerText.toLowerCase();
    const named = Stage.cards.filter((memory) => text.includes(memory.card.toLowerCase()));
    answer.dataset.cited = "1";
    if (!named.length) {
      return;
    }
    const row = document.createElement("div");
    row.className = "cv-cites";
    for (const memory of named) {
      const chip = document.createElement("span");
      chip.className = "cv-cite";
      const img = Object.assign(document.createElement("img"), { src: memory.art, alt: "" });
      const label = document.createElement("span");
      label.append(Object.assign(document.createElement("b"), { textContent: memory.card }), Object.assign(document.createElement("small"), { textContent: memory.kind }));
      chip.append(img, label);
      row.append(chip);
    }
    answer.append(row);
  }
}

if (typeof window !== "undefined") {
  Stage.start().catch((error) => {
    const shared = document.querySelector("#pet-shared");
    if (shared) {
      shared.textContent = error.message;
    }
    console.error("The pet's stage could not load", error);
  });
}
