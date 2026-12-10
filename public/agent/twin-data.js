// Reads what one cocoverse link shares about a pet, from cocoverse's own server.
// The link's token is in this bundle's address: /a/<token>/..., so the page and the
// bridge frame both find it the same way. Nothing here reads or changes a page.

/**
 * The data behind one shared link: the pet's profile, the kinds of moment its owner
 * shared, and the memories (cards) in those kinds. Nothing else leaves cocoverse.
 */
export class TwinData {
  /**
   * The link token from a bundle address such as https://www.cocoverse.app/a/<token>/site.js.
   *
   * :param url: An address inside the bundle.
   * :return: The token, or null when the address has none.
   */
  static tokenFrom(url) {
    const match = new URL(url).pathname.match(/\/a\/([\w-]{12,40})\//);
    return match ? match[1] : null;
  }

  /**
   * Fetch the link's data once per page or frame.
   *
   * :return: A promise of {link, pet, sharedKinds, memories}.
   * :raises Error: When the link is not active or the server cannot be reached.
   */
  static load() {
    if (!TwinData.pending) {
      TwinData.pending = TwinData.fetchLink();
      TwinData.pending.catch(() => { TwinData.pending = null; });
    }
    return TwinData.pending;
  }

  static async fetchLink() {
    const token = TwinData.tokenFrom(import.meta.url);
    if (!token) {
      throw new Error("This page is not opened from a cocoverse link.");
    }
    const response = await fetch(new URL(`/api/a/${token}`, import.meta.url), { cache: "no-store" });
    if (response.status === 404) {
      throw new Error("This cocoverse link is no longer active. Its owner turned it off.");
    }
    if (!response.ok) {
      throw new Error(`cocoverse answered ${response.status}.`);
    }
    return response.json();
  }

  /**
   * Who the pet is and what its owner shared through this link.
   *
   * :return: A promise of the profile, the shared kinds of moment and how many memories each holds.
   */
  static async profile() {
    const data = await TwinData.load();
    const counts = {};
    for (const kind of data.sharedKinds) {
      counts[kind] = 0;
    }
    for (const memory of data.memories) {
      counts[memory.kind] = (counts[memory.kind] || 0) + 1;
    }
    return {
      ok: true,
      pet: data.pet,
      sharedKinds: data.sharedKinds,
      memoriesPerKind: counts,
      totalMemories: data.memories.length,
      notShared: "Anything outside sharedKinds was not shared through this link: medicine, food amounts, the home, the owner's details, and every other kind of moment.",
    };
  }

  /**
   * The pet's memories, optionally narrowed to one kind of moment or to words in them.
   *
   * :param args: {kind, words}, both optional.
   * :return: A promise of the matching memories, each one card with what was seen and what the owner said.
   */
  static async memories(args = {}) {
    const data = await TwinData.load();
    let found = data.memories;
    if (args.kind) {
      if (!data.sharedKinds.includes(args.kind)) {
        return { ok: false, reason: `"${args.kind}" is not a kind of moment this link shares. Shared kinds: ${data.sharedKinds.join(", ") || "none"}.` };
      }
      found = found.filter((memory) => memory.kind === args.kind);
    }
    const words = String(args.words || "").toLowerCase().split(/\s+/).filter((word) => word.length > 2);
    if (words.length) {
      const text = (memory) => [memory.card, memory.line, memory.seen, memory.ownerSaid, ...(memory.traces || [])].join(" ").toLowerCase();
      found = found.filter((memory) => words.some((word) => text(memory).includes(word)));
    }
    // pictures are for the page, not for the model
    return { ok: true, count: found.length, memories: found.slice(0, 30).map(({ art, ...memory }) => memory) };
  }
}
