/* 采の角笛 — connection to the people viewing this page (room + user). */
(function (root) {
'use strict';
const Net = { room: null, user: null };
Net.ready = (async () => {
  try {
    if (!root.claude || typeof root.claude.use !== 'function') return false;
    const [room, user] = await Promise.all([root.claude.use('room'), root.claude.use('user')]);
    Net.room = room; Net.user = user;
    return !!room;
  } catch (e) { return false; }
})();
Net.code = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };
Net.validCode = c => typeof c === 'string' && /^[a-z0-9]{6}$/.test(c);
Net.profiles = async ids => {
  ids = ids.filter(Boolean);
  if (!Net.user || !ids.length) return {};
  try { return await Net.user.profiles(ids); } catch (e) { return {}; }
};
root.Net = Net;
})(window);
