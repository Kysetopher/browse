# browse

The file explorer of a personal NixOS + Hyprland desktop: a Tauri 2 (Rust) + React app, Linux only. It is also the
desktop's file chooser (an xdg-desktop-portal backend, `browse --portal`).

browse is a fork of [Xplorer](https://github.com/kimlimjustin/xplorer) by Justin Maximillian Kimlim, under the same
license, [AGPL-3.0](LICENSE).

**Changes from upstream** (AGPL-3.0 §5: this is a modified version, changed from 2026): renamed from Xplorer to browse; the
app is Linux-only and built for this desktop (Tauri 2, a Wayland/Hyprland setup, an xdg-desktop-portal file-chooser backend,
the `@chris/ui` component library); the history of the changes is this repository's commit log, which keeps Xplorer's
original history and authors. The original copyright notices and the licence are unchanged.

## Build and run

On the desktop it is built by Nix from this repo's committed `main` (the package lives in the system repo,
`~/system/nixos/pkgs/browse`): commit here, then `sysbuild request` (the system's build service). It shares its UI
library and design tokens with the desktop's other apps (`@chris/ui`, `@chris/tokens`).

For development:

```sh
nix-shell            # Rust, Node and the GTK/WebKit libraries (shell.nix)
npm install
npm run dev:app      # the frontend dev server + the Tauri app
```

## Checks

```sh
npm run check        # TypeScript
npm run lint         # ESLint
npm run test:run     # Vitest
npm run test:tauri   # Rust tests (apps/src-tauri)
```

## Layout

- `apps/client` — the React frontend (pages, components, hooks, i18n)
- `apps/src-tauri` — the Rust backend (file operations, previews, search, the portal)
