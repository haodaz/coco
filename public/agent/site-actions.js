// Registers the pet twin's reads with the agent runtime, on the twin's own page.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>. Both are reads: the
// twin cannot change anything in cocoverse.
import { TwinData } from "./twin-data.js";

/**
 * The twin's two reads, shared word for word with other agent sites by the bridge.
 */
export class TwinActions {
  static KINDS = ["Sleep and rest", "Food and treats", "Play", "You", "Walks", "Trips", "Others", "Quirks", "Lookouts", "Home", "Little details", "How it moves"];

  /**
   * Register every action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(TwinActions.profileAction());
    actions.register(TwinActions.memoriesAction());
  }

  /**
   * The pet's profile and what this link shares.
   *
   * :param extra: Fields the bridge adds, such as availability and callerOrigins.
   * :return: The action definition.
   */
  static profileAction(extra = {}) {
    return {
      name: "get_pet",
      description: "Read who you are (name, species, breed, sex, age, looks), which kinds of moment your owner shared through this link, and how many memories each kind holds. Changes nothing. Call it first in every conversation, before you say anything about yourself.",
      effect: "read",
      ...extra,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: TwinData.profile,
    };
  }

  /**
   * Find memories, each one real moment (a card) with what was seen in it and what the owner said.
   *
   * :param extra: Fields the bridge adds, such as availability and callerOrigins.
   * :return: The action definition.
   */
  static memoriesAction(extra = {}) {
    return {
      name: "find_memories",
      description: "Find your memories: each is one card from a real photo, with what was seen in it (seen, traces) and what your owner said (ownerSaid, which outranks what was seen). Give kind to read one kind of moment, words to search, or neither to read them all. Changes nothing. Call it before answering anything about what you like, do or are like, and name the cards your answer rests on.",
      effect: "read",
      ...extra,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          kind: { type: "string", enum: TwinActions.KINDS, description: "One kind of moment, from sharedKinds in website_get_pet." },
          words: { type: "string", maxLength: 80, description: "Words to look for, such as ball or rain." },
        },
      },
      execute: TwinData.memories,
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = TwinActions.registerActions;
