# Private landlord preview

Only the standalone Cloudflare Pages project loreille-landlords-staging is a target for this preview. Upload index.html, styles.css, script.js and loreille-logo-3d.png with _worker.js in advanced mode. Send Cache-Control private, no-store and X-Robots-Tag noindex on all paths. Keep Cloudflare Access enabled across the hostname with the owner email policy. TEAM_DOMAIN, ADMIN_EMAIL and ACCESS_AUD refer to this Access application. The Worker refuses alternate hostnames. Do not upload CNAME to staging.

No main branch or domain changes are required for review. The proposed future hostname is landlords.loreilleproperties.co.uk. The preview-only Worker deliberately rejects this future hostname. Exclude it from the separate approved production static build and review the proposed hosting and DNS settings first. Never alter the booking site's apex or www records.
