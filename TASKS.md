# RK Academy website tasks

Checked items were completed and verified locally. Deployment and production checks are tracked under Release.

## P0 — Security and registration

- [ ] Rotate the MongoDB credential exposed in Git history. Verify the replacement in Vercel and local development before revoking the old credential.
- [ ] Remove the hard-coded JWT signing secret fallback and require a production signing secret. Share verification settings between the route proxy and server auth.
- [ ] Verify JWT expiry, issuer, audience, and signing algorithm. Review the seven-day lifetime and revoke sessions on logout, account disablement, password changes, and role changes.
- [ ] Enforce Staff and Super Admin permissions on every admin API. Verify login rate limiting and cross-site request protection for writes.
- [ ] Await a durable MongoDB write before confirming a registration or enquiry. Verify storage failures return errors and retries do not create duplicate applications.
- [ ] Validate contact details, explicit consent, and required signatures on the server. Confirm applications as received and reserve seats only through a verified reservation workflow.
- [ ] Remove student names and submission bodies from application logs.

## P1 — Images, speed, and search

- [x] Connect all seven branded R2 WebPs to the homepage, course catalog, and detail pages, including IELTS Academic.
- [x] Map broken legacy blog and student media URLs to available replacements and verify the R2 replacements return HTTP 200.
- [x] Add responsive sizes to course images and retain lazy loading for course cards.
- [x] Measure repeated live catalog responses. Four samples ranged from 0.42 to 4.10 seconds.
- [ ] Profile catalog and database timings. Add a cache only if the measurements identify a bottleneck, then verify staff edits invalidate it.
- [x] Set page-specific canonicals, align robots and sitemap with the working Vercel domain, and remove generated sitemap modification dates.
- [ ] Confirm saved admin media references use R2 and review the three local-only images before removing any remaining local copies.

## P1 — Student experience and content

- [x] Carry the selected course into registration and align application and WhatsApp actions.
- [x] Label registration fields, show submission errors inline, and preserve entries when a request fails.
- [x] Verify the course catalog and registration layout at 390 px and confirm IT course preselection.
- [ ] Verify the reference shown after submission matches a durable application record.
- [ ] Confirm and publish course-specific entry requirements, intake dates, and fees where available. Use admissions for unconfirmed details.
- [x] Fix IELTS Life Skills and Spoken English destinations and clarify the course, online classes, and Google Maps link labels.
- [ ] Add a direct Google review link once the Academy's review destination is verified.
- [x] Remove the repeated homepage ticker, shorten testimonials, and pause course and review motion for reduced-motion preferences.
- [x] Remove unverified headline statistics, label AI-generated course photos, and update three immigration guides with official sources.
- [ ] Review remaining accreditation, partnership, outcome, and response-time claims against Academy records.

## P2 — Admin and media

- [ ] Prioritize Enquiries, Courses, and Media in the sidebar. Group content tools and restrict advanced settings and user management to authorized staff.
- [ ] Review the admin-count control, duplicate settings, and deployment instructions in Media before removing unused controls.
- [ ] Add a Media Library picker to course, blog, trainer, and success-story editors, with previews and file filters.
- [ ] Show where uploads are stored and report per-file success or failure. Verify R2 uploads remain available after redeployment.
- [ ] Show where each asset is used, support replacement, protect referenced assets from deletion, and log media changes.
- [ ] Validate upload contents and dimensions. Review SVG support and separate public website media from private student documents.

## Release

- [x] Pass local TypeScript checks and a Webpack production build. The default Turbopack build hit a Windows junction permission error.
- [ ] Deploy the reviewed changes to Vercel.
- [ ] Recheck the seven course images, the 16 previously broken image requests, canonical tags, sitemap, and robots on the deployed site.
- [ ] Remeasure deployed mobile performance and confirm desktop and mobile navigation.
- [ ] Verify admin sign-in, session revocation, role permissions, and the media workflow in staging.
- [ ] Verify a test registration persists, appears in the admin inbox, and returns the correct status and reference.
