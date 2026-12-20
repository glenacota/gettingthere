## What and why

<!-- One paragraph. What changes, and why. Link an issue or an ADR when relevant. -->

## How it was verified

<!-- Commands run, browser checks, screenshots for UI changes. -->

- [ ] `npm test`
- [ ] `npm run lint`
- [ ] Checked in a browser at desktop and narrow widths (UI changes only)

## Review checklist

### Correctness
- [ ] Matches the spec or task
- [ ] Edge cases and error paths handled
- [ ] Tests cover the change (a bug fix has a regression test)

### Readability
- [ ] Names say what the thing is
- [ ] No shadowing, no nested ternaries, no boolean-flag soup
- [ ] Comments explain why, not what
- [ ] No dead code, no commented-out code

### Architecture
- [ ] Follows existing patterns or justifies a new one
- [ ] No feature logic in shared modules
- [ ] No near-duplicate of an existing helper

### Security and performance
- [ ] Input validated at boundaries
- [ ] No unbounded loops or N+1 work

## Follow-ups

<!-- Known gaps, deliberately deferred. File an issue rather than saying "later". -->
