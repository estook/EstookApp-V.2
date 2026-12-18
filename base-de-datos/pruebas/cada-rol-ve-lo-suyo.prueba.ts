import { afterAll, beforeAll, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import {
  comoTexto,
  generar,
  lasOperaciones,
  recogerLoDeLaVictima,
  type LaVictima,
} from './el-barrido.ts';
import { montarUnServicio } from './un-servicio-de-verdad.ts';

/**
 * **Cada rol ve, dentro de su local, solo lo que le toca** (la auditoría del 20-oct, 0101; la Auditoría
 * 3, M2: hasta ahora esto escribía lo que veía y no fallaba nunca).
 *
 * Cada persona de ejemplo lanza cada consulta de la API en cada uno de sus locales, y lo que le contestan
 * se mira de dos maneras:
 *
 *   1 · **Las cifras** (Roles 1.3 a 1.12): quien no ve compras, ventas o coste de personal no recibe ni
 *       una cifra de eso. Se sabe por el nombre del campo que la lleva.
 *   2 · **Lo privado de las personas y de los clientes**: un DNI, una nómina o un cliente con sus
 *       alergias solo salen a quien la base deja leer su fila (la ficha, solo hacia abajo y RRHH a todos
 *       menos al propietario, 0137 y 0139; los clientes, la sala y quien lleva el TPV de su local, 0135).
 *       Si una consulta lo saca por otro camino, sale aquí.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const q = async <T = Record<string, unknown>>(t: string, p: unknown[] = []) =>
  (await base.bd.query<T>(t, p)).rows;

/** Las claves con cifras que delatan cada dato. */
const DELATAN: Record<string, RegExp> = {
  // Los porcentajes de los objetivos y las cuentas («sinPrecio: 6») no son importes.
  'dato.precio_de_compra':
    /^(?!sin|cuant|con[A-Z])(.*(precio(?!.*venta)|coste|costo|milesimas|valorCentimos|compras|gastado|importe))/i,
  'dato.ventas': /venta|ventas|facturado|total_centimos|ticket/i,
  'dato.coste_de_personal': /salario|sueldo|coste_?de_?personal|costePersonal|retribucion|bruto/i,
};

/**
 * **La carta lleva el precio de venta**, y ese lo ve la sala (Roles 1.4): no es lo que se paga al
 * proveedor. Estas consultas solo dan precios de la carta, así que «precio» ahí no delata nada.
 */
const LA_CARTA = new Set([
  'mi_carta',
  'un_plato',
  'el_equilibrio_de_la_carta',
  // La carta online (0194): la del QR, con los precios de la sala; ni costes ni recetas.
  'la_carta_online',
]);

/** Si la entrada de la consulta pide una persona: entonces se lanza con cada una de su empresa. */
function pideUnaPersona(entrada: unknown): boolean {
  const def = (entrada as { _def?: { shape?: () => Record<string, unknown> } })._def;
  return typeof def?.shape === 'function' && 'persona_id' in def.shape();
}

function cifrasEn(datos: unknown, patron: RegExp, ruta = '', salida: string[] = []): string[] {
  if (Array.isArray(datos))
    datos.forEach((d, i) => cifrasEn(d, patron, `${ruta}[${String(i)}]`, salida));
  else if (datos && typeof datos === 'object')
    for (const [k, v] of Object.entries(datos)) {
      if (typeof v === 'number' && v !== 0 && patron.test(k))
        salida.push(`${ruta}.${k}=${String(v)}`);
      else cifrasEn(v, patron, `${ruta}.${k}`, salida);
    }
  return salida;
}

/** «La venta de cada uno» de quien no lleva el local (0142): una sola fila, y es la suya. */
function soloLoSuyo(datos: unknown, personaId: string): boolean {
  const d = datos as { modo?: string; personas?: readonly { personaId?: string }[] };
  return d.modo === 'yo' && (d.personas ?? []).every((p) => p.personaId === personaId);
}

/** Los DNI de Grupo Costa, uno por persona y todos válidos, para saber de quién es cada uno. */
const DNI_DE: Record<string, string> = {
  'elena@ejemplo.estook.com': '10000001G',
  'ignacio@ejemplo.estook.com': '10000002M',
  'vera@ejemplo.estook.com': '10000003Y',
  'luis@ejemplo.estook.com': '10000004F',
};

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), almacen: almacenEnMemoria() });
  // Bar Centro, con ventas, compras, la ficha y la nómina de Sara y un cliente alérgico.
  await montarUnServicio(api, base, {
    local: 'bar-centro',
    gerente: 'rosa@ejemplo.estook.com',
    sala: 'sara@ejemplo.estook.com',
    trabajador: 'sara@ejemplo.estook.com',
    series: 'BC',
  });
  // Grupo Costa: cada uno con su ficha privada, de la dirección al jefe de cocina.
  const [org] = await q<{ id: string }>(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  for (const [correo, dni] of Object.entries(DNI_DE))
    await q(
      `insert into estook.ficha_privada (persona_id, organizacion_id, dni, sueldo_centimos)
       values ($1, $2, $3, 250000)`,
      [await base.personaPorCorreo(correo), org?.id, dni],
    );
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('cada rol ve solo las cifras y lo privado que le tocan', async () => {
  const personas = await q<{ correo: string; id: string }>(
    `select distinct p.correo, p.id::text as id from estook.persona p
       join estook.membresia m on m.persona_id = p.id
      where p.es_ejemplo and p.correo like '%@ejemplo.estook.com'
        and p.correo <> 'plataforma@ejemplo.estook.com'`,
  );
  // Lo privado que hay, leído como dueña de la base: los DNI, las nóminas y los clientes.
  const privado = {
    dni: (
      await q<{ dni: string }>(`select dni from estook.ficha_privada where dni is not null`)
    ).map((f) => f.dni),
    documento: (
      await q<{ id: string }>(`select id::text as id from estook.documento_de_persona`)
    ).map((f) => f.id),
    cliente: (await q<{ id: string }>(`select id::text as id from estook.cliente_del_local`)).map(
      (f) => f.id,
    ),
  };
  expect(privado.dni.length).toBeGreaterThanOrEqual(5);
  expect(privado.documento.length).toBeGreaterThan(0);
  expect(privado.cliente.length).toBeGreaterThan(0);

  const consultas = lasOperaciones().filter((o) => o.tipo === 'consulta' && !o.enElTpv);
  // Los ids de cada empresa, para que las consultas pregunten por cosas suyas y contesten algo.
  const deSuEmpresa = new Map<string, LaVictima>();
  const vistas: string[] = [];
  const sospechas: string[] = [];
  for (const { correo, id } of personas) {
    // Lo que la base le deja leer a esta persona: lo demás, ninguna consulta se lo puede dar.
    const puede = await base.comoPersona(id, async () => ({
      dni: new Set(
        (
          await q<{ dni: string }>(`select dni from estook.ficha_privada where dni is not null`)
        ).map((f) => f.dni),
      ),
      documento: new Set(
        (await q<{ id: string }>(`select id::text as id from estook.documento_de_persona`)).map(
          (f) => f.id,
        ),
      ),
      cliente: new Set(
        (await q<{ id: string }>(`select id::text as id from estook.cliente_del_local`)).map(
          (f) => f.id,
        ),
      ),
    }));
    const noPuede = {
      dni: privado.dni.filter((x) => !puede.dni.has(x)),
      documento: privado.documento.filter((x) => !puede.documento.has(x)),
      cliente: privado.cliente.filter((x) => !puede.cliente.has(x)),
    };

    const token = await api.entrar(correo);
    const suyos = await api.consultar(token, 'mis_locales', {});
    const lista = suyos.estado === 'ok' ? (suyos.datos as { id: string }[]) : [];
    for (const local of lista.slice(0, 2)) {
      await api.ejecutar(token, 'cambiar_de_contexto', { local_id: local.id });
      const niveles: Record<string, string | null> = {};
      for (const dato of Object.keys(DELATAN)) {
        const [n] = await q<{ n: string | null }>(
          `select estook.nivel_de_permiso($1::uuid, $2::uuid, $3)::text as n`,
          [id, local.id, dato],
        );
        niveles[dato] = n?.n ?? null;
      }
      const sinVer = Object.keys(DELATAN).filter(
        (d) => niveles[d] !== 'ver' && niveles[d] !== 'ver_y_editar',
      );
      vistas.push(
        `${correo} en ${local.id.slice(0, 8)}: no ve ${sinVer.join(', ') || 'ninguna cifra que esconder'}; ${String(noPuede.dni.length)} DNI, ${String(noPuede.documento.length)} documentos y ${String(noPuede.cliente.length)} clientes que no son suyos`,
      );
      const [suOrg] = await q<{ id: string }>(
        `select organizacion_id::text as id from estook.local where id = $1`,
        [local.id],
      );
      const org = suOrg?.id ?? '';
      const fuente =
        deSuEmpresa.get(org) ??
        (await recogerLoDeLaVictima(q, { org, local: local.id, soloElLocal: false }));
      deSuEmpresa.set(org, fuente);
      const entradas = consultas.flatMap((op) => {
        const una = comoTexto(generar('', op.entrada, fuente));
        return pideUnaPersona(op.entrada)
          ? (fuente.porTabla.get('estook.persona') ?? []).map((p) => ({
              op,
              entrada: { ...una, persona_id: p },
            }))
          : [{ op, entrada: una }];
      });
      for (const { op, entrada } of entradas) {
        const r = await api.consultar(token, op.nombre, entrada);
        if (r.estado !== 'ok') continue;
        for (const dato of sinVer) {
          if (dato === 'dato.precio_de_compra' && LA_CARTA.has(op.nombre)) continue;
          // Su propia ficha: cada uno ve su sueldo y sus nóminas (Roles, la ficha).
          if (dato === 'dato.coste_de_personal' && entrada['persona_id'] === id) continue;
          // Lo que ha vendido él (0142): quien no lleva el local ve lo suyo, si el gerente lo deja.
          // Solo salía con ventas suyas en el periodo, según la hora a la que corría la prueba.
          if (
            dato === 'dato.ventas' &&
            op.nombre === 'la_venta_de_cada_uno' &&
            soloLoSuyo(r.datos, id)
          )
            continue;
          const pillado = cifrasEn(r.datos, DELATAN[dato] ?? /$^/);
          if (pillado.length > 0)
            sospechas.push(
              `${correo} (sin ${dato}) · ${op.nombre}: ${pillado.slice(0, 4).join(' ')}`,
            );
        }
        const texto = JSON.stringify(r.datos);
        for (const [que, lista] of Object.entries(noPuede))
          for (const x of lista)
            if (texto.includes(x))
              sospechas.push(`${correo} · ${op.nombre} saca un ${que} ajeno: ${x}`);
      }
    }
  }
  console.warn(`ROLES:\n${vistas.join('\n')}`);
  expect(sospechas).toEqual([]);
}, 3_600_000);
