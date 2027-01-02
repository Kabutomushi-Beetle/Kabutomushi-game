const SE = ['pick', 'swap', 'deal', 'shuffle', 'wipe', 'coin', 'coin1', 'drop', 'tick', 'pluck', 'mult', 'btn', 'back', 'ok', 'get', 'no', 'spawn', 'sink', 'eat', 'total', 'clear', 'boss', 'lose', 'end'];
const BGM = { title: 60.63, sea: 130.169 };
const raw = {}, bufs = {}; let cx, seG, bgG, lp, cur = null, want = null; const vol = { bgm: .5, se: .7 };
const GAIN = { pick: .6, tick: .5, mult: .7, coin: .9, wipe: .5, deal: .5, drop: 1.1, total: .8, clear: .9 };

export async function loadSE() { await Promise.all(SE.map(async n => { try { raw[n] = await (await fetch(`assets/audio/${n}.mp3`)).arrayBuffer(); } catch { } })); if (cx) decodeAll(); }
async function decodeAll() { for (const n in raw) if (!bufs[n]) { const r = raw[n]; delete raw[n]; try { bufs[n] = await cx.decodeAudioData(r); } catch { } } }
export function unlock() {
  if (cx) { if (cx.state === 'suspended') cx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; cx = new C();
  seG = cx.createGain(); seG.connect(cx.destination); lp = cx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; bgG = cx.createGain(); bgG.connect(lp); lp.connect(cx.destination); setVol(vol.bgm, vol.se);
  decodeAll(); if (want) bgm(want);
}
export function setVol(b, s) { vol.bgm = b; vol.se = s; if (cx) { bgG.gain.value = b * .55; seG.gain.value = s; } }
export function se(n, rate = 1, g = 1) { if (!cx || !bufs[n] || !vol.se) return; const s = cx.createBufferSource(), a = cx.createGain(); s.buffer = bufs[n]; s.playbackRate.value = rate; a.gain.value = g * (GAIN[n] || 1); s.connect(a); a.connect(seG); s.start(); }
export async function bgm(n) {
  want = n; if (!cx || cur?.n === n) return; const old = cur; cur = { n };
  const key = 'bgm_' + n; if (!bufs[key]) { try { bufs[key] = await cx.decodeAudioData(await (await fetch(`assets/audio/${key}.mp3`)).arrayBuffer()); } catch { return; } } if (want !== n) return;
  const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = bufs[key]; s.loop = true; s.loopEnd = Math.min(BGM[n], s.buffer.duration); s.connect(g); g.connect(bgG); g.gain.setValueAtTime(0, cx.currentTime); g.gain.linearRampToValueAtTime(1, cx.currentTime + .8); s.start(); cur = { n, s, g };
  if (old?.s) { old.g.gain.setTargetAtTime(0, cx.currentTime, .25); old.s.stop(cx.currentTime + 1.5); }
}
export const muffle = on => { if (cx) lp.frequency.setTargetAtTime(on ? 620 : 20000, cx.currentTime, .18); };
document.addEventListener('visibilitychange', () => { if (cx) document.hidden ? cx.suspend() : cx.resume(); });
