import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { pagosDeMentira } from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * Lo que comparten las pruebas de las ofertas (0247): la base, el Stripe de mentira, un reloj que se puede
 * adelantar, un vendedor y cómo se hace una cuenta y se paga.
 */
export interface EscalonDePrueba {
  meses: number | null;
  menos: Record<'gestion' | 'esencial' | 'pro' | 'pay', number>;
}
export const enTodos = (meses: number | null, n: number): EscalonDePrueba => ({
  meses,
  menos: { gestion: n, esencial: n, pro: n, pay: n },
});

export interface CodigoDePrueba {
  tipo?: string;
  escalones?: EscalonDePrueba[];
  dias?: number | null;
  una_vez?: boolean;
  se_usa_meses?: number | null;
}

export interface UnMontaje {
  readonly base: BaseDePrueba;
  readonly api: ApiDePrueba;
  readonly pagos: ReturnType<typeof pagosDeMentira>;
  readonly almacen: ReturnType<typeof almacenEnMemoria>;
  readonly admin: string;
  readonly vendedor: string;
  /** El reloj de la API y el de Stripe: se adelanta poniéndole otra hora. */
  readonly reloj: { ahora: Date };
  comoDuena<T>(consulta: string, valores?: unknown[]): Promise<T[]>;
  unCodigo(codigo: string, que: CodigoDePrueba): Promise<void>;
  intentarUnCodigo(
    codigo: string,
    que: CodigoDePrueba,
  ): Promise<Awaited<ReturnType<ApiDePrueba['ejecutar']>>>;
  cuenta(codigo?: string): Promise<{ token: string; org: string }>;
  abrirElPago(token: string, que?: Record<string, unknown>): Promise<string>;
  pagar(token: string, que?: Record<string, unknown>): Promise<string>;
  /** Pasa el periodo: adelanta el reloj hasta el próximo cobro, y Stripe cobra. */
  pasaElPeriodo(org: string): Promise<void>;
  /** Los avisos de Stripe salen y no llegan. */
  losAvisosSePierden(si: boolean): void;
  /** Lo cobrado, factura a factura y sin IVA. */
  loCobrado(org: string): Promise<number[]>;
}

export async function montarLasOfertas(
  empieza = new Date('2027-01-10T10:00:00Z'),
): Promise<UnMontaje> {
  const base = await levantarBase();
  const reloj = { ahora: empieza };
  const correo = correoEnMemoria();
  const pagos = pagosDeMentira('http://localhost/api', () => reloj.ahora.getTime());
  const pdf = pdfDeMentira();
  const almacen = almacenEnMemoria();
  const api = montarLaApi(base.bd, { correo, pagos, pdf, almacen, ahora: () => reloj.ahora });
  let sePierden = false;
  pagos.enganchar((cuerpo, firma) =>
    sePierden
      ? Promise.resolve()
      : api.despachador.avisoDeStripe(
          { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
          cuerpo,
          firma,
        ),
  );
  const comoDuena = async <T>(consulta: string, valores: unknown[] = []): Promise<T[]> => {
    await pagos.queLleguenLosAvisos();
    return (await base.bd.query<T>(consulta, valores)).rows;
  };
  const { token: admin } = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, reloj.ahora),
    }),
  );
  const { vendedorId: vendedor } = losDatos<{ vendedorId: string }>(
    await api.ejecutar(admin, 'admin_crear_vendedor', {
      nombre: 'Juan',
      telefono: null,
      correo: null,
      notas: null,
    }),
  );
  const intentarUnCodigo: UnMontaje['intentarUnCodigo'] = (codigo, que) =>
    api.ejecutar(admin, 'admin_crear_un_codigo', {
      vendedor_id: vendedor,
      codigo,
      tipo: 'fijo',
      escalones: [],
      dias: null,
      una_vez: false,
      se_usa_meses: null,
      ...que,
    });
  let numero = 0;
  const abrirElPago: UnMontaje['abrirElPago'] = async (token, que = {}) => {
    const { url } = losDatos<{ url: string }>(
      await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes', ...que }),
    );
    return new URL(url).searchParams.get('sesion') ?? '';
  };
  return {
    base,
    api,
    pagos,
    almacen,
    admin,
    vendedor,
    reloj,
    comoDuena,
    intentarUnCodigo,
    async unCodigo(codigo, que) {
      losDatos(await intentarUnCodigo(codigo, que));
    },
    async cuenta(codigo) {
      numero += 1;
      const n = String(numero);
      const para = `oferta-${n}@correo-de-prueba.com`;
      losDatos(
        await api.ejecutarDesde(`10.7.0.${n}`, null, 'pedir_codigo_de_registro', {
          nombre: 'Lucía',
          negocio: `Bar ${n}`,
          correo: para,
          contrasena: 'Una frase que me sé, 1',
          aceptaCondiciones: true,
        }),
      );
      const ultimo = [...correo.mandados].reverse().find((c) => c.para === para);
      const { token } = losDatos<{ token: string }>(
        await api.ejecutar(null, 'confirmar_registro', {
          correo: para,
          codigo: ultimo?.asunto.match(/^(\d{6}) es tu código/)?.[1] ?? '',
          ...(codigo === undefined ? {} : { llegada: { codigo } }),
        }),
      );
      const [fila] = await comoDuena<{ org: string }>(
        `select m.organizacion_id::text as org from estook.membresia m
           join estook.persona p on p.id = m.persona_id where p.correo = $1`,
        [para],
      );
      return { token, org: fila?.org ?? '' };
    },
    abrirElPago,
    async pagar(token, que) {
      const sesion = await abrirElPago(token, que);
      await pagos.pagar(sesion);
      losDatos(await api.ejecutar(token, 'volver_del_pago', { sesion }));
      await pagos.queLleguenLosAvisos();
      return sesion;
    },
    async pasaElPeriodo(org) {
      const [s] = await comoDuena<{ hasta: string }>(
        `select periodo_hasta::text as hasta from estook.suscripcion where organizacion_id = $1`,
        [org],
      );
      reloj.ahora = new Date(s?.hasta ?? reloj.ahora);
      await pagos.cobrar(org);
      await pagos.queLleguenLosAvisos();
    },
    losAvisosSePierden(si) {
      sePierden = si;
    },
    async loCobrado(org) {
      const filas = await comoDuena<{ importe: number }>(
        `select sin_iva as importe from plataforma.cobro where organizacion_id = $1 order by cobrado_en, id`,
        [org],
      );
      return filas.map((f) => f.importe);
    },
  };
}
