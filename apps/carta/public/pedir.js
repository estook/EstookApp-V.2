/*
 * Estook · la tienda online de un local, dentro de su propia web (0262 y 0265).
 *
 * El local copia en su web el código de Estook › Carta › Carta online › «Integrar en tu web»:
 *
 *   <div data-estook-pedir="casa-lola" data-forma="boton" data-texto="Pedir online" data-color="#c0271a"></div>
 *   <script src="https://estook.com/carta/pedir.js" async></script>
 *
 * · data-forma="boton":  un botón de su color; al tocarlo, la tienda se abre encima.
 * · data-forma="dentro": la tienda en ese hueco de su página, con su propia altura.
 *
 * Sin cookies: es la misma página de estook.com/pedir/<local>, metida en un marco.
 * Escrito a mano, sin dependencias, para que funcione en cualquier web (Wix, WordPress, Squarespace…).
 */
(function () {
  'use strict';

  var guion = document.currentScript;
  var origen = guion && guion.src ? new URL(guion.src).origin : 'https://estook.com';
  var SERIE = '#1b1512';

  function colorBueno(color) {
    return /^#[0-9a-f]{6}$/i.test(color || '') ? color.toLowerCase() : SERIE;
  }

  // El texto que va sobre su color, como `elTextoSobreElColor` del dominio.
  function textoSobre(color) {
    var luz = [1, 3, 5]
      .map(function (i) {
        var c = parseInt(color.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      })
      .reduce(function (suma, c, i) {
        return suma + c * [0.2126, 0.7152, 0.0722][i];
      }, 0);
    return 1.05 / (luz + 0.05) >= 4.5 ? '#ffffff' : '#1d2a2e';
  }

  function unMarco(local, texto) {
    var marco = document.createElement('iframe');
    marco.src = origen + '/pedir/' + encodeURIComponent(local) + '?incrustada=1&por=web';
    marco.title = texto;
    marco.style.cssText = 'display:block;width:100%;border:0;';
    return marco;
  }

  // Con su altura y su propio movimiento: así «Ver pedido» queda siempre a la vista, y por los lados y
  // por abajo queda página para seguir bajando con el dedo.
  function dentro(hueco, local, texto) {
    var marco = unMarco(local, texto);
    marco.loading = 'lazy';
    marco.style.height = 'min(860px, 86vh)';
    marco.style.minHeight = '480px';
    marco.style.borderRadius = '18px';
    hueco.textContent = '';
    hueco.appendChild(marco);
  }

  function boton(hueco, local, color, texto) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.style.cssText =
      'appearance:none;border:0;cursor:pointer;font:600 16px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
      'min-height:48px;padding:14px 24px;border-radius:14px;background:' +
      color +
      ';color:' +
      textoSobre(color) +
      ';box-shadow:0 6px 16px -8px rgba(0,0,0,.45);';
    b.addEventListener('click', function () {
      abrir(local, color, texto, b);
    });
    hueco.textContent = '';
    hueco.appendChild(b);
  }

  function abrir(local, color, texto, desde) {
    var estrecha = window.innerWidth < 640;
    var antes = document.documentElement.style.overflow;
    var capa = document.createElement('div');
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', texto);
    capa.style.cssText =
      'position:fixed;inset:0;z-index:2147483000;background:rgba(15,20,25,.55);display:flex;' +
      'align-items:center;justify-content:center;padding:' +
      (estrecha ? '0' : '16px') +
      ';';
    var caja = document.createElement('div');
    caja.style.cssText =
      'display:flex;flex-direction:column;width:100%;max-width:560px;height:' +
      (estrecha ? '100%' : 'min(900px,100%)') +
      ';background:#f6f4ef;border-radius:' +
      (estrecha ? '0' : '20px') +
      ';overflow:hidden;box-shadow:0 24px 60px -20px rgba(0,0,0,.6);';
    // Una barra arriba con el título y la cruz, para que la cruz no tape nada.
    var barra = document.createElement('div');
    barra.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box;' +
      'padding:calc(8px + env(safe-area-inset-top)) 10px 8px 20px;background:' +
      color +
      ';color:' +
      textoSobre(color) +
      ';font:700 17px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;';
    var titulo = document.createElement('span');
    titulo.textContent = texto;
    var cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.textContent = '×';
    cerrar.style.cssText =
      'flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.94);' +
      'font:400 26px/1 system-ui,sans-serif;cursor:pointer;color:#1d2a2e;';
    var marco = unMarco(local, texto);
    marco.style.flex = '1';
    marco.style.minHeight = '0';
    function fuera() {
      document.removeEventListener('keydown', alTeclear);
      document.documentElement.style.overflow = antes;
      capa.remove();
      desde.focus();
    }
    function alTeclear(e) {
      if (e.key === 'Escape') fuera();
    }
    cerrar.addEventListener('click', fuera);
    document.addEventListener('keydown', alTeclear);
    barra.appendChild(titulo);
    barra.appendChild(cerrar);
    caja.appendChild(barra);
    caja.appendChild(marco);
    capa.appendChild(caja);
    document.body.appendChild(capa);
    document.documentElement.style.overflow = 'hidden';
    cerrar.focus();
  }

  function montar() {
    var huecos = document.querySelectorAll('[data-estook-pedir]:not([data-estook-montado])');
    Array.prototype.forEach.call(huecos, function (hueco) {
      var local = (hueco.getAttribute('data-estook-pedir') || '').trim().toLowerCase();
      if (!/^[a-z0-9-]{1,80}$/.test(local)) return;
      hueco.setAttribute('data-estook-montado', '');
      var texto = (hueco.getAttribute('data-texto') || '').trim().slice(0, 40) || 'Pedir online';
      if (hueco.getAttribute('data-forma') === 'dentro') dentro(hueco, local, texto);
      else boton(hueco, local, colorBueno(hueco.getAttribute('data-color')), texto);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();
