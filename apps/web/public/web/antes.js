// Antes de pintar el inicio (0174): si la intro ya se vio en esta visita, o el aparato pide
// «menos movimiento», o se llega a un apartado (#que-hace), la portada va directa.
// Se guarda solo mientras dura la visita (sessionStorage): es una preferencia de la pantalla,
// no te sigue de un día a otro y no pide aviso de cookies (LSSI 22.2; guía de la AEPD).
// Va suelto y sin pasar por Vite porque tiene que correr antes de pintar.
(function () {
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vista = false;
  try {
    vista = sessionStorage.getItem('estook.web.intro') === 'vista';
  } catch (e) {
    /* sin almacenamiento: la intro sale */
  }
  if (quieto || vista || location.hash.length > 1) {
    document.documentElement.classList.add('intro-directa');
  }
})();
