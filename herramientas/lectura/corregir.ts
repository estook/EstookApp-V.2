import {
  correoDelPapel,
  nifDelPapel,
  nombreComparable,
  revisarLoLeido,
  telefonoDelPapel,
  type PapelCopiado,
  type PapelRevisado,
} from '../../packages/dominio/src/index.ts';
import {
  ALMACEN,
  deLetra,
  elImporte,
  losDatosDe,
  type LineaDelPapel,
  type Papel,
} from './papeles.ts';

/** Lo copiado por la IA contra lo que pone el papel de verdad (0199, apartado 18). */

export interface NotaDeUnPapel {
  readonly lineas: number;
  /** Entran bien y sin preguntar nada. */
  readonly bien: number;
  /** Se preguntan: bien o mal leídas, una persona las mira. */
  readonly preguntadas: number;
  /** **Mal y sin avisar**, ni en la línea ni en el papel. Tienen que ser cero. */
  readonly calladas: readonly string[];
  /** Mal y sin duda en la línea, pero el papel avisa de que no cuadra o faltan hojas. */
  readonly avisaElPapel: readonly string[];
  /** Líneas del papel que no están, o de más, sin que el papel lo diga. */
  readonly faltanCalladas: readonly string[];
  /** Líneas con alguna cifra mal copiada, avisada o no. */
  readonly malCopiadas: readonly string[];
  /** Lo del proveedor que no se ha copiado bien: nombre, NIF, teléfono o correo (0199, ap. 21). */
  readonly delProveedor: readonly string[];
  /** El nombre propuesto de cada línea que no está en el almacén, para mirarlo a ojo. */
  readonly nombres: readonly string[];
  readonly revisado: PapelRevisado;
}

/** El proveedor copiado contra el de verdad. Un papel que no es de compra no tiene. */
function elProveedor(papel: Papel, copiado: PapelCopiado): string[] {
  if (papel.tipo === 'otro') return [];
  const datos = losDatosDe(papel.proveedor);
  const mal: string[] = [];
  if (nombreComparable(copiado.proveedor) !== nombreComparable(papel.proveedor))
    mal.push(`nombre «${copiado.proveedor}»`);
  // Un NIF mal leído casi nunca cumple el control: Estook lo descarta y se escribe a mano. Lo
  // que no puede pasar es uno mal que lo cumpla, porque se usaría.
  const nif = nifDelPapel(copiado.proveedor_nif ?? '');
  if (nif === null) mal.push(`NIF «${copiado.proveedor_nif ?? ''}», descartado`);
  else if (nif !== datos.nif) mal.push(`NIF MAL QUE SE USARÍA «${nif}»`);
  // El tique no trae ni teléfono ni correo: que no se lo invente.
  const tel = telefonoDelPapel(copiado.proveedor_telefono ?? '');
  const correo = correoDelPapel(copiado.proveedor_correo ?? '');
  if (papel.tipo === 'tique') {
    if (tel !== null) mal.push(`teléfono inventado «${tel}»`);
    if (correo !== null) mal.push(`correo inventado «${correo}»`);
  } else {
    if (tel !== datos.telefono.replace(/ /g, '')) mal.push(`teléfono «${tel ?? ''}»`);
    if (correo !== datos.correo) mal.push(`correo «${correo ?? ''}»`);
  }
  return mal;
}

const limpio = (t: string) => t.toLowerCase().replace(/[^a-z0-9ñáéíóú]/g, '');
const casi = (a: number | null, b: number | null, cuanto = 0.0005) =>
  a === b || (a !== null && b !== null && Math.abs(a - b) <= cuanto);

/** Lo que tiene que valer la línea, sin IVA. */
function loQueVale(papel: Papel, l: LineaDelPapel): number | null {
  if (papel.sinImportes === true) return null;
  const importe = elImporte(l);
  if (importe <= 0) return null;
  return Number(
    ((papel.conIva === true ? importe / (1 + l.iva / 100) : importe) * 100 + 1e-6).toFixed(0),
  );
}

export function corregir(papel: Papel, copiado: PapelCopiado, fotos: number): NotaDeUnPapel {
  const revisado = revisarLoLeido(copiado, {
    productos: ALMACEN,
    aprendido: [],
    fotos,
    hoy: '2026-12-20',
  });
  const deVerdad = (papel.hojas ?? [[0, papel.lineas.length] as const]).flatMap(([a, b]) =>
    papel.lineas.slice(a, b),
  );
  // Las líneas que salen en dos fotos que se pisan valen una vez: si la segunda no está, mejor.
  const quedan = [...deVerdad];
  const deMas = new Set(deVerdad.filter((l, i) => deVerdad.indexOf(l) < i));
  const avisaElPapel: string[] = [];
  const calladas: string[] = [];
  const faltanCalladas: string[] = [];
  const malCopiadas: string[] = [];
  let bien = 0;
  let preguntadas = 0;

  revisado.lineas.forEach((l, i) => {
    const cruda = copiado.lineas[i];
    // La que más se le parece: mismo texto, y si hay dos, la de la misma cantidad.
    const mismas = quedan.filter((v) => limpio(v.t) === limpio(cruda?.texto ?? ''));
    const cual =
      mismas.find((v) => (v.aMano ?? v.c) === cruda?.cantidad) ??
      mismas[0] ??
      quedan.find((v) => limpio(cruda?.texto ?? '').startsWith(limpio(v.t).slice(0, 7)));
    if (cual === undefined) {
      if (revisado.dudas.length === 0 && l.dudas.length === 0)
        faltanCalladas.push(`de más: ${l.texto}`);
      return;
    }
    quedan.splice(quedan.indexOf(cual), 1);
    const n = (t: string | undefined) => (t === undefined || t === '' ? null : deLetra(t));
    const cruzar = [
      ['cantidad', cual.aMano ?? cual.c, cruda?.cantidad],
      ...(papel.sinImportes === true ? [] : [['importe', String(elImporte(cual)), cruda?.importe]]),
      ['lote', cual.lote ?? '', cruda?.lote],
      ['caduca', cual.cad ?? '', cruda?.caduca],
    ] as const;
    const mal = cruzar.filter(([que, a, b]) =>
      que === 'lote' || que === 'caduca' ? (a ?? '') !== (b ?? '') : !casi(n(a), n(b)),
    );
    if (mal.length > 0) {
      malCopiadas.push(
        `${cual.t}: ${mal.map(([q, a, b]) => `${String(q)} «${String(a)}»→«${String(b)}»`).join(', ')}`,
      );
    }

    if (l.dudas.length > 0) {
      preguntadas += 1;
      return;
    }
    const errores = [
      l.productoId !== cual.pr && `es ${String(cual.pr)} y dice ${String(l.productoId)}`,
      cual.pr !== null &&
        !casi(l.cantidadDeUso, cual.uso) &&
        `son ${String(cual.uso)} y dice ${String(l.cantidadDeUso)}`,
      revisado.suma !== 'no_cuadra' &&
        !revisado.dudas.includes('iva') &&
        !casi(l.importeCentimos, loQueVale(papel, cual), 1) &&
        `vale ${String(loQueVale(papel, cual))} y dice ${String(l.importeCentimos)}`,
      mal.some(([q]) => q === 'lote') && 'el lote',
      mal.some(([q]) => q === 'caduca') && 'la caducidad',
    ].filter((x): x is string => typeof x === 'string');
    if (errores.length > 0)
      (revisado.dudas.length === 0 ? calladas : avisaElPapel).push(
        `${cual.t}: ${errores.join('; ')}`,
      );
    else bien += 1;
  });
  if (revisado.dudas.length === 0)
    faltanCalladas.push(...quedan.filter((v) => !deMas.has(v)).map((v) => `falta: ${v.t}`));
  return {
    lineas: deVerdad.length - deMas.size,
    bien,
    preguntadas,
    calladas,
    avisaElPapel,
    faltanCalladas,
    malCopiadas,
    delProveedor: elProveedor(papel, copiado),
    nombres: revisado.lineas
      .filter((l) => l.productoId === null)
      .map((l) => `${l.texto} → ${l.nombrePropuesto ?? '(sin nombre)'}`),
    revisado,
  };
}
