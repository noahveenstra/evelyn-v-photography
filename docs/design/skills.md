# Design skills

Read the [project UI guide](llm-ui-smells.md) first. Use the upstream skills below for public pages, previews, and the private admin, including sign-in, the page editor, the photo library, and client tools. Open the linked `SKILL.md` and any references it calls for before applying it.

| Repository | Skill and when to use it |
| --- | --- |
| [heydamir/unslop](https://github.com/heydamir/unslop) | [Unslop](https://github.com/heydamir/unslop/blob/main/skills/unslop/SKILL.md) for reviewing and redesigning screens that feel templated. Check spacing, hierarchy, copy, and visual details against the purpose of the screen. |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | [Impeccable](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md) for shaping flows, critiquing drafts, simplifying screens, and polishing implemented UI. Choose its guidance for the type of surface being designed. |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | [Design Engineering](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md) for interaction details such as press states, feedback, and disclosures. Use [Fix Layout Shift](https://github.com/emilkowalski/skills/blob/main/skills/fix-layout-shift/SKILL.md) when content moves during loading or interaction. |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | [Web Interface Guidelines](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) for reviewing keyboard and focus behavior, semantics, forms, responsive layout, and performance before shipping. |

Use the guide and skills on the rendered interface, including the states affected by the change. Check the relevant workflows at desktop and phone widths, with actual content or representative test data. Record which skills informed design decisions in the PR or Linear issue.
