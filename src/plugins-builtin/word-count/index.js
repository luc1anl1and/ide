// Word Count - a status bar item that follows the editor, plus an editor action.
// Shows how to react to editor events and how to read a plugin setting (see "settings" in plugin.json).

exports.activate = (ide) => {
  const status = ide.ui.addStatusItem({
    id: 'count', align: 'right', text: '', tooltip: 'Words in the file (or selection). Click for details.',
    onClick: () => ide.commands.execute('showCount'),
  });

  // words = runs of non-whitespace characters
  const stats = (text) => ({ words: (text.match(/\S+/g) || []).length, chars: text.length, lines: text ? text.split('\n').length : 0 });

  function update() {
    const f = ide.editor.activeFile();                    // needs permission "workspace.read"
    if (!f) { status.update({ text: '' }); return; }       // empty text hides the item
    const useSel = !f.selection.empty;
    const s = stats(useSel ? f.selection.text : f.text);
    let t = s.words + (s.words === 1 ? ' word' : ' words');
    if (ide.settings.get('showChars', false)) t += ' · ' + s.chars + ' chars';
    status.update({ text: (useSel ? 'Selection: ' : '') + t });
  }

  // These callbacks are wrapped by lucianland ide: an exception is logged and toasted, never breaks the editor.
  ide.editor.onDidChangeActive(update);
  ide.editor.onDidChangeText(update);        // debounced by lucianland ide
  ide.editor.onDidChangeSelection(update);
  ide.settings.onDidChange(update);           // when the user flips "Show characters" in the plugin manager
  update();

  const details = () => {
    const f = ide.editor.activeFile();
    if (!f) return ide.ui.toast('Open a file first');
    const s = stats(f.text);
    ide.ui.toast(f.name + ': ' + s.words + ' words, ' + s.chars + ' characters, ' + s.lines + ' lines');
  };
  ide.commands.register('showCount', details);

  // An editor action shows up in the editor's right-click menu and can have a shortcut.
  ide.editor.registerAction({ id: 'wordCountAction', label: 'Word Count: Show Details', keybinding: 'Ctrl+Alt+W', run: details });
};
