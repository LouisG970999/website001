# TechSpec Scanner Beta Freeze Checklist

Last updated: 2026-08-17

This checklist defines what may change while preparing the first TestFlight build.

## Freeze Status

- [x] Private beta is live on hosted HTTPS infrastructure.
- [x] Beta access code protects tester scan and feedback routes.
- [x] Gemini API key is backend-only.
- [x] User-facing support, privacy, terms, legal, and notices pages exist.
- [x] Release audit and native audit exist.
- [x] Feature freeze started on 2026-08-17.

## Allowed During Freeze

- [ ] Fix bugs reported by testers.
- [ ] Fix broken navigation, export, install, camera, or feedback flows.
- [ ] Improve unclear privacy, safety, or support wording.
- [ ] Improve accessibility, readable text sizes, touch targets, and mobile layout.
- [ ] Update screenshots, App Store copy, TestFlight notes, and review notes.
- [ ] Improve audit scripts and release documentation.

## Not Allowed Unless It Fixes A Release Blocker

- [ ] New account system.
- [ ] Paid plans, subscriptions, or scan packs.
- [ ] Cloud sync.
- [ ] New major page categories.
- [ ] New AI provider integrations.
- [ ] Large visual redesigns.

## Tester Feedback Triage

Use this priority order:

1. App does not load, install, scan, export, or recover from errors.
2. Privacy, safety, beta access, or legal information is confusing or unreachable.
3. AI result is dangerously overconfident or lacks uncertainty.
4. Common workflow is unclear.
5. Nice-to-have feature request.

Only priorities 1 to 3 should normally interrupt the TestFlight preparation track.

## Exit Criteria

- [ ] `npm run smoke` passes.
- [ ] `npm run release:audit` reports zero failures.
- [ ] `npm run native:prepare` passes.
- [ ] `npm run native:audit` passes.
- [ ] `npm run release:audit:remote` reports zero failures on the hosted beta.
- [ ] The final list of deferred feature requests is recorded.
- [ ] The next work item is native iOS packaging or App Store Connect setup.

## Current Hosted Gap

Remote audit on 2026-08-17 showed the hosted Render beta is behind the local release-preparation source:

- Remote build: `20260608-1`
- Local build: `20261217-10`
- Missing hosted page: `/support/notices.html`

Before TestFlight setup, deploy the latest audited source to Render and re-run:

```text
npm run release:audit:remote
```
