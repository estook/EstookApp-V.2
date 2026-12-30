import { z } from 'zod';
import {
  FORMATOS_DE_LA_GESTORIA,
  LO_DE_LA_GESTORIA,
  elTrimestre,
  elTrimestreDe,
  esDeUnPrograma,
  esTrimestre,
  esUnaCuenta,
  esUnaEmpresaDeA3,
  fechaEnElLocal,
  otroTrimestre,
  type CuentasDeLaGestoria,
  type FormatoDeLaGestoria,
  type LoDeLaGestoria,
  type UnTrimestre,
} from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { correoParaLaGestoria } from '../correos.ts';
import { elRelojYElFisco } from '../desviacion.ts';
import {
  comoSeDiceElTrimestre,
  elFicheroDeLaGestoria,
  loQueHayQueMirar,
  type ElFichero,
} from '../el-fichero-de-la-gestoria.ts';
import {
  conProgramas,
  hayDondeApuntarLaGestoria,
  loDelTrimestre,
  miGestoria,
  type MiGestoria,
} from '../la-gestoria.ts';
import { loQuePuede } from '../lo-que-puede.ts';

/**
 * **La gestoría** (0243): Negocio › Dinero › Gestoría, y lo que ve la propia gestoría al entrar.
 *
 *   la_gestoria             el trimestre, lo que hay que mirar antes y a quién se le manda
 *   el_trimestre_en_un_fichero   Excel, PDF o lo de su programa, para descargarlo
 *   guardar_mi_gestoria     su correo y las cuentas de su programa
 *   enviar_a_mi_gestoria    por correo, con copia para quien lo manda
 */

const trimestre = z
  .string()
  .refine(esTrimestre, 'El trimestre se escribe así: 2026-T4.')
  .optional();
const formato = z.enum(FORMATOS_DE_LA_GESTORIA);
const EXIGE = 'accion.exportar_contabilidad';

interface ElQueSeMira {
  readonly t: UnTrimestre;
  readonly hoy: string;
  /** Hasta hoy si no ha acabado. */
  readonly hasta: string;
  readonly regimenConProgramas: boolean;
}

/** El trimestre que se pide, o el de hoy. Por la fecha del local, que es la de los documentos. */
async function elPedido(
  contexto: Contexto,
  localId: string,
  id: string | undefined,
): Promise<ElQueSeMira> {
  const local = await elRelojYElFisco(contexto, localId);
  const hoy = fechaEnElLocal(contexto.ahora, local.zonaHoraria);
  const t = id === undefined ? elTrimestreDe(hoy) : elTrimestre(id);
  if (t.desde > hoy) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['trimestre'],
      porque: 'Ese trimestre todavía no ha empezado.',
    });
  }
  return {
    t,
    hoy,
    hasta: t.hasta < hoy ? t.hasta : hoy,
    regimenConProgramas: conProgramas(local),
  };
}

export interface LaGestoria {
  readonly trimestre: {
    readonly id: string;
    readonly numero: number;
    readonly anio: number;
    readonly enCurso: boolean;
    readonly anterior: string;
    /** Nulo en el de ahora. */
    readonly siguiente: string | null;
  };
  /** Qué hay de cada cosa este trimestre: sin nada, se dice. */
  readonly hay: Readonly<Record<LoDeLaGestoria, boolean>>;
  readonly avisos: Readonly<Record<LoDeLaGestoria, readonly string[]>>;
  /** En Canarias, Ceuta y Melilla, solo el Excel y el PDF: el IVA de los programas es otro impuesto. */
  readonly formatos: readonly FormatoDeLaGestoria[];
  readonly mia: MiGestoria;
  /** Quien es la gestoría descarga; mandárselo es de quien lleva la empresa. */
  readonly puedeEnviar: boolean;
}

export const laGestoria = consulta<{ trimestre?: string | undefined }, LaGestoria>({
  nombre: 'la_gestoria',
  noEnGestion: true,
  entrada: z.object({ trimestre }).strict(),
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const { t, hoy, regimenConProgramas } = await elPedido(contexto, localId, entrada.trimestre);
    const datos = await loDelTrimestre(contexto, localId, t);
    const enCurso = t.hasta >= hoy;
    return {
      trimestre: {
        id: t.id,
        numero: t.numero,
        anio: t.anio,
        enCurso,
        anterior: otroTrimestre(t.id, -1).id,
        siguiente: enCurso ? null : otroTrimestre(t.id, 1).id,
      },
      hay: {
        iva: datos.emitido.documentos > 0,
        cobros: datos.cobrado.length > 0,
        compras: datos.comprado.facturas.length + datos.comprado.sinFactura.length > 0,
        horas: datos.horas.length > 0,
      },
      avisos: {
        iva: loQueHayQueMirar(datos, ['iva']),
        cobros: loQueHayQueMirar(datos, ['cobros']),
        compras: loQueHayQueMirar(datos, ['compras']),
        horas: loQueHayQueMirar(datos, ['horas']),
      },
      formatos: FORMATOS_DE_LA_GESTORIA.filter((f) => regimenConProgramas || !esDeUnPrograma(f)),
      mia: await miGestoria(contexto, localId),
      puedeEnviar: await puedeEnviar(contexto, localId),
    };
  },
});

/** La gestoría tiene `exportar` y nada más: quien lo manda es quien lleva el negocio. */
async function puedeEnviar(contexto: Contexto, localId: string): Promise<boolean> {
  const puede = await loQuePuede(contexto, localId, [EXIGE, 'app.negocio']);
  return puede.editar(EXIGE) && puede.ver('app.negocio');
}

const queVa = z.array(z.enum(LO_DE_LA_GESTORIA)).min(1, 'Elige qué se prepara.').max(4);

/** Lo hace entero: lo leen la descarga y el correo, y así los dos llevan lo mismo. */
async function elFichero(
  contexto: Contexto,
  localId: string,
  pedido: {
    readonly trimestre?: string | undefined;
    readonly formato: FormatoDeLaGestoria;
    readonly que: readonly LoDeLaGestoria[];
  },
): Promise<{ readonly fichero: ElFichero; readonly t: UnTrimestre }> {
  const { t, hasta, regimenConProgramas } = await elPedido(contexto, localId, pedido.trimestre);
  const { cuentas } = await miGestoria(contexto, localId);
  if (esDeUnPrograma(pedido.formato)) {
    if (!regimenConProgramas) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['formato'],
        porque: 'Ese formato es para el IVA. Manda el Excel: lo abre cualquiera.',
      });
    }
    if (!pedido.que.includes('iva') && !pedido.que.includes('compras')) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['que'],
        porque: 'Ese programa lee ventas y compras. Enciende una de las dos, o elige Excel.',
      });
    }
    if (pedido.formato === 'a3' && cuentas.empresa === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['empresa'],
        porque: 'A3 necesita el código de tu empresa: son cinco cifras y las tiene tu gestoría.',
      });
    }
  }
  const datos = await loDelTrimestre(contexto, localId, t);
  return {
    t,
    fichero: await elFicheroDeLaGestoria(
      contexto,
      localId,
      { trimestre: t.id, formato: pedido.formato, que: pedido.que, hasta },
      datos,
      cuentas,
    ),
  };
}

export const elTrimestreEnUnFichero = consulta<
  { trimestre?: string | undefined; formato: FormatoDeLaGestoria; que: string },
  ElFichero
>({
  nombre: 'el_trimestre_en_un_fichero',
  noEnGestion: true,
  // `que` viaja en la dirección: «iva,cobros».
  entrada: z.object({ trimestre, formato, que: z.string().max(40) }).strict(),
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const que = queVa.safeParse(entrada.que.split(',').filter((x) => x !== ''));
    if (!que.success) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['que'],
        porque: 'Elige qué se prepara.',
      });
    }
    const { fichero } = await elFichero(contexto, elLocalDeLaSesion(contexto), {
      trimestre: entrada.trimestre,
      formato: entrada.formato,
      que: que.data,
    });
    return fichero;
  },
});

// ── Guardar y enviar ─────────────────────────────────────────────────────────

const cuenta = z.string().trim().refine(esUnaCuenta, 'Una cuenta tiene de 6 a 10 cifras.');

export const entradaDeMiGestoria = z
  .object({
    correo: z.string().trim().check(z.email('Revisa el correo.')).max(254).nullable(),
    cuentas: z
      .object({
        empresa: z
          .string()
          .trim()
          .refine(esUnaEmpresaDeA3, 'El código de empresa de A3 son cinco cifras.')
          .nullable(),
        clientes: cuenta,
        proveedores: cuenta,
        ventas: cuenta,
        compras: cuenta,
        ivaDeVentas: cuenta,
        ivaDeCompras: cuenta,
      })
      .strict() satisfies z.ZodType<CuentasDeLaGestoria>,
  })
  .strict();

export const guardarMiGestoria = comando<
  z.infer<typeof entradaDeMiGestoria>,
  { readonly guardada: true }
>({
  nombre: 'guardar_mi_gestoria',
  noEnGestion: true,
  entrada: entradaDeMiGestoria,
  exige: EXIGE,

  async ejecutar(contexto, { correo, cuentas }) {
    const localId = elLocalDeLaSesion(contexto);
    await queSePuedaApuntar(contexto, localId);
    await contexto.sql`
      insert into estook.gestoria_del_local
        (local_id, correo, empresa, clientes, proveedores, ventas, compras, iva_de_ventas, iva_de_compras)
      values (${localId}::uuid, ${correo}, ${cuentas.empresa}, ${cuentas.clientes}, ${cuentas.proveedores},
              ${cuentas.ventas}, ${cuentas.compras}, ${cuentas.ivaDeVentas}, ${cuentas.ivaDeCompras})
      on conflict (local_id) do update
         set correo = excluded.correo, empresa = excluded.empresa, clientes = excluded.clientes,
             proveedores = excluded.proveedores, ventas = excluded.ventas, compras = excluded.compras,
             iva_de_ventas = excluded.iva_de_ventas, iva_de_compras = excluded.iva_de_compras
    `;
    return { guardada: true };
  },
});

async function queSePuedaApuntar(contexto: Contexto, localId: string): Promise<void> {
  if (!(await puedeEnviar(contexto, localId))) throw new FalloDeAplicacion('sin_permiso');
  if (!(await hayDondeApuntarLaGestoria(contexto))) {
    throw new FalloDeAplicacion('todavia_no_disponible', {
      porque:
        'Se podrá en unos minutos: Estook se está actualizando. Mientras, puedes descargarlo.',
    });
  }
}

export const enviarAMiGestoria = comando<
  {
    trimestre?: string | undefined;
    formato: FormatoDeLaGestoria;
    que: LoDeLaGestoria[];
  },
  { readonly enviadoA: string; readonly copiaA: string | null }
>({
  nombre: 'enviar_a_mi_gestoria',
  noEnGestion: true,
  entrada: z.object({ trimestre, formato, que: queVa }).strict(),
  exige: EXIGE,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queSePuedaApuntar(contexto, localId);
    const { correo: gestoria } = await miGestoria(contexto, localId);
    if (gestoria === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['correo'],
        porque: 'Falta el correo de tu gestoría.',
      });
    }
    const correo = contexto.correo;
    if (correo === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El correo no está encendido todavía. Puedes descargarlo y mandarlo tú.',
      });
    }
    const [quien] = await contexto.sql<{ nombre: string; correo: string | null; local: string }[]>`
      select p.nombre, p.correo::text as correo, l.nombre as local
        from estook.persona p cross join estook.local l
       where p.id = ${contexto.personaId}::uuid and l.id = ${localId}::uuid
    `;
    if (quien === undefined) throw new FalloDeAplicacion('sin_sesion');
    const { fichero, t } = await elFichero(contexto, localId, entrada);
    const loQueDice = {
      local: quien.local,
      trimestre: comoSeDiceElTrimestre(t),
      quien: quien.nombre,
      suCorreo: quien.correo,
      adjunto: { nombre: fichero.nombre, base64: fichero.base64 },
    };
    await correo.mandar(correoParaLaGestoria(gestoria, loQueDice));
    // La copia va por su lado: si esa no sale, a la gestoría ya le ha llegado.
    const copiaA = quien.correo === null || quien.correo === gestoria ? null : quien.correo;
    let conCopia = copiaA !== null;
    if (copiaA !== null) {
      await correo.mandar(correoParaLaGestoria(copiaA, loQueDice)).catch(() => {
        conCopia = false;
      });
    }
    await contexto.sql`
      update estook.gestoria_del_local
         set enviado_en = ${contexto.ahora}, enviado_por = ${contexto.personaId}::uuid, enviado_de = ${t.id}
       where local_id = ${localId}::uuid
    `;
    return { enviadoA: gestoria, copiaA: conCopia ? copiaA : null };
  },
});
