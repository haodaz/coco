# cocoverse on the open agentic web

Built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (submission period from Nov 11, 2026).
Everything before the tag [`before-agentic-web`](https://github.com/haodaz/coco/tree/before-agentic-web) (last commit Nov 10, 2026) existed before the challenge; everything below was added during it.

## What changed during the challenge

| Date | What |
| --- | --- |
| 2026-12-06 | Every cocoverse share link is also an agent site: `/a/<token>/chat` is the pet twin's page, `/a/<token>/pet_twin` its network URL, following the [Open Agentic Web MVP spec](https://github.com/cognizant-ai-labs/agentic-web). Two agents (the pet speaks, `memory_keeper` reads), two read-only tools over `/api/a/<token>`, which returns only what the link shares. Runs in the visitor's browser on the visitor's own LLM key. |
| 2026-12-06 | Biscuit (`sites/biscuit`), a second agent site on its own origin: before a playdate it asks Coco's twin, after the visitor agrees on a consent card, and writes a playdate note with one of four verdicts and reasons tied to cards on both sides. |
| 2026-12-10 | First live runs on Otari: Coco's twin answers from its cards and refuses care questions; Biscuit → Coco playdate works end to end. |
| 2026-12-10 | The twin's page became the pet: its animated character (thinking, leaning in on a consent card, happy or puzzled after an answer), the shared card paintings, and the cards each answer names shown under it. |
| 2026-12-27 | Biscuit went live on its own origin, https://biscuit-twin.vercel.app, and asks Coco's twin through a real cocoverse.app playdate link: the consent card names www.cocoverse.app, and the playdate note cites cards from both pets. |

## How it fits the spec

- **Network as data**: `public/agent/pet_twin.hocon` → `pet_twin.network.json`, with `agent-manifest.json`, `links.json` and `.well-known/` discovery files, served with CORS from every link's base.
- **Runs in the browser**: the agentify-website runtime in `public/agent/runtime/`; cocoverse pays for no model calls.
- **Private context, deny by default**: only sitter and playdate links are agents (public card and universe links are not); a link shares only the kinds of moment its owner picked; medicine, food amounts and the home never leave cocoverse. Turning the link off turns the agent off.
- **Site to site**: other agent sites run the twin in their own visitor's browser and read the same two tools through `bridge/`, only after their visitor agrees.

## To do

- [ ] Page finish: bring the twin's page up to the rest of cocoverse (card frames and holo, the pack-opening feel, the memory graph), and give Biscuit the same care.
- [ ] Tighten grounding: no small inferences beyond the cards ("fan of soft things", "no chasing").
- [x] Production playdate link from cocoverse.app in `sites/biscuit/biscuit.hocon` (tools, link_labels, instruction tool name) and `allowed_peers` (2026-12-27; `check_partner.mjs` passes from Biscuit's origin).
- [ ] Bring both sites' runtime and build up to the current agentify-website skill (it now wants each agent to list its `website_*` tools).
- [x] Biscuit on its own host, https://biscuit-twin.vercel.app (2026-12-27); `check_partner.mjs` passes for both sites.
- [x] A way into the agent page from cocoverse itself: "Open twin" on each sitter and playdate link under Friends, and a quiet link on the sitter and playdate pages (2026-12-27).
- [x] Spec checks shown: `sites/biscuit/checks.html` ("What Biscuit will not do") makes a denied origin, an over-budget second call, a composition cycle and an invalid network on the real runtime and shows each one stopped with the runtime's error (2026-12-27).
- [ ] List both sites in the challenge's `docs/agentic_websites.md` (pull request).
- [ ] Video under 2 minutes, in Elodie's own voice; screenshots; Devpost description; Otari account email and one-line feedback.
- [ ] Before submitting: remove local test links, check the live pages once more.
