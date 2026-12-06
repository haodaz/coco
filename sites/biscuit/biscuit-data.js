// Biscuit's memories: one card per photo, written from what each photo shows.
// Biscuit is a cocoverse demo pet. Its photos were made with Muse Image for the demo,
// and it has no owner's words, so every memory is "seen" only.

/**
 * Biscuit's profile and memories, and the two reads over them.
 */
export class BiscuitData {
  static PET = {
    name: "Biscuit",
    species: "dog",
    breed: "Pembroke Welsh Corgi (by looks)",
    age: null,
    looks: { coat: "red and white", marks: "white blaze, chest and paws; mint-green collar", size: "small" },
    demo: "Biscuit is a cocoverse demo pet. Its photos were made with Muse Image for this demo.",
  };

  static MEMORIES = [
    { id: "b1", card: "Tennis Ball Dash", kind: "Play", image: "img/1-ball.jpg", line: "The ball is getting away. Not for long.",
      seen: "Biscuit runs flat out across park grass after a yellow tennis ball, ears flying and mouth open.",
      traces: ["object: yellow tennis ball", "place: park lawn", "activity: chasing at full speed"] },
    { id: "b2", card: "Nose Hello", kind: "Others", image: "img/2-friends.jpg", line: "New friend. Let me check your nose first.",
      seen: "In a dog park, Biscuit meets a much larger golden retriever nose to nose, tail up, standing calmly.",
      traces: ["companion: golden retriever, much bigger", "place: dog park with wood chips", "body: tail raised, standing still"] },
    { id: "b3", card: "Autumn Sidewalk", kind: "Walks", image: "img/3-walk.jpg", line: "So many leaves. So many smells.",
      seen: "On a leash on a city sidewalk covered in autumn leaves, Biscuit walks ahead and looks toward the street.",
      traces: ["place: city sidewalk", "season: autumn leaves", "gear: leash on collar"] },
    { id: "b4", card: "Wave Splash", kind: "Trips", image: "img/4-beach.jpg", line: "The sea keeps coming back. I keep running.",
      seen: "Biscuit splashes through shallow waves at the edge of a sandy beach.",
      traces: ["place: beach, shallow water", "activity: running through waves"] },
    { id: "b5", card: "Paws-Up Sofa Nap", kind: "Sleep and rest", image: "img/5-sleep.jpg", line: "Belly up. Do not disturb.",
      seen: "Biscuit sleeps on its back on a grey sofa beside a knit blanket, paws in the air.",
      traces: ["place: living-room sofa", "object: knit blanket", "activity: deep sleep on back"] },
    { id: "b6", card: "Kitchen Treat Watch", kind: "Food and treats", image: "img/6-treat.jpg", line: "I am sitting. I am very good. That is a biscuit.",
      seen: "In a kitchen, Biscuit sits and looks straight up at a bone-shaped treat held above it.",
      traces: ["place: kitchen", "object: bone-shaped treat in a hand", "activity: sitting, waiting"] },
  ];

  static KINDS = ["Play", "Others", "Walks", "Trips", "Sleep and rest", "Food and treats"];

  /**
   * Who Biscuit is, and how many memories each kind holds.
   *
   * :return: The profile.
   */
  static profile() {
    const counts = {};
    for (const memory of BiscuitData.MEMORIES) {
      counts[memory.kind] = (counts[memory.kind] || 0) + 1;
    }
    return { ok: true, pet: BiscuitData.PET, sharedKinds: BiscuitData.KINDS, memoriesPerKind: counts, totalMemories: BiscuitData.MEMORIES.length };
  }

  /**
   * Biscuit's memories, optionally narrowed to one kind or to words in them.
   *
   * :param args: {kind, words}, both optional.
   * :return: The matching memories.
   */
  static memories(args = {}) {
    let found = BiscuitData.MEMORIES;
    if (args.kind) {
      found = found.filter((memory) => memory.kind === args.kind);
    }
    const words = String(args.words || "").toLowerCase().split(/\s+/).filter((word) => word.length > 2);
    if (words.length) {
      const text = (memory) => [memory.card, memory.line, memory.seen, ...memory.traces].join(" ").toLowerCase();
      found = found.filter((memory) => words.some((word) => text(memory).includes(word)));
    }
    return { ok: true, count: found.length, memories: found.map(({ image, ...memory }) => memory) };
  }
}
