## 2 January 2027: A "Things I build" strand inside the work section
## 2 January 2027: A "Things I build" strand after the work section
Nick asked for his own builds, the New Year quiz, the New Year's Eve party page and the chess clock, to sit on the homepage as examples of what he builds: part of the pitch rather than a corner of their own, distinguished only by kind and with no "own work" labelling. They appear as a band after the four client projects, as three compact cards on the same 4:3 crop with a kind label and a name. The client cards keep their size and their place at the top, so the strand reads as work of a different kind, not of a different quality.

The band sits just after the work section closes, not inside it. The client projects are sticky on wide screens (`.scrub-stacked .project`), so anything placed inside the section slides under the last project card as the page scrolls; outside it, the band scrolls normally and the cards stay uncovered at every width. `tests/things-i-build.test.mjs` holds that position.

The band ends with "See everything I build", which opens `/things-i-build/`: a page that lists every build and can grow to twenty or fifty without lengthening the homepage. Its kind chips filter the grid with JavaScript, and without JavaScript every card shows.

The chess clock was kept unlisted when it was built in November, at Nick's request. It is now linked from these two places only: it stays out of the main nav, the sitemap and robots.txt, and the page itself still carries `noindex, nofollow`, so being shown as one of his builds does not make it indexable. `tests/chess-clock.test.mjs` asserts exactly that, and `tests/things-i-build.test.mjs` covers the strand and the see-all page.

# Decisions

## 29 December 2026: Preview builds never ask for analytics consent

On a preview host (Cloudflare Pages, Netlify and Render previews) the site behaves as if analytics had been declined: the consent panel is never built, no GA4 tag is loaded, nothing is stored and the Cookie preferences control on the privacy page is hidden. The live site keeps its prompt and its consent behaviour unchanged. `assets/js/analytics.js` decides from the hostname, and `tests/e2e/preview-consent.spec.mjs` covers a preview host and the live one, so reviewing a preview is not interrupted by a consent question and preview traffic never reaches the live analytics property.

## 27 December 2026: An llms.txt index of the public pages

The site publishes `llms.txt`: a plain-text index of the public pages for language models and other automated readers. It lists the seven pages in the sitemap and nothing else. Case studies, the prospect index, the chess clock and the retired concept pages all carry `noindex` and stay out, so the file never advertises a page the site asks search engines to ignore. `tests/llms-txt.test.mjs` keeps the list equal to the sitemap and fails if a noindex page is added. `scripts/prepare-cloudflare-deploy.mjs` publishes it, and `scripts/check-public-deployment.mjs` now checks it is served as `text/plain` at the site root.

## 27 December 2026: A pill's label is centred between its left edge and its icon

On a pill with a fixed right-hand icon, the label is centred in the space between the pill's left edge and the icon, so the gap either side of the label matches. The icon keeps its 1rem inset in a fixed 1em box; the label's left padding is that same gap, and the right padding is the gap plus the icon lane. The arrow is sized in em so the lane and both gaps hold at every text size. Before this the contact form's Send message label was centred in the whole pill: 49px of empty pill to its left and 8px to the envelope at 390px wide, which Nick called off balance (27 December 2026). The same rule now applies to the pill CTAs on the public pages.

## 21 November 2026: Flip-and-slam clock greeting

On each document load the opening illustration runs the chosen 700ms flip-and-slam sequence: alternating top-button presses and vertical readout flips, with the case, Play and time tiles stationary. The selected time stays correct throughout. Controls work immediately, no sound plays, and reduced-motion visitors see the final state without animation. Preset changes do not replay it.

## 21 November 2026: A playful chess-clock opening

The unlisted chess clock opens with the approved two-faced digital clock illustration beside Play chess, a short subtitle, and Play before the time controls. Both decorative faces show the selected starting minutes immediately, including custom-minute choices. Increment seconds are added after moves, never to the starting display. Keep both windows and their digits inset within the case. The visible summary above Play is removed; an off-screen description still gives the Play button its selected time and player context. Large text may reflow the title, subtitle and tiles rather than shrinking the user's enlarged text or clipping it.

## 11 November 2026: Document the shipped restyle

The merged 5-9 November design supersedes the old homepage screenshot carousel and forest-green/terracotta-only brief. Current illustration, caption, motion and screenshot rules are in [PROJECT-BRIEF.md](PROJECT-BRIEF.md#restyled-illustration-and-portfolio-rules), with source PR links. The 25 October theme-matched screenshot decision below is historical for the homepage: Nick requested dark captures on the light theme on 5 November. Current homepage frames are slim and internal empty gutters are cropped without clipping content. The new palette research is not a selected replacement palette.

## 8 November 2026: Prospects as independent design studies

The prospects collection uses real desktop and phone screenshots of the published designs, rather than business photos that could be mistaken for completed client work. Each card opens the working concept and has a short explanation of its design choices. The collection remains noindex/nofollow, absent from the public navigation and sitemap, and explicitly labelled work in progress and uncommissioned. Contact links use the main site's `/contact/` route.

Keep all twelve distinct designs accessible. The gallery order groups contrasting visual approaches, rather than tracking merge order. Screenshot pairs must come from the actual live designs and be refreshed when a material design change makes the preview misleading. Capture provenance is in `prospects/design-notes.json`. Images are local WebP files with explicit dimensions and lazy loading; no new runtime script is needed.


Important decisions, newest first. This is not a changelog: small fixes and implementation details belong in the pull request. Add an entry only when a choice would otherwise be questioned or reversed later. Requirements are in [PROJECT-BRIEF.md](PROJECT-BRIEF.md).

## 1 November 2026: Contact page promises a reply within two working days

At Nick's request the contact intro now reads "Tell me about the site you're planning and I'll get back to you within two working days." Working days rather than 48 hours, so a weekend enquiry is not promised a weekend reply. The meta descriptions and the form's success message still say "I'll get back to you" without a time; they were not part of the approved wording.

## 1 November 2026: Pricing page says Nick can manage domains, SSL certificates and other services

At Nick's request, the Pricing page has a short "Domains, certificates and other services" section stating that he can manage domain registration and renewals, set up and renew SSL certificates and manage other services by agreement. It makes no price, inclusion or turnaround promise: what is covered and what it costs sits in each project's written quote. Not yet decided: whether these services are inside the guide prices, how third-party fees are charged, and whether hosting or email are offered.

## 31 October 2026: Hyphens for prose punctuation

Nick briefly tried en-dashes for prose punctuation, then settled on ordinary hyphens for dashes in website prose and his communications generally. Hyphens everywhere: punctuation, ranges and compounds.

## 31 October 2026: Pricing copy strengthened after competitor research

At Nick's request after reviewing the preview, the Starter inclusions are worded more confidently, with search engine optimisation named as SEO rather than "basics", and Content & growth now lists ongoing support with security updates and vulnerability fixes. The changes follow a scan of UK website packages and care plans. Support scope and price stay part of each project's individual written quote, so the page makes no fixed maintenance commitment, and the guide prices themselves are unchanged. Nick also confirmed stated turnarounds of one week (Starter) and three weeks (Content & growth), each starting once scope is agreed and the client's content is ready; no turnaround is stated for bespoke work.

## 31 October 2026: Pricing page with proposed guide prices

At Nick's request, a Pricing page presents the three-tier structure from his feedback document (starter, content & growth, bespoke engineering) with what each tier includes and the free 20-minute consultation as the first step. The starting price of £500 is Nick's own suggestion; the tier prices are proposals awaiting his decision, framed on the page as "from" guide prices with every project quoted individually in writing. The page ships only if Nick approves the pull request.


## 29 October 2026: NC favicon in the atelier colours

Chosen by Nick from labelled visual options. The mark is an NC monogram set in the site's own DM Sans: a terracotta N and cream C on the atelier dark green tile, letters nearly edge to edge so the pair stays readable at tab size. The SVG is built from the font's actual glyph outlines, with an ICO fallback, an apple-touch-icon and a small web manifest. Content tests assert the links and files on every page.

## 26 October 2026: Desktop screenshots sit side by side (in progress)

Chosen by Nick for build; pull request #24, not yet merged when this was written. At desktop widths each project shows the phone capture beside the desktop capture at the same height instead of overlaying it. Phone, tablet and enlarged-text widths keep the overlay.

## 26 October 2026: Experience page focuses on website building

At Nick's request, the pre-NatWest roles foreground website delivery. Oddschecker leads with the high-traffic US website, restoring the 100,000+ monthly visitors and 2 to 23 US states figures from his original CV copy. Moogsoft and Alfa describe their web platforms explicitly. The NatWest Boxed entry is unchanged. Existing facts from his original CV copy were reworded only, with no new projects, responsibilities or results.

## 26 October 2026: Optional analytics follow the FOA consent model

Google Analytics stays off until the visitor chooses Allow, adapted from the consent model used on the FOA site. Allow and Reject carry equal weight. A rejection takes precedence on later visits, including when browser storage is blocked, and is cleared only by a fresh explicit Allow. Withdrawal disables the tag and deletes this site's `_ga` cookies; it does not claim to delete data already collected. Advertising features and personalisation stay denied.

## 25 October 2026: Netlify address redirects to GitHub Pages

The Netlify main address redirects every path to the same path on the GitHub Pages site, instead of serving a second copy of `main`. The redirect is built only for production deploys, so previews are unaffected. It is a temporary (302) redirect so browsers do not cache it permanently and the change stays easy to reverse. GitHub Pages remains the live host and Netlify remains for pull request previews.

## 25 October 2026: Self-hosted fonts

The four font families are self-hosted instead of loaded from Google Fonts, using the same latin woff2 files (SIL OFL 1.1). This removes two cross-origin connections and the render-blocking third-party stylesheet. Appearance was verified unchanged.

## 25 October 2026: Theme set before first paint, dark by default

One small inline script per page, identical on every page, sets the theme before first paint, so the first paint is already correct and the light-to-dark flash is gone. This is the single exception to the no-inline-scripts rule; a content test asserts exactly one per page. Dark is the default for new visitors and a saved choice wins.

## 25 October 2026: Screenshots are teasers

Project screenshots are paired, theme-matched, static captures with one set of keyboard-operable page buttons. No lightbox or zoom, no tiny thumbnails and no duplicate arrow or counter controls. The live site is the way to explore a project.

## 25 October 2026: Full-width public site, phone frame for development only

Public pages use the available width and follow the viewport. The fixed 430px phone frame exists only as an explicit local or preview choice, and production ignores any stored choice.

## 24 October 2026: Portfolio first, three real pages

The site moves from a CV to a portfolio of Nick's website-building work: websites lead on the home page, the CV content moves to an Experience page as supporting credibility, and Contact becomes its own page ("Have a website in mind?"). Navigation is visible at every size with no menu button.

## 24 October 2026: Call-to-action symbols never wrap away from their label

Nick's rule: a CTA arrow or icon never wraps away from the end of its label. The final word and its symbol form one no-wrap unit (`cta-end`), covered by tests at 320px and with enlarged text.

## 24 October 2026: Playwright for browser checks

Browser checks run on Playwright (Chromium, Firefox, WebKit and mobile Chrome) in the official Playwright container, matching the FOA and Samantha Fernando repositories. Unit and content checks stay dependency-free. Checks assert the intended state and are never removed or weakened to make the suite pass.

## 1 November 2026: Phone page navigation becomes underlined text tabs

Nick chose option A from the navigation review. On phones the four boxed page chips become one row of plain text tabs with the active page underlined, matching the screenshot tabs on the Work page. The row scrolls sideways if more pages are added, so the header never grows taller. Desktop navigation is unchanged. Tabs stay at least 44px tall.

## 1 November 2026: Phone page tabs stay pinned

On phones the underlined tab row is sticky at the top while the rest of the header scrolls away. Pinning the whole header would take 128px, 15% of an 844px screen. The tab row alone takes 48px. The shell uses overflow clip on phones so sticky works. Desktop navigation is unchanged.

## 27 December 2026: Button icons sit straight after the words

Nick's rule for every site: on a button or CTA the icon sits immediately after the words, about 8px from the last one, and the icon and label centre together as one group. The icon is always on the right, drawn in the label's colour and weight, and it never wraps onto a line of its own, at any text size. This replaces the fixed right-hand icon lane from #157, which kept the icon at the pill's edge and centred the label in the space left over. List rows and cards that anchor an arrow at the far edge, plain text links, icon-only controls and the cookie banner keep their own patterns. `tests/e2e/public/pill-label-balance.spec.mjs` guards the gap and the centring, and `tests/e2e/public/button-icon-side.spec.mjs` guards the side the icon sits on.
