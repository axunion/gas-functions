# GAS Functions

TypeScript utility functions for Google Apps Script. Each function is standalone
with no inter-module dependencies — copy only the files you need.

This repository is not deployed or imported. Functions are copied into the
[clasp](https://github.com/google/clasp)-managed repository of each GAS project that
needs them. Loading them as a GAS library or a shared module was considered and
rejected as too heavy and awkward to use. Because each copy runs with the permissions
of its host project, safety comes first in this repository.

## Functions

| Function | Description |
|----------|-------------|
| `consolidateData_` | Consolidate sheets from a Drive folder into one sheet, neutralizing formulas |
| `detectImageMimeType_` | Detect JPEG/PNG/GIF/WebP from base64 data (SVG is rejected) |
| `duplicateFile_` | Duplicate a Drive file into a folder |
| `filter_` | Filter sheet rows by a column value |
| `formatEmailTemplate_` | Replace `{{placeholder}}`s in a template, escaping values for HTML |
| `getIndexes_` | Get column indexes from a header row |
| `getUniqueValues_` | Get unique values from a column |
| `groupBy_` | Group sheet rows by a column value |
| `listFiles_` | List files in a Drive folder, sorted by name or date |
| `saveImage_` | Save an image blob to Drive |
| `sendToLine_` | Send a LINE push message ([setup guide](docs/sendToLine.setup.md)) |
| `sendToSlack_` | Send a Slack message ([setup guide](docs/sendToSlack.setup.md)) |
| `validateParameters_` | Validate untrusted input parameters (e.g. `doPost` payloads) |
| `verifyRecaptcha_` | Verify a reCAPTCHA v3 token, its action, and its score |

## Usage

Copy the required function files from `src/` to your GAS project.

> **Important:** After copying, delete the trailing `export { ... }` line.
> The export exists only for testing in this repository — GAS does not support
> ES modules, so leaving it in causes a `SyntaxError` at runtime.

- **TypeScript**: clasp 3 no longer transpiles `.ts` files. Compile them to JavaScript
  before `clasp push`.
- **Duplicate types**: several files define `type SheetCell`. If you copy more than one
  into the same project, keep only one definition.
- **Updates**: copies do not receive fixes made here. Copy the file again when it changes.

### Safety

- **Keep the trailing underscore.** In a web app that serves HTML, visitors can call any
  global function through `google.script.run` with any arguments, except functions whose
  names end with `_`. Call these functions from your own entry points, and validate input there.
- **Never pass file or folder IDs from user input.** A web app that executes as you can
  reach everything you can access in Drive.
- **Keep tokens and secrets in Script Properties** (`PropertiesService`), not in code.
- **Writing untrusted text to a sheet**: `setValues` and `appendRow` can evaluate strings as
  formulas. Prefix a string with `'` if it starts with `=`, `+`, `-`, or `@`, including after
  leading whitespace (`/^\s*[=+\-@]/`). `validateParameters_` does not do this.
- **Do not return raw error messages to web app visitors.** They can contain API responses.

## Development

```bash
pnpm install  # Setup
pnpm check    # Lint & format check (Biome) + type check (tsc)
pnpm fix      # Auto-fix lint & format issues
pnpm test     # Run tests (--watch for watch mode)
```

Tests use [Vitest](https://vitest.dev/) with mock implementations for GAS services.
See [test/README.md](test/README.md) for the mock architecture and how to write new tests.
