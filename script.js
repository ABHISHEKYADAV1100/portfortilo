/* =====================================================================
   ABHISHEK YADAV, PORTFOLIO 2026

   1. SETTINGS        particle count, sizes
   2. Helpers         text splitting
   3. 3D scene        starfield + particle portrait (Three.js)
   4. Intro loader    dot -> name -> PORTFOLIO (GSAP timeline)
   5. Scroll          smooth scroll + every section's animation
   6. Interactions    cursor, 3D tilt, magnetic button
   7. Start
===================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, t) => a + (b - a) * t;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = () => window.innerWidth < 760;

  /* ===================================================================
     1. SETTINGS (safe to edit)
  =================================================================== */
  const SETTINGS = {
    particlesDesktop: 52000,   // dots that make the portrait
    particlesMobile: 18000,
    sampleWidth: 360,          // image is read at this width
    dotSize: 1.55,             // size of each portrait dot (px)
    portraitAlpha: 0.9,        // brightness of the portrait
    stars: 2200,
    starsMobile: 900
  };

  history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  const animate = hasGsap && !reduce;

  if (animate) {
    root.classList.add('anim', 'locked');
    gsap.registerPlugin(ScrollTrigger);
  } else {
    root.classList.add('static');
  }

  /* ===================================================================
     2. Helpers: split text into letters / words
  =================================================================== */
  function splitChars(el) {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const frag = document.createDocumentFragment();
    const chars = [];

    text.split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        frag.appendChild(document.createTextNode(' '));
        return;
      }
      const word = document.createElement('span');
      word.className = 'w';
      word.setAttribute('aria-hidden', 'true');
      [...tok].forEach((ch) => {
        const c = document.createElement('span');
        c.className = 'c';
        c.textContent = ch;
        word.appendChild(c);
        chars.push(c);
      });
      frag.appendChild(word);
    });

    el.appendChild(frag);
    return chars;
  }

  function splitWords(el) {
    const words = [];
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((t) => {
            if (!t) return;
            if (/^\s+$/.test(t)) {
              frag.appendChild(document.createTextNode(' '));
            } else {
              const s = document.createElement('span');
              s.className = 'wd';
              s.textContent = t;
              frag.appendChild(s);
              words.push(s);
            }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          walk(n);
        }
      });
    };
    walk(el);
    return words;
  }

  /* ===================================================================
     3. 3D SCENE
     One fixed canvas. World units: 1 unit = 100 CSS px at the screen
     plane, so the particle portrait lines up with the page exactly.
  =================================================================== */

  // <sample>
  // Turns the portrait image into a cloud of points. Bright, opaque pixels
  // get more points. Throws when the browser blocks reading the image
  // (this happens when the page is opened straight from disk).
  function samplePortrait(img, target, sampleW) {
    const ratio = img.naturalHeight / img.naturalWidth;
    const W = Math.min(img.naturalWidth, sampleW);
    const H = Math.max(1, Math.round(W * ratio));
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;

    const lumAt = (i) => (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;

    const weight = new Float32Array(W * H);
    let sum = 0;
    for (let i = 0; i < W * H; i++) {
      const a = px[i * 4 + 3] / 255;
      const t = Math.min(Math.max((lumAt(i) - 0.06) / 0.5, 0), 1);
      const k = a * t * t * (3 - 2 * t);
      weight[i] = k;
      sum += k;
    }
    if (sum < 1) throw new Error('Portrait is empty or completely dark');

    const scale = target / sum;
    const cap = Math.ceil(target * 1.3) + 2000;
    const pos = new Float32Array(cap * 3);
    const start = new Float32Array(cap * 3);
    const rnd = new Float32Array(cap);
    const size = new Float32Array(cap);
    const bright = new Float32Array(cap);
    const aspect = img.naturalWidth / img.naturalHeight;
    let n = 0;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const k = weight[i];
        if (k <= 0) continue;

        const want = k * scale;
        let m = Math.floor(want);
        if (Math.random() < want - m) m++;
        if (m === 0) continue;

        const lum = lumAt(i);
        const a = px[i * 4 + 3] / 255;

        for (let j = 0; j < m && n < cap; j++) {
          const fx = (x + Math.random()) / W;
          const fy = (y + Math.random()) / H;
          pos[n * 3] = (fx - 0.5) * aspect;
          pos[n * 3 + 1] = 0.5 - fy;
          pos[n * 3 + 2] = (lum - 0.5) * 0.05 + (Math.random() - 0.5) * 0.012;
          start[n * 3] = Math.random() * 2 - 1;
          start[n * 3 + 1] = Math.random() * 2 - 1;
          start[n * 3 + 2] = Math.random() * 2 - 1;
          rnd[n] = Math.random();
          bright[n] = Math.min(1, lum * 1.15) * (0.55 + 0.45 * a);
          size[n] = (0.8 + Math.random() * 1.3) * (0.7 + 0.6 * lum);
          n++;
        }
      }
    }

    return {
      count: n,
      aspect,
      pos: pos.slice(0, n * 3),
      start: start.slice(0, n * 3),
      rnd: rnd.slice(0, n),
      size: size.slice(0, n),
      bright: bright.slice(0, n)
    };
  }
  // </sample>

  const PORTRAIT_VERT = `
    attribute vec3 aStart;
    attribute float aRand;
    attribute float aSize;
    attribute float aBright;
    uniform float uTime;
    uniform float uProgress;
    uniform float uPx;
    uniform float uSize;
    uniform float uRadius;
    uniform float uPush;
    uniform float uSwirl;
    uniform vec2 uMouse;
    uniform vec3 uSpread;
    varying float vB;
    varying float vA;
    void main(){
      float t = clamp(uProgress * 1.8 - aRand * 0.8, 0.0, 1.0);
      float e = 1.0 - pow(1.0 - t, 3.0);
      vec3 p = mix(aStart * uSpread, position, e);
      float sw = sin(e * 3.14159265);
      p.x += sin(uTime * 1.2 + aRand * 40.0) * uSwirl * sw;
      p.y += cos(uTime * 1.0 + aRand * 31.0) * uSwirl * sw;
      p.xy += vec2(sin(uTime * 0.7 + aRand * 57.0), cos(uTime * 0.6 + aRand * 43.0)) * uSwirl * 0.06 * e;
      vec2 d = p.xy - uMouse;
      float dist = length(d);
      float f = 1.0 - smoothstep(0.0, uRadius, dist);
      p.xy += (d / (dist + 0.0001)) * f * uPush;
      p.z += f * uPush * 0.6;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = aSize * uSize * uPx;
      vB = aBright;
      vA = e;
    }
  `;

  const PORTRAIT_FRAG = `
    uniform float uAlpha;
    varying float vB;
    varying float vA;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = 1.0 - smoothstep(0.18, 0.5, d);
      vec3 col = mix(vec3(0.60, 0.68, 0.95), vec3(1.0), vB);
      gl_FragColor = vec4(col, a * vA * (0.25 + 0.75 * vB) * uAlpha);
    }
  `;

  const STAR_VERT = `
    attribute float aRand;
    uniform float uTime;
    uniform float uPx;
    uniform float uScroll;
    uniform float uOpacity;
    uniform vec2 uBox;
    uniform vec2 uMouse;
    varying float vA;
    varying float vR;
    void main(){
      float depth = position.z;
      vec2 p = (position.xy - 0.5) * uBox;
      p.y = mod(p.y + uScroll * depth * 0.35 + uTime * 0.015 * depth + uBox.y * 0.5, uBox.y) - uBox.y * 0.5;
      p += uMouse * depth * 0.25;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, -depth * 3.0, 1.0);
      gl_PointSize = (0.8 + aRand * 1.9) * (0.5 + depth) * uPx;
      vA = (0.25 + 0.75 * aRand) * (0.65 + 0.35 * sin(uTime * (0.8 + aRand * 1.5) + aRand * 50.0)) * uOpacity;
      vR = aRand;
    }
  `;

  const STAR_FRAG = `
    varying float vA;
    varying float vR;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = 1.0 - smoothstep(0.12, 0.5, d);
      vec3 col = mix(vec3(1.0), vec3(0.72, 0.80, 1.0), step(0.8, fract(vR * 7.0)));
      gl_FragColor = vec4(col, a * vA);
    }
  `;

  function initScene() {
    const canvas = $('#gl');
    if (!canvas || typeof THREE === 'undefined') return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas, alpha: true, antialias: false, powerPreference: 'high-performance'
      });
    } catch (err) {
      return null;
    }
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.z = 10;

    const state = {
      progress: 0,        // 0 = dust, 1 = portrait formed (animated by the loader)
      starOpacity: 0,
      hasPortrait: false
    };

    const ptr = { x: 0, y: 0, sx: 0, sy: 0, px: -9999, py: -9999 };
    const mouseLocal = new THREE.Vector2(999, 999);

    /* ----- stars ----- */
    const starCount = small() ? SETTINGS.starsMobile : SETTINGS.stars;
    const sPos = new Float32Array(starCount * 3);
    const sRand = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      sPos[i * 3] = Math.random();
      sPos[i * 3 + 1] = Math.random();
      sPos[i * 3 + 2] = 0.15 + Math.random() * 0.85;
      sRand[i] = Math.random();
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('aRand', new THREE.BufferAttribute(sRand, 1));

    const SU = {
      uTime: { value: 0 },
      uPx: { value: 1 },
      uScroll: { value: 0 },
      uOpacity: { value: 0 },
      uBox: { value: new THREE.Vector2(20, 12) },
      uMouse: { value: new THREE.Vector2(0, 0) }
    };
    const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
      uniforms: SU,
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending
    }));
    stars.frustumCulled = false;
    stars.renderOrder = 0;
    scene.add(stars);

    /* ----- portrait (filled in when the image has loaded) ----- */
    const group = new THREE.Group();
    group.renderOrder = 1;
    scene.add(group);

    const PU = {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPx: { value: 1 },
      uSize: { value: SETTINGS.dotSize },
      uAlpha: { value: SETTINGS.portraitAlpha },
      uRadius: { value: 1 },
      uPush: { value: 1 },
      uSwirl: { value: 0.3 },
      uMouse: { value: mouseLocal },
      uSpread: { value: new THREE.Vector3(1, 1, 1) }
    };

    let aspect = 1;
    let portraitPx = 600;
    let portraitScale = 6;

    async function loadPortrait(src) {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = src;
      });

      const d = samplePortrait(
        img,
        small() ? SETTINGS.particlesMobile : SETTINGS.particlesDesktop,
        SETTINGS.sampleWidth
      );

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
      geo.setAttribute('aStart', new THREE.BufferAttribute(d.start, 3));
      geo.setAttribute('aRand', new THREE.BufferAttribute(d.rnd, 1));
      geo.setAttribute('aSize', new THREE.BufferAttribute(d.size, 1));
      geo.setAttribute('aBright', new THREE.BufferAttribute(d.bright, 1));

      const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
        uniforms: PU,
        vertexShader: PORTRAIT_VERT,
        fragmentShader: PORTRAIT_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending
      }));
      pts.frustumCulled = false;
      group.add(pts);

      aspect = d.aspect;
      state.hasPortrait = true;
      resize();
    }

    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2);

      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = 2 * Math.atan((h * 0.01) / 2 / camera.position.z) * 180 / Math.PI;
      camera.updateProjectionMatrix();

      PU.uPx.value = dpr;
      SU.uPx.value = dpr;
      SU.uBox.value.set(w * 0.01 * 1.5, h * 0.01 * 1.5);

      // portrait size in CSS px (matches the .hero-fallback image)
      portraitPx = Math.min(h * 0.84, 780);
      if (portraitPx * aspect > w * 0.94) portraitPx = (w * 0.94) / aspect;
      portraitScale = portraitPx * 0.01;
      group.scale.setScalar(portraitScale);

      PU.uSpread.value.set((w * 0.0055) / portraitScale, (h * 0.0055) / portraitScale, 3 / portraitScale);
      PU.uRadius.value = 1.25 / portraitScale;
      PU.uPush.value = 0.6 / portraitScale;
      PU.uSwirl.value = 0.35 / portraitScale;
    }

    function setPointer(x, y) {
      ptr.px = x;
      ptr.py = y;
      ptr.x = (x / window.innerWidth) * 2 - 1;
      ptr.y = (y / window.innerHeight) * 2 - 1;
    }

    function leave() {
      ptr.px = -9999;
      ptr.py = -9999;
      ptr.x = 0;
      ptr.y = 0;
    }

    function tick(t) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const y = window.scrollY;

      ptr.sx = lerp(ptr.sx, ptr.x, 0.06);
      ptr.sy = lerp(ptr.sy, ptr.y, 0.06);

      SU.uTime.value = t;
      SU.uScroll.value = y * 0.01;
      SU.uOpacity.value = state.starOpacity;
      SU.uMouse.value.set(-ptr.sx * 0.5, ptr.sy * 0.5);

      group.visible = state.hasPortrait && y < h * 1.25;

      if (group.visible) {
        PU.uTime.value = t;
        PU.uProgress.value = state.progress;

        // the portrait scrolls away with the hero
        group.position.set(0, (h / 2 - (h - portraitPx / 2) + y) * 0.01, 0);
        group.rotation.y = ptr.sx * 0.2;
        group.rotation.x = -ptr.sy * 0.08;

        const wx = (ptr.px - w / 2) * 0.01;
        const wy = (h / 2 - ptr.py) * 0.01;
        mouseLocal.set((wx - group.position.x) / portraitScale, (wy - group.position.y) / portraitScale);
      }

      renderer.render(scene, camera);
    }

    resize();
    return { state, loadPortrait, resize, tick, setPointer, leave };
  }

  const scene3d = initScene();
  let portraitReady = false;

  const fallbackImg = $('.hero-fallback');
  const portraitLoad = (scene3d && fallbackImg)
    ? scene3d.loadPortrait(fallbackImg.getAttribute('src'))
        .then(() => { portraitReady = true; })
        .catch((err) => {
          // happens when the page is opened from disk instead of a server
          console.info('Particle portrait not available, showing the image instead.', err && err.message);
        })
    : Promise.resolve();

  if (scene3d) {
    window.addEventListener('resize', scene3d.resize);
    window.addEventListener('pointermove', (e) => scene3d.setPointer(e.clientX, e.clientY), { passive: true });
    document.addEventListener('pointerleave', scene3d.leave);
  }

  /* ===================================================================
     Text splitting (always runs, so headings look the same everywhere)
  =================================================================== */
  const heroTitle = $('.hero-title');
  const heroChars = splitChars(heroTitle);
  const megas = $$('.mega[data-chars]').map((el) => ({ el, chars: splitChars(el) }));
  const storyWords = splitWords($('.story'));

  /* ===================================================================
     4. INTRO LOADER
  =================================================================== */
  let lenis = null;

  function showHeroFallbackIfNeeded() {
    if (!portraitReady && fallbackImg) fallbackImg.classList.add('show');
  }

  function finishIntro() {
    const loader = $('.loader');
    if (loader) loader.style.display = 'none';
    root.classList.remove('locked');
    root.classList.add('ready');
    if (lenis) lenis.start();
    ScrollTrigger.refresh();
  }

  async function runIntro() {
    const loader = $('.loader');
    const glow = $('.ld-glow');
    const stage = $('.ld-stage');
    const nameEl = $('.ld-name');
    const dot = $('.ld-dot');

    // start values for everything the intro reveals
    gsap.set(heroChars, { yPercent: 118 });
    gsap.set('.nav', { opacity: 0 });
    gsap.set('.hero-row', { opacity: 0 });
    gsap.set('.scroll-cue', { opacity: 0 });

    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1800))
      ]);
    } catch (e) { /* fonts API missing, carry on */ }

    // build the letters of the name; the "I" becomes a slot for the dot
    const text = nameEl.dataset.text || 'ABHISHEK';
    const slotIndex = text.indexOf('I');
    const letters = [];
    let slot = null;

    nameEl.textContent = '';
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'ld-l';
      s.textContent = ch;
      if (i === slotIndex) {
        s.classList.add('ld-slot');
        const base = document.createElement('i');
        base.className = 'ld-base';
        s.appendChild(base);
        slot = s;
      } else {
        letters.push(s);
      }
      nameEl.appendChild(s);
    });

    // measure the real "I" so the dot can grow into exactly that shape
    let cx = 0;
    let cy = 0;
    let capH = 80;
    let stemW = 14;
    let dotD = 16;

    if (slot) {
      const cs = getComputedStyle(slot);
      const fs = parseFloat(cs.fontSize);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      const m = ctx.measureText('I');
      capH = m.actualBoundingBoxAscent || fs * 0.72;
      stemW = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || fs * 0.16;
      stemW = clamp(stemW, fs * 0.08, fs * 0.3);
      dotD = Math.max(stemW * 1.15, 10);

      const sr = slot.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      const baseY = slot.querySelector('.ld-base').getBoundingClientRect().top;
      cx = sr.left + sr.width / 2 - st.left;
      cy = baseY - capH / 2 - st.top;
    }

    gsap.set(dot, {
      left: cx, top: cy, xPercent: -50, yPercent: -50,
      width: dotD, height: dotD, borderRadius: '50%', opacity: 0
    });
    gsap.set(letters, { opacity: 0 });

    const tl = gsap.timeline({ onComplete: finishIntro });

    // 1. a dot appears in the dark
    tl.fromTo(glow, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 1.5, ease: 'power2.out' }, 0)
      .fromTo(dot, { opacity: 1, scale: 0, y: -40 }, { scale: 1, y: 0, duration: 0.8, ease: 'back.out(2.2)' }, 0.15)

    // 2. letters tumble in around it
      .fromTo(letters,
        {
          y: () => -gsap.utils.random(180, 380),
          x: () => gsap.utils.random(-70, 70),
          rotation: () => gsap.utils.random(-85, 85),
          opacity: 0
        },
        {
          y: 0, x: 0, rotation: 0, opacity: 1,
          duration: 1.15, ease: 'back.out(1.5)',
          stagger: { each: 0.075, from: 'random' }
        }, 0.4)

    // 3. the dot stretches into the "I"
      .to(dot, {
        width: stemW, height: capH, borderRadius: stemW * 0.14,
        duration: 0.8, ease: 'expo.inOut'
      }, 1.7)

    // 4. the name lifts away
      .to([...letters, dot], {
        opacity: 0, y: -34, filter: 'blur(10px)',
        duration: 0.6, ease: 'power2.in',
        stagger: { each: 0.035, from: 'start' }
      }, 2.7)

    // 5. dark overlay fades, PORTFOLIO rises
      .to(loader, { opacity: 0, duration: 0.85, ease: 'power1.inOut' }, 3.05)
      .add(() => {
        if (scene3d) {
          gsap.to(scene3d.state, { starOpacity: 1, duration: 2.2, ease: 'power1.out' });
          if (portraitReady) {
            gsap.to(scene3d.state, { progress: 1, duration: 3.6, ease: 'power2.inOut', delay: 0.25 });
          }
        }
        showHeroFallbackIfNeeded();
      }, 3.0)
      .to(heroChars, { yPercent: 0, duration: 1.35, ease: 'power4.out', stagger: 0.055 }, 3.0)
      .to('.nav', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, 3.35)
      .fromTo('.hero-row', { y: 26 }, { y: 0, opacity: 1, duration: 1.1, ease: 'power3.out' }, 3.5)
      .to('.scroll-cue', { opacity: 1, duration: 1, ease: 'power2.out' }, 3.9);

    gsap.set('.nav', { y: -24 });

    // click or press a key to skip
    const skip = () => tl.timeScale(6);
    loader.addEventListener('click', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
  }

  /* ===================================================================
     5. SCROLL: smooth scroll + section animations (created in page order)
  =================================================================== */
  function setupSmoothScroll() {
    if (typeof Lenis !== 'undefined') {
      lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
      lenis.stop(); // stays locked until the intro is done
    }

    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const target = $(a.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        if (lenis) lenis.scrollTo(target, { duration: 1.6 });
        else target.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function revealChars(chars, trigger) {
    gsap.from(chars, {
      yPercent: 118,
      duration: 1.25,
      ease: 'power4.out',
      stagger: 0.045,
      scrollTrigger: { trigger, start: 'top 88%', once: true }
    });
  }

  function revealIn(scope) {
    const els = $$('[data-reveal]', scope);
    if (!els.length) return;
    gsap.set(els, { y: 56, opacity: 0 });
    ScrollTrigger.batch(els, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) => gsap.to(batch, {
        y: 0, opacity: 1, duration: 1.2, ease: 'power3.out', stagger: 0.12, overwrite: true
      })
    });
  }

  const megaFor = (sectionSel) => megas.find((m) => m.el.closest(sectionSel));

  function setupScroll() {
    /* ----- hero: text drifts up and fades as you leave ----- */
    gsap.to('.hero-inner', {
      yPercent: -16, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 25%', scrub: true }
    });
    gsap.to('.hero-fallback', {
      yPercent: -10, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });

    /* ----- intro ----- */
    const intro = $('.intro');
    revealChars(megaFor('.intro').chars, megaFor('.intro').el);
    revealIn(intro);
    gsap.fromTo(storyWords, { opacity: 0.16 }, {
      opacity: 1, ease: 'none', stagger: 0.08,
      scrollTrigger: { trigger: '.story', start: 'top 78%', end: 'bottom 48%', scrub: true }
    });

    /* ----- about ----- */
    const about = $('.about');
    revealChars(megaFor('.about').chars, megaFor('.about').el);
    revealIn(about);

    /* ----- work: pinned, moves sideways on desktop ----- */
    revealChars(megaFor('.work').chars, megaFor('.work').el);

    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', () => {
      const pin = $('.work-pin');
      const track = $('.work-track');
      const cards = $$('.project', track);
      const cur = $('.work-count .cur');

      const dist = () => {
        const last = cards[cards.length - 1];
        const padR = parseFloat(getComputedStyle(track).paddingRight) || 0;
        return Math.max(0, last.offsetLeft + last.offsetWidth + padR - pin.clientWidth);
      };

      gsap.to(track, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: () => '+=' + dist(),
          pin: true,
          scrub: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const i = Math.min(cards.length - 1, Math.round(self.progress * (cards.length - 1)));
            cur.textContent = String(i + 1).padStart(2, '0');
          }
        }
      });
    });

    /* ----- project overview: cards stack up ----- */
    const overview = $('.overview');
    revealChars(megaFor('.overview').chars, megaFor('.overview').el);
    revealIn(overview);

    const stackCards = $$('.stack-card');
    stackCards.forEach((card, i) => {
      if (i === stackCards.length - 1) return;
      gsap.to(card, {
        scale: 0.9, opacity: 0.4, ease: 'none',
        scrollTrigger: { trigger: stackCards[i + 1], start: 'top 80%', end: 'top 18%', scrub: true }
      });
    });

    /* ----- design process: line draws, steps light up ----- */
    const process = $('.process');
    revealChars(megaFor('.process').chars, megaFor('.process').el);
    revealIn(process);

    const steps = $$('.step');
    const fill = $('.steps-fill');
    gsap.from(steps, {
      y: 60, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.steps', start: 'top 88%', once: true }
    });
    ScrollTrigger.create({
      trigger: '.steps',
      start: 'top 72%',
      end: 'bottom 40%',
      onUpdate: (self) => {
        gsap.set(fill, { scaleX: self.progress });
        steps.forEach((s, i) => s.classList.toggle('on', self.progress >= i / (steps.length - 1) - 0.001));
      }
    });

    /* ----- contact ----- */
    const contact = $('.contact');
    revealChars(megaFor('.contact').chars, megaFor('.contact').el);
    revealIn(contact);

    /* ----- nav: active link, hide on scroll down, progress bar ----- */
    const links = $$('.links a');
    $$('[data-nav]').forEach((sec) => {
      ScrollTrigger.create({
        trigger: sec,
        start: 'top 55%',
        end: 'bottom 55%',
        onToggle: (self) => {
          if (!self.isActive) return;
          links.forEach((a) => a.classList.toggle('active', a.dataset.link === sec.dataset.nav));
        }
      });
    });

    const nav = $('.nav');
    const bar = $('.progress');
    let hidden = false;

    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const y = self.scroll();
        nav.classList.toggle('solid', y > 40);
        gsap.set(bar, { scaleX: self.progress });

        const shouldHide = self.direction === 1 && y > 260;
        if (self.direction !== 0 && shouldHide !== hidden) {
          hidden = shouldHide;
          gsap.to(nav, { yPercent: hidden ? -120 : 0, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
        }
      }
    });

    window.addEventListener('load', () => ScrollTrigger.refresh());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  /* ===================================================================
     6. INTERACTIONS: cursor, 3D tilt, magnetic button
  =================================================================== */
  function setupInteractions() {
    if (!fine) return;

    const cursor = $('.cursor');
    if (cursor) {
      gsap.set(cursor, { xPercent: -50, yPercent: -50 });
      const qx = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
      const qy = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });

      window.addEventListener('pointermove', (e) => {
        qx(e.clientX);
        qy(e.clientY);
        cursor.classList.add('on');
      }, { passive: true });
      document.addEventListener('pointerleave', () => cursor.classList.remove('on'));
      document.addEventListener('pointerover', (e) => {
        cursor.classList.toggle('hover', !!e.target.closest('a, button, .tilt, .step, .tool'));
      });
    }

    $$('.tilt').forEach((card) => {
      gsap.set(card, { transformPerspective: 1100 });
      const rx = gsap.quickTo(card, 'rotationX', { duration: 0.7, ease: 'power3' });
      const ry = gsap.quickTo(card, 'rotationY', { duration: 0.7, ease: 'power3' });

      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * 12);
        rx((0.5 - py) * 12);
        card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });

      card.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });

    $$('[data-magnetic]').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
      const my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.3);
        my((e.clientY - (r.top + r.height / 2)) * 0.3);
      });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }

  /* ===================================================================
     7. START
  =================================================================== */
  function startStatic() {
    // no animation library, or the visitor asked for reduced motion
    const loader = $('.loader');
    if (loader) loader.style.display = 'none';

    portraitLoad.then(() => {
      if (scene3d && portraitReady) {
        scene3d.state.progress = 1;
      }
      showHeroFallbackIfNeeded();
    });
    if (scene3d) {
      scene3d.state.starOpacity = 1;
      const loop = (ms) => {
        scene3d.tick(reduce ? 0 : ms / 1000);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    const links = $$('.links a');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          links.forEach((a) => a.classList.toggle('active', a.dataset.link === en.target.dataset.nav));
        });
      }, { threshold: 0.45 });
      $$('[data-nav]').forEach((s) => io.observe(s));
    }
  }

  async function start() {
    if (!animate) {
      startStatic();
      return;
    }

    setupSmoothScroll();
    setupScroll();
    setupInteractions();

    if (scene3d) gsap.ticker.add((t) => scene3d.tick(t));

    // wait for the portrait to be read (never longer than 2.5 s), then play
    await Promise.race([portraitLoad, new Promise((r) => setTimeout(r, 2500))]);

    try {
      await runIntro();
    } catch (err) {
      console.warn('Intro skipped:', err);
      gsap.set(heroChars, { yPercent: 0 });
      gsap.set(['.nav', '.hero-row', '.scroll-cue'], { opacity: 1, y: 0 });
      if (scene3d) { scene3d.state.starOpacity = 1; scene3d.state.progress = portraitReady ? 1 : 0; }
      showHeroFallbackIfNeeded();
      finishIntro();
    }

    // safety: never leave the page locked
    setTimeout(() => {
      if (root.classList.contains('locked')) finishIntro();
    }, 12000);
  }

  start();
})();
