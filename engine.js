// Animation-styles engine: one 5-second scene (yellow aluminium kettle pours barley tea), redrawn in many 2D styles.
// Everything is drawn in code on a canvas. Virtual space: 800 x 1000. render(canvas, styleId, t) with t in [0,5).
(function () {
  const VW = 800, VH = 1000, DUR = 5;
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  // deterministic noise
  function rnd(seed) { let s = Math.sin(seed * 12.9898) * 43758.5453; return s - Math.floor(s); }

  // ---------- geometry ----------
  function bez(p0, p1, p2, p3, n) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0], u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]); } return o; }
  function ellipse(cx, cy, rx, ry, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; }
  // kettle in local coords, origin = spout tip
  const K = (() => {
    const bodyTop = ellipse(250, 150, 140, 115, Math.PI, 2 * Math.PI, 28); // upper dome
    const body = [...bodyTop, [390, 150], ...bez([390, 150], [392, 220], [370, 250], [330, 255], 8).slice(1), [170, 255], ...bez([170, 255], [130, 250], [108, 220], [110, 150], 8).slice(1)];
    const lid = [...ellipse(250, 52, 62, 26, Math.PI, 2 * Math.PI, 16), [312, 52], [188, 52]];
    const knob = ellipse(250, 22, 14, 12, 0, 2 * Math.PI, 14);
    const spout = [[0, -6], ...bez([0, -6], [40, 0], [80, 40], [128, 110], 10).slice(1), [150, 168], ...bez([150, 168], [100, 120], [52, 40], [-2, 10], 10).slice(1)];
    const handle = [...bez([386, 105], [470, 95], [480, 210], [380, 228], 14)];
    const rim = [[150, 66], [350, 66]];
    const sc=p=>p.map(([x,y])=>[x*0.82,y*0.82]); return { body:sc(body), lid:sc(lid), knob:sc(knob), spout:sc(spout), handle:sc(handle), rim:sc(rim) };
  })();
  const CUP = { cx: 318, by: 842, ty: 575, tw: 150, bw: 112 };
  function cupPts() { const c = CUP; return [[c.cx - c.tw, c.ty], [c.cx + c.tw, c.ty], [c.cx + c.bw, c.by], [c.cx - c.bw, c.by]]; }
  function cupHandle() { return ellipse(CUP.cx - CUP.tw + 14, 705, 62, 70, Math.PI * 0.5, Math.PI * 1.5, 18).map(p => [p[0] - 10, p[1]]); }
  function xf(pts, tx, ty, th) { const c = Math.cos(th), s = Math.sin(th); return pts.map(([x, y]) => [tx + x * c - y * s, ty + x * s + y * c]); }

  function sceneAt(t) {
    // kettle tip position + tilt
    const tiltIn = ease(cl(t / 1.0, 0, 1)), tiltOut = ease(cl((t - 3.7) / 0.8, 0, 1));
    const k = tiltIn * (1 - tiltOut);
    const th = -0.62 * k;
    const tx = 405 - 50 * k, ty = 300 + 130 * k;
    const pour = cl((t - 0.95) / 0.15, 0, 1) * (1 - cl((t - 3.75) / 0.2, 0, 1));
    const fill = ease(cl((t - 1.15) / 2.7, 0, 1)) * 0.78;
    const c = CUP; const ly = c.by - (c.by - c.ty) * fill;
    const kettle = {};
    for (const key of Object.keys(K)) kettle[key] = xf(K[key], tx, ty, th);
    const tip = kettle.spout[0];
    // stream
    let stream = null;
    const endT = 3.75;
    if (t > 0.95 && t < endT + 0.45) {
      let y0 = tip[1] + 4, y1 = ly;
      if (t > endT) { const d = (t - endT) / 0.45; y0 = tip[1] + 4 + (ly - tip[1]) * ease(d); }
      const pts = []; const n = 24;
      for (let i = 0; i <= n; i++) { const u = i / n; const y = y0 + (y1 - y0) * u; const x = tip[0] - 4 - 30 * u * u + Math.sin(t * 18 + u * 7) * 3 * u; pts.push([x, y]); }
      stream = { pts, w: 13 * Math.max(0.35, pour) };
    }
    // liquid shape inside cup
    const frac = (y) => (y - c.ty) / (c.by - c.ty);
    const hw = (y) => c.tw + (c.bw - c.tw) * frac(y);
    const liquid = fill > 0.005 ? [[c.cx - hw(ly) + 6, ly], [c.cx + hw(ly) - 6, ly], [c.cx + c.bw - 6, c.by - 6], [c.cx - c.bw + 6, c.by - 6]] : null;
    // splash ripple
    const ripple = stream && t < endT ? { x: stream.pts[stream.pts.length - 1][0], y: ly, r: 16 + 6 * Math.sin(t * 20) } : null;
    // steam
    const steam = [];
    const sa = cl((t - 2.6) / 0.8, 0, 1);
    if (sa > 0) for (let j = 0; j < 3; j++) {
      const x0 = c.cx - 60 + j * 60, pts = [];
      const rise = ((t - 2.6) * 60 + j * 25) % 140;
      for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push([x0 + Math.sin(u * 6 + t * 3 + j) * 14, c.ty - 30 - rise * 0.3 - u * 150]); }
      steam.push({ pts, a: sa * (0.85 - 0.15 * j) });
    }
    return { t, kettle, cup: cupPts(), cupHandle: cupHandle(), liquid, ly, stream, ripple, steam, ground: [[40, 840], [760, 840]], pour, fill };
  }

  // ---------- drawing helpers ----------
  function path(ctx, pts, closed) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (closed) ctx.closePath(); }
  function smooth(ctx, pts, closed) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); if (closed) ctx.closePath(); }
  function jitter(pts, amt, seed) { return pts.map((p, i) => [p[0] + (rnd(seed + i * 1.7) - 0.5) * amt, p[1] + (rnd(seed + i * 3.1 + 9) - 0.5) * amt]); }
  function resample(pts, closed, step) { const src = closed ? [...pts, pts[0]] : pts; const out = []; for (let i = 0; i < src.length - 1; i++) { const [x0, y0] = src[i], [x1, y1] = src[i + 1]; const d = Math.hypot(x1 - x0, y1 - y0); const n = Math.max(1, Math.round(d / step)); for (let k = 0; k < n; k++) out.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); } out.push(src[src.length - 1]); return out; }
  function plen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  function partial(pts, f) { if (f >= 1) return pts; const L = plen(pts) * f; const out = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + d >= L) { const u = (L - acc) / d; out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]); return out; } acc += d; out.push(pts[i]); } return out; }
  function hatch(ctx, pts, ang, gap, color, lw) { ctx.save(); path(ctx, pts, true); ctx.clip(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); const c = Math.cos(ang), s = Math.sin(ang); for (let d = -1400; d < 1400; d += gap) { ctx.moveTo(400 + c * d - s * 1400, 500 + s * d + c * 1400); ctx.lineTo(400 + c * d + s * 1400, 500 + s * d - c * 1400); } ctx.stroke(); ctx.restore(); }
  function grain(ctx, amt, seed) { const W = ctx.canvas.width, H = ctx.canvas.height; const img = ctx.getImageData(0, 0, W, H); const d = img.data; let s = seed * 9301 + 49297; for (let i = 0; i < d.length; i += 4) { s = (s * 9301 + 49297) % 233280; const n = (s / 233280 - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; } ctx.putImageData(img, 0, 0); }
  function vignette(ctx, a) { const g = ctx.createRadialGradient(400, 500, 250, 400, 500, 720); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }

  // generic object painter
  function paint(ctx, S, o) {
    const sw = o.lw || 6, sc = o.stroke;
    const shape = (pts, closed, fill, key) => {
      let p = pts;
      if (o.jit) p = jitter(resample(pts, closed, 14), o.jit, (o.seed || 1) + key * 31); else if (o.smooth) p = resample(pts, closed, 8);
      if (fill) { o.smooth ? smooth(ctx, p, closed) : path(ctx, p, closed); ctx.fillStyle = fill; ctx.fill(); }
      if (o.hatchFn && fill) o.hatchFn(p, key);
      if (sc) { const passes = o.passes || 1; for (let k = 0; k < passes; k++) { let q = p; if (passes > 1) q = jitter(resample(pts, closed, 12), o.jit2 || 4, k * 77 + key * 13); if (o.drawProg != null) q = partial(closed ? [...q, q[0]] : q, o.drawProg[key] ?? 1); if (q.length < 2) continue; o.smooth ? smooth(ctx, q, false) : path(ctx, q, false); ctx.strokeStyle = sc; ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); } }
    };
    const f = o.fills || {};
    if (o.ground !== false && o.groundColor) { ctx.fillStyle = o.groundColor; ctx.fillRect(0, 840, VW, 160); }
    if (o.groundLine) { ctx.strokeStyle = o.groundLine; ctx.lineWidth = sw * 0.8; path(ctx, o.jit ? jitter(resample(S.ground, false, 20), o.jit, 5) : S.ground, false); ctx.stroke(); }
    // cup handle
    ctx.save(); if (f.cup && !o.noHandleFill) { } ctx.restore();
    if (sc || f.cupHandle) { ctx.save(); ctx.strokeStyle = f.cupHandle || sc; ctx.lineWidth = o.handleW || 22; ctx.lineCap = 'round'; const hp = o.jit ? jitter(S.cupHandle, o.jit * 0.6, 3) : S.cupHandle; if (o.drawProg == null || (o.drawProg[1] ?? 1) > 0.2) { path(ctx, hp, false); ctx.stroke(); } ctx.restore(); }
    shape(S.cup, true, f.cup, 1);
    if (S.liquid) { shape(S.liquid, true, f.liquid, 2); if (f.liquidTop) { ctx.fillStyle = f.liquidTop; ctx.fillRect(S.liquid[0][0], S.liquid[0][1] - 2, S.liquid[1][0] - S.liquid[0][0], 8); } }
    if (o.cupBand) { ctx.save(); path(ctx, S.cup, true); ctx.clip(); ctx.fillStyle = o.cupBand; ctx.fillRect(0, 680, VW, 30); ctx.restore(); }
    // stream
    if (S.stream && (f.stream || sc)) { ctx.save(); smooth(ctx, S.stream.pts, false); ctx.strokeStyle = f.stream || sc; ctx.lineWidth = S.stream.w * (o.streamMul || 1); ctx.lineCap = 'round'; if (o.streamDash) ctx.setLineDash(o.streamDash); ctx.stroke(); ctx.restore(); }
    if (S.ripple && o.ripple) { ctx.save(); ctx.strokeStyle = o.ripple; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(S.ripple.x, S.ripple.y + 2, S.ripple.r * 1.6, S.ripple.r * 0.35, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    // kettle
    const k = S.kettle;
    ctx.save(); ctx.strokeStyle = f.handle || sc || '#333'; ctx.lineWidth = o.kHandleW || 20; ctx.lineCap = 'round'; const hp2 = o.jit ? jitter(k.handle, o.jit * 0.6, 8) : k.handle; if (o.drawProg == null || (o.drawProg[5] ?? 1) > 0.3) { smooth(ctx, hp2, false); ctx.stroke(); } ctx.restore();
    shape(k.spout, true, f.spout || f.kettle, 3);
    shape(k.body, true, f.kettle, 4);
    if (o.kettleShade) o.kettleShade(k);
    shape(k.lid, true, f.lid || f.kettle, 6);
    shape(k.knob, true, f.knob || f.lid || f.kettle, 7);
    if (o.rim) { ctx.strokeStyle = o.rim; ctx.lineWidth = sw * 0.7; path(ctx, k.rim, false); ctx.stroke(); }
    // steam
    if (o.steam !== false) for (const st of S.steam) { ctx.save(); ctx.globalAlpha = st.a * (o.steamAlpha || 1); ctx.strokeStyle = o.steam || sc || '#fff'; ctx.lineWidth = o.steamW || 8; ctx.lineCap = 'round'; smooth(ctx, st.pts, false); ctx.stroke(); ctx.restore(); }
  }

  // offscreen helper
  const off = {}; function oc(key, w, h) { let c = off[key]; if (!c) { c = off[key] = document.createElement('canvas'); } if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }

  // ---------- palettes ----------
  const Y = '#F2C230', YD = '#C9951B', TEA = '#B5651D', TEA2 = '#8A4A16';

  const STYLES = [
    { id: 'flat', ko: '플랫 벡터', medium: '깔끔한 도형', motion: '부드러운 이징', best: '앱·서비스 소개', draw(ctx, S) {
      ctx.fillStyle = '#F4EBDD'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#E3D3BD'; ctx.beginPath(); ctx.arc(560, 330, 230, 0, 7); ctx.fill();
      paint(ctx, S, { groundColor: '#C7A27A', fills: { cup: '#FFFFFF', liquid: TEA, kettle: Y, lid: YD, knob: '#3A2A1A', stream: TEA, handle: '#3A2A1A', cupHandle: '#FFFFFF' }, cupBand: '#2F6FB3', steam: '#FFFFFF', steamW: 10, ripple: '#E0A060', kettleShade: k => { ctx.save(); path(ctx, k.body, true); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(k.body[8][0] + 30, k.body[8][1] + 40, 30, 60, -0.5, 0, 7); ctx.fill(); ctx.restore(); } });
    } },
    { id: 'whiteboard', ko: '화이트보드', medium: '화이트보드 마커', motion: '한 획씩 그려짐', best: '설명 영상, 강의', draw(ctx, S) {
      ctx.fillStyle = '#FBFBF8'; ctx.fillRect(0, 0, VW, VH);
      const p = cl(S.t / 1.3, 0, 1); const prog = { 1: cl(p * 3, 0, 1), 3: cl(p * 3 - 1, 0, 1), 4: cl(p * 3 - 0.8, 0, 1), 5: cl(p * 3 - 1.6, 0, 1), 6: cl(p * 3 - 1.8, 0, 1), 7: cl(p * 3 - 2, 0, 1), 2: 1 };
      paint(ctx, S, { stroke: '#1E1E1E', lw: 6, drawProg: prog, smooth: true, fills: { liquid: TEA, stream: TEA }, steam: '#555', steamW: 5, handleW: 6, kHandleW: 6, groundLine: '#1E1E1E', hatchFn: (pts, key) => { if (key === 1 && p > 0.4) hatch(ctx, pts, 0.9, 26, '#D4502F', 5); } });
      if (p < 1) { const pts = S.cup; const q = p < 0.4 ? partial([...pts, pts[0]], p * 3)[0] : S.kettle.spout[0]; ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(-0.7); ctx.fillStyle = '#D4502F'; ctx.fillRect(-10, -120, 20, 110); ctx.fillStyle = '#eee'; ctx.fillRect(-10, -60, 20, 18); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(10, -10); ctx.lineTo(0, 6); ctx.fill(); ctx.restore(); }
    } },
    { id: 'chalk', ko: '칠판 분필', medium: '칠판 위 분필', motion: '거친 분필 선', best: '수업·강의 콘텐츠', draw(ctx, S) {
      const g = ctx.createRadialGradient(400, 450, 100, 400, 500, 700); g.addColorStop(0, '#2F4A3A'); g.addColorStop(1, '#1B2A22'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#6B4A2A'; ctx.fillRect(0, 960, VW, 40);
      paint(ctx, S, { stroke: 'rgba(240,240,230,.75)', lw: 4, passes: 3, jit2: 5, fills: { liquid: 'rgba(205,140,80,.55)', stream: 'rgba(220,160,100,.8)', kettle: 'rgba(240,200,80,.28)' }, steam: 'rgba(255,255,255,.6)', steamW: 5, handleW: 5, kHandleW: 5, groundLine: 'rgba(240,240,230,.5)' });
      grain(ctx, 26, Math.floor(S.t * 10), VW, VH);
    } },
    { id: 'pixel', ko: '픽셀 아트', medium: '도트 그래픽', motion: '8비트 끊김', best: '게임풍 홍보', post: true, draw(ctx, S, W, H) {
      const lw = 100, lh = 125; const o = oc('px', lw, lh); const c = o.getContext('2d'); c.setTransform(lw / VW, 0, 0, lh / VH, 0, 0); c.imageSmoothingEnabled = false;
      c.fillStyle = '#5FB0E8'; c.fillRect(0, 0, VW, VH); c.fillStyle = '#9ED36A'; c.fillRect(0, 840, VW, 160); c.fillStyle = '#FFFFFF'; c.fillRect(80, 120, 140, 40); c.fillRect(110, 90, 80, 40);
      paint(c, S, { fills: { cup: '#F4F4F4', liquid: '#B0612A', kettle: '#F7C531', lid: '#D99A1E', knob: '#3A2A1A', stream: '#B0612A', handle: '#3A2A1A', cupHandle: '#F4F4F4' }, stroke: '#1A1A1A', lw: 10, cupBand: '#2F6FB3', steam: '#FFFFFF', steamW: 12 });
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(o, 0, 0, W, H); return true;
    } },
    { id: 'blueprint', ko: '설계도', medium: '청사진 도면', motion: '치수선과 함께', best: '제품·기술 설명', draw(ctx, S) {
      ctx.fillStyle = '#123E7A'; ctx.fillRect(0, 0, VW, VH); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; for (let x = 0; x < VW; x += 25) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); } for (let y = 0; y < VH; y += 25) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
      paint(ctx, S, { stroke: '#EAF3FF', lw: 3.5, fills: { liquid: 'rgba(160,210,255,.25)' }, streamDash: [10, 8], steam: 'rgba(234,243,255,.7)', steamW: 3, handleW: 3.5, kHandleW: 3.5, groundLine: '#EAF3FF' });
      ctx.fillStyle = '#EAF3FF'; ctx.font = '22px monospace'; ctx.strokeStyle = '#EAF3FF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(CUP.cx - CUP.tw, 880); ctx.lineTo(CUP.cx + CUP.tw, 880); ctx.stroke(); ctx.fillText('Ø 256', CUP.cx - 40, 912); ctx.fillText('FILL ' + Math.round(S.fill / 0.78 * 100) + '%', 560, 900); ctx.fillText('주전자 A-01 · 단면도', 40, 60);
    } },
    { id: 'neon', ko: '네온 간판', medium: '네온 튜브', motion: '깜빡이는 간판', best: '밤 분위기, 카페', draw(ctx, S) {
      ctx.fillStyle = '#140C10'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#24161A'; for (let y = 0; y < VH; y += 40) for (let x = (y / 40 % 2) * 40; x < VW; x += 80) ctx.fillRect(x + 2, y + 2, 76, 36); ctx.save(); ctx.shadowBlur = 30; const on = (Math.floor(S.t * 4) % 7) !== 3; ctx.shadowColor = '#FF4A4A'; ctx.fillStyle = on ? '#FF6B6B' : '#5A2A2A'; ctx.font = '900 110px "Pretendard Variable", sans-serif'; ctx.fillText('다방', 70, 190); ctx.restore(); ctx.save(); ctx.shadowBlur = 24;
      ctx.shadowColor = '#FF3FA4'; paint(ctx, { ...S, liquid: null, stream: null, steam: [] }, { stroke: '#FF7AC6', lw: 7, handleW: 7, kHandleW: 7, groundLine: '#7A5CFF' });
      ctx.shadowColor = '#3FE7FF'; if (S.liquid) { ctx.fillStyle = 'rgba(63,231,255,.22)'; path(ctx, S.liquid, true); ctx.fill(); ctx.strokeStyle = '#7DF3FF'; ctx.lineWidth = 6; path(ctx, S.liquid, true); ctx.stroke(); } if (S.stream) { ctx.strokeStyle = '#7DF3FF'; ctx.lineWidth = 7; smooth(ctx, S.stream.pts, false); ctx.stroke(); }
      for (const st of S.steam) { ctx.globalAlpha = st.a; ctx.strokeStyle = '#FFE27A'; ctx.shadowColor = '#FFC93F'; ctx.lineWidth = 5; smooth(ctx, st.pts, false); ctx.stroke(); } ctx.restore();
    } },
    { id: 'riso', ko: '리소그래프', medium: '2도 인쇄', motion: '살짝 어긋난 판', best: '포스터, 굿즈', draw(ctx, S) {
      ctx.fillStyle = '#F5EFE3'; ctx.fillRect(0, 0, VW, VH); ctx.globalCompositeOperation = 'multiply';
      ctx.save(); ctx.translate(-5, 3); paint(ctx, S, { fills: { cup: 'rgba(255,72,140,.85)', liquid: 'rgba(255,72,140,.0)', kettle: 'rgba(255,72,140,.85)', stream: 'rgba(255,72,140,.9)' }, steam: 'rgba(255,72,140,.8)', handleW: 18, kHandleW: 18, groundColor: 'rgba(255,72,140,.5)' }); ctx.restore();
      ctx.save(); ctx.translate(5, -2); paint(ctx, S, { fills: { cup: 'rgba(0,120,191,.0)', liquid: 'rgba(0,120,191,.9)', kettle: 'rgba(0,120,191,.35)', lid: 'rgba(0,120,191,.9)', stream: 'rgba(0,120,191,.9)', cupHandle: 'rgba(0,120,191,.7)', handle: 'rgba(0,120,191,.9)' }, steam: false, handleW: 18, kHandleW: 18 }); ctx.restore();
      ctx.globalCompositeOperation = 'source-over'; grain(ctx, 40, 3, VW, VH);
    } },
    { id: 'watercolor', ko: '수채화', medium: '물감과 종이', motion: '번지는 색', best: '감성 브랜딩', draw(ctx, S) {
      ctx.fillStyle = '#FBF6EC'; ctx.fillRect(0, 0, VW, VH); ctx.save(); ctx.filter = 'blur(3px)';
      for (let k = 0; k < 3; k++) paint(ctx, S, { jit: 18, seed: k * 11 + 1, smooth: true, fills: { cup: 'rgba(150,190,220,.28)', liquid: 'rgba(180,105,45,.35)', kettle: 'rgba(242,190,60,.32)', lid: 'rgba(220,150,40,.35)', stream: 'rgba(180,105,45,.4)', cupHandle: 'rgba(150,190,220,.3)', handle: 'rgba(120,80,50,.4)' }, steam: 'rgba(160,160,170,.25)', steamW: 14, groundColor: 'rgba(200,170,130,.18)' });
      ctx.restore(); paint(ctx, S, { stroke: 'rgba(80,60,50,.45)', lw: 2, smooth: true, jit: 3, handleW: 2, kHandleW: 2, steam: false }); grain(ctx, 14, 2, VW, VH);
    } },
    { id: 'sumi', ko: '수묵화', medium: '먹과 한지', motion: '번지는 먹선', best: '전통·명상 콘텐츠', draw(ctx, S) {
      ctx.fillStyle = '#F1EADB'; ctx.fillRect(0, 0, VW, VH); grain(ctx, 18, 21);
      ctx.save(); ctx.strokeStyle = 'rgba(30,30,30,.75)'; ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { ctx.lineWidth = 10 - i * 1.4; ctx.beginPath(); ctx.moveTo(40 + i * 8, 40); ctx.quadraticCurveTo(160 + i * 10, 120 + i * 6, 260 + i * 20, 90 + i * 14); ctx.stroke(); } ctx.fillStyle = 'rgba(30,30,30,.55)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(150 + i * 26, 110 + (i % 2) * 22, 22, 8, -0.5 + i * 0.2, 0, 7); ctx.fill(); } ctx.restore();
      ctx.save(); ctx.filter = 'blur(4px)'; paint(ctx, S, { jit: 10, seed: 5, smooth: true, fills: { cup: 'rgba(40,40,40,.18)', liquid: 'rgba(60,40,20,.55)', kettle: 'rgba(30,30,30,.35)', lid: 'rgba(30,30,30,.55)', stream: 'rgba(60,40,20,.6)', handle: 'rgba(20,20,20,.7)', cupHandle: 'rgba(40,40,40,.4)' }, steam: false }); ctx.restore();
      paint(ctx, S, { stroke: 'rgba(15,15,15,.85)', lw: 5, passes: 2, jit2: 5, smooth: true, handleW: 8, kHandleW: 9, steam: 'rgba(40,40,40,.5)', steamW: 5, fills: {} });
      ctx.fillStyle = '#B8322A'; ctx.fillRect(680, 880, 70, 70); ctx.fillStyle = '#F1EADB'; ctx.font = 'bold 30px serif'; ctx.textAlign = 'center'; ctx.fillText('보리', 715, 925); ctx.textAlign = 'left';
    } },
    { id: 'stained', ko: '스테인드글라스', medium: '색유리와 납선', motion: '빛이 비치는 유리', best: '고급스러운 오프닝', draw(ctx, S) {
      const cols = ['#1F4E9E', '#2C7A5B', '#7A2C8C', '#B23A3A', '#1F6E8C', '#3E3A9E']; ctx.fillStyle = '#111'; ctx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { ctx.fillStyle = cols[(i * 3 + j * 2) % 6]; ctx.globalAlpha = 0.75 + 0.25 * rnd(i * 7 + j); ctx.fillRect(i * 134 + 4, j * 144 + 4, 126, 136); } ctx.globalAlpha = 1;
      paint(ctx, S, { stroke: '#111', lw: 14, fills: { cup: '#E8E2C8', liquid: '#C9702A', kettle: '#F2C230', lid: '#E59A1C', knob: '#9C2A2A', stream: '#D98A3A', handle: '#111', cupHandle: '#E8E2C8' }, handleW: 26, kHandleW: 26, steam: 'rgba(255,255,230,.8)', steamW: 9 });
      const g = ctx.createRadialGradient(300, 200, 50, 300, 200, 700); g.addColorStop(0, 'rgba(255,255,220,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    } },
    { id: 'synth', ko: '80년대 레트로', medium: '신스웨이브', motion: '노을과 격자', best: '레트로 감성 광고', draw(ctx, S) {
      const g = ctx.createLinearGradient(0, 0, 0, 840); g.addColorStop(0, '#1A0B3A'); g.addColorStop(0.6, '#7A1E7A'); g.addColorStop(1, '#FF7A3A'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 840);
      const sg = ctx.createLinearGradient(0, 380, 0, 760); sg.addColorStop(0, '#FFE04A'); sg.addColorStop(1, '#FF3F8A'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(400, 640, 220, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#7A1E7A'; for (let i = 0; i < 6; i++) ctx.fillRect(160, 560 + i * 16 + i * i * 2, 480, 4 + i);
      ctx.fillStyle = '#12052A'; ctx.fillRect(0, 840, VW, 160); ctx.strokeStyle = '#FF3FD0'; ctx.lineWidth = 2; for (let i = -10; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(400 + i * 20, 840); ctx.lineTo(400 + i * 120, 1000); ctx.stroke(); } for (let j = 0; j < 6; j++) { const y = 840 + Math.pow((j + ((S.t * 2) % 1)) / 6, 2) * 160; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
      paint(ctx, S, { ground: false, stroke: '#FF3FD0', lw: 4, fills: { cup: '#2A0E5A', liquid: '#FF9A3A', kettle: '#3AE0FF', lid: '#2AB0E0', knob: '#FFE04A', stream: '#FF9A3A', handle: '#3AE0FF', cupHandle: '#2A0E5A' }, steam: '#FFE04A', steamW: 5 });
    } },
    { id: 'papercut', ko: '종이 오리기', medium: '색종이 콜라주', motion: '겹친 종이 그림자', best: '아이 대상 콘텐츠', draw(ctx, S) {
      ctx.fillStyle = '#E9DCC6'; ctx.fillRect(0, 0, VW, VH); grain(ctx, 16, 7, VW, VH); ctx.fillStyle = '#7FB3A6'; ctx.beginPath(); ctx.arc(600, 250, 180, 0, 7); ctx.fill();
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetX = 6; ctx.shadowOffsetY = 8;
      paint(ctx, S, { jit: 5, seed: 3, groundColor: '#C9744A', fills: { cup: '#FFFFFF', liquid: '#9A5A2A', kettle: '#F5C02E', lid: '#E0961E', knob: '#2C2C2C', stream: '#9A5A2A', handle: '#2C2C2C', cupHandle: '#FFFFFF' }, cupBand: '#D64545', steam: '#FFFFFF', steamW: 12 }); ctx.restore();
    } },
    { id: 'oneline', ko: '원라인 드로잉', medium: '한 줄 선', motion: '끊기지 않는 선', best: '미니멀 브랜딩', draw(ctx, S) {
      ctx.fillStyle = '#F2552C'; ctx.fillRect(0, 0, VW, VH);
      paint(ctx, S, { stroke: '#FFF6EE', lw: 4, smooth: true, handleW: 4, kHandleW: 4, steam: '#FFF6EE', steamW: 4, fills: {} });
      if (S.liquid) { ctx.strokeStyle = '#FFF6EE'; ctx.lineWidth = 4; for (let y = S.liquid[0][1] + 10; y < 830; y += 22) { ctx.beginPath(); ctx.moveTo(CUP.cx - 70, y); ctx.bezierCurveTo(CUP.cx - 20, y - 8, CUP.cx + 20, y + 8, CUP.cx + 70, y); ctx.stroke(); } }
      ctx.beginPath(); ctx.moveTo(-10, 840); ctx.bezierCurveTo(200, 830, 120, 980, 360, 900); ctx.strokeStyle = '#FFF6EE'; ctx.stroke();
    } },
    { id: 'webtoon', ko: '웹툰', medium: '디지털 펜선', motion: '말풍선과 효과선', best: '썰·스토리 콘텐츠', draw(ctx, S) {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#FFE8EF'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(255,140,170,.35)'; for (let y = 0; y < VH; y += 18) for (let x = (y / 18 % 2) * 9; x < VW; x += 18) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 3; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(318 + Math.cos(a) * 330, 640 + Math.sin(a) * 330); ctx.lineTo(318 + Math.cos(a) * 600, 640 + Math.sin(a) * 600); ctx.stroke(); }
      paint(ctx, S, { stroke: '#111', lw: 6, groundColor: '#F7D6DF', fills: { cup: '#FFFFFF', liquid: '#C77A3A', kettle: '#FFD23F', lid: '#F2A81D', knob: '#111', stream: '#C77A3A', handle: '#111', cupHandle: '#FFFFFF' }, cupBand: '#FF7FA3', handleW: 24, kHandleW: 22, steam: '#111', steamW: 4, kettleShade: k => { ctx.save(); path(ctx, k.body, true); ctx.clip(); ctx.fillStyle = 'rgba(200,120,0,.35)'; ctx.fillRect(k.body[20][0] - 20, k.body[0][1] - 200, 400, 400); ctx.restore(); } });
      ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(250, 150, 210, 80, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(330, 220); ctx.lineTo(380, 280); ctx.lineTo(290, 226); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = 'bold 44px "Pretendard Variable", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('보리차 한 잔?', 250, 166); ctx.textAlign = 'left'; ctx.restore();
    } },
    { id: 'silhouette', ko: '그림자극', medium: '실루엣', motion: '노을 앞 그림자', best: '감성 인트로', draw(ctx, S) {
      const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#FFB14A'); g.addColorStop(1, '#E2582A'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = 'rgba(255,240,200,.6)'; ctx.beginPath(); ctx.arc(250, 260, 110, 0, 7); ctx.fill();
      paint(ctx, S, { groundColor: '#1A0E08', fills: { cup: '#1A0E08', liquid: '#1A0E08', kettle: '#1A0E08', stream: '#1A0E08', handle: '#1A0E08', cupHandle: '#1A0E08' }, steam: 'rgba(26,14,8,.6)', steamW: 7 });
    } },
    { id: 'crayon', ko: '크레용', medium: '아이 그림', motion: '삐뚤빼뚤 흔들림', best: '가족·교육 콘텐츠', draw(ctx, S) {
      ctx.fillStyle = '#FFFDF6'; ctx.fillRect(0, 0, VW, VH); const fr = Math.floor(S.t * 8); ctx.fillStyle = '#FFE14A'; ctx.beginPath(); ctx.arc(110, 110, 60, 0, 7); ctx.fill();
      paint(ctx, S, { jit: 7, seed: fr * 3 + 1, stroke: '#2B2B8C', lw: 5, passes: 2, jit2: 7, fills: { liquid: 'rgba(0,0,0,0)' }, handleW: 5, kHandleW: 5, steam: '#8C8C8C', steamW: 4, groundLine: '#2E9E3E', hatchFn: (pts, key) => { const col = { 1: '#4AA8FF', 4: '#FFC21A', 3: '#FFC21A', 6: '#FF8A1A', 7: '#E2462A' }[key]; if (col) hatch(ctx, pts, 1.1 + key * 0.2, 11, col, 5); } });
      if (S.liquid) hatch(ctx, S.liquid, -0.9, 9, '#9A4A1A', 5); if (S.stream) { ctx.strokeStyle = '#9A4A1A'; ctx.lineWidth = 8; smooth(ctx, jitter(S.stream.pts, 6, fr), false); ctx.stroke(); }
    } },
    { id: 'manga90', ko: '90년대 만화책', medium: '스크린톤과 펜', motion: '효과음과 집중선', best: '웃긴 썰, 리액션', draw(ctx, S, W, H) {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, VW, VH); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2 + rnd(i) * 0.05; const r0 = 260 + rnd(i + 3) * 80; ctx.beginPath(); ctx.moveTo(318 + Math.cos(a) * r0, 560 + Math.sin(a) * r0); ctx.lineTo(318 + Math.cos(a) * 900, 560 + Math.sin(a) * 900); ctx.stroke(); }
      const tone = (pts, gap, r) => { ctx.save(); path(ctx, pts, true); ctx.clip(); ctx.fillStyle = '#111'; for (let y = 0; y < VH; y += gap) for (let x = (y / gap % 2) * gap / 2; x < VW; x += gap) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } ctx.restore(); };
      paint(ctx, S, { stroke: '#111', lw: 6, fills: { cup: '#FFF', liquid: '#FFF', kettle: '#FFF', lid: '#FFF', knob: '#111', stream: '#111', handle: '#111', cupHandle: '#FFF' }, handleW: 20, kHandleW: 20, steam: '#111', steamW: 4, groundLine: '#111', hatchFn: (pts, key) => { if (key === 4) tone(pts, 12, 3.2); if (key === 2) tone(pts, 8, 3.4); if (key === 6) tone(pts, 10, 4); } });
      ctx.save(); ctx.translate(560, 720); ctx.rotate(-0.12); ctx.font = '900 92px "Pretendard Variable", sans-serif'; ctx.lineWidth = 14; ctx.strokeStyle = '#fff'; ctx.strokeText('쪼르르', 0, 0); ctx.fillStyle = '#111'; ctx.fillText('쪼르르', 0, 0); ctx.restore(); return false;
    } },
    { id: 'silent', ko: '무성영화', medium: '흑백 필름', motion: '깜빡이는 필름', best: '복고풍 스토리', draw(ctx, S) {
      const fl = 0.9 + 0.1 * rnd(Math.floor(S.t * 12)); ctx.fillStyle = `rgb(${200 * fl},${200 * fl},${195 * fl})`; ctx.fillRect(0, 0, VW, VH);
      paint(ctx, S, { groundColor: '#6A6A66', fills: { cup: '#F2F2EE', liquid: '#3A3A38', kettle: '#BDBDB8', lid: '#8A8A86', knob: '#222', stream: '#3A3A38', handle: '#222', cupHandle: '#F2F2EE' }, stroke: '#1A1A1A', lw: 4, steam: '#FFF', steamW: 8 });
      grain(ctx, 50, Math.floor(S.t * 24), VW, VH); vignette(ctx, 0.75); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; const sx = 100 + rnd(Math.floor(S.t * 6)) * 600; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 10, VH); ctx.stroke();
    } },
    { id: 'textbook', ko: '교과서 삽화', medium: '인쇄 삽화', motion: '번호 붙은 그림', best: '설명·교육 콘텐츠', draw(ctx, S) {
      ctx.fillStyle = '#F7F3E8'; ctx.fillRect(0, 0, VW, VH);
      paint(ctx, S, { stroke: '#3A3A3A', lw: 3, groundLine: '#3A3A3A', fills: { cup: '#E8EEF2', liquid: '#C9895A', kettle: '#E9C46A', lid: '#D9A441', knob: '#3A3A3A', stream: '#C9895A', handle: '#3A3A3A', cupHandle: '#E8EEF2' }, handleW: 14, kHandleW: 14, steam: '#9A9A9A', steamW: 3 });
      const k = S.kettle; const lab = (x, y, tx, ty, txt) => { ctx.strokeStyle = '#3A3A3A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.fillStyle = '#3A3A3A'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.font = '30px "Pretendard Variable", sans-serif'; ctx.fillText(txt, tx + (tx < x ? -70 : 8), ty + 10); };
      lab(k.spout[6][0], k.spout[6][1], 120, 230, '주둥이'); lab(k.lid[8][0], k.lid[8][1], 600, 90, '뚜껑'); lab(CUP.cx + 120, 760, 620, 780, '컵');
      ctx.fillStyle = '#3A3A3A'; ctx.font = '30px "Pretendard Variable", sans-serif'; ctx.fillText('그림 3-1. 주전자로 보리차 따르기', 60, 930);
    } },
    { id: 'minhwa', ko: '민화', medium: '한지와 먹선', motion: '전통 문양 속 장면', best: '명절·한국 문화', draw(ctx, S) {
      ctx.fillStyle = '#EFE2C4'; ctx.fillRect(0, 0, VW, VH); grain(ctx, 20, 11, VW, VH);
      ctx.strokeStyle = 'rgba(70,110,140,.75)'; ctx.lineWidth = 6; for (const [cx, cy, s] of [[130, 160, 1], [640, 120, 0.8], [680, 560, 0.7]]) { ctx.beginPath(); ctx.arc(cx, cy, 34 * s, Math.PI * 0.9, Math.PI * 2.1); ctx.arc(cx + 50 * s, cy + 6, 26 * s, Math.PI, Math.PI * 2.2); ctx.arc(cx - 50 * s, cy + 6, 22 * s, Math.PI * 0.8, Math.PI * 2); ctx.stroke(); }
      ctx.save(); ctx.strokeStyle = '#3B2A1E'; ctx.lineCap = 'round'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(-10, 330); ctx.quadraticCurveTo(140, 300, 260, 230); ctx.stroke(); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(120, 310); ctx.lineTo(180, 380); ctx.stroke(); for (const [cx, cy] of [[200, 230], [90, 290], [250, 200], [185, 375]]) { ctx.strokeStyle = '#2E6B4A'; ctx.lineWidth = 4; for (let a = -1.2; a <= 1.2; a += 0.3) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - Math.PI / 2) * 50, cy + Math.sin(a - Math.PI / 2) * 50); ctx.stroke(); } } ctx.restore();
      paint(ctx, S, { stroke: '#1E1A16', lw: 5, jit: 2, groundColor: '#7A9A6A', fills: { cup: '#F7F4EC', liquid: '#9C4A1E', kettle: '#E3B23C', lid: '#C2352A', knob: '#1E1A16', stream: '#9C4A1E', handle: '#1E1A16', cupHandle: '#F7F4EC' }, steam: 'rgba(30,26,22,.55)', steamW: 4 });
      ctx.save(); path(ctx, S.cup, true); ctx.clip(); ctx.strokeStyle = '#2F4F8C'; ctx.lineWidth = 5; ctx.beginPath(); for (let x = 120; x < 520; x += 40) { ctx.moveTo(x, 640); ctx.quadraticCurveTo(x + 20, 610, x + 40, 640); } ctx.stroke(); ctx.beginPath(); ctx.moveTo(150, 660); ctx.lineTo(500, 660); ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#C2352A'; ctx.fillRect(670, 870, 80, 80); ctx.fillStyle = '#EFE2C4'; ctx.font = 'bold 30px serif'; ctx.textAlign = 'center'; ctx.fillText('보리', 710, 918); ctx.textAlign = 'left';
    } },
  ];

  function render(canvas, id, t) {
    const st = STYLES.find(s => s.id === id) || STYLES[0]; const ctx = canvas.getContext('2d'); const W = canvas.width, H = canvas.height;
    ctx.setTransform(W / VW, 0, 0, H / VH, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = ctx.shadowOffsetY = 0; ctx.setLineDash([]);
    const S = sceneAt(((t % DUR) + DUR) % DUR);
    // grain() works in device pixels; keep logical coordinates but scale noise call
    st.draw(ctx, S, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  window.ANIM = { STYLES, render, DUR, VW, VH };
})();
