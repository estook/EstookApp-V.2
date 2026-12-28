import {
  cantidad,
  COMO_ES_EL_PAPEL,
  COMO_ES_EL_PROCESO,
  conUnidad,
  elPlanEscrito,
  enGrados,
  enumerar,
  esAlergeno,
  fechaEnElLocal,
  fechaOperativa,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  LAS_INSTRUCCIONES,
  lasIniciales,
  losQueCuentan,
  loQueToca,
  NOMBRE_DEL_ALERGENO,
  NOMBRE_DEL_PASO,
  NOMBRE_DEL_PASO_DE_LA_RETIRADA,
  plural,
  type FechaOperativa,
  type LineaDelPlan,
  type PapelDelAppcc,
  type PasoDelPlan,
} from '@estook/dominio';
import { losAlergenosDeLosPlatos } from './appcc-alergenos.ts';
import { hayCocina, lasEtiquetas, losProcesos } from './appcc-cocina.ts';
import {
  elEquipoDelAppcc,
  lasRetiradas,
  loAprobado,
  loLeido,
  losPapeles,
  loQueSabe,
  type UnPapel,
} from './appcc-sanidad.ts';
import { lasLlegadas, losDeEseDia, losDias, type ElPlan, type UnRegistro } from './appcc.ts';
import type { Contexto } from './contrato.ts';
import { diaEnCorto } from './como-se-dice-el-appcc.ts';

/**
 * Lo que se le enseña a Sanidad (0236, lámina 11; 0239): los apartados, con sus registros. **Lo mismo en la
 * pantalla, en el PDF y en la hoja de cálculo**: salen los tres de aquí.
 *
 * Del equipo van **las iniciales y nada más**. Lo que falta se dice («No registrado»), y los problemas van
 * con lo que se hizo.
 */

export const APARTADOS_PARA_SANIDAD = [
  'plan',
  'peligros',
  'temperaturas',
  'limpieza',
  'genero',
  'problemas',
  'alergenos',
  'trazabilidad',
  'formacion',
  'residuos',
] as const;
export type ApartadoParaSanidad = (typeof APARTADOS_PARA_SANIDAD)[number];

export const NOMBRE_DEL_APARTADO: Readonly<Record<ApartadoParaSanidad, string>> = {
  plan: 'El plan',
  peligros: 'Peligros y puntos críticos',
  temperaturas: 'Temperaturas',
  limpieza: 'Limpieza y plagas',
  genero: 'Llegada del género',
  problemas: 'Problemas y soluciones',
  alergenos: 'Alérgenos',
  trazabilidad: 'Trazabilidad',
  formacion: 'Formación',
  residuos: 'Residuos y agua',
};

export interface FilaParaSanidad {
  /** «AAAA-MM-DD», para ordenar y para la hoja de cálculo. */
  readonly dia: string | null;
  /** «4 dic». */
  readonly cuando: string | null;
  readonly hora: string | null;
  readonly titulo: string;
  readonly debajo: string | null;
  readonly dato: string | null;
  readonly como: 'bien' | 'tarde' | 'mal' | 'falta' | null;
  /** Lo que se dice de cómo está: «Bien», «Bien, tarde», «No registrado». */
  readonly estado: string | null;
  /** Las iniciales. */
  readonly quien: string | null;
  /** «Qué pasó», «Qué se hizo»: solo en los problemas. */
  readonly partes: readonly { readonly que: string; readonly texto: string }[];
  /** La clave de su fichero en el almacén, si lo tiene. */
  readonly clave: string | null;
}

export interface BloqueParaSanidad {
  readonly titulo: string;
  readonly debajo: string | null;
  /** Las temperaturas de un equipo, de lo más antiguo a lo último. */
  readonly grafica: {
    readonly limite: number;
    readonly puntos: readonly { readonly dia: string; readonly grados: number }[];
  } | null;
  readonly filas: readonly FilaParaSanidad[];
  /** Lo que se lee si no hay ninguna fila. */
  readonly vacio: string;
}

export interface UnApartado {
  readonly clave: ApartadoParaSanidad;
  readonly nombre: string;
  readonly resumen: string;
  readonly bloques: readonly BloqueParaSanidad[];
}

const fila = (de: Partial<FilaParaSanidad> & { readonly titulo: string }): FilaParaSanidad => ({
  dia: null,
  cuando: null,
  hora: null,
  debajo: null,
  dato: null,
  como: null,
  estado: null,
  quien: null,
  partes: [],
  clave: null,
  ...de,
});

const cuantas = (n: number, uno: string, varios = `${uno}s`) => plural(n, uno, varios);

/** Todo lo de esos días, ya contado y escrito. */
export async function losApartados(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<readonly UnApartado[]> {
  const hoy = jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
  const nombres = new Map(
    (
      await contexto.sql<{ persona_id: string; nombre: string }[]>`
        select persona_id::text as persona_id, nombre from estook.appcc_las_caras(${localId}::uuid)
      `
    ).map((f) => [f.persona_id, f.nombre]),
  );
  const iniciales = (personaId: string | null) =>
    lasIniciales(personaId === null ? null : (nombres.get(personaId) ?? null));
  const cuando = (dia: string) => ({
    dia,
    cuando: diaEnCorto(fechaOperativa(dia), hoy),
  });
  const comoFue = (r: Pick<UnRegistro, 'bien' | 'tarde'>) =>
    !r.bien
      ? { como: 'mal' as const, estado: 'Mal' }
      : r.tarde
        ? { como: 'tarde' as const, estado: 'Bien, tarde' }
        : { como: 'bien' as const, estado: 'Bien' };
  const falta = { como: 'falta' as const, estado: 'No registrado' };

  const {
    dias,
    registros: todos,
    problemas,
  } = await losDias(contexto, localId, plan, desde, hasta);
  const registros = losQueCuentan(todos);
  const deCadaDia = new Map<string, UnRegistro[]>();
  for (const r of registros) {
    const suyos = deCadaDia.get(r.dia);
    if (suyos === undefined) deCadaDia.set(r.dia, [r]);
    else suyos.push(r);
  }
  // Lo último, primero. Hoy todavía no falta nada.
  const alReves = [...dias].reverse();
  const conDia = alReves.filter((d) => d.estado !== 'antes' && d.estado !== 'por_llegar');
  const seAbrio = (estado: string) => estado !== 'cerrado' && estado !== 'hoy';

  const papeles = await losPapeles(contexto, [localId]);
  const elPapel = (que: PapelDelAppcc, p: UnPapel) =>
    fila({
      ...cuando(p.fecha),
      titulo: COMO_ES_EL_PAPEL[que].nombre,
      debajo: [p.de, p.detalle].filter((t) => t !== null).join(' · ') || null,
      dato: p.caducaEl === null ? null : `Caduca el ${diaEnCorto(p.caducaEl, hoy)}`,
      clave: p.clave,
    });
  const losDe = (...ques: readonly PapelDelAppcc[]) =>
    papeles.filter((p) => ques.includes(p.que)).map((p) => elPapel(p.que, p));
  const bloque = (
    titulo: string,
    filas: readonly FilaParaSanidad[],
    vacio: string,
    mas: Partial<BloqueParaSanidad> = {},
  ): BloqueParaSanidad => ({ titulo, debajo: null, grafica: null, filas, vacio, ...mas });

  // ── El plan ──
  const aprobado = await loAprobado(contexto, localId);
  const sabe = await loQueSabe(contexto, localId, plan, aprobado?.noLlevan ?? []);
  const escrito = elPlanEscrito(sabe);
  const local = (
    await contexto.sql<{ nombre: string; direccion: string | null }[]>`
      select nombre, direccion from estook.local where id = ${localId}::uuid
    `
  )[0];
  const leido = await loLeido(contexto, localId);
  const equipo = await elEquipoDelAppcc(contexto, localId, plan, papeles, leido, hoy);
  const linea = (l: LineaDelPlan) =>
    fila({ titulo: l.titulo, debajo: l.debajo, dato: l.como, estado: l.norma });
  const elPaso = (paso: PasoDelPlan) =>
    bloque(NOMBRE_DEL_PASO[paso][0], escrito[paso].map(linea), 'Nada en este local', {
      debajo: NOMBRE_DEL_PASO[paso][1],
    });
  const aprobadoEl =
    aprobado === null ? null : fechaEnElLocal(new Date(aprobado.en), plan.zonaHoraria);

  const apartadoDelPlan: UnApartado = {
    clave: 'plan',
    nombre: NOMBRE_DEL_APARTADO.plan,
    resumen:
      aprobadoEl === null
        ? 'Sin aprobar'
        : `Versión ${String(plan.version)} · aprobado el ${diaEnCorto(aprobadoEl, hoy)}`,
    bloques: [
      bloque(
        'El local y sus responsables',
        [
          fila({ titulo: local?.nombre ?? '', debajo: local?.direccion ?? null }),
          fila({
            titulo: 'Quién lleva el plan',
            dato:
              enumerar(equipo.filter((e) => e.llevaElPlan).map((e) => iniciales(e.personaId))) ||
              '–',
          }),
          ...(aprobadoEl === null
            ? []
            : [
                fila({
                  ...cuando(aprobadoEl),
                  titulo: `Versión ${String(plan.version)} del plan`,
                  dato: 'Aprobada',
                  quien: iniciales(aprobado?.personaId ?? null),
                }),
              ]),
          ...losDe('registro_sanitario', 'otro'),
        ],
        '',
      ),
      ...(['vigilancia', 'si_falla', 'verificacion', 'registros'] as const).map(elPaso),
      bloque(
        'El repaso de cada mes',
        await losRepasos(contexto, localId, iniciales),
        'Todavía ninguno',
      ),
    ],
  };

  const apartadoDePeligros: UnApartado = {
    clave: 'peligros',
    nombre: NOMBRE_DEL_APARTADO.peligros,
    resumen: `${cuantas(escrito.peligros.length, 'peligro')} · ${cuantas(escrito.puntos.length, 'punto crítico', 'puntos críticos')}`,
    bloques: (['peligros', 'puntos', 'limites'] as const).map(elPaso),
  };

  // ── Las temperaturas ──
  const temperaturas = registros.filter((r) => r.que === 'temperatura');
  const equipos = plan.equipos.filter(
    (e) => e.desde <= hasta && (e.hasta === null || e.hasta > desde),
  );
  const conCocina = await hayCocina(contexto);
  const procesos = conCocina ? await losProcesos(contexto, localId, plan, desde, hasta, false) : [];
  const apartadoDeTemperaturas: UnApartado = {
    clave: 'temperaturas',
    nombre: NOMBRE_DEL_APARTADO.temperaturas,
    resumen: cuantas(temperaturas.length + procesos.length, 'registro'),
    bloques: [
      ...equipos.map((e) => {
        const suyas = temperaturas.filter((r) => r.equipoId === e.id);
        const medidas = suyas.flatMap((r) =>
          r.grados === null ? [] : [{ dia: r.dia, grados: r.grados }],
        );
        return bloque(
          e.nombre,
          conDia.flatMap((d) => {
            const deEse = suyas.filter((r) => r.dia === d.dia).reverse();
            if (deEse.length > 0) {
              return deEse.map((r) =>
                fila({
                  ...cuando(d.dia),
                  hora: r.hora,
                  titulo: e.nombre,
                  dato:
                    r.grados !== null
                      ? enGrados(r.grados)
                      : r.bien
                        ? 'En su temperatura'
                        : 'Fuera de su temperatura',
                  quien: iniciales(r.personaId),
                  ...comoFue(r),
                }),
              );
            }
            return seAbrio(d.estado) && losDeEseDia([e], d.dia).length > 0
              ? [fila({ ...cuando(d.dia), titulo: e.nombre, ...falta })]
              : [];
          }),
          'Ningún registro en estas fechas',
          {
            debajo: `Límite ${enGrados(e.limite)}`,
            grafica: medidas.length < 2 ? null : { limite: e.limite, puntos: medidas },
          },
        );
      }),
      ...(procesos.length === 0
        ? []
        : [
            bloque(
              'Enfriar, recalentar y congelar',
              [...procesos].reverse().map((p) =>
                fila({
                  ...cuando(p.dia),
                  hora: p.hora,
                  titulo: p.nombre,
                  debajo: COMO_ES_EL_PROCESO[p.que].nombre,
                  dato:
                    p.fin === null
                      ? 'En marcha'
                      : p.fin.grados === null
                        ? null
                        : `${enGrados(p.fin.grados)} a las ${p.fin.hora}`,
                  quien: iniciales(p.fin?.personaId ?? p.personaId),
                  ...(p.fin === null
                    ? {}
                    : p.fin.como === 'bien'
                      ? { como: 'bien' as const, estado: 'Bien' }
                      : p.fin.como === 'mal'
                        ? { como: 'mal' as const, estado: 'Mal' }
                        : { estado: 'Se empezó por error' }),
                }),
              ),
              '',
            ),
          ]),
      ...(losDe('termometro').length === 0
        ? []
        : [bloque('El termómetro', losDe('termometro'), '')]),
    ],
  };

  // ── La limpieza y las plagas ──
  const vistazos = registros.filter((r) => r.que === 'vistazo');
  const limpiezas = registros.filter((r) => r.que === 'limpieza');
  const zonas = plan.zonas.filter((z) => z.desde <= hasta && (z.hasta === null || z.hasta > desde));
  const faltaLimpiar = new Map<string, string[]>();
  for (const d of conDia) {
    if (d.estado !== 'no_registrado') continue;
    for (const t of loQueToca(plan, d.dia, deCadaDia.get(d.dia) ?? [], true)) {
      if (t.hecha || t.tipo !== 'limpieza') continue;
      const suyos = faltaLimpiar.get(t.zonaId);
      if (suyos === undefined) faltaLimpiar.set(t.zonaId, [d.dia]);
      else suyos.push(d.dia);
    }
  }
  const certificados = papeles.filter((p) => p.que === 'plagas').length;
  const apartadoDeLimpieza: UnApartado = {
    clave: 'limpieza',
    nombre: NOMBRE_DEL_APARTADO.limpieza,
    resumen: [
      cuantas(vistazos.length + limpiezas.length, 'registro'),
      ...(certificados === 0 ? [] : [cuantas(certificados, 'certificado')]),
    ].join(' · '),
    bloques: [
      ...(certificados === 0 ? [] : [bloque('Certificados de plagas', losDe('plagas'), '')]),
      bloque(
        'Limpieza y plagas, al abrir',
        conDia.flatMap((d) => {
          const suyos = vistazos.filter((r) => r.dia === d.dia).reverse();
          if (suyos.length > 0) {
            return suyos.map((r) =>
              fila({
                ...cuando(d.dia),
                hora: r.hora,
                titulo: 'Todo limpio y sin señales de plagas',
                debajo: r.nota,
                quien: iniciales(r.personaId),
                ...comoFue(r),
              }),
            );
          }
          return seAbrio(d.estado)
            ? [fila({ ...cuando(d.dia), titulo: 'Limpieza y plagas, al abrir', ...falta })]
            : [];
        }),
        'Ningún registro en estas fechas',
      ),
      ...zonas.map((z) =>
        bloque(
          z.nombre,
          [
            ...limpiezas
              .filter((r) => r.zonaId === z.id)
              .map((r) =>
                fila({
                  ...cuando(r.dia),
                  hora: r.hora,
                  titulo: z.nombre,
                  quien: iniciales(r.personaId),
                  como: 'bien',
                  estado: 'Hecha',
                }),
              ),
            ...(faltaLimpiar.get(z.id) ?? []).map((dia) =>
              fila({ ...cuando(dia), titulo: z.nombre, ...falta }),
            ),
          ].sort((a, b) => ((a.dia ?? '') < (b.dia ?? '') ? 1 : -1)),
          'Ningún registro en estas fechas',
          {
            debajo: [
              z.cada === 'dia' ? 'Cada día' : z.cada === 'semana' ? 'Cada semana' : 'Cada mes',
              ...(z.conQue === null ? [] : [z.conQue]),
            ].join(' · '),
          },
        ),
      ),
      ...(losDe('limpieza').length === 0
        ? []
        : [bloque('Fichas de los productos de limpieza', losDe('limpieza'), '')]),
    ],
  };

  // ── La llegada del género ──
  const llegadas = (await lasLlegadas(contexto, localId, desde, hasta)).filter(
    (l) => l.llegoEn !== null,
  );
  const deSuPedido = new Map<string, UnRegistro[]>();
  for (const r of registros) {
    if (r.albaranId === null || (r.que !== 'genero' && r.que !== 'sin_revisar')) continue;
    const suyos = deSuPedido.get(r.albaranId);
    if (suyos === undefined) deSuPedido.set(r.albaranId, [r]);
    else suyos.push(r);
  }
  const devueltos = problemas.filter(
    (p) => p.deQue === 'genero' && p.pasos.some((s) => s.texto.startsWith('Devuelto')),
  ).length;
  const apartadoDelGenero: UnApartado = {
    clave: 'genero',
    nombre: NOMBRE_DEL_APARTADO.genero,
    resumen: `${cuantas(llegadas.length, 'pedido')} · ${cuantas(devueltos, 'devolución', 'devoluciones')}`,
    bloques: [
      bloque(
        'Los pedidos',
        llegadas.map((l) => {
          const suyos = deSuPedido.get(l.albaranId ?? '') ?? [];
          const revisado = suyos.find((r) => r.que === 'genero');
          const dejado = suyos.find((r) => r.que === 'sin_revisar');
          return fila({
            ...cuando(l.dia),
            hora: l.llegoEn === null ? null : horaEnElLocal(new Date(l.llegoEn), plan.zonaHoraria),
            titulo: l.proveedor,
            debajo: unosCuantos(l.productos.map((p) => p.nombre)),
            dato: revisado?.grados == null ? null : enGrados(revisado.grados),
            quien: iniciales(revisado?.personaId ?? dejado?.personaId ?? l.recibidoPor),
            ...(revisado !== undefined
              ? revisado.bien
                ? { como: 'bien' as const, estado: 'Bien' }
                : { como: 'mal' as const, estado: 'Con un problema' }
              : { estado: 'Sin revisar' }),
          });
        }),
        'Ningún pedido en estas fechas',
      ),
      ...(losDe('anisakis').length === 0
        ? []
        : [bloque('Pescado congelado contra anisakis', losDe('anisakis'), '')]),
    ],
  };

  // ── Los problemas ──
  const sinResolver = problemas.filter((p) => p.resuelto === null).length;
  const retiradas = (await lasRetiradas(contexto, localId, { todas: true })).filter(
    (r) => r.dia >= desde && r.dia <= hasta,
  );
  const apartadoDeProblemas: UnApartado = {
    clave: 'problemas',
    nombre: NOMBRE_DEL_APARTADO.problemas,
    resumen:
      problemas.length === 0
        ? 'Ninguno en estas fechas'
        : sinResolver === 0
          ? `${String(problemas.length)}, ${problemas.length === 1 ? 'resuelto' : 'todos resueltos'}`
          : `${String(problemas.length)}, ${String(sinResolver)} sin resolver`,
    bloques: [
      bloque(
        'Problemas y cómo se resolvieron',
        [...problemas].reverse().map((p) => {
          const de = (que: (typeof p.pasos)[number]['que']) =>
            p.pasos.filter((s) => s.que === que).map((s) => s.texto);
          const paso = [
            ...(p.limite === null ? [] : [`Límite ${enGrados(p.limite)}`]),
            ...de('causa'),
          ].join('. ');
          const hizo = [...de('comida'), ...de('para_manana')].join('. ');
          const fin = p.pasos.find((s) => s.que === 'resuelto');
          return fila({
            ...cuando(p.dia),
            hora: p.hora,
            titulo: p.titulo,
            quien: enumerarIniciales([p.personaId, ...p.pasos.map((s) => s.personaId)], iniciales),
            partes: [
              ...(paso === '' ? [] : [{ que: 'Qué pasó', texto: paso }]),
              ...(hizo === '' ? [] : [{ que: 'Qué se hizo', texto: hizo }]),
            ],
            ...(fin === undefined
              ? { como: 'mal' as const, estado: 'Sin resolver' }
              : {
                  como: 'bien' as const,
                  estado:
                    fin.grados === null
                      ? `${fin.texto}, a las ${fin.hora}${fin.dia === p.dia ? '' : ` del ${diaEnCorto(fin.dia, hoy)}`}`
                      : `A ${enGrados(fin.grados)} a las ${fin.hora}${fin.dia === p.dia ? '' : ` del ${diaEnCorto(fin.dia, hoy)}`}`,
                }),
          });
        }),
        'Ningún problema en estas fechas',
      ),
      ...(retiradas.length === 0
        ? []
        : [
            bloque(
              'Productos retirados',
              retiradas.map((r) =>
                fila({
                  ...cuando(r.dia),
                  titulo: [r.nombre, r.codigo].filter((t) => t !== null).join(' '),
                  debajo: r.proveedor,
                  quien: iniciales(r.personaId),
                  partes: r.pasos.map((p) => ({
                    que: NOMBRE_DEL_PASO_DE_LA_RETIRADA[p.paso],
                    texto:
                      p.texto ??
                      (p.como === 'no_hace_falta'
                        ? 'No hace falta'
                        : p.como === 'devuelto'
                          ? 'Devuelto'
                          : p.como === 'destruido'
                            ? 'Destruido'
                            : 'Hecho'),
                  })),
                  ...(r.pasos.some((p) => p.paso === 'expediente')
                    ? { como: 'bien' as const, estado: 'Terminado' }
                    : { como: 'mal' as const, estado: 'Sin terminar' }),
                }),
              ),
              '',
            ),
          ]),
    ],
  };

  // ── Los alérgenos ──
  const platos = conCocina ? await losAlergenosDeLosPlatos(contexto, localId) : [];
  const enNombre = (cuales: readonly string[]) =>
    enumerar(cuales.filter(esAlergeno).map((a) => NOMBRE_DEL_ALERGENO[a].toLowerCase()));
  const revisiones = platos.flatMap((p) => (p.revisado === null ? [] : [p.revisado.en])).sort();
  const ultima = revisiones.at(-1);
  const sinRevisar = platos.filter((p) => p.revisado === null || p.cambios.length > 0).length;
  const apartadoDeAlergenos: UnApartado = {
    clave: 'alergenos',
    nombre: NOMBRE_DEL_APARTADO.alergenos,
    resumen: [
      cuantas(platos.length, 'plato'),
      sinRevisar > 0
        ? `${String(sinRevisar)} por revisar`
        : ultima === undefined
          ? 'sin revisar'
          : `revisado el ${diaEnCorto(fechaEnElLocal(new Date(ultima), plan.zonaHoraria), hoy)}`,
    ].join(' · '),
    bloques: [
      bloque(
        'Lo que lleva cada plato',
        platos.map((p) => {
          const bien = p.revisado !== null && p.cambios.length === 0;
          return fila({
            titulo: p.nombre,
            debajo: [
              p.alergenos.length === 0 ? 'Ninguno de los 14' : enNombre(p.alergenos),
              ...(p.trazas.length === 0 ? [] : [`Trazas: ${enNombre(p.trazas)}`]),
            ].join(' · '),
            ...(p.revisado === null
              ? {}
              : cuando(fechaEnElLocal(new Date(p.revisado.en), plan.zonaHoraria))),
            quien: p.revisado === null ? null : iniciales(p.revisado.personaId),
            ...(bien
              ? { como: 'bien' as const, estado: 'Revisado' }
              : { como: 'falta' as const, estado: 'Por revisar' }),
          });
        }),
        'No hay platos en la carta',
      ),
    ],
  };

  // ── La trazabilidad ──
  const lotes = await contexto.sql<
    {
      dia: string;
      proveedor: string | null;
      albaran: string | null;
      producto: string;
      codigo: string | null;
      caduca: string | null;
      cantidad: string | null;
      unidad: string;
    }[]
  >`
    select dia::text as dia, proveedor, albaran, producto, codigo, caduca_el::text as caduca,
           cantidad::text as cantidad, unidad
      from estook.appcc_lotes_recibidos(${localId}::uuid, ${desde}::date, ${hasta}::date)
  `;
  const etiquetas = conCocina ? await lasEtiquetas(contexto, localId, plan, { desde, hasta }) : [];
  const apartadoDeTrazabilidad: UnApartado = {
    clave: 'trazabilidad',
    nombre: NOMBRE_DEL_APARTADO.trazabilidad,
    resumen: 'Buscar un lote o un proveedor',
    bloques: [
      bloque(
        'Lo que llegó, con su lote',
        lotes.map((l) =>
          fila({
            ...cuando(l.dia),
            titulo: l.producto,
            debajo:
              [l.proveedor, l.albaran === null ? null : `Albarán ${l.albaran}`]
                .filter((t) => t !== null)
                .join(' · ') || null,
            dato: [
              l.codigo === null ? 'Sin código de lote' : `Lote ${l.codigo}`,
              ...(l.cantidad === null ? [] : [conUnidad(cantidad(Number(l.cantidad)), l.unidad)]),
            ].join(' · '),
            estado:
              l.caduca === null ? null : `Caduca el ${diaEnCorto(fechaOperativa(l.caduca), hoy)}`,
          }),
        ),
        'Ningún lote en estas fechas',
      ),
      ...(etiquetas.length === 0
        ? []
        : [
            bloque(
              'Lo que se preparó, con su etiqueta',
              [...etiquetas].reverse().map((e) =>
                fila({
                  ...cuando(e.dia),
                  hora: e.hora,
                  titulo: e.nombre,
                  dato: [e.codigo, ...(e.cantidad === null ? [] : [e.cantidad])].join(' · '),
                  estado: `Vale hasta el ${diaEnCorto(e.caducaEl, hoy)}`,
                  quien: iniciales(e.personaId),
                }),
              ),
              '',
            ),
          ]),
    ],
  };

  // ── La formación ──
  const formados = equipo.filter((e) => e.formacion !== null || e.enAppcc !== null).length;
  const apartadoDeFormacion: UnApartado = {
    clave: 'formacion',
    nombre: NOMBRE_DEL_APARTADO.formacion,
    resumen: `${String(formados)} de ${cuantas(equipo.length, 'persona')}`,
    bloques: [
      bloque(
        'El equipo',
        equipo.flatMap((e) => {
          const suyos = [e.formacion, e.enAppcc].filter((p) => p !== null);
          if (suyos.length === 0) {
            return [
              fila({
                titulo: iniciales(e.personaId),
                debajo: 'Formación en higiene',
                como: 'falta',
                estado: 'Falta',
              }),
            ];
          }
          return suyos.map((p) =>
            fila({
              ...cuando(p.fecha),
              titulo: iniciales(e.personaId),
              debajo: [COMO_ES_EL_PAPEL[p.que].nombre, p.de].filter((t) => t !== null).join(' · '),
              como: 'bien',
              estado: 'Hecha',
              clave: p.clave,
            }),
          );
        }),
        'Nadie en el equipo',
      ),
      bloque(
        'Las instrucciones que se han leído',
        Object.entries(LAS_INSTRUCCIONES).map(([clave, i]) =>
          fila({
            titulo: i.nombre,
            debajo: enumerarIniciales(
              leido.filter((l) => l.instruccion === clave).map((l) => l.personaId),
              iniciales,
            ),
            dato: cuantas(leido.filter((l) => l.instruccion === clave).length, 'persona'),
          }),
        ),
        '',
      ),
    ],
  };

  // ── Los residuos y el agua ──
  const recogidas = papeles.filter((p) => p.que === 'aceite_usado');
  const agua = papeles.filter((p) => p.que === 'agua');
  const aceites = registros.filter((r) => r.que === 'aceite');
  const apartadoDeResiduos: UnApartado = {
    clave: 'residuos',
    nombre: NOMBRE_DEL_APARTADO.residuos,
    resumen: [
      recogidas.length === 0
        ? 'Aceite, sin recogidas guardadas'
        : `Aceite, ${cuantas(recogidas.length, 'recogida')}`,
      agua.length === 0 ? 'agua, sin papel' : 'agua, con su papel',
    ].join(' · '),
    bloques: [
      bloque('Recogida del aceite usado', losDe('aceite_usado'), 'Ninguna guardada'),
      ...(aceites.length === 0
        ? []
        : [
            bloque(
              'El aceite de las freidoras',
              [...aceites].reverse().map((r) =>
                fila({
                  ...cuando(r.dia),
                  hora: r.hora,
                  titulo: plan.freidoras.find((f) => f.id === r.freidoraId)?.nombre ?? 'Freidora',
                  dato:
                    r.aceite === 'cambiado'
                      ? 'Cambiado'
                      : r.polares !== null
                        ? `${String(r.polares)} % de compuestos polares`
                        : 'Sigue bien',
                  quien: iniciales(r.personaId),
                  ...comoFue(r),
                }),
              ),
              '',
            ),
          ]),
      bloque('El agua', losDe('agua'), 'De la red: vale el último recibo'),
    ],
  };

  return [
    apartadoDelPlan,
    apartadoDePeligros,
    apartadoDeTemperaturas,
    apartadoDeLimpieza,
    apartadoDelGenero,
    apartadoDeProblemas,
    apartadoDeAlergenos,
    apartadoDeTrazabilidad,
    apartadoDeFormacion,
    apartadoDeResiduos,
  ];
}

const unosCuantos = (cosas: readonly string[]) =>
  cosas.length === 0
    ? null
    : cosas.length <= 4
      ? cosas.join(' · ')
      : `${cosas.slice(0, 3).join(' · ')} y ${String(cosas.length - 3)} más`;

const enumerarIniciales = (
  personas: readonly (string | null)[],
  iniciales: (personaId: string | null) => string,
) => [...new Set(personas.filter((p) => p !== null))].map((p) => iniciales(p)).join(' · ') || null;

async function losRepasos(
  contexto: Contexto,
  localId: string,
  iniciales: (personaId: string | null) => string,
): Promise<readonly FilaParaSanidad[]> {
  const filas = await contexto.sql<
    { mes: string; frase: string | null; persona_id: string | null }[]
  >`
    select mes::text as mes, contenido ->> 'frase' as frase, persona_id::text as persona_id
      from estook.appcc_repaso where local_id = ${localId}::uuid order by mes desc limit 24
  `;
  return filas.map((f) =>
    fila({
      dia: f.mes,
      titulo: new Intl.DateTimeFormat('es-ES', {
        timeZone: 'UTC',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${f.mes}T12:00:00Z`)),
      debajo: f.frase,
      quien: iniciales(f.persona_id),
      como: 'bien',
      estado: 'Repasado',
    }),
  );
}
