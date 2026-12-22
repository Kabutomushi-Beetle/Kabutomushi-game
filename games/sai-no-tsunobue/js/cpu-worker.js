/* 采の角笛 — CPU thinking off the main thread. */
importScripts('engine.js', 'ai.js');
onmessage = e => {
  const m = e.data || {};
  let out = null;
  try {
    const S = self.Engine.unpack(m.seed, m.st);
    if (S) out = m.kind === 'assign' ? self.AI.assignLv(S, m.pid, m.lv) : self.AI.planLv(S, m.lv);
  } catch (err) { out = null; }
  postMessage({ id: m.id, out });
};
