/* ─────────────────────────────────────────────────────────────
   Estook · la web — la intro. Al deslizar, una sartén a oscuras
   se enciende, siguiendo al deslizamiento hacia delante y hacia
   atrás, y aparece la marca. Desde ahí va sola: la cámara entra
   en el fuego, el fuego se vuelve el naranja de Estook, el
   naranja se encoge hasta la barra del símbolo y las brasas
   forman lo blanco. Luego, la portada.
   Fotogramas: el vídeo 7505184 de Pexels (licencia libre).
   ───────────────────────────────────────────────────────────── */
(() => {
  const intro = document.querySelector('.intro');
  if (!intro) return;
  const raiz = document.documentElement;
  const E = window.ESTOOK || {};
  const g = window.gsap;
  const ST = window.ScrollTrigger;
  // Solo mientras dura la visita (sessionStorage): es una preferencia de la pantalla, no te
  // sigue de un día a otro y no pide aviso de cookies (LSSI 22.2; guía de la AEPD).
  const guardar = (v) => {
    try {
      sessionStorage.setItem('estook.web.intro', v);
    } catch {
      /* sin almacenamiento */
    }
  };
  const escena = intro.querySelector('.escena');
  const portada = intro.querySelector('.portada');
  const entran = [...portada.querySelectorAll('[data-entra]')];
  const blancos = [...portada.querySelectorAll('.simbolo .blanco')];
  const barra = portada.querySelector('.simbolo .barra');

  // «Ver la intro otra vez»: desde arriba, con todo.
  const otraVez = portada.querySelector('.ver-intro');
  if (otraVez)
    otraVez.addEventListener('click', () => {
      guardar('otra');
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
      location.hash = '';
      location.reload();
    });

  // ── Segunda visita o «menos movimiento»: la portada, directa, con una entrada corta ──
  if (raiz.classList.contains('intro-directa') || !g || !ST) {
    raiz.classList.add('intro-directa');
    E.enIntro = false;
    if (otraVez && E.quieto) otraVez.hidden = true;
    if (g && !E.quieto) {
      g.timeline({ delay: 0.15 })
        .fromTo(
          barra,
          { scaleX: 0, transformOrigin: '0% 50%' },
          { scaleX: 1, duration: 0.9, ease: 'expo.out' },
        )
        .fromTo(
          blancos,
          { opacity: 0, y: 6 },
          { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'expo.out' },
          0.2,
        )
        .fromTo(
          entran,
          { opacity: 0, y: 30 },
          { opacity: 1, y: 0, duration: 1, stagger: 0.08, ease: 'expo.out' },
          0.3,
        );
    }
    return;
  }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  E.enIntro = true;
  portada.querySelector('.ver-intro')?.setAttribute('hidden', '');
  const lienzo = intro.querySelector('.lienzo-fuego');
  const lienzoChispas = intro.querySelector('.lienzo-chispas');
  const velo = intro.querySelector('.velo');
  const frases = [...intro.querySelectorAll('.frase')];
  const desliza = intro.querySelector('.desliza');
  const barraIntro = intro.querySelector('.barra-intro');
  const progreso = intro.querySelector('.progreso-intro');
  const saltar = intro.querySelector('.saltar');

  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const tramo = (p, a, b) => limitar((p - a) / (b - a));
  const suave = (t) => t * t * (3 - 2 * t);
  const salida = (t) => 1 - Math.pow(1 - t, 3);
  const entrada = (t) => t * t * t;
  const mezcla = (a, b, t) => a + (b - a) * t;

  // ── Los fotogramas: tumbados en pantallas anchas, de pie en el móvil ──
  const vertical = innerWidth / innerHeight < 0.8;
  const CARPETA = vertical ? '/fuego/v/' : '/fuego/h/';
  const TOTAL = 120;
  const FOCO = vertical ? [0.5, 0.36] : [0.62, 0.36];
  let sucio = true; // hay que volver a pintar el fuego
  const fotos = new Array(TOTAL);
  const cargada = new Array(TOTAL).fill(false);
  const cargar = (i) =>
    new Promise((ok) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        fotos[i] = im;
        cargada[i] = true;
        sucio = true;
        ok();
      };
      im.onerror = () => ok();
      im.src = `${CARPETA}${String(i + 1).padStart(3, '0')}.webp`;
    });
  // Primero las de la ignición, luego el resto en orden y de cuatro en cuatro.
  (async () => {
    await Promise.all([0, 15, 23, 33, 50, 80, 119].map(cargar));
    const cola = [...Array(TOTAL).keys()].filter((i) => !cargada[i]);
    const trabajar = async () => {
      while (cola.length) await cargar(cola.shift());
    };
    await Promise.all([trabajar(), trabajar(), trabajar(), trabajar()]);
  })();
  const laMasCercana = (i) => {
    for (let d = 0; d < TOTAL; d++) {
      if (cargada[i - d]) return fotos[i - d];
      if (cargada[i + d]) return fotos[i + d];
    }
    return null;
  };

  // ── El fuego en WebGL: encuadre, zoom al foco, calor, viñeta y el fundido a naranja ──
  const VERTICE = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const FRAGMENTO = `
    precision highp float;
    uniform sampler2D uImg; uniform sampler2D uImg2; uniform float uMezcla; uniform vec2 uRes; uniform vec2 uImgRes; uniform vec2 uFoco;
    uniform float uZoom; uniform float uLuz; uniform float uDisuelve; uniform float uTiempo; uniform float uCalor;
    varying vec2 vUv;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
      return mix(mix(h(i), h(i + vec2(1., 0.)), u.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), u.x), u.y); }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.03 + 1.7; a *= .5; } return v; }
    void main(){
      vec2 uv = vec2(vUv.x, 1. - vUv.y);
      float rs = uRes.x / uRes.y, ri = uImgRes.x / uImgRes.y;
      vec2 cubre = rs > ri ? vec2(1., ri / rs) : vec2(rs / ri, 1.);
      vec2 p = (uv - .5) * cubre + .5;
      p = uFoco + (p - uFoco) / uZoom;
      float t = uTiempo;
      p.x += (n(vec2(p.y * 16., t * 1.7)) - .5) * .009 * uCalor;
      p.y += (n(vec2(p.x * 13., t * 1.3 + 7.)) - .5) * .006 * uCalor;
      vec2 q = clamp(p, .001, .999);
      vec3 c = mix(texture2D(uImg, q).rgb, texture2D(uImg2, q).rgb, uMezcla) * uLuz;
      c = mix(c, c * vec3(1.06, .97, .86), .5);
      float v = smoothstep(1.25, .25, length((uv - .5) * vec2(rs, 1.) * 1.05));
      c *= mix(.45, 1., v);
      vec3 naranja = vec3(1., .478, 0.);
      c = mix(c, naranja * (.6 + .4 * dot(c, vec3(.33))), smoothstep(.0, 1., uDisuelve) * .35);
      float ruido = fbm(uv * vec2(rs, 1.) * 2.6 + vec2(0., -t * .35));
      float umbral = uDisuelve * 1.3 - .12;
      float d = ruido - umbral;
      float hecho = 1. - smoothstep(0., .02, d);
      float brasa = (1. - smoothstep(0., .1, abs(d - .045))) * (1. - hecho) * step(.001, uDisuelve);
      c = mix(c, naranja, hecho);
      c += vec3(1., .72, .35) * brasa * 1.7;
      gl_FragColor = vec4(c, 1.);
    }`;
  let gl = null,
    prog = null,
    texturas = [],
    u = {};
  try {
    gl = lienzo.getContext('webgl', {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
    if (gl) {
      const sombra = (tipo, src) => {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, sombra(gl.VERTEX_SHADER, VERTICE));
      gl.attachShader(prog, sombra(gl.FRAGMENT_SHADER, FRAGMENTO));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('enlace');
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      [
        'uImg',
        'uImg2',
        'uMezcla',
        'uRes',
        'uImgRes',
        'uFoco',
        'uZoom',
        'uLuz',
        'uDisuelve',
        'uTiempo',
        'uCalor',
      ].forEach((k) => (u[k] = gl.getUniformLocation(prog, k)));
      const nuevaTextura = () => {
        const tx = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return { t: tx, foto: null };
      };
      texturas = [nuevaTextura(), nuevaTextura()];
      gl.uniform1i(u.uImg, 0);
      gl.uniform1i(u.uImg2, 1);
    }
  } catch {
    gl = null;
  }
  const c2 = gl ? null : lienzo.getContext('2d');

  const chispasCtx = lienzoChispas.getContext('2d');
  let W = 0,
    H = 0,
    dpr = 1;
  const ajustar = () => {
    dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.25 : 1.5);
    const r = escena.getBoundingClientRect();
    W = Math.round(r.width * dpr);
    H = Math.round(r.height * dpr);
    lienzo.width = W;
    lienzo.height = H;
    lienzoChispas.width = W;
    lienzoChispas.height = H;
    if (gl) gl.viewport(0, 0, W, H);
    puntosDelSimbolo = null;
  };

  // ── Las chispas: suben con el fuego; con el zoom, pasan junto a la cámara ──
  const chispas = [];
  const nuevaChispa = (rapida) => ({
    x: W * (0.5 + (Math.random() - 0.5) * (rapida ? 0.7 : vertical ? 0.9 : 0.45)),
    y: H * (rapida ? 0.5 + (Math.random() - 0.5) * 0.7 : 0.55 + Math.random() * 0.25),
    vx: (Math.random() - 0.5) * 1.6 * dpr,
    vy: -(1.2 + Math.random() * 2.6) * dpr * (rapida ? 1.8 : 1),
    r: (0.6 + Math.random() * 1.6) * dpr,
    vida: 1,
    gasto: 0.006 + Math.random() * 0.012,
    f: Math.random() * 6.28,
  });

  // ── Las brasas que forman lo blanco del símbolo ──
  let puntosDelSimbolo = null;
  const brasas = [];
  const prepararSimbolo = () => {
    const caja = portada.querySelector('.simbolo').getBoundingClientRect();
    const ancho = Math.max(40, Math.round(caja.width * dpr));
    const alto = Math.round(ancho * (139.82874 / 113.11285));
    const o = document.createElement('canvas');
    o.width = ancho;
    o.height = alto;
    const oc = o.getContext('2d');
    oc.scale(ancho / 113.11285, alto / 139.82874);
    oc.fillStyle = '#fff';
    blancos.forEach((b) => oc.fill(new Path2D(b.getAttribute('d'))));
    const datos = oc.getImageData(0, 0, ancho, alto).data;
    const paso = Math.max(2, Math.round(ancho / 34));
    const puntos = [];
    for (let y = 0; y < alto; y += paso)
      for (let x = 0; x < ancho; x += paso)
        if (datos[(y * ancho + x) * 4 + 3] > 128)
          puntos.push([caja.left * dpr + x, caja.top * dpr + y]);
    puntosDelSimbolo = puntos;
    brasas.length = 0;
    puntos.forEach(([tx, ty], i) => {
      const angulo = Math.random() * Math.PI * 2;
      const lejos = Math.max(W, H) * (0.35 + Math.random() * 0.5);
      brasas.push({
        tx,
        ty,
        sx: tx + Math.cos(angulo) * lejos,
        sy: ty + Math.sin(angulo) * lejos * 0.8,
        giro: (Math.random() - 0.5) * 2,
        retraso: ((i % 17) / 17) * 0.25,
        r: (1 + Math.random() * 1.1) * dpr,
      });
    });
  };

  // ── El estado de la escena para un punto del recorrido (p de 0 a 1) ──
  // Hasta PZ lo lleva el deslizamiento, hacia delante y hacia atrás, y si paras se para. De ahí
  // al final (el zoom al fuego, el naranja y la portada) va solo y no tiene vuelta (Richi, 10-dic).
  const PZ = 0.5;
  let p = 0;
  // El reloj del calor: con la mano avanza al deslizar (quieto, quieto); cuando va solo, con el tiempo.
  let tiempo = 0;
  // El vídeo, siempre hacia delante con el recorrido: ni bucles ni idas y vueltas. Con decimales,
  // para fundir cada fotograma con el siguiente y que despacio no vaya a saltos.
  const fotograma = () =>
    p < 0.12
      ? mezcla(0, 14, p / 0.12)
      : p < 0.22
        ? mezcla(14, 33, (p - 0.12) / 0.1)
        : p < PZ
          ? mezcla(33, 95, (p - 0.22) / (PZ - 0.22))
          : mezcla(95, TOTAL - 1, tramo(p, PZ, 0.72));
  // Dos texturas: el fotograma y el siguiente. Al avanzar, el siguiente pasa a ser el actual y
  // solo se sube uno nuevo.
  const cargarEn = (hueco, foto) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, hueco.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, foto);
    hueco.foto = foto;
  };
  const ponerFotos = (fa, fb) => {
    let a = texturas.find((x) => x.foto === fa);
    let b = texturas.find((x) => x.foto === fb);
    if (!a) {
      a = texturas.find((x) => x !== b);
      cargarEn(a, fa);
    }
    if (!b) {
      b = texturas.find((x) => x !== a);
      cargarEn(b, fb);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, a.t);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, b.t);
  };
  const pintar = () => {
    // Empieza en negro del todo y la sartén aparece al deslizar.
    const luz =
      p < 0.12
        ? mezcla(0, 0.5, suave(tramo(p, 0.015, 0.12)))
        : p < 0.22
          ? mezcla(0.5, 1.15, suave(tramo(p, 0.12, 0.22)))
          : // Con la marca, el fuego baja un poco para que se lea; vuelve con el zoom.
            1.08 - 0.42 * suave(tramo(p, 0.33, 0.4)) * (1 - suave(tramo(p, PZ, 0.58)));
    const zoom = 1 + entrada(tramo(p, PZ, 0.72)) * 2.6;
    const disuelve = suave(tramo(p, 0.6, 0.74));
    const calor = 0.2 + tramo(p, 0.15, 0.3) * 0.8 + tramo(p, PZ, 0.7) * 1.4;
    const f = limitar(fotograma(), 0, TOTAL - 1);
    const i = Math.floor(f);
    const fa = laMasCercana(i);
    const fb = (i + 1 < TOTAL && laMasCercana(i + 1)) || fa;
    const m = fa && fb !== fa ? f - i : 0;
    if (gl) {
      if (fa) {
        ponerFotos(fa, fb);
        gl.uniform2f(u.uImgRes, fa.naturalWidth, fa.naturalHeight);
      }
      gl.uniform2f(u.uRes, W, H);
      gl.uniform2f(u.uFoco, FOCO[0], FOCO[1]);
      gl.uniform1f(u.uZoom, zoom);
      gl.uniform1f(u.uLuz, fa ? luz : 0);
      gl.uniform1f(u.uMezcla, m);
      gl.uniform1f(u.uDisuelve, disuelve);
      gl.uniform1f(u.uTiempo, tiempo);
      gl.uniform1f(u.uCalor, calor);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (c2) {
      c2.fillStyle = '#000';
      c2.fillRect(0, 0, W, H);
      if (fa) {
        const rs = W / H,
          ri = fa.naturalWidth / fa.naturalHeight;
        let w = W,
          h = H;
        if (rs > ri) h = W / ri;
        else w = H * ri;
        w *= zoom;
        h *= zoom;
        const x = W * FOCO[0] - w * FOCO[0],
          y = H * FOCO[1] - h * FOCO[1];
        c2.globalAlpha = Math.min(1, luz);
        c2.drawImage(fa, x, y, w, h);
        if (m > 0) {
          c2.globalAlpha = Math.min(1, luz) * m;
          c2.drawImage(fb, x, y, w, h);
        }
        c2.globalAlpha = 1;
      }
      if (disuelve > 0) {
        c2.fillStyle = `rgba(255,122,0,${disuelve})`;
        c2.fillRect(0, 0, W, H);
      }
    }
  };

  // `actividad`: de 0 a 1, lo que se está deslizando. Quieto, no nacen chispas nuevas.
  const pintarChispas = (actividad) => {
    const ctx = chispasCtx;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    // Las chispas del fuego.
    const fuerza = p < PZ ? tramo(p, 0.14, 0.32) : 1 - tramo(p, 0.66, 0.76);
    const encendido = p > 0.13 && p < 0.2 ? 1 : 0;
    const rapida = p > PZ;
    const nacen = (fuerza * (rapida ? 5 : 2.2) + encendido * 6) * actividad;
    for (let i = 0; i < nacen; i++)
      if (Math.random() < nacen - i) chispas.push(nuevaChispa(rapida));
    const zoomVel = rapida ? 1 + tramo(p, PZ, 0.72) * 3 : 1;
    for (let i = chispas.length - 1; i >= 0; i--) {
      const s = chispas[i];
      s.vida -= s.gasto;
      if (s.vida <= 0 || s.y < -20) {
        chispas.splice(i, 1);
        continue;
      }
      s.f += 0.08;
      s.x += (s.vx + Math.sin(s.f) * 0.5 * dpr) * zoomVel;
      s.y += s.vy * zoomVel;
      if (rapida) {
        s.x += (s.x - W / 2) * 0.012 * zoomVel;
        s.y += (s.y - H / 2) * 0.008 * zoomVel;
      }
      const r = s.r * (rapida ? 1 + tramo(p, PZ, 0.72) * 2.5 : 1);
      const a = s.vida * Math.max(fuerza, 0.35);
      ctx.fillStyle = `rgba(255,${Math.round(150 + s.vida * 90)},${Math.round(60 + s.vida * 80)},${a})`;
      ctx.beginPath();
      if (rapida) {
        ctx.ellipse(
          s.x,
          s.y,
          r * (1 + zoomVel * 1.4),
          r * 0.8,
          Math.atan2(s.y - H / 2, s.x - W / 2),
          0,
          Math.PI * 2,
        );
      } else ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (chispas.length > 600) chispas.splice(0, chispas.length - 600);
    // Las brasas que vuelan hasta el símbolo.
    const q0 = tramo(p, 0.74, 0.9);
    if (q0 > 0 && p < 0.97) {
      if (!puntosDelSimbolo) prepararSimbolo();
      const apaga = 1 - tramo(p, 0.89, 0.95);
      for (const b of brasas) {
        const q = salida(limitar((q0 - b.retraso) / (1 - b.retraso)));
        if (q <= 0) continue;
        const curva = Math.sin(q * Math.PI) * 60 * dpr * b.giro;
        const dx = b.tx - b.sx,
          dy = b.ty - b.sy;
        const largo = Math.hypot(dx, dy) || 1;
        const x = mezcla(b.sx, b.tx, q) + (-dy / largo) * curva;
        const y = mezcla(b.sy, b.ty, q) + (dx / largo) * curva;
        const r = b.r * (1.6 - q * 0.6);
        const a = Math.min(1, q * 3) * apaga;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
        gr.addColorStop(
          0,
          `rgba(255,${Math.round(200 + q * 55)},${Math.round(120 + q * 135)},${a})`,
        );
        gr.addColorStop(0.35, `rgba(255,140,30,${a * 0.45 * (1 - q * 0.6)})`);
        gr.addColorStop(1, 'rgba(255,90,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(x, y, r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // El naranja se encoge hasta la barra del símbolo.
  const pintarVelo = () => {
    const k = tramo(p, 0.73, 0.86);
    const lleno = p >= 0.73;
    velo.style.visibility = lleno && k < 1 ? 'visible' : 'hidden';
    lienzo.style.visibility = p < 0.745 ? 'visible' : 'hidden';
    escena.style.background = p < 0.745 ? '#000' : 'transparent';
    if (!lleno || k >= 1) return;
    const r = barra.getBoundingClientRect();
    const e = suave(salida(k));
    const top = r.top * e,
      left = r.left * e,
      right = (innerWidth - r.right) * e,
      bottom = (innerHeight - r.bottom) * e;
    const radio = r.height * 0.1 * e;
    velo.style.clipPath = `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round ${radio.toFixed(1)}px)`;
  };

  // ── La marca en la tercera frase: «Estook», con su logo (Richi, 10-dic). El símbolo se
  // monta, las letras suben desde una ranura y una luz de fuego las recorre. ──
  const marca = intro.querySelector('.marca-frase svg');
  let piezasMarca = null;
  if (marca) {
    const NS = 'http://www.w3.org/2000/svg';
    const trazos = [...marca.querySelectorAll('path')];
    const defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = `
      <linearGradient id="luz-marca" gradientUnits="userSpaceOnUse" x1="-700" y1="0" x2="-100" y2="0">
        <stop offset="0" stop-color="#fff"/><stop offset=".36" stop-color="#fff"/>
        <stop offset=".5" stop-color="#ff9a2e"/><stop offset=".64" stop-color="#fff"/>
        <stop offset="1" stop-color="#fff"/>
      </linearGradient>
      <clipPath id="ranura-marca"><rect x="140" y="28" width="530" height="80"/></clipPath>`;
    marca.prepend(defs);
    const letras = trazos.slice(3);
    const grupo = document.createElementNS(NS, 'g');
    grupo.setAttribute('clip-path', 'url(#ranura-marca)');
    letras.forEach((l) => {
      l.setAttribute('fill', 'url(#luz-marca)');
      grupo.append(l);
    });
    marca.append(grupo);
    piezasMarca = {
      blancos: [trazos[0], trazos[2]],
      barra: trazos[1],
      letras,
      luz: defs.querySelector('#luz-marca'),
    };
  }

  // ── Lo que va con el recorrido: frases, la portada y la barra de arriba ──
  const tl = g.timeline({ defaults: { ease: 'none' }, paused: true });
  tl.to(desliza, { opacity: 0, y: 20, duration: 0.03 }, 0.015);
  [
    [0.05, 0.2],
    [0.21, 0.35],
  ].forEach(([a, b], i) => {
    tl.fromTo(
      frases[i],
      { opacity: 0, y: 40, filter: 'blur(10px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.035, ease: 'power2.out' },
      a,
    ).to(
      frases[i],
      { opacity: 0, y: -40, filter: 'blur(10px)', duration: 0.035, ease: 'power2.in' },
      b - 0.035,
    );
  });
  const tercera = frases[2];
  const restoTercera = tercera.querySelector('.resto');
  g.set(tercera, { filter: 'blur(0px)', scale: 1 });
  tl.fromTo(tercera, { opacity: 0 }, { opacity: 1, duration: 0.004 }, 0.36);
  if (piezasMarca) {
    tl.fromTo(
      piezasMarca.barra,
      { scaleX: 0, transformOrigin: '0% 50%' },
      { scaleX: 1, duration: 0.035, ease: 'power3.out' },
      0.36,
    )
      .fromTo(
        piezasMarca.blancos,
        { opacity: 0, x: -26 },
        { opacity: 1, x: 0, duration: 0.03, stagger: 0.006, ease: 'power2.out' },
        0.366,
      )
      .fromTo(
        piezasMarca.letras,
        { y: 84 },
        { y: 0, duration: 0.034, stagger: 0.0045, ease: 'power3.out' },
        0.374,
      )
      .fromTo(
        piezasMarca.luz,
        { attr: { x1: -700, x2: -100 } },
        { attr: { x1: 700, x2: 1300 }, duration: 0.05, ease: 'power1.inOut' },
        0.398,
      );
  }
  if (restoTercera)
    tl.fromTo(
      restoTercera,
      { opacity: 0, y: 26, filter: 'blur(8px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.03, ease: 'power2.out' },
      0.412,
    );
  // Ya solo: la cámara entra en el fuego atravesando la frase.
  tl.to(
    tercera,
    { opacity: 0, scale: 1.3, filter: 'blur(14px)', duration: 0.036, ease: 'power2.in' },
    PZ + 0.002,
  )
    .to(barraIntro, { opacity: 0, y: -20, duration: 0.03 }, 0.8)
    .fromTo(barra, { opacity: 0 }, { opacity: 1, duration: 0.008 }, 0.855)
    .fromTo(blancos, { opacity: 0 }, { opacity: 1, duration: 0.03, stagger: 0.01 }, 0.88)
    .fromTo(
      entran,
      { opacity: 0, y: 34 },
      { opacity: 1, y: 0, duration: 0.05, stagger: 0.012, ease: 'power2.out' },
      0.88,
    )
    .to(progreso, { opacity: 0, duration: 0.02 }, 0.86)
    .to({}, { duration: 0.02 }, 0.98);

  let visto = false;
  const alMover = () => {
    tl.progress(p);
    progreso.style.transform = `scaleX(${limitar(p / 0.86).toFixed(4)})`;
    const antes = E.enIntro;
    E.enIntro = p < 0.88;
    portada.classList.toggle('lista', p > 0.9);
    if (antes && !E.enIntro && E.mostrarCabecera) E.mostrarCabecera();
    else if (antes !== E.enIntro && E.mirarCabecera) E.mirarCabecera();
    if (!visto && p > 0.95) {
      visto = true;
      guardar('vista');
    }
    pintarVelo();
  };

  // ── Con la mano: el desplazamiento de la página es el recorrido. La rueda, el dedo, el teclado
  // y la barra lateral lo mueven igual, hacia delante o hacia atrás (Richi, 10-dic: sin la barra,
  // quien no tiene rueda no podía bajar). Tras el recorrido queda un colchón: un deslizamiento
  // fuerte no llega a enseñar lo de abajo antes de que la intro lo sujete.
  const lenis = () => window.ESTOOK?.lenis;
  const COLCHON = 0.35;
  let inicio = 0;
  let recorrido = 1;
  const medir = () => {
    const alto = escena.offsetHeight;
    inicio = intro.getBoundingClientRect().top + window.scrollY;
    recorrido = Math.max(1, intro.offsetHeight - alto * (1 + COLCHON));
  };
  let modo = 'mano';
  let objetivo = 0;
  let sujetaEn = 0;
  let viaje = null;
  const leer = () => {
    const y = window.scrollY - inicio;
    const pasada = y > recorrido + escena.offsetHeight * COLCHON * 0.9;
    if (modo === 'sola') {
      // Va sola: se queda donde está. Si se arrastra la barra hasta más abajo, termina ya.
      if (pasada) viaje?.progress(1);
      else if (Math.abs(window.scrollY - sujetaEn) > 1) window.scrollTo(0, sujetaEn);
      return;
    }
    if (modo !== 'mano') return;
    // Un salto hasta más abajo (la barra arrastrada hasta el fondo, un enlace, el tabulador): la
    // intro se cierra y la página se queda donde se quería ir.
    if (pasada) return cerrar();
    objetivo = limitar(y / recorrido) * PZ;
    if (y >= recorrido - 1) empezarSola();
  };
  const sinTeclas = (e) => {
    const mueve = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'];
    if (mueve.includes(e.key) && !e.target.closest?.('input, textarea, select, button, a'))
      e.preventDefault();
  };
  // Ya solo: el zoom al fuego no se controla ni tiene vuelta. La página se sujeta (en lo táctil
  // se corta también la inercia) y lo que quedaba del recorrido se completa deprisa.
  const empezarSola = (saltando = false) => {
    if (modo !== 'mano') return;
    modo = 'sola';
    sujetaEn = window.scrollY;
    lenis()?.stop();
    raiz.classList.add('intro-sujeta');
    window.addEventListener('keydown', sinTeclas);
    const reloj = { p };
    const mover = () => {
      p = reloj.p;
      sucio = true;
      alMover();
    };
    const resto = Math.max(0, PZ - p);
    viaje = g
      .timeline({
        onComplete: () => {
          cerrar(saltando);
          if (saltando)
            setTimeout(
              () => portada.querySelector('.boton.principal')?.focus({ preventScroll: true }),
              60,
            );
        },
      })
      .to(reloj, {
        p: PZ,
        duration: saltando ? limitar(resto * 3, 0, 1.5) : limitar(resto * 2.4, 0, 0.6),
        ease: 'power1.inOut',
        onUpdate: mover,
      })
      .to(reloj, { p: 1, duration: 2.7, ease: 'none', onUpdate: mover });
  };

  // ── Pasada la intro, se cierra: queda la portada y ya no se vuelve al fuego al subir.
  // Solo vuelve con «Ver la intro otra vez». Se quita la altura de la intro y se
  // descuenta del desplazamiento, para que no se note el salto.
  let cerrada = false;
  const cerrar = (arriba = false) => {
    if (cerrada) return;
    cerrada = true;
    modo = 'cerrada';
    visto = true;
    guardar('vista');
    const antes = intro.offsetHeight;
    activa = false;
    window.removeEventListener('scroll', leer);
    window.removeEventListener('keydown', sinTeclas);
    raiz.classList.remove('intro-sujeta');
    lenis()?.start();
    p = 1;
    tl.progress(1);
    raiz.classList.add('intro-directa');
    [escena, lienzo, velo].forEach((e) => e.removeAttribute('style'));
    portada.classList.add('lista');
    otraVez?.removeAttribute('hidden');
    E.enIntro = false;
    const y = arriba ? 0 : Math.max(0, window.scrollY - (antes - intro.offsetHeight));
    const l = lenis();
    if (l) l.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
    ST.refresh();
    if (E.mostrarCabecera) E.mostrarCabecera();
  };

  // Un solo bucle mientras dura la intro. Con la mano, lo que se ve sigue al desplazamiento con
  // un suavizado corto (la barra lateral y el dedo del iPhone van a saltos); quieto, quieto.
  let activa = true;
  let antesT = 0;
  const bucle = (t) => {
    const dt = antesT ? Math.min(0.05, (t - antesT) / 1000) : 1 / 60;
    antesT = t;
    let actividad = 1;
    if (modo === 'mano') {
      const antes = p;
      p += (objetivo - p) * (1 - Math.exp(-dt / 0.085));
      if (Math.abs(objetivo - p) < 0.00004) p = objetivo;
      const paso = Math.abs(p - antes);
      tiempo += paso * 40;
      actividad = limitar(paso / dt / 0.06);
      if (paso > 0) {
        sucio = true;
        alMover();
      }
    } else tiempo += dt;
    if (sucio && p < 0.76) {
      sucio = false;
      pintar();
    }
    pintarChispas(actividad);
    if (activa) requestAnimationFrame(bucle);
  };

  ajustar();
  medir();
  // Solo un cambio de tamaño de verdad: en el móvil, la barra del navegador cambia el alto al
  // deslizar, y rehacer el lienzo entonces lo borraba y lo hacía temblar (10-dic).
  let anchoDeAntes = innerWidth;
  let altoDeAntes = innerHeight;
  window.addEventListener('resize', () => {
    if (cerrada) return;
    const deVerdad =
      innerWidth !== anchoDeAntes || Math.abs(innerHeight - altoDeAntes) > altoDeAntes * 0.25;
    if (window.matchMedia('(hover: none)').matches && !deVerdad) return;
    anchoDeAntes = innerWidth;
    altoDeAntes = innerHeight;
    ajustar();
    medir();
    sucio = true;
    alMover();
  });
  window.addEventListener('scroll', leer, { passive: true });
  if (window.scrollY > 0) window.scrollTo(0, 0);
  alMover();
  if (E.mirarCabecera) E.mirarCabecera();
  requestAnimationFrame(bucle);

  // «Saltar la intro»: no la corta de golpe, la reproduce entera en unos segundos para que se
  // vea (Richi, 10-dic: «que no se la salten de una»), y deja la portada lista.
  saltar.addEventListener('click', () => {
    if (modo !== 'mano') return;
    saltar.disabled = true;
    empezarSola(true);
  });
})();
