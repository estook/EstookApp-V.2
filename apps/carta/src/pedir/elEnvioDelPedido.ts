import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { FraseDeLaTienda, LenguaDeLaCarta, PuertaDeLaTienda } from '@estook/dominio';
import { laCuenta, type LineaParaVer } from './elCarrito.ts';
import type { LaLlave, LaTienda } from './laTienda.ts';
import { laFormaElegida, type LosDatos } from './TuPedido.tsx';

/** **Lo que se manda al pedir**: solo lo que hace falta para esa forma de entrega, sin huecos vacíos. */
export function loQueSeManda(p: {
  readonly llave: LaLlave;
  readonly tienda: LaTienda;
  readonly lineas: readonly LineaParaVer[];
  readonly como: 'recoge' | 'domicilio';
  readonly datos: LosDatos;
  readonly lengua: LenguaDeLaCarta;
  readonly puerta: PuertaDeLaTienda;
}): Record<string, unknown> {
  const { datos } = p;
  const forma = laFormaElegida(datos, p.como, p.tienda);
  const siHay = (campo: string, texto: string) =>
    texto.trim() === '' ? {} : { [campo]: texto.trim() };
  return {
    direccion: p.tienda.direccion,
    id: p.llave.id,
    clave: p.llave.clave,
    como: p.como,
    platos: p.lineas.map((l) => ({
      plato_id: l.platoId,
      cantidad: l.cantidad,
      ...(l.opciones.length > 0 ? { opciones: l.opciones } : {}),
    })),
    total_centimos: laCuenta(p.lineas, p.tienda, p.como).totalCentimos,
    nombre: datos.nombre.trim(),
    telefono: datos.telefono.trim(),
    ...siHay('correo', datos.correo),
    ...(p.como === 'domicilio'
      ? {
          codigo_postal: datos.codigoPostal,
          calle: datos.calle.trim(),
          ...siHay('piso', datos.piso),
          ...siHay('nota', datos.nota),
          ...(forma === null || forma === 'ahora' || forma === 'aqui' ? {} : { forma }),
          ...(forma === 'efectivo' && datos.pagaCon !== null ? { paga_con: datos.pagaCon } : {}),
        }
      : {}),
    ...(forma === 'ahora' ? { paga_ahora: true } : {}),
    ...(datos.paraLas === null ? {} : { para_las: datos.paraLas }),
    lengua: p.lengua,
    puerta: p.puerta,
  };
}

/** Los datos que escribe el cliente, con el nombre que tienen en su pantalla. */
const CAMPO_EN_LA_TIENDA: Readonly<Record<string, FraseDeLaTienda | undefined>> = {
  nombre: 'nombre',
  telefono: 'telefono',
  correo: 'correo',
  calle: 'calle',
  piso: 'piso',
  codigo_postal: 'codigo_postal',
  nota: 'nota',
};

/** **Por qué no ha entrado**, con las palabras de la tienda, y si hay que volver a leerla. */
export function porQueNoEntro(error: ErrorDeLaApi): {
  readonly frase: FraseDeLaTienda;
  readonly datos: Readonly<Record<string, string>>;
  /** El dato que hay que mirar, dicho con su frase. */
  readonly campo?: FraseDeLaTienda;
  readonly leerOtraVez: boolean;
  /** Si se sabe que no entró. Sin red no se sabe. */
  readonly seSabe: boolean;
} {
  const detalle = error.detalle ?? {};
  const que = typeof detalle['que'] === 'string' ? detalle['que'] : null;
  const no = (
    frase: FraseDeLaTienda,
    leerOtraVez = false,
    datos: Readonly<Record<string, string>> = {},
  ) => ({ frase, datos, leerOtraVez, seSabe: true });
  const campos = Array.isArray(detalle['campos']) ? detalle['campos'].map(String) : [];
  switch (que) {
    case 'cerrada':
    case 'sin_entrega':
    case 'forma':
      return no('no_se_puede', true);
    case 'pago':
      return no('no_se_abre_el_pago');
    case 'sin_domicilio':
      return no('sin_domicilio', true);
    case 'agotado': {
      const plato = detalle['plato'];
      return typeof plato === 'string'
        ? no('se_agoto', true, { plato })
        : no('cambio_el_precio', true);
    }
    case 'ha_cambiado':
    case 'minimo':
      return no('cambio_el_precio', true);
    case 'hora':
      return no('hora_pasada', true);
    case 'no_llegamos':
      return { ...no('revisa', true), campo: 'codigo_postal' };
    case 'telefono':
      return { ...no('revisa'), campo: 'telefono' };
    case 'demasiados':
      return no('demasiados');
    default:
  }
  if (error.codigo === 'demasiados_intentos') return no('demasiados');
  if (error.codigo === 'no_existe') return no('no_hay_tienda', true);
  if (error.codigo === 'faltan_datos') {
    const suyo = CAMPO_EN_LA_TIENDA[campos[0] ?? ''];
    return suyo === undefined ? no('cambio_el_precio', true) : { ...no('revisa'), campo: suyo };
  }
  return { frase: 'sin_conexion', datos: {}, leerOtraVez: false, seSabe: false };
}
