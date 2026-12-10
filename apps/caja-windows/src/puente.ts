import { contextBridge, ipcRenderer } from 'electron';
import type { PuenteDeLaCaja } from '@estook/impresion';

/**
 * **El puente** (T5 · 1, decisión 0119): lo único que la web de Estook TPV puede pedirle al
 * programa, con nombre, en `window.estookCaja`. Corre aislado de la web (`contextIsolation`) y
 * sin Node: cada cosa es un mensaje al proceso principal, que mira que venga de Estook TPV.
 */
const puente: PuenteDeLaCaja = {
  version: String(ipcRenderer.sendSync('caja:version') ?? ''),
  conectar: (datos) => {
    ipcRenderer.send('caja:conectar', datos);
  },
  desconectar: () => {
    ipcRenderer.send('caja:desconectar');
  },
  buscarImpresoras: () => ipcRenderer.invoke('caja:buscar'),
  imprimirDirecto: (direccion, anchoMm, papel) =>
    ipcRenderer.invoke('caja:imprimir-directo', direccion, anchoMm, papel),
  comoVa: () => ipcRenderer.invoke('caja:como-va'),
  arrancaConWindows: () => ipcRenderer.invoke('caja:arranca-con-windows'),
  ponerArrancaConWindows: async (si) => {
    await ipcRenderer.invoke('caja:poner-arranca-con-windows', si);
  },
  elCentro: () => ipcRenderer.invoke('caja:el-centro'),
  escucharEnLaRed: async () => {
    await ipcRenderer.invoke('caja:escuchar-en-la-red');
  },
  abrirEnWindows: async (que) => {
    await ipcRenderer.invoke('caja:abrir-en-windows', que);
  },
  // Desde la 1.4.0 (M20C · 2, 0157): lo que espera a subir, en el disco de la caja.
  leerLoPorSubir: () => {
    const leido: unknown = ipcRenderer.sendSync('caja:leer-por-subir');
    return typeof leido === 'string' ? leido : null;
  },
  guardarLoPorSubir: (texto) => ipcRenderer.sendSync('caja:guardar-por-subir', texto) === true,
  // Desde la 1.5.0 (T6 · 3, 0158): el certificado de «sin envío», que se queda en la caja.
  ponerElCertificado: (fichero, contrasena, nif, zona) =>
    ipcRenderer.invoke('caja:poner-el-certificado', fichero, contrasena, nif, zona),
  comoVaElFirmador: () => ipcRenderer.invoke('caja:como-va-el-firmador'),
  // Desde la 1.8.0 (0171): entrar con Google en el navegador de Windows y volver a la caja.
  irAGoogle: (direccion) => ipcRenderer.invoke('caja:ir-a-google', direccion),
  alVolverDeGoogle: (alVolver) => {
    const oyente = (_evento: unknown, vuelta: Parameters<typeof alVolver>[0]) => {
      alVolver(vuelta);
    };
    ipcRenderer.on('caja:vuelta-de-google', oyente);
    // La que llegó antes de escuchar (el programa se abrió con ella), una vez.
    void ipcRenderer.invoke('caja:la-vuelta-que-espera').then((vuelta: unknown) => {
      if (vuelta !== null && typeof vuelta === 'object')
        alVolver(vuelta as Parameters<typeof alVolver>[0]);
    });
    return () => {
      ipcRenderer.removeListener('caja:vuelta-de-google', oyente);
    };
  },
  // Desde la 1.10.0 (0179): impresoras de todas las marcas, el cajón y la versión nueva.
  imprimirCon: (impresora, como, papel) =>
    ipcRenderer.invoke('caja:imprimir-con', impresora, como, papel),
  probarLasLetras: (impresora, idioma, tabla) =>
    ipcRenderer.invoke('caja:probar-las-letras', impresora, idioma, tabla),
  leerElSensor: (impresora, como) => ipcRenderer.invoke('caja:leer-el-sensor', impresora, como),
  prepararSinControlador: (puerto, nombre) =>
    ipcRenderer.invoke('caja:preparar-sin-controlador', puerto, nombre),
  comoEstaElCajon: () => ipcRenderer.invoke('caja:como-esta-el-cajon'),
  laVersionNueva: () => ipcRenderer.invoke('caja:la-version-nueva'),
  actualizarAhora: () => ipcRenderer.invoke('caja:actualizar-ahora'),
};

contextBridge.exposeInMainWorld('estookCaja', puente);
