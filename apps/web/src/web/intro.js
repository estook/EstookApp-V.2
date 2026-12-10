/* ─────────────────────────────────────────────────────────────
   Estook · la web — la intro. Al deslizar, una sartén a oscuras
   se enciende; la cámara entra en el fuego, el fuego se vuelve
   el naranja de Estook, el naranja se encoge hasta la barra del
   símbolo y las brasas forman lo blanco. Luego, la portada.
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
  const fotos = new Array(TOTAL);
  const cargada = new Array(TOTAL).fill(false);
  const cargar = (i) =>
    new Promise((ok) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        fotos[i] = im;
        cargada[i] = true;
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
    uniform sampler2D uImg; uniform vec2 uRes; uniform vec2 uImgRes; uniform vec2 uFoco;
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
      vec3 c = texture2D(uImg, clamp(p, .001, .999)).rgb * uLuz;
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
    tex = null,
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
        'uRes',
        'uImgRes',
        'uFoco',
        'uZoom',
        'uLuz',
        'uDisuelve',
        'uTiempo',
        'uCalor',
      ].forEach((k) => (u[k] = gl.getUniformLocation(prog, k)));
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u.uImg, 0);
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
  let p = 0;
  let tiempo = 0;
  let vivoDesde = null;
  const fotograma = () => {
    if (p < 0.5) {
      vivoDesde = null;
      const f =
        p < 0.12
          ? mezcla(0, 15, p / 0.12)
          : p < 0.22
            ? mezcla(15, 33, (p - 0.12) / 0.1)
            : mezcla(33, 119, (p - 0.22) / 0.28);
      const vida = p > 0.22 ? Math.sin(tiempo * 7) * 3 + Math.sin(tiempo * 3.1) * 2 : 0;
      return Math.round(limitar(f + vida, 0, 119));
    }
    if (vivoDesde === null) vivoDesde = tiempo;
    const t = ((tiempo - vivoDesde) * 25) % 120;
    return Math.round(119 - (t < 60 ? t : 120 - t));
  };
  let ultimaFoto = null;
  const pintar = () => {
    // Empieza en negro del todo y la sartén aparece al deslizar.
    const luz =
      p < 0.12
        ? mezcla(0, 0.5, suave(tramo(p, 0.015, 0.12)))
        : p < 0.22
          ? mezcla(0.5, 1.15, suave(tramo(p, 0.12, 0.22)))
          : 1.08;
    const zoom = 1 + entrada(tramo(p, 0.48, 0.72)) * 2.6;
    const disuelve = suave(tramo(p, 0.6, 0.74));
    const calor = 0.2 + tramo(p, 0.15, 0.3) * 0.8 + tramo(p, 0.5, 0.7) * 1.4;
    const foto = laMasCercana(fotograma());
    if (gl) {
      if (foto && foto !== ultimaFoto) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, foto);
        gl.uniform2f(u.uImgRes, foto.naturalWidth, foto.naturalHeight);
        ultimaFoto = foto;
      }
      gl.uniform2f(u.uRes, W, H);
      gl.uniform2f(u.uFoco, FOCO[0], FOCO[1]);
      gl.uniform1f(u.uZoom, zoom);
      gl.uniform1f(u.uLuz, ultimaFoto ? luz : 0);
      gl.uniform1f(u.uDisuelve, disuelve);
      gl.uniform1f(u.uTiempo, tiempo);
      gl.uniform1f(u.uCalor, calor);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (c2) {
      c2.fillStyle = '#000';
      c2.fillRect(0, 0, W, H);
      if (foto) {
        const rs = W / H,
          ri = foto.naturalWidth / foto.naturalHeight;
        let w = W,
          h = H;
        if (rs > ri) h = W / ri;
        else w = H * ri;
        w *= zoom;
        h *= zoom;
        const fx = FOCO[0],
          fy = FOCO[1];
        c2.globalAlpha = Math.min(1, luz);
        c2.drawImage(foto, W * fx - w * fx, H * fy - h * fy, w, h);
        c2.globalAlpha = 1;
      }
      if (disuelve > 0) {
        c2.fillStyle = `rgba(255,122,0,${disuelve})`;
        c2.fillRect(0, 0, W, H);
      }
    }
  };

  const pintarChispas = () => {
    const ctx = chispasCtx;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    // Las chispas del fuego.
    const fuerza = p < 0.5 ? tramo(p, 0.14, 0.32) : 1 - tramo(p, 0.66, 0.76);
    const encendido = p > 0.13 && p < 0.2 ? 1 : 0;
    const rapida = p > 0.48;
    const nacen = fuerza * (rapida ? 5 : 2.2) + encendido * 6;
    for (let i = 0; i < nacen; i++)
      if (Math.random() < nacen - i) chispas.push(nuevaChispa(rapida));
    const zoomVel = rapida ? 1 + tramo(p, 0.48, 0.72) * 3 : 1;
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
      const r = s.r * (rapida ? 1 + tramo(p, 0.48, 0.72) * 2.5 : 1);
      const a = s.vida * fuerza;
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

  // ── Lo que va con el recorrido: frases, la portada y la barra de arriba ──
  const tl = g.timeline({ defaults: { ease: 'none' }, paused: true });
  tl.to(desliza, { opacity: 0, y: 20, duration: 0.03 }, 0.015);
  const ventanas = [
    [0.08, 0.2],
    [0.24, 0.35],
    [0.38, 0.5],
  ];
  frases.forEach((f, i) => {
    const [a, b] = ventanas[i];
    tl.fromTo(
      f,
      { opacity: 0, y: 40, filter: 'blur(10px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.035, ease: 'power2.out' },
      a,
    ).to(
      f,
      { opacity: 0, y: -40, filter: 'blur(10px)', duration: 0.035, ease: 'power2.in' },
      b - 0.035,
    );
  });
  tl.to(barraIntro, { opacity: 0, y: -20, duration: 0.03 }, 0.8)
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
  const alMover = (prog) => {
    p = prog;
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
    if (p >= 0.99 && !cerrada) requestAnimationFrame(() => cerrar());
  };

  // ── Pasada la intro, se cierra: queda la portada y ya no se vuelve al fuego al subir.
  // Solo vuelve con «Ver la intro otra vez». Se quita la altura de la intro y se
  // descuenta del desplazamiento, para que no se note el salto.
  let cerrada = false;
  const cerrar = (arriba = false) => {
    if (cerrada) return;
    cerrada = true;
    visto = true;
    guardar('vista');
    const antes = intro.offsetHeight;
    activa = false;
    soltar();
    tl.progress(1);
    raiz.classList.add('intro-directa');
    [escena, lienzo, velo].forEach((e) => e.removeAttribute('style'));
    portada.classList.add('lista');
    otraVez?.removeAttribute('hidden');
    E.enIntro = false;
    const y = arriba ? 0 : Math.max(0, window.scrollY - (antes - intro.offsetHeight));
    const lenis = window.ESTOOK?.lenis;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
    ST.refresh();
    if (E.mostrarCabecera) E.mostrarCabecera();
  };

  // Un solo bucle mientras la intro está a la vista.
  let activa = true,
    pedido = false;
  const bucle = (t) => {
    pedido = false;
    tiempo = t / 1000;
    if (p < 0.76) pintar();
    pintarChispas();
    if (activa) {
      pedido = true;
      requestAnimationFrame(bucle);
    }
  };
  const encender = () => {
    if (!pedido) {
      pedido = true;
      requestAnimationFrame(bucle);
    }
  };

  ajustar();
  // Solo un cambio de tamaño de verdad: en el móvil, la barra del navegador cambia el alto al
  // deslizar, y rehacer el lienzo entonces lo borraba y lo hacía temblar (10-dic).
  let anchoDeAntes = innerWidth;
  let altoDeAntes = innerHeight;
  window.addEventListener('resize', () => {
    const deVerdad =
      innerWidth !== anchoDeAntes || Math.abs(innerHeight - altoDeAntes) > altoDeAntes * 0.25;
    if (window.matchMedia('(hover: none)').matches && !deVerdad) return;
    anchoDeAntes = innerWidth;
    altoDeAntes = innerHeight;
    ajustar();
    alMover(p);
  });
  // ── Por partes y siempre a la misma velocidad (Richi, 10-dic: «hay que deslizar con mucho
  // cuidado»). Antes la intro seguía al dedo: deslizando rápido se pasaba en un suspiro y había
  // que hacerlo con tacto. Ahora la página se queda quieta mientras dura, y cada deslizamiento
  // —fuerte o suave, con el dedo, la rueda o el teclado— lleva a la parte siguiente, que se
  // reproduce a su ritmo: la primera frase, la segunda, la tercera y el fuego hasta la portada.
  const PARTES = [0, 0.14, 0.295, 0.44, 1];
  const RITMO = 0.11; // lo que avanza la intro por segundo
  const estado = { p: 0 };
  let parte = 0;
  let viaje = null;
  let deCorrido = false;
  // Quien se queda mirando una frase no se queda atascado: a los pocos segundos sigue sola.
  const SIGUE_SOLA = 3.2;
  let siguiente = null;
  const ir = (k, { rapido = false } = {}) => {
    parte = limitar(k, 0, PARTES.length - 1);
    const meta = PARTES[parte];
    const distancia = Math.abs(meta - estado.p);
    if (viaje) viaje.kill();
    if (siguiente) siguiente.kill();
    if (distancia < 0.001) return;
    viaje = g.to(estado, {
      p: meta,
      duration: rapido ? 1 + distancia * 3 : limitar(distancia / RITMO, 0.9, 3.8),
      ease: rapido ? 'power1.inOut' : 'power2.inOut',
      onUpdate: () => alMover(estado.p),
      onComplete: () => {
        viaje = null;
        if (!deCorrido && parte > 0 && parte < PARTES.length - 1)
          siguiente = g.delayedCall(SIGUE_SOLA, () => ir(parte + 1));
      },
    });
  };
  // Un gesto es una tanda de movimientos seguidos: la inercia del panel táctil o un dedo que
  // sigue arrastrando no cuentan como otro. Al soltar el dedo, el siguiente sí es nuevo.
  const PAUSA = 220;
  let ultimo = 0;
  const gesto = (sentido) => {
    if (cerrada || deCorrido) return;
    const ahora = performance.now();
    const seguido = ahora - ultimo < PAUSA;
    ultimo = ahora;
    if (!seguido) ir(parte + sentido);
  };
  const vigia = ST.observe({
    target: window,
    type: 'wheel,touch',
    wheelSpeed: -1,
    tolerance: 8,
    preventDefault: true,
    onUp: () => gesto(1),
    onDown: () => gesto(-1),
    onPress: () => {
      ultimo = 0;
    },
  });
  const teclas = (e) => {
    if (cerrada || e.altKey || e.ctrlKey || e.metaKey) return;
    const sobreUnControl = e.target.closest?.('button, a, input, select, textarea');
    const adelante = ['ArrowDown', 'PageDown', ' '].includes(e.key);
    const atras = ['ArrowUp', 'PageUp'].includes(e.key);
    if ((!adelante && !atras) || (e.key === ' ' && sobreUnControl)) return;
    e.preventDefault();
    ultimo = 0;
    gesto(adelante ? 1 : -1);
  };
  window.addEventListener('keydown', teclas);
  // La página no se mueve mientras dura: un dedo que se escapa unos píxeles vuelve arriba. Pero
  // un salto grande es a propósito (la barra lateral, el tabulador hasta el pie, buscar en la
  // página): entonces la intro se cierra y la página se queda donde se quería ir.
  const quietaArriba = () => {
    if (cerrada || window.scrollY <= 0) return;
    if (window.scrollY > window.innerHeight) cerrar();
    else window.scrollTo(0, 0);
  };
  window.addEventListener('scroll', quietaArriba, { passive: true });
  // Sin barra de desplazamiento mientras dura: arrastrarla en el ordenador se saltaba la intro
  // (Richi, 10-dic). El tabulador y los enlaces siguen pudiendo bajar, y entonces la cierran.
  raiz.classList.add('intro-quieta');
  requestAnimationFrame(() => window.ESTOOK?.lenis?.stop());
  const soltar = () => {
    raiz.classList.remove('intro-quieta');
    vigia.kill();
    window.removeEventListener('keydown', teclas);
    window.removeEventListener('scroll', quietaArriba);
    if (viaje) viaje.kill();
    if (siguiente) siguiente.kill();
    window.ESTOOK?.lenis?.start();
  };
  alMover(0);
  if (E.mirarCabecera) E.mirarCabecera();
  encender();

  // «Saltar la intro»: no la corta de golpe, la reproduce entera en unos segundos para que se
  // vea (Richi, 10-dic: «que no se la salten de una»), y deja la portada lista.
  saltar.addEventListener('click', () => {
    if (deCorrido) return;
    deCorrido = true;
    saltar.disabled = true;
    ir(PARTES.length - 1, { rapido: true });
    viaje?.eventCallback('onComplete', () => {
      cerrar(true);
      setTimeout(
        () => portada.querySelector('.boton.principal')?.focus({ preventScroll: true }),
        60,
      );
    });
  });
})();
