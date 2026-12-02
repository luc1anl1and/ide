# The `ide` API

Your plugin's `index.js` receives one object, `ide`, in `exports.activate(ide)`. It is also available as a free variable in the whole script. Everything is per plugin: what you register is owned by the plugin and removed when it stops.

Conventions in this reference:

- **Perm** = the permission that must be in `permissions` (and approved). `-` means none. Without it the call throws `Plugin “<id>” needs the "<perm>" permission to <what>. Add "<perm>" to "permissions" in its plugin.json and approve it again.`
- A **Disposable** is `{ dispose() }`. Calling `dispose()` unregisters that one thing early; you never have to call it, lucianland ide disposes everything on deactivate.
- Paths are Windows paths. `workspace` functions accept absolute paths or paths relative to the open folder (forward slashes are fine).
- Callbacks you give to `ide.*` are wrapped: an exception is logged, shown once as a toast, counted, and **never propagates** into lucianland ide (see [error isolation](#error-isolation-and-timeouts)).
- Every example below is complete code for the body of `activate` unless it says otherwise, and was run against lucianland ide 0.4.0.

| Namespace | Purpose |
| --- | --- |
| [Lifecycle](#lifecycle) | `activate`, `deactivate`, disposables, errors, timeouts |
| [Misc properties](#misc-properties) | `id`, `version`, `platform`, `pluginDir`, `manifest` |
| [`ide.commands`](#idecommands) | commands and shortcuts |
| [`ide.ui`](#ideui) | toasts, dialogs, pickers, sidebar panels, status bar, title bar |
| [`ide.editor`](#ideeditor) | active file, edits, actions, hooks, languages, formatters |
| [`ide.workspace`](#ideworkspace) | files, search, watchers |
| [`ide.chat`](#idechat) | send/insert messages, slash commands, hooks |
| [`ide.agents`](#ideagents) | tools for Claude, Codex, OpenCode |
| [`ide.terminal`](#ideterminal) | run commands, read output |
| [`ide.preview`](#idepreview) | browser preview |
| [`ide.settings`](#idesettings) | your plugin's settings, lucianland ide's settings |
| [`ide.storage`](#idestorage) | persistent key/value |
| [`ide.theme`](#idetheme) | register and apply themes |
| [`ide.events`](#ideevents) | cross-plugin event bus |
| [`ide.log`](#idelog) | logging |
| [`ide.fetch`](#idefetch) | HTTP requests |

## Lifecycle

```js
exports.activate = async (ide) => { /* register things */ };
exports.deactivate = async () => { /* optional: clear timers, close connections */ };
```

- lucianland ide evaluates your `main` file once per start as a function body: `new Function('ide', 'module', 'exports', 'console', code)`. `this` is `exports`; you may also assign `module.exports = { activate, deactivate }`. `console.log/info/warn/error/debug` write to the plugin log.
- `activate(ide)` runs when an [activation event](manifest.md#activation-events) fires. It may be `async`. It must finish within **20 s** (a warning is logged after 5 s); otherwise the plugin fails with `activate() did not finish within 20 s`. If it throws, the plugin status becomes `error`, a toast shows `Plugin “<name>” failed to start: <message>` and everything it already registered is disposed.
- `deactivate()` runs when the plugin is disabled, reloaded (hot reload), or uninstalled, **before** the automatic clean-up. It may be async; it is cut off after **3 s**.
- **Automatic clean-up** disposes, in reverse order, everything registered through `ide.*`: commands, panels, status items, title bar buttons, actions, hooks, providers, decorations, tools, slash commands, events, themes. **Not cleaned up:** your own `setInterval`/`setTimeout`, DOM listeners you added to `document`/`window`, network connections, globals. Clear them in `deactivate`.
- A plugin script has no `require`/`import`; vanilla JavaScript only.

```js
// Minimal complete plugin with proper clean-up
let timer;
exports.activate = (ide) => {
  const item = ide.ui.addStatusItem({ id: 'tick', align: 'right', text: '0' });
  let n = 0;
  timer = setInterval(() => item.update({ text: String(++n) }), 1000);
};
exports.deactivate = () => clearInterval(timer);
```

### Error isolation and timeouts

| Situation | Behaviour |
| --- | --- |
| Exception in a command, hook, panel render, status click, slash command, tool handler, ... | logged (`error: [command my-plugin.run] Error: ...`), one toast per activation, error counter +1, lucianland ide keeps working |
| 5 consecutive failures (any successful callback resets the counter) | plugin is **auto-disabled**: status `error`, toast `Plugin “x” was disabled: Disabled automatically after 5 consecutive errors. Last: ...`, everything it registered is removed. Re-enable it in the manager. |
| `activate()` throws / rejects / times out | status `error`, contributions disposed, toast `failed to start` |
| `deactivate()` slower than 3 s or throws | warning in the log, clean-up continues |
| `onWillSave` handler slower than 5 s | skipped, the file is saved anyway |
| Agent tool handler throws | the agent receives `Error: <message>` with `isError: true`; counts as a plugin error |
| Agent tool call, whole round trip | 25 s limit in the MCP server |
| `ide.fetch` | 20 s default (`timeout` option up to 60 s) |

### Disposables

```js
exports.activate = (ide) => {
  const d = ide.commands.register('temp', () => ide.ui.toast('temporary'));
  ide.commands.register('remove-temp', () => { d.dispose(); ide.ui.toast('removed'); });
};
```

## Misc properties

| Property | Type | Value |
| --- | --- | --- |
| `ide.id` | string | the plugin id |
| `ide.version` | string | the lucianland ide app version, e.g. `"0.4.0"` |
| `ide.platform` | string | `process.platform` of lucianland ide (`"win32"`) |
| `ide.pluginDir` | string | absolute path of the plugin folder |
| `ide.manifest` | object | deep copy of the validated `plugin.json` (arrays normalised to `[]`, `activation` defaulted) |

```js
exports.activate = (ide) => {
  ide.log.info(ide.id, 'on lucianland ide', ide.version, ide.platform, 'in', ide.pluginDir);
  ide.log.info('permissions:', ide.manifest.permissions, 'activation:', ide.manifest.activation);
};
```

## ide.commands

### `register(id, fn, meta?)` -> Disposable

Registers the handler of a command. `id` becomes `<pluginId>.<id>` (an id that already starts with `<pluginId>.` is kept). Declare the command in `contributes.commands` to give it a palette title and shortcut; or pass `meta = { title, keybinding }` to add a palette entry from code. Perm: -.

| Param | Type | Notes |
| --- | --- | --- |
| `id` | string | local id |
| `fn` | `(...args) => any` | return value is what `execute` resolves to |
| `meta` | `{ title?, keybinding? }` | optional |

Errors: `Command "<full id>" is already registered by plugin "<other>"`. A throwing `fn` is isolated (logged, `execute` resolves `undefined`).

```js
exports.activate = (ide) => {
  ide.commands.register('add', (a, b) => a + b, { title: 'Demo: Add' });
  ide.commands.register('shout', async (text = 'hi') => ide.ui.toast(text.toUpperCase()));
};
```

### `execute(id, ...args)` -> Promise&lt;any&gt;

Runs a command. A bare id (`add`) means your own; use the full id (`other-plugin.run`, or a built-in plugin command) for others. Plugins waiting on `onCommand:<id>` are started first. Rejects with `Unknown command: <id>`. Perm: -.

```js
exports.activate = (ide) => {
  ide.commands.register('add', (a, b) => a + b);
  ide.commands.register('demo', async () => {
    const sum = await ide.commands.execute('add', 2, 3);   // 5
    ide.ui.toast('2 + 3 = ' + sum);
  });
};
```

### `list()` -> string[]

Full ids of all commands registered by code right now (all plugins). Declared-but-not-started commands are not included. Perm: -.

```js
exports.activate = (ide) => {
  ide.commands.register('x', () => 1);
  ide.log.info(ide.commands.list());   // ["my-plugin.x", ...]
};
```

## ide.ui

### `h(tag, props?, ...children)` -> HTMLElement

Tiny DOM builder. `props`: `class`, `style` (object), `html` (raw innerHTML - never put untrusted text there), `onclick`/`oninput`/... (any `on*`), boolean attributes (`true` sets, `false` skips), anything else becomes an attribute. Children: strings, nodes, arrays (flattened); `null`/`false` are skipped.

```js
exports.activate = (ide) => {
  const { h } = ide.ui;
  const card = h('div', { class: 'u-note', style: { padding: '12px' } },
    h('b', null, 'Hello'), ' ', h('button', { class: 'btn sm', onclick: () => ide.ui.toast('clicked') }, 'Click'));
  ide.ui.addSidebarPanel({ id: 'demo', title: 'Demo', render: (box) => box.replaceChildren(card) });
};
```

Useful built-in classes inside panels: `btn`, `btn sm`, `btn primary`, `u-note` (muted text), `empty` (centred placeholder), `row`, `inp` (input), `mono`.

### `icon(name)` -> string

SVG markup for a built-in icon, for `html` props. Names: `folder folderOpen file image search history plug gear chat term x plus minus panelLeft chev send stop clip refresh bolt edit eye globe list shield help layout copy check trash sparkle chevDown mic music film user download play palette code keyboard info agent pause key external sliders panelRight panelBottom focus folderPlus rotate gauge warn circle checkCircle xCircle`. Unknown names render the `file` icon.

```js
exports.activate = (ide) => {
  ide.ui.addSidebarPanel({ id: 'icons', title: 'Icons', icon: 'sparkle',
    render: (box) => box.replaceChildren(ide.ui.h('div', { html: ide.ui.icon('sparkle') + ' sparkle' })) });
};
```

### `toast(message, kind?)` -> void

Short notification (3 s). `kind`: `'error'` (or `true`) for a red one (6 s). Perm: -.

```js
exports.activate = (ide) => {
  ide.commands.register('toasts', () => { ide.ui.toast('Saved'); ide.ui.toast('Something failed', 'error'); });
};
```

### `confirm(title, text, options?)` -> Promise&lt;boolean&gt;

Modal OK/Cancel. `options`: `{ okLabel = 'OK', danger = false }`. Resolves `true` on OK, `false` on Cancel/Esc/click outside.

```js
exports.activate = (ide) => {
  ide.commands.register('wipe', async () => {
    if (!(await ide.ui.confirm('Delete everything?', 'This cannot be undone.', { okLabel: 'Delete', danger: true }))) return;
    ide.ui.toast('Deleted');
  });
};
```

### `prompt(title, options?)` -> Promise&lt;string | null&gt;

Modal text input. `options`: `{ value = '', placeholder = '' }`. Resolves the text on OK/Enter (may be `''`), `null` on cancel.

```js
exports.activate = (ide) => {
  ide.commands.register('ask', async () => {
    const name = await ide.ui.prompt('Your name?', { value: 'world', placeholder: 'name' });
    if (name) ide.ui.toast('Hello ' + name);
  });
};
```

### `quickPick(items, options?)` -> Promise&lt;any&gt;

Searchable list (like the palette). `items`: strings or `{ label, description?, value? }`; `options`: `{ title?, placeholder? }`. Resolves the picked item's `value` (the label if no `value`) or `undefined` when dismissed. Typing filters on every word of label + description.

```js
exports.activate = (ide) => {
  ide.commands.register('pick', async () => {
    const color = await ide.ui.quickPick([
      { label: 'Red', description: 'warm', value: '#f00' }, { label: 'Blue', description: 'cool', value: '#00f' }, 'Plain string',
    ], { title: 'Pick a colour' });
    if (color) ide.ui.toast('You chose ' + color);
  });
};
```

### `openPanelModal(options)` -> `{ close(), el }`

Opens a modal dialog and calls `options.render(body, { close })`. `options`: `{ title?, width?: 'wide', render }`. Returns immediately.

```js
exports.activate = (ide) => {
  ide.commands.register('about', () => {
    ide.ui.openPanelModal({ title: 'About', render: (body, { close }) => {
      body.append(ide.ui.h('p', null, 'Plugin ' + ide.id), ide.ui.h('button', { class: 'btn', onclick: close }, 'Close'));
    } });
  });
};
```

### `addSidebarPanel(def)` -> Disposable &amp; `{ id, refresh(), show() }`

Adds a panel to the left sidebar (an icon button after *Files / Search / Chats / Agents / MCP*). Declare it in `contributes.sidebarPanels` too so the icon exists before the plugin starts. Perm: -.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string, required | same id as in the manifest |
| `title` | string | header text |
| `icon` | string | icon name (default `list`) |
| `render(container, ctx)` | function, required | fill `container`; may be async. Called **every time** the panel is shown or refreshed. `ctx = { refresh(), workspace }` |

Returns a Disposable plus `refresh()` (re-renders; returns `undefined` when the panel is not on screen), `show()` (switches the sidebar to it) and `id` (`plugin:<pluginId>:<id>`). Error: `addSidebarPanel needs {id, title, render(container, ctx)}`.

```js
exports.activate = (ide) => {
  const { h } = ide.ui;
  const panel = ide.ui.addSidebarPanel({
    id: 'clock', title: 'Clock', icon: 'history',
    render(box) {
      box.replaceChildren(h('div', { style: { padding: '14px' } }, new Date().toLocaleTimeString(),
        h('button', { class: 'btn sm', style: { marginLeft: '8px' }, onclick: () => panel.refresh() }, 'Refresh')));
    },
  });
  ide.commands.register('show', () => panel.show());
};
```

### `addStatusItem(def)` -> Disposable &amp; `{ update(patch) }`

An item in the status bar. `def`: `{ id (required), align: 'left' | 'right', text, tooltip, icon, onClick }`. An item with the same `id` as a declared `contributes.statusBar` entry replaces it. `update({ text, tooltip, icon, align, onClick })` changes it later; an item with empty `text` and no `icon` is hidden. Error: `addStatusItem needs {id, align, text}`.

```js
exports.activate = (ide) => {
  let n = 0;
  const item = ide.ui.addStatusItem({ id: 'clicks', align: 'right', icon: 'bolt', text: '0 clicks',
    tooltip: 'Click me', onClick: () => item.update({ text: ++n + ' clicks' }) });
};
```

### `addTitleBarButton(def)` -> Disposable

An icon button in the title bar. `def`: `{ icon (name or an `<svg>` string), title, onClick }`. Error: `addTitleBarButton needs {icon, title, onClick}`.

```js
exports.activate = (ide) => {
  ide.ui.addTitleBarButton({ icon: 'bolt', title: 'Say hi', onClick: () => ide.ui.toast('Hi from the title bar') });
};
```

## ide.editor

### `activeFile()` -> object | null

Perm: `workspace.read`. The focused text file, or `null` (no editor, or a preview/image tab is showing).

```
{ path, name, language, text,
  selection: { text, empty, startLine, startColumn, endLine, endColumn },
  line, column }          // line/column of the cursor, 1-based
```

```js
exports.activate = (ide) => {
  ide.commands.register('info', () => {
    const f = ide.editor.activeFile();
    if (!f) return ide.ui.toast('Open a file first', 'error');
    ide.ui.toast(f.name + ' (' + f.language + '): ' + f.text.split('\n').length + ' lines, cursor ' + f.line + ':' + f.column);
  });
};
```

### `openFiles()` -> string[]

Perm: `workspace.read`. Absolute paths of all open files.

```js
exports.activate = (ide) => ide.commands.register('open-list', () => ide.ui.toast(ide.editor.openFiles().length + ' files open'));
```

### `openFile(path, line?)` -> Promise&lt;void&gt;

Perm: -. Opens a file in the editor (relative paths resolve against the workspace; without a folder: `No workspace folder is open`), optionally revealing a 1-based line.

```js
exports.activate = (ide) => ide.commands.register('open-readme', () => ide.editor.openFile('README.md', 1));
```

### `insertText(text)`, `replaceSelection(text)`, `setText(text)` -> void

Perm: `workspace.write`. Edit the active editor as **one undo step**: insert at the cursor, replace the selection, replace the whole document. Error: `No editor is open`.

```js
exports.activate = (ide) => {
  ide.commands.register('upper', () => {
    const f = ide.editor.activeFile();                 // also needs workspace.read
    if (f && !f.selection.empty) ide.editor.replaceSelection(f.selection.text.toUpperCase());
  });
  ide.commands.register('stamp', () => ide.editor.insertText(new Date().toLocaleString('sv-SE')));
  ide.commands.register('trim', () => { const f = ide.editor.activeFile(); if (f) ide.editor.setText(f.text.replace(/[ \t]+$/gm, '')); });
};
```

### `registerAction(def)` -> Disposable

Perm: -. Adds an action to the editor's right-click menu (and optionally a shortcut). `def`: `{ id, label, keybinding?, contextMenu?: boolean (default true), order?, run(file) }`. `run` gets the same object as `activeFile()` (or `{}` when nothing is open). The id is prefixed with the plugin id. Errors: `registerAction needs {id, label, run}`, `Unsupported keybinding "<x>"`, `Editor is not ready`.

```js
exports.activate = (ide) => {
  ide.editor.registerAction({ id: 'count', label: 'Demo: Count characters', keybinding: 'Ctrl+Alt+Y',
    run: (file) => ide.ui.toast((file.text || '').length + ' characters') });
};
```

### Editor events

Perm: -. Each returns a Disposable.

| Function | Callback | Notes |
| --- | --- | --- |
| `onDidSave(cb)` | `cb(path)` | after the file was written (also fires when a file changes on disk and no save hook is available) |
| `onWillSave(cb)` | `cb({ path, language, isActive })` | **before** writing; may be async (5 s limit); you can edit the text with `setText` when `isActive` (the visible editor) |
| `onDidChangeActive(cb)` | `cb(fileInfo \| null)` | a different file became active |
| `onDidChangeText(cb)` | `cb(fileInfo \| null)` | debounced 120 ms |
| `onDidChangeSelection(cb)` | `cb(fileInfo \| null)` | debounced 100 ms (cursor moves too) |

`fileInfo` is like `activeFile()` **without `text`**; call `activeFile()` when you need the text.

```js
exports.activate = (ide) => {
  const status = ide.ui.addStatusItem({ id: 'pos', align: 'right', text: '' });
  const paint = (f) => status.update({ text: f ? f.name + ' ' + f.line + ':' + f.column : '' });
  ide.editor.onDidChangeActive(paint);
  ide.editor.onDidChangeSelection(paint);
  ide.editor.onDidSave((path) => ide.log.info('saved', path));
};
```

### `decorate(items)` -> Disposable &amp; `{ set(items), clear() }`

Perm: -. Colours lines or ranges in the active editor. Item: `{ line | startLine, endLine?, startColumn?, endColumn?, background?, color?, underline?, border?, inlineClass?, glyph?, message? }` (1-based; without columns the whole line is used; `underline` is a colour for a wavy underline; `message` is the hover text). Decorations belong to the editor's current file; repaint them in `onDidChangeActive`/`onDidChangeText`.

```js
exports.activate = (ide) => {
  const deco = ide.editor.decorate([{ line: 1, background: 'rgba(255,200,0,0.2)', message: 'first line' }]);
  ide.commands.register('clear-deco', () => deco.clear());
  ide.commands.register('mark', () => deco.set([{ line: 2, startColumn: 1, endColumn: 6, underline: 'red', message: 'check this' }]));
};
```

### `registerTokenizer(language, monarch)` -> Disposable

Perm: -. Syntax highlighting with a Monaco [Monarch](https://microsoft.github.io/monaco-editor/monarch.html) definition (`{ tokenizer: { root: [[regex, token], ...] } }`). Token names: `comment`, `string`, `number`, `keyword`, `type`, `identifier`, `operator`, `delimiter`, `variable`. Declare the language in `contributes.languages` (or call `registerLanguage`).

```js
exports.activate = (ide) => {
  ide.editor.registerLanguage({ id: 'logfile', extensions: ['.log2'] });
  ide.editor.registerTokenizer('logfile', { tokenizer: { root: [[/ERROR.*/, 'keyword'], [/WARN.*/, 'number'], [/\d{4}-\d\d-\d\d[ T][\d:]+/, 'comment']] } });
};
```

### `registerLanguage(def)` -> void

Perm: -. `{ id, extensions, aliases?, mimetypes?, configuration? }` (configuration = Monaco language configuration object). Open files with a matching extension switch from plain text. A language can be registered once per `(id, extensions)` per lucianland ide session. Error: `registerLanguage needs {id, extensions}`. Declaring it in `contributes.languages` is usually simpler.

### `registerCompletionProvider(language, provider)` -> Disposable

Perm: -. `provider = { triggerCharacters?: string[], provideCompletionItems(ctx) }`; `ctx = { path, language, word, line, column, linePrefix, text }`. Return an array of `{ label, kind?, detail?, documentation?, insertText?, snippet?: boolean, sortText?, filterText? }`. `kind` is a Monaco kind name in any case (`function`, `keyword`, `variable`, `snippet`, `class`, `property`, ...). With `snippet: true`, `insertText` may use `${1:placeholder}` tab stops. Error: `provider needs provideCompletionItems(ctx)`.

```js
exports.activate = (ide) => {
  ide.editor.registerCompletionProvider('javascript', {
    triggerCharacters: ['.'],
    provideCompletionItems: (ctx) => ctx.linePrefix.endsWith('ide.')
      ? [{ label: 'ui', kind: 'module', detail: 'toasts, dialogs, panels' }, { label: 'log', kind: 'module' }]
      : [{ label: 'logv', kind: 'snippet', insertText: "console.log('${1:x}', ${1:x});", snippet: true, detail: 'log a variable' }],
  });
};
```

### `registerHoverProvider(language, provider)` -> Disposable

Perm: -. `provider` is a function or `{ provideHover(ctx) }`; `ctx = { word, line, column, lineText, path }`. Return a markdown string, `{ contents: [string | { value }] }`, `{ text }`, or `null`.

```js
exports.activate = (ide) => {
  ide.editor.registerHoverProvider('javascript', { provideHover: ({ word }) => (word === 'TODO' ? '**TODO** - finish this later' : null) });
};
```

### `registerSnippets(language, snippets)` -> Disposable

Perm: -. `snippets`: VS Code object `{ "name": { prefix, body, description } }` or an array of `{ prefix, body, description, name }`. `prefix` and `body` may be a string or an array (body array = lines).

```js
exports.activate = (ide) => {
  ide.editor.registerSnippets('javascript', { 'Try/catch': { prefix: 'tryc', body: ['try {', '\t$1', '} catch (e) {', '\t$0', '}'], description: 'try/catch' } });
};
```

### `registerFormatter(language, fn)` -> Disposable

Perm: `workspace.write`. Powers *Format Document*. `fn(text, { language, tabSize, insertSpaces, path })` returns the new text (or `null`/the same text for "no change"); may be async. Errors thrown in `fn` are re-thrown to the editor and counted against the plugin. Registering a formatter for a language that already has one (JSON, JS, CSS, HTML built in) makes the editor ask which to use - prefer your own language or `plaintext`.

```js
exports.activate = (ide) => {
  ide.editor.registerFormatter('plaintext', (text) => text.replace(/[ \t]+$/gm, '').replace(/\n*$/, '\n'));
};
```

### `format()` -> Promise&lt;boolean&gt;

Perm: `workspace.write`. Runs *Format Document* on the visible editor with whatever formatter exists (built-in or yours). `false` when there is no editor.

```js
exports.activate = (ide) => ide.commands.register('fmt', async () => ide.ui.toast((await ide.editor.format()) ? 'Formatted' : 'No editor'));
```

## ide.workspace

### `root` -> string | null

Absolute path of the open folder (a getter).

### `readFile(path)` -> Promise&lt;string&gt;

Perm: `workspace.read`. Text of a file. Rejects for missing files (`ENOENT: no such file or directory, stat '...'`) and for binary or very large files (`Cannot read <path> as text (binary)`). A UTF-8 BOM is **not** stripped: do `text.replace(/^﻿/, '')` before `JSON.parse`.

```js
exports.activate = (ide) => {
  ide.commands.register('pkg', async () => {
    const pkg = JSON.parse((await ide.workspace.readFile('package.json')).replace(/^﻿/, ''));
    ide.ui.toast(pkg.name + ' ' + pkg.version);
  });
};
```

### `writeFile(path, content)` -> Promise&lt;true&gt;

Perm: `workspace.write`. Writes (overwrites) a text file, creating missing parent folders. Rejects with the file system error.

```js
exports.activate = (ide) => {
  ide.commands.register('note', async () => { await ide.workspace.writeFile('notes/today.md', '# ' + new Date().toDateString() + '\n'); ide.ui.toast('written'); });
};
```

### `listDir(path = '.')` -> Promise&lt;{ name, dir, path }[]&gt;

Perm: `workspace.read`. Entries of a folder (`dir` is true for folders; `path` is absolute).

### `exists(path)` -> Promise&lt;boolean&gt;

Perm: `workspace.read`. True for files and folders.

```js
exports.activate = (ide) => {
  ide.commands.register('ls', async () => {
    const entries = await ide.workspace.listDir('.');
    ide.ui.toast(entries.map((e) => e.name + (e.dir ? '/' : '')).join('  '));
    ide.log.info('has package.json:', await ide.workspace.exists('package.json'));
  });
};
```

### `findFiles(glob, options?)` -> Promise&lt;string[]&gt;

Perm: `workspace.read`. Absolute paths of matching files. `options.max` (default 2000). Glob: `*` (no `/`), `**`, `?`, `{a,b}`; a pattern without `/` matches at any depth (`*.md` = `**/*.md`); case-insensitive; matched against the workspace-relative path with `/`. Skips `node_modules .git dist build out .next __pycache__ .venv target .ide`; depth limit 10. Returns `[]` without a workspace.

```js
exports.activate = (ide) => {
  ide.commands.register('md-count', async () => {
    const files = await ide.workspace.findFiles('**/*.{md,mdx}', { max: 500 });
    ide.ui.toast(files.length + ' markdown files');
  });
};
```

### `search(query, options?)` -> Promise&lt;{ file, line, text }[]&gt;

Perm: `workspace.read`. Case-insensitive text search over the workspace done in the main process (fast). It skips `node_modules .git dist build .next out __pycache__ .venv target`, files over 1 MB and binaries, stops at depth 8, and (unlike `findFiles`) does **not** skip `.lucianland`, so project plugins can show up in results. `options.max` (default 300). `file` is absolute, `line` 1-based, `text` the matching line. File *name* matches can also appear with `line: 0`; filter with `x.line > 0`.

```js
exports.activate = (ide) => {
  ide.commands.register('find-todo', async () => {
    const hits = (await ide.workspace.search('TODO', { max: 100 })).filter((x) => x.line > 0);
    ide.ui.toast(hits.length + ' TODO lines');
  });
};
```

### Watching

Perm: `workspace.read`. Each returns a Disposable.

| Function | Callback |
| --- | --- |
| `watch(glob, cb)` | `cb(paths: string[])` for changed files matching the glob |
| `onDidChange(cb)` | `cb(paths: string[])` for any workspace change |
| `onDidOpen(cb)` | `cb(root)` when a folder is opened |

```js
exports.activate = (ide) => {
  ide.workspace.watch('**/*.json', (paths) => ide.log.info('json changed', paths));
  ide.workspace.onDidOpen((root) => ide.log.info('opened', root));
};
```

## ide.chat

All of `ide.chat` needs the **`chat`** permission.

### `send(text, options?)` -> void

Sends a message to the active chat immediately. `options.agent` (`'claude'`, `'codex'`, `'opencode'`) opens a **new chat** with that agent first. Shows the chat panel.

### `insert(text)` -> void

Puts text in the chat input box without sending (the user reviews and presses Enter).

### `newChat(options?)` -> `{ id }`

Opens a new chat (`options.agent` selects the agent).

```js
exports.activate = (ide) => {
  ide.commands.register('ask-claude', () => ide.chat.send('Summarise the open file in 3 bullets.', { agent: 'claude' }));
  ide.commands.register('draft', () => { ide.chat.newChat(); ide.chat.insert('Review this change: '); });
};
```

### `registerSlashCommand(def)` -> Disposable

Adds `/name` to the chat. Declare it in `contributes.slashCommands` too (autocomplete before start). `def`: `{ name (^[\w-]+$), description, run(args, ctx) }`; `args` is the text after the command (trimmed), `ctx = { chatId, provider, text }` (`text` = the full message). What `run` returns decides what is sent:

| Return | Result |
| --- | --- |
| a string (or `{ text }`) | that text is sent **instead of** what the user typed (a prompt rewrite) |
| nothing / `null` / `false` | handled locally; **nothing is sent**, the input is cleared |
| the function throws | logged and toasted; nothing is sent |
| any other object without `text` | the original message (including `/name`) is sent unchanged |

Error: `registerSlashCommand needs {name, description, run(args, ctx)}`.

```js
exports.activate = (ide) => {
  ide.chat.registerSlashCommand({
    name: 'tests', description: 'Write tests for the open file',
    run: (args) => { const f = ide.editor.activeFile(); return f ? 'Write unit tests for ' + f.path + (args ? '. ' + args : '.') : (ide.ui.toast('Open a file first'), null); },
  });
};
```

### `onBeforeSend(cb)` -> Disposable

`cb(text, { chatId, provider })` runs for every outgoing message (after slash commands are expanded), in registration order. Return `false` to cancel, a string to replace the text, anything else to leave it.

```js
exports.activate = (ide) => {
  ide.chat.onBeforeSend((text) => (/password\s*[:=]/i.test(text) ? (ide.ui.toast('Message blocked: looks like a password', 'error'), false) : undefined));
};
```

### `onAgentEvent(cb)` -> Disposable

`cb(event)` for what the agents do, normalised across Claude/Codex/OpenCode. Every event has `chatId` and `provider`:

| `type` | extra fields |
| --- | --- |
| `text` | `text` (assistant text) |
| `tool_use` | `id`, `name`, `input` |
| `tool_result` | `toolUseId`, `isError`, `content` (text) |
| `result` | `ok`, `text`, `costUsd`, `durationMs` (turn finished) |
| `error` | `text` (stderr output) |

```js
exports.activate = (ide) => {
  ide.chat.onAgentEvent((ev) => { if (ev.type === 'tool_use') ide.log.info(ev.provider, 'called', ev.name, ev.input); });
};
```

## ide.agents

### `registerTool(def)` -> Disposable

Perm: `agents`. Publishes a tool on lucianland ide's MCP server; agents see it as `<pluginId>__<name>`. Full guide, schemas, return formats, approvals and security: [agent-tools.md](agent-tools.md).

| Field | Notes |
| --- | --- |
| `name` | `^[a-zA-Z][a-zA-Z0-9_]{0,40}$` |
| `description` | required; says what it does and when to call it |
| `inputSchema` | JSON Schema, `{ type: 'object', properties, required }` |
| `readOnly` | `true` = no side effects |
| `handler(args)` | async ok; returns a string, `{ text, isError? }`, `{ image, mimeType? }`, `{ content: [...] }`, or any JSON value; throw to report an error |

Errors: `registerTool: "name" must be letters, digits and underscores (got "<x>")`, `registerTool needs a handler(args) function`, `registerTool needs a description (agents read it to decide when to call the tool)`.

```js
exports.activate = (ide) => {
  ide.agents.registerTool({
    name: 'echo', description: 'Echoes text back.', readOnly: true,
    inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
    handler: async ({ text }) => 'You said: ' + text,
  });
};
```

## ide.terminal

### `run(command, options?)` -> Promise&lt;void&gt;

Perm: `terminal`. Opens the terminal panel and types the command into the active terminal (the user sees it); `options.newTab: true` opens a new tab for it. Does not wait for the command; use `read` afterwards.

### `read(lines = 200, tab?)` -> string

Perm: `terminal`. The last `lines` lines of the active terminal (or terminal tab index `tab`). **Synchronous.**

```js
exports.activate = (ide) => {
  ide.commands.register('serve', async () => {
    await ide.terminal.run('npm run dev', { newTab: true });
    setTimeout(() => ide.log.info(ide.terminal.read(20)), 3000);
  });
};
```

## ide.preview

Perm for all: `preview`. These drive the built-in browser tab (the same engine the agents' `open_preview` tools use). They reject with the tool's error text, e.g. `No preview tab is open. Call open_preview first.`

| Function | Params | Returns |
| --- | --- | --- |
| `open(options)` | `{ url? , file?, device?, reuse? }`: `url` or a workspace `file`; `device` e.g. `"iPhone 14"`; `reuse` (default true) navigates the current preview tab | `{ id, url, title }` - `url`/`title` can still be empty when the page is slow to load |
| `screenshot(options?)` | `{ id?, width?, height? }` | `{ data (base64 PNG), mimeType }` or `null` |
| `console(options?)` | `{ id?, level?: 'error' \| 'warn' \| 'all', clear?, limit? }` | text, one message per line |

```js
exports.activate = (ide) => {
  ide.commands.register('preview', async () => {
    const tab = await ide.preview.open({ url: 'http://localhost:3000' });
    ide.log.info('opened', tab.id);
    try {   // rejects with 'Page not ready' when the page failed to load (nothing listening on the port)
      const shot = await ide.preview.screenshot({ id: tab.id });
      ide.log.info('png bytes (base64):', shot ? shot.data.length : 0, await ide.preview.console({ level: 'warn' }));
    } catch (e) { ide.log.warn('no screenshot:', e.message); }
  });
};
```

## ide.settings

Your plugin's settings (declare them in [`contributes.settings`](manifest.md#settings) to get a form in the manager). Stored in lucianland ide's settings under `plugins.<id>`.

| Function | Perm | Returns |
| --- | --- | --- |
| `get(key, fallback?)` | - | the stored value, else the manifest `default`, else `fallback` |
| `set(key, value)` | - | persists; fires `onDidChange` (no type validation) |
| `all()` | - | object with every declared key (defaults) overlaid with stored values |
| `onDidChange(cb)` | - | `cb(key, value)` after `set` or the manager form changes a value; Disposable |
| `app.get(key)` | `settings` | value of one of **lucianland ide's own** settings (e.g. `theme`, `accent`, `editorFont`, `tabSize`); objects are copied |
| `app.set(key, value)` | `settings` | changes a lucianland ide setting (`plugins` is refused: `Use ide.settings.set for plugin settings`) |

```js
exports.activate = (ide) => {
  ide.settings.onDidChange((key, value) => ide.log.info('changed', key, '->', value));
  ide.commands.register('toggle', () => ide.settings.set('enabled', !ide.settings.get('enabled', true)));
  ide.commands.register('wrap', () => ide.settings.app.set('wordWrap', 'on'));   // needs "settings"
};
```

## ide.storage

Persistent JSON key/value per plugin, in `<userData>\plugin-data\<id>\storage.json`. **1 MB total** (`Plugin storage is limited to 1024 KB`). Survives updates, disabling and lucianland ide restarts; deleted when the plugin is uninstalled. Values must be JSON-serialisable. Perm: -.

| Function | Returns |
| --- | --- |
| `get(key, fallback?)` | Promise of the value, or `fallback` when the key does not exist |
| `set(key, value)` | Promise&lt;void&gt; |
| `delete(key)` | Promise&lt;void&gt; |
| `keys()` | Promise&lt;string[]&gt; |

```js
exports.activate = async (ide) => {
  const runs = (await ide.storage.get('runs', 0)) + 1;
  await ide.storage.set('runs', runs);
  await ide.storage.set('last', { at: Date.now(), by: ide.id });
  ide.log.info('run #' + runs, await ide.storage.keys());
};
```

## ide.theme

| Function | Perm | Notes |
| --- | --- | --- |
| `register(theme, id?)` | - | registers `{ name, dark, v, t }` (see [themes](manifest.md#themes)) and returns the full theme id `p-<pluginId>-<id>`. Colours in `v` must be `#rrggbb`. Error: `theme must look like {name, dark, v:{...}, t:{...}}` |
| `apply(id)` | `settings` | switches lucianland ide to a theme: the full id, or a local id of yours. Error: `Unknown theme <id>` |
| `list()` | - | full ids of the themes of this plugin |

```js
exports.activate = (ide) => {
  const id = ide.theme.register({ name: 'Mono', dark: true, v: { bg: '#101010', bg1: '#161616', bg2: '#1e1e1e', bg3: '#282828', border: '#303030', fg: '#eeeeee', fg2: '#aaaaaa', fg3: '#707070', accent: '#ffffff', accent2: '#cccccc' }, t: { keyword: 'ffffff', string: 'bbbbbb' } }, 'mono');
  ide.commands.register('use-mono', () => ide.theme.apply(id));   // needs "settings"
};
```

## ide.events

An in-process bus shared by all plugins. Perm: -.

| Function | Notes |
| --- | --- |
| `on(name, cb)` | `cb(data, fromPluginId)`; Disposable |
| `once(name, cb)` | same, auto-removes after the first event |
| `emit(name, data?)` | calls every listener synchronously; a listener's exception is isolated per listener |

```js
exports.activate = (ide) => {
  ide.events.on('demo:ping', (data, from) => ide.log.info('ping', data, 'from', from));
  ide.commands.register('ping', () => ide.events.emit('demo:ping', { at: Date.now() }));
};
```

Namespace your event names (`my-plugin:thing`).

## ide.log

`debug`, `info`, `warn`, `error` take any arguments; strings are joined with spaces, `Error` objects print their stack, other values `JSON.stringify`. The last 500 lines per plugin are kept and shown in the manager; `error` lines (and everything in Developer mode) also go to DevTools. Perm: -.

```js
exports.activate = (ide) => {
  ide.log.debug('only visible in the log');
  ide.log.info('count', 3, { a: 1 });
  ide.log.warn('careful');
  ide.log.error(new Error('printed with a stack'));
};
```

## ide.fetch

### `fetch(url, options?)` -> Promise&lt;Response-like&gt;

Perm: `network` (add `network.local` to reach `localhost`, `127.x`, `10.x`, `172.16-31.x`, `192.168.x`, link-local, IPv6 loopback/ULA). The request is made by lucianland ide's main process, so there is **no CORS**. Only `http:` and `https:`; at most 5 redirects (each hop is checked again); the body is limited to 5 MB.

| Option | Type | Notes |
| --- | --- | --- |
| `method` | string | default `GET` |
| `headers` | object | |
| `body` | string or object | an object is sent as JSON and `content-type: application/json` is added if you did not set one |
| `timeout` | number (ms) | default 20000, max 60000 |

Returns `{ ok, status, statusText, url, headers: { get(name), all }, text(), json(), base64() }`. It resolves for HTTP error statuses (`ok` is false); it **rejects** for network problems and policy errors: `Blocked: <host> is on a private/local network (needs the "network.local" permission)`, `Only http(s) URLs can be fetched`, `Too many redirects`, `Response is larger than 5 MB`, or the network error text.

```js
exports.activate = (ide) => {
  ide.commands.register('zen', async () => {
    const res = await ide.fetch('https://api.github.com/zen', { headers: { 'user-agent': 'ide-plugin' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    ide.ui.toast((await res.text()).trim());
  });
  ide.commands.register('post', async () => {
    const res = await ide.fetch('https://httpbin.org/post', { method: 'POST', body: { hello: 'world' } });
    ide.log.info(res.status, (await res.json()).json);
  });
};
```
