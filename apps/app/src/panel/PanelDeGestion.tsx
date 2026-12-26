import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { elRepartoDeCien, minutosHasta, plural, type CosaQueMirar } from '@estook/dominio';
import { puedeEditar, puedeVer } from '@estook/permisos';
import { IconoBien, IconoCamara, IconoFlechaDerecha } from '@estook/iconos';
import { clases, inicialesDe } from '@estook/ui';
import { TarjetaDelCentro } from '../centro/Piezas.tsx';
import type { ComprasDeHoy } from '../compras/contrato.ts';
import { comoSeLlamaElDia, laPregunta } from '../cuentas/comoSeDice.ts';
import type { LasCuentas } from '../cuentas/contrato.ts';
import { DondeSeVa } from '../cuentas/DondeSeVa.tsx';
import { ElTotal, LosQueFaltan, type QueTotal } from '../cuentas/ElTotal.tsx';
import { CargandoLasCuentas, NoSeHanLeido } from '../cuentas/Estados.tsx';
import { FotoDelCierre } from '../cuentas/FotoDelCierre.tsx';
import {
  comoSeLeeLaHora,
  type FichajesDeHoy,
  type QuienEstaTrabajando,
} from '../equipo/contrato.ts';
import { usarAlmacenHoy } from '../ganchos/usarAlmacenHoy.ts';
import { usarElTablon } from '../ganchos/usarElTablon.ts';
import {
  seEnsena,
  usarLaPuestaEnMarcha,
  type PasoDeLaPuestaEnMarcha,
} from '../ganchos/usarLaPuestaEnMarcha.ts';
import { usarLasCuentas } from '../ganchos/usarLasCuentas.ts';
import { usarLoDeHoy } from '../ganchos/usarLoDeHoy.ts';
import { usarLoDelPanel } from '../ganchos/usarLoDelPanel.ts';
import { usarQueHacer } from '../ganchos/usarQueHacer.ts';
import { TarjetasDelPanel } from '../pantallas/TarjetasDelPanel.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { EstookEnTuMovil } from '../sinConexion/EstookEnTuMovil.tsx';
import { euros } from './elPanel/piezas.tsx';
import { Tablon } from './Tablon.tsx';
import '../centro/centro.css';
import '../cuentas/cuentas.css';

/** Cuántas cosas se ven antes de «Ver más». */
const COSAS_A_LA_VISTA = 6;
const PERSONAS_A_LA_VISTA = 5;

/**
 * **El Panel del plan de gestión** (0232, láminas 5, 6 y 8), para quien ve las ventas. Responde a otra
 * pregunta que el de siempre: de lo que se vende, cuánto se va, y qué hago hoy. Lo único que pide es el
 * total de ayer.
 */
export function PanelDeGestion({ alEscribir }: { readonly alEscribir: () => void }) {
  const [abre, setAbre] = useState<QueTotal | null>(null);
  const navegar = useNavigate();
  /** «Poner el total del día», desde un aviso o un atajo: se abre en cuanto se sabe qué día falta. */
  const [loPiden, setLoPiden] = useState(false);
  usarQueHacer('total', () => {
    setLoPiden(true);
  });
  const deEstaSemana = usarLasCuentas('semana');
  // El lunes por la mañana esta semana no tiene nada: se enseña la pasada, que es la que se cierra.
  const sinNada = deEstaSemana.data?.diasConTotal === 0;
  const deLaPasada = usarLasCuentas('semana_pasada', sinNada);
  const puesta = usarLaPuestaEnMarcha();

  const cuentas = deEstaSemana.data;
  if (cuentas === undefined) {
    return (
      <div className="cc ct" data-recorrido="panel">
        {deEstaSemana.isError ? (
          <>
            <NoSeHanLeido
              alReintentar={() => {
                void deEstaSemana.refetch();
              }}
            />
            <LoDeHoyYElEquipo alEscribir={alEscribir} />
          </>
        ) : (
          <CargandoLasCuentas />
        )}
      </div>
    );
  }

  const laQueSeEnsena = sinNada ? deLaPasada.data : cuentas;
  const empezando = seEnsena(puesta.data);
  const faltaElPrimero =
    empezando && puesta.data?.pasos.some((p) => p.paso === 'total' && !p.hecho) === true;
  const ayer = cuentas.ultimos[1]?.fecha ?? cuentas.hoy;

  return (
    <div className="cc ct" data-recorrido="panel">
      {!faltaElPrimero && (
        <LoDeAyer
          cuentas={cuentas}
          alAbrir={setAbre}
          alMarcar={() => {
            void navegar('/cuentas/resumen');
          }}
        />
      )}
      {empezando && (
        <ParaEmpezar
          alPonerElTotal={() => {
            setAbre({ fecha: ayer });
          }}
        />
      )}
      {laQueSeEnsena !== undefined && laQueSeEnsena.diasConTotal > 0 && (
        <DondeSeVa
          cuentas={laQueSeEnsena}
          derecha={
            <button
              type="button"
              className="ir"
              onClick={() => {
                void navegar('/cuentas/resumen');
              }}
            >
              Ver las cuentas
              <IconoFlechaDerecha size={16} />
            </button>
          }
        />
      )}
      <LoDeHoyYElEquipo alEscribir={alEscribir} />
      <ElTotal
        abre={
          abre ?? (loPiden && cuentas.puedePoner ? { fecha: cuentas.faltan.at(-1) ?? ayer } : null)
        }
        cuentas={cuentas}
        alCerrar={() => {
          setAbre(null);
          setLoPiden(false);
        }}
      />
    </div>
  );
}

// ── La pregunta de cada mañana ────────────────────────────────────────────────────

function LoDeAyer({
  cuentas,
  alAbrir,
  alMarcar,
}: {
  readonly cuentas: LasCuentas;
  readonly alAbrir: (que: QueTotal) => void;
  readonly alMarcar: () => void;
}) {
  const { faltan, puedePoner } = cuentas;
  if (puedePoner && faltan.length > 1)
    return <LosQueFaltan cuentas={cuentas} alMarcar={alMarcar} />;
  const falta = faltan[0];
  if (puedePoner && falta !== undefined) {
    return (
      <section className="cc-tarjeta ct-pregunta" aria-label="El total del día">
        <div>
          <h2>{laPregunta(falta, cuentas.hoy)}</h2>
          <p className="hidden sm:block">
            Con el total, Estook te dice cuánto se fue en género y en personal.
          </p>
        </div>
        <div className="botones">
          <button
            type="button"
            className="cc-boton"
            onClick={() => {
              alAbrir({ fecha: falta });
            }}
          >
            Escribirlo
          </button>
          <FotoDelCierre
            className="cc-boton principal"
            alElegir={(foto) => {
              alAbrir({ fecha: falta, foto });
            }}
          >
            <IconoCamara size={18} />
            Foto del cierre
          </FotoDelCierre>
        </div>
      </section>
    );
  }
  const suyo = cuentas.ultimos[1];
  if (suyo?.como !== 'con_total') return null;
  const seVa = elRepartoDeCien({
    genero: suyo.genero?.porciento ?? null,
    personal: suyo.personal?.porciento ?? null,
  });
  const partes = [
    seVa.genero === null || suyo.genero?.importe === 0 ? null : `Género, ${String(seVa.genero)} %.`,
    seVa.personal === null || suyo.personal?.importe === 0
      ? null
      : `Personal, ${String(seVa.personal)} %.`,
  ].filter((p) => p !== null);
  return (
    <div className="ct-puesto" role="status">
      <IconoBien size={20} />
      <p>
        <b>
          {comoSeLlamaElDia(suyo.fecha, cuentas.hoy)}: {euros(suyo.vendido ?? 0)}
        </b>
        {partes.length === 0 ? 'Vendido, sin IVA.' : partes.join(' ')}
      </p>
    </div>
  );
}

// ── Para empezar ──────────────────────────────────────────────────────────────────

const LOS_PASOS: Readonly<
  Partial<
    Record<
      PasoDeLaPuestaEnMarcha,
      {
        readonly que: string;
        readonly paraQue: string;
        readonly tarda: string;
        readonly boton: string;
        readonly ir: string | null;
      }
    >
  >
> = {
  albaran: {
    que: 'Haz una foto a un albarán',
    paraQue: 'Fogón saca los productos y sus precios.',
    tarda: '2 min',
    boton: 'Foto',
    ir: '/almacen/compras/pedidos?registrar=foto',
  },
  platos: {
    que: 'Escribe los 5 platos que más vendes',
    paraQue: 'Verás lo que deja cada uno.',
    tarda: '5 min',
    boton: 'Empezar',
    ir: '/carta/carta/por-secciones?hacer=nuevo',
  },
  equipo: {
    que: 'Invita a tu equipo',
    paraQue: 'Para los turnos y los fichajes.',
    tarda: '1 min',
    boton: 'Empezar',
    ir: '/equipo/personas/con-acceso?hacer=invitar',
  },
  total: {
    que: 'Pon el total de ayer',
    paraQue: 'Y cada día sabrás cuánto se va.',
    tarda: '10 s',
    boton: 'Empezar',
    ir: null,
  },
};

/** El primer día (lámina 8): cuatro cosas que hacer, y la primera ya enseña algo. Lo hecho se va de la lista. */
function ParaEmpezar({ alPonerElTotal }: { readonly alPonerElTotal: () => void }) {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const cache = useQueryClient();
  const puesta = usarLaPuestaEnMarcha();
  const apagar = useMutation({
    mutationFn: async () => {
      const respuesta = await cliente.ejecutar('ocultar_el_recordatorio_del_alta', {});
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['la_puesta_en_marcha'] });
      await cache.invalidateQueries({ queryKey: ['el_alta'] });
    },
  });
  const pasos = puesta.data?.pasos ?? [];
  const quedan = pasos.filter((p) => !p.hecho);
  const sinEmpezar = quedan.length === pasos.length;

  return (
    <section className="cc-tarjeta ct-empezar" aria-label="Para empezar">
      <header>
        <div className="min-w-0">
          <h2>Para empezar</h2>
          <p>
            {sinEmpezar
              ? 'En el orden que quieras. Con el primero ya ves algo útil.'
              : quedan.length === 1
                ? 'Te queda uno.'
                : `Te quedan ${String(quedan.length)}.`}
          </p>
        </div>
        {!sinEmpezar && (
          <button
            type="button"
            className="ocultar"
            disabled={apagar.isPending}
            onClick={() => {
              apagar.mutate();
            }}
          >
            No mostrar más
          </button>
        )}
      </header>
      <ul>
        {quedan.map(({ paso }, i) => {
          const como = LOS_PASOS[paso];
          if (como === undefined) return null;
          return (
            <li key={paso} className="cc-fila">
              <span className="cuerpo">
                <span className="que">{como.que}</span>
                <span className="porque">{como.paraQue}</span>
              </span>
              <span className="tarda">{como.tarda}</span>
              <button
                type="button"
                aria-label={`${como.boton}: ${como.que}`}
                className={clases('cc-boton chico', i === 0 && 'principal')}
                onClick={() => {
                  if (como.ir === null) alPonerElTotal();
                  else void navegar(como.ir);
                }}
              >
                {como.boton}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ── Qué mirar hoy, el equipo y lo que llega ───────────────────────────────────────

function LoDeHoyYElEquipo({ alEscribir }: { readonly alEscribir: () => void }) {
  const { permisos } = usarSesion();
  const notas = usarElTablon().data?.notas ?? [];
  return (
    <div className="ct-columnas">
      <div className="empty:hidden">
        <QueMirarHoy />
        <TarjetasDelPanel />
        <EstookEnTuMovil />
      </div>
      <div className="empty:hidden">
        {puedeVer(permisos, 'app.equipo') && <ElEquipoHoy />}
        {puedeEditar(permisos, 'accion.enviar_pedidos') && <LlegaHoy />}
        {notas.length > 0 && <Tablon alEscribir={alEscribir} />}
      </div>
    </div>
  );
}

interface UnaCosa {
  readonly id: string;
  readonly titulo: string;
  readonly detalle: string | null;
  readonly boton: string | null;
  readonly ir: string | null;
}

/** Lo que cambia lo que se gana y lo del día, en una lista: primero lo que ya ha pasado y no se hizo. */
function QueMirarHoy() {
  const navegar = useNavigate();
  const [todas, setTodas] = useState(false);
  const loQueCambia = usarLoDelPanel<{ readonly cosas: readonly CosaQueMirar[] }>('que_mirar_hoy');
  const loDelDia = usarLoDeHoy();
  const sinPrecio = usarAlmacenHoy().data?.sinPrecio ?? [];
  if (loQueCambia.data === undefined && loDelDia.data === undefined) return null;

  const delDia = (loDelDia.data?.cosas ?? [])
    // Lo que llega tiene su tarjeta al lado.
    .filter((c) => !c.id.startsWith('llega-hoy:'))
    .map((c) => ({
      id: c.id,
      titulo: c.titulo,
      detalle: c.detalle,
      boton: c.accion?.texto ?? null,
      ir: c.accion?.ir ?? null,
      yaPaso: c.escalon === 1,
    }));
  const primero = sinPrecio[0];
  const cosas: readonly UnaCosa[] = [
    ...delDia.filter((c) => c.yaPaso),
    ...(loQueCambia.data?.cosas ?? []),
    ...delDia.filter((c) => !c.yaPaso),
    ...(primero === undefined
      ? []
      : [
          {
            id: 'sin-precio',
            titulo: `${plural(sinPrecio.length, 'producto', 'productos')} sin precio`,
            detalle: `${sinPrecio
              .slice(0, 3)
              .map((p) => p.nombre)
              .join(', ')}${sinPrecio.length > 3 ? ` y ${String(sinPrecio.length - 3)} más` : ''}.`,
            boton: 'Ponerlo',
            ir: '/almacen/productos/sin-precio',
          },
        ]),
  ];
  if (cosas.length === 0) return null;
  const aLaVista = todas ? cosas : cosas.slice(0, COSAS_A_LA_VISTA);

  return (
    <TarjetaDelCentro titulo="Qué mirar hoy">
      <ul>
        {aLaVista.map((c) => {
          const texto = (
            <span className="cuerpo">
              <span className="que">{c.titulo}</span>
              {c.detalle !== null && <span className="porque">{c.detalle}</span>}
            </span>
          );
          const { ir } = c;
          if (ir === null) {
            return (
              <li key={c.id} className="cc-fila">
                {texto}
              </li>
            );
          }
          return (
            <li key={c.id}>
              {/* En el móvil, la fila entera es el botón; con sitio, el suyo dice qué hace. */}
              <button
                type="button"
                className="cc-fila"
                onClick={() => {
                  void navegar(ir);
                }}
              >
                {texto}
                <span className="cc-boton chico solo-con-sitio">{c.boton}</span>
                <IconoFlechaDerecha size={18} className="solo-en-el-movil" />
              </button>
            </li>
          );
        })}
      </ul>
      {cosas.length > aLaVista.length && (
        <button
          type="button"
          className="cc-fila ct-ver-mas"
          onClick={() => {
            setTodas(true);
          }}
        >
          Ver otras {cosas.length - aLaVista.length}
        </button>
      )}
    </TarjetaDelCentro>
  );
}

function ElEquipoHoy() {
  const navegar = useNavigate();
  const datos = usarLoDelPanel<FichajesDeHoy>('fichajes_de_hoy').data;
  if (datos === undefined) return null;
  const deHoy = datos.gente.filter(
    (p) => p.dentro || p.minutosDeHoy > 0 || p.entraHoyALas !== null,
  );
  if (deHoy.length === 0) return null;
  const orden = [...deHoy].sort((a, b) =>
    cuandoEntra(a, datos).localeCompare(cuandoEntra(b, datos)),
  );
  const quedan = orden.length - PERSONAS_A_LA_VISTA;
  return (
    <TarjetaDelCentro
      titulo="El equipo, hoy"
      derecha={<span className="ct-cuantos">{plural(orden.length, 'persona', 'personas')}</span>}
    >
      <ul>
        {orden.slice(0, PERSONAS_A_LA_VISTA).map((p) => {
          const como = comoVa(p, datos);
          return (
            <li key={p.personaId}>
              <button
                type="button"
                className="cc-fila ct-persona"
                onClick={() => {
                  void navegar('/equipo/fichajes');
                }}
              >
                <span className="ct-cara" aria-hidden>
                  {p.foto == null ? inicialesDe(p.nombre) : <img src={p.foto} alt="" />}
                </span>
                <span className="cuerpo truncate">
                  <b>{p.nombre}</b> <span className="suave">· {p.rolNombre}</span>
                </span>
                <span className={clases('cuando', como.falta && 'atencion')}>{como.texto}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {quedan > 0 && (
        <button
          type="button"
          className="cc-fila ct-ver-mas"
          onClick={() => {
            void navegar('/equipo/fichajes');
          }}
        >
          Ver {quedan === 1 ? 'a la otra' : `a las otras ${String(quedan)}`}
        </button>
      )}
    </TarjetaDelCentro>
  );
}

const laHoraDe = (iso: string | null) => (iso === null ? null : comoSeLeeLaHora(iso));

const cuandoEntra = (p: QuienEstaTrabajando, datos: FichajesDeHoy): string =>
  laHoraDe(p.desde) ?? p.entraHoyALas ?? datos.horaDelLocal;

function comoVa(
  p: QuienEstaTrabajando,
  datos: FichajesDeHoy,
): { readonly texto: string; readonly falta: boolean } {
  if (p.dentro) {
    return {
      texto:
        p.enPausa === true ? 'En su pausa' : `Ha entrado a las ${laHoraDe(p.desde) ?? ''}`.trim(),
      falta: false,
    };
  }
  if (p.minutosDeHoy > 0) return { texto: 'Ya ha salido', falta: false };
  const entra = p.entraHoyALas ?? '';
  return minutosHasta(datos.horaDelLocal, entra) < 0
    ? { texto: `Entraba a las ${entra}`, falta: true }
    : { texto: `Entra a las ${entra}`, falta: false };
}

function LlegaHoy() {
  const navegar = useNavigate();
  const { permisos } = usarSesion();
  const datos = usarLoDelPanel<ComprasDeHoy>('compras_de_hoy').data;
  const llegan = (datos?.llegan ?? []).filter((p) => p.llegaEl === datos?.hoy);
  if (llegan.length === 0) return null;
  const puedeRecibir = puedeEditar(permisos, 'dato.precio_de_compra');
  return (
    <TarjetaDelCentro titulo="Llega hoy">
      <ul>
        {llegan.map((p) => (
          <li key={p.pedidoId} className="cc-fila">
            <span className="cuerpo">
              <span className="que">{p.proveedor}</span>
              <span className="porque">
                {[
                  plural(p.lineas, 'producto', 'productos'),
                  p.importeCentimos === undefined ? null : euros(p.importeCentimos),
                ]
                  .filter((t) => t !== null)
                  .join(' · ')}
              </span>
            </span>
            <button
              type="button"
              className="cc-boton chico"
              aria-label={`${puedeRecibir ? 'Recibir' : 'Ver'} el pedido de ${p.proveedor}`}
              onClick={() => {
                void navegar(
                  `/almacen/compras/pedidos?pedido=${p.pedidoId}${puedeRecibir ? '&recibir=1' : ''}`,
                );
              }}
            >
              {puedeRecibir ? 'Recibir' : 'Ver'}
            </button>
          </li>
        ))}
      </ul>
    </TarjetaDelCentro>
  );
}
