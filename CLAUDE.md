# browse

Tauri 2.x desktop file manager (a fork of Xplorer). React + TypeScript frontend, Rust backend, npm (pnpm until
2026-12-13). Built for the desktop by Nix from `main` (~/system/nixos/pkgs/browse) through `sysbuild request`.

## Project structure

- `apps/client/` -- React frontend (Vite + TypeScript + Tailwind CSS)
- `apps/src-tauri/` -- Rust backend (Tauri 2.x commands + operations)

## Path aliases

- `@/` -> `apps/client/src/`

## Commands

```
npm install                      # Install deps (npm since 2026-12-13; .npmrc has legacy-peer-deps)
npm run dev                      # Frontend + Tauri dev server
npm run build                    # Production build
npx vitest run                   # Frontend unit tests
npx vitest run <path>            # Run a single test file
cd apps/src-tauri && cargo test  # Rust tests
npm run lint                     # ESLint
npm run lint:fix                 # ESLint autofix
npm run format                   # Prettier
npx tsc --noEmit                 # TypeScript type check
```

## Verification

IMPORTANT: After making code changes, always verify by running the relevant subset:
1. `npx tsc --noEmit` -- typecheck passes
2. `npx vitest run <changed-test>` -- affected tests pass
3. `npm run lint` -- no lint errors

Do NOT run the full test suite unless asked. Prefer running single test files for speed.

## Architecture rules

- **TauriAPI facade**: `apps/client/src/lib/tauri-api.ts` (domain modules in `lib/tauri-api/`, built on `lib/transport.ts`). Add new Tauri commands there, NEVER call `invoke()` directly from components.
- **Rust commands**: Register in `apps/src-tauri/src/main.rs`. Logic goes in `apps/src-tauri/src/operations/` modules.
- **File operations go through the system's `fileop`** (`operations/fileop_bridge.rs`; ~/system/docs/fileop.md): copy,
  move, rename, delete (always the system trash) and undo/redo are never done with `std::fs` directly, so every action
  lands in the shared history and can be undone, whoever did it. Several items = one call (`transfer`, `trash_paths`,
  `transfer_with_progress`) = one Ctrl+Z. Tests that run them set `FILEOP_JOURNAL` to a temp file; `FILEOP_BIN` picks
  a fileop build (e.g. `~/src/fileop/target/debug/fileop`) when the installed one is older.
- **Context menus**: Define in `apps/client/src/lib/context-menu-factory.ts` using `i18n.t()` for labels.
- **State**: React hooks + localStorage (`xplorer:settings` key). No Redux/Zustand.
- **Routing**: wouter (not react-router). Protocol URLs: `xplorer://home`, `xplorer://trash`, etc.
- **No extension system**: there are no plug-ins; features are built directly into the app.
- **Shared components**: use `@chris/ui` (Button, Menu, Input, Slider, Kbd, Spinner, …) instead of hand-building one. Icons are `<Icon name="folder" />` from `@chris/ui` (Lucide names, never `lucide-react`); a name the library doesn't bundle yet goes in `~/src/ui/scripts/icons.txt` (`npm run icons` there).

## Code style

- Arrow functions for all new functions and components. Do not use `function` keyword.
- Files under 1000 lines. Extract hooks/helpers/sub-components when approaching limit.
- TypeScript strict mode. Use `unknown` with narrowing, not `any`.
- Prefix unused params with underscore: `_param`.
- `const` by default; `let` only for reassignment; never `var`.
- Triple-equals (`===`) always. Exception: `== null` is allowed.
- PascalCase component filenames. `use-kebab-case.ts` for hooks.
- Only `console.warn()` and `console.error()` allowed. No `console.log()`.

## i18n

- i18next + react-i18next. One locale: `en` (`apps/client/src/locales/en.json`); the others were removed.
- Components: `const { t } = useTranslation()` then `t('namespace.key')`.
- Non-React: `import i18n from '@/i18n'` then `i18n.t('key')`.
- Add new keys to `en.json`.

## Styling

- Colours, radii and shadows come from the shared design tokens (`@chris/tokens/theme.css`, imported in
  `index.css`) and the shared components (`@chris/ui`); the desktop's theme (`ui-theme <name>`) is followed at
  runtime (`lib/system-theme.ts`). No hard-coded colours or sizes, and no global overrides: Browse looks like the other
  apps because it uses the same components and tokens (the old "square, no blur" override was removed 2026-12-14).
- Tailwind token classes (`bg-surface`, `text-muted-foreground`, `border-border`, `rounded-md` = the theme's radius,
  `shadow-popup`); `xp-*` names are thin aliases kept for old code.
- Flat: no blur, no glow; shadows only on popups (`var(--shadow-popup)`), never on cards or buttons.
- Menus, hover cards, toasts: the library's (`PointMenu`/`Menu`, `HoverCard`, `ToastCard`), not hand-built panels.

## Rust conventions

- `chrono` for date/time (not `time` crate).
- `zip` 0.6 for archives.
- Guard all Mutex: `.lock().unwrap_or_else(|e| e.into_inner())` to prevent poisoned panics.
- Do not modify `Cargo.lock` manually.
- Operation modules in `apps/src-tauri/src/operations/`. Register through `mod.rs`.

## Testing

- Vitest + jsdom. Tests in `apps/client/src/__tests__/`.
- Setup at `apps/client/src/__tests__/setup.ts` mocks Tauri APIs, wouter, react-i18next.
- Mock `t()` returns last dot-segment of key: `t('sidebar.home')` -> `"home"`.

## Commits

- Do NOT include Co-Authored-By tags.
- No commit hooks (husky was removed 2026-12-14): before committing, run `npx prettier --write` on the changed files
  and `npm run lint`. The build type-checks (`tsc --noEmit` in `frontend:build`); tests and lint before every build are
  planned in the build service (planner: "Tests and lint before every app build").
- Concise commit messages focused on the "why", not the "what".
- Use conventional style: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`.

## Common gotchas

- Linux only (NixOS + Hyprland); the Windows/macOS code paths are upstream leftovers.
- Tauri v2 uses `@tauri-apps/api` (not `@tauri-apps/api/tauri`). Check imports carefully.
- The test setup mocks `@tauri-apps/api/core` invoke. If a new Tauri command is added, the mock must handle it.
- Mutex poisoning in Rust is a real risk in this codebase. Always use the guard pattern above.
