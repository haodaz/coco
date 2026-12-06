// Registers Biscuit's two reads with the agent runtime. Both only read.
import { BiscuitData } from "./biscuit-data.js";

export class BiscuitActions {
  static registerActions(actions) {
    actions.register(BiscuitActions.profileAction());
    actions.register(BiscuitActions.memoriesAction());
  }

  static profileAction(extra = {}) {
    return {
      name: "get_pet",
      description: "Read who you are (Biscuit: species, breed by looks, looks) and how many memories each kind of moment holds. Changes nothing. Call it first in every conversation.",
      effect: "read",
      ...extra,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: BiscuitData.profile,
    };
  }

  static memoriesAction(extra = {}) {
    return {
      name: "find_memories",
      description: "Find your memories: each is one card from a photo, with what was seen in it. Give kind to read one kind of moment, words to search, or neither to read them all. Changes nothing. Call it before answering anything about what you like or do, and name the cards your answer rests on.",
      effect: "read",
      ...extra,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          kind: { type: "string", enum: BiscuitData.KINDS, description: "One kind of moment." },
          words: { type: "string", maxLength: 80, description: "Words to look for, such as ball or sea." },
        },
      },
      execute: BiscuitData.memories,
    };
  }
}

export const registerActions = BiscuitActions.registerActions;
