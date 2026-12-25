# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Premise

- Functions here are copied into other clasp-managed GAS repositories, not imported. Don't propose turning them into a GAS library or shared module (considered and rejected: too heavy and awkward). See `README.md` for the usage and safety rules
- Safety comes first: judge every function by how it behaves in the host project, including public web apps with untrusted input. Prefer safe defaults and fail closed

## Architecture

- Function names end with `_` so that `google.script.run` cannot call them; file names have no underscore. Keep helpers nested inside the function, because every top-level name becomes global in the host project
- Functions use parameter object pattern (destructured object params, not positional args)
- Functions depend on GAS globals (`DriveApp`, `SpreadsheetApp`, `UrlFetchApp`, `Utilities`) available at runtime; logging uses `console` (V8 runtime standard)
- `type SheetCell = number | string | boolean | Date | null | undefined` is defined locally in multiple files (not centralized)
- Keep error handling simple (GAS scripts, not servers): validate inputs up front (non-empty strings etc.), then let GAS API errors propagate as-is — never wrap errors in try/catch just to relabel the message. Use catch only when processing must continue (e.g. skipping a bad file in a loop); stringify the `unknown` error with `String(e)` there
- Don't add runtime `typeof` checks for values the TypeScript signature already guarantees; the exception is functions that validate untrusted runtime input by design (e.g. `validateParameters`, API response shapes in `verifyRecaptcha`)

## Documentation

- See `README.md` for dev commands, function list, and usage; `test/README.md` for mock architecture and test conventions
- When adding new `src/` files, update the function table in `README.md`; add a `docs/<name>.setup.md` guide if the function requires external service configuration

## Tooling

- Linter/formatter: Biome (not ESLint/Prettier)
