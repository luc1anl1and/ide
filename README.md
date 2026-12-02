
# lucianland ide

A desktop IDE built around command-line coding agents (Claude Code, Codex, OpenCode and custom agents) with an editor, real terminal, browser preview and local voice input.

![lucianland ide](docs/img/workbench.png)

## Build from source

```bash
git clone https://github.com/luc1anl1and/ide.git
cd ide
npm install
npm start            # run the app from source
```

npm 11 and newer skip install scripts by default, so Electron's binary may be missing after `npm install`. If `npm start` says Electron failed to install, run `node node_modules/electron/install.js` once.

On Windows you can also double-click **`start.bat`** (installs dependencies on the first run, then launches lucianland ide) and **`build.bat`** (builds the setup, the portable zip and the source zip into `release\`).

```bash
npm run pack         # unpacked app in release/win-unpacked (fast, for testing)
npm run dist         # portable zip + lucianland ide's own setup exe in release/
npm run setup        # rebuild only the setup exe from the portable zip
npm run zip:source   # release/lucianland-ide-source-<version>.zip
```

The first `dist` run downloads Electron into the electron-builder cache. See [docs/RELEASING.md](docs/RELEASING.md).

## Look and feel

The interface layer lives in `src/renderer/ui.css` (loaded after the base stylesheets) and the themes in `src/renderer/themes.js` (default: **Lucid**). The logo, icon and splash images are generated from one SVG mark by `npm run brand` (`scripts/gen-brand.js`).
