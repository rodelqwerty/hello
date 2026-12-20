const express = require('express'), http = require('http'), { Server } = require('socket.io');
const app = express(), srv = http.createServer(app), io = new Server(srv);
const path = require('path');
app.use('/style.css', express.static(path.join(__dirname, 'style.css')));
app.use('/app.js', express.static(path.join(__dirname, 'app.js')));
app.use('/strips.js', express.static(path.join(__dirname, 'strips.js')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
// STUN by default. For strict NATs set ICE_SERVERS='[{"urls":"stun:..."},{"urls":"turn:...","username":"u","credential":"p"}]'
app.get('/ice', (q, r) => {
  let s = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  try { if (process.env.ICE_SERVERS) s = JSON.parse(process.env.ICE_SERVERS); } catch {}
  r.json(s);
});
const rooms = new Map(); // code -> [socketIds], max 2
const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const gen = () => { let c; do { c = Array.from({ length: 6 }, () => A[Math.random() * A.length | 0]).join(''); } while (rooms.has(c)); return c; };
function out(s) {
  const c = s.data && s.data.c; if (!c) return;
  s.leave(c); s.data.c = null;
  const r = rooms.get(c); if (!r) return;
  const i = r.indexOf(s.id); if (i > -1) r.splice(i, 1);
  if (!r.length) rooms.delete(c); else io.to(c).emit('partner-left');
}
io.on('connection', s => {
  s.data = {};
  s.on('create', (name, cb) => { const c = gen(); rooms.set(c, [s.id]); s.data = { c, name }; s.join(c); cb({ code: c }); });
  s.on('join', (code, name, cb) => {
    code = String(code || '').toUpperCase().trim();
    const r = rooms.get(code);
    if (!r) return cb({ error: 'Room not found. Check the code and try again.' });
    if (r.length >= 2) return cb({ error: 'This room already has two people.' });
    const host = io.sockets.sockets.get(r[0]);
    r.push(s.id); s.data = { c: code, name }; s.join(code);
    cb({ code, partner: host && host.data.name });
    s.to(code).emit('partner-joined', name);
  });
  s.on('signal', d => s.data.c && s.to(s.data.c).emit('signal', d));
  s.on('snap', d => s.data.c && io.to(s.data.c).emit('snap', d)); // both clients run the same countdown
  s.on('leave', () => out(s));
  s.on('disconnect', () => out(s));
});
const P = process.env.PORT || 3000;
srv.listen(P, () => console.log('Alondra photo booth running on http://localhost:' + P));
