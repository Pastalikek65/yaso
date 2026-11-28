(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ===== SHARED POINTER & AUDIO ENERGY STATE =====
  const state = {
    mouseX: 0.5,
    mouseY: 0.5,
    audioEnergy: 0,
    mood: 'hero'
  };

  // =========================================================================
  // 1. WEBGL LIQUID-SILK AURORA SHADER (WITH AUTOMATIC CANVAS2D FALLBACK)
  // =========================================================================
  const MOOD_PALETTES = {
    hero:      [[0.06, 0.02, 0.08], [0.42, 0.12, 0.25], [0.85, 0.65, 0.40]],
    story:     [[0.07, 0.02, 0.09], [0.36, 0.10, 0.24], [0.80, 0.56, 0.36]],
    konya:     [[0.03, 0.06, 0.15], [0.10, 0.22, 0.45], [0.82, 0.68, 0.42]],
    memories:  [[0.06, 0.02, 0.09], [0.40, 0.13, 0.26], [0.84, 0.64, 0.42]],
    countdown: [[0.05, 0.02, 0.08], [0.32, 0.10, 0.22], [0.88, 0.72, 0.42]],
    letter:    [[0.08, 0.03, 0.05], [0.45, 0.15, 0.20], [0.90, 0.68, 0.38]],
    stats:     [[0.06, 0.02, 0.09], [0.36, 0.11, 0.26], [0.85, 0.66, 0.42]],
    lantern:   [[0.04, 0.05, 0.13], [0.24, 0.14, 0.34], [0.92, 0.68, 0.34]],
    birthday:  [[0.08, 0.03, 0.08], [0.48, 0.14, 0.26], [0.95, 0.75, 0.40]],
    outro:     [[0.05, 0.02, 0.08], [0.38, 0.10, 0.22], [0.86, 0.64, 0.42]]
  };

  const curColA = [...MOOD_PALETTES.hero[0]];
  const curColB = [...MOOD_PALETTES.hero[1]];
  const curColC = [...MOOD_PALETTES.hero[2]];

  const shaderCanvas = document.getElementById('shader-canvas');
  let gl = null;
  try {
    gl = shaderCanvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  } catch {
    gl = null;
  }

  let glUniforms = null;
  let fallbackCtx = null;

  if (gl) {
    const vsSrc = `
      attribute vec2 aPos;
      void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
    `;
    const fsSrc = `
      precision mediump float;
      uniform vec2 uRes;
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uAudio;
      uniform vec3 uColA;
      uniform vec3 uColB;
      uniform vec3 uColC;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = m * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / uRes.xy;
        vec2 p = (gl_FragCoord.xy - 0.5 * uRes.xy) / min(uRes.x, uRes.y);
        float t = uTime * 0.14;

        vec2 mOffset = (uMouse - 0.5) * 0.35;
        vec2 q = vec2(fbm(p * 1.45 + vec2(t, -t * 0.6)), fbm(p * 1.45 + vec2(-t * 0.5, t * 0.8) + 4.2));
        float f = fbm(p * 1.65 + q * 1.55 + mOffset + vec2(t * 0.4, 0.0));

        float silk = smoothstep(0.18, 0.86, f);
        float ribbon = smoothstep(0.55, 0.92, fbm(p * 2.1 + q * 2.0 - t * 0.35));
        float halo = exp(-length(p - vec2(0.0, 0.15) - mOffset * 0.4) * 1.65);

        vec3 col = mix(uColA, uColB, silk * 0.72 + halo * 0.35);
        col += uColC * ribbon * (0.16 + uAudio * 0.18);
        col += uColC * halo * (0.10 + uAudio * 0.12);

        float vig = smoothstep(1.38, 0.25, length(p));
        col *= (0.48 + 0.52 * vig);
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        glUniforms = {
          uRes: gl.getUniformLocation(prog, 'uRes'),
          uTime: gl.getUniformLocation(prog, 'uTime'),
          uMouse: gl.getUniformLocation(prog, 'uMouse'),
          uAudio: gl.getUniformLocation(prog, 'uAudio'),
          uColA: gl.getUniformLocation(prog, 'uColA'),
          uColB: gl.getUniformLocation(prog, 'uColB'),
          uColC: gl.getUniformLocation(prog, 'uColC')
        };
      } else {
        gl = null;
      }
    } else {
      gl = null;
    }
  }

  if (!gl) {
    fallbackCtx = shaderCanvas.getContext('2d');
  }

  function resizeShaderCanvas() {
    const scale = gl ? 0.55 : 0.75;
    shaderCanvas.width = Math.max(2, Math.floor(window.innerWidth * scale));
    shaderCanvas.height = Math.max(2, Math.floor(window.innerHeight * scale));
    if (gl) gl.viewport(0, 0, shaderCanvas.width, shaderCanvas.height);
  }
  resizeShaderCanvas();

  function renderShader(timeSec) {
    const target = MOOD_PALETTES[state.mood] || MOOD_PALETTES.hero;
    for (let i = 0; i < 3; i++) {
      curColA[i] += (target[0][i] - curColA[i]) * 0.035;
      curColB[i] += (target[1][i] - curColB[i]) * 0.035;
      curColC[i] += (target[2][i] - curColC[i]) * 0.035;
    }

    if (gl && glUniforms) {
      gl.uniform2f(glUniforms.uRes, shaderCanvas.width, shaderCanvas.height);
      gl.uniform1f(glUniforms.uTime, prefersReducedMotion ? 0 : timeSec);
      gl.uniform2f(glUniforms.uMouse, state.mouseX, 1 - state.mouseY);
      gl.uniform1f(glUniforms.uAudio, state.audioEnergy);
      gl.uniform3fv(glUniforms.uColA, curColA);
      gl.uniform3fv(glUniforms.uColB, curColB);
      gl.uniform3fv(glUniforms.uColC, curColC);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else if (fallbackCtx) {
      const w = shaderCanvas.width;
      const h = shaderCanvas.height;
      const toRgb = (c, a) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;
      fallbackCtx.fillStyle = toRgb(curColA, 1);
      fallbackCtx.fillRect(0, 0, w, h);
      const g1 = fallbackCtx.createRadialGradient(w * (0.4 + Math.sin(timeSec * 0.2) * 0.12), h * 0.25, 10, w * 0.5, h * 0.4, Math.max(w, h) * 0.7);
      g1.addColorStop(0, toRgb(curColB, 0.72));
      g1.addColorStop(0.55, toRgb(curColC, 0.16));
      g1.addColorStop(1, 'transparent');
      fallbackCtx.fillStyle = g1;
      fallbackCtx.fillRect(0, 0, w, h);
    }
  }

  // =========================================================================
  // 2. FX CANVAS: 3D TUMBLING PETALS, STARS, BOKEH, BURSTS & FIREWORKS
  // =========================================================================
  const fxCanvas = document.getElementById('fx-canvas');
  const fxCtx = fxCanvas.getContext('2d');
  let fxW = 0;
  let fxH = 0;
  let fxDpr = 1;

  const stars = [];
  const petals = [];
  const bokehs = [];
  const bursts = [];
  const hearts = [];
  const shootingStars = [];

  function resizeFxCanvas() {
    fxDpr = Math.min(window.devicePixelRatio || 1, 2);
    fxW = window.innerWidth;
    fxH = window.innerHeight;
    fxCanvas.width = Math.floor(fxW * fxDpr);
    fxCanvas.height = Math.floor(fxH * fxDpr);
    fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
  }

  function initFx() {
    stars.length = 0;
    petals.length = 0;
    bokehs.length = 0;

    const starCount = fxW < 768 ? 55 : 95;
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * fxW,
        y: Math.random() * fxH,
        r: Math.random() * 1.45 + 0.35,
        depth: Math.random() * 0.65 + 0.15,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.016 + 0.005,
        warm: Math.random() > 0.65
      });
    }

    const petalCount = fxW < 768 ? 14 : 26;
    for (let i = 0; i < petalCount; i++) {
      petals.push(makePetal(Math.random() * fxH));
    }

    const bokehCount = fxW < 768 ? 8 : 14;
    for (let i = 0; i < bokehCount; i++) {
      bokehs.push({
        x: Math.random() * fxW,
        y: Math.random() * fxH,
        r: Math.random() * 24 + 12,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -(Math.random() * 0.22 + 0.06),
        alpha: Math.random() * 0.075 + 0.025,
        gold: Math.random() > 0.45
      });
    }
  }

  function makePetal(startY) {
    return {
      x: Math.random() * fxW,
      y: startY,
      vx: (Math.random() - 0.35) * 0.55,
      vy: Math.random() * 0.65 + 0.35,
      size: Math.random() * 7 + 6,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.022,
      pitch: Math.random() * Math.PI * 2,
      vpitch: Math.random() * 0.03 + 0.012,
      ivory: Math.random() > 0.58,
      alpha: Math.random() * 0.36 + 0.2
    };
  }

  function spawnBurst(x, y, count, tone) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      if (bursts.length > 260) bursts.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4.2 + 0.9;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        r: Math.random() * 2.5 + 1,
        alpha: 1,
        decay: Math.random() * 0.015 + 0.011,
        color: tone === 'gold' ? '231, 195, 124' : (tone === 'ivory' ? '255, 248, 238' : '232, 158, 173')
      });
    }
  }

  function spawnHearts(x, y, count, spread) {
    if (prefersReducedMotion) return;
    const palette = [
      '232, 158, 173',
      '218, 74, 108',
      '231, 195, 124',
      '255, 196, 210',
      '188, 56, 88'
    ];
    for (let i = 0; i < count; i++) {
      if (hearts.length > 140) hearts.shift();
      const sp = spread || 1;
      hearts.push({
        x: x + (Math.random() - 0.5) * 80 * sp,
        y: y + (Math.random() - 0.5) * 30 * sp,
        vx: (Math.random() - 0.5) * 2.2 * sp,
        vy: -(Math.random() * 2.2 + 1.15),
        size: Math.random() * 11 + 8,
        rot: (Math.random() - 0.5) * 0.45,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * 0.045 + 0.02,
        alpha: 1,
        decay: Math.random() * 0.005 + 0.0045,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function drawHeartShape(ctx, x, y, s, rot, rgb, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Soft ambient heart glow
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.9);
    glow.addColorStop(0, `rgba(${rgb}, ${alpha * 0.45})`);
    glow.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Crisp luminous Bezier heart
    ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.4);
    ctx.bezierCurveTo(-s * 0.95, -s * 0.25, -s * 0.85, -s * 1.15, 0, -s * 0.48);
    ctx.bezierCurveTo(s * 0.85, -s * 1.15, s * 0.95, -s * 0.25, 0, s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function launchGrandFireworks() {
    if (prefersReducedMotion) return;
    const spots = [
      [fxW * 0.5, fxH * 0.42, 'gold'],
      [fxW * 0.28, fxH * 0.36, 'rose'],
      [fxW * 0.72, fxH * 0.36, 'ivory'],
      [fxW * 0.42, fxH * 0.28, 'gold'],
      [fxW * 0.60, fxH * 0.30, 'rose']
    ];
    spots.forEach(([x, y, tone], idx) => {
      setTimeout(() => {
        spawnBurst(x, y, 42, tone);
        spawnHearts(x, y, 12, 1.5);
      }, idx * 240);
    });
    // Rising shower of hearts from bottom & center
    spawnHearts(fxW * 0.5, fxH * 0.62, 26, 2.2);
    setTimeout(() => spawnHearts(fxW * 0.32, fxH * 0.72, 18, 2.0), 420);
    setTimeout(() => spawnHearts(fxW * 0.68, fxH * 0.72, 18, 2.0), 760);

    for (let i = 0; i < 24; i++) {
      const p = makePetal(-10 - Math.random() * 140);
      p.vy *= 2.2;
      p.alpha = 0.72;
      petals.push(p);
    }
    setTimeout(() => {
      while (petals.length > (fxW < 768 ? 14 : 26)) petals.pop();
    }, 6500);
  }

  function renderFx(frame) {
    fxCtx.clearRect(0, 0, fxW, fxH);
    const scrollY = window.scrollY || 0;

    // Stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.phase += s.speed;
      const py = ((s.y - scrollY * s.depth * 0.14) % fxH + fxH) % fxH;
      const a = 0.2 + (Math.sin(s.phase) + 1) * 0.35;
      fxCtx.fillStyle = s.warm ? `rgba(231, 195, 124, ${a})` : `rgba(255, 248, 238, ${a})`;
      fxCtx.beginPath();
      fxCtx.arc(s.x, py, s.r, 0, Math.PI * 2);
      fxCtx.fill();
    }

    if (!prefersReducedMotion) {
      // Shooting stars
      if (frame % 320 === 100 && shootingStars.length < 1) {
        shootingStars.push({
          x: Math.random() * fxW * 0.65,
          y: Math.random() * fxH * 0.35,
          vx: 8.5,
          vy: 3.2,
          life: 1
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const sh = shootingStars[i];
        fxCtx.strokeStyle = `rgba(255, 248, 238, ${sh.life * 0.72})`;
        fxCtx.lineWidth = 1.4;
        fxCtx.beginPath();
        fxCtx.moveTo(sh.x, sh.y);
        fxCtx.lineTo(sh.x - sh.vx * 5.5, sh.y - sh.vy * 5.5);
        fxCtx.stroke();
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.life -= 0.03;
        if (sh.life <= 0) shootingStars.splice(i, 1);
      }

      // Soft golden bokeh orbs
      for (let i = 0; i < bokehs.length; i++) {
        const b = bokehs[i];
        b.x += b.vx;
        b.y += b.vy;
        if (b.y < -b.r * 2) { b.y = fxH + b.r * 2; b.x = Math.random() * fxW; }
        const grad = fxCtx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        const rgb = b.gold ? '231, 195, 124' : '232, 158, 173';
        grad.addColorStop(0, `rgba(${rgb}, ${b.alpha})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        fxCtx.fillStyle = grad;
        fxCtx.beginPath();
        fxCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        fxCtx.fill();
      }

      // 3D-Tumbling Botanical Petals
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.x += p.vx + Math.sin(p.y * 0.015 + p.pitch) * 0.45;
        p.y += p.vy;
        p.rot += p.vrot;
        p.pitch += p.vpitch;
        if (p.y > fxH + 24) {
          p.y = -18;
          p.x = Math.random() * fxW;
        }
        if (p.x > fxW + 24) p.x = -20;
        if (p.x < -24) p.x = fxW + 20;

        const scaleY = 0.35 + Math.abs(Math.cos(p.pitch)) * 0.65;
        fxCtx.save();
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);
        fxCtx.scale(1, scaleY);
        const pg = fxCtx.createLinearGradient(-p.size, 0, p.size, 0);
        if (p.ivory) {
          pg.addColorStop(0, `rgba(255, 248, 238, ${p.alpha})`);
          pg.addColorStop(1, `rgba(231, 195, 124, ${p.alpha * 0.65})`);
        } else {
          pg.addColorStop(0, `rgba(232, 158, 173, ${p.alpha})`);
          pg.addColorStop(1, `rgba(158, 49, 78, ${p.alpha * 0.7})`);
        }
        fxCtx.fillStyle = pg;
        fxCtx.beginPath();
        fxCtx.moveTo(-p.size, 0);
        fxCtx.bezierCurveTo(-p.size * 0.4, -p.size * 0.75, p.size * 0.6, -p.size * 0.65, p.size, 0);
        fxCtx.bezierCurveTo(p.size * 0.6, p.size * 0.65, -p.size * 0.4, p.size * 0.75, -p.size, 0);
        fxCtx.fill();
        fxCtx.restore();
      }
    }

    // Bursts & Fireworks
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.05;
      b.alpha -= b.decay;
      if (b.alpha <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      fxCtx.fillStyle = `rgba(${b.color}, ${b.alpha})`;
      fxCtx.beginPath();
      fxCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      fxCtx.fill();
    }

    // Floating & Bursting Glowing Hearts
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.sway += h.swaySpeed;
      h.x += h.vx + Math.sin(h.sway) * 0.65;
      h.y += h.vy;
      h.vx *= 0.985;
      h.alpha -= h.decay;
      if (h.alpha <= 0 || h.y < -40) {
        hearts.splice(i, 1);
        continue;
      }
      drawHeartShape(fxCtx, h.x, h.y, h.size, h.rot + Math.sin(h.sway) * 0.14, h.color, h.alpha);
    }
  }

  resizeFxCanvas();
  initFx();

  // =========================================================================
  // 3. AUTOMATIC MUSIC PLAYBACK & TOP VINYL AUDIO ISLAND
  // =========================================================================
  const audio = document.getElementById('music-player');
  const audioIsland = document.getElementById('audio-island');
  const audioToggleBtn = document.getElementById('audio-toggle-btn');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const audioMuteBtn = document.getElementById('audio-mute-btn');
  const iconVolOn = document.getElementById('icon-vol-on');
  const iconVolOff = document.getElementById('icon-vol-off');
  const audioTime = document.getElementById('audio-time');
  const audioProgressTrack = document.getElementById('audio-progress-track');
  const audioProgressFill = document.getElementById('audio-progress-fill');

  let userPaused = false;
  let autoplayUnlocked = false;

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  }

  function syncAudioUI() {
    const playing = !audio.paused && !audio.ended;
    audioIsland.classList.toggle('is-playing', playing && !audio.muted);
    iconPlay.classList.toggle('hidden', playing);
    iconPause.classList.toggle('hidden', !playing);
    iconVolOn.classList.toggle('hidden', audio.muted);
    iconVolOff.classList.toggle('hidden', !audio.muted);

    const cur = audio.currentTime || 0;
    const dur = audio.duration || 0;
    audioTime.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
    audioProgressFill.style.width = `${pct}%`;
    audioProgressTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  function tryAutoPlay() {
    if (userPaused || autoplayUnlocked) return;
    audio.muted = false;
    audio.volume = 0.85;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        autoplayUnlocked = true;
        removeUnlockListeners();
        syncAudioUI();
      }).catch(() => {
        syncAudioUI();
      });
    }
  }

  function onFirstGesture(e) {
    if (e.target && e.target.closest('#audio-island')) return;
    tryAutoPlay();
  }

  const unlockEvents = ['pointerdown', 'touchstart', 'click', 'keydown', 'wheel'];
  function removeUnlockListeners() {
    unlockEvents.forEach((ev) => window.removeEventListener(ev, onFirstGesture, true));
  }
  unlockEvents.forEach((ev) => window.addEventListener(ev, onFirstGesture, { capture: true, passive: true }));

  // Attempt immediate automatic playback right away on load
  tryAutoPlay();
  window.addEventListener('load', tryAutoPlay, { once: true });

  audioToggleBtn.addEventListener('click', () => {
    if (audio.paused) {
      userPaused = false;
      audio.muted = false;
      audio.volume = 0.85;
      audio.play().then(() => {
        autoplayUnlocked = true;
        removeUnlockListeners();
        syncAudioUI();
      }).catch(() => syncAudioUI());
    } else {
      userPaused = true;
      audio.pause();
      syncAudioUI();
    }
  });

  audioMuteBtn.addEventListener('click', () => {
    audio.muted = !audio.muted;
    syncAudioUI();
  });

  audioProgressTrack.addEventListener('click', (e) => {
    const rect = audioProgressTrack.getBoundingClientRect();
    if (!rect.width || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * audio.duration;
    syncAudioUI();
  });

  audioProgressTrack.addEventListener('keydown', (e) => {
    if (!Number.isFinite(audio.duration)) return;
    if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
    if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    syncAudioUI();
  });

  ['play', 'pause', 'timeupdate', 'loadedmetadata', 'volumechange'].forEach((ev) => audio.addEventListener(ev, syncAudioUI));
  syncAudioUI();

  // =========================================================================
  // 4. HERO HOROLOGY BAR, SCROLL PROGRESS & CHAPTER MOOD
  // =========================================================================
  const relationshipStart = new Date(2025, 5, 11, 0, 0, 0);
  const tbDays = document.getElementById('tb-days');
  const tbHours = document.getElementById('tb-hours');
  const tbMins = document.getElementById('tb-mins');
  const tbSecs = document.getElementById('tb-secs');

  function updateTogetherBar() {
    const diff = Math.max(0, Date.now() - relationshipStart.getTime());
    tbDays.textContent = String(Math.floor(diff / 86400000));
    tbHours.textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0');
    tbMins.textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    tbSecs.textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
  }
  updateTogetherBar();
  setInterval(updateTogetherBar, 1000);

  document.getElementById('scroll-explore-btn').addEventListener('click', () => {
    document.getElementById('story').scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });
  document.getElementById('back-to-top-btn').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });

  const scrollProgress = document.getElementById('scroll-progress');
  const timeline = document.getElementById('timeline');
  const timelineFill = document.getElementById('timeline-fill');
  const sections = Array.from(document.querySelectorAll('main > section'));
  const chapterDots = Array.from(document.querySelectorAll('.chapter-dot'));

  function updateScrollUI() {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    scrollProgress.style.width = `${docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0}%`;

    if (timeline && timelineFill) {
      const r = timeline.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const p = Math.min(1, Math.max(0, (vh * 0.65 - r.top) / Math.max(1, r.height)));
      timelineFill.style.height = `${(p * 100).toFixed(1)}%`;
    }
  }
  window.addEventListener('scroll', updateScrollUI, { passive: true });
  updateScrollUI();

  chapterDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const target = document.getElementById(dot.dataset.target);
      if (target) target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  });

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = e.target.id;
        state.mood = e.target.dataset.mood || 'hero';
        chapterDots.forEach((d) => d.classList.toggle('active', d.dataset.target === id));
      });
    },
    { threshold: 0.4 }
  );
  sections.forEach((s) => sectionObserver.observe(s));

  // Safe scroll reveals
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('visible');
          revealObserver.unobserve(e.target);
        }
      });
    },
    { threshold: 0.04, rootMargin: '0px 0px -20px 0px' }
  );
  revealEls.forEach((el) => revealObserver.observe(el));

  function sweepReveals() {
    const vh = window.innerHeight || 900;
    revealEls.forEach((el) => {
      if (!el.classList.contains('visible') && el.getBoundingClientRect().top < vh * 0.98) {
        el.classList.add('visible');
        revealObserver.unobserve(el);
      }
    });
  }
  window.addEventListener('scroll', sweepReveals, { passive: true });
  window.addEventListener('load', sweepReveals);
  sweepReveals();

  // Pointer glow + 3D tilt postcards
  const pointerGlow = document.getElementById('pointer-glow');
  if (canHover && !prefersReducedMotion) {
    window.addEventListener('pointermove', (e) => {
      state.mouseX = e.clientX / Math.max(1, window.innerWidth);
      state.mouseY = e.clientY / Math.max(1, window.innerHeight);
      pointerGlow.classList.add('is-active');
      pointerGlow.style.left = `${e.clientX}px`;
      pointerGlow.style.top = `${e.clientY}px`;
    }, { passive: true });

    document.querySelectorAll('.postcard').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
        card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('button, input, a, .planetarium-bezel, .festival-stage, .cake-canvas-wrap')) return;
    spawnBurst(e.clientX, e.clientY, 10, Math.random() > 0.5 ? 'gold' : 'rose');
  });

  // =========================================================================
  // 5. KONYA LIVE CANVAS PLANETARIUM DOME
  // =========================================================================
  const konyaCanvas = document.getElementById('konya-canvas');
  const kCtx = konyaCanvas.getContext('2d');
  const konyaDome = document.getElementById('konya-dome');
  const sendStarlightBtn = document.getElementById('send-starlight-btn');
  const konyaWhisper = document.getElementById('konya-whisper');

  const konyaWhispers = [
    'Aynı aya bakıyoruz',
    'Mesafe sadece haritada',
    "Konya'nın gecesine selam olsun",
    'Sesin hâlâ kalbimde',
    'Her yıldızda senin adın var'
  ];
  let kWhisperIdx = 0;
  let kSize = 400;
  const kStars = [];
  const kComets = [];
  const kRipples = [];

  function initKonyaCanvas() {
    const rect = konyaCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    kSize = Math.max(240, Math.round(rect.width || 380));
    konyaCanvas.width = Math.floor(kSize * dpr);
    konyaCanvas.height = Math.floor(kSize * dpr);
    kCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    kStars.length = 0;
    for (let i = 0; i < 130; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * (kSize * 0.47);
      kStars.push({ ang, dist, r: Math.random() * 1.4 + 0.35, phase: Math.random() * 6.28, warm: Math.random() > 0.7 });
    }
  }

  function triggerKonyaComet() {
    kWhisperIdx = (kWhisperIdx + 1) % konyaWhispers.length;
    konyaWhisper.textContent = konyaWhispers[kWhisperIdx];
    kComets.push({ t: 0 });
  }

  sendStarlightBtn.addEventListener('click', triggerKonyaComet);
  konyaDome.addEventListener('click', triggerKonyaComet);
  konyaDome.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerKonyaComet(); }
  });

  function quadPt(p0, p1, p2, t) {
    const mt = 1 - t;
    return {
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y
    };
  }

  function renderKonya(timeSec) {
    const cx = kSize / 2;
    const cy = kSize / 2;
    const R = kSize / 2;

    // Deep sapphire dome gradient
    const bg = kCtx.createRadialGradient(cx, cy * 0.65, R * 0.08, cx, cy, R);
    bg.addColorStop(0, '#192a58');
    bg.addColorStop(0.55, '#0c1530');
    bg.addColorStop(1, '#060a18');
    kCtx.fillStyle = bg;
    kCtx.fillRect(0, 0, kSize, kSize);

    // Rotating constellation stars
    const rot = prefersReducedMotion ? 0 : timeSec * 0.04;
    for (let i = 0; i < kStars.length; i++) {
      const s = kStars[i];
      const sx = cx + Math.cos(s.ang + rot) * s.dist;
      const sy = cy + Math.sin(s.ang + rot) * s.dist;
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 2 + s.phase));
      kCtx.fillStyle = s.warm ? `rgba(231, 195, 124, ${a})` : `rgba(255, 248, 238, ${a})`;
      kCtx.beginPath();
      kCtx.arc(sx, sy, s.r, 0, Math.PI * 2);
      kCtx.fill();
    }

    // Subtle Seljuk 8-point filigree
    kCtx.save();
    kCtx.translate(cx, cy);
    kCtx.rotate(-rot * 0.6);
    kCtx.strokeStyle = 'rgba(231, 195, 124, 0.16)';
    kCtx.lineWidth = 1;
    const sq = R * 0.58;
    kCtx.strokeRect(-sq, -sq, sq * 2, sq * 2);
    kCtx.rotate(Math.PI / 4);
    kCtx.strokeRect(-sq, -sq, sq * 2, sq * 2);
    kCtx.restore();

    // Inner orbit rings
    kCtx.strokeStyle = 'rgba(231, 195, 124, 0.2)';
    kCtx.beginPath();
    kCtx.arc(cx, cy, R * 0.88, 0, Math.PI * 2);
    kCtx.stroke();

    // Luminous Painted Crescent Moon (transparent inner curve via offscreen destination-out)
    const mx = cx;
    const my = cy * 0.56;
    const mR = R * 0.145;
    const mGlow = kCtx.createRadialGradient(mx, my, mR * 0.25, mx, my, mR * 3.4);
    mGlow.addColorStop(0, 'rgba(255, 244, 210, 0.36)');
    mGlow.addColorStop(0.5, 'rgba(231, 195, 124, 0.12)');
    mGlow.addColorStop(1, 'transparent');
    kCtx.fillStyle = mGlow;
    kCtx.beginPath();
    kCtx.arc(mx, my, mR * 3.4, 0, Math.PI * 2);
    kCtx.fill();

    if (!renderKonya.moonBuf) {
      const mc = document.createElement('canvas');
      mc.width = 128;
      mc.height = 128;
      const mctx = mc.getContext('2d');
      const mg = mctx.createRadialGradient(48, 52, 8, 64, 64, 52);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.7, '#fff4d6');
      mg.addColorStop(1, '#e7c37c');
      mctx.fillStyle = mg;
      mctx.beginPath();
      mctx.arc(64, 64, 48, 0, Math.PI * 2);
      mctx.fill();
      mctx.globalCompositeOperation = 'destination-out';
      mctx.beginPath();
      mctx.arc(84, 56, 44, 0, Math.PI * 2);
      mctx.fill();
      renderKonya.moonBuf = mc;
    }
    kCtx.drawImage(renderKonya.moonBuf, mx - mR * 1.35, my - mR * 1.35, mR * 2.7, mR * 2.7);

    // Konya & Burada Beacon Stars + Curved Golden Stream
    const pBurada = { x: cx + R * 0.52, y: cy + R * 0.26 };
    const pCtrl = { x: cx, y: cy - R * 0.14 };
    const pKonya = { x: cx - R * 0.52, y: cy + R * 0.28 };

    kCtx.save();
    kCtx.setLineDash([4, 6]);
    kCtx.strokeStyle = 'rgba(231, 195, 124, 0.5)';
    kCtx.lineWidth = 1.3;
    kCtx.beginPath();
    kCtx.moveTo(pBurada.x, pBurada.y);
    kCtx.quadraticCurveTo(pCtrl.x, pCtrl.y, pKonya.x, pKonya.y);
    kCtx.stroke();
    kCtx.restore();

    // Continuous stardust stream along arc
    for (let i = 0; i < 6; i++) {
      const t = ((timeSec * 0.22 + i / 6) % 1);
      const pt = quadPt(pBurada, pCtrl, pKonya, t);
      kCtx.fillStyle = `rgba(255, 248, 238, ${Math.sin(t * Math.PI) * 0.85})`;
      kCtx.beginPath();
      kCtx.arc(pt.x, pt.y, 2, 0, Math.PI * 2);
      kCtx.fill();
    }

    // Active interactive comets
    for (let i = kComets.length - 1; i >= 0; i--) {
      const c = kComets[i];
      c.t += 0.022;
      if (c.t >= 1) {
        kRipples.push({ r: 6, alpha: 0.9 });
        kComets.splice(i, 1);
        continue;
      }
      for (let tail = 0; tail < 6; tail++) {
        const tt = Math.max(0, c.t - tail * 0.025);
        const pt = quadPt(pBurada, pCtrl, pKonya, tt);
        kCtx.fillStyle = `rgba(255, 244, 200, ${(1 - tail / 6) * 0.95})`;
        kCtx.beginPath();
        kCtx.arc(pt.x, pt.y, 4.2 - tail * 0.5, 0, Math.PI * 2);
        kCtx.fill();
      }
    }

    // Ripples at Konya
    for (let i = kRipples.length - 1; i >= 0; i--) {
      const rp = kRipples[i];
      rp.r += 1.4;
      rp.alpha -= 0.025;
      if (rp.alpha <= 0) { kRipples.splice(i, 1); continue; }
      kCtx.strokeStyle = `rgba(232, 158, 173, ${rp.alpha})`;
      kCtx.lineWidth = 1.5;
      kCtx.beginPath();
      kCtx.arc(pKonya.x, pKonya.y, rp.r, 0, Math.PI * 2);
      kCtx.stroke();
    }

    function drawBeacon(pt, color, label) {
      const g = kCtx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 20);
      g.addColorStop(0, color);
      g.addColorStop(1, 'transparent');
      kCtx.fillStyle = g;
      kCtx.beginPath();
      kCtx.arc(pt.x, pt.y, 20, 0, Math.PI * 2);
      kCtx.fill();

      kCtx.fillStyle = '#fff8ee';
      kCtx.beginPath();
      kCtx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      kCtx.fill();

      kCtx.font = 'italic 16px "Cormorant Garamond", Georgia, serif';
      kCtx.fillStyle = '#fff8ee';
      kCtx.textAlign = 'center';
      kCtx.fillText(label, pt.x, pt.y + 28);
    }

    drawBeacon(pKonya, 'rgba(232, 158, 173, 0.72)', 'Konya');
    drawBeacon(pBurada, 'rgba(231, 195, 124, 0.72)', 'Burada');
  }

  initKonyaCanvas();

  // =========================================================================
  // 6. PAINTERLY MEMORY ART CANVASES + FILTER & LIGHTBOX MODAL
  // =========================================================================
  function paintMemoryScene(canvas, scene) {
    const W = 640;
    const H = 360;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Helper: atmospheric warm bokeh
    function drawBokeh(count, colorA, colorB) {
      for (let i = 0; i < count; i++) {
        const x = ((i * 137.5) % W);
        const y = ((i * 73.1) % (H * 0.65));
        const r = 10 + (i % 5) * 8;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? colorA : colorB);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (scene === 'cheesecake') {
      // Candlelit patisserie velvet backdrop
      const bg = ctx.createRadialGradient(W * 0.48, H * 0.36, 30, W * 0.5, H * 0.5, W * 0.72);
      bg.addColorStop(0, '#5a2134');
      bg.addColorStop(0.5, '#270d18');
      bg.addColorStop(1, '#10060b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      drawBokeh(18, 'rgba(255, 214, 134, 0.24)', 'rgba(232, 158, 173, 0.16)');

      // Velvet table surface
      const tbl = ctx.createLinearGradient(0, H * 0.64, 0, H);
      tbl.addColorStop(0, '#2a101b');
      tbl.addColorStop(1, '#0e050a');
      ctx.fillStyle = tbl;
      ctx.fillRect(0, H * 0.64, W, H * 0.36);

      // Soft warm candlelight from right
      const cg = ctx.createRadialGradient(W * 0.82, H * 0.42, 8, W * 0.82, H * 0.48, 220);
      cg.addColorStop(0, 'rgba(255, 225, 148, 0.46)');
      cg.addColorStop(0.5, 'rgba(232, 150, 96, 0.16)');
      cg.addColorStop(1, 'transparent');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, W, H);

      // Porcelain gold-rimmed plate + shadow
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.ellipse(308, 286, 178, 30, 0, 0, Math.PI * 2);
      ctx.fill();

      const plate = ctx.createLinearGradient(135, 260, 480, 290);
      plate.addColorStop(0, '#cfc2b6');
      plate.addColorStop(0.5, '#fff9f2');
      plate.addColorStop(1, '#b9a698');
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.ellipse(308, 274, 172, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e7c37c';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // 3D Cheesecake slice: Graham biscuit crust
      ctx.fillStyle = '#8b522c';
      ctx.beginPath();
      ctx.moveTo(192, 248);
      ctx.lineTo(418, 248);
      ctx.lineTo(418, 272);
      ctx.lineTo(192, 272);
      ctx.closePath();
      ctx.fill();

      // Creamy vanilla cheesecake body (3D shaded)
      const bodyG = ctx.createLinearGradient(192, 156, 418, 250);
      bodyG.addColorStop(0, '#f3dfcc');
      bodyG.addColorStop(0.55, '#fff6eb');
      bodyG.addColorStop(1, '#e0c4ad');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(192, 172);
      ctx.lineTo(418, 126);
      ctx.lineTo(418, 250);
      ctx.lineTo(192, 250);
      ctx.closePath();
      ctx.fill();

      // Perspective caramelized / glossy crimson berry top
      const topG = ctx.createLinearGradient(192, 120, 418, 170);
      topG.addColorStop(0, '#c83456');
      topG.addColorStop(0.5, '#9e1f3e');
      topG.addColorStop(1, '#681028');
      ctx.fillStyle = topG;
      ctx.beginPath();
      ctx.moveTo(192, 172);
      ctx.lineTo(348, 102);
      ctx.lineTo(418, 126);
      ctx.closePath();
      ctx.fill();

      // Glossy berry coulis drips down the front face
      ctx.fillStyle = '#b42648';
      ctx.beginPath();
      ctx.moveTo(192, 172);
      ctx.lineTo(418, 126);
      ctx.lineTo(418, 146);
      ctx.quadraticCurveTo(395, 178, 378, 148);
      ctx.quadraticCurveTo(352, 198, 332, 156);
      ctx.quadraticCurveTo(304, 186, 282, 162);
      ctx.quadraticCurveTo(248, 206, 224, 174);
      ctx.quadraticCurveTo(205, 190, 192, 184);
      ctx.closePath();
      ctx.fill();

      // Plump 3D raspberries + specular highlights
      [[340, 114, 15], [312, 126, 13], [364, 126, 12]].forEach(([bx, by, br]) => {
        const rg = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, br);
        rg.addColorStop(0, '#ff6a8c');
        rg.addColorStop(0.55, '#a81c3e');
        rg.addColorStop(1, '#4d081a');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, Math.PI * 2);
        ctx.fill();
      });

      // Tiny glowing jasmine flower beside the plate
      ctx.save();
      ctx.translate(152, 294);
      for (let p = 0; p < 5; p++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.fillStyle = 'rgba(255, 248, 238, 0.9)';
        ctx.beginPath();
        ctx.ellipse(0, -10, 4.2, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e7c37c';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (scene === 'hug') {
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.48, 18, W * 0.5, H * 0.5, W * 0.68);
      bg.addColorStop(0, '#9e2e52');
      bg.addColorStop(0.42, '#4a142c');
      bg.addColorStop(0.78, '#1d0816');
      bg.addColorStop(1, '#0b040c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      drawBokeh(28, 'rgba(255, 224, 165, 0.3)', 'rgba(255, 178, 202, 0.24)');

      // Luminous intertwined rose-gold aurora ribbons + radiant heart core
      const halo = ctx.createRadialGradient(W * 0.5, H * 0.5, 8, W * 0.5, H * 0.5, 145);
      halo.addColorStop(0, 'rgba(255, 240, 212, 0.72)');
      halo.addColorStop(0.45, 'rgba(232, 158, 173, 0.34)');
      halo.addColorStop(1, 'transparent');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, 145, 0, Math.PI * 2);
      ctx.fill();

      // Flowing silk light ribbons meeting at center
      for (let r = 0; r < 3; r++) {
        ctx.strokeStyle = r === 0 ? 'rgba(255, 244, 224, 0.55)' : (r === 1 ? 'rgba(231, 195, 124, 0.45)' : 'rgba(232, 158, 173, 0.45)');
        ctx.lineWidth = 2.4 - r * 0.5;
        ctx.beginPath();
        ctx.moveTo(40, H * (0.68 - r * 0.08));
        ctx.bezierCurveTo(200, H * (0.28 + r * 0.1), 440, H * (0.72 - r * 0.1), W - 40, H * (0.34 + r * 0.08));
        ctx.stroke();
      }

      // Sculpted glowing multi-layer glass heart centerpiece
      drawHeartShape(ctx, W * 0.5, H * 0.53, 56, 0, '232, 158, 173', 0.42);
      drawHeartShape(ctx, W * 0.5, H * 0.53, 38, 0, '255, 232, 200', 0.78);
      drawHeartShape(ctx, W * 0.5, H * 0.53, 20, 0, '255, 248, 238', 0.95);
    } else if (scene === 'yks') {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#0a1026');
      bg.addColorStop(0.55, '#1e112b');
      bg.addColorStop(1, '#120814');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Arched starry night window
      ctx.fillStyle = '#070b1a';
      ctx.beginPath();
      ctx.roundRect(350, 26, 230, 200, [115, 115, 6, 6]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(231,195,124,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#e7c37c' : '#fff8ee';
        ctx.beginPath();
        ctx.arc(372 + ((i * 53) % 186), 46 + ((i * 37) % 158), (i % 3) * 0.6 + 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm study desk + glowing vintage lamp pool
      const lamp = ctx.createRadialGradient(175, 178, 12, 185, 220, 230);
      lamp.addColorStop(0, 'rgba(255, 224, 148, 0.56)');
      lamp.addColorStop(0.5, 'rgba(232, 158, 120, 0.18)');
      lamp.addColorStop(1, 'transparent');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#251118';
      ctx.fillRect(0, 250, W, 110);

      // Open notebook
      ctx.fillStyle = '#f5eadb';
      ctx.beginPath();
      ctx.moveTo(118, 294); ctx.lineTo(252, 262); ctx.lineTo(318, 286); ctx.lineTo(182, 326);
      ctx.closePath();
      ctx.fill();

      // Softly glowing phone & rising message sparks
      ctx.fillStyle = '#1b1122';
      ctx.beginPath();
      ctx.roundRect(340, 268, 56, 34, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(232, 158, 173, 0.85)';
      ctx.beginPath();
      ctx.roundRect(346, 273, 44, 24, 4);
      ctx.fill();
      drawBokeh(14, 'rgba(231, 195, 124, 0.3)', 'rgba(232, 158, 173, 0.25)');
    } else if (scene === 'midnight') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070e28');
      bg.addColorStop(0.65, '#18183c');
      bg.addColorStop(1, '#120a1c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Stars
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = i % 4 === 0 ? 'rgba(231,195,124,0.85)' : 'rgba(255,248,238,0.75)';
        ctx.beginPath();
        ctx.arc((i * 97) % W, (i * 53) % (H * 0.85), (i % 3) * 0.6 + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing crescent moon (transparent inner curve via offscreen)
      const mg = ctx.createRadialGradient(210, 126, 10, 210, 126, 130);
      mg.addColorStop(0, 'rgba(255, 242, 198, 0.5)');
      mg.addColorStop(0.5, 'rgba(231, 195, 124, 0.14)');
      mg.addColorStop(1, 'transparent');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(210, 126, 130, 0, Math.PI * 2);
      ctx.fill();

      const mc = document.createElement('canvas');
      mc.width = 140; mc.height = 140;
      const mctx = mc.getContext('2d');
      mctx.fillStyle = '#fff8e2';
      mctx.beginPath(); mctx.arc(70, 70, 48, 0, Math.PI * 2); mctx.fill();
      mctx.globalCompositeOperation = 'destination-out';
      mctx.beginPath(); mctx.arc(92, 60, 44, 0, Math.PI * 2); mctx.fill();
      ctx.drawImage(mc, 140, 56);

      // Flowing sheer curtains on left & right + gentle soundwaves
      ctx.fillStyle = 'rgba(24, 12, 32, 0.72)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(118, 0); ctx.quadraticCurveTo(84, 175, 138, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 118, 0); ctx.quadraticCurveTo(W - 84, 175, W - 138, H); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      ctx.strokeStyle = 'rgba(232, 158, 173, 0.48)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(295, 210);
      ctx.bezierCurveTo(355, 165, 415, 245, 495, 195);
      ctx.stroke();
    } else if (scene === 'balloon') {
      // Deep starry December night sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#070b1e');
      sky.addColorStop(0.58, '#1e1230');
      sky.addColorStop(1, '#321629');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      drawBokeh(18, 'rgba(231, 195, 124, 0.22)', 'rgba(232, 158, 173, 0.18)');

      // Stars
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(231,195,124,0.85)' : 'rgba(255,248,238,0.8)';
        ctx.beginPath();
        ctx.arc((i * 101) % W, (i * 57) % (H * 0.78), (i % 2) * 0.7 + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft warm glow behind the rising wish balloon
      const bx = W * 0.52;
      const by = H * 0.36;
      const halo = ctx.createRadialGradient(bx, by, 10, bx, by, 130);
      halo.addColorStop(0, 'rgba(232, 158, 173, 0.45)');
      halo.addColorStop(0.5, 'rgba(231, 195, 124, 0.16)');
      halo.addColorStop(1, 'transparent');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, 130, 0, Math.PI * 2);
      ctx.fill();

      // Long flowing golden balloon string drifting downward
      ctx.strokeStyle = 'rgba(231, 195, 124, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by + 68);
      ctx.bezierCurveTo(bx - 26, by + 118, bx + 28, by + 158, bx - 8, H + 10);
      ctx.stroke();

      // Glossy 3D crimson-rose helium wish balloon
      const bg = ctx.createRadialGradient(bx - 18, by - 22, 6, bx, by, 68);
      bg.addColorStop(0, '#ffcad8');
      bg.addColorStop(0.32, '#e26a88');
      bg.addColorStop(0.75, '#9b2444');
      bg.addColorStop(1, '#540d22');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(bx, by, 52, 64, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Specular glass highlight on balloon
      ctx.fillStyle = 'rgba(255, 250, 244, 0.42)';
      ctx.beginPath();
      ctx.ellipse(bx - 20, by - 22, 10, 22, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Balloon knot
      ctx.fillStyle = '#9b2444';
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + 63);
      ctx.lineTo(bx + 6, by + 63);
      ctx.lineTo(bx, by + 72);
      ctx.closePath();
      ctx.fill();

      // Silhouetted horizon hills at bottom
      ctx.fillStyle = 'rgba(11, 6, 16, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.84);
      ctx.quadraticCurveTo(W * 0.3, H * 0.74, W * 0.62, H * 0.82);
      ctx.quadraticCurveTo(W * 0.84, H * 0.76, W, H * 0.83);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    } else if (scene === 'future') {
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.66);
      sky.addColorStop(0, '#0a0b22');
      sky.addColorStop(0.55, '#3b1b3e');
      sky.addColorStop(1, '#c97668');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H * 0.66);

      const sea = ctx.createLinearGradient(0, H * 0.66, 0, H);
      sea.addColorStop(0, '#462139');
      sea.addColorStop(1, '#0d0714');
      ctx.fillStyle = sea;
      ctx.fillRect(0, H * 0.66, W, H * 0.34);

      // Dawn sun/star glow on horizon
      const dg = ctx.createRadialGradient(W * 0.5, H * 0.64, 6, W * 0.5, H * 0.64, 190);
      dg.addColorStop(0, 'rgba(255, 242, 200, 0.85)');
      dg.addColorStop(0.4, 'rgba(232, 158, 173, 0.35)');
      dg.addColorStop(1, 'transparent');
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);

      // Distant mountains
      ctx.fillStyle = '#1b0d20';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.66);
      ctx.lineTo(135, H * 0.54);
      ctx.lineTo(260, H * 0.64);
      ctx.lineTo(420, H * 0.56);
      ctx.lineTo(540, H * 0.63);
      ctx.lineTo(W, H * 0.58);
      ctx.lineTo(W, H * 0.66);
      ctx.closePath();
      ctx.fill();

      // Shimmering reflection on water
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = `rgba(255, 232, 185, ${0.55 - i * 0.045})`;
        ctx.beginPath();
        ctx.ellipse(W * 0.5, H * 0.69 + i * 11, 58 - i * 4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Stars overhead
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = '#fff8ee';
        ctx.beginPath();
        ctx.arc((i * 113) % W, (i * 41) % (H * 0.45), (i % 2) + 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  document.querySelectorAll('.pc-art-canvas').forEach((cv) => {
    paintMemoryScene(cv, cv.dataset.scene);
  });

  const memoryNotes = [
    'Binlerce mesajın arasında kalbimin ilk kez durup baktığı yer.',
    'Gece yarılarını sabaha bağlayan sesin, mesafeyi unutturan en güzel sığınak.',
    'O gün ekrandan çıkıp gerçeğe dönüştün; zaman o sarılmada durdu.',
    'İki elin bir ipteki sıcaklığı ve gökyüzüne emanet edilen sessiz bir dua.',
    'Skor tabelası hiç önemli değildi; önemli olan senin kahkahanın yankısıydı.',
    'En sıradan günde bile yan yana yürümek her şeyi özel kılmaya yetti.',
    'İçine emeğini ve sevgini kattığın o dilim, hayatımın en tatlı hatırası.',
    'Hikayemizin en güzel sayfaları hâlâ önümüzde yazılmayı bekliyor.'
  ];

  const filterPills = Array.from(document.querySelectorAll('.filter-pill'));
  const memoryBento = document.getElementById('memory-bento');
  const postcards = Array.from(document.querySelectorAll('.postcard'));

  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const f = pill.dataset.filter;
      filterPills.forEach((p) => {
        const active = p === pill;
        p.classList.toggle('active', active);
        p.setAttribute('aria-selected', String(active));
      });
      memoryBento.classList.toggle('is-filtered', f !== 'all');
      postcards.forEach((card) => {
        card.classList.toggle('is-filtered-out', !(f === 'all' || card.dataset.cat === f));
      });
    });
  });

  const memoryModal = document.getElementById('memory-modal');
  const modalBanner = document.getElementById('modal-banner');
  const modalDate = document.getElementById('modal-date');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalNote = document.getElementById('modal-note');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  let activeModalIdx = 0;

  function openModal(idx) {
    activeModalIdx = (idx + postcards.length) % postcards.length;
    const card = postcards[activeModalIdx];
    const srcCanvas = card.querySelector('.pc-banner canvas');
    const srcImg = card.querySelector('.pc-banner img');
    modalBanner.innerHTML = '';
    if (srcImg) {
      const img = document.createElement('img');
      img.src = srcImg.src;
      img.alt = '';
      modalBanner.appendChild(img);
    } else if (srcCanvas) {
      const cv = document.createElement('canvas');
      paintMemoryScene(cv, srcCanvas.dataset.scene);
      modalBanner.appendChild(cv);
    }
    modalDate.textContent = card.querySelector('.mc-date').textContent;
    modalTitle.textContent = card.querySelector('.mc-title').textContent;
    modalDesc.textContent = card.querySelector('.mc-desc').textContent;
    modalNote.textContent = memoryNotes[activeModalIdx];
    memoryModal.classList.remove('hidden');
    modalCloseBtn.focus();
  }

  function closeModal() { memoryModal.classList.add('hidden'); }

  postcards.forEach((card) => card.addEventListener('click', () => openModal(Number(card.dataset.index))));
  modalCloseBtn.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', closeModal);
  document.getElementById('modal-prev-btn').addEventListener('click', () => openModal(activeModalIdx - 1));
  document.getElementById('modal-next-btn').addEventListener('click', () => openModal(activeModalIdx + 1));

  document.addEventListener('keydown', (e) => {
    if (memoryModal.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowLeft') openModal(activeModalIdx - 1);
    if (e.key === 'ArrowRight') openModal(activeModalIdx + 1);
  });

  // =========================================================================
  // 7. COUNTDOWN OBSERVATORY CLOCK
  // =========================================================================
  const events = [
    { name: '11 Haziran — Yıldönümümüze', month: 6, day: 11, label: 'Yıldönümüne kaç gün' },
    { name: "12 Haziran — Yasemin'in Doğum Günü", month: 6, day: 12, label: 'Doğum gününe kaç gün' },
    { name: '24 Ekim — İlk Buluşma Yıldönümü', month: 10, day: 24, label: 'İlk buluşmaya kaç gün' }
  ];
  let currentEventIdx = 0;
  const cdTabs = Array.from(document.querySelectorAll('.ctab'));
  const cdOrbitArc = document.getElementById('cd-orbit-arc');
  const cdOrbitStar = document.getElementById('cd-orbit-star');
  const cdPct = document.getElementById('cd-pct');
  const cdYearCaption = document.getElementById('cd-year-caption');
  const ORBIT_C = 2 * Math.PI * 82;

  function updateCountdown() {
    const now = new Date();
    const ev = events[currentEventIdx];
    let target = new Date(now.getFullYear(), ev.month - 1, ev.day);
    if (target <= now) target = new Date(now.getFullYear() + 1, ev.month - 1, ev.day);
    const prev = new Date(target.getFullYear() - 1, ev.month - 1, ev.day);
    const diff = Math.max(0, target - now);

    document.getElementById('cd-days').textContent = String(Math.floor(diff / 86400000)).padStart(2, '0');
    document.getElementById('cd-hours').textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0');
    document.getElementById('cd-mins').textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    document.getElementById('cd-secs').textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');

    const ratio = Math.min(1, Math.max(0, (now - prev) / Math.max(1, target - prev)));
    const pctInt = Math.round(ratio * 100);
    cdPct.textContent = `${pctInt}%`;
    cdYearCaption.textContent = `Yıllık döngüde %${pctInt} tamamlandı`;
    cdOrbitArc.setAttribute('stroke-dashoffset', (ORBIT_C * (1 - ratio)).toFixed(2));
    const ang = ratio * Math.PI * 2 - Math.PI / 2;
    cdOrbitStar.setAttribute('cx', (110 + 82 * Math.cos(ang)).toFixed(2));
    cdOrbitStar.setAttribute('cy', (110 + 82 * Math.sin(ang)).toFixed(2));
  }

  cdTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      currentEventIdx = Number(tab.dataset.event);
      cdTabs.forEach((t) => {
        const a = t === tab;
        t.classList.toggle('active', a);
        t.setAttribute('aria-selected', String(a));
      });
      document.getElementById('cd-event-name').textContent = events[currentEventIdx].name;
      document.getElementById('cd-label').textContent = events[currentEventIdx].label;
      updateCountdown();
    });
  });
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // =========================================================================
  // 8. WAX-SEALED 3D ENVELOPE & HEIRLOOM PARCHMENT
  // =========================================================================
  const envelopeWrapper = document.getElementById('envelope-wrapper');
  const openLetterBtn = document.getElementById('open-letter-btn');
  const closeLetterBtn = document.getElementById('close-letter-btn');
  const letterPaper = document.getElementById('letter-paper');

  openLetterBtn.addEventListener('click', () => {
    openLetterBtn.classList.add('is-opening');
    openLetterBtn.setAttribute('aria-expanded', 'true');
    const r = openLetterBtn.getBoundingClientRect();
    spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 34, 'gold');
    setTimeout(() => {
      envelopeWrapper.classList.add('hidden');
      letterPaper.hidden = false;
      openLetterBtn.classList.remove('is-opening');
    }, prefersReducedMotion ? 10 : 400);
  });

  closeLetterBtn.addEventListener('click', () => {
    letterPaper.hidden = true;
    envelopeWrapper.classList.remove('hidden');
    openLetterBtn.setAttribute('aria-expanded', 'false');
    openLetterBtn.focus();
  });

  // =========================================================================
  // 9. STATS MONUMENT & 3D FLIPPING REASON CARD
  // =========================================================================
  const statsGrid = document.getElementById('stats-grid');
  let statsDone = false;

  function animNum(el, target, ms) {
    if (prefersReducedMotion) { el.textContent = String(target); return; }
    const t0 = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - t0) / ms);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  const statsObs = new IntersectionObserver((entries) => {
    if (statsDone) return;
    if (entries.some((e) => e.isIntersecting)) {
      statsDone = true;
      const diffMs = Math.max(0, Date.now() - relationshipStart.getTime());
      animNum(document.getElementById('s1'), 3, 700);
      animNum(document.getElementById('s2'), 1, 500);
      animNum(document.getElementById('s3'), Math.max(1, Math.floor(diffMs / 86400000)), 1100);
      document.getElementById('s3-hours').textContent = `${Math.floor(diffMs / 3600000).toLocaleString('tr-TR')} saat`;
      statsObs.disconnect();
    }
  }, { threshold: 0.25 });
  statsObs.observe(statsGrid);

  const reasons = [
    'Binlerce kişilik YKS grubunda bile mesajlarının arasından kalbime dokunan o sıcaklığın için.',
    'Geç saatlere kadar konuşurken sesinin her mesafeyi tek cümlede eritmesi için.',
    '24 Ekim’de ilk sarılışımızda bütün bekleyişleri tek bir ana sığdırdığın için.',
    '24 Aralık gecesi el ele tutup gökyüzüne bıraktığımız o dilek balonundaki umudun için.',
    'Bowling’de gülüşünle sıradan bir oyunu bile hayatımın en güzel anısına çevirdiğin için.',
    'Askılıklar arasında gezerken bile yanındayken dünyanın en huzurlu yerinde hissettirdiğin için.',
    'Emeğini ve sevgini katıp yaptığın o cheesecake’teki ince düşüncen için.',
    'Konya’da olsan da her gece aynı aya bakıp aynı kalpte buluşabilmemiz için.'
  ];
  let reasonIdx = 0;
  const reasonCard3d = document.getElementById('reason-card-3d');
  const reasonText = document.getElementById('reason-text');
  const reasonIndex = document.getElementById('reason-index');
  const reasonDots = document.getElementById('reason-dots');

  reasons.forEach((_, i) => {
    const dot = document.createElement('span');
    if (i === 0) dot.classList.add('active');
    reasonDots.appendChild(dot);
  });
  reasonText.textContent = `“${reasons[0]}”`;

  document.getElementById('next-reason-btn').addEventListener('click', () => {
    reasonIdx = (reasonIdx + 1) % reasons.length;
    if (prefersReducedMotion) {
      reasonText.textContent = `“${reasons[reasonIdx]}”`;
      reasonIndex.textContent = `${reasonIdx + 1} / ${reasons.length}`;
      Array.from(reasonDots.children).forEach((d, i) => d.classList.toggle('active', i === reasonIdx));
      return;
    }
    reasonCard3d.classList.add('is-flipping');
    setTimeout(() => {
      reasonText.textContent = `“${reasons[reasonIdx]}”`;
      reasonIndex.textContent = `${reasonIdx + 1} / ${reasons.length}`;
      Array.from(reasonDots.children).forEach((d, i) => d.classList.toggle('active', i === reasonIdx));
      reasonCard3d.classList.remove('is-flipping');
    }, 320);
  });

  // =========================================================================
  // 10. LIVE INTERACTIVE CANVAS SKY LANTERN FESTIVAL WITH WATER REFLECTION
  // =========================================================================
  const WISH_KEY = 'yaso_wishes_v1';
  const lanternCanvas = document.getElementById('lantern-canvas');
  const lCtx = lanternCanvas.getContext('2d');
  const festivalStage = document.getElementById('festival-stage');
  const wishForm = document.getElementById('wish-form');
  const wishInput = document.getElementById('wish-input');
  const savedWishesWrap = document.getElementById('saved-wishes-wrap');
  const savedWishesList = document.getElementById('saved-wishes-list');

  let lW = 700;
  let lH = 360;
  const skyLanterns = [];
  const heroLanterns = [];

  function initLanternCanvas() {
    const rect = festivalStage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    lW = Math.max(300, Math.round(rect.width || 700));
    lH = Math.max(260, Math.round(rect.height || 360));
    lanternCanvas.width = Math.floor(lW * dpr);
    lanternCanvas.height = Math.floor(lH * dpr);
    lCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!skyLanterns.length) {
      for (let i = 0; i < 18; i++) {
        skyLanterns.push(makeAmbientLantern(Math.random() * lH * 0.72));
      }
    }
  }

  function makeAmbientLantern(yPos) {
    const depth = Math.random() * 0.8 + 0.25;
    return {
      x: Math.random() * lW,
      y: yPos,
      scale: depth,
      vy: (0.14 + depth * 0.28),
      sway: Math.random() * Math.PI * 2,
      flicker: Math.random() * Math.PI * 2
    };
  }

  function loadWishes() {
    try {
      const parsed = JSON.parse(localStorage.getItem(WISH_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(-6) : [];
    } catch { return []; }
  }

  function saveWish(text) {
    try {
      const list = loadWishes();
      list.push(text);
      localStorage.setItem(WISH_KEY, JSON.stringify(list.slice(-6)));
    } catch { /* ignore */ }
  }

  function renderSavedWishes() {
    const wishes = loadWishes();
    savedWishesList.innerHTML = '';
    if (!wishes.length) { savedWishesWrap.classList.add('hidden'); return; }
    savedWishesWrap.classList.remove('hidden');
    wishes.forEach((w) => {
      const chip = document.createElement('span');
      chip.className = 'wish-chip';
      chip.textContent = w;
      savedWishesList.appendChild(chip);
    });
  }

  function launchFestivalLantern(text, xPos) {
    heroLanterns.push({
      x: xPos !== undefined ? xPos : lW * (0.35 + Math.random() * 0.3),
      y: lH * 0.72,
      vy: 0.65,
      scale: 1.45,
      sway: Math.random() * 6.28,
      text: text || ''
    });
    const rect = festivalStage.getBoundingClientRect();
    spawnBurst(rect.left + rect.width * 0.5, rect.top + rect.height * 0.6, 26, 'gold');
  }

  festivalStage.addEventListener('click', (e) => {
    const rect = festivalStage.getBoundingClientRect();
    launchFestivalLantern('', e.clientX - rect.left);
  });

  wishForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = wishInput.value.trim() || 'Mutluluk diliyorum';
    saveWish(text);
    renderSavedWishes();
    launchFestivalLantern(text);
    wishInput.value = '';
    const sub = document.getElementById('wish-dedication-sub');
    if (sub) {
      sub.classList.add('is-blessed');
      setTimeout(() => sub.classList.remove('is-blessed'), 1800);
    }
  });
  renderSavedWishes();
  initLanternCanvas();

  function drawSingleLantern(ctx, x, y, s, flicker, label) {
    const w = 20 * s;
    const h = 28 * s;
    const glowR = 38 * s * (0.92 + 0.08 * Math.sin(flicker));

    // Warm fiery lantern aura
    const g = ctx.createRadialGradient(x, y, 1, x, y, glowR);
    g.addColorStop(0, 'rgba(255, 238, 178, 0.62)');
    g.addColorStop(0.45, 'rgba(235, 160, 82, 0.25)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Translucent glowing paper sky lantern (dilek feneri)
    const bg = ctx.createRadialGradient(x, y + h * 0.14, 1, x, y, h * 0.78);
    bg.addColorStop(0, '#fffce2');
    bg.addColorStop(0.42, '#f6be68');
    bg.addColorStop(0.82, '#c8603a');
    bg.addColorStop(1, '#7a2628');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.52, y - h * 0.16);
    ctx.quadraticCurveTo(x - w * 0.56, y - h * 0.58, x, y - h * 0.6);
    ctx.quadraticCurveTo(x + w * 0.56, y - h * 0.58, x + w * 0.52, y - h * 0.16);
    ctx.lineTo(x + w * 0.34, y + h * 0.46);
    ctx.lineTo(x - w * 0.34, y + h * 0.46);
    ctx.closePath();
    ctx.fill();

    // Subtle paper rib lines
    ctx.strokeStyle = 'rgba(255, 244, 210, 0.32)';
    ctx.lineWidth = Math.max(0.6, 0.8 * s);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.22, y - h * 0.55);
    ctx.quadraticCurveTo(x - w * 0.26, y, x - w * 0.16, y + h * 0.46);
    ctx.moveTo(x + w * 0.22, y - h * 0.55);
    ctx.quadraticCurveTo(x + w * 0.26, y, x + w * 0.16, y + h * 0.46);
    ctx.stroke();

    // Rim & glowing internal flame
    ctx.strokeStyle = 'rgba(110, 42, 24, 0.7)';
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.46, w * 0.34, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fffef0';
    ctx.beginPath();
    ctx.arc(x, y + h * 0.36, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.font = 'italic 14px "Cormorant Garamond", Georgia, serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(11, 6, 16, 0.82)';
      ctx.beginPath();
      ctx.roundRect(x - tw / 2 - 12, y + h * 0.62, tw + 24, 24, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(231, 195, 124, 0.48)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fff8ee';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y + h * 0.62 + 16);
    }
  }

  function renderLanternFestival(timeSec) {
    const horizonY = lH * 0.76;

    // Twilight sky gradient
    const sky = lCtx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#070b1c');
    sky.addColorStop(0.6, '#14132a');
    sky.addColorStop(1, '#2a182d');
    lCtx.fillStyle = sky;
    lCtx.fillRect(0, 0, lW, horizonY);

    // Calm horizon lake
    const water = lCtx.createLinearGradient(0, horizonY, 0, lH);
    water.addColorStop(0, '#171022');
    water.addColorStop(1, '#08050d');
    lCtx.fillStyle = water;
    lCtx.fillRect(0, horizonY, lW, lH - horizonY);

    // Update & draw lanterns + rippled water reflections
    const all = [...skyLanterns, ...heroLanterns];
    for (let i = 0; i < skyLanterns.length; i++) {
      const lt = skyLanterns[i];
      if (!prefersReducedMotion) {
        lt.y -= lt.vy;
        lt.x += Math.sin(timeSec * 0.7 + lt.sway) * 0.18;
        if (lt.y < -30) {
          lt.y = horizonY - 6;
          lt.x = Math.random() * lW;
        }
      }
      drawSingleLantern(lCtx, lt.x, lt.y, lt.scale, timeSec * 4 + lt.flicker, '');
    }

    for (let i = heroLanterns.length - 1; i >= 0; i--) {
      const h = heroLanterns[i];
      h.y -= h.vy;
      h.x += Math.sin(timeSec * 1.1 + h.sway) * 0.3;
      h.scale = Math.max(0.7, h.scale - 0.0018);
      drawSingleLantern(lCtx, h.x, h.y, h.scale, timeSec * 5 + h.sway, h.text);
      if (h.y < -60) heroLanterns.splice(i, 1);
    }

    // Soft silhouetted horizon hills
    lCtx.fillStyle = '#0c0713';
    lCtx.beginPath();
    lCtx.moveTo(0, horizonY);
    lCtx.quadraticCurveTo(lW * 0.25, horizonY - 22, lW * 0.5, horizonY - 8);
    lCtx.quadraticCurveTo(lW * 0.78, horizonY - 24, lW, horizonY - 6);
    lCtx.lineTo(lW, horizonY + 2);
    lCtx.lineTo(0, horizonY + 2);
    lCtx.closePath();
    lCtx.fill();

    // Rippled golden water reflections beneath every lantern
    lCtx.save();
    for (let i = 0; i < all.length; i++) {
      const lt = all[i];
      if (lt.y < 0 || lt.y > horizonY) continue;
      const distFromH = horizonY - lt.y;
      const refY = horizonY + 8 + distFromH * 0.28;
      if (refY > lH) continue;
      const alpha = Math.max(0.05, 0.34 - distFromH / (horizonY * 1.4)) * lt.scale;
      for (let r = 0; r < 3; r++) {
        const rx = lt.x + Math.sin(timeSec * 2.2 + r * 1.7 + lt.sway) * 6;
        const rw = (14 + r * 6) * lt.scale;
        lCtx.fillStyle = `rgba(242, 184, 102, ${alpha / (r + 1)})`;
        lCtx.beginPath();
        lCtx.ellipse(rx, refY + r * 6, rw, 1.8, 0, 0, Math.PI * 2);
        lCtx.fill();
      }
    }
    lCtx.restore();
  }

  // =========================================================================
  // 11. PAINTERLY 2-TIER PATISSERIE CAKE & 21 REAL-PHYSICS VOLUMETRIC CANDLES
  // =========================================================================
  const cakeCanvas = document.getElementById('cake-canvas');
  const cCtx = cakeCanvas.getContext('2d');
  const cakeWrap = document.getElementById('cake-canvas-wrap');
  const hitboxesEl = document.getElementById('candle-hitboxes');
  const blowAllBtn = document.getElementById('blow-all-btn');
  const relightBtn = document.getElementById('relight-btn');
  const birthdayCounter = document.getElementById('birthday-counter');
  const birthdayMessage = document.getElementById('birthday-message');

  const CAKE_W = 560;
  const CAKE_H = 390;
  const candles = [];
  const smokeWisps = [];
  let breezeForce = 0;
  let celebrated = false;

  // Build 21 candles in two curved 3D perspective arcs strictly inside the top cake oval (x: 158..402)
  function buildCandles() {
    candles.length = 0;
    hitboxesEl.innerHTML = '';

    // Back arc: 10 candles
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const angle = Math.PI + t * Math.PI; // back half of ellipse
      const x = 280 + Math.cos(angle) * 102;
      const y = 178 + Math.sin(angle) * 11;
      candles.push({ id: i, x, y, h: 46, lit: true, lean: 0, phase: Math.random() * 6.28, row: 'back' });
    }
    // Front arc: 11 candles
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const angle = t * Math.PI; // front half of ellipse
      const x = 280 - Math.cos(angle) * 112;
      const y = 186 + Math.sin(angle) * 14;
      candles.push({ id: 10 + i, x, y, h: 44, lit: true, lean: 0, phase: Math.random() * 6.28, row: 'front' });
    }

    candles.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'candle-hit';
      btn.style.left = `${(c.x / CAKE_W) * 100}%`;
      btn.style.top = `${(c.y / CAKE_H) * 100}%`;
      btn.setAttribute('aria-label', `${c.id + 1}. mum — söndürmek için dokun`);
      btn.addEventListener('click', () => blowOutCandle(c));
      hitboxesEl.appendChild(btn);
    });
  }

  function resizeCakeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cakeCanvas.width = Math.floor(CAKE_W * dpr);
    cakeCanvas.height = Math.floor(CAKE_H * dpr);
    cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function blowOutCandle(c) {
    if (!c.lit) return;
    c.lit = false;
    const rect = cakeWrap.getBoundingClientRect();
    const screenX = rect.left + (c.x / CAKE_W) * rect.width;
    const screenY = rect.top + ((c.y - c.h) / CAKE_H) * rect.height;
    spawnHearts(screenX, screenY, 3, 0.7);
    for (let s = 0; s < 5; s++) {
      smokeWisps.push({
        x: c.x + (Math.random() - 0.5) * 3,
        y: c.y - c.h - 8,
        vx: (Math.random() - 0.3) * 0.45 + breezeForce * 0.2,
        vy: -(0.6 + Math.random() * 0.55),
        r: 3 + Math.random() * 3,
        alpha: 0.55,
        wobble: Math.random() * 6.28
      });
    }
    updateBirthdayStatus();
  }

  function updateBirthdayStatus() {
    const remaining = candles.filter((c) => c.lit).length;
    if (remaining > 0) {
      birthdayCounter.textContent = `${remaining} mum yanıyor — mumlara dokun veya üzerinden kaydır`;
    } else {
      birthdayCounter.textContent = 'Tüm mumlar üflendi — dileğin kabul olsun';
      if (!celebrated) {
        celebrated = true;
        birthdayMessage.classList.add('show');
        blowAllBtn.classList.add('hidden');
        relightBtn.classList.remove('hidden');
        launchGrandFireworks();
      }
    }
  }

  // Breeze swipe interaction across candles
  let swipingCake = false;
  let lastSwipeX = 0;
  cakeWrap.addEventListener('pointerdown', (e) => { swipingCake = true; lastSwipeX = e.clientX; });
  window.addEventListener('pointerup', () => { swipingCake = false; });
  cakeWrap.addEventListener('pointermove', (e) => {
    const r = cakeWrap.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * CAKE_W;
    const py = ((e.clientY - r.top) / r.height) * CAKE_H;
    const dx = e.clientX - lastSwipeX;
    lastSwipeX = e.clientX;
    breezeForce = Math.max(-2.5, Math.min(2.5, dx * 0.14));

    if (swipingCake) {
      candles.forEach((c) => {
        if (c.lit && Math.abs(c.x - px) < 20 && py > c.y - c.h - 32 && py < c.y + 8) {
          blowOutCandle(c);
        }
      });
    }
  });

  blowAllBtn.addEventListener('click', () => {
    const lit = candles.filter((c) => c.lit);
    breezeForce = 2.8;
    lit.forEach((c, idx) => {
      setTimeout(() => blowOutCandle(c), prefersReducedMotion ? 0 : idx * 45);
    });
  });

  relightBtn.addEventListener('click', () => {
    celebrated = false;
    candles.forEach((c) => { c.lit = true; });
    birthdayMessage.classList.remove('show');
    relightBtn.classList.add('hidden');
    blowAllBtn.classList.remove('hidden');
    updateBirthdayStatus();
    const r = cakeWrap.getBoundingClientRect();
    spawnBurst(r.left + r.width * 0.5, r.top + r.height * 0.35, 24, 'gold');
  });

  function renderCake(timeSec) {
    cCtx.clearRect(0, 0, CAKE_W, CAKE_H);
    breezeForce *= 0.92;

    const litCount = candles.filter((c) => c.lit).length;
    const lightRatio = litCount / 21;

    // 1. Dynamic warm candlelight room bloom
    if (lightRatio > 0.01) {
      const roomGlow = cCtx.createRadialGradient(280, 150, 18, 280, 175, 260);
      roomGlow.addColorStop(0, `rgba(255, 214, 128, ${0.28 * lightRatio})`);
      roomGlow.addColorStop(0.5, `rgba(232, 130, 136, ${0.12 * lightRatio})`);
      roomGlow.addColorStop(1, 'transparent');
      cCtx.fillStyle = roomGlow;
      cCtx.fillRect(0, 0, CAKE_W, CAKE_H);
    }

    // 2. Pedestal shadow & ornate marble-brass stand
    cCtx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    cCtx.beginPath();
    cCtx.ellipse(280, 368, 172, 13, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Pedestal foot & stem
    const stemG = cCtx.createLinearGradient(236, 332, 324, 366);
    stemG.addColorStop(0, '#4f303c');
    stemG.addColorStop(0.5, '#8c6652');
    stemG.addColorStop(1, '#2c1620');
    cCtx.fillStyle = stemG;
    cCtx.beginPath();
    cCtx.moveTo(254, 336);
    cCtx.lineTo(306, 336);
    cCtx.quadraticCurveTo(316, 356, 344, 364);
    cCtx.lineTo(216, 364);
    cCtx.quadraticCurveTo(244, 356, 254, 336);
    cCtx.closePath();
    cCtx.fill();

    // Platter dish
    const platG = cCtx.createLinearGradient(74, 324, 486, 324);
    platG.addColorStop(0, '#6a4b38');
    platG.addColorStop(0.28, '#e7c37c');
    platG.addColorStop(0.5, '#fff8ee');
    platG.addColorStop(0.72, '#e7c37c');
    platG.addColorStop(1, '#5c3f30');
    cCtx.fillStyle = platG;
    cCtx.beginPath();
    cCtx.ellipse(280, 330, 206, 22, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.fillStyle = '#24111b';
    cCtx.beginPath();
    cCtx.ellipse(280, 326, 198, 18, 0, 0, Math.PI * 2);
    cCtx.fill();

    // 3. Bottom Tier (3D shaded crimson-velvet patisserie cylinder)
    const botSide = cCtx.createLinearGradient(110, 250, 450, 250);
    botSide.addColorStop(0, '#5a192e');
    botSide.addColorStop(0.28, '#a83c59');
    botSide.addColorStop(0.55, '#c45470');
    botSide.addColorStop(0.82, '#8b2944');
    botSide.addColorStop(1, '#4c1324');
    cCtx.fillStyle = botSide;
    cCtx.beginPath();
    cCtx.moveTo(110, 250);
    cCtx.lineTo(110, 316);
    cCtx.ellipse(280, 316, 170, 21, 0, Math.PI, 0, true);
    cCtx.lineTo(450, 250);
    cCtx.closePath();
    cCtx.fill();

    // Gold leaf ribbon on bottom tier
    cCtx.strokeStyle = 'rgba(231, 195, 124, 0.78)';
    cCtx.lineWidth = 2.4;
    cCtx.beginPath();
    cCtx.ellipse(280, 304, 170, 20, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    cCtx.stroke();

    // Bottom tier top surface
    const botTop = cCtx.createRadialGradient(280, 246, 20, 280, 250, 172);
    botTop.addColorStop(0, '#efc0cc');
    botTop.addColorStop(0.65, '#c86a82');
    botTop.addColorStop(1, '#8c2d48');
    cCtx.fillStyle = botTop;
    cCtx.beginPath();
    cCtx.ellipse(280, 250, 170, 21, 0, 0, Math.PI * 2);
    cCtx.fill();

    // 4. Top Tier (3D shaded rose-vanilla cheesecake tier)
    const topSide = cCtx.createLinearGradient(152, 184, 408, 184);
    topSide.addColorStop(0, '#aa6376');
    topSide.addColorStop(0.25, '#e8b7c4');
    topSide.addColorStop(0.52, '#f9e3e8');
    topSide.addColorStop(0.8, '#d48fa1');
    topSide.addColorStop(1, '#8d4b5d');
    cCtx.fillStyle = topSide;
    cCtx.beginPath();
    cCtx.moveTo(152, 184);
    cCtx.lineTo(152, 246);
    cCtx.ellipse(280, 246, 128, 17, 0, Math.PI, 0, true);
    cCtx.lineTo(408, 184);
    cCtx.closePath();
    cCtx.fill();

    // Glossy cream ganache drips along top rim
    cCtx.fillStyle = '#fcf4ea';
    cCtx.beginPath();
    cCtx.moveTo(152, 184);
    cCtx.ellipse(280, 184, 128, 17, 0, Math.PI, 0, true);
    cCtx.lineTo(408, 200);
    const dripPts = [
      [396, 212, 386, 198], [374, 218, 362, 201], [348, 224, 336, 203],
      [320, 220, 306, 204], [292, 228, 278, 205], [264, 222, 250, 204],
      [236, 226, 222, 202], [208, 219, 194, 200], [182, 214, 168, 198],
      [160, 206, 152, 196]
    ];
    dripPts.forEach(([x1, y1, x2, y2]) => cCtx.quadraticCurveTo(x1, y1, x2, y2));
    cCtx.closePath();
    cCtx.fill();

    // Top cake elliptical frosting surface (illuminated by warm candlelight!)
    const topSurf = cCtx.createRadialGradient(280, 182, 12, 280, 184, 130);
    topSurf.addColorStop(0, lightRatio > 0.1 ? '#fffbf0' : '#f4e9dd');
    topSurf.addColorStop(0.65, '#f6e7db');
    topSurf.addColorStop(1, '#dfc5b8');
    cCtx.fillStyle = topSurf;
    cCtx.beginPath();
    cCtx.ellipse(280, 184, 128, 17, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Berry & Gold Pearls Garnish on rim
    const berries = [[164, 248], [218, 259], [280, 262], [342, 259], [396, 248]];
    berries.forEach(([bx, by], idx) => {
      cCtx.fillStyle = idx % 2 === 0 ? '#9e2644' : '#e7c37c';
      cCtx.beginPath();
      cCtx.arc(bx, by, idx === 2 ? 6.5 : 5.2, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.fillStyle = 'rgba(255,255,255,0.45)';
      cCtx.beginPath();
      cCtx.arc(bx - 1.5, by - 1.5, 1.5, 0, Math.PI * 2);
      cCtx.fill();
    });

    // 5. Render 21 Candles (back row first, then front row)
    candles.forEach((c) => {
      const w = c.row === 'back' ? 7.5 : 8.5;
      // Soft shadow on frosting
      cCtx.fillStyle = 'rgba(84, 34, 48, 0.22)';
      cCtx.beginPath();
      cCtx.ellipse(c.x + 2, c.y + 1, w * 0.75, 2.5, 0, 0, Math.PI * 2);
      cCtx.fill();

      // Shaded cylindrical candle body
      const cg = cCtx.createLinearGradient(c.x - w / 2, c.y, c.x + w / 2, c.y);
      cg.addColorStop(0, '#f9f0e6');
      cg.addColorStop(0.55, '#ecc2ce');
      cg.addColorStop(1, '#b97285');
      cCtx.fillStyle = cg;
      cCtx.beginPath();
      cCtx.roundRect(c.x - w / 2, c.y - c.h, w, c.h, [3, 3, 1.5, 1.5]);
      cCtx.fill();

      // Gold band on candle
      cCtx.fillStyle = 'rgba(231, 195, 124, 0.65)';
      cCtx.fillRect(c.x - w / 2, c.y - c.h + 10, w, 2);

      // Wick
      cCtx.strokeStyle = '#29121a';
      cCtx.lineWidth = 1.6;
      cCtx.beginPath();
      cCtx.moveTo(c.x, c.y - c.h);
      cCtx.lineTo(c.x, c.y - c.h - 5);
      cCtx.stroke();

      // Real-Physics Volumetric Flame
      if (c.lit) {
        const fx = c.x;
        const fy = c.y - c.h - 6;
        const flick = Math.sin(timeSec * 14 + c.phase) * 1.4 + Math.cos(timeSec * 23 + c.phase) * 0.8;
        const lean = flick + breezeForce * 4.5;
        const fh = 18 + Math.sin(timeSec * 18 + c.phase) * 1.8;

        // Additive warm glow
        cCtx.save();
        cCtx.globalCompositeOperation = 'lighter';
        const fg = cCtx.createRadialGradient(fx + lean * 0.3, fy - fh * 0.4, 1, fx, fy - fh * 0.3, 24);
        fg.addColorStop(0, 'rgba(255, 224, 130, 0.52)');
        fg.addColorStop(0.5, 'rgba(255, 136, 62, 0.16)');
        fg.addColorStop(1, 'transparent');
        cCtx.fillStyle = fg;
        cCtx.beginPath();
        cCtx.arc(fx + lean * 0.3, fy - fh * 0.4, 24, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();

        // Outer amber tear
        cCtx.fillStyle = '#ff8c42';
        cCtx.beginPath();
        cCtx.moveTo(fx, fy);
        cCtx.bezierCurveTo(fx - 6, fy - fh * 0.35, fx - 4 + lean * 0.6, fy - fh * 0.85, fx + lean, fy - fh);
        cCtx.bezierCurveTo(fx + 4 + lean * 0.6, fy - fh * 0.85, fx + 6, fy - fh * 0.35, fx, fy);
        cCtx.fill();

        // Inner gold-white core
        cCtx.fillStyle = '#fff9d6';
        cCtx.beginPath();
        cCtx.moveTo(fx, fy - 1);
        cCtx.bezierCurveTo(fx - 3.2, fy - fh * 0.3, fx - 2 + lean * 0.4, fy - fh * 0.65, fx + lean * 0.55, fy - fh * 0.72);
        cCtx.bezierCurveTo(fx + 2 + lean * 0.4, fy - fh * 0.65, fx + 3.2, fy - fh * 0.3, fx, fy - 1);
        cCtx.fill();
      }
    });

    // 6. Curling translucent smoke ribbons
    for (let i = smokeWisps.length - 1; i >= 0; i--) {
      const s = smokeWisps[i];
      s.wobble += 0.1;
      s.x += s.vx + Math.sin(s.wobble) * 0.35;
      s.y += s.vy;
      s.r += 0.12;
      s.alpha -= 0.008;
      if (s.alpha <= 0) { smokeWisps.splice(i, 1); continue; }
      const sg = cCtx.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, s.r);
      sg.addColorStop(0, `rgba(248, 242, 232, ${s.alpha})`);
      sg.addColorStop(1, 'transparent');
      cCtx.fillStyle = sg;
      cCtx.beginPath();
      cCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  buildCandles();
  resizeCakeCanvas();

  // =========================================================================
  // 12. MASTER 60FPS ANIMATION LOOP & RESIZE
  // =========================================================================
  let frameCount = 0;
  function masterLoop(nowMs) {
    if (!document.hidden) {
      frameCount++;
      const timeSec = nowMs * 0.001;

      if (!audio.paused && !audio.muted) {
        state.audioEnergy = 0.28 + 0.2 * Math.sin(timeSec * 3.1) + 0.08 * Math.cos(timeSec * 5.7);
      } else {
        state.audioEnergy *= 0.92;
      }

      renderShader(timeSec);
      renderFx(frameCount);
      renderKonya(timeSec);
      renderLanternFestival(timeSec);
      renderCake(timeSec);
    }
    requestAnimationFrame(masterLoop);
  }

  window.addEventListener('resize', () => {
    resizeShaderCanvas();
    resizeFxCanvas();
    initFx();
    initKonyaCanvas();
    initLanternCanvas();
    resizeCakeCanvas();
    updateScrollUI();
  });

  requestAnimationFrame(masterLoop);
})();
