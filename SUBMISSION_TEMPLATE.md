# Submission: [Your Name]

## Time Spent

Total time: **\_\_** (approximate)

## Ticket Triage

### Tickets I Addressed

List the ticket numbers you worked on, in the order you addressed them:

1. **CFG-XXX**: [Brief description of what you did]
2. **CFG-XXX**: [Brief description of what you did]
3. ...

### Tickets I Deprioritized

List tickets you intentionally skipped and why:

| Ticket  | Reason                 |
| ------- | ---------------------- |
| CFG-XXX | [Why you skipped this] |
| CFG-XXX | [Why you skipped this] |

### Tickets That Need Clarification

List any tickets where you couldn't proceed due to ambiguity:

| Ticket  | Question                  |
| ------- | ------------------------- |
| CFG-XXX | [What you needed to know] |

### Tickets With a Misleading Priority Label

Our board labels aren't always right. List tickets where you disagreed with the label (e.g. a Low that's actually High, a High that's actually Low, a Medium that's actually Unclear) and explain why. If you didn't disagree with any, say so.

| Ticket  | Label on board | Your read | Why                                                                                                                                                                                                                                                                                               |
| ------- | -------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CFG-152 | ⚪ Low         | 🟠 High   | The description says TechStyle's MSA has accessibility compliance clauses and Legal flagged shipping without keyboard navigation as a likely breach; the label predates that. Item 4 of the audit (arrow keys in a custom dropdown) doesn't apply — the dropdowns are native `<select>` elements. |

### Tickets Where You Stopped to Ask Instead of Implementing

If a ticket was ambiguous enough that the right move was to escalate / ask PM / gather more context rather than ship a fix, list it here. We value this signal — picking one interpretation blindly and shipping it can cost more than stopping to ask.

| Ticket  | Who would you ask | What you'd ask                                    |
| ------- | ----------------- | ------------------------------------------------- |
| CFG-XXX | e.g. PM / Finance | [The specific question + why you can't answer it] |

---

## Technical Write-Up

### Critical Issues Found

Describe the most important bugs you identified:

#### Issue 1: [Title]

**Ticket(s):** CFG-XXX

**What was the bug?**

[Describe the root cause]

**How did you find it?**

[Your debugging process]

**How did you fix it?**

[Explain your solution]

**Why this approach?**

[Any alternatives you considered]

---

#### Issue 2: [Title]

[Same structure as above]

---

### Other Changes Made

Brief description of any other modifications:

- [Change 1]
- [Change 2]

---

## Code Quality Notes

### Things I Noticed But Didn't Fix

List any issues you noticed but intentionally left:

| Issue                                                                                                                                | Why I Left It                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| The add-on dependency hint ("Requires …") is red text on a 50%-opacity row, likely below WCAG AA contrast, and shows a raw option id | Needs a design decision together with the Gift Wrap / packaging question (Questions for the Team #1) |
| Keyboard behaviour of CFG-152 fixes was verified by markup checks, not in a screen reader                                            | No assistive tech available in this session; would test with VoiceOver/NVDA before the demo          |

### Potential Improvements for the Future

If you had more time, what would you improve?

1. [Improvement 1]
2. [Improvement 2]

---

## Questions for the Team

Questions you would ask in a real scenario:

1. **Product / UX — does the "Include Premium Packaging" toggle make sense?** It has no price and its only effect is unlocking the Gift Wrap add-on, so for the shopper it's an extra step that changes nothing. I'd drop the dependency and keep Gift Wrap always available. If packaging is meant to cost something ("Premium" suggests so), the missing price is a data bug instead. Related: the disabled add-on shows the raw option id ("Requires include_packaging") instead of a readable name.
2. **UX — how should add-ons appear in the "Your Configuration" summary?** Today they're listed as prices ("$199.99 + $49.99 + …"), which is unusual and duplicates the price breakdown right above. Every other summary row shows labels, so I'd list add-on names ("Extended Warranty, Express Shipping") and keep prices in the breakdown. A single add-on total would also work.
3. **Product — should a share link carry the configuration name at all?** Today the link encodes whatever is typed in the draft-name field, even if the draft was never saved (type a name, close the modal, click Share). When the link is opened, the name is decoded but ignored, so the recipient never sees it. Options: drop the name from share links entirely (shorter links, no leaking of half-typed text), or include only the name of a saved draft and show it when the link is opened.
4. **UX (Morgan) — CFG-150: what should the color picker look like on mobile?** The JavaScript column calculation the ticket points at was dead code: it set a `--color-columns` CSS variable that no stylesheet ever read (and leaked a resize listener — CFG-143), so I removed it. The picker is a plain `flex-wrap` row that wraps naturally and holds up until well after other elements break. The screenshot wasn't in the export — could you share it, and say what "the last row wraps awkwardly" should become (an even grid, centered rows)?

---

## Assumptions Made

List any assumptions you made to proceed:

1. [Assumption 1]
2. [Assumption 2]

---

## Self-Assessment

### What went well?

[Your reflection]

### What was challenging?

**CFG-147 (share links), especially the decoding side.** The ticket mixed a real bug with misleading hints: Marcus called it a "dev-only flake", and the mock data flagged the `10" Large` label as the culprit — but labels never go into the link, only option values do. The customer's name `Żółć test 🎨` turned out to be the trigger for the obvious failure: `btoa` throws on anything outside Latin-1, and since it ran inside an effect with no error boundary, the whole widget went blank.

The harder part was the second, silent failure ("loads the wrong configuration"), which explains why CS couldn't reproduce it consistently. The base64 output sometimes contains `+`, the link wasn't URL-encoded, and in a query string `+` is read back as a space. `atob` then fails or decodes shifted garbage, the decoder returns `null`, and the widget quietly falls back to defaults with only a `console.error`. Whether a `+` appears depends on byte alignment of the _whole_ configuration JSON, not just the name — the same name `A > B` broke the link with one RAM option and worked with another. I only found it with a round-trip test over many configurations, and needed a deterministic repro before trusting the fix.

For the fix I chose percent-encoded JSON over base64url: simpler, handles any Unicode, and the ~30% longer link doesn't matter at this size. The decoding side needed the most care: `URLSearchParams.get()` already decodes the value, so decoding again would break names containing `%`; and links already shared by customers had to keep working — old base64 links are still accepted, and since base64 never contains spaces, restoring `+` from spaces even recovers links that are broken today.

### What would you do differently with more time?

[Your reflection]

---

## AI Assistance Notes (optional)

If you used AI tools (Copilot, Claude, Cursor, ChatGPT, etc.), we'd love a short note on how. **We don't score the fact that you used AI — we score the quality of your reasoning and verification.**

Useful things to share:

- What kinds of prompts you sent (paraphrase is fine, no need to paste logs)
- Where the AI helped and where you overrode it
- Anything the AI suggested that you rejected — and why
- Anything you verified manually that the AI got wrong

---

## Additional Notes

Anything else you want us to know:

[Your notes]
