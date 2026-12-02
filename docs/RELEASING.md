# Releasing

Packaging configuration lives in the `build` key of `package.json` (electron-builder). Output goes to `release/`.

## Build locally

```bash
npm ci
npm run pack            # release/win-unpacked: quick smoke test, run lucianland ide.exe
npm run dist            # release/lucianland-ide-Setup-<version>.exe + release/lucianland-ide-<version>-portable.zip
npm run zip:source      # release/lucianland-ide-source-<version>.zip
```

- **Installer**: electron-builder's `nsis` target (settings in the `nsis` key of `package.json`). Per-user install (no admin), directory selectable, desktop and Start menu shortcuts, uninstall entry. User data (`%APPDATA%\lucianland-ide`) is kept on uninstall. Silent flags: `/S` and `/D=dir` (last argument); the uninstaller takes `/S`. The first build downloads NSIS into the electron-builder cache.
- **Portable**: `zip` target of `win-unpacked`.
- **Source zip**: `scripts/zip-source.js` is a dependency-free zip writer. It packs the repo under `lucianland-ide-<version>/` and skips `node_modules`, `release`, `dist`, `.git`, logs and local settings.
- Builds are unsigned (`forceCodeSigning: false`). To sign, set `CSC_LINK` / `CSC_KEY_PASSWORD` in the environment.

## Smoke test before tagging

1. `npm run pack`
2. Run `release\win-unpacked\lucianland ide.exe`; open a folder, open a terminal tab, open the preview.
3. Whisper: pick a model in Settings > Voice & media and dictate a sentence (confirms the unpacked worker and onnxruntime load).
4. Headless: `lucianland ide.exe --shot out.png --wait 6000 --eval "api.voice.status()"` should print `available: true`.

## Cut a release

1. Update `version` in `package.json` and add a section to `CHANGELOG.md`.
2. Commit: `git commit -am "Release vX.Y.Z"`.
3. Tag and push: `git tag vX.Y.Z && git push origin main --tags`.
4. The `Build` workflow (`.github/workflows/build.yml`) builds on `windows-latest`, uploads the artifacts, and on `v*` tags creates a GitHub Release with the installer, portable zip and source zip attached.

## Native dependencies

`@lydell/node-pty`, `onnxruntime-node` and `sharp` ship prebuilt binaries, so no compiler is needed. The config keeps only win32-x64 binaries (other platforms are excluded in `build.files`). If you add a native dependency, add it to `asarUnpack`, run `npm run pack` and test it from the unpacked app.
