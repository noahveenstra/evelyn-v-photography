# Project design context

## Required for every design task

Read and follow [LLM UI Smells & How to Avoid Them](docs/design/llm-ui-smells.md) before starting any design, redesign, or UI review. This applies to the public website, previews, the private admin and backend interfaces, and individual components, including their copy, feedback, and motion.

Open the [design skill directory](docs/design/skills.md) each time and read and apply the upstream skills relevant to the work. Before shipping, run the guide's checklist on changed screens and components. If skill advice conflicts with the guide or Evelyn's approved design direction, follow the project guidance.

## Project references

Before making visual, UX, content-structure, or navigation changes, also read:

- `docs/visual-direction-2026-11-26.md` — current editorial direction and open layout decisions.
- `docs/client-reference-directions-2026-10-10.md` — five earlier client-reference explorations and their validation limits. These are historical explorations, not the selected base.

1. `docs/anna-jane-design-guidance.md` — earlier supporting reference analysis; its opening note explains what remains current.
2. `docs/audits/11-anna-jane-media.md` — full-site evidence, competitive comparison, and limitations.
3. `docs/design-directions.md` — the six distinct Editorial/Cinematic architectures.

Use the current visual-direction brief to guide design decisions. Anika B Photography is the current layout reference; the specific page arrangements that resonated remain to be identified. Use Anna Jane Media as supporting research where relevant. Do not copy either reference's assets, text, prices, or business claims.

The user explicitly changed the visual scope on November 26, 2026: do not use the original Scrapbook as the site's base. Build an editorial, deeply authentic site that feels personal, well-loved, intentionally used, and lived-in. The homepage should be one continuous scroll with layered copy, photos, and small details; deeper pages can cover About, packages, methodology, and confirmed content. Use magazine-like typography, grain and worn/vintage cues, handwritten elements, and playful copy. Start with quiet transitions and hover states; decide any prominent animation moments later. Keep photography prominent and wedding/couple/portrait work easy to find. Existing concepts are explorations.

The user's latest instructions take precedence. Business details still marked open in `docs/project-brief.md` remain unconfirmed; competitor details are not Evelyn's policies. For production copy, confirm rates, package scope, service area, and workflow rather than inferring them from references.

# Working on Linear issues (Evelyn V Photography team)

The ordered launch queue lives in Linear issue EVP-79 ("START HERE"). Every open issue begins with an `Order: Step N of M` line and the sections Context, Do this, Out of scope, Done when, Verify, Depends on / decisions.

1. Take the lowest-numbered step whose "do after" issues are all Done, and move it to In Progress.
2. If the issue starts with `NEEDS A PERSON`, do only the prep steps, comment, and move to the next unblocked step. Don't make Evelyn's or Noah's decisions.
3. Follow "Do this" in order. If the repo doesn't match the issue, comment and ask instead of guessing.
4. Open one PR per issue on a branch `evp-<number>`, titled `EVP-<number> · <summary>`. Don't use `Fixes`, `Closes` or `Resolves` keywords.
5. Before review, run `npm ci && npm ci --prefix api/admin/media && npm run build && npm test` plus the issue's Verify commands.
6. Mark the issue Done only when every "Done when" item is true, then take the next step.
7. Never commit or post secrets, passwords, tokens or client data.
