# Backend handoff for the website design

GitHub Pages serves the website. The Cloudflare API owns publishing, photos and client records. The protected website preview and the admin each have their own sessions. The admin opens at `<api-origin>/admin` and uses Noah's and Evelyn's separate email/password accounts.

| Area | What the design can use | Evidence and remaining check |
| --- | --- | --- |
| Admin and CMS | Copy, hero, gallery, packages, FAQ, testimonials, CTA and settings documents. Save drafts, publish, and restore. | EVP-20 and EVP-78. Verify real sign-in and recovery in hosted preview. |
| Photography | Album and category organization, captions and alt text, cropping, photo approval, and current published placement. | EVP-16. Verify media against hosted R2. EVP-66 tracks additional WebP formats and widths. |
| Website content | Published snapshot by page ID and a responsive image helper. The final layout can render each type and provide its image sizes. | [Public content contract](../api/PUBLIC-CONTENT.md) and EVP-65. Verify synthetic content on hosted preview. |
| Private CRM | Inquiries, client profiles, notes, bookings, scoped questionnaires, CSV export, and a configurable notification provider. | [CRM configuration](../api/admin/crm/README.md), EVP-23, and EVP-69. Confirm the final inquiry fields (EVP-32), questionnaire template (EVP-33), and email configuration (EVP-61) before opening public intake. |
| Deploy and restore | GitHub Actions for separate preview and production deploys, encrypted D1 checkpoints and a production approval step. | [Deploy runbook](deploy-and-rollback.md) and EVP-64. Verify the first hosted deploy and rehearse recovery. |

## When the design arrives

1. Map each designed page and section to the [CMS model](../api/admin/content/model.ts). Pick explicit page IDs and use the standalone `settings` document for shared contact links. Use the production copy and photo approvals recorded in Linear.
2. Use the published snapshot for the public view. The admin preview uses draft data and preserves the design's layout while editing. Use current media placements and the layout's own responsive image sizes for approved photographs.
3. Connect the designed inquiry and questionnaire views after the questions, notices and provider settings are approved. Test with synthetic clients first.
4. Review the complete flow in hosted preview before the public cutover. See EVP-74 for the launch acceptance checks and EVP-76 for releasing the public site.

The architecture and layout contract can be reviewed locally now. Hosted acceptance needs the approved account, API origins, databases, buckets, and GitHub environment settings.
