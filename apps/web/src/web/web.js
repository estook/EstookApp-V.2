/* ─────────────────────────────────────────────────────────────
   Estook · la web de estook.com (0174). Lo común de todas las
   páginas (cabecera, pie, fondo vivo, desplazamiento suave) y el
   movimiento de cada parte de la portada. La intro del fuego vive
   aparte, en intro.js. Es la maqueta que aprobó Richi el 9-dic
   (docs/maquetas/la-web), con los enlaces de verdad.
   GSAP, ScrollTrigger y Lenis llegan en window desde globales.ts.
   ───────────────────────────────────────────────────────────── */
(() => {
  const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 663.2015 139.82874" role="img" aria-label="Estook"> <path d="M113.11285,17.06433V1.51623c0-.83739-.67884-1.51623-1.51623-1.51623H1.56457C.72718,0,.04834.67884.04834,1.51623H.04834v55.01599c0,.83739.67884,1.51623,1.51623,1.51623h110.03205c.83739,0,1.51623-.67884,1.51623-1.51623v-15.54822c0-.83739-.67884-1.51623-1.51623-1.51623H21.14526c-.83739,0-1.51623-.67884-1.51623-1.51623v-17.85474c0-.83739.67884-1.51623,1.51623-1.51623h90.45136c.83739,0,1.51623-.67884,1.51623-1.51623Z" fill="#fff"/><path d="M1.67386,72.496h109.39937c1.1257,0,2.03962.91392,2.03962,2.03962v17.17086c0,1.1257-.91392,2.03962-2.03962,2.03962H2.08796c-1.1257,0-2.03962-.91392-2.03962-2.03962v-17.58495c0-.89715.72837-1.62552,1.62552-1.62552Z" fill="#ff7a00"/><path d="M111.15729,108.34686H1.51996c-.83948,0-1.51996.68054-1.51996,1.52002v15.15344c0,.52667.2135,1.00348.55859,1.34857.5459.5459,1.22156.55859,1.34857.55859h41.70569l11.95166,12.12091c.96771,1.06451,2.08063,1.01611,2.9516,0l11.61292-12.12091h41.02826c1.05328,0,1.90723-.85388,1.90723-1.90717v-14.76624c0-1.05334-.85394-1.90723-1.90723-1.90723Z" fill="#fff"/><path d="M229.56927,48.25268v-9.67743c0-.9086-.73657-1.64517-1.64517-1.64517h-60.91289c-.93888,0-1.7.76112-1.7,1.7v61.9774c0,.9086.73657,1.64517,1.64517,1.64517h60.96772c.9086,0,1.64517-.73657,1.64517-1.64517v-9.67737c0-.9086-.73657-1.64517-1.64517-1.64517h-45.87091c-.9086,0-1.64517-.73657-1.64517-1.64517v-10.3548c0-.9086.73657-1.64517,1.64517-1.64517h37.74189c.9086,0,1.64517-.73657,1.64517-1.64517v-9.67743c0-.9086-.73657-1.64517-1.64517-1.64517h-37.74189c-.9086,0-1.64517-.73657-1.64517-1.64517v-9.48383c0-.9086.73657-1.64517,1.64517-1.64517h45.87091c.9086,0,1.64517-.73657,1.64517-1.64517Z" fill="#fff"/><path d="M298.25906,63.10745h-35.37091c-.93535,0-1.69361-.75825-1.69361-1.69361v-9.81611c0-.93888.76112-1.7,1.7-1.7h46.63868c.93535,0,1.69361-.75825,1.69361-1.69361v-9.58044c0-.93535-.75825-1.69361-1.69361-1.69361h-52.31451c-5.66092,0-10.25,4.58908-10.25,10.25v18.64514c0,5.66092,4.58908,10.25,10.25,10.25h39.34674c.93535,0,1.69361.75825,1.69361,1.69361v9.82251c0,.93535-.75825,1.69361-1.69361,1.69361h-47.90313c-.93535,0-1.69361.75825-1.69361,1.69361v9.5805c0,.93535.75825,1.69361,1.69361,1.69361h53.86285c5.66092,0,10.25-4.58908,10.25-10.25v-18.6452c0-5.66092-4.58908-10.25-10.25-10.25h-4.26611Z" fill="#fff"/><path d="M398.69074,38.63979c0-.94424-.76546-1.7097-1.7097-1.7097h-65.09672c-.94424,0-1.7097.76546-1.7097,1.7097v9.54826c0,.94424.76546,1.7097,1.7097,1.7097h23.09672c.94424,0,1.7097.76546,1.7097,1.7097v48.93553c0,.94424.76546,1.7097,1.7097,1.7097h11.19352c.94424,0,1.7097-.76546,1.7097-1.7097v-48.93553c0-.94424.76546-1.7097,1.7097-1.7097h23.96769c.94424,0,1.7097-.76546,1.7097-1.7097v-9.54826Z" fill="#fff"/><path d="M473.25926,36.9301h-44.20143c-7.16183,0-12.96764,5.80581-12.96764,12.96764h0v39.38722h0c0,7.16188,5.80584,12.96771,12.9677,12.96771h45.78579c7.16186,0,12.9677-5.80584,12.9677-12.9677h0v-39.38722h0c0-7.16184-5.80581-12.96765-12.96764-12.96765h-1.58449ZM469.13566,89.28496h-34.36974c-2.2774,0-4.1236-1.8462-4.1236-4.1236v-31.14c0-2.2774,1.8462-4.1236,4.1236-4.1236h34.36974c2.2774,0,4.1236,1.8462,4.1236,4.1236v31.14c0,2.2774-1.8462,4.1236-4.1236,4.1236Z" fill="#fff"/><path d="M562.3799,36.93007h-44.20143c-7.16183,0-12.96764,5.80581-12.96764,12.96764h0v39.38722h0c0,7.16188,5.80584,12.96771,12.9677,12.96771h45.78579c7.16186,0,12.9677-5.80584,12.9677-12.9677h0v-39.38722h0c0-7.16184-5.80581-12.96765-12.96764-12.96765h-1.58449ZM558.2563,89.28493h-34.36974c-2.2774,0-4.1236-1.8462-4.1236-4.1236v-31.14c0-2.2774,1.8462-4.1236,4.1236-4.1236h34.36974c2.2774,0,4.1236,1.8462,4.1236,4.1236v31.14c0,2.2774-1.8462,4.1236-4.1236,4.1236Z" fill="#fff"/><path d="M663.03504,100.95316l-27.30571-35.93943c-.4429-.58294-.37662-1.40568.15388-1.9102l26.05282-24.77703c.52985-.5039.17321-1.39643-.558-1.39643h-20.06611c-.34161,0-.67015.13128-.91769.3667l-27.27133,25.93576c-1.20637,1.14729-3.19974.29215-3.19974-1.37266v-23.59825c0-.73539-.59615-1.33154-1.33154-1.33154h-12.92859c-.73539,0-1.33154.59615-1.33154,1.33154v62.65955c0,.73539.59615,1.33154,1.33154,1.33154h12.92863c.73537,0,1.3315-.59613,1.3315-1.3315v-12.55766c0-.36475.14962-.71353.41393-.9649l12.40511-11.79764c.81808-.77802,2.13079-.67227,2.81378.22667l19.6774,25.89905c.25178.33139.64402.52598,1.06021.52598h16.09675c.66955,0,1.04978-.76641.64472-1.29954Z" fill="#fff"/> </svg>`;
  const SIMBOLO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 113.11285 139.82874" role="img" aria-label="Estook"> <path d="M113.11285,17.06433V1.51623c0-.83739-.67884-1.51623-1.51623-1.51623H1.56457C.72718,0,.04834.67884.04834,1.51623H.04834v55.01599c0,.83739.67884,1.51623,1.51623,1.51623h110.03205c.83739,0,1.51623-.67884,1.51623-1.51623v-15.54822c0-.83739-.67884-1.51623-1.51623-1.51623H21.14526c-.83739,0-1.51623-.67884-1.51623-1.51623v-17.85474c0-.83739.67884-1.51623,1.51623-1.51623h90.45136c.83739,0,1.51623-.67884,1.51623-1.51623Z" fill="#fff"/><path d="M1.67386,72.496h109.39937c1.1257,0,2.03962.91392,2.03962,2.03962v17.17086c0,1.1257-.91392,2.03962-2.03962,2.03962H2.08796c-1.1257,0-2.03962-.91392-2.03962-2.03962v-17.58495c0-.89715.72837-1.62552,1.62552-1.62552Z" fill="#ff7a00"/><path d="M111.15729,108.34686H1.51996c-.83948,0-1.51996.68054-1.51996,1.52002v15.15344c0,.52667.2135,1.00348.55859,1.34857.5459.5459,1.22156.55859,1.34857.55859h41.70569l11.95166,12.12091c.96771,1.06451,2.08063,1.01611,2.9516,0l11.61292-12.12091h41.02826c1.05328,0,1.90723-.85388,1.90723-1.90717v-14.76624c0-1.05334-.85394-1.90723-1.90723-1.90723Z" fill="#fff"/> </svg>`;
  const pagina = document.body.dataset.pagina || 'inicio';
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tactil = window.matchMedia('(hover: none)').matches;
  const g = window.gsap;
  const ST = window.ScrollTrigger;
  if (g && ST) g.registerPlugin(ST);
  // En el móvil, la barra del navegador sale y se esconde al deslizar, y la ventana cambia de
  // alto a cada momento. Eso no es cambiar de tamaño: recolocar ahí lo hacía temblar todo
  // (Richi, 10-dic). Se recoloca al cambiar el ancho (girar el móvil) o un alto de verdad.
  const alCambiarDeTamano = (hacer) => {
    let ancho = innerWidth;
    let alto = innerHeight;
    window.addEventListener('resize', () => {
      const deVerdad = innerWidth !== ancho || Math.abs(innerHeight - alto) > alto * 0.25;
      if (tactil && !deVerdad) return;
      ancho = innerWidth;
      alto = innerHeight;
      hacer();
    });
  };
  const ESTOOK = (window.ESTOOK = Object.assign(window.ESTOOK || {}, {
    LOGO,
    SIMBOLO,
    quieto,
    enIntro: false,
  }));
  const $ = (s, d = document) => d.querySelector(s);
  const $$ = (s, d = document) => [...d.querySelectorAll(s)];
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  // Anima una lista solo si tiene algo: GSAP avisa en la consola si no encuentra a quién mover.
  const siHay = (lista, de, a) => {
    if (lista.length) window.gsap.fromTo(lista, de, a);
  };
  const esc = (t) =>
    String(t).replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
  const COLORES = ['--vende', '--cobra', '--coste', '--equipo', '--negocio', '--fogon'];

  // ══ Lo común: cabecera, menú del móvil y pie ═══════════════════
  const ENLACES = [
    ['/', 'Inicio', 'inicio'],
    ['/#que-hace', 'Qué hace', ''],
    ['/precios/', 'Precios', 'precios'],
    ['/descargas/', 'Descargas', 'descargas'],
    ['/contacto/', 'Contacto', 'contacto'],
  ];
  const actual = (clave) => (clave && clave === pagina ? ' aria-current="page"' : '');
  const huecoCabecera = $('[data-cabecera]');
  if (huecoCabecera) {
    // Con la intro por delante, la cabecera nace escondida: sale al terminar la intro.
    const conIntro =
      pagina === 'inicio' &&
      !document.documentElement.classList.contains('intro-directa') &&
      window.scrollY < innerHeight;
    huecoCabecera.outerHTML = `
    <header class="cabecera${conIntro ? ' oculta' : ''}">
      <a class="logo" href="/" aria-label="Estook, inicio">${LOGO}</a>
      <nav class="menu" aria-label="Principal">${ENLACES.map(([h, t, c]) => `<a href="${h}"${actual(c)}>${t}</a>`).join('')}</nav>
      <div class="acciones">
        <a class="boton cristal chico" href="/app/">Entrar</a>
        <a class="boton principal chico" href="/app/#/crear-cuenta">Crear cuenta</a>
        <button class="hamburguesa" type="button" aria-label="Abrir el menú" aria-expanded="false" aria-controls="menu-movil"><span></span><span></span><span></span></button>
      </div>
    </header>
    <nav class="menu-movil" id="menu-movil" aria-label="Menú">
      ${ENLACES.map(([h, t, c]) => `<a href="${h}"${actual(c)}>${t}</a>`).join('')}
      <a class="boton principal" href="/app/#/crear-cuenta">Crear cuenta <span class="flecha">→</span></a>
      <a class="boton cristal" href="/app/">Entrar</a>
    </nav>`;
  }
  const huecoPie = $('[data-pie]');
  if (huecoPie) {
    huecoPie.outerHTML = `
    <footer class="pie">
      <div class="envoltura">
        <div class="columnas">
          <div>
            <a href="/" aria-label="Estook, inicio" style="display:inline-block;margin-bottom:16px">${LOGO.replace('<svg', '<svg style="height:24px;width:auto"')}</a>
            <p style="max-width:300px">La app de gestión y TPV para restaurantes, bares y cafeterías.</p>
            <div class="colores" aria-hidden="true">${COLORES.map((c) => `<i style="--c:var(${c})"></i>`).join('')}</div>
          </div>
          <div><h4>Estook</h4><ul>${ENLACES.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul></div>
          <div><h4>Tu cuenta</h4><ul><li><a href="/app/">Entrar</a></li><li><a href="/app/#/crear-cuenta">Crear cuenta</a></li><li><a href="mailto:info@estook.com">info@estook.com</a></li><li><a href="tel:+34672296226">672 29 62 26</a></li></ul></div>
          <div><h4>Legal</h4><ul><li><a href="/condiciones/#quienes-somos">Aviso legal</a></li><li><a href="/privacidad/">Privacidad</a></li><li><a href="/condiciones/">Condiciones</a></li><li><a href="/privacidad/#cookies">Cookies</a></li><li><a href="/licencias/">Licencias</a></li></ul></div>
        </div>
        <div class="abajo"><span>© 2026 Estook</span><span>Hecho para la hostelería, en España</span></div>
      </div>
    </footer>`;
  }
  $$('[data-logo]').forEach((e) => (e.innerHTML = LOGO));
  $$('[data-simbolo]').forEach((e) => (e.innerHTML = SIMBOLO));

  const cab = $('.cabecera');
  const menuMovil = $('.menu-movil');
  const ham = cab && $('.hamburguesa', cab);
  let menuAbierto = false;
  const abrirMenu = (si) => {
    menuAbierto = si;
    menuMovil.classList.toggle('abierto', si);
    cab.classList.toggle('abierto', si);
    ham.setAttribute('aria-expanded', String(si));
    ham.setAttribute('aria-label', si ? 'Cerrar el menú' : 'Abrir el menú');
    document.documentElement.style.overflow = si ? 'hidden' : '';
    if (si) cab.classList.remove('oculta');
  };
  if (ham) {
    ham.addEventListener('click', () => abrirMenu(!menuAbierto));
    $$('a', menuMovil).forEach((a) => a.addEventListener('click', () => abrirMenu(false)));
    document.addEventListener(
      'keydown',
      (e) => e.key === 'Escape' && menuAbierto && abrirMenu(false),
    );
  }

  // La cabecera: escondida durante la intro, se va al bajar y vuelve al subir.
  let ultimoY = window.scrollY;
  let protegidaHasta = 0;
  const mirarCabecera = () => {
    if (!cab) return;
    const y = window.scrollY;
    if (menuAbierto) return;
    if (ESTOOK.enIntro) cab.classList.add('oculta');
    else if (y > ultimoY + 4 && y > 500 && y > protegidaHasta) cab.classList.add('oculta');
    else if (y < ultimoY - 4 || y < 500) cab.classList.remove('oculta');
    ultimoY = y;
  };
  // Al acabar la intro, la cabecera aparece y aguanta un poco aunque se siga bajando.
  ESTOOK.mostrarCabecera = () => {
    if (!cab) return;
    cab.classList.remove('oculta');
    protegidaHasta = window.scrollY + innerHeight * 0.6;
    ultimoY = window.scrollY;
  };
  window.addEventListener('scroll', mirarCabecera, { passive: true });
  ESTOOK.mirarCabecera = mirarCabecera;

  // ══ El desplazamiento suave ════════════════════════════════════
  let lenis = null;
  if (!quieto && window.Lenis && g && ST) {
    // `syncTouch`: con el dedo, el desplazamiento también lo lleva Lenis, en el mismo fotograma
    // que las animaciones. Sin él, el móvil desliza por su cuenta y lo animado llegaba un
    // fotograma tarde: temblaba en el móvil y en el ordenador no (10-dic). **En el iPhone no**:
    // Safari coloca lo fijo (`position: sticky`) por su lado, y si el desplazamiento lo mueve
    // el código, lo fijo va un fotograma por detrás y tiembla (Richi, 10-dic: «en Android no
    // vibra, en iPhone sí»). Allí desliza Safari, que lo lleva todo a la vez.
    const iPhone =
      /iP(hone|ad|od)/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    lenis = new window.Lenis({
      lerp: 0.11,
      wheelMultiplier: 0.9,
      syncTouch: !iPhone,
      syncTouchLerp: 0.09,
      touchMultiplier: 1.2,
      // Lo que se desliza por dentro (la tabla de Precios a lo ancho, el mensaje de Contacto)
      // sigue deslizándose solo, sin que Lenis se lo lleve.
      allowNestedScroll: true,
    });
    lenis.on('scroll', ST.update);
    g.ticker.add((t) => lenis.raf(t * 1000));
    g.ticker.lagSmoothing(0);
    ESTOOK.lenis = lenis;
  }
  const irA = (y) =>
    lenis
      ? lenis.scrollTo(y, { duration: 1.4 })
      : window.scrollTo({ top: y, behavior: quieto ? 'auto' : 'smooth' });
  ESTOOK.irA = irA;
  // Quien llega de otra página a un sitio concreto (`/precios/#que-lleva-cada-plan`) cae justo en
  // él: el carrusel de encima se monta al abrir y empujaba hacia abajo lo que el navegador ya
  // había dejado en su sitio.
  const alQueSeLlega = $('[data-llegar]');
  if (alQueSeLlega && location.hash === `#${alQueSeLlega.id}`) {
    window.addEventListener('load', () => {
      void document.fonts.ready.then(() => {
        const y = alQueSeLlega.getBoundingClientRect().top + window.scrollY;
        if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
      });
    });
  }
  $$('a[href^="#"], a[href^="/#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href').split('#')[1];
      const destino = id && document.getElementById(id);
      if (!destino) return;
      e.preventDefault();
      irA(destino.getBoundingClientRect().top + window.scrollY - (id === 'que-hace' ? 0 : 90));
    });
  });

  // ══ El fondo vivo: la luz sigue al dedo y cambia con cada parte ═══
  // La luz y el ratón se escriben solo en lo que los usa (el fondo y el eje de la navaja), no en
  // la raíz: una variable en la raíz obliga a recalcular los estilos de toda la página en cada
  // fotograma, y en un Android medio eso daba tirones al deslizar (Richi, 10-dic: «vibra»).
  const conLuz = $$('.fondo-vivo, .eje');
  const fondoVivo = $('.fondo-vivo');
  const escribirLuz = (valor) => conLuz.forEach((el) => el.style.setProperty('--luz', valor));
  const luz = { r: 255, g: 122, b: 0 };
  const ponerLuz = (rgb) => {
    if (!rgb) return;
    const [r, gg, b] = rgb.split(',').map(Number);
    if (!g || quieto) return escribirLuz(`${r}, ${gg}, ${b}`);
    g.to(luz, {
      r,
      g: gg,
      b,
      duration: 1.2,
      ease: 'power2.out',
      overwrite: true,
      onUpdate: () =>
        escribirLuz(`${Math.round(luz.r)}, ${Math.round(luz.g)}, ${Math.round(luz.b)}`),
    });
  };
  ESTOOK.ponerLuz = ponerLuz;
  if (!quieto && !tactil) {
    const meta = { x: innerWidth / 2, y: innerHeight * 0.3 };
    const ahora = { ...meta };
    let andando = false;
    const paso = () => {
      ahora.x += (meta.x - ahora.x) * 0.09;
      ahora.y += (meta.y - ahora.y) * 0.09;
      fondoVivo?.style.setProperty('--mx', ahora.x.toFixed(1) + 'px');
      fondoVivo?.style.setProperty('--my', ahora.y.toFixed(1) + 'px');
      andando = Math.abs(meta.x - ahora.x) + Math.abs(meta.y - ahora.y) > 0.6;
      if (andando) requestAnimationFrame(paso);
    };
    window.addEventListener(
      'pointermove',
      (e) => {
        meta.x = e.clientX;
        meta.y = e.clientY;
        if (!andando) {
          andando = true;
          requestAnimationFrame(paso);
        }
      },
      { passive: true },
    );
  }

  // ══ Lo que aparece al llegar ═══════════════════════════════════
  const aparecen = $$('[data-aparece]');
  if (g && ST && !quieto) {
    ST.batch(aparecen, {
      start: 'top 88%',
      once: true,
      onEnter: (els) =>
        g.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09 }),
    });
  } else
    aparecen.forEach((e) => {
      e.style.opacity = 1;
      e.style.transform = 'none';
    });

  // La luz de cada parte (las que no la llevan por dentro).
  if (ST) {
    $$('main > section[data-luz], .fogon-bloque[data-luz]').forEach((s) => {
      if (s.classList.contains('intro')) return;
      ST.create({
        trigger: s,
        start: 'top 55%',
        end: 'bottom 45%',
        onToggle: (st) => st.isActive && ponerLuz(s.dataset.luz),
      });
    });
  }

  // Las tarjetas que se encienden donde está el ratón.
  $$('.tarjeta, .descarga, .via').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--tx', ((e.clientX - r.left) / r.width) * 100 + '%');
      c.style.setProperty('--ty', ((e.clientY - r.top) / r.height) * 100 + '%');
    });
  });

  // ══ 2 · Muchas apps: las palabras se encienden y los iconos caen ══
  const muchas = $('.muchas');
  if (muchas && g && ST && !quieto) {
    const palabras = $$('.palabra', muchas);
    const iconos = $$('[data-app]', muchas);
    const iman = $('.iman', muchas);
    const respuesta = $('.respuesta', muchas);
    const onda = $('.onda', muchas);
    // Hasta dónde tiene que viajar cada icono para caer en el símbolo.
    const hacia = (el, eje) => {
      const r = el.getBoundingClientRect();
      const m = iman.getBoundingClientRect();
      const ya = g.getProperty(el, eje);
      return eje === 'x'
        ? m.left + m.width / 2 - (r.left + r.width / 2 - ya)
        : m.top + m.height / 2 - (r.top + r.height / 2 - ya);
    };
    const tl = g.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: muchas,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.7,
        invalidateOnRefresh: true,
      },
    });
    palabras.forEach((p, i) =>
      tl.to(p, { color: '#f7f3ee', duration: 0.05 }, (i / palabras.length) * 0.42),
    );
    tl.from(
      iconos,
      { scale: 0.3, rotate: -20, duration: 0.08, stagger: 0.06, ease: 'back.out(2)' },
      0.04,
    )
      .fromTo(
        iman,
        { opacity: 0, scale: 0.6 },
        { opacity: 1, scale: 1, duration: 0.1, ease: 'power2.out' },
        0.5,
      )
      .to(
        iconos,
        {
          x: (i, el) => hacia(el, 'x'),
          y: (i, el) => hacia(el, 'y'),
          scale: 0.5,
          rotate: (i) => (i % 2 ? 1 : -1) * 160,
          duration: 0.2,
          stagger: 0.025,
          ease: 'power2.in',
        },
        0.56,
      )
      .to(iconos, { opacity: 0, duration: 0.04, stagger: 0.025 }, 0.72)
      .to(palabras, { opacity: 0, filter: 'blur(8px)', duration: 0.12 }, 0.6)
      .to(iman, { scale: 1.12, duration: 0.03, yoyo: true, repeat: 1 }, 0.79)
      .fromTo(onda, { opacity: 0.9, scale: 1 }, { opacity: 0, scale: 1.8, duration: 0.1 }, 0.79)
      .fromTo(
        respuesta,
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, duration: 0.1, ease: 'power2.out' },
        0.82,
      )
      .to({}, { duration: 0.08 }, 0.92);
  } else if (muchas) {
    $$('.palabra', muchas).forEach((p) => p.classList.add('dicha'));
    if (quieto) {
      $('.respuesta', muchas).style.opacity = 1;
      $('.iman', muchas).style.opacity = 1;
    }
  }

  // ══ 3 · La flor: se abre como una navaja y cada pétalo enseña su parte ══
  const flor = $('.flor');
  if (flor) {
    const petalos = $$('.petalo', flor);
    const textos = $$('.texto-petalo', flor);
    const pantallas = $$('.pantalla-petalo', flor);
    const barritas = $$('.puntos b', flor);
    const ANGULOS = [-75, -45, -15, 15, 45, 75];
    const INICIO = 1.2;
    let activo = -1;
    const mostrar = (i) => {
      if (i === activo) return;
      const antes = activo;
      activo = i;
      petalos.forEach((p, k) => {
        p.classList.toggle('encendido', k === i);
        p.classList.toggle('apagado', i >= 0 && k !== i);
      });
      if (!g || quieto) {
        textos.forEach((t, k) => (t.style.opacity = k === i ? 1 : 0));
        pantallas.forEach((p, k) => {
          p.style.opacity = k === i ? 1 : 0;
          p.style.visibility = k === i ? 'visible' : 'hidden';
        });
        if (i >= 0) ponerLuz(textos[i].dataset.luz);
        return;
      }
      if (antes >= 0) {
        g.to(textos[antes], { autoAlpha: 0, y: -14, duration: 0.3, overwrite: true });
        g.to(pantallas[antes], {
          autoAlpha: 0,
          y: -24,
          scale: 0.97,
          duration: 0.4,
          overwrite: true,
        });
      }
      if (i >= 0) {
        g.fromTo(
          textos[i],
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.08, ease: 'expo.out', overwrite: true },
        );
        g.fromTo(
          pantallas[i],
          { autoAlpha: 0, y: 46, scale: 0.94 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.95, ease: 'expo.out', overwrite: true },
        );
        siHay(
          $$('.chip-vivo', pantallas[i]),
          { autoAlpha: 0, y: 16, scale: 0.85 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            delay: 0.4,
            stagger: 0.16,
            ease: 'back.out(1.7)',
            overwrite: true,
          },
        );
        ponerLuz(textos[i].dataset.luz);
      }
    };
    if (g && ST && !quieto) {
      g.set(petalos, { rotate: 0, scale: 0.5, autoAlpha: 0 });
      g.set(textos, { autoAlpha: 0 });
      g.set(pantallas, { autoAlpha: 0 });
      const tl = g.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: flor, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        onUpdate: () => {
          const t = tl.time();
          mostrar(t < INICIO - 0.35 ? -1 : limitar(Math.floor(t - INICIO + 0.35), 0, 5));
        },
      });
      tl.to(
        petalos,
        { autoAlpha: 1, scale: 1, duration: 0.3, stagger: 0.04, ease: 'power2.out' },
        0,
      )
        .to(
          petalos,
          { rotate: (k) => ANGULOS[k], duration: 0.85, stagger: 0.03, ease: 'power3.inOut' },
          0.18,
        )
        .to(
          petalos.map((p) => $('svg', p)),
          { rotate: (k) => -ANGULOS[k], duration: 0.85, stagger: 0.03, ease: 'power3.inOut' },
          0.18,
        );
      petalos.forEach((p, k) => {
        tl.to(p, { scale: 1.14, duration: 0.18, ease: 'power2.out' }, INICIO - 0.35 + k).to(
          p,
          { scale: 1, duration: 0.18 },
          INICIO + 0.47 + k,
        );
      });
      barritas.forEach((b, k) =>
        tl.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 1 }, INICIO - 0.35 + k),
      );
      tl.to({}, { duration: 0.4 }, INICIO + 5.65);
    } else {
      ANGULOS.forEach((a, k) => {
        petalos[k].style.transform = `rotate(${a}deg)`;
        $('svg', petalos[k]).style.transform = `rotate(${-a}deg)`;
      });
      mostrar(0);
      // Sin movimiento, los pétalos se tocan para cambiar.
      petalos.forEach((p, k) => p.addEventListener('click', () => mostrar(k)));
    }
  }

  // ══ 4 · Un pedido, de principio a fin ═════════════════════════
  const pintarTicket = (el, piezas) => {
    el.innerHTML = piezas
      .map((p) => {
        if (p.tipo === 'raya') return '<hr>';
        if (p.tipo === 'cortar') return '<p class="tijera" aria-hidden="true">✂</p>';
        if (p.tipo === 'hueco') return `<div style="height:${p.lineas * 1.2}em"></div>`;
        if (p.tipo === 'qr') {
          const lado = p.lado;
          const px = Math.round((p.milimetros / 35) * 104);
          return `<div class="qr"><svg viewBox="0 0 ${lado} ${lado}" style="width:${px}px;height:${px}px" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="${lado}" height="${lado}" fill="#fff"/><path d="${p.d}" fill="#000"/></svg></div>`;
        }
        if (p.tipo === 'dos_columnas')
          return `<p class="dos${p.negrita ? ' negrita' : ''}"><span>${esc(p.izquierda)}</span><span>${esc(p.derecha)}</span></p>`;
        const clases = [
          p.alinear === 'centro' ? 'centro' : p.alinear === 'derecha' ? 'derecha' : '',
          p.negrita ? 'negrita' : '',
          p.tamano === 'doble' ? 'doble' : p.tamano === 'grande' ? 'grande' : '',
          p.negativo ? 'negativo' : '',
        ]
          .join(' ')
          .trim();
        return `<p class="${clases}">${p.negativo ? `<span>${esc(p.texto)}</span>` : esc(p.texto)}</p>`;
      })
      .join('');
  };
  // La impresora cabe siempre en su hueco. Si el ticket es más largo, sale de la boca y sube
  // mientras se imprime, como en la barra: se lee al pasar y al final queda el total y el QR.
  const encajarImpresoras = () =>
    $$('.impresora').forEach((imp) => {
      const papel = $('.papel', imp);
      const salida = $('.salida', imp);
      const hueco = imp.parentElement.clientHeight || innerHeight * 0.6;
      const boca = $('.boca', imp).offsetHeight;
      const alto = papel.offsetHeight;
      const ventana = Math.max(160, Math.min(alto, hueco - boca - 6));
      salida.style.height = ventana + 'px';
      salida.classList.toggle('larga', alto > ventana + 2);
      imp.dataset.ventana = ventana;
      imp.dataset.alto = alto;
      if (imp.ultimo !== undefined) imp.imprimir(imp.ultimo);
    });
  $$('.impresora').forEach((imp) => {
    imp.imprimir = (cuanto) => {
      imp.ultimo = cuanto;
      const ventana = Number(imp.dataset.ventana) || 0;
      const alto = Number(imp.dataset.alto) || 0;
      const y = ventana - cuanto * alto;
      $('.papel', imp).style.transform = `translateY(${y.toFixed(1)}px)`;
    };
  });
  encajarImpresoras();
  alCambiarDeTamano(encajarImpresoras);
  if (document.fonts) document.fonts.ready.then(encajarImpresoras);
  // El ticket de la mesa 3 (ticket.js) se pinta en cuanto están sus datos, lleguen antes o
  // después que esto: al empaquetar, Vite pone lo común de todas las páginas por delante.
  const pintarTickets = () => {
    if (!window.TICKET_DE_LA_MESA_3) return;
    $$('[data-ticket]').forEach((el) => pintarTicket(el, window.TICKET_DE_LA_MESA_3));
    encajarImpresoras();
  };
  ESTOOK.pintarTickets = pintarTickets;
  pintarTickets();

  const pedido = $('.pedido');
  if (pedido) {
    const momentos = $$('.momento', pedido);
    const botones = $$('.riel button', pedido);
    const llenos = $$('.riel b', pedido);
    const impresora = $('.impresora', pedido);
    let ahora = -1;
    const ver = (i) => {
      if (i === ahora) return;
      const antes = ahora;
      ahora = i;
      botones.forEach((b, k) => {
        b.classList.toggle('ahora', k === i);
        b.setAttribute('aria-current', k === i ? 'step' : 'false');
      });
      if (!g || quieto) {
        momentos.forEach((m, k) => {
          m.style.opacity = k === i ? 1 : 0;
          m.style.visibility = k === i ? 'visible' : 'hidden';
        });
        ponerLuz(momentos[i].dataset.luz);
        return;
      }
      if (antes >= 0)
        g.to(momentos[antes], {
          autoAlpha: 0,
          y: antes < i ? -40 : 40,
          duration: 0.45,
          ease: 'power2.in',
          overwrite: true,
        });
      g.fromTo(
        momentos[i],
        { autoAlpha: 0, y: antes < i ? 50 : -50 },
        { autoAlpha: 1, y: 0, duration: 0.85, delay: 0.12, ease: 'expo.out', overwrite: true },
      );
      siHay(
        $$('.que > *', momentos[i]),
        { autoAlpha: 0, y: 24 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.7,
          delay: 0.2,
          stagger: 0.07,
          ease: 'expo.out',
          overwrite: true,
        },
      );
      siHay(
        $$('.aparato', momentos[i]),
        { scale: 0.92, rotate: antes < i ? 2 : -2 },
        { scale: 1, rotate: 0, duration: 1.1, delay: 0.12, ease: 'expo.out', overwrite: true },
      );
      siHay(
        $$('.burbuja-sale', momentos[i]),
        { autoAlpha: 0, y: 20, scale: 0.8 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.6,
          delay: 0.55,
          stagger: 0.22,
          ease: 'back.out(1.8)',
          overwrite: true,
        },
      );
      ponerLuz(momentos[i].dataset.luz);
    };
    const imprimir = (cuanto) => impresora && impresora.imprimir(cuanto);
    if (ST && !quieto) {
      g.set(momentos, { autoAlpha: 0 });
      ST.create({
        trigger: pedido,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (st) => {
          const p = st.progress * 6;
          const i = limitar(Math.floor(p), 0, 5);
          ver(i);
          llenos.forEach(
            (b, k) => (b.style.transform = `scaleX(${limitar(p - k, 0, 1).toFixed(3)})`),
          );
          imprimir(i < 4 ? 0 : i > 4 ? 1 : limitar((p - 4) / 0.8, 0, 1));
        },
      });
      ver(0);
      imprimir(0);
    } else {
      ver(0);
      imprimir(1);
    }
    // Tocar un paso del riel lleva a él.
    botones.forEach((b, k) =>
      b.addEventListener('click', () => {
        if (!ST || quieto) {
          ver(k);
          llenos.forEach((l, j) => (l.style.transform = `scaleX(${j <= k ? 1 : 0})`));
          return;
        }
        const recorrido = pedido.offsetHeight - innerHeight;
        irA(pedido.offsetTop + ((k + 0.45) / 6) * recorrido);
      }),
    );
  }

  // ══ 5 · Móvil, tablet u ordenador, y «Se va internet» ═════════
  const aparatos = $('.aparatos');
  if (aparatos) {
    const CUENTA = {
      movil: {
        titulo: 'En tu móvil',
        frase: 'El comandero de cada camarero.',
        con: [
          'Toma nota en la mesa: la cocina lo ve al momento.',
          'Cobra en la mesa con tu datáfono.',
          'Tu Panel y tus avisos, estés donde estés.',
        ],
        sin: [
          'Las comandas se guardan en el móvil.',
          'Con la caja de Windows en el local, llegan a cocina por la red del local.',
          'Al volver la conexión, todo se sincroniza solo.',
        ],
      },
      tablet: {
        titulo: 'En tu tablet',
        frase: 'Barra, sala o pantalla de cocina.',
        con: [
          'El plano con el color de cada mesa.',
          'La pantalla de cocina, con sus pases y alergias.',
          'Ticket e impresora, desde la misma tablet.',
        ],
        sin: [
          'La sala sigue abierta y se toma nota igual.',
          'Lo pendiente de sincronizar se marca en ámbar.',
          'Al volver la conexión, se sincroniza sola.',
        ],
      },
      pc: {
        titulo: 'En tu ordenador',
        frase: 'La caja de Windows y toda la gestión.',
        con: [
          'La caja: cobra, imprime y cierra el día.',
          'El almacén, los escandallos y los turnos, cómodos.',
          'Tus informes, listos para tu gestoría.',
        ],
        sin: [
          'La caja cobra, firma el ticket e imprime sin internet.',
          'Hace de servidor del local: comanderos y cocina se conectan a ella.',
          'Los tickets firmados se envían al volver la conexión.',
        ],
      },
    };
    const pestanas = $$('.pestanas [role=tab]', aparatos);
    const bola = $('.pestanas .bola', aparatos);
    const cuadros = $$('.cuadro', aparatos);
    const interruptor = $('.interruptor', aparatos);
    const titulo = $('[data-titulo-aparato]', aparatos);
    const frase = $('[data-frase-aparato]', aparatos);
    const lista = $('[data-lista-aparato]', aparatos);
    let cual = 'movil';
    let sinRed = false;
    const moverBola = (b) => {
      bola.style.left = b.offsetLeft + 'px';
      bola.style.width = b.offsetWidth + 'px';
    };
    const contar = (animar) => {
      const c = CUENTA[cual];
      titulo.textContent = sinRed ? `${c.titulo}, sin internet` : c.titulo;
      frase.textContent = sinRed ? 'Sin internet, todo sigue funcionando.' : c.frase;
      lista.innerHTML = (sinRed ? c.sin : c.con).map((t) => `<li>${esc(t)}</li>`).join('');
      if (animar && g && !quieto)
        g.fromTo(
          [titulo, frase, ...lista.children],
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.06, ease: 'expo.out' },
        );
    };
    const elegir = (b, animar = true) => {
      pestanas.forEach((o) => {
        o.setAttribute('aria-selected', String(o === b));
        o.tabIndex = o === b ? 0 : -1;
      });
      moverBola(b);
      cual = b.id.replace('pestana-', '');
      cuadros.forEach((q) => {
        const es = q.id === `cuadro-${cual}`;
        if (es) {
          q.hidden = false;
          if (animar && g && !quieto)
            g.fromTo(
              q,
              { autoAlpha: 0, y: 30, scale: 0.96 },
              { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, ease: 'expo.out' },
            );
        } else q.hidden = true;
      });
      contar(animar);
    };
    pestanas.forEach((b, k) => {
      b.addEventListener('click', () => elegir(b));
      b.addEventListener('keydown', (e) => {
        const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!paso) return;
        const otra = pestanas[(k + paso + pestanas.length) % pestanas.length];
        otra.focus();
        elegir(otra);
      });
    });
    const ponerSinRed = (si) => {
      if (si === sinRed) return;
      sinRed = si;
      interruptor.setAttribute('aria-checked', String(sinRed));
      aparatos.classList.toggle('sin-red', sinRed);
      $$('.en-linea', aparatos).forEach(
        (e) => (e.textContent = sinRed ? 'Sin internet' : 'En línea'),
      );
      ponerLuz(sinRed ? '245,183,11' : aparatos.dataset.luz);
      contar(true);
    };
    // Se va internet solo, al bajar por la sección (Richi, 10-dic), y vuelve al subir. Si alguien
    // toca el interruptor, manda él y ya no se mueve solo.
    let tocado = false;
    interruptor.addEventListener('click', () => {
      tocado = true;
      ponerSinRed(!sinRed);
    });
    if (ST && !quieto)
      ST.create({
        trigger: $('.mesa-de-trabajo', aparatos) || aparatos,
        start: 'top 25%',
        onEnter: () => !tocado && ponerSinRed(true),
        onLeaveBack: () => !tocado && ponerSinRed(false),
      });
    requestAnimationFrame(() => elegir(pestanas[0], false));
    alCambiarDeTamano(() =>
      moverBola(pestanas.find((b) => b.getAttribute('aria-selected') === 'true')),
    );
  }

  // ══ 7 · Los precios: el carrusel ═══════════════════════════════
  // Lo que lleva cada plan, tal cual lo dice la app (packages/dominio/src/registro.ts).
  // **Gestión empieza en «Próximamente»** y se enciende cuando la API dice que se puede contratar
  // (`abrirLosPlanes`, en `llegada.ts`): la web se publica sola al fusionar, antes que la API (0232).
  const PLANES = [
    {
      codigo: 'gestion',
      nombre: 'Gestión',
      color: '#a78bfa',
      luz: '139,92,246',
      para: 'Lleva las compras, los costes y el equipo. Sigues cobrando con tu caja de siempre.',
      mes: 14.99,
      ano: 164.89,
      pronto: true,
      lleva: [
        'Almacén, compras y precios, con una foto',
        'Lo que cuesta cada plato',
        'Carta con QR y alérgenos',
        'Turnos, fichajes y chat del equipo',
        'El total del día, a mano o con foto',
        '120 fotos y 30 preguntas a Fogón al mes',
      ],
    },
    {
      codigo: 'esencial',
      nombre: 'Esencial',
      color: '#38bdf8',
      luz: '56,189,248',
      para: 'Con el TPV que ya tienes: sus ventas entran solas en Estook. El primero, Ágora.',
      mes: 39,
      ano: 429,
      pronto: true,
      lleva: [
        'Las ocho apps completas',
        'Carta digital con QR',
        'Documentos sin límite',
        'Acceso para tu gestoría',
        'Las ventas de tu TPV, conectadas (primero Ágora)',
      ],
    },
    {
      codigo: 'pro',
      nombre: 'Pro',
      color: '#ff7a00',
      luz: '255,122,0',
      para: 'Todo lo de Gestión, y además cobras con Estook TPV y tu datáfono.',
      mes: 69,
      ano: 759,
      pronto: false,
      lleva: [
        'Estook TPV: la sala, la cocina y la caja',
        'Tickets y facturas como pide Hacienda',
        'Las ventas entran solas',
        'El almacén baja solo con cada venta',
        'Con qué platos ganas más',
        'Uber Eats y para llevar',
        '500 créditos de Fogón al mes',
        'Te ayudamos a ponerlo en marcha',
      ],
    },
    {
      codigo: 'pay',
      nombre: 'Pay',
      color: '#22c55e',
      luz: '34,197,94',
      para: 'Todo lo de Pro, y cobras con tarjeta en el móvil, sin datáfono.',
      mes: 79,
      ano: 869,
      pronto: true,
      lleva: [
        'Todo lo de Pro',
        'Cobra con tarjeta en el móvil y en los TPV Android',
        'Cobra desde la caja de Windows en el aparato vinculado',
        'Sin datáfono y sin comisión de Estook',
      ],
    },
  ];
  ESTOOK.PLANES = PLANES;
  const coma = (n) => n.toFixed(2).replace('.', ',');
  // 69 €, 14,99 €: los céntimos, solo si los hay.
  const enEuros = (n) => (Number.isInteger(n) ? String(n) : coma(n));
  const elBotonDe = (p) =>
    p.pronto
      ? '<a class="boton cristal" aria-disabled="true" tabindex="-1">Muy pronto</a>'
      : `<a class="boton principal" href="/app/#/crear-cuenta">Empezar con ${p.nombre} <span class="flecha">→</span></a>`;
  const visto =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const flecha = (d) =>
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  $$('[data-carrusel]').forEach((hueco) => {
    const seccion = hueco.closest('section') || document.body;
    hueco.outerHTML = `
      <div class="carrusel" role="region" aria-roledescription="carrusel" aria-label="Los planes de Estook">
        <div class="nombre-gigante" aria-hidden="true"></div>
        ${PLANES.map(
          (p, i) => `
        <article class="tarjeta-plan" data-plan="${p.codigo}" style="--c:${p.color}" aria-roledescription="plan" aria-label="${i + 1} de ${PLANES.length}: ${p.nombre}">
          <div class="arriba"><span class="nombre">${p.nombre}</span><span class="chapita ${p.pronto ? '' : 'viva'}">${p.pronto ? 'Próximamente' : 'Disponible'}</span></div>
          <p class="para">${p.para}</p>
          <div class="precio"><strong data-mes="${p.mes}" data-ano="${p.ano}">${enEuros(p.mes)}</strong><span>€ <em class="periodo" style="font-style:normal">al mes</em></span></div>
          <p class="nota" data-nota-mes="Por local, sin IVA." data-nota-ano="Te sale a ${coma(p.ano / 12)} € al mes: un mes gratis.">Por local, sin IVA.</p>
          <ul>${p.lleva.map((l) => `<li>${visto}<span>${l}</span></li>`).join('')}</ul>
          ${elBotonDe(p)}
        </article>`,
        ).join('')}
        <div class="flechas-carrusel"><button type="button" aria-label="Plan anterior">${flecha('m15 18-6-6 6-6')}</button><button type="button" aria-label="Plan siguiente">${flecha('m9 18 6-6-6-6')}</button></div>
      </div>
      <div class="puntos-planes" role="group" aria-label="Elige un plan">${PLANES.map((p) => `<button type="button" style="--c:${p.color}" aria-label="${p.nombre}"></button>`).join('')}</div>
      <div class="envoltura"><p class="letra-pequena"><span>Precios <b>por local</b>, sin IVA.</span><span>Al mes, <b>sin permanencia</b>.</span><span>Aparatos y empleados <b>sin límite</b>.</span><span>Desde 3 locales, <b>un 5 % menos</b>.</span><span>Más de 10 locales: <a href="/contacto/" style="text-decoration:underline">hablamos</a>.</span><span>¿Cierras por temporada? <b>Pausa</b>, 9 € al mes, desde Esencial.</span></p></div>`;
    const carrusel = $('.carrusel', seccion);
    const tarjetas = $$('.tarjeta-plan', carrusel);
    const gigante = $('.nombre-gigante', carrusel);
    const puntos = $$('.puntos-planes button', seccion);
    const fondo = $('.fondo-plan', seccion);
    // Se empieza por Pro, el que se recomienda.
    let actualPlan = PLANES.findIndex((p) => p.codigo === 'pro');
    let arrastre = 0;
    // El nombre de fondo cabe siempre entero: «Esencial» no cabía en el móvil (Richi, 10-dic).
    const encajar = () => {
      // La tarjeta más larga cabe entera: en un móvil estrecho tapaba los puntos de debajo.
      carrusel.style.minHeight = `${Math.max(...tarjetas.map((t) => t.offsetHeight)) + 84}px`;
      gigante.style.fontSize = '';
      const sitio = carrusel.clientWidth * 0.92;
      const ancho = gigante.scrollWidth;
      if (ancho > sitio) {
        const tam = parseFloat(getComputedStyle(gigante).fontSize);
        gigante.style.fontSize = ((tam * sitio) / ancho).toFixed(1) + 'px';
      }
    };
    const colocar = (animar = true) => {
      const ancho = Math.min(innerWidth, 1100);
      tarjetas.forEach((t, k) => {
        const d = k - actualPlan + arrastre;
        const a = Math.abs(d);
        const props = {
          xPercent: -50,
          yPercent: -50,
          x: d * Math.min(ancho * 0.36, 400),
          scale: 1 - Math.min(a, 2) * 0.13,
          rotateY: d * -12,
          opacity: a > 1.6 ? 0 : 1 - a * 0.45,
          zIndex: 10 - Math.round(a * 2),
          filter: `blur(${(Math.min(a, 1.5) * 3).toFixed(1)}px)`,
        };
        t.setAttribute('aria-hidden', String(k !== actualPlan));
        $$('a, button', t).forEach((e) => {
          if (!e.hasAttribute('aria-disabled')) e.tabIndex = k === actualPlan ? 0 : -1;
        });
        if (g && animar && !quieto)
          g.to(t, { ...props, duration: arrastre ? 0.15 : 0.8, ease: 'expo.out', overwrite: true });
        else if (g) g.set(t, props);
        else {
          t.style.transform = `translate(calc(-50% + ${props.x}px), -50%) scale(${props.scale})`;
          t.style.opacity = props.opacity;
          t.style.zIndex = props.zIndex;
        }
      });
      const p = PLANES[actualPlan];
      seccion.style.setProperty('--c', p.color);
      puntos.forEach((b, k) => b.setAttribute('aria-current', String(k === actualPlan)));
      if (gigante.textContent !== p.nombre) {
        if (g && !quieto && animar) {
          g.to(gigante, {
            opacity: 0,
            y: 30,
            duration: 0.25,
            onComplete: () => {
              gigante.textContent = p.nombre;
              encajar();
              g.fromTo(
                gigante,
                { opacity: 0, y: -30 },
                { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' },
              );
            },
          });
        } else gigante.textContent = p.nombre;
      }
      encajar();
      if (fondo) fondo.style.setProperty('--c', p.color);
      ponerLuz(p.luz);
    };
    const ir = (k) => {
      actualPlan = (k + PLANES.length) % PLANES.length;
      arrastre = 0;
      colocar();
    };
    if (g) g.set(tarjetas, { transformPerspective: 1200 });
    colocar(false);
    const [antes, despues] = $$('.flechas-carrusel button', carrusel);
    antes.addEventListener('click', () => ir(actualPlan - 1));
    despues.addEventListener('click', () => ir(actualPlan + 1));
    puntos.forEach((b, k) => b.addEventListener('click', () => ir(k)));
    tarjetas.forEach((t, k) =>
      t.addEventListener('click', (e) => {
        if (k !== actualPlan) {
          e.preventDefault();
          ir(k);
        }
      }),
    );
    carrusel.tabIndex = 0;
    // Las flechas del teclado pasan de plan mientras el carrusel está a la vista, sin tener que
    // pulsarlo antes (Richi, 10-dic: «en el ordenador no funcionan las flechas»).
    let aLaVista = false;
    if ('IntersectionObserver' in window)
      new IntersectionObserver(([e]) => (aLaVista = e.isIntersecting), { threshold: 0.5 }).observe(
        carrusel,
      );
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (!aLaVista && !carrusel.contains(document.activeElement)) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      ir(actualPlan + (e.key === 'ArrowRight' ? 1 : -1));
    });
    // Deslizar con el dedo o el ratón; un toque sin arrastrar en la tarjeta de al lado la trae.
    let desde = null;
    let tocada = -1;
    carrusel.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a,button')) return;
      desde = e.clientX;
      tocada = tarjetas.indexOf(e.target.closest('.tarjeta-plan'));
      carrusel.setPointerCapture(e.pointerId);
    });
    carrusel.addEventListener('pointermove', (e) => {
      if (desde === null) return;
      arrastre = limitar((e.clientX - desde) / Math.min(innerWidth * 0.5, 400), -1, 1);
      colocar();
    });
    const soltar = () => {
      if (desde === null) return;
      desde = null;
      const salto = arrastre < -0.2 ? 1 : arrastre > 0.2 ? -1 : 0;
      const sinArrastre = Math.abs(arrastre) < 0.03;
      arrastre = 0;
      if (sinArrastre && tocada >= 0 && tocada !== actualPlan) ir(tocada);
      else ir(actualPlan + salto);
    };
    carrusel.addEventListener('pointerup', soltar);
    carrusel.addEventListener('pointercancel', soltar);
    alCambiarDeTamano(() => colocar(false));
    if (document.fonts) document.fonts.ready.then(encajar);
    if (ST)
      ST.create({
        trigger: seccion,
        start: 'top 55%',
        end: 'bottom 45%',
        onToggle: (st) => st.isActive && ponerLuz(PLANES[actualPlan].luz),
      });
  });
  // Al mes o al año: los números cuentan hasta su sitio.
  $$('.alterna').forEach((alterna) => {
    const bola = $('.bola', alterna);
    const botones = $$('button', alterna);
    const mover = (b) => {
      bola.style.left = b.offsetLeft + 'px';
      bola.style.width = b.offsetWidth + 'px';
    };
    requestAnimationFrame(() => mover(botones[0]));
    alCambiarDeTamano(() => mover(botones.find((b) => b.getAttribute('aria-pressed') === 'true')));
    botones.forEach((b) =>
      b.addEventListener('click', () => {
        botones.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        mover(b);
        const ano = b.dataset.periodo === 'ano';
        $$('.precio strong[data-mes]').forEach((s) => {
          const hasta = Number(ano ? s.dataset.ano : s.dataset.mes);
          const desde = Number(s.textContent.replace(',', '.')) || 0;
          if (quieto || !g) {
            s.textContent = enEuros(hasta);
            return;
          }
          const o = { v: desde };
          g.to(o, {
            v: hasta,
            duration: 0.9,
            ease: 'expo.out',
            onUpdate: () => (s.textContent = Math.round(o.v)),
            // Los céntimos, al llegar: contándolos parpadean.
            onComplete: () => (s.textContent = enEuros(hasta)),
          });
        });
        $$('.periodo').forEach((p) => (p.textContent = ano ? 'al año' : 'al mes'));
        $$('.nota[data-nota-ano]').forEach(
          (n) => (n.textContent = ano ? n.dataset.notaAno : n.dataset.notaMes),
        );
      }),
    );
  });

  // ══ 8 · Las preguntas ══════════════════════════════════════════
  const PREGUNTAS = [
    [
      '¿Tengo que cambiar de TPV?',
      'No. Con Gestión sigues cobrando con tu caja: cada día pones el total, a mano o con una foto del cierre. Con Pro, Estook trae su propio TPV: la sala, la cocina y la caja, en los aparatos que quieras. Y Esencial conectará el que ya tienes (muy pronto, empezando por Ágora).',
    ],
    [
      '¿Y si se va internet?',
      'Sigues trabajando. Cada aparato guarda lo que haces y la caja de Windows cobra, firma el ticket e imprime sin conexión. Cuando vuelve, todo sube solo.',
    ],
    [
      '¿En qué aparatos funciona?',
      'En el móvil, la tablet y el ordenador. La app de gestión va en el navegador o instalada; Estook TPV tiene su caja para Windows y va en tablets y móviles.',
    ],
    [
      '¿El ticket cumple con Hacienda?',
      'Sí. Cada ticket sale firmado, con su número y su QR tributario, como pide la ley antifraude. Y lleva otro QR para que tu cliente pida su factura desde el móvil.',
    ],
    [
      '¿Hay permanencia?',
      'No. Pagas por local, al mes o al año (el año te sale con un mes gratis), y te das de baja cuando quieras desde Ajustes. Sigues con todo hasta que acaba lo que has pagado, que no se devuelve: si prefieres decidir mes a mes, elige pagar al mes.',
    ],
    [
      '¿Qué es Fogón?',
      'La IA de Estook. Lee tus albaranes, prepara el pedido, te ayuda con el cuadrante y responde reseñas. Viene en tu plan. Con Gestión, 120 fotos y 30 preguntas al mes; con Pro, 500 créditos: una pregunta gasta 1 y leer un albarán, 3.',
    ],
    [
      '¿Mis datos son míos?',
      'Siempre. Los puedes exportar cuando quieras, y si cierras por temporada, la Pausa los guarda por 9 € al mes.',
    ],
    [
      '¿Me ayudáis a empezar?',
      'Sí. Con Pro, te acompañamos en la puesta en marcha: la carta, la sala, los aparatos y tu equipo. Escríbenos a info@estook.com o llama al 672 29 62 26.',
    ],
  ];
  $$('[data-preguntas]').forEach((l) => {
    if (l.children.length) return; // ya escritas en el HTML: aparecen con las demás
    l.innerHTML = PREGUNTAS.map(
      ([p, r]) =>
        `<details class="pregunta" data-aparece><summary>${p}</summary><p>${r}</p></details>`,
    ).join('');
    const nuevas = $$('[data-aparece]', l);
    if (g && ST && !quieto)
      ST.batch(nuevas, {
        start: 'top 90%',
        once: true,
        onEnter: (els) =>
          g.to(els, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 }),
      });
    else
      nuevas.forEach((e) => {
        e.style.opacity = 1;
        e.style.transform = 'none';
      });
  });

  // ══ El cierre: una llama pequeña que respira ═══════════════════
  // Tres lenguas (roja, naranja y el corazón claro) que se mecen con el tiempo, no con los fotogramas:
  // aunque el aparato vaya lento, la llama sigue teniendo su forma.
  const llama = (lienzo, { chispas = true } = {}) => {
    const c = lienzo.getContext('2d');
    const W = lienzo.width,
      H = lienzo.height;
    const cx = W / 2,
      base = H * 0.9;
    const CAPAS = [
      { s: 1, abajo: 'rgba(255,61,0,0.95)', arriba: 'rgba(255,61,0,0)', fase: 0, desenfoque: 3 },
      {
        s: 0.74,
        abajo: 'rgba(255,122,0,1)',
        arriba: 'rgba(255,150,0,0.05)',
        fase: 1.7,
        desenfoque: 1.5,
      },
      {
        s: 0.46,
        abajo: 'rgba(255,236,190,1)',
        arriba: 'rgba(255,200,90,0.1)',
        fase: 3.1,
        desenfoque: 0.5,
      },
    ];
    const lengua = (t, { s, abajo, arriba, fase, desenfoque }) => {
      const h =
        H * 0.8 * s * (1 + 0.06 * Math.sin(t * 7.3 + fase) + 0.04 * Math.sin(t * 13.1 + fase * 2));
      const w = W * 0.3 * s * (1 + 0.05 * Math.sin(t * 5.1 + fase));
      const vaiven = (Math.sin(t * 3.2 + fase) * 0.06 + Math.sin(t * 7.7 + fase) * 0.025) * W * s;
      const px = cx + vaiven,
        py = base - h;
      const g = c.createLinearGradient(0, base, 0, py);
      g.addColorStop(0, abajo);
      g.addColorStop(0.55, abajo);
      g.addColorStop(1, arriba);
      c.filter = `blur(${desenfoque}px)`;
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(cx, base);
      c.bezierCurveTo(
        cx - w * 1.05,
        base - h * 0.02,
        cx - w * 0.98,
        base - h * 0.5,
        cx - w * 0.28 + vaiven * 0.5,
        base - h * 0.72,
      );
      c.quadraticCurveTo(px - w * 0.04, py + h * 0.13, px, py);
      c.quadraticCurveTo(
        px + w * 0.14,
        py + h * 0.22,
        cx + w * 0.3 + vaiven * 0.5,
        base - h * 0.64,
      );
      c.bezierCurveTo(cx + w * 0.98, base - h * 0.5, cx + w * 1.05, base - h * 0.02, cx, base);
      c.fill();
    };
    const motas = [];
    let visible = false,
      antes = 0;
    const dibujar = (ahora) => {
      const t = (ahora || performance.now()) / 1000;
      const dt = Math.min(0.1, antes ? t - antes : 0.016);
      antes = t;
      c.clearRect(0, 0, W, H);
      // El resplandor del suelo, aplastado como la luz sobre una mesa: un círculo se salía por
      // debajo del lienzo y se cortaba en una raya recta (Richi, 10-dic).
      const r = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.5);
      r.addColorStop(0, `rgba(255,110,0,${0.32 + 0.06 * Math.sin(t * 6)})`);
      r.addColorStop(1, 'rgba(255,61,0,0)');
      c.filter = 'none';
      c.save();
      c.translate(cx, base);
      c.scale(1, Math.min(1, ((H - base) * 0.9) / (W * 0.5)));
      c.fillStyle = r;
      c.fillRect(-W / 2, -W / 2, W, W);
      c.restore();
      c.globalCompositeOperation = 'lighter';
      CAPAS.forEach((capa) => lengua(t, capa));
      c.filter = 'none';
      if (chispas && Math.random() < dt * 7)
        motas.push({
          x: cx + (Math.random() - 0.5) * W * 0.18,
          y: base - H * 0.5,
          vx: (Math.random() - 0.5) * 18,
          vy: -30 - Math.random() * 40,
          v: 1,
        });
      for (let i = motas.length - 1; i >= 0; i--) {
        const m = motas[i];
        m.x += m.vx * dt + Math.sin(t * 9 + i) * 0.3;
        m.y += m.vy * dt;
        m.v -= dt * 0.8;
        if (m.v <= 0) {
          motas.splice(i, 1);
          continue;
        }
        c.fillStyle = `rgba(255,${180 + Math.round(m.v * 60)},120,${m.v})`;
        c.fillRect(m.x, m.y, 2, 2);
      }
      c.globalCompositeOperation = 'source-over';
      if (visible) requestAnimationFrame(dibujar);
    };
    if (quieto) {
      dibujar(1500);
      return;
    }
    new IntersectionObserver(([e]) => {
      const estaba = visible;
      visible = e.isIntersecting;
      if (visible && !estaba) {
        antes = 0;
        requestAnimationFrame(dibujar);
      }
    }).observe(lienzo);
  };
  $$('.llama-final canvas').forEach((l) => llama(l));

  // ══ La linterna del cierre: el ratón ilumina la foto ═══════════════
  // Solo con ratón; en el móvil la luz se queda quieta sobre la tablet. Las variables se escriben
  // en la foto, no en la raíz (lo que daba tirones en Android).
  const fotoCierre = $('.foto-cierre');
  if (fotoCierre && !quieto && !tactil) {
    const cierre = fotoCierre.closest('section');
    const reposo = () => {
      const r = cierre.getBoundingClientRect();
      return { x: r.width * 0.78, y: r.height * 0.46 };
    };
    let meta = null;
    let ahora = null;
    let andando = false;
    const paso = () => {
      const m = meta || reposo();
      ahora = ahora || m;
      ahora = { x: ahora.x + (m.x - ahora.x) * 0.12, y: ahora.y + (m.y - ahora.y) * 0.12 };
      fotoCierre.style.setProperty('--fx', ahora.x.toFixed(1) + 'px');
      fotoCierre.style.setProperty('--fy', ahora.y.toFixed(1) + 'px');
      andando = Math.abs(m.x - ahora.x) + Math.abs(m.y - ahora.y) > 0.5;
      if (andando) requestAnimationFrame(paso);
    };
    const mover = () => {
      if (!andando) {
        andando = true;
        requestAnimationFrame(paso);
      }
    };
    cierre.addEventListener('pointermove', (e) => {
      const r = cierre.getBoundingClientRect();
      meta = { x: e.clientX - r.left, y: e.clientY - r.top };
      mover();
    });
    cierre.addEventListener('pointerleave', () => {
      meta = null;
      mover();
    });
  }
  ESTOOK.llama = llama;

  // ══ Contacto: el mensaje llega a info@estook.com ═══════════════
  // Lo manda Formspree (Richi, 10-dic), que lo reenvía a info@estook.com. Su dirección es
  // pública: cualquiera que abra la página la ve, igual que el correo. El campo `_gotcha` es
  // la trampa para los robots: una persona no lo ve y lo deja vacío.
  const FORMSPREE = 'https://formspree.io/f/xljngpnv';
  $$('form[data-contacto]').forEach((f) => {
    const boton = $('button[type="submit"]', f);
    const hecho = $('[data-hecho]', f);
    const fallo = $('[data-fallo]', f);
    const textoDelBoton = boton ? boton.innerHTML : '';
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (boton && boton.disabled) return;
      const valor = (n) => (f.elements.namedItem(n)?.value || '').trim();
      const datos = new FormData();
      datos.append('Nombre', valor('nombre'));
      datos.append('Correo', valor('correo'));
      if (valor('local')) datos.append('Local', valor('local'));
      if (valor('cuantos')) datos.append('Locales', valor('cuantos'));
      datos.append('Mensaje', valor('mensaje'));
      // Para que «Responder» en el correo conteste a quien escribe, y el asunto diga de dónde viene.
      datos.append('_replyto', valor('correo'));
      datos.append(
        '_subject',
        `Contacto desde la web${valor('local') ? ` · ${valor('local')}` : ''}`,
      );
      datos.append('_gotcha', valor('_gotcha'));
      if (hecho) hecho.hidden = true;
      if (fallo) fallo.hidden = true;
      if (boton) {
        boton.disabled = true;
        boton.textContent = 'Enviando…';
      }
      let bien = false;
      try {
        const respuesta = await fetch(FORMSPREE, {
          method: 'POST',
          body: datos,
          headers: { Accept: 'application/json' },
        });
        bien = respuesta.ok;
      } catch {
        bien = false;
      }
      if (boton) {
        boton.disabled = false;
        boton.innerHTML = textoDelBoton;
      }
      // Si no sale, lo escrito se queda en su sitio para volver a intentarlo.
      if (bien) f.reset();
      if (bien && hecho) hecho.hidden = false;
      if (!bien && fallo) fallo.hidden = false;
    });
  });

  if (ST) window.addEventListener('load', () => ST.refresh());
})();
