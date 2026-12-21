// The hidden window's only page (glass mode, src-tauri/src/relay.rs): it runs the commands glasshost's page asks for,
// through Tauri's own IPC, and forwards the events it is asked to. No UI.
(() => {
  const I = window.__TAURI_INTERNALS__;
  const reply = (id, ok, value) => I.invoke('relay_reply', { id, ok, value });
  const listening = new Set();
  window.__relay = {
    async call(id, cmd, args) {
      try {
        const v = await I.invoke(cmd, args);
        reply(id, true, v === undefined ? null : v);
      } catch (e) {
        reply(id, false, typeof e === 'string' ? e : (e && e.message) || JSON.stringify(e));
      }
    },
    listen(event) {
      if (listening.has(event)) return;
      listening.add(event);
      const handler = I.transformCallback((e) => I.invoke('relay_event', { event: e.event, payload: e.payload === undefined ? null : e.payload }));
      I.invoke('plugin:event|listen', { event, target: { kind: 'Any' }, handler });
    },
  };
  I.invoke('relay_ready');
})();
