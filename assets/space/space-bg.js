
/**
 * Lightweight deep-space starfield + parallax planet
 * No external deps. Canvas 2D. Works as fixed background.
 * Author: ChatGPT (public domain)
 */
(function(){
  const TWO_PI = Math.PI * 2;
  const STAR_COUNT = Math.min(2800, Math.floor(window.innerWidth * window.innerHeight / 800));
  const SPEED_BASE = 0.010; // base forward speed
  const SPEED_SCROLL_GAIN = 0.00025; // added per px/s scroll velocity
  const MAX_SPEED = 0.12;

  // Create canvases
  const starCanvas = document.createElement('canvas');
  starCanvas.id = 'space-starfield';
  const planetCanvas = document.createElement('canvas');
  planetCanvas.id = 'space-planet';
  document.body.prepend(planetCanvas);
  document.body.prepend(starCanvas);

  const sctx = starCanvas.getContext('2d');
  const pctx = planetCanvas.getContext('2d');

  let W = starCanvas.width = planetCanvas.width = window.innerWidth * devicePixelRatio;
  let H = starCanvas.height = planetCanvas.height = window.innerHeight * devicePixelRatio;
  starCanvas.style.width = planetCanvas.style.width = '100vw';
  starCanvas.style.height = planetCanvas.style.height = '100vh';

  // Star model: x,y in [-1,1], z in [0,1]
  const stars = new Array(STAR_COUNT).fill().map(() => ({
    x: (Math.random() * 2 - 1),
    y: (Math.random() * 2 - 1),
    z: Math.random()
  }));

  function resetStar(s){
    s.x = (Math.random() * 2 - 1);
    s.y = (Math.random() * 2 - 1);
    s.z = 1;
  }

  let lastTime = performance.now();
  let lastScrollY = window.scrollY;
  let scrollVel = 0; // px/s
  let speed = SPEED_BASE;

  // Track scroll velocity (for hyperspeed effect)
  let lastTick = performance.now();
  function updateScrollVelocity(){
    const now = performance.now();
    const dy = window.scrollY - lastScrollY;
    const dt = (now - lastTick) / 1000;
    lastTick = now;
    lastScrollY = window.scrollY;
    scrollVel = (Math.abs(dy) / Math.max(0.016, dt));
  }
  window.addEventListener('scroll', updateScrollVelocity, {passive:true});

  function resize(){
    W = starCanvas.width = planetCanvas.width = Math.floor(window.innerWidth * devicePixelRatio);
    H = starCanvas.height = planetCanvas.height = Math.floor(window.innerHeight * devicePixelRatio);
  }
  window.addEventListener('resize', resize);

  function drawStars(dt){
    sctx.clearRect(0,0,W,H);
    // compute speed smoothed
    const target = Math.min(MAX_SPEED, SPEED_BASE + scrollVel * SPEED_SCROLL_GAIN);
    speed += (target - speed) * 0.08;

    for(let i=0;i<stars.length;i++){
      const s = stars[i];
      s.z -= speed * dt;
      if(s.z <= 0.0005){
        resetStar(s);
      }
      // perspective projection
      const f = 1 / (s.z + 0.00001);
      const sx = (s.x * f) * (W*0.45) + W/2;
      const sy = (s.y * f) * (H*0.45) + H/2;
      const size = Math.min(3.0, 0.75 * f);
      const alpha = Math.min(1, 0.25 + 0.9*(1 - s.z));

      // motion streak
      const tail = 16 * speed * f;
      sctx.globalAlpha = alpha;
      sctx.beginPath();
      sctx.moveTo(sx, sy);
      sctx.lineTo(sx - tail*(s.x), sy - tail*(s.y));
      sctx.lineWidth = size;
      sctx.strokeStyle = 'white';
      sctx.stroke();

      // star core
      sctx.globalAlpha = Math.min(1, alpha + 0.2);
      sctx.beginPath();
      sctx.arc(sx, sy, size*0.35, 0, TWO_PI);
      sctx.fillStyle = 'white';
      sctx.fill();
    }
    sctx.globalAlpha = 1;
  }

  // Render Earth with simple day texture and scroll-driven rotation
  const earthImg = new Image();
  earthImg.crossOrigin = 'anonymous';
  earthImg.src = 'https://upload.wikimedia.org/wikipedia/commons/8/8f/Equirectangular_projection_SW.jpg';

  function drawPlanet(time){
    pctx.clearRect(0,0,W,H);
    const baseX = W*0.28;
    const baseY = H*0.62;
    const px = baseX + (window.scrollY * 0.06 * devicePixelRatio) % (W*0.2);
    const py = baseY - (window.scrollY * 0.02 * devicePixelRatio) % (H*0.1);
    const r = Math.min(W,H)*0.16;

    // Compute rotation progress based on page scroll: one full rotation per full scroll
    const doc = document.documentElement;
    const scrollMax = (doc.scrollHeight - doc.clientHeight) || 1;
    const progress = (window.scrollY % scrollMax) / scrollMax; // 0..1
    const offsetX = Math.floor((earthImg.width || 2048) * progress);

    // Draw Earth: extract a slice shifted by offsetX to simulate rotation
    if (earthImg.complete && earthImg.naturalWidth) {
      const srcW = Math.min(earthImg.width, 2048);
      const srcH = Math.min(earthImg.height, 1024);
      const sx = offsetX % srcW;
      const sy = 0;

      // Create an offscreen canvas to build wrapped texture strip
      const off = document.createElement('canvas');
      off.width = srcW; off.height = srcH;
      const octx = off.getContext('2d');
      // draw two parts for seamless wrap
      const partW = srcW - sx;
      octx.drawImage(earthImg, sx, sy, partW, srcH, 0, 0, partW, srcH);
      octx.drawImage(earthImg, 0, sy, sx, srcH, partW, 0, sx, srcH);

      // map the strip onto a circle using simple arc slices
      const slices = 120;
      for (let i=0; i<slices; i++){
        const t0 = i / slices * Math.PI * 2;
        const t1 = (i+1) / slices * Math.PI * 2;
        const cx0 = px + Math.cos(t0) * r;
        const cy0 = py + Math.sin(t0) * r;
        const cx1 = px + Math.cos(t1) * r;
        const cy1 = py + Math.sin(t1) * r;
        const mx = px + Math.cos((t0+t1)/2) * r;
        const my = py + Math.sin((t0+t1)/2) * r;

        // visibility: draw only front hemisphere
        if (mx >= px) {
          pctx.save();
          pctx.beginPath();
          pctx.moveTo(px, py);
          pctx.arc(px, py, r, t0, t1);
          pctx.closePath();
          pctx.clip();

          const sxTex = Math.floor(i / slices * srcW);
          const swTex = Math.ceil(1 / slices * srcW);
          pctx.drawImage(off, sxTex, 0, swTex, srcH, px - r, py - r, r*2, r*2);
          pctx.restore();
        }
      }

      // atmosphere rim
      const rim = pctx.createRadialGradient(px + r*0.15, py + r*0.1, r*0.3, px, py, r*1.2);
      rim.addColorStop(0, 'rgba(0,0,0,0.0)');
      rim.addColorStop(0.7, 'rgba(0,0,0,0.2)');
      rim.addColorStop(1, 'rgba(0,0,0,0.6)');
      pctx.fillStyle = rim;
      pctx.beginPath();
      pctx.arc(px, py, r, 0, TWO_PI);
      pctx.fill();
    } else {
      // fallback: simple blue sphere if image not ready
      const grad = pctx.createRadialGradient(px - r*0.35, py - r*0.45, r*0.1, px, py, r);
      grad.addColorStop(0, '#6fb7ff');
      grad.addColorStop(0.6, '#1b5fae');
      grad.addColorStop(1, '#0b2f59');
      pctx.beginPath();
      pctx.arc(px, py, r, 0, TWO_PI);
      pctx.fillStyle = grad;
      pctx.fill();
    }
  }

  function tick(now){
    const dt = Math.min(0.05, (now - lastTime) / 1000); // clamp
    lastTime = now;
    drawStars(dt);
    drawPlanet(now);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
