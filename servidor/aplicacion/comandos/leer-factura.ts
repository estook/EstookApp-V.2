import { z } from 'zod';
import {
  HOJAS_POR_LECTURA,
  nombreParaLaFicha,
  proveedorDelPapel,
  queProveedorEs,
  revisarLaFactura,
  type FacturaRevisada,
} from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import { elRelojDelLocal } from '../compras.ts';
import { comando, falloQueSeGuarda } from '../contrato.ts';
import { laFacturaYaGuardada, type FacturaYaGuardada } from '../facturas-de-compra.ts';
import { elFogonDeLaSesion, leerElJson, pedirAFogon, type LoQueQueda } from '../fogon.ts';
import {
  FORMA_DE_LA_FACTURA,
  REGLAS_DE_LA_FACTURA,
  TOKENS_DE_LA_FACTURA,
  facturaCopiada,
} from '../leer-factura.ts';
import { hayFacturaEntera, todaviaNo } from '../papel-de-factura.ts';
import { foto, laFoto, noLoHaLeido, type ElProveedorLeido } from './fogon-lee.ts';

/**
 * Leer la factura de un proveedor (0199, apartado 25). **No guarda nada**: devuelve lo copiado y
 * comprobado, y la pantalla busca qué compras cubre y lo enseña para revisarlo.
 *
 * El papel se ha subido antes, entero y tal como llegó (`guardar_papel_de_factura`): lo que llega
 * aquí son sus hojas en foto, reducidas, solo para leerlas. No se guardan.
 */

export interface FacturaLeida {
  /** Si es otro papel, lo que es: se ofrece registrarlo como compra. */
  readonly otroPapel: 'albaran' | 'tique' | null;
  readonly proveedor: ElProveedorLeido;
  readonly factura: FacturaRevisada;
  /** Si ese número de ese proveedor ya está guardado. */
  readonly yaGuardada: FacturaYaGuardada | null;
  readonly queda: LoQueQueda;
}

export const entradaLeerFactura = z
  .object({ fotos: z.array(foto).min(1).max(HOJAS_POR_LECTURA) })
  .strict();

export type EntradaLeerFactura = z.infer<typeof entradaLeerFactura>;

export const leerFacturaConFogon = comando<EntradaLeerFactura, FacturaLeida>({
  nombre: 'leer_factura_con_fogon',
  entrada: entradaLeerFactura,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    // Sin la 0177 la base no apunta esta lectura: mejor decirlo que gastar y fallar.
    if (!(await hayFacturaEntera(contexto))) throw todaviaNo();
    const fogon = await elFogonDeLaSesion(contexto);
    const localId = elLocalDeLaSesion(contexto);
    const hojas = entrada.fotos.map(laFoto);

    const contesta = await pedirAFogon(
      contexto,
      fogon,
      'leer_factura',
      {
        reglas: REGLAS_DE_LA_FACTURA,
        resumen: '# LA FACTURA\nLo que copies se compara con las compras que registró el local.',
        mensajes: [
          {
            rol: 'user',
            texto:
              hojas.length === 1
                ? 'Es una hoja. Copia lo que pone.'
                : `Son ${String(hojas.length)} hojas de la misma factura. Copia lo que pone.`,
          },
        ],
        hastaTokens: TOKENS_DE_LA_FACTURA,
        forma: FORMA_DE_LA_FACTURA,
        fotos: hojas,
      },
      {
        donde: 'almacen/compras',
        pregunta: 'La factura de un proveedor',
        sello: { localId: fogon.localId, hojas: hojas.length },
      },
    );
    const copiado = facturaCopiada.safeParse(leerElJson(contesta.texto));
    if (!copiado.success) noLoHaLeido('esta factura');
    if (copiado.data.tipo === 'otro') {
      throw falloQueSeGuarda('faltan_datos', {
        porque: 'Eso no parece la factura de un proveedor. Mira que sea el papel bueno.',
      });
    }

    const { hoy } = await elRelojDelLocal(contexto, localId);
    const factura = revisarLaFactura(copiado.data, hoy);

    // De quién es, lo dice esta cuenta y no la IA (0199, apartado 21).
    const losTuyos = await contexto.sql<{ id: string; nombre: string; cif: string | null }[]>`
      select id::text as id, nombre, cif from estook.proveedor
       where local_id = ${localId}::uuid and activo and not es_ejemplo
    `;
    const delPapel = proveedorDelPapel({
      nombre: copiado.data.proveedor,
      nif: copiado.data.proveedor_nif,
      telefono: copiado.data.proveedor_telefono,
      correo: copiado.data.proveedor_correo,
    });
    const quien = queProveedorEs(
      delPapel,
      losTuyos.map((p) => ({ id: p.id, nombre: p.nombre, nif: p.cif })),
    );
    const suId = 'id' in quien ? quien.id : null;

    return {
      otroPapel:
        copiado.data.tipo === 'albaran' || copiado.data.tipo === 'tique' ? copiado.data.tipo : null,
      proveedor: {
        como: quien.como,
        id: suId,
        nombre: losTuyos.find((p) => p.id === suId)?.nombre ?? null,
        delPapel: {
          ...delPapel,
          nombre: delPapel.nombre === null ? null : nombreParaLaFicha(delPapel.nombre),
        },
      },
      factura,
      yaGuardada:
        suId === null || factura.numero === null
          ? null
          : await laFacturaYaGuardada(
              contexto,
              suId,
              factura.esAbono ? 'abono' : 'factura',
              factura.numero,
              factura.fecha,
            ),
      queda: contesta.queda,
    };
  },
});
