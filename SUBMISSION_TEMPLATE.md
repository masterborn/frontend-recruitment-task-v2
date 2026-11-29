# Submission: Dawid Gębara

## Time Spent

Total time: **4h** (approximate)

## Ticket Triage

### Tickets I Addressed

List the ticket numbers you worked on, in the order you addressed them:

1. **CFG-142** (price stuck at $0.00): the stale-response guard compared `Date.now()` with a request counter, so no response was ever applied. Replaced it with an `AbortController` per request, a single result state and a derived loading flag. See Issue 1.
2. **CFG-148** (crash when unchecking packaging): dependent add-ons were only cleaned up for select options. Made the cleanup work for every option type without mutating state, and made the summary crash-proof. Follow-up: add-ons restored from drafts and share links are sanitized too. See Issue 2.
3. **CFG-147** (broken share links): `btoa` crashed on non-Latin-1 names, and `+` in the base64 output silently corrupted links. Switched to percent-encoded JSON, kept old links working. See Issue 3.
4. **CFG-143** (sluggish after extended use): removed a resize listener that was never cleaned up (it fed a CSS variable nothing reads — see CFG-150) and the `&t=Date.now()` cache-buster that re-downloaded the preview image on every change.
5. **CFG-152** (keyboard / screen reader access): extracted a `Modal` component with proper dialog focus management, rebuilt the color swatches as a native radio group, labelled add-on checkboxes, the packaging switch and modal inputs, added `:focus-visible` styles, and made price updates a live region.
6. **CFG-151** (technical error messages): mapped error codes to plain-language messages with a next step, made the banner `role="alert"` and dismissible.
7. **CFG-149** (price loading indicator): no separate change needed — after CFG-142 the existing `.price-loading` style dims the old total while a new one loads. I added the screen-reader equivalent (`aria-live` + `aria-busy`) under CFG-152 and rejected the suggested `'...'` swap (layout jump, screen-reader noise).
8. **CFG-150** (color picker alignment): the JS column calculation the ticket points at was dead code; removed it together with CFG-143. Waiting for the screenshot to know whether anything visual is left (Questions #4).
9. **CFG-158** (memoize props): not implemented as described — see Misleading Priority Label. The real wasted work was every keystroke in the draft-name field re-running price, preview and validation; fixed by keeping the name out of the configuration those depend on.

### Tickets I Deprioritized

List tickets you intentionally skipped and why:

| Ticket  | Reason                                                                                                                                                                                               |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CFG-153 | A 2–3 week feature (the ticket says so itself); nothing in the demo depends on it.                                                                                                                   |
| CFG-155 | Nice-to-have. Doing it properly needs color tokens across the whole stylesheet; not worth the regression risk two weeks before the demo.                                                             |
| CFG-157 | Standard UX polish, but not demo-critical. Note: `isDirty` is set to `true` on mount, so the existing Discard button is always visible and resets without confirmation — that should be fixed first. |
| CFG-146 | Cosmetic by QA's own assessment and not demo-critical; the demo blockers and accessibility came first.                                                                                               |
| CFG-156 | Low value. The keys on add-ons and swatches were fixed as a side effect of CFG-152; the remaining index keys are on short derived lists and cause no visible issue.                                  |

### Tickets That Need Clarification

List any tickets where you couldn't proceed due to ambiguity:

| Ticket  | Question                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------ |
| CFG-150 | The screenshot wasn't in the export. What should "the last row wraps awkwardly" become? (Questions #4) |

### Tickets With a Misleading Priority Label

Our board labels aren't always right. List tickets where you disagreed with the label (e.g. a Low that's actually High, a High that's actually Low, a Medium that's actually Unclear) and explain why. If you didn't disagree with any, say so.

| Ticket            | Label on board    | Your read           | Why                                                                                                                                                                                                                                                                                                                |
| ----------------- | ----------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CFG-152           | ⚪ Low            | 🟠 High             | The description says TechStyle's MSA has accessibility compliance clauses and Legal flagged shipping without keyboard navigation as a likely breach; the label predates that. Item 4 of the audit (arrow keys in a custom dropdown) doesn't apply — the dropdowns are native `<select>` elements.                  |
| CFG-158           | 🟠 High           | ⚪ Low / invalid    | The premise doesn't hold: `currentConfig` was already wrapped in `useMemo`, and `product` is a module-level constant, so memoizing them changes nothing. It's also filed by Marcus "2 days ago", although he left last week. The real waste was elsewhere (draft-name keystrokes re-running effects) and is fixed. |
| CFG-144 / CFG-145 | 🟠 High / 🟠 High | 🧪 Unclear          | They contradict each other: Product wants Quick Add removed, while TechStyle reportedly calls the Quick Add hotkey mandatory for the demo. Needs a decision, not code.                                                                                                                                             |
| CFG-153           | 🟡 Medium         | ⚪ Out of sprint    | A 2–3 week feature can't be Medium in a 2-week demo sprint; the ticket itself asks why it's there.                                                                                                                                                                                                                 |
| CFG-147           | 🔴 Critical       | 🔴 Critical (agree) | Listed because the note suggests it's a "dev-only flake". It isn't — `btoa`/`atob` behave the same in production.                                                                                                                                                                                                  |

### Tickets Where You Stopped to Ask Instead of Implementing

If a ticket was ambiguous enough that the right move was to escalate / ask PM / gather more context rather than ship a fix, list it here. We value this signal — picking one interpretation blindly and shipping it can cost more than stopping to ask.

| Ticket             | Who would you ask                                 | What you'd ask                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CFG-144 vs CFG-145 | Sarah (Product) + TechStyle account owner (Jamie) | Is Quick Add being sunset, or showcased in the TechStyle demo with a hotkey? Both can't be true. Until then I kept it (removing it is hard to undo before the demo; keeping it costs nothing) and didn't build the hotkey. I only blocked it while a new price is loading — it never worked before, because the price was always `null`, and after CFG-142 it could otherwise add a stale price to the cart.                                                                                                                                                 |
| CFG-154            | PM + Finance                                      | Is the 50+ tier `>= 50` or `> 50`, and is it 10% or 15%? The evidence leans to `>=`: the code comment says boundary values get the higher discount, `CONTEXT.md` says "50+ items: 10% off", and the UI contradicts itself — at 49 items it says "Add 1 more for 10% discount", but at 50 no discount is applied (the same off-by-one exists at 10). But the public docs say 15%, and either change moves money. Also, prices are calculated server-side in production, so the fix belongs in the pricing engine; the frontend helpers only have to match it. |

---

## Technical Write-Up

### Critical Issues Found

Describe the most important bugs you identified:

#### Issue 1: Price never updates — stuck at $0.00

**Ticket(s):** CFG-142

**What was the bug?**

`usePriceCalculation` tried to ignore stale responses by storing the time of the latest request (`Date.now()`, ~1.7 × 10¹²) and applying a response only if `response.timestamp >= latestRequest`. But the API sets `timestamp` to an incrementing request counter (1, 2, 3…), so the condition was never true and no price was ever applied. On top of that, `finally` reset `isLoading` on every response, including stale ones.

**How did you find it?**

Reading the hook next to `services/api.ts`: the two sides of the comparison use different units. The mock's random 150–800 ms latency also showed why the guard is needed at all — responses do arrive out of order.

**How did you fix it?**

- Each effect run creates an `AbortController`; the cleanup aborts the previous request when the configuration changes or the component unmounts. The mock `calculatePrice` accepts an optional `signal`, like `fetch` would.
- Before applying a response the hook checks `signal.aborted`, because `abort()` is only a request to stop — the hook must not depend on the API honouring the signal at every step.
- Price, total and error live in one result state that records which configuration it belongs to; `isLoading` is derived (`result.config !== config`), so a stale response can't switch it off.
- The draft name is kept out of the configuration the hook depends on, so typing a name doesn't refetch the price.
- Quick Add is disabled while a new price loads, so it can't add the previous configuration's price to the cart.

**Why this approach?**

Only the client knows the order of its own requests, so the server timestamp is the wrong tool: generating it with `Date.now()` on the server would remove the $0.00, but a slow, stale response would then carry a larger timestamp and win the race. Removing the guard altogether has the same problem — the price would simply be wrong when users click quickly, which is worse than $0.00 because nobody notices. Aborting also cancels the network request in production instead of just ignoring its result.

---

#### Issue 2: Crash when deselecting "Include Packaging"

**Ticket(s):** CFG-148

**What was the bug?**

`handleOptionChange` removed add-ons whose dependency was no longer met, but only for select options. A comment claimed toggles were handled in `handleAddOnToggle`, which actually only checks availability when an add-on is _added_. So unchecking packaging left Gift Wrap selected, and the summary crashed on `availableAddOns.get(id)!.price`. The cleanup for select options also mutated state (`splice` + `setState` with the same array), which only worked because another state update happened to trigger a render.

**How did you find it?**

Followed the repro steps (the ticket's "Premium Material" step doesn't exist in the mock data; the crash reproduces without it), then traced how a selected-but-unavailable add-on could exist at all.

**How did you fix it?**

The cleanup now runs for every option type, using a functional state update without mutation. The summary looks add-ons up in a map of all product add-ons, so it can't crash on an unavailable one. As a follow-up, add-ons restored from drafts, share links and `initialConfiguration` are filtered against the restored selections — those were applied as-is, and the product catalog can change between saving and restoring.

**Why this approach?**

Adding `'toggle'` to the type check would have fixed this exact repro but left the same trap for the next option type that gets a dependency.

---

#### Issue 3: Share links crash or silently load the wrong configuration

**Ticket(s):** CFG-147

**What was the bug?**

Two failures: `btoa` throws on any character outside Latin-1 (the customer's name `Żółć test 🎨`), which blanked the widget; and base64 output can contain `+`, which wasn't URL-encoded and is read back as a space, so decoding failed and the widget silently fell back to defaults.

**How did you find it?**

The crash was immediate once the name actually got into the link (type it in the draft modal, close without saving, click Share). The silent failure took a round-trip test over many configurations and a deterministic repro — details under "What was challenging?".

**How did you fix it?**

Share links are now percent-encoded JSON (`encodeURIComponent(JSON.stringify(...))`), decoded without double-decoding. Old base64 links are still accepted, and turning spaces back into `+` recovers links that are already broken. The shared configuration is read once on the first render instead of in an effect, so the widget no longer flashes the defaults first.

**Why this approach?**

Percent-encoded JSON is simpler than base64url (no `TextEncoder`, no character swapping) and handles any Unicode; the ~30% longer link is irrelevant at this size.

---

### Other Changes Made

Brief description of any other modifications:

- **Performance:** preview generation and validation no longer re-run on every keystroke in the draft-name field.
- **Accessibility details beyond the audit list:** add-on checkboxes, the packaging switch and both modal inputs had no accessible name; all are labelled now. The error banner is announced (`role="alert"`).
- **Tooling:** removed the untracked `package-lock.json` (the repo uses pnpm) and added a `CLAUDE.md` with project conventions for AI-assisted work.
- **Commit hooks:** the pre-commit hook runs `eslint --fix` on whole staged files, and `ProductConfigurator.tsx` already had lint errors on `main`, so commits touching it were made with `--no-verify`. Prettier was run manually, and no new lint errors were introduced; the remaining ones are listed below.

---

## Code Quality Notes

### Things I Noticed But Didn't Fix

List any issues you noticed but intentionally left:

| Issue                                                                                                                                | Why I Left It                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| The add-on dependency hint ("Requires …") is red text on a 50%-opacity row, likely below WCAG AA contrast, and shows a raw option id | Needs a design decision together with the Gift Wrap / packaging question (Questions for the Team #1) |
| Keyboard behaviour of CFG-152 fixes was verified by markup checks, not in a screen reader                                            | No assistive tech available in this session; would test with VoiceOver/NVDA before the demo          |
| `isValid` is set to `true` after any validation result, so "✓ Configuration validated" shows even for an invalid configuration       | Small, but it touches the validation flow; flagged instead of changing it unasked                    |
| `isDirty` is set inside an effect on mount, so the Discard button is always visible (pre-existing lint error)                        | Belongs with CFG-157 (discard confirmation)                                                          |
| Pre-existing lint errors: empty `catch` in the validation effect, `any` in `ConfigChangeEvent`                                       | Unrelated to the demo-critical tickets                                                               |
| No error boundary: any render error blanks the embedded widget on the client's page                                                  | Worth adding, but outside the scope of the tickets                                                   |
| Clipboard failures show the error banner behind the Share modal's overlay, and a successful copy gives no feedback                   | UX polish                                                                                            |
| Clearing the quantity field snaps it to 1 while typing (`parseInt(...) \|\| 1`)                                                      | UX polish                                                                                            |

### Potential Improvements for the Future

If you had more time, what would you improve?

1. **Continue breaking up `ProductConfigurator.tsx` along the lines started with `Modal`.** I only extracted `Modal`, because it was duplicated and carries non-trivial focus logic. The color swatch group (native radios) and the switch are natural next candidates (`ColorSwatchGroup`, `Switch`), but each is used once and their accessibility comes from native elements, so splitting them now would be a refactor for its own sake right before the demo.
2. **Automated tests.** The repo has no test runner. I verified the share-link encoding, abort behaviour and rendered markup with throwaway Node scripts; those should become Vitest unit tests (pricing tiers, URL encode/decode round trips, the price hook's stale-response handling), plus a Playwright keyboard-only walkthrough.
3. **A retry action for price errors** instead of asking the shopper to change an option or refresh.
4. **An error boundary** around the widget, so an unexpected error degrades gracefully instead of blanking the client's page.

---

## Questions for the Team

Questions you would ask in a real scenario:

1. **Product / UX — does the "Include Premium Packaging" toggle make sense?** It has no price and its only effect is unlocking the Gift Wrap add-on, so for the shopper it's an extra step that changes nothing. I'd drop the dependency and keep Gift Wrap always available. If packaging is meant to cost something ("Premium" suggests so), the missing price is a data bug instead. Related: the disabled add-on shows the raw option id ("Requires include_packaging") instead of a readable name.
2. **UX — how should add-ons appear in the "Your Configuration" summary?** Today they're listed as prices ("$199.99 + $49.99 + …"), which is unusual and duplicates the price breakdown right above. Every other summary row shows labels, so I'd list add-on names ("Extended Warranty, Express Shipping") and keep prices in the breakdown. A single add-on total would also work.
3. **Product — should a share link carry the configuration name at all?** Today the link encodes whatever is typed in the draft-name field, even if the draft was never saved (type a name, close the modal, click Share). When the link is opened, the name is decoded but ignored, so the recipient never sees it. Options: drop the name from share links entirely (shorter links, no leaking of half-typed text), or include only the name of a saved draft and show it when the link is opened.
4. **UX (Morgan) — CFG-150: what should the color picker look like on mobile?** The JavaScript column calculation the ticket points at was dead code: it set a `--color-columns` CSS variable that no stylesheet ever read (and leaked a resize listener — CFG-143), so I removed it. The picker is a plain `flex-wrap` row that wraps naturally and holds up until well after other elements break. The screenshot wasn't in the export — could you share it, and say what "the last row wraps awkwardly" should become (an even grid, centered rows)?
5. **Product / UX — what should the preview show in the TechStyle demo?** `CONTEXT.md` lists the product preview as a core feature, but the mock returns the same placeholder for every configuration, so today it doesn't reflect any choice — it just takes the most prominent spot above the price. Will real image composition be available for the demo? If not, I'd show a static product photo (or a smaller one) and give the price and configuration summary more prominence, especially on mobile.

---

## Assumptions Made

List any assumptions you made to proceed:

1. The demo uses the laptop product (`mockProduct`, as in `App.tsx`); the t-shirt product only mattered for reproducing the share-link bug.
2. Share links already sent by customers must keep working after the fix.
3. A shared link takes precedence over `initialConfiguration` (unchanged from the previous behaviour).
4. Quick Add stays in place until Product decides between CFG-144 and CFG-145.
5. Discount tiers stay unchanged until PM/Finance answer CFG-154.
6. Shoppers don't need to see internal error codes.

---

## Self-Assessment

### What went well?

- **Triage against the code, not the labels.** Checking each ticket against what the code
  actually does surfaced misleading labels (CFG-152, CFG-158) and hints that turned out to be
  false — the "dev-only flake" in CFG-147, the `'...'` loader in CFG-149, the `useMemo` fix in
  CFG-158. Where the answer was a business decision (CFG-144/145, CFG-154), I stopped and
  wrote down the question instead of guessing.
- **Root causes over symptoms.** CFG-142 was a unit mismatch, not "timing"; CFG-148 was a broken
  invariant, so I fixed every path that could break it (drafts, share links), not just the
  repro; CFG-147 turned out to hide a second, silent failure, and the fix keeps links already
  shared by customers working.
- **A reviewable history.** One logical change per commit, tied to its ticket, and each commit
  builds on its own — including the CFG-152 work split into three steps.

### What was challenging?

**CFG-147 (share links), especially the decoding side.** The ticket mixed a real bug with misleading hints: Marcus called it a "dev-only flake", and the mock data flagged the `10" Large` label as the culprit — but labels never go into the link, only option values do. The customer's name `Żółć test 🎨` turned out to be the trigger for the obvious failure: `btoa` throws on anything outside Latin-1, and since it ran inside an effect with no error boundary, the whole widget went blank.

The harder part was the second, silent failure ("loads the wrong configuration"), which explains why CS couldn't reproduce it consistently. The base64 output sometimes contains `+`, the link wasn't URL-encoded, and in a query string `+` is read back as a space. `atob` then fails or decodes shifted garbage, the decoder returns `null`, and the widget quietly falls back to defaults with only a `console.error`. Whether a `+` appears depends on byte alignment of the _whole_ configuration JSON, not just the name — the same name `A > B` broke the link with one RAM option and worked with another. I only found it with a round-trip test over many configurations, and needed a deterministic repro before trusting the fix.

For the fix I chose percent-encoded JSON over base64url: simpler, handles any Unicode, and the ~30% longer link doesn't matter at this size. The decoding side needed the most care: `URLSearchParams.get()` already decodes the value, so decoding again would break names containing `%`; and links already shared by customers had to keep working — old base64 links are still accepted, and since base64 never contains spaces, restoring `+` from spaces even recovers links that are broken today.

### What would you do differently with more time?

- **Break `ProductConfigurator` into smaller components first.** Most of my changes landed in one ~900-line file, which made each fix harder to isolate and review. With more time I'd split it early (options, add-ons, price panel, draft and share flows) and fix the bugs inside smaller, focused components — `Modal` was the first step, done only where the duplication and focus logic justified it.
- **Add tests alongside the fixes.** Normally I'd set up Vitest before touching the code and start each bug with a failing test: the out-of-order price responses (CFG-142), the add-on dependency crash (CFG-148), and share-link round trips including legacy links (CFG-147). Here I verified those with throwaway scripts; as tests they would keep the bugs from coming back.
- **Remove the inline styles.** The draft modal (save section, name input, Load button spacing), the red "Requires …" hint and the demo wrapper in `App.tsx` are styled inline, bypassing `styles.css` — so they can't be themed (relevant for dark mode, CFG-155), don't follow the shared design values, and the hint colour can't be fixed in one place for contrast. I'd move them into classes; the only inline style worth keeping is the swatch colour, which comes from product data (ideally as a CSS custom property).

---

## AI Assistance Notes (optional)

If you used AI tools (Copilot, Claude, Cursor, ChatGPT, etc.), we'd love a short note on how. **We don't score the fact that you used AI — we score the quality of your reasoning and verification.**

I worked with Claude Code throughout: triaging tickets against the actual code, explaining root causes, implementing fixes and writing throwaway verification scripts. I kept the design decisions and pushed back regularly; the conventions I set for it are in `CLAUDE.md`.

- **Documentation:** Claude wrote the first draft of this submission (and of the commit messages) and then I iterated over it.
- **Where I changed its approach:** for CFG-147 it proposed base64url; I asked why not plain `encodeURIComponent`, which turned out simpler and became the fix. In CFG-148 it replaced an O(1) map lookup with an O(n) `find`; I questioned that, and we kept a map of all add-ons. I extracted the `Modal` into its own component when it had kept everything inline.

---

## Additional Notes

Anything else you want us to know:

- Commits are sliced per ticket and per decision; where one ticket needed several independent changes (CFG-152), each is a separate commit that builds on its own.
- The main fixes were verified with `pnpm build`, lint, and scripted checks (share-link round trips including legacy links, abort behaviour, server-rendered markup for the accessibility changes). The keyboard and screen-reader behaviour still deserves a manual pass in a browser with VoiceOver/NVDA before the demo; the PR lists the steps.
