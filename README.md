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

Copy the required files from `src/` into the `src/` of a project created from
[gas-template](https://github.com/axunion/gas-template), without editing them, and import them:

```ts
import { sendToSlack_ } from "./sendToSlack";
```

The template's `pnpm build` compiles them to JavaScript and removes the `import` and
`export` lines, which GAS does not support.

- **Other projects**: if the build does not remove them, delete the `export { ... }` line
  after copying and call the function without importing it. Leaving the line in causes a
  `SyntaxError` at runtime. Also keep only one `type SheetCell` definition per project.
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
