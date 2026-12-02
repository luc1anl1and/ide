// Format on Save - uses Monaco's built-in formatter (ide.editor.format) right before a file is written.
//
// onWillSave handlers run before the file is saved (up to 5 s each) so the formatted text is what lands on disk.
// This needs lucianland ide's save hook: `await IdePlugins.beforeSave(path, model)` in saveFile() (see the plugin docs).

exports.activate = (ide) => {
  const status = ide.ui.addStatusItem({ id: 'fos', align: 'right', text: '', tooltip: 'Format on save - click to toggle', onClick: () => ide.commands.execute('toggle') });
  const enabled = () => ide.settings.get('enabled', true);
  const langs = () => String(ide.settings.get('languages', '')).split(',').map((s) => s.trim()).filter(Boolean);
  const paint = () => status.update({ text: enabled() ? 'Format on save' : '' });

  ide.editor.onWillSave(async ({ language, isActive }) => {
    if (!enabled() || !isActive || !langs().includes(language)) return;   // format() works on the visible editor
    await ide.editor.format();
  });

  ide.commands.register('toggle', () => {
    ide.settings.set('enabled', !enabled());
    ide.ui.toast('Format on save ' + (enabled() ? 'enabled' : 'disabled'));
  });
  ide.settings.onDidChange(paint);
  paint();
};
