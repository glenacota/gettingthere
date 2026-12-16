# What this is
GETTING THERE is a web game to learn giving directions in a given language. A cartoon Town is drawn on a canvas; the player writes Directions in the target language (German first). Pure HTML + CSS + vanilla JS, no assets, no build step.

# Read order
1. This file.
2. For the terminology, consult the `GLOSSARY.md`. 
3. For why the stack is the way it is, read the matching file in `docs/adr/` before changing it.
4. The files you are about to change. Use grep for symbols and read line ranges. Do not read whole large files unless you are editing them.

# Definition of done
- `npm test` passes. New logic has new tests.
- `npm run lint` passes.
- No unused imports.
- No new runtime dependency, asset or build step.
- No git commit or git push, but suggest a one-liner commit message.

# Validation
Use the scripts in `package.json` to lint, test and serve the app. CI (`.github/workflows/ci.yml`) runs lint and tests on every push and pull request to `main`. For rendering or accessibility changes, verify the affected experience in a browser as well as running the relevant tests.

# Conventions
- Files are kebab-case. Frozen constants are `SCREAMING_SNAKE_CASE`. Mutable module state is module-scoped `let`.
- Prefer named exports. Use JSDoc for public exports.
- Comments are plain English. Explain why, not what. Keep them short. Give every tuning number a reason. Avoid filler such as "seamlessly", "robust" or "leverage".
- Before renaming an export, grep for every import and every test that uses it.
- Define canonical constants for event names and other fixed identifiers to prevent typos and ensure consistent usage across the codebase.

# Cost and context budget
- Do not edit `AGENTS.md`, `CLAUDE.md` or `docs/GLOSSARY.md` in the middle of a task.
- Search before you read. Use grep for symbols and read only the relevant line ranges. Do not paste whole files into the conversation.
- Model choice: use a cheaper model for renames, comments, test wording and docs. Use the strongest model, with a plan first.
- Rely on `/caveman` skill. 
- Plan before editing when a change touches more than three files or any frozen contract.
- Stop rule: if the same test fails after two attempted fixes, stop. Report the failing assertion, your hypothesis and what you tried. Do not keep retrying.
- Never retry a failing fix more than twice without reporting back.