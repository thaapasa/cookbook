# Cookbook

- `README.md`: the app, dev setup, environment variables, and admin tasks.
- `ARCHITECTURE.md`: data model, design decisions, and stack. Read it before you plan a change. Add
  design decisions that the code cannot explain, with the reason and the rejected alternatives.
- `HOSTING.md`: the production server. The user configures it, and you have no access. If a change
  affects what the server must provide, such as a new environment variable or a volume, update
  "Running" in `README.md` and tell the user.

## Linting

After editing code or docs, including specs:

1. Run `mise run lint --fix`, and fix every error and warning. It runs Vale on the docs and Oxlint
   on the code.
2. Run `mise run format`.

Vale checks `README.md`, `ARCHITECTURE.md`, `HOSTING.md`, `assets/README.md`, and `specs/` against
the Google developer documentation style. It doesn't check code comments.

- `mise run lint-prose` runs only the Vale check. CI runs it too, and fails on warnings and errors.
- `mise run prose [paths]` also shows suggestions.
- If Vale flags a real term, add it to `.vale/styles/config/vocabularies/Project/accept.txt`. Add
  product names for headings and known acronyms to the exceptions in `.vale/styles/Project/`. Don't
  edit `.vale/styles/Google`, which `vale sync` downloads.

## Tests

Run `mise run test`, which also starts the local database. Aim for confidence that the app works,
not full coverage.

- No UI tests.
- Focus on service-level tests, which call the server functions against the test database.
- Write unit tests only where they bring value, such as parsing or security code.
- API tests cover authentication, authorization, and input validation, plus a few requests that
  check that data goes in and comes out.

## Design

The UI design is a Brilliant project in `design/Cookbook/`. Its `README.md` covers the structure and
how it maps to the code. Code reviews skip `design/`.

## Specs

Requirements live in `specs/`, one file per app area. See `specs/README.md` for the format.

- Read the relevant spec before planning or implementing a feature.
- Add new requirements as unchecked items (`- [ ]`). Tick them (`- [x]`) in the same commit that
  implements them.
- Ask before changing or removing an existing requirement.
- "Not required" sections list what the app skips on purpose. Don't build those things or raise them
  in reviews.
- "Free choices" sections, and any detail that the specs don't name, are yours to decide. If
  changing one gives the current task a better result, such as in design, architecture, or UX,
  change it without asking.
- Ask the user before you implement anything that depends on an item under "Open questions".
