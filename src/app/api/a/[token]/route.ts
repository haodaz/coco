import { NextResponse } from "next/server";
import { SENSES } from "@/lib/memory";
import { openShare, sharedCards, sharedContext } from "@/lib/shares";
import { packFor } from "@/lib/species";

export const dynamic = "force-dynamic";

// The pet's open agent reads this (Open Agentic Web): the same things the link's own page may show and talk about,
// as plain data for the agent's tools. Only sitter and playdate links, where the owner picked the kinds of moment to
// share; a public "universe" or card link shows a few paintings, not memories, so it is not an agent. A revoked link is not either.
// It runs on this origin only (the agent's bridge frame and the agent page are both here), so it sends no CORS header.
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const o = await openShare(token, ["sitter", "playdate"]);
  if (!o) return NextResponse.json({ error: "This link is no longer active." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const { pet, share } = o;
  const kinds = new Set(packFor(pet.species).quest.map((q) => q.pattern));
  const context = sharedContext(o);
  const byId = new Map(sharedCards(o.state, pet, share).map((c) => [c.id, c]));
  const slots = packFor(pet.species).quest;
  // pictures go through the link's own media route, which serves only the character and the shared cards
  const media = (f: string | null | undefined) => (f ? `/api/s/${token}/media/${f.replace("/api/art/", "").replace(/\?.*$/, "")}` : null);
  // the kind of moment, named as the owner chose it when making the link
  const kindOf = (c: { pattern?: keyof typeof SENSES | null; slotId?: string | null }) => {
    const p = c.pattern ?? slots.find((s) => s.id === c.slotId)?.pattern;
    return p ? SENSES[p] : null;
  };
  return NextResponse.json(
    {
      link: { kind: share.kind, label: share.label },
      pet: context.profile,
      moods: Object.fromEntries(Object.entries(pet.character?.moods ?? {}).map(([m, frames]) => [m, frames.map((f) => media(f)!)])),
      sharedKinds: share.topics.filter((t) => kinds.has(t)).map((t) => SENSES[t]),
      memories: context.imprints
        .filter((m) => byId.has(m.id))
        .map((m) => {
          const c = byId.get(m.id)!;
          return { id: m.id, card: c.name, line: c.line, kind: kindOf(c), moment: m.kind, date: m.date, seen: m.seen, ownerSaid: m.ownerSaid, traces: m.traces, art: media(c.art) };
        }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
