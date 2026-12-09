export default globalThis.__tianshuTPI.defineTianshuPlugin({
  id: 'tpi3-minimal-workbench',
  activate(host) {
    return {
      ui: {
        async onMessage(_view, message, binary) {
          if (message?.action === 'saveNote' && typeof message.name === 'string') {
            await host.workspace.write(`.tpi3-notes/${message.name}.json`, JSON.stringify({ savedAt: Date.now(), body: message.body ?? '' }));
            return { reply: { saved: true, byteLength: binary?.byteLength ?? 0 } };
          }
          return { reply: { workspaceRoot: host.workspaceRoot, coiReady: true } };
        },
      },
      customEditors: {
        'note-editor': async req => {
          if (req.action === 'open') {
            const content = await host.workspace.read(req.filePath);
            return { result: { text: content } };
          }
          return { result: { ok: true } };
        },
      },
    };
  },
});
