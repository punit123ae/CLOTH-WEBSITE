---
name: form-four-release-check
description: Review and verify FORM FOUR changes, Cloudflare Worker compatibility, catalogue/admin security, migrations and safe releases. Use before deployment or when asked to audit, fix regressions or push verified changes.
---

# Release check
- Read AGENTS.md, inspect git diff, actual current scripts and migration history. Identify changed paths and unintended scope creep.
- Check authentication, admin permission/CSRF/origin, untrusted text and image handling, upload validation, path restrictions, catalogue visibility, stock/order integrity, sample ordering, and D1/KV media cleanup for relevant changes. Use only authorized test environments and synthetic data.
- Ensure existing bindings and historical migrations remain intact. Test clean schema and upgrade where applicable; never drop data as a cleanup shortcut. Keep user secrets and production customer records out of logs and artifacts.
- Check for external requests, paid services, new cron jobs, billing risks, and asset rights. No new charges or secret configuration without approval. Never assume an API works based on mocked tests.
- Run `npm test` and `node --check` on affected JS. For visual work invoke form-four-visual-build checks. Separate actual test output from manual review and unverified production behavior.
- On explicit push request, verify diff and branch; normal commit/fast-forward push only, then verify remote HEAD. Do not claim live deploy. For production migration/deploy obtain separate approval, confirm backup and rollback plan, and verify live status only if access is available.
