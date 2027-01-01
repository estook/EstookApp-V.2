import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cuantasPorGrupo, elMesPasado, mesEnLetra } from '@estook/dominio';
import {
  Aviso,
  Boton,
  Cargando,
  EstadoVacio,
  Etiqueta,
  Selector,
  Tabla,
  Tarjeta,
  clases,
  type Columna,
} from '@estook/ui';
import {
  IconoAtencion,
  IconoBien,
  IconoDocumento,
  IconoFlechaDerecha,
  IconoInspeccion,
  IconoPersona,
  IconoReloj,
  IconoTarda,
} from '@estook/iconos';
import { CaraDe } from '../caras/CaraDe.tsx';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarEsMovil } from '../ganchos/usarEsMovil.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPersonaAbierta } from '../ganchos/usarPersonaAbierta.ts';
import { Brillo, JuntoAlTitulo } from '../piezas/deColor.tsx';
import { LISO_EN_COCINA, deSuColor } from '../piezas/suColor.ts';
import { FichaDePersona } from './FichaDePersona.tsx';
import {
  comoDinero,
  comoSeLeenMinutos,
  type FilaDelResumen,
  type LasIncidencias,
  type ResumenDelEquipo as ElResumen,
} from './contrato.ts';
import { ElegirElPeriodo } from './ElegirElPeriodo.tsx';
import { esUnPeriodo, type PeriodoDelEquipo } from './elPeriodo.ts';
import { FrenteAlContrato } from './FrenteAlContrato.tsx';
import { esteMes } from './ficha/comoSeLee.ts';

/**
 * Equipo · Fichajes (M6½; con las incidencias dentro desde la 0204).
 *
 * «Añadir pestaña resumen, para gerentes o managers (todos), o jefe de cocina si
 * son cocineros, o jefe de sala si son camareros. No hay opción de poder ver horas
 * que han hecho, si se han pasado, etc.»
 *
 * ── Quién ve a quién, y dónde se decide ─────────────────────────────────────
 *
 * **No aquí.** Lo decide la base, con `estook.a_quien_lleva`, en la política de
 * los fichajes: un jefe de cocina que abra esta pantalla recibe las horas de la
 * cocina y ninguna de la sala, porque las de la sala no le llegan. Una pantalla que
 * filtrara lo que le llega sería una pantalla que un día se olvida de filtrar.
 *
 * ── Y lo que se ve de cada uno ──────────────────────────────────────────────
 *
 * Arriba, lo que hay que resolver: cuántas incidencias y de qué tipo. Debajo, las horas de cada uno
 * **frente a su contrato**: eso contesta «¿se ha pasado?» sin hacer cuentas. Sin contrato puesto se
 * dice, porque «no se ha pasado» y «no sé cuánto le toca» son respuestas distintas.
 */
export function ResumenDelEquipo() {
  const persona = usarPersonaAbierta();
  const navegar = useNavigate();
  const esMovil = usarEsMovil();
  // El periodo **por su nombre**, y las fechas las pone el servidor con el reloj
  // del local (regla 10): «esta semana» empieza el lunes del local, no el del
  // navegador. Va en la dirección, y así al volver de Incidencias sigue siendo el mismo.
  const [parametros, ponerParametros] = useSearchParams();
  const pedido = parametros.get('periodo');
  const periodo: PeriodoDelEquipo = esUnPeriodo(pedido) ? pedido : '30';
  function setPeriodo(nuevo: PeriodoDelEquipo) {
    const nuevos = new URLSearchParams(parametros);
    if (nuevo === '30') nuevos.delete('periodo');
    else nuevos.set('periodo', nuevo);
    ponerParametros(nuevos, { replace: true });
  }

  const consulta = usarLectura<ElResumen>('resumen_del_equipo', { periodo });
  const elegir = (
    <JuntoAlTitulo>
      <ElegirElPeriodo periodo={periodo} alElegir={setPeriodo} />
    </JuntoAlTitulo>
  );

  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer las horas">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }
  const datos = consulta.data;
  if (datos === undefined) {
    return (
      <div className="py-e6">
        {elegir}
        <Cargando que="las horas del equipo" forma="lista-cara" lineas={5} />
      </div>
    );
  }

  const sePasan = datos.filas.filter((f) => (f.frenteAlContrato ?? 0) > 60).length;

  const columnas: Columna<FilaDelResumen>[] = [
    {
      clave: 'nombre',
      titulo: 'Persona',
      principal: true,
      celda: (f) => (
        <span className="flex min-w-0 items-center gap-e3">
          <CaraDe nombre={elNombre(f)} personaId={f.personaId} tamano={36} />
          <span className="flex min-w-0 flex-col">
            <span>{elNombre(f)}</span>
            <span className="text-secundario text-texto-tenue">{f.rolNombre}</span>
          </span>
        </span>
      ),
    },
    {
      clave: 'horas',
      titulo: 'Horas',
      numerica: true,
      celda: (f) => (
        <span className="flex flex-col tabular-nums">
          <span>{comoSeLeenMinutos(f.minutos)}</span>
          <span className="text-secundario text-texto-tenue">
            {f.turnos} {f.turnos === 1 ? 'turno' : 'turnos'}
          </span>
        </span>
      ),
    },
    {
      clave: 'contrato',
      titulo: 'Frente al contrato',
      numerica: true,
      celda: (f) => <FrenteAlContrato minutos={f.frenteAlContrato} />,
    },
    {
      // Frente al horario publicado, con el margen del local (0040, 0081). Una raya
      // sin horario publicado: sin hora de entrada no se llega ni tarde ni a tiempo.
      clave: 'retrasos',
      titulo: 'Retrasos',
      numerica: true,
      celda: (f) =>
        (f.retrasos ?? null) === null ? (
          <span className="text-texto-tenue">—</span>
        ) : f.retrasos === 0 ? (
          <span className="tabular-nums">0</span>
        ) : (
          <Etiqueta tono="atencion">{String(f.retrasos)}</Etiqueta>
        ),
    },
    {
      clave: 'revisar',
      titulo: 'A revisar',
      celda: (f) => {
        const cosas = loQueRevisar(f);
        return cosas === null ? (
          <span className="text-texto-tenue">—</span>
        ) : (
          <span className="text-secundario text-atencion">{cosas}</span>
        );
      },
    },
    // El dinero **solo existe si el servidor lo ha mandado**. No se esconde.
    ...(datos.puedeVerCostes
      ? [
          {
            clave: 'coste',
            titulo: 'Coste',
            numerica: true,
            celda: (f: FilaDelResumen) => (
              <span className="tabular-nums">{comoDinero(f.costeCentimos)}</span>
            ),
          } satisfies Columna<FilaDelResumen>,
        ]
      : []),
  ];

  const nadie = (
    <EstadoVacio
      compacto
      dibujo="reloj"
      acento="var(--color-app-equipo)"
      titulo="Nadie ha fichado en este periodo"
      frase="Cuando el equipo fiche, aquí salen sus horas frente a su contrato."
      accion={
        // Si se mira poco tiempo, lo que resuelve es mirar más; si ya son
        // treinta días, lo que falta es fichar, y se ficha en el Resumen.
        <Boton
          tono="secundario"
          onClick={() => {
            if (periodo === '30') void navegar('/equipo/resumen');
            else setPeriodo('30');
          }}
        >
          {periodo === '30' ? 'Ir a fichar' : 'Mirar los últimos 30 días'}
        </Boton>
      }
    />
  );

  return (
    <div className="flex flex-col gap-e4">
      {elegir}
      <IncidenciasSinResolver periodo={periodo} />

      <section
        aria-label={`Del ${fechaCorta(datos.desde)} al ${fechaCorta(datos.hasta)}`}
        className={clases(
          'grid gap-e2 lg:gap-e3',
          datos.puedeVerCostes ? 'grid-cols-3' : 'grid-cols-2',
        )}
      >
        <UnaCifra valor={enHoras(datos.minutosTotales)} que="Horas del equipo" />
        {datos.puedeVerCostes && (
          <UnaCifra valor={enEuros(datos.costeTotalCentimos ?? 0)} que="Lo que cuestan" />
        )}
        <UnaCifra valor={String(sePasan)} que="Por encima de su contrato" />
      </section>

      <Tarjeta
        titulo={`${String(datos.filas.length)} ${datos.filas.length === 1 ? 'persona' : 'personas'}`}
        pegado
      >
        {esMovil && datos.filas.length > 0 ? (
          <ul
            aria-label="Las horas de cada uno"
            className="flex flex-col divide-y divide-borde px-e4"
          >
            {datos.filas.map((f) => (
              <li key={f.personaId}>
                <button
                  type="button"
                  onClick={() => {
                    persona.abrir(f.personaId);
                  }}
                  className="flex w-full items-center gap-e3 py-e3 text-left"
                >
                  <CaraDe nombre={elNombre(f)} personaId={f.personaId} tamano={44} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{elNombre(f)}</b>
                    <small className="block text-secundario tabular-nums text-texto-suave">
                      {comoSeLeenMinutos(f.minutos)}
                    </small>
                  </span>
                  <FrenteAlContrato minutos={f.frenteAlContrato} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Tabla
            titulo="Las horas de cada uno"
            columnas={columnas}
            filas={datos.filas}
            claveDe={(f) => f.personaId}
            alPulsar={(f) => {
              persona.abrir(f.personaId);
            }}
            cuandoNoHay={nadie}
          />
        )}
      </Tarjeta>

      <div className="grid gap-e4 lg:grid-cols-2">
        <RegistroParaLaInspeccion />
        <LasHorasDelMes />
      </div>

      <FichaDePersona personaId={persona.abierta} alCerrar={persona.cerrar} />
    </div>
  );
}

function elNombre(f: FilaDelResumen): string {
  return `${f.nombre} ${f.apellidos ?? ''}`.trim();
}

/** «1 sin cerrar · 2 lejos», o nulo si sus fichajes están bien. */
function loQueRevisar(f: FilaDelResumen): string | null {
  const cosas = [
    f.sinCerrar > 0 ? `${String(f.sinCerrar)} sin cerrar` : null,
    f.fueraDelLocal > 0 ? `${String(f.fueraDelLocal)} lejos` : null,
    f.sinUbicacion > 0 ? `${String(f.sinUbicacion)} sin ubicación` : null,
  ].filter((cosa): cosa is string => cosa !== null);
  return cosas.length === 0 ? null : cosas.join(' · ');
}

/** «993 h»: de diez en adelante, sin los minutos. Los exactos, los de cada persona. */
function enHoras(minutos: number): string {
  return minutos < 600
    ? comoSeLeenMinutos(minutos)
    : `${Math.trunc(minutos / 60).toLocaleString('es-ES')} h`;
}

/** «9.840 €»: sin los céntimos. Los exactos, en la tabla. */
function enEuros(centimos: number): string {
  return comoDinero(centimos - (centimos % 100)).replace(',00', '');
}

function UnaCifra({ valor, que }: { readonly valor: string; readonly que: string }) {
  return (
    <div className="rounded-mayor border border-borde bg-superficie px-[11px] py-e3 [box-shadow:var(--sombra-tarjeta)] sm:px-e4">
      <b className="block whitespace-nowrap text-[1rem] font-extrabold leading-tight tracking-[-0.02em] tabular-nums max-[349px]:text-[0.875rem] sm:text-[1.1875rem] lg:text-[1.375rem]">
        {valor}
      </b>
      <span className="block text-secundario leading-snug text-texto-suave">{que}</span>
    </div>
  );
}

/**
 * Lo primero que se ve: cuántas incidencias hay sin resolver y de qué tipo. Lleva a la lista. Sin
 * ninguna, se dice en verde; y sin horario publicado, que no hay faltas ni retrasos que contar.
 */
function IncidenciasSinResolver({ periodo }: { readonly periodo: PeriodoDelEquipo }) {
  const navegar = useNavigate();
  const lo = usarLectura<LasIncidencias>('las_incidencias', { periodo }).data;
  if (lo === undefined) return null;
  const cuentas = cuantasPorGrupo(
    lo.incidencias.map((i) => ({ tipo: i.tipo, justificada: i.justificacion !== null })),
  );
  const abrir = () => {
    void navegar(
      `/equipo/fichajes?ver=incidencias${periodo === '30' ? '' : `&periodo=${periodo}`}`,
    );
  };

  if (cuentas.todas === 0) {
    return (
      <button
        type="button"
        onClick={abrir}
        className="flex w-full items-center gap-e3 rounded-mayor border border-borde bg-superficie px-e4 py-e3 text-left [box-shadow:var(--sombra-tarjeta)] hover:border-borde-fuerte"
      >
        <IconoBien size={26} aria-hidden className="shrink-0 text-bien" />
        <span className="min-w-0 flex-1">
          <b className="block text-cuerpo font-semibold">Ninguna incidencia sin resolver</b>
          {!lo.hayHorarioPublicado && (
            <small className="block text-secundario text-texto-suave">
              Las faltas y los retrasos se cuentan con el horario publicado.
            </small>
          )}
        </span>
        <IconoFlechaDerecha size={20} aria-hidden className="shrink-0 text-texto-suave" />
      </button>
    );
  }

  const tipos = [
    { cuantas: cuentas.faltas, una: 'falta', varias: 'faltas', icono: IconoPersona },
    { cuantas: cuentas.retrasos, una: 'retraso', varias: 'retrasos', icono: IconoTarda },
    { cuantas: cuentas.fichajes, una: 'fichaje', varias: 'fichajes', icono: IconoReloj },
  ].filter((t) => t.cuantas > 0);
  return (
    <button
      type="button"
      onClick={abrir}
      className={clases(
        'relative flex w-full items-center gap-[14px] overflow-hidden rounded-mayor px-e4 py-[14px] text-left text-white [box-shadow:var(--sombra-baldosa)] hover:brightness-105',
        LISO_EN_COCINA,
      )}
      style={deSuColor('incidencias')}
    >
      <Brillo />
      <span
        aria-hidden
        className="grid size-[50px] shrink-0 place-items-center rounded-[16px] bg-white/20"
      >
        <IconoAtencion size={26} />
      </span>
      <span className="relative min-w-0 flex-1">
        <b className="block text-[1.0625rem] font-bold leading-tight sm:text-[1.125rem]">
          {cuentas.todas === 1
            ? '1 incidencia sin resolver'
            : `${String(cuentas.todas)} incidencias sin resolver`}
        </b>
        <span className="mt-e2 flex flex-wrap gap-[7px]">
          {tipos.map(({ cuantas, una, varias, icono: Icono }) => (
            <span
              key={una}
              className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-redondo bg-black/20 px-[10px] py-[4px] text-secundario font-semibold"
            >
              <Icono size={15} aria-hidden />
              {cuantas} {cuantas === 1 ? una : varias}
            </span>
          ))}
        </span>
      </span>
      <IconoFlechaDerecha size={24} aria-hidden className="relative shrink-0" />
    </button>
  );
}

/** «2026-09»: el mes, para elegirlo. Los tres últimos, que es lo que se pide. */
function losUltimosMeses(): { valor: string; texto: string; desde: string; hasta: string }[] {
  // Solo para ofrecer los meses: qué días entran lo cuenta el servidor.
  const hoy = new Date(Date.now());
  return [0, 1, 2].map((atras) => {
    const primero = new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1);
    const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() - atras + 1, 0);
    const dia = (d: Date) =>
      `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const nombre = primero.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    return {
      valor: dia(primero),
      texto: nombre.charAt(0).toUpperCase() + nombre.slice(1),
      desde: dia(primero),
      hasta: dia(ultimo),
    };
  });
}

/**
 * El registro de jornada para la Inspección (0062, 0068): del mes que se elija, en
 * PDF y en hoja de cálculo, con la huella de la hoja en el PDF. Cada fichaje, sus
 * pausas, desde dónde se hizo y cada corrección con lo de antes. La ley pide guardarlo cuatro años.
 */
function RegistroParaLaInspeccion() {
  const meses = losUltimosMeses();
  const [mes, setMes] = useState(meses[0]?.valor ?? '');
  const elegido = meses.find((m) => m.valor === mes) ?? meses[0];
  if (elegido === undefined) return null;
  const parametros = { desde: elegido.desde, hasta: elegido.hasta };

  return (
    <Tarjeta
      titulo="Registro para la Inspección"
      degradado="historial"
      icono={<IconoInspeccion size={19} />}
    >
      <div className="flex flex-col gap-e3">
        <Selector
          etiqueta="Mes"
          opciones={meses.map((m) => ({ valor: m.valor, texto: m.texto }))}
          value={mes}
          onChange={(e) => {
            setMes(e.currentTarget.value);
          }}
        />
        <div className="flex flex-wrap gap-e3">
          <BotonDelDocumento
            consulta={'registro_de_jornada'}
            parametros={{ ...parametros, formato: 'pdf' }}
            texto="En PDF"
          />
          <BotonDelDocumento
            consulta={'registro_de_jornada'}
            parametros={{ ...parametros, formato: 'hoja' }}
            texto="En hoja de cálculo"
          />
        </div>
      </div>
    </Tarjeta>
  );
}

/** El resumen de horas que se da cada mes con la nómina (0204). */
function LasHorasDelMes() {
  const navegar = useNavigate();
  // Abre el mes que dice: de madrugada el día 1, el servidor propondría el de antes.
  const elMes = elMesPasado(`${esteMes()}-15`);
  const mes = mesEnLetra(elMes).split(' ')[0] ?? '';
  return (
    <Tarjeta titulo="Las horas del mes" degradado="horas" icono={<IconoDocumento size={19} />}>
      <div className="flex flex-col gap-e3">
        <p className="text-secundario text-texto-suave">
          Las de cada persona frente a su contrato, y su resumen en papel para dárselo con la
          nómina.
        </p>
        <Boton
          onClick={() => {
            void navegar(`/equipo/fichajes?ver=horas&mes=${elMes}`);
          }}
        >
          Ver las de {mes}
        </Boton>
      </div>
    </Tarjeta>
  );
}

/** «10 sept»: la fecha del periodo, para leerla (auditoría del 9-oct; antes, «2026-09-10»). */
function fechaCorta(fecha: string): string {
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}
