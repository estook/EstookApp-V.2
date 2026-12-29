/*
 * El tema del admin, en el <html> antes de pintar nada (0245): lo mismo que hace la app con el
 * suyo, para que quien lo tiene en oscuro no vea un fogonazo claro al abrir. Se guarda aparte del
 * de la app (`usarTema`). Va en un fichero, y no dentro de la página, por la política de seguridad.
 */
try {
  var tema = window.localStorage.getItem('estook.admin.tema');
  if (tema === 'claro' || tema === 'oscuro') {
    document.documentElement.setAttribute('data-tema', tema);
    var color = document.querySelector('meta[name="theme-color"]');
    if (color) color.setAttribute('content', tema === 'oscuro' ? '#15181c' : '#f1efea');
  }
} catch (e) {
  /* el claro de siempre */
}
