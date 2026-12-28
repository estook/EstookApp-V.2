import { z } from 'zod';
import {
  MUCHO_PERSONAL,
  VECES_PARA_DECIRLO,
  alCentimo,
  centimos,
  conSimbolo,
  deCadaCien,
  enPuntos,
  fechaOperativa,
  jornadaDe,
  masDias,
  mediaConUnDecimal,
  plural,
  type UnServicioDelPersonal,
} from '@estook/dominio';
import { LO_QUE_PIDE_EL_OBJETIVO } from '@estook/permisos';
import { elLocalDeLaSesion } from '../alta.ts';
import { loDeCadaDia } from '../cifras-del-dia.ts';
import { consulta, type Contexto } from '../contrato.ts';
import { elRelojYElFisco, elTipoDeRestauracion } from '../desviacion.ts';
import { LO_QUE_PIDE_EL_DINERO, elDineroDelLocal } from '../el-dinero.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { lasLineasVendidas } from '../lo-que-se-vende.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { elIvaDeUnosDias } from './centro-de-control.ts';
import { losServicios } from './el-personal.ts';
import { laSubidaQueMasSeNota } from './precios-de-compra.ts';

/**
 * **Lo que necesita atención** (0240, apartado 5; 0242): lo que se ve en los números de las últimas cuatro
 * semanas y merece mirarse hoy. **Reglas fijas y nada más**: no lo escribe ninguna inteligencia artificial.
 *
 * Tres como mucho, siempre en este orden: falta dinero en una caja, un producto ha subido, la cocina va tarde en
 * un servicio, el personal pesa demasiado en otro, un objetivo se pasa, hay platos sin escandallo. Cada uno con
 * su botón, que lleva a donde se arregla. No depende del periodo que se mire: es de ahora.
 */
const DIAS = 28;
const COMO_MUCHO = 3;
/** Menos de esto no se avisa: ni una caja con cinco euros de menos ni un precio que cuesta diez al mes. */
const DESDE_CENTIMOS_DE_CAJA = 2000;
const DESDE_CENTIMOS_AL_MES = 2000;
/** Los minutos de más, frente a los demás servicios, desde los que la cocina «sale tarde». */
const MINUTOS_DE_MAS = 5;
/** Los puntos por encima del objetivo desde los que se dice. */
const PUNTOS_DE_MAS = 1;

export interface UnaCosaQueAtender {
  readonly cual: 'caja' | 'precio' | 'cocina' | 'personal' | 'objetivo' | 'escandallo';
  readonly titulo: string;
  readonly debajo: string;
  readonly boton: string;
  readonly ir: string;
  readonly foto: string | null;
}

const LOS_DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];
const elDia = (n: number) => LOS_DIAS[n - 1] ?? '';
const euros = (c: number) => conSimbolo(centimos(alCentimo(c)));
const dicho = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  });

async function laCaja(
  contexto: Contexto,
  localId: string,
  desde: string,
): Promise<UnaCosaQueAtender | null> {
  const [peor] = await contexto.sql<{ dia: string; diferencia: number }[]>`
    select to_char(t.fecha_operativa, 'YYYY-MM-DD') as dia,
           sum(coalesce(t.diferencia, 0))::integer as diferencia
      from estook.turno_de_caja t
     where t.local_id = ${localId}::uuid and t.cerrada_en is not null
       and t.fecha_operativa >= ${desde}::date
     group by t.fecha_operativa
     order by 2, 1 desc
     limit 1
  `;
  if (peor === undefined || peor.diferencia > -DESDE_CENTIMOS_DE_CAJA) return null;
  return {
    cual: 'caja',
    titulo: `Faltan ${euros(-peor.diferencia)} en la caja del ${dicho(peor.dia)}`,
    debajo: 'Es lo contado en el cajón al cerrarla, frente a lo que se cobró en efectivo.',
    boton: 'Ver esa caja',
    ir: `/servicio/cierres?dia=${peor.dia}`,
    foto: null,
  };
}

async function elPrecio(contexto: Contexto, localId: string): Promise<UnaCosaQueAtender | null> {
  const subida = await laSubidaQueMasSeNota(contexto, localId);
  if (subida === null || (subida.alMes ?? 0) < DESDE_CENTIMOS_AL_MES) return null;
  const { plato } = subida;
  let foto: string | null = null;
  if (plato !== null) {
    const [suya] = await contexto.sql<{ clave: string | null }[]>`
      select coalesce(miniatura_clave, foto_clave) as clave from estook.plato
       where id = ${plato.id}::uuid and local_id = ${localId}::uuid
    `;
    foto = laFirmada(await firmarLasFotos(contexto, [suya?.clave ?? null]), suya?.clave);
  }
  return {
    cual: 'precio',
    titulo: `${subida.producto}: cuesta un ${subida.variacion} más`,
    debajo: `De ${subida.deCuantoACuanto} desde el ${dicho(subida.desde)}.${
      plato === null
        ? ''
        : ` ${plato.nombre} deja ${euros(plato.deja)}; antes, ${euros(plato.dejaba)}.`
    }`,
    boton: plato === null ? 'Ver el precio' : 'Ver el plato',
    ir:
      plato === null
        ? `/almacen/compras/precios?precio=${subida.productoId}`
        : `/negocio/platos?plato=${plato.id}`,
    foto,
  };
}

const conDatos = (servicios: readonly UnServicioDelPersonal[]) =>
  servicios.filter((s) => s.veces >= VECES_PARA_DECIRLO && s.vendido > 0);

function laCocina(servicios: readonly UnServicioDelPersonal[]): UnaCosaQueAtender | null {
  const conTiempo = conDatos(servicios).filter(
    (s): s is UnServicioDelPersonal & { tarda: number } => s.tarda !== null,
  );
  const lento = conTiempo.reduce<(typeof conTiempo)[number] | null>(
    (m, s) => (m === null || s.tarda > m.tarda ? s : m),
    null,
  );
  if (lento === null || conTiempo.length < 3) return null;
  const resto = mediaConUnDecimal(conTiempo.filter((s) => s !== lento).map((s) => s.tarda)) ?? 0;
  const deMas = alCentimo(lento.tarda - resto);
  if (deMas < MINUTOS_DE_MAS) return null;
  return {
    cual: 'cocina',
    titulo: `Los ${elDia(lento.dia)} la ${lento.cual === 'comidas' ? 'comida' : 'cena'} sale tarde`,
    debajo: `${String(alCentimo(lento.tarda))} minutos de media en cocina: ${String(deMas)} más que en los demás servicios.`,
    boton: 'Ver la cocina',
    ir: '/servicio/jornada?periodo=mes',
    foto: null,
  };
}

function elPersonal(servicios: readonly UnServicioDelPersonal[]): UnaCosaQueAtender | null {
  const buenos = conDatos(servicios);
  const caro = buenos.reduce<UnServicioDelPersonal | null>(
    (m, s) => (m === null || (deCadaCien(s) ?? 0) > (deCadaCien(m) ?? 0) ? s : m),
    null,
  );
  const suyo = caro === null ? null : deCadaCien(caro);
  if (caro === null || suyo === null || suyo <= MUCHO_PERSONAL) return null;
  const todo = deCadaCien({
    vendido: buenos.reduce((s, x) => s + x.vendido, 0),
    coste: buenos.reduce((s, x) => s + x.coste, 0),
  });
  const cuales = caro.cual === 'comidas' ? 'Las comidas' : 'Las cenas';
  return {
    cual: 'personal',
    titulo: `${cuales} de los ${elDia(caro.dia)} llevan mucho personal`,
    debajo: `Se lleva ${String(alCentimo(suyo))} de cada 100 € vendidos en ellas.${todo === null ? '' : ` Tu media es ${String(alCentimo(todo))}.`}`,
    boton: 'Ver el personal',
    ir: '/negocio/personal',
    foto: null,
  };
}

export const loQueNecesitaAtencion = consulta<
  Record<string, never>,
  { readonly cosas: readonly UnaCosaQueAtender[] }
>({
  nombre: 'lo_que_necesita_atencion',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const [local, puede] = await Promise.all([
      elRelojYElFisco(contexto, localId),
      loQuePuede(contexto, localId, [...LO_QUE_PIDE_EL_DINERO, 'app.escandallos']),
    ]);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    // Hasta ayer: a media tarde, el día de hoy no dice nada todavía.
    const hasta = masDias(hoy, -1);
    const desde = masDias(hoy, -DIAS);
    const cosas: UnaCosaQueAtender[] = [];
    const vaPrimero = (cosa: UnaCosaQueAtender | null) => {
      if (cosa !== null && cosas.length < COMO_MUCHO) cosas.push(cosa);
      return cosas.length >= COMO_MUCHO;
    };

    if (vaPrimero(await laCaja(contexto, localId, desde))) return { cosas };
    if (
      puede.verTodos(['dato.precio_de_compra', 'dato.coste_de_plato']) &&
      vaPrimero(await elPrecio(contexto, localId))
    ) {
      return { cosas };
    }

    if (puede.verTodos([...LO_QUE_PIDE_EL_OBJETIVO.personal, 'accion.poner_objetivos'])) {
      const dias = (await loDeCadaDia(contexto, [localId], desde, hasta)).get(localId) ?? [];
      const [deLaCasa, lineas] = await Promise.all([
        elTipoDeRestauracion(contexto, local, hasta),
        lasLineasVendidas(contexto, localId, desde, hasta),
      ]);
      const servicios =
        (await losServicios(contexto, localId, desde, hasta, {
          lineas,
          corte: Number(local.corte.slice(0, 2)),
          ivaDe: (dia) =>
            elIvaDeUnosDias(
              dias.filter((d) => d.dia === dia),
              deLaCasa,
            ),
        })) ?? [];
      if (vaPrimero(laCocina(servicios))) return { cosas };
      if (vaPrimero(elPersonal(servicios))) return { cosas };
    }

    const dinero = await elDineroDelLocal(
      contexto,
      localId,
      local,
      puede,
      desde,
      hasta,
      fechaOperativa(hoy),
    );
    const d = dinero.entre(desde, hasta);
    if (vaPrimero(await elObjetivo(contexto, localId, d))) return { cosas };
    if (puede.ver('app.escandallos')) vaPrimero(await losEscandallos(contexto, localId, desde));
    return { cosas };
  },
});

async function elObjetivo(
  contexto: Contexto,
  localId: string,
  d: {
    readonly vendido: number;
    readonly genero: number | null;
    readonly merma: number | null;
    readonly personal: number | null;
  },
): Promise<UnaCosaQueAtender | null> {
  if (d.vendido <= 0) return null;
  const filas = await contexto.sql<{ clave: 'materia_prima' | 'personal'; valor: string }[]>`
    select clave::text as clave, valor::text as valor from estook.objetivo
     where local_id = ${localId}::uuid and hasta is null and valor is not null
       and clave in ('materia_prima', 'personal')
  `;
  const [peor] = filas
    .flatMap((f) => {
      const cuanto =
        f.clave === 'personal' ? d.personal : d.genero === null ? null : d.genero + (d.merma ?? 0);
      if (cuanto === null) return [];
      const valor = (100 * cuanto) / d.vendido;
      const objetivo = Number(f.valor) * 100;
      return valor < objetivo + PUNTOS_DE_MAS ? [] : [{ clave: f.clave, valor, objetivo }];
    })
    .sort((a, b) => b.valor - b.objetivo - (a.valor - a.objetivo));
  if (peor === undefined) return null;
  const deMas = euros(alCentimo((d.vendido * (peor.valor - peor.objetivo)) / 100));
  return {
    cual: 'objetivo',
    titulo:
      peor.clave === 'personal'
        ? `El personal va por el ${enPuntos(peor.valor)} de lo vendido`
        : `El food cost va por el ${enPuntos(peor.valor)}`,
    debajo: `Tu objetivo es ${enPuntos(peor.objetivo)}. En cuatro semanas, son ${deMas} de más.`,
    boton: peor.clave === 'personal' ? 'Ver el personal' : 'Ver el género',
    ir:
      peor.clave === 'personal' ? '/negocio/personal' : '/negocio/dinero/lo-que-queda?abre=genero',
    foto: null,
  };
}

async function losEscandallos(
  contexto: Contexto,
  localId: string,
  desde: string,
): Promise<UnaCosaQueAtender | null> {
  // Los que siguen sin él: el que ya se hizo deja de salir (como «Vendidos sin escandallo»).
  const [fila] = await contexto.sql<{ cuantos: number; uds: number }[]>`
    select count(distinct b.plato_id)::integer as cuantos, coalesce(sum(b.cantidad), 0)::integer as uds
      from estook.linea_bajada b
     where b.local_id = ${localId}::uuid and b.estado = 'sin_escandallo'
       and b.jornada >= ${desde}::date
       and not exists (
         select 1 from estook.receta r join estook.linea_de_receta l on l.receta_id = r.id
          where r.plato_id = b.plato_id)
  `;
  if (fila === undefined || fila.cuantos === 0) return null;
  return {
    cual: 'escandallo',
    titulo: `${plural(fila.cuantos, 'plato vendido', 'platos vendidos')} sin escandallo`,
    debajo: `${plural(fila.uds, 'venta', 'ventas')} en cuatro semanas. No se sabe ${fila.cuantos === 1 ? 'lo que deja' : 'lo que dejan'}, y su género no se cuenta.`,
    boton: fila.cuantos === 1 ? 'Hacerlo' : 'Hacerlos',
    ir: '/escandallos/escandallos',
    foto: null,
  };
}
