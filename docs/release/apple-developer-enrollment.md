# TechSpec Scanner Apple Developer Enrollment

Last updated: 2026-09-03

This document tracks the Apple Developer Program enrollment decision before TestFlight.

Official Apple source checked on 2026-09-03:

- Apple Developer Program enrollment: https://developer.apple.com/programs/enroll/

## Why This Matters

TechSpec Scanner cannot be uploaded to TestFlight or the App Store until the Apple Developer Program membership is active.

The enrollment type also affects the public seller name shown on the App Store:

- Individual enrollment: your personal legal name is shown as the seller name.
- Organization enrollment: the legal entity name is shown as the seller name.

Do not create the App Store Connect app record until the desired seller identity is clear.

## Current Status

| Item | Status |
| --- | --- |
| Apple Developer membership | Not confirmed |
| Enrollment type | Individual selected |
| Seller name | Not confirmed; expected to be your personal legal name |
| App Store Connect app record | Not created |
| Bundle ID | Planned: `com.techspecscanner.app` |

## Option A: Individual Enrollment

Use this if you want the fastest path and are comfortable with your personal legal name appearing as the App Store seller.

Apple expects:

- Apple Account with two-factor authentication enabled.
- Legal first and last name on the Apple Account.
- Legal age of majority in your region.
- Email, phone, and physical address.
- No P.O. box.
- Membership payment after Apple verifies the information.

Pros:

- Fastest and simplest.
- No company setup needed.
- Good for a first TestFlight or early personal project.

Cons:

- Your personal legal name appears as seller.
- Less professional if you later want the app to look like a company product.
- Changing later to an organization can involve extra administrative work.

## Option B: Organization Enrollment

Use this if the public App Store seller should be a company or legal organization.

Apple expects:

- Apple Account with two-factor authentication enabled.
- Legal authority to bind the organization.
- Legal entity that can enter into contracts.
- D-U-N-S Number, except for some government entities.
- Work email associated with the organization's domain.
- Public, functional organization website associated with the organization.
- Membership payment after Apple verifies the information.

Pros:

- App Store seller can be the company/legal entity name.
- More professional for a commercial product.
- Cleaner path for future team members, business ownership, and revenue.

Cons:

- Slower to prepare.
- Requires legal entity details and D-U-N-S verification.
- Requires a real organization website, not only a social profile or parked domain.

## Cost

Apple lists the Apple Developer Program at 99 USD per membership year. Prices may vary by region and are shown in local currency during enrollment. Apple notes that certain nonprofits, accredited educational institutions, and government entities may request a fee waiver if eligible.

## Recommendation For TechSpec Scanner

Individual enrollment is selected for the first TestFlight path because speed is the priority.

Organization enrollment can still be considered later if the priority becomes a public commercial launch under a company seller name, but only if the legal entity and website are ready.

Do not choose organization enrollment only for the nicer display name unless the legal organization actually exists and can pass Apple's checks.

## Decision Checklist

- [x] Choose individual enrollment for the first TestFlight path.
- [ ] Confirm that the first public seller name may be your personal legal name.
- [ ] Decide whether a legal organization will own TechSpec Scanner before public release.
- [ ] Confirm access to the Apple Account that will become Account Holder.
- [ ] Enable two-factor authentication.
- [ ] Confirm payment method.
- [ ] If organization: confirm legal entity name.
- [ ] If organization: confirm D-U-N-S Number.
- [ ] If organization: confirm public website and organization-domain email.
- [x] Record the chosen enrollment type in `release-metadata.json`.
- [ ] Set `appleDeveloperProgram.membershipConfirmed` to `true` only after Apple confirms membership.

## Immediate Next Steps For Individual Enrollment

1. Sign in at https://developer.apple.com/programs/enroll/ with the Apple Account that should own the app.
2. Confirm two-factor authentication is enabled on that Apple Account.
3. Choose individual enrollment.
4. Enter the requested legal name, phone number, and physical address.
5. Complete identity verification and membership payment if Apple requests it.
6. Wait for Apple to confirm the membership.
7. After confirmation, update `release-metadata.json`:

```json
"appleDeveloperProgram": {
  "membershipConfirmed": true,
  "enrollmentType": "individual"
}
```

Keep `sellerNameConfirmed` false until you have checked the seller name Apple shows in App Store Connect.

## Stop Conditions

Pause before enrolling if:

- You do not want your personal legal name shown publicly but do not yet have an organization.
- The legal owner of the app is unclear.
- The organization has no D-U-N-S Number or public website.
- You cannot access the support email or developer Apple Account reliably.
