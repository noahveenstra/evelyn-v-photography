# Evelyn V Photography admin design

The private admin keeps Overview, Website pages, Photo library, and Clients in persistent left navigation. The labels shorten at narrow widths, and the client sections appear directly below Clients. The overview lists saved page work and links to new inquiries when they exist. Page history is available above the editor. The photo library shows each photo’s full composition, and client actions stay next to the record they affect.

Averia Serif Libre carries the wordmark and headings. Instrument Sans is used for controls, records, and body text. The sidebar uses charcoal `#2c292c`, the workspace uses a neutral `#f6f6f4` and white, and plum `#713149` marks primary actions. Photographs provide the visual detail in the library. The sign-in screen keeps the wordmark and form together.

The [project UI guide](design/llm-ui-smells.md) and [design skill directory](design/skills.md) govern the current layout. Unslop informed the tighter spacing and removal of the overview portrait. Impeccable’s Operate guidance informed the compact hierarchy and task links. Emil Kowalski’s Design Engineering guidance informed immediate navigation and clear selection feedback. Vercel’s Web Interface Guidelines informed ordinary links, current-location semantics, visible focus, and narrow-width checks.

## Earlier design research from Reddit and X

The community links lead to the recommendations. The skill links lead to the source instructions used.

| Skill | Applied in the admin | Sources |
| --- | --- | --- |
| Anthropic Frontend Design | Used the photographer’s own image and showed real page work on the overview. Removed repeated headers and template dashboard cards. | [Reddit](https://www.reddit.com/r/ClaudeCode/comments/1qg7slp/which_claude_skills_for_frontend_design_are_good/), [skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) |
| Interface Design | Gave the editor, gallery, and client list distinct structures suited to their jobs. | [X](https://x.com/btcup99/status/2128133381913497861), [skill](https://github.com/Dammyjay93/interface-design/blob/main/.claude/skills/interface-design/SKILL.md) |
| UI/UX Pro Max | Used visible form labels, keyboard focus, and large touch targets. The desktop page index becomes a native selector at narrow widths. | [Reddit](https://www.reddit.com/r/ClaudeAI/comments/1t24gan/few_months_of_frontenddesign_uiuxpromaxskill/), [skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/.claude/skills/ui-ux-pro-max/SKILL.md) |
| Vercel Web Interface Guidelines | Used native controls, clear focus, semantic sections, named dialogs, a skip link, and live feedback for saves and errors. | [X](https://x.com/JohnPhamous/status/2010777566085595357), [skill](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) |
| Impeccable | Used its distillation guidance to put low-frequency actions such as version restore, group creation, and crop coordinates into disclosures. | [Reddit](https://www.reddit.com/r/UXDesign/comments/1syaen1/best_uxuiskill_for_claude_code_impeccable_vs_uxui/), [skill](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md) |
| Emil Kowalski’s Design Engineering | Kept frequent navigation, record search, and editor control changes immediate. Confirmation comes from visible save states and focus. | [Reddit](https://www.reddit.com/r/design_engineer/comments/1rvq80j/emil_kowalski_design_engineering_skill/), [skill](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md) |
| Fix Layout Shift | Reserved image dimensions and checked the contact sheet across five widths with photos loaded. | [Emil’s skill collection on Reddit](https://www.reddit.com/r/LovingAIAgents/comments/1wt6sz1/our_top_viewed_resource_listing_ai_coding_agents/), [skill](https://github.com/emilkowalski/skills/blob/main/skills/fix-layout-shift/SKILL.md) |
| Animation Vocabulary | Used state changes for feedback. A chosen photo gets a visible selection edge, and upload progress and save confirmation stay near their controls. | [Emil’s skill collection on Reddit](https://www.reddit.com/r/LovingAIAgents/comments/1wt6sz1/our_top_viewed_resource_listing_ai_coding_agents/), [skill](https://github.com/emilkowalski/skills/blob/main/skills/animation-vocabulary/SKILL.md) |
| Taste Skill | Kept the photography in full color and used equal content edges. Chose the photographic composition to suit an image library. | [Reddit](https://www.reddit.com/r/claudeskills/comments/1xp1uzk/tried_the_taste_skill_on_the_same_landing_page/), [skill](https://github.com/leonxlnx/taste-skill/blob/main/skills/taste-skill/SKILL.md) |
| Anthropic Web App Testing | Rendered the actual bundled Worker with synthetic pages, photos, and client records in Chromium. Exercised the guarded sign-in, editor, photo picker, and CRM flows. | [Reddit](https://www.reddit.com/r/ClaudeAI/comments/1xpvk88/tried_anthropics_webapptesting_skill_on_a_tiny/), [skill](https://github.com/anthropics/skills/blob/main/skills/webapp-testing/SKILL.md) |

## Photo availability — December 17, 2026

Uploading a photo makes it ready to use. There is no separate approval or review task. Existing unapproved uploads become available automatically. Choosing a photo for a page and publishing that page remain separate actions; uploading alone never publishes it. The library keeps Details for captions, alt text and crop edits.
