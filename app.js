const $ = id => document.getElementById(id);
const socket = window.io ? io() : { on() {}, emit() {} };

const FILTERS = {
  Original: { css: '', temperature: 0, tint: 0, fade: 0, grain: 0, vignette: 0 },
  'Dirty Flash': { css: 'brightness(1.14) contrast(1.22) saturate(1.16)', temperature: 7, tint: 0, grain: 8, vignette: 12, fade: 0 },
  'Y2K Digicam': { css: 'brightness(1.04) contrast(1.12) saturate(.88) hue-rotate(8deg)', temperature: -5, tint: 0, grain: 18, fade: 0, vignette: 0 },
  'Instagram Vintage': { css: 'brightness(1.06) contrast(.9) saturate(.84) sepia(.12)', temperature: 0, tint: 0, grain: 10, fade: 12, vignette: 0 },
  'Soft Girl': { css: 'brightness(1.1) contrast(.9) saturate(.93) sepia(.06)', temperature: 5, tint: 6, grain: 0, fade: 0, vignette: 0 },
  'Old Money': { css: 'brightness(1.03) contrast(.96) saturate(.8) sepia(.12)', temperature: 7, tint: 0, grain: 0, fade: 6, vignette: 0 },
  'Pinterest Aesthetic': { css: 'brightness(1.04) contrast(.96) saturate(.91)', temperature: 0, tint: 0, grain: 0, fade: 5, vignette: 0 },
  'Tumblr Vintage': { css: 'brightness(1.04) contrast(.84) saturate(.8) sepia(.1) hue-rotate(8deg)', temperature: 0, tint: 0, grain: 20, fade: 13, vignette: 0 },
  'VSCO Film': { css: 'brightness(1.02) contrast(.94) saturate(.88)', temperature: 2, tint: 0, grain: 9, fade: 5, vignette: 0 },
  'Kodak Portra': { css: 'brightness(1.05) contrast(.93) saturate(.91) sepia(.09)', temperature: 7, tint: 0, grain: 8, fade: 5, vignette: 0 },
  Fujifilm: { css: 'brightness(1.03) contrast(1.02) saturate(1.04) hue-rotate(-3deg)', temperature: -2, tint: 0, grain: 7, fade: 0, vignette: 0 },
  'Kodak Gold 200': { css: 'brightness(1.06) contrast(.95) saturate(1.12) sepia(.16)', temperature: 12, tint: 0, grain: 16, fade: 0, vignette: 0 },
  'Disposable Camera': { css: 'brightness(1.1) contrast(1.17) saturate(1.12)', temperature: 5, tint: 0, grain: 24, fade: 0, vignette: 16 },
  'Expired Film': { css: 'brightness(1.08) contrast(.83) saturate(.88) sepia(.2) hue-rotate(-8deg)', temperature: -5, tint: 9, grain: 24, fade: 17, vignette: 0 },
  Polaroid: { css: 'brightness(1.08) contrast(.88) saturate(.82) sepia(.12)', temperature: 5, tint: 0, grain: 8, fade: 14, vignette: 0 },
  'Cool Vintage': { css: 'brightness(1.04) contrast(.86) saturate(.78) hue-rotate(10deg)', temperature: -12, tint: 0, grain: 12, fade: 12, vignette: 0 },
  'Faded Cool Film': { css: 'brightness(1.06) contrast(.82) saturate(.72) hue-rotate(9deg)', temperature: -15, tint: 0, grain: 14, fade: 18, vignette: 0 },
  'Creamy Film': { css: 'brightness(1.06) contrast(.9) saturate(.82) sepia(.16)', temperature: 10, tint: 0, grain: 0, fade: 9, vignette: 0 }
};
const DEFAULT_ADJ = { brightness: 100, contrast: 100, saturation: 100, exposure: 0, temperature: 0, tint: 0, grain: 0, vignette: 0, blur: 0, fade: 0 };

const S = {
  pc: null, stream: null, host: false, code: '', name: '', facing: 'user', solo: false, homeMode: 'partner', captureRun: 0,
  filter: 'Original', template: 'filmWedding', shotCount: 3, shots: [], who: 'me', editorWho: 'me', printSize: '2x6',
  queued: [], ice: [], busy: false, remoteSet: false, stickers: [], selectedSticker: -1,
  texts: {}, font: 'default', assign: [], hits: [], cams: [], camIndex: 0, noCamera: false, stickerKind: 'heart',
  adjustments: Object.assign({}, DEFAULT_ADJ)
};

/* ---------- basics ---------- */
const toast = message => {
  const el = $('toast');
  el.textContent = message; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2800);
};
const show = id => {
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === id));
  document.body.classList.toggle('in-booth', id === 'booth');
  window.scrollTo(0, 0);
};
document.querySelectorAll('[data-go]').forEach(link => link.onclick = event => {
  event.preventDefault();
  if (S.code || S.solo) return toast('Leave your booth before navigating.');
  show(link.dataset.go);
});
document.querySelectorAll('[data-fs]').forEach(button => button.onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : $(button.dataset.fs).requestFullscreen());
const status = (text, state) => {
  $('sTxt').textContent = text;
  $('sDot').className = 'status-dot ' + (state || '');
  $('d2').className = 'rec-dot';
};
const fail = message => { $('errH').textContent = $('errJ').textContent = message; return false; };
const nameFrom = id => $(id).value.trim() || 'Guest';
const setMediaStatus = message => { $('permissionStatus').textContent = $('permissionStatusJ').textContent = message; };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const mirrorStyle = () => (S.facing === 'user' ? 'scaleX(-1)' : 'none');
const icon = (id, label) => `<svg class="ic"><use href="#${id}"/></svg><span>${label}</span>`;

/* ---------- camera ---------- */
function attachStream() {
  $('v1').srcObject = S.stream;
  $('v1').style.transform = mirrorStyle();
  $('permissionPreview').srcObject = $('permissionPreviewJ').srcObject = S.stream;
  $('permissionPreview').hidden = $('permissionPreviewJ').hidden = false;
  $('permissionPreview').style.transform = $('permissionPreviewJ').style.transform = mirrorStyle();
}
async function openStream() {
  const video = { facingMode: S.facing, width: { ideal: 1280 }, height: { ideal: 720 } };
  try { return await navigator.mediaDevices.getUserMedia({ video, audio: true }); }
  catch (error) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') throw error;
    return navigator.mediaDevices.getUserMedia({ video, audio: false });
  }
}
async function media() {
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setMediaStatus('Camera access needs a secure HTTPS connection.');
    return fail('Your browser blocks camera access on this address. Open Alondra over HTTPS (not a local IP address), or use Upload photos.');
  }
  if (S.stream && S.stream.getVideoTracks().some(t => t.readyState === 'live')) {
    attachStream();
    setMediaStatus('Camera is on. Start or join the booth when ready.');
    return true;
  }
  try {
    const previous = S.stream;
    S.stream = await openStream();
    if (previous) previous.getTracks().forEach(t => t.stop());
    S.noCamera = false;
    attachStream();
    setMediaStatus(S.stream.getAudioTracks().length ? 'Camera and microphone are on. Start or join the booth when ready.' : 'Camera is on (no microphone found).');
    refreshDemo();
    return true;
  } catch (error) {
    const message = error.name === 'NotAllowedError' ? 'Camera permission was blocked. Allow it in your browser settings, or use Upload photos.'
      : error.name === 'NotFoundError' ? 'No camera was found on this device. You can still use Upload photos.'
      : error.name === 'NotReadableError' ? 'The camera is busy in another app. Close it and try again, or use Upload photos.'
      : 'Could not start the camera: ' + error.message;
    setMediaStatus('Camera is off.');
    S.noCamera = true;
    return fail(message);
  }
}
$('enableMedia').onclick = $('enableMediaJ').onclick = async () => {
  $('errH').textContent = $('errJ').textContent = '';
  if (await media()) toast('Camera is ready on this device.');
};

function updateModeButtons() {
  document.querySelectorAll('[data-home-mode]').forEach(b => {
    const on = b.dataset.homeMode === S.homeMode;
    b.classList.toggle('selected', on); b.setAttribute('aria-pressed', String(on));
  });
  const label = S.homeMode === 'solo' ? 'Start solo booth' : 'Create room';
  $('createBtn').querySelector('span').textContent = label;
  $('navCreate').textContent = label;
}
document.querySelectorAll('[data-home-mode]').forEach(b => b.onclick = () => { S.homeMode = b.dataset.homeMode; updateModeButtons(); });
updateModeButtons();

function setSoloUI(solo) {
  document.body.classList.toggle('solo', solo);
  document.querySelector('#whoChoices [data-who="together"]').disabled = solo;
  document.querySelectorAll('#editorWho [data-who="partner"],#editorWho [data-who="together"]').forEach(b => b.disabled = solo);
  if (solo) { S.who = S.editorWho = 'me'; setWho('me', $('whoChoices')); setWho('me', $('editorWho')); }
}
async function enter(code, partner, solo) {
  S.code = code; S.solo = !!solo;
  $('rc').textContent = $('bigCode').textContent = code || 'SOLO';
  $('n1').textContent = S.name; $('n2').textContent = partner || 'Partner';
  setSoloUI(S.solo);
  $('stepLabel').textContent = 'Take your photos';
  $('editor').hidden = true; $('captureView').hidden = false;
  await populateCameras();
  renderProgress();
  show('booth');
  showNoCamera();
  updateCropGuides();
  status(S.solo ? 'Solo booth' : partner ? 'Connecting' : 'Waiting', S.solo ? 'connected' : '');
  $('o2').hidden = !!partner || S.solo;
  if (!S.solo) { S.ice = await (await fetch('/ice')).json(); makePC(); drainSignals(); }
}
function showNoCamera() {
  const o = $('o1');
  if (S.noCamera) {
    o.hidden = false;
    o.innerHTML = '<b>The camera is off or blocked</b><span>You can still finish your strip with photos from this device.</span><button class="btn primary" id="upFromOverlay" type="button">' + icon('i-upload', 'Upload photos') + '</button>';
    $('upFromOverlay').onclick = () => $('upInput').click();
  } else if (o.querySelector('#upFromOverlay')) { o.hidden = true; o.innerHTML = ''; }
}

$('createBtn').onclick = $('navCreate').onclick = async () => {
  if (S.code || S.solo) return;
  S.name = nameFrom('nameH'); $('errH').textContent = '';
  if (S.homeMode === 'solo') {
    await media();               /* a blocked camera is fine: Upload photos still works */
    $('errH').textContent = '';
    S.host = true; await enter('', '', true); return;
  }
  if (!(await media())) return;
  socket.emit('create', S.name, result => { S.host = true; enter(result.code); });
};
async function joinRoom(code, nameInput) {
  S.name = nameFrom(nameInput); code = code.trim().toUpperCase();
  $('errH').textContent = $('errJ').textContent = '';
  if (code.length !== 6) return fail('Enter the six-character room code.');
  if (!(await media())) return;
  socket.emit('join', code, S.name, result => {
    if (result.error) return fail(result.error);
    S.host = false; enter(result.code, result.partner, false);
  });
}
$('joinBtn').onclick = () => joinRoom($('codeJ').value, 'nameJ');
$('homeJoin').onclick = () => { S.homeMode = 'partner'; updateModeButtons(); joinRoom($('homeCode').value, 'nameH'); };

/* ---------- WebRTC ---------- */
function makePC() {
  if (S.pc) S.pc.close();
  S.remoteSet = false; S.queued = [];
  if (!S.stream) return;
  const pc = S.pc = new RTCPeerConnection({ iceServers: S.ice });
  S.stream.getTracks().forEach(t => pc.addTrack(t, S.stream));
  pc.ontrack = e => { $('v2').srcObject = e.streams[0]; };
  pc.onicecandidate = e => e.candidate && socket.emit('signal', { candidate: e.candidate });
  pc.onconnectionstatechange = () => {
    const state = pc.connectionState;
    if (state === 'connected') { status('Connected', 'connected'); $('o2').hidden = true; updateCropGuides(); }
    else if (state === 'disconnected') status('Reconnecting', '');
    else if (state === 'failed') { status('Connection lost', 'error'); if (S.host) offer(true); }
  };
}
async function offer(restart) {
  await S.pc.setLocalDescription(await S.pc.createOffer({ iceRestart: !!restart }));
  socket.emit('signal', { sdp: S.pc.localDescription });
}
socket.on('partner-joined', name => {
  $('n2').textContent = name; $('o2').hidden = true; status('Connecting', '');
  makePC(); if (S.host) offer();
  toast(name + ' joined the room.');
});
socket.on('partner-left', () => {
  $('v2').srcObject = null; $('o2').hidden = false; $('n2').textContent = 'Partner';
  status('Partner disconnected', 'error');
  $('o2').querySelector('b').textContent = 'Waiting for your partner to rejoin';
  S.host = true; makePC();
});
async function handleSignal(data) {
  const pc = S.pc;
  if (data.sdp) {
    await pc.setRemoteDescription(data.sdp); S.remoteSet = true;
    for (const c of S.queued) await pc.addIceCandidate(c).catch(() => {});
    S.queued = [];
    if (data.sdp.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); socket.emit('signal', { sdp: pc.localDescription }); }
  } else if (data.candidate) {
    if (S.remoteSet) pc.addIceCandidate(data.candidate).catch(() => {}); else S.queued.push(data.candidate);
  }
}
/* signals that arrive before our peer connection exists (the guest is still starting up) are kept, not dropped */
S.pending = [];
socket.on('signal', data => { if (S.pc) handleSignal(data); else S.pending.push(data); });
async function drainSignals() { while (S.pending.length && S.pc) await handleSignal(S.pending.shift()); }
socket.on('disconnect', () => { if (S.code) { status('Server connection lost', 'error'); toast('Connection lost. Leave and rejoin the room.'); } });

function leave() {
  S.captureRun++; S.busy = false;
  $('bSnap').disabled = false; $('count').innerHTML = '';
  socket.emit('leave');
  if (S.pc) S.pc.close();
  S.pc = null; S.pending = [];
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  S.stream = null; S.noCamera = false;
  $('v1').srcObject = $('v2').srcObject = $('permissionPreview').srcObject = $('permissionPreviewJ').srcObject = null;
  $('permissionPreview').hidden = $('permissionPreviewJ').hidden = true;
  setMediaStatus('Camera and microphone are off.');
  S.code = ''; S.solo = false; S.shots = []; S.stickers = []; S.selectedSticker = -1; S.assign = [];
  document.body.classList.remove('solo');
  $('editor').hidden = true; $('captureView').hidden = false;
  $('o1').hidden = true; $('o1').innerHTML = '';
  $('bCam').innerHTML = icon('i-video', 'Camera on'); $('bCam').classList.remove('selected');
  $('bMic').innerHTML = icon('i-mic', 'Mute mic'); $('bMic').classList.remove('selected');
  renderProgress();
  show('home');
  $('o2').querySelector('b').textContent = 'Waiting for your partner';
  refreshDemo();
}
$('leave').onclick = leave;
$('copy').onclick = () => navigator.clipboard.writeText(S.code).then(() => toast('Room code copied.'), () => toast('Room code: ' + S.code));

$('bCam').onclick = event => {
  const track = S.stream && S.stream.getVideoTracks()[0];
  if (!track) return toast('There is no camera on. Try Upload photos.');
  track.enabled = !track.enabled;
  const b = event.currentTarget;
  b.classList.toggle('selected', !track.enabled);
  b.innerHTML = track.enabled ? icon('i-video', 'Camera on') : icon('i-video-off', 'Camera off');
  $('o1').hidden = track.enabled;
  if (!track.enabled) $('o1').innerHTML = '<b>Camera is off</b>';
};
$('bMic').onclick = event => {
  const track = S.stream && S.stream.getAudioTracks()[0];
  if (!track) return toast('No microphone is available.');
  track.enabled = !track.enabled;
  const b = event.currentTarget;
  b.classList.toggle('selected', !track.enabled);
  b.innerHTML = track.enabled ? icon('i-mic', 'Mute mic') : icon('i-mic-off', 'Unmute mic');
};
async function populateCameras() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    S.cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  } catch (e) { S.cams = []; }
}
async function switchCamera() {
  if (!S.stream) return toast('Turn the camera on first.');
  await populateCameras();
  try {
    let video;
    if (S.cams.length > 1) {
      const current = S.stream.getVideoTracks()[0].getSettings().deviceId;
      const index = (Math.max(0, S.cams.findIndex(c => c.deviceId === current)) + 1) % S.cams.length;
      video = { deviceId: { exact: S.cams[index].deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } };
    } else {
      S.facing = S.facing === 'user' ? 'environment' : 'user';
      video = { facingMode: S.facing, width: { ideal: 1280 }, height: { ideal: 720 } };
    }
    const stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    const newTrack = stream.getVideoTracks()[0], oldTrack = S.stream.getVideoTracks()[0];
    const sender = S.pc && S.pc.getSenders().find(s => s.track && s.track.kind === 'video');
    if (sender) await sender.replaceTrack(newTrack);
    S.stream.removeTrack(oldTrack); oldTrack.stop(); S.stream.addTrack(newTrack);
    S.facing = newTrack.getSettings().facingMode || (S.cams.length > 1 ? 'user' : S.facing);
    attachStream();
  } catch (error) { toast('Could not switch camera: ' + error.message); }
}
$('bSw').onclick = switchCamera;

/* ---------- looks and adjustments ---------- */
$('editorChips').innerHTML = Object.keys(FILTERS).map((n, i) => `<button class="chip${i ? '' : ' active'}" type="button" aria-pressed="${!i}">${n}</button>`).join('');
$('cameraLook').innerHTML = Object.keys(FILTERS).map(n => `<option value="${n}">${n}</option>`).join('');
function selectFilter(name) {
  if (!FILTERS[name]) return;
  S.filter = name; $('cameraLook').value = name;
  document.querySelectorAll('.chip').forEach(b => { const on = b.textContent === name; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
  applyFilter(); draw(true);
}
$('editorChips').onclick = e => { if (e.target.classList.contains('chip')) selectFilter(e.target.textContent); };
$('cameraLook').onchange = () => selectFilter($('cameraLook').value);
function cssFilter(scale) {
  const a = S.adjustments, look = FILTERS[S.filter];
  const brightness = a.brightness / 100 * Math.pow(2, a.exposure / 50);
  return `${look.css} brightness(${brightness}) contrast(${a.contrast / 100}) saturate(${a.saturation / 100})` + (a.blur ? ` blur(${a.blur / 2 * scale / 3}px)` : '');
}
function applyFilter() { $('v1').style.filter = $('v2').style.filter = cssFilter(3); }
function env() { return { adj: S.adjustments, look: FILTERS[S.filter] }; }

/* ---------- toolbar: count, who ---------- */
function updateCountLabels() {
  $('snapCountLabel').textContent = `${S.shotCount} ${S.shotCount === 1 ? 'photo' : 'photos'}`;
  updateCropGuides(); renderProgress();
}
function pressCount() {
  document.querySelectorAll('[data-count]').forEach(b => {
    const on = Number(b.dataset.count) === S.shotCount;
    b.classList.toggle('selected', on); b.setAttribute('aria-pressed', String(on));
  });
}
document.querySelectorAll('[data-count]').forEach(b => b.onclick = () => { S.shotCount = Number(b.dataset.count); pressCount(); updateCountLabels(); });
function setWho(who, container) {
  container.querySelectorAll('[data-who]').forEach(b => {
    const on = b.dataset.who === who;
    b.classList.toggle('selected', on); b.setAttribute('aria-pressed', String(on));
  });
}
document.querySelectorAll('#whoChoices [data-who]').forEach(b => b.onclick = () => {
  if (b.disabled) return;
  S.who = b.dataset.who; setWho(S.who, $('whoChoices')); updateCropGuides();
});
document.querySelectorAll('#editorWho [data-who]').forEach(b => b.onclick = () => {
  if (b.disabled) return;
  S.editorWho = S.who = b.dataset.who;
  setWho(S.editorWho, $('editorWho')); setWho(S.who === 'partner' ? 'me' : S.who, $('whoChoices'));
  renderProgress(); draw(true);
});

/* ---------- capture ---------- */
function normalizeWho(who, isHost) {
  if (who === 'together') return 'together';
  return who === 'me' ? (isHost ? 'host' : 'guest') : (isHost ? 'guest' : 'host');
}
function editorWhoForCapture(who) {
  if (who === 'together') return 'together';
  return who === (S.host ? 'host' : 'guest') ? 'me' : 'partner';
}
async function runCapture({ timer, n, filter, who }) {
  if (S.busy) return;
  if (!S.stream && !S.noCamera) return;
  if (S.noCamera) { toast('The camera is off. Use Upload photos.'); return; }
  S.busy = true;
  const run = ++S.captureRun;
  $('bSnap').disabled = true;
  S.filter = FILTERS[filter] ? filter : 'Original';
  $('cameraLook').value = S.filter;
  S.shotCount = Math.min(6, Math.max(1, Number(n) || 1)); pressCount();
  S.editorWho = S.who = editorWhoForCapture(who);
  setWho(S.who, $('editorWho')); setWho(S.who === 'partner' ? 'me' : S.who, $('whoChoices'));
  updateCountLabels();
  $('editor').hidden = true; $('captureView').hidden = false;
  S.shots = []; S.stickers = []; S.selectedSticker = -1; S.assign = [];
  renderProgress();
  const countdown = Math.min(30, Math.max(0, Number(timer) || 0));
  for (let i = 0; i < S.shotCount; i++) {
    for (let s = countdown; s > 0; s--) {
      $('count').innerHTML = `<span>${s}</span>`;
      await sleep(1000);
      if (run !== S.captureRun) return;
    }
    if (run !== S.captureRun) return;
    $('count').innerHTML = '';
    $('flash').classList.add('on');
    S.shots.push(capture());
    renderProgress();
    await sleep(90);
    $('flash').classList.remove('on');
    if (i < S.shotCount - 1) {
      $('count').innerHTML = '<span class="next-pose">Next pose</span>';
      await sleep(1200);
      if (run !== S.captureRun) return;
    }
  }
  $('count').innerHTML = '';
  S.busy = false; $('bSnap').disabled = false;
  openEditor();
}
function startCapture() {
  if (S.busy) return;
  if (S.noCamera || !S.stream) { toast('The camera is off. Use Upload photos.'); return; }
  if (!S.solo && S.who !== 'me' && $('v2').readyState < 2) return toast('Wait until your partner\u2019s camera is connected, or choose Just me.');
  const request = { timer: Number($('timer').value), n: S.shotCount, filter: S.filter, who: normalizeWho(S.who, S.host) };
  if (S.solo) runCapture(request); else socket.emit('snap', request);
}
$('bSnap').onclick = startCapture;
socket.on('snap', runCapture);

function frameFrom(video, mirror) {
  const canvas = document.createElement('canvas');
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const k = Math.min(1, 1280 / Math.max(vw, vh));
  canvas.width = Math.round(vw * k); canvas.height = Math.round(vh * k);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#272333'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (video.videoWidth) {
    if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  }
  canvas.focus = { x: .5, y: .45 };
  findFace(canvas);
  return canvas;
}
function capture() {
  const local = frameFrom($('v1'), S.facing === 'user');
  if (S.solo) return { host: local, guest: null };
  const remote = frameFrom($('v2'), false);
  return S.host ? { host: local, guest: remote } : { host: remote, guest: local };
}
/* centre the crop on the face when the browser can find one (Shape Detection API); otherwise keep the default framing */
async function findFace(canvas) {
  if (!('FaceDetector' in window)) return;
  try {
    const faces = await new FaceDetector({ fastMode: true, maxDetectedFaces: 3 }).detect(canvas);
    if (!faces.length) return;
    const b = faces.sort((a, c) => c.boundingBox.width - a.boundingBox.width)[0].boundingBox;
    canvas.focus = { x: (b.x + b.width / 2) / canvas.width, y: Math.min(1, (b.y + b.height / 2) / canvas.height + .04) };
    draw(true);
  } catch (e) { /* detector unavailable: keep default */ }
}

/* upload fallback: works with no camera at all */
$('bUp').onclick = () => $('upInput').click();
$('upInput').onchange = async event => {
  const files = Array.from(event.target.files || []).filter(f => f.type.startsWith('image/')).slice(0, 6);
  event.target.value = '';
  if (!files.length) return;
  const canvases = [];
  for (const file of files) {
    try { canvases.push(await fileToCanvas(file)); } catch (e) { toast('One photo could not be opened.'); }
  }
  if (!canvases.length) return;
  S.captureRun++; S.busy = false; $('bSnap').disabled = false;
  S.who = S.editorWho = 'me'; setWho('me', $('editorWho')); setWho('me', $('whoChoices'));
  S.host = S.host || S.solo;
  S.shots = canvases.map(c => ({ host: c, guest: null }));
  S.shotCount = S.shots.length; S.stickers = []; S.selectedSticker = -1; S.assign = [];
  renderProgress(); openEditor();
  if (files.length < S.templateSlots()) toast('Fewer photos than frames: photos will repeat. Tap a frame to swap.');
};
S.templateSlots = () => Strips.byId(S.template).n;
function fileToCanvas(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.focus = { x: .5, y: .42 }; URL.revokeObjectURL(url); findFace(c); resolve(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

function openEditor() {
  $('captureView').hidden = true; $('editor').hidden = false;
  $('stepLabel').textContent = 'Make it your own';
  renderFields(); selectTab('templatesTab');
  draw(true);
  window.scrollTo(0, 0);
}
$('retake').onclick = () => {
  $('editor').hidden = true; $('captureView').hidden = false;
  $('stepLabel').textContent = 'Take your photos';
  showNoCamera(); updateCropGuides(); window.scrollTo(0, 0);
};

/* ---------- sources, text, drawing ---------- */
function sourceFor(shot, who) {
  const me = S.host ? shot.host : shot.guest, other = S.host ? shot.guest : shot.host;
  if (who === 'together' && shot.guest && shot.host) return [shot.host, shot.guest];
  if (who === 'partner') return [other || me || shot.host];
  return [me || shot.host || shot.guest];
}
function shotIndexFor(slot) {
  const n = S.shots.length;
  return n ? (S.assign[slot] != null ? S.assign[slot] % n : slot % n) : -1;
}
function sourcesFor(slot) {
  const i = shotIndexFor(slot);
  return i < 0 ? [] : sourceFor(S.shots[i], S.editorWho);
}
function textVal(tid, id) {
  const edited = S.texts[tid];
  if (edited && id in edited) return edited[id];
  const field = Strips.byId(tid).fields.find(f => f.id === id);
  return field ? field.def : '';
}
function renderOpts(scale, copies, extra) {
  return Object.assign({ tid: S.template, scale, copies, sourcesFor, val: textVal, font: S.font, css: cssFilter, env: env(),
    stickers: S.stickers, selected: S.selectedSticker }, extra || {});
}

let raf = 0, thumbTimer = 0;
function draw(thumbsToo) {
  if (!S.shots.length) return;
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; paintPreview(); });
  if (thumbsToo) { clearTimeout(thumbTimer); thumbTimer = setTimeout(paintThumbs, 120); }
}
function paintPreview() {
  const copies = S.printSize === '4x6' ? 2 : 1, scale = 3, canvas = $('result');
  if (canvas.width !== 200 * scale * copies) { canvas.width = 200 * scale * copies; canvas.height = 600 * scale; }
  canvas.style.aspectRatio = `${copies * 200} / 600`;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  S.hits = [];
  Strips.render(ctx, renderOpts(scale, copies, { hits: S.hits }));
  $('printIndicator').textContent = copies === 2 ? '4 x 6 in, 2 strips' : '2 x 6 in strip';
  const who = S.editorWho === 'me' ? 'Just me' : S.editorWho === 'partner' ? 'Partner' : 'Together';
  $('previewMeta').textContent = `Live preview, ${S.shots.length} ${S.shots.length === 1 ? 'photo' : 'photos'}, ${who}`;
}
function renderTemplateCards() {
  $('templateGrid').innerHTML = Strips.TEMPLATES.map(t =>
    `<button class="template-card${t.id === S.template ? ' selected' : ''}" type="button" data-template="${t.id}" aria-pressed="${t.id === S.template}"><canvas width="168" height="504" aria-hidden="true"></canvas><span class="template-name">${t.name}</span></button>`).join('');
}
function paintThumbs() {
  if (!S.shots.length) return;
  document.querySelectorAll('.template-card').forEach(card => {
    const canvas = card.querySelector('canvas'), ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    Strips.render(ctx, renderOpts(canvas.width / 200, 1, { tid: card.dataset.template, thumb: true, stickers: [] }));
  });
}
renderTemplateCards();
$('templateGrid').onclick = event => {
  const card = event.target.closest('[data-template]');
  if (!card) return;
  S.template = card.dataset.template; S.assign = [];
  document.querySelectorAll('.template-card').forEach(b => { const on = b === card; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', String(on)); });
  renderFields(); draw(false); updateCropGuides();
};

/* ---------- tabs ---------- */
function selectTab(id) {
  document.querySelectorAll('.editor-tab').forEach(b => { const on = b.dataset.tab === id; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
  document.querySelectorAll('.editor-panel').forEach(p => { const on = p.id === id; p.hidden = !on; p.classList.toggle('active', on); });
}
document.querySelectorAll('.editor-tab').forEach(b => b.onclick = () => selectTab(b.dataset.tab));

/* ---------- text fields ---------- */
function renderFields() {
  const T = Strips.byId(S.template);
  $('detailsTitle').textContent = `Text on "${T.name}"`;
  const list = $('fieldList'); list.replaceChildren();
  T.fields.forEach(field => {
    const label = document.createElement('label'); label.className = 'field'; label.textContent = field.label;
    const input = document.createElement(field.multi ? 'textarea' : 'input');
    input.id = 'fld-' + field.id; input.value = textVal(T.id, field.id); input.maxLength = 120; input.spellcheck = false;
    input.addEventListener('input', () => {
      (S.texts[T.id] = S.texts[T.id] || {})[field.id] = input.value;
      draw(false); clearTimeout(thumbTimer); thumbTimer = setTimeout(paintThumbs, 250);
    });
    label.append(input); list.append(label);
  });
}
$('fontStyle').onchange = () => { S.font = $('fontStyle').value; draw(true); };
$('resetText').onclick = () => { delete S.texts[S.template]; renderFields(); draw(true); };

/* ---------- film sliders ---------- */
document.querySelectorAll('[data-adjust]').forEach(input => input.addEventListener('input', () => {
  S.adjustments[input.id] = Number(input.value);
  $(`${input.id}Out`).textContent = ['brightness', 'contrast', 'saturation'].includes(input.id) ? `${input.value}%` : input.value;
  applyFilter(); draw(true);
}));
$('resetFilm').onclick = () => {
  S.adjustments = Object.assign({}, DEFAULT_ADJ);
  document.querySelectorAll('[data-adjust]').forEach(i => { i.value = S.adjustments[i.id]; i.dispatchEvent(new Event('input')); });
};
$('printSize').onchange = () => { S.printSize = $('printSize').value; draw(false); };

/* ---------- stickers ---------- */
$('stickerKinds').innerHTML = Strips.STICKER_KINDS.map((k, i) => `<button class="sticker-kind${i ? '' : ' active'}" type="button" data-kind="${k}" aria-label="${k} sticker" aria-pressed="${!i}"><canvas width="64" height="64"></canvas></button>`).join('');
document.querySelectorAll('.sticker-kind').forEach(b => {
  Strips.drawKind(b.querySelector('canvas').getContext('2d'), b.dataset.kind, '#ff4f9a', 52, 32, 32);
  b.onclick = () => {
    S.stickerKind = b.dataset.kind;
    document.querySelectorAll('.sticker-kind').forEach(x => { const on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-pressed', String(on)); });
  };
});
function addSticker(kind, img) {
  S.stickers.push({ kind, img: img || null, color: $('stickerColor').value, x: .5, y: .5, size: Number($('stickerSize').value), rot: Number($('stickerRotate').value) });
  S.selectedSticker = S.stickers.length - 1; draw(false);
}
$('addSticker').onclick = () => { if (!S.shots.length) return; addSticker(S.stickerKind); };
$('stickerUpload').onchange = event => {
  const file = event.target.files[0]; event.target.value = '';
  if (!file) return;
  if (!['image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) return toast('Choose a PNG or WebP under 5 MB.');
  const img = new Image();
  img.onload = () => addSticker('', img);
  img.onerror = () => toast('That sticker could not be opened.');
  img.src = URL.createObjectURL(file);
};
function syncSticker() {
  $('stickerSizeOut').textContent = $('stickerSize').value; $('stickerRotOut').textContent = $('stickerRotate').value;
  const s = S.stickers[S.selectedSticker];
  if (!s) return;
  s.size = Number($('stickerSize').value); s.rot = Number($('stickerRotate').value); s.color = $('stickerColor').value; draw(false);
}
['stickerSize', 'stickerRotate', 'stickerColor'].forEach(id => $(id).addEventListener('input', syncSticker));
$('deleteSticker').onclick = () => {
  if (S.selectedSticker < 0) return toast('Select a sticker on the preview first.');
  S.stickers.splice(S.selectedSticker, 1); S.selectedSticker = -1; draw(false);
};

/* ---------- pointer interaction on the preview ---------- */
const canvasEl = $('result');
let drag = null;
function toDesign(event) {
  const b = canvasEl.getBoundingClientRect(), copies = S.printSize === '4x6' ? 2 : 1;
  const ar = canvasEl.width / canvasEl.height;
  /* the canvas is letterboxed by object-fit: contain, so map from the drawn area */
  let w = b.width, h = b.height, ox = 0, oy = 0;
  if (w / h > ar) { w = h * ar; ox = (b.width - w) / 2; } else { h = w / ar; oy = (b.height - h) / 2; }
  const x = (event.clientX - b.left - ox) / w * 200 * copies, y = (event.clientY - b.top - oy) / h * 600;
  return { x: ((x % 200) + 200) % 200, y, unit: w / (200 * copies) };
}
canvasEl.addEventListener('pointerdown', event => {
  if (!S.shots.length) return;
  const p = toDesign(event);
  for (let i = S.stickers.length - 1; i >= 0; i--) {
    const st = S.stickers[i], r = Math.max(8, st.size * .6);
    if (Math.abs(p.x - st.x * 200) <= r && Math.abs(p.y - st.y * 600) <= r) {
      S.selectedSticker = i; $('stickerSize').value = st.size; $('stickerRotate').value = st.rot; syncSticker();
      drag = { type: 'sticker', i, id: event.pointerId }; canvasEl.setPointerCapture(event.pointerId); canvasEl.classList.add('dragging'); draw(false); return;
    }
  }
  const hadSel = S.selectedSticker >= 0; S.selectedSticker = -1;
  const slots = Strips.layoutOf(Strips.byId(S.template)).slots;
  const si = slots.findIndex(r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  if (si >= 0) {
    const r = slots[si], srcs = sourcesFor(si), piece = srcs.length > 1 && p.x > r.x + r.w / 2 ? 1 : 0;
    drag = { type: 'crop', si, piece, src: srcs[piece], r, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: 0, id: event.pointerId, unit: p.unit, pieces: srcs.length };
    canvasEl.setPointerCapture(event.pointerId); canvasEl.classList.add('dragging');
  }
  if (hadSel) draw(false);
});
canvasEl.addEventListener('pointermove', event => {
  if (!drag) return;
  if (drag.type === 'sticker') {
    const p = toDesign(event), st = S.stickers[drag.i];
    if (st) { st.x = Math.min(1, Math.max(0, p.x / 200)); st.y = Math.min(1, Math.max(0, p.y / 600)); draw(false); }
    return;
  }
  const dx = event.clientX - drag.lastX, dy = event.clientY - drag.lastY;
  drag.lastX = event.clientX; drag.lastY = event.clientY;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  const src = drag.src; if (!src) return;
  const pw = drag.r.w / drag.pieces, cr = Strips.coverRect(src, pw, drag.r.h);
  const f = src.focus || { x: .5, y: .45 };
  src.focus = { x: Math.min(1, Math.max(0, f.x - dx / drag.unit / cr.s / src.width)), y: Math.min(1, Math.max(0, f.y - dy / drag.unit / cr.s / src.height)) };
  draw(false);
});
function endDrag() {
  if (!drag) return;
  if (drag.type === 'crop' && drag.moved < 6 && S.shots.length > 1) {
    /* a tap swaps this frame to the next shot */
    S.assign[drag.si] = (shotIndexFor(drag.si) + 1) % S.shots.length;
    toast(`Frame ${drag.si + 1} now shows shot ${S.assign[drag.si] + 1}.`);
  }
  drag = null; canvasEl.classList.remove('dragging'); draw(true);
}
canvasEl.addEventListener('pointerup', endDrag);
canvasEl.addEventListener('pointercancel', endDrag);
canvasEl.addEventListener('dblclick', event => {
  const p = toDesign(event);
  const hit = S.hits.slice().reverse().find(h => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h);
  if (!hit) return;
  selectTab('detailsTab');
  const input = $('fld-' + hit.id);
  if (input) { input.focus(); input.select(); input.scrollIntoView({ block: 'nearest' }); }
});

/* ---------- export ---------- */
function exportImage(type, ext) {
  if (!S.shots.length) return;
  const copies = S.printSize === '4x6' ? 2 : 1, scale = 6;
  const canvas = document.createElement('canvas');
  canvas.width = 200 * scale * copies; canvas.height = 600 * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  Strips.render(ctx, renderOpts(scale, copies, { noHandles: true, selected: -1 }));
  canvas.toBlob(blob => {
    if (!blob) return toast('Could not export this image.');
    const link = document.createElement('a'), url = URL.createObjectURL(blob);
    link.href = url; link.download = `alondra-${S.template}-${canvas.width}x${canvas.height}.${ext}`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast(`Saved ${ext.toUpperCase()} at ${canvas.width} x ${canvas.height} px.`);
  }, type, .95);
}
$('dlPng').onclick = () => exportImage('image/png', 'png');
$('dlJpg').onclick = () => exportImage('image/jpeg', 'jpg');

/* ---------- shot row and crop guides ---------- */
function renderProgress() {
  const holder = $('shotProgress'); holder.replaceChildren();
  for (let i = 0; i < S.shotCount; i++) {
    const frame = document.createElement('div'); frame.className = 'progress-shot' + (S.shots[i] ? ' complete' : '');
    const label = document.createElement('span'); label.textContent = String(i + 1).padStart(2, '0');
    if (S.shots[i]) {
      const c = document.createElement('canvas'); c.width = 144; c.height = 108;
      const src = sourceFor(S.shots[i], S.editorWho)[0], ctx = c.getContext('2d');
      const k = Math.max(c.width / src.width, c.height / src.height);
      ctx.drawImage(src, (src.width - c.width / k) / 2, (src.height - c.height / k) / 2, c.width / k, c.height / k, 0, 0, c.width, c.height);
      frame.append(c);
    }
    frame.append(label); holder.append(frame);
  }
  const done = Math.min(S.shots.length, S.shotCount);
  $('progressText').textContent = `${done} of ${S.shotCount} ${S.shotCount === 1 ? 'shot' : 'shots'} taken. Each shot is cropped to the strip frame as you take it.`;
}
function updateCropGuides() {
  const together = S.who === 'together';
  const aspect = Strips.slotAspect(S.template) / (together ? 2 : 1);
  [['t1', 'g1', 'v1'], ['t2', 'g2', 'v2']].forEach(([tileId, guideId, videoId]) => {
    const tile = $(tileId), guide = $(guideId), video = $(videoId), b = tile.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const s = Math.max(b.width / vw, b.height / vh), fw = vw * s, fh = vh * s, ox = (b.width - fw) / 2, oy = (b.height - fh) / 2;
    /* largest crop of the frame at the slot's aspect ratio, clipped to what is visible in the pane */
    let cw = fw, ch = fw / aspect;
    if (ch > fh) { ch = fh; cw = fh * aspect; }
    cw = Math.min(cw, b.width); ch = Math.min(ch, b.height);
    const w = Math.min(cw, ch * aspect), h = w / aspect;
    guide.style.width = w + 'px'; guide.style.height = h + 'px';
    guide.style.left = (b.width - w) / 2 + 'px'; guide.style.top = (b.height - h) / 2 + 'px';
    $(tileId === 't1' ? 'cameraInfo1' : 'cameraInfo2').textContent = `${vw} x ${vh}, ${S.filter}`;
  });
}
window.addEventListener('resize', updateCropGuides);
['v1', 'v2'].forEach(id => { $(id).addEventListener('loadedmetadata', updateCropGuides); $(id).addEventListener('resize', updateCropGuides); });

/* ---------- landing demo strips: your own camera frame once the camera is on ---------- */
const people = [0, 1, 2, 3].map(i => Strips.samplePerson(i));
function demoSource(i) {
  const v = $('permissionPreview');
  if (S.stream && v.videoWidth && i === 0) { try { return frameFrom(v, S.facing === 'user'); } catch (e) { /* fall through */ } }
  return people[i % people.length];
}
function paintDemo(canvas, tid, offset, live) {
  const ctx = canvas.getContext('2d');
  const srcs = [0, 1, 2, 3].map(i => (live && i === 0 ? demoSource(0) : people[(i + offset) % 4]));
  Strips.render(ctx, { tid, scale: canvas.width / 200, copies: 1, sourcesFor: i => [srcs[i % 4]], val: (t, id) => (Strips.byId(t).fields.find(f => f.id === id) || {}).def, font: 'default',
    css: () => '', env: { adj: DEFAULT_ADJ, look: FILTERS.Original }, stickers: [], thumb: true });
}
function refreshDemo() {
  const live = !!(S.stream && $('permissionPreview').videoWidth);
  paintDemo($('demoA'), 'filmWedding', 1, false);
  paintDemo($('demoB'), 'gingham', 0, live);
}
refreshDemo();
$('permissionPreview').addEventListener('loadeddata', () => setTimeout(refreshDemo, 400));

/* ---------- init ---------- */
selectFilter('Original');
updateCountLabels();
