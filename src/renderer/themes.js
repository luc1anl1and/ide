// Theme definitions: UI variables + Monaco token colors
window.THEMES = {
  lucid: {
    name: 'Lucid', dark: true,
    v: { bg: '#0c0d10', bg1: '#121418', bg2: '#191c21', bg3: '#23272e', border: '#262a31', fg: '#e7e9ec', fg2: '#a2a8b1', fg3: '#6a717b', accent: '#3ddc97', accent2: '#9cf5cf' },
    t: { keyword: '7cc7ff', string: '9be39f', number: 'f5b26b', comment: '5d6570', type: '5fe0c8', func: 'f1d881', variable: 'e3e6ea', operator: 'ff9eb5' },
  },
  graphite: {
    name: 'Graphite', dark: true,
    v: { bg: '#111214', bg1: '#17181b', bg2: '#1f2024', bg3: '#2a2b30', border: '#2c2d33', fg: '#ececee', fg2: '#a9aab2', fg3: '#70717a', accent: '#5b9dff', accent2: '#a7c8ff' },
    t: { keyword: '82aaff', string: 'b5e48c', number: 'f78c6c', comment: '62646e', type: '89ddff', func: 'ffcb6b', variable: 'eeeff1', operator: 'c792ea' },
  },
  ember: {
    name: 'Ember', dark: true,
    v: { bg: '#110e0c', bg1: '#181411', bg2: '#211b17', bg3: '#2c241f', border: '#30281f', fg: '#f1e9e2', fg2: '#b8aa9d', fg3: '#7a6d62', accent: '#ff9f43', accent2: '#ffd09a' },
    t: { keyword: 'ff8f5e', string: 'c5d97a', number: 'ffc66d', comment: '6e6157', type: '7fd1c7', func: 'ffd479', variable: 'f1e9e2', operator: 'ff9fb0' },
  },
  tide: {
    name: 'Tide', dark: true,
    v: { bg: '#0a0f17', bg1: '#0f1620', bg2: '#151e2b', bg3: '#1e2939', border: '#202c3c', fg: '#e3ebf5', fg2: '#9fb0c6', fg3: '#64758c', accent: '#38bdf8', accent2: '#a5e3ff' },
    t: { keyword: '7aa2f7', string: '9ece6a', number: 'ff9e64', comment: '56657a', type: '2ac3de', func: 'e0af68', variable: 'e3ebf5', operator: 'bb9af7' },
  },
  dracula: {
    name: 'Dracula', dark: true,
    v: { bg: '#21222c', bg1: '#282a36', bg2: '#303243', bg3: '#3a3d52', border: '#44475a', fg: '#f8f8f2', fg2: '#c0c3d9', fg3: '#7c80a3', accent: '#bd93f9', accent2: '#ff79c6' },
    t: { keyword: 'ff79c6', string: 'f1fa8c', number: 'bd93f9', comment: '6272a4', type: '8be9fd', func: '50fa7b', variable: 'f8f8f2', operator: 'ff79c6' },
  },
  rosepine: {
    name: 'Rosé Pine', dark: true,
    v: { bg: '#161421', bg1: '#191724', bg2: '#201e30', bg3: '#2a2740', border: '#312e4a', fg: '#e0def4', fg2: '#a8a3c7', fg3: '#6e6a86', accent: '#c4a7e7', accent2: '#ebbcba' },
    t: { keyword: '31748f', string: 'f6c177', number: 'ebbcba', comment: '6e6a86', type: '9ccfd8', func: 'ebbcba', variable: 'e0def4', operator: '908caa' },
  },
  paper: {
    name: 'Paper', dark: false,
    v: { bg: '#fbfbfa', bg1: '#f3f3f1', bg2: '#e9e9e6', bg3: '#dededa', border: '#d9d9d4', fg: '#1d2023', fg2: '#4f555c', fg3: '#868b91', accent: '#0f9d6b', accent2: '#0a7a53' },
    t: { keyword: '0b62c4', string: '1c7d3a', number: 'b45309', comment: '8a8f95', type: '0e7490', func: '8a5a00', variable: '1d2023', operator: 'b4235a' },
  },
};

window.applyTheme = function (id, accentOverride) {
  const th = window.THEMES[id] || window.THEMES.lucid;
  const r = document.documentElement;
  const v = { ...th.v };
  if (accentOverride) v.accent = accentOverride;
  for (const k in v) r.style.setProperty('--' + k, v[k]);
  r.dataset.theme = th.dark ? 'dark' : 'light';
  r.style.colorScheme = th.dark ? 'dark' : 'light';
  return th;
};

window.defineMonacoThemes = function (monaco, accentOverride) {
  for (const [id, th] of Object.entries(window.THEMES)) {
    const v = { ...th.v }; if (accentOverride) v.accent = accentOverride;
    const t = th.t;
    monaco.editor.defineTheme('am-' + id, {
      base: th.dark ? 'vs-dark' : 'vs', inherit: true,
      rules: [
        { token: '', foreground: t.variable },
        { token: 'comment', foreground: t.comment, fontStyle: 'italic' },
        { token: 'keyword', foreground: t.keyword }, { token: 'keyword.control', foreground: t.keyword },
        { token: 'string', foreground: t.string }, { token: 'string.escape', foreground: t.operator },
        { token: 'number', foreground: t.number }, { token: 'regexp', foreground: t.operator },
        { token: 'type', foreground: t.type }, { token: 'type.identifier', foreground: t.type }, { token: 'class', foreground: t.type },
        { token: 'identifier', foreground: t.variable }, { token: 'variable', foreground: t.variable },
        { token: 'function', foreground: t.func }, { token: 'delimiter', foreground: t.operator }, { token: 'operator', foreground: t.operator },
        { token: 'tag', foreground: t.keyword }, { token: 'attribute.name', foreground: t.func }, { token: 'attribute.value', foreground: t.string },
        { token: 'key', foreground: t.type }, { token: 'string.key.json', foreground: t.type }, { token: 'string.value.json', foreground: t.string },
      ],
      colors: {
        'editor.background': v.bg, 'editor.foreground': v.fg,
        'editorLineNumber.foreground': v.fg3, 'editorLineNumber.activeForeground': v.accent2,
        'editor.lineHighlightBackground': v.bg1, 'editor.lineHighlightBorder': '#00000000',
        'editor.selectionBackground': v.accent + '44', 'editor.inactiveSelectionBackground': v.accent + '22',
        'editor.selectionHighlightBackground': v.accent + '22', 'editor.wordHighlightBackground': v.accent + '22',
        'editorCursor.foreground': v.accent2, 'editorIndentGuide.background1': v.fg3 + '3a', 'editorIndentGuide.activeBackground1': v.fg3 + '99', 'editorBracketPairGuide.background1': v.accent + '33', 'editorBracketPairGuide.activeBackground1': v.accent + '88', 'editorStickyScroll.background': v.bg1, 'editorOverviewRuler.border': '#00000000', 'editorWhitespace.foreground': v.fg3 + '44',
        'editorWidget.background': v.bg2, 'editorWidget.border': v.border, 'editorSuggestWidget.background': v.bg2,
        'editorSuggestWidget.selectedBackground': v.bg3, 'editorHoverWidget.background': v.bg2, 'editorHoverWidget.border': v.border,
        'input.background': v.bg1, 'input.border': v.border, 'focusBorder': v.accent,
        'scrollbarSlider.background': v.accent + '22', 'scrollbarSlider.hoverBackground': v.accent + '44', 'scrollbarSlider.activeBackground': v.accent + '66',
        'minimap.background': v.bg, 'editorGutter.background': v.bg, 'editorBracketMatch.background': v.accent + '33', 'editorBracketMatch.border': v.accent,
        'menu.background': v.bg2, 'menu.foreground': v.fg, 'menu.selectionBackground': v.bg3, 'menu.separatorBackground': v.border,
      },
    });
  }
};
