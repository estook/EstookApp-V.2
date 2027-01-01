import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TOPE_DE_RECOMENDADOS, centimos } from '@estook/dominio';
import { useQueryClient } from '@tanstack/react-query';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  CampoMoneda,
  CAJA,
  Cargando,
  Envoltorio,
  ErrorEnCristiano,
  Etiqueta,
  Interruptor,
  PanelLateral,
  Selector,
  clases,
  esUnaBebida,
  usarDeshacer,
} from '@estook/ui';
import {
  IconoBorrar,
  IconoDesvincular,
  IconoEscandallos,
  IconoEstrella,
  IconoPicante,
  IconoVincular,
} from '@estook/iconos';
import { puedeEditar, puedeVer } from '@estook/permisos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { comoDinero } from '../almacen/contrato.ts';
import { FotoQueSePone } from '../fotos/FotoQueSePone.tsx';
import {
  canalesDeLaFicha,
  comoSeLeeElCuando,
  comoSigueAgotado,
  queCambio,
  type CanalDeVenta,
  type ElPlato,
  type MiCarta,
} from './contrato.ts';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import { usarRefrescarLasFichas } from '../ganchos/usarRefrescarLasFichas.ts';
import { ElegirAlergenos, LosAlergenos } from '../escandallos/Alergenos.tsx';
import { VincularAlAlmacen } from '../escandallos/VincularAlAlmacen.tsx';
import { losAlergenosDe } from './contrato.ts';
import { ParaHaciendaDelPlato } from './ParaHacienda.tsx';
import { loQueDiceElPrecioDelCanal } from './elPrecioEnElCanal.ts';

/**
 * La ficha de un plato en la Carta (M9 · 1, decisión 0086).
 *
 * Lo que se vende y a cuánto: su foto, su nombre, su sección y su descripción; **su
 * precio de sala**. El de Uber Eats se pone en Carta online, que es el mismo dato (0199);
 * el de Glovo, aquí hasta que tenga allí su pestaña, con lo que se lleva y lo que te queda.
 *
 * Y **el historial**, plegado: quién cambió qué precio y cuándo (Richi, 15-oct). Sale
 * de la auditoría, que ya guardaba el antes y el después.
 */
export function FichaDelPlato({
  platoId,
  carta,
  alCerrar,
}: {
  readonly platoId: string;
  readonly carta: MiCarta;
  readonly alCerrar: () => void;
}) {
  const consulta = usarLectura<ElPlato>('un_plato', { plato_id: platoId });
  const datos = consulta.data;
  // Aquí y no dentro: al guardar, la ficha se monta otra vez con la versión nueva, y
  // el «Guardado» se perdía con ella (lo vio la prueba a mano, 15-oct).
  const [hecho, setHecho] = useState<string | null>(null);
  const [conHistorial, setConHistorial] = useState(false);

  if (datos === undefined) {
    return (
      <PanelLateral abierta alCerrar={alCerrar} titulo="Plato">
        {consulta.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir este plato">
            Puede que sea de otro local.
          </Aviso>
        ) : (
          <Cargando que="el plato" lineas={4} />
        )}
      </PanelLateral>
    );
  }

  return (
    <PanelLateral abierta alCerrar={alCerrar} titulo={datos.plato.nombre}>
      {datos.plato.activo && <ElAgotado plato={datos.plato} />}
      {datos.plato.activo && <ElRecomendado plato={datos.plato} />}
      {datos.plato.enLaCarta === false && (
        <SoloDelMenu platoId={datos.plato.id} puede={datos.puedeEditar} />
      )}
      {datos.puedeEditar ? (
        <ParaEditar
          key={datos.plato.version}
          datos={datos}
          carta={carta}
          alCerrar={alCerrar}
          hecho={hecho}
          alHacer={setHecho}
          conHistorial={conHistorial}
          alVerHistorial={setConHistorial}
        />
      ) : (
        <ParaMirar datos={datos} carta={carta} />
      )}
    </PanelLateral>
  );
}

/**
 * El plato que nació en un menú (M10 · 2, 0104): no sale en la carta. Se dice, y se puede
 * poner también en ella, «por si un día se queda».
 */
function SoloDelMenu({ platoId, puede }: { readonly platoId: string; readonly puede: boolean }) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const [poniendo, setPoniendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function ponerlo() {
    setPoniendo(true);
    setError(null);
    const respuesta = await cliente.ejecutar('poner_en_la_carta', { plato_id: platoId });
    setPoniendo(false);
    if (!respuesta.ok) setError(respuesta.error);
    await refrescar();
  }

  return (
    <Aviso tono="info" titulo="Solo del menú: no sale en la carta">
      {error !== null && <ErrorEnCristiano error={error} />}
      {puede && (
        <Boton tono="secundario" tamano="s" cargando={poniendo} onClick={() => void ponerlo()}>
          Ponerlo también en la carta
        </Boton>
      )}
    </Aviso>
  );
}

/**
 * **Recomendar para venta** (0120; Richi, 21-nov): lo que la casa recomienda sale en
 * «Recomendados» del TPV, para que el camarero lo ofrezca, y en «Para recomendar» del Panel de la
 * sala. Es lo mismo que el interruptor de Ajustes del TPV › Productos. Como mucho ocho: al llegar,
 * el servidor dice cuáles hay para quitar uno. Lo marca quien edita la Carta.
 */
function ElRecomendado({ plato }: { readonly plato: ElPlato['plato'] }) {
  const { cliente, permisos } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const cache = useQueryClient();
  const [puesto, setPuesto] = useState(plato.recomendado === true);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  if (!puedeEditar(permisos, 'app.carta')) {
    return plato.recomendado === true ? (
      <p className="mb-e4 flex items-center gap-e2 text-secundario font-semibold text-texto-suave">
        <IconoEstrella size={16} className="text-seccion-amarillo" />
        Recomendado por la casa
      </p>
    ) : null;
  }
  return (
    <div className="mb-e4 flex flex-col gap-e2">
      <Interruptor
        etiqueta="Recomendar para venta"
        ayuda={`Sale en «Recomendados» del TPV y en el Panel de la sala, sin lo agotado. Como mucho ${String(TOPE_DE_RECOMENDADOS)}.`}
        puesto={puesto}
        alCambiar={(si) => {
          setPuesto(si);
          setError(null);
          void cliente
            .ejecutar('recomendar_plato', { plato_id: plato.id, recomendado: si })
            .then(async (respuesta) => {
              if (!respuesta.ok) {
                setPuesto(!si);
                setError(respuesta.error);
                return;
              }
              await Promise.all([
                refrescar(),
                cache.invalidateQueries({ queryKey: ['los_recomendados'] }),
              ]);
            });
        }}
      />
      {error !== null && <ErrorEnCristiano error={error} />}
    </div>
  );
}

/**
 * Agotado o no (M10 · 1, 0102), arriba del todo: es lo primero que se busca en servicio.
 * Lo marcan sala y cocina; quien no puede, solo lo ve.
 */
function ElAgotado({ plato }: { readonly plato: ElPlato['plato'] }) {
  const { cliente, permisos } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const { sePuedeDeshacer } = usarDeshacer();
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [recordatorio, setRecordatorio] = useState<string | null>(null);
  const puede = puedeEditar(permisos, 'accion.marcar_agotado');

  async function quitar() {
    const respuesta = await cliente.ejecutar('quitar_agotado', { plato_id: plato.id });
    if (!respuesta.ok) setError(respuesta.error);
    await refrescar();
  }

  async function agotar(hasta: 'jornada' | 'sin_fecha') {
    setTrabajando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ recordatorio: string }>('marcar_agotado', {
      plato_id: plato.id,
      hasta,
    });
    setTrabajando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    sePuedeDeshacer({
      que: `${plato.nombre}, agotado`,
      deshacer: quitar,
    });
    setRecordatorio(respuesta.datos.recordatorio);
  }

  if (plato.agotado === null && !puede) return null;
  return (
    <div className="mb-e4 flex flex-col gap-e2">
      {error !== null && <ErrorEnCristiano error={error} />}
      {plato.agotado !== null ? (
        <div className="flex flex-wrap items-center gap-e2">
          <Etiqueta tono="mal">Agotado</Etiqueta>
          <span className="min-w-0 flex-1 text-secundario text-texto-suave">
            {comoSigueAgotado(plato.agotado)}
          </span>
          {puede && (
            <Boton
              tono="secundario"
              tamano="s"
              onClick={() => {
                void quitar();
              }}
            >
              Ya hay
            </Boton>
          )}
          {recordatorio !== null && (
            <p className="w-full text-secundario text-atencion">{recordatorio}</p>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-e2">
          <Boton
            tono="peligro"
            tamano="s"
            cargando={trabajando}
            textoCargando="Marcando"
            onClick={() => {
              void agotar('jornada');
            }}
          >
            Agotado hasta mañana
          </Boton>
          <Boton
            tono="texto"
            tamano="s"
            disabled={trabajando}
            onClick={() => {
              void agotar('sin_fecha');
            }}
          >
            Sin fecha
          </Boton>
        </div>
      )}
    </div>
  );
}

function nombreDeLaSeccion(carta: MiCarta) {
  return (id: string | null) =>
    id === null
      ? 'Sin sección'
      : (carta.secciones.find((s) => s.id === id)?.nombre ?? 'Sin sección');
}

// ── Para quien la edita ──────────────────────────────────────────────────────

function ParaEditar({
  datos,
  carta,
  alCerrar,
  hecho,
  alHacer: setHecho,
  conHistorial,
  alVerHistorial,
}: {
  readonly datos: ElPlato;
  readonly carta: MiCarta;
  readonly alCerrar: () => void;
  /** Lo último que se hizo, en una palabra: vive arriba, que esta se vuelve a montar. */
  readonly hecho: string | null;
  readonly alHacer: (frase: string | null) => void;
  /** Si el historial está desplegado: también arriba, por lo mismo. */
  readonly conHistorial: boolean;
  readonly alVerHistorial: (abierto: boolean) => void;
}) {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const refrescar = usarRefrescarLaCarta();
  const plato = datos.plato;
  const conPrecio = canalesDeLaFicha(carta.canales);
  const conUber = carta.canales.some((c) => c.canal === 'uber_eats' && c.activo);

  const [nombre, setNombre] = useState(plato.nombre);
  const [seccion, setSeccion] = useState(plato.seccionId ?? '');
  const [descripcion, setDescripcion] = useState(plato.descripcion ?? '');
  const [precio, setPrecio] = useState<number | null>(plato.precioCentimos);
  const [precios, setPrecios] = useState<Partial<Record<CanalDeVenta, number | null>>>(
    plato.precios,
  );
  // Lo que la carta le dice al cliente (0087).
  const [unidades, setUnidades] = useState(
    plato.unidadesPorRacion === null ? '' : String(plato.unidadesPorRacion),
  );
  const [alergenos, setAlergenos] = useState<readonly string[]>(plato.alergenos);
  const [sinAlergenos, setSinAlergenos] = useState(plato.sinAlergenos === true);
  const [picante, setPicante] = useState(plato.picante);
  const [distintivos, setDistintivos] = useState<readonly string[]>(plato.distintivos);
  // Desde Pedidos online se viene a poner los alérgenos: la lista sale abierta, y a la vista (0275).
  const [parametros] = useSearchParams();
  const aLosAlergenos = parametros.get('ver') === 'alergenos';
  const susAlergenos = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (aLosAlergenos) susAlergenos.current?.scrollIntoView({ block: 'start' });
  }, [aLosAlergenos]);
  const [vinculando, setVinculando] = useState(false);
  const { permisos } = usarSesion();
  const refrescarLasFichas = usarRefrescarLasFichas();
  const puedeVincular =
    puedeEditar(permisos, 'app.escandallos') && puedeVer(permisos, 'app.almacen');
  const unidadesLeidas = unidades.trim() === '' ? null : Number.parseInt(unidades, 10);
  const unidadesMal =
    unidadesLeidas !== null &&
    (!Number.isInteger(unidadesLeidas) || unidadesLeidas < 1 || unidadesLeidas > 99);
  const mismaLista = (a: readonly string[], b: readonly string[]) =>
    [...a].sort().join(',') === [...b].sort().join(',');
  const [trabajando, setTrabajando] = useState<'guardando' | 'archivando' | 'borrando' | null>(
    null,
  );
  /** Preguntando «¿Borrarlo para siempre?» antes de borrar (Richi, 19-oct). */
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const preciosCambiados = Object.fromEntries(
    conPrecio
      .map((c) => [c.canal, precios[c.canal] ?? null] as const)
      .filter(([canal, valor]) => (plato.precios[canal] ?? null) !== valor),
  );
  const hayCambios =
    nombre.trim() !== plato.nombre ||
    seccion !== (plato.seccionId ?? '') ||
    descripcion.trim() !== (plato.descripcion ?? '') ||
    precio !== plato.precioCentimos ||
    Object.keys(preciosCambiados).length > 0 ||
    unidadesLeidas !== plato.unidadesPorRacion ||
    !mismaLista(alergenos, plato.alergenos) ||
    sinAlergenos !== (plato.sinAlergenos === true) ||
    picante !== plato.picante ||
    !mismaLista(distintivos, plato.distintivos);

  async function guardar() {
    setTrabajando('guardando');
    setError(null);
    setHecho(null);
    const respuesta = await cliente.ejecutar('cambiar_plato', {
      plato_id: plato.id,
      version: plato.version,
      ...(nombre.trim() === plato.nombre ? {} : { nombre: nombre.trim() }),
      ...(seccion === (plato.seccionId ?? '')
        ? {}
        : { seccion_id: seccion === '' ? null : seccion }),
      ...(descripcion.trim() === (plato.descripcion ?? '')
        ? {}
        : { descripcion: descripcion.trim() === '' ? null : descripcion.trim() }),
      ...(precio === plato.precioCentimos ? {} : { precio_centimos: precio }),
      ...(Object.keys(preciosCambiados).length === 0 ? {} : { precios: preciosCambiados }),
      ...(unidadesLeidas === plato.unidadesPorRacion
        ? {}
        : { unidades_por_racion: unidadesLeidas }),
      ...(mismaLista(alergenos, plato.alergenos) ? {} : { alergenos }),
      ...(sinAlergenos === (plato.sinAlergenos === true) ? {} : { sin_alergenos: sinAlergenos }),
      ...(picante === plato.picante ? {} : { picante }),
      ...(mismaLista(distintivos, plato.distintivos) ? {} : { distintivos }),
    });
    setTrabajando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    // Primero lo nuevo y luego «Guardado»: al revés, se tocaba el historial mientras la
    // ficha se montaba otra vez, y el toque se perdía (una repetida del 19-oct).
    await refrescar();
    setHecho('Guardado');
  }

  async function archivarORecuperar() {
    setTrabajando('archivando');
    const respuesta = await cliente.ejecutar(plato.activo ? 'archivar_plato' : 'recuperar_plato', {
      plato_id: plato.id,
    });
    setTrabajando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await refrescar();
    if (plato.activo) alCerrar();
  }

  async function borrar() {
    setTrabajando('borrando');
    const respuesta = await cliente.ejecutar('borrar_plato', { plato_id: plato.id });
    setTrabajando(null);
    if (!respuesta.ok) {
      setBorrando(false);
      setError(respuesta.error);
      return;
    }
    await refrescar();
    alCerrar();
  }

  return (
    <div className="flex flex-col gap-e4 pt-e3">
      {!plato.activo && (
        <Aviso tono="info" titulo="Archivado">
          No sale en la carta. Recupéralo y vuelve con todo lo que tenía.
        </Aviso>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}
      {hecho !== null && error === null && (
        <p aria-live="polite" className="text-secundario font-semibold text-bien">
          {hecho}
        </p>
      )}

      <div className="flex items-start gap-e3">
        <FotoQueSePone
          nombre={plato.nombre}
          categoria={null}
          foto={plato.foto}
          miniatura={plato.miniatura}
          puedeTocar
          poner={(reducida) =>
            cliente.ejecutar('poner_foto_de_plato', { plato_id: plato.id, ...reducida })
          }
          quitar={() => cliente.ejecutar('quitar_foto_de_plato', { plato_id: plato.id })}
          {...(plato.fotoDelAlmacen === true
            ? { prestada: 'Es la foto del producto del almacén. Si le pones una, sale la tuya.' }
            : {})}
          nuestras={{
            esBebida: esUnaBebida(plato),
            delAlmacen: plato.vinculadoA?.nombre ?? null,
            vendeEnUber: conUber,
          }}
          alHecho={async (frase) => {
            setHecho(frase);
            await refrescar();
          }}
          alFallar={setError}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-e3">
          <Campo
            etiqueta="Nombre"
            value={nombre}
            maxLength={120}
            onChange={(evento) => {
              setNombre(evento.target.value);
            }}
          />
          <Selector
            etiqueta="Sección"
            opciones={[
              { valor: '', texto: 'Sin sección' },
              ...carta.secciones.map((s) => ({ valor: s.id, texto: s.nombre })),
            ]}
            value={seccion}
            onChange={(evento) => {
              setSeccion(evento.target.value);
            }}
          />
        </div>
      </div>

      {(hecho === 'Foto puesta' || hecho === 'Foto cambiada') && plato.miniatura !== null && (
        <AsiLaVeTuCliente
          nombre={plato.nombre}
          miniatura={plato.miniatura}
          precio={plato.precioCentimos}
        />
      )}

      <Envoltorio id={`descripcion-${plato.id}`} etiqueta="Descripción">
        <textarea
          id={`descripcion-${plato.id}`}
          value={descripcion}
          maxLength={500}
          rows={2}
          onChange={(evento) => {
            setDescripcion(evento.target.value);
          }}
          className={`${CAJA} min-h-[4.5rem] py-e2`}
        />
      </Envoltorio>

      <section aria-label="Precios" className="flex flex-col gap-e3">
        <h3 className="text-secundario font-semibold text-texto-suave">Precios, con IVA</h3>
        <CampoMoneda
          etiqueta="Sala"
          valor={precio === null ? null : centimos(precio)}
          alCambiar={(valor) => {
            setPrecio(valor === null ? null : Number(valor));
          }}
        />
        {conPrecio.map((canal) => {
          const suyo = precios[canal.canal] ?? null;
          const ayuda = loQueDiceElPrecioDelCanal({
            canal,
            precioDeSala: precio,
            precioPropio: suyo,
          });
          return (
            <CampoMoneda
              key={canal.canal}
              etiqueta={canal.nombre}
              valor={suyo === null ? null : centimos(suyo)}
              alCambiar={(valor) => {
                setPrecios((antes) => ({
                  ...antes,
                  [canal.canal]: valor === null ? null : Number(valor),
                }));
              }}
              {...(ayuda === undefined ? {} : { ayuda })}
            />
          );
        })}
        {/* Canales se fue a Estook TPV (0190, la parte 2): una plataforma se activa al conectarla. */}
        {conUber ? (
          <button
            type="button"
            onClick={() => {
              void navegar('/carta/carta-online?en=uber');
            }}
            className="min-h-toque self-start text-secundario font-semibold text-naranja underline-offset-2 hover:underline"
          >
            El precio en Uber Eats, en Carta online
          </button>
        ) : conPrecio.length === 0 ? (
          <p className="text-secundario text-texto-suave">
            Uber Eats y Glovo se conectan en Ajustes › Ventas y canales.
          </p>
        ) : null}
      </section>

      {/* Qué es para Hacienda (0185): decide el IVA de lo que se vende para llevar. */}
      <ParaHaciendaDelPlato
        plato={plato}
        tipos={carta.tiposParaHacienda}
        puedeCambiar={plato.activo}
        alHecho={setHecho}
      />

      {(puedeVincular || puedeVer(permisos, 'app.escandallos')) && (
        <ElVinculo
          plato={plato}
          puedeVincular={puedeVincular}
          puedeVerLaFicha={puedeVer(permisos, 'app.escandallos')}
          alVincular={() => {
            setVinculando(true);
          }}
          alQuitar={async () => {
            const respuesta = await cliente.ejecutar('vincular_plato', {
              plato_id: plato.id,
              producto_id: null,
            });
            if (!respuesta.ok) {
              setError(respuesta.error);
              return;
            }
            setHecho('Desvinculado');
            await refrescarLasFichas();
          }}
          alVerLaFicha={() => {
            void navegar(`/escandallos/escandallos/carta?ficha=plato.${plato.id}`);
          }}
        />
      )}

      <details
        ref={susAlergenos}
        open={
          aLosAlergenos ||
          plato.alergenos.length > 0 ||
          plato.sinAlergenos === true ||
          plato.picante > 0 ||
          plato.distintivos.length > 0 ||
          plato.unidadesPorRacion !== null ||
          undefined
        }
        className="rounded-grande border border-borde"
      >
        <summary className="flex min-h-toque cursor-pointer items-center gap-e2 px-e3 text-secundario font-semibold text-texto-suave">
          Alérgenos, picante y más
        </summary>
        <div className="flex flex-col gap-e4 px-e3 pb-e3">
          <ElegirAlergenos
            puestos={alergenos}
            deLaReceta={plato.alergenosDeLaReceta}
            alCambiar={(puestos) => {
              setAlergenos(puestos);
              if (puestos.length > 0) setSinAlergenos(false);
            }}
            {...(plato.sinAlergenos === undefined
              ? {}
              : { ninguno: { puesto: sinAlergenos, alCambiar: setSinAlergenos } })}
          />
          {plato.alergenosDeLaReceta.length > 0 && (
            <p className="text-etiqueta text-texto-suave">
              Los marcados por su receta no se quitan desde aquí.
            </p>
          )}
          <div className="flex flex-col gap-e2">
            <span className="text-secundario font-medium text-texto-suave">Picante</span>
            <div role="radiogroup" aria-label="Picante" className="flex flex-wrap gap-e2">
              {[0, 1, 2, 3].map((nivel) => (
                <button
                  key={nivel}
                  type="button"
                  role="radio"
                  aria-checked={picante === nivel}
                  aria-label={nivel === 0 ? 'No pica' : `Picante ${String(nivel)} de 3`}
                  onClick={() => {
                    setPicante(nivel);
                  }}
                  className={clases(
                    'flex min-h-toque min-w-[3.5rem] items-center justify-center gap-[1px] rounded-medio border px-e3 text-secundario',
                    picante === nivel
                      ? 'border-texto bg-fondo font-semibold'
                      : 'border-borde text-texto-suave',
                  )}
                >
                  {nivel === 0
                    ? 'No'
                    : Array.from({ length: nivel }, (_, i) => (
                        <IconoPicante key={i} size={18} className="text-[#C62828]" />
                      ))}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-e3">
            <Interruptor
              etiqueta="Vegetariano"
              puesto={distintivos.includes('vegetariano') || distintivos.includes('vegano')}
              disabled={distintivos.includes('vegano')}
              alCambiar={(puesto) => {
                setDistintivos(puesto ? ['vegetariano'] : []);
              }}
            />
            <Interruptor
              etiqueta="Vegano"
              puesto={distintivos.includes('vegano')}
              alCambiar={(puesto) => {
                setDistintivos(puesto ? ['vegano'] : []);
              }}
            />
          </div>
          <Campo
            etiqueta="Unidades por ración"
            inputMode="numeric"
            value={unidades}
            detras="ud"
            ayuda="Si se dice en la carta: «8 croquetas»."
            onChange={(evento) => {
              setUnidades(evento.target.value.replace(/\D/g, ''));
            }}
            {...(unidadesMal ? { error: 'Entre 1 y 99' } : {})}
          />
        </div>
      </details>

      <Botones>
        <Boton
          tono="texto"
          cargando={trabajando === 'archivando'}
          textoCargando={plato.activo ? 'Archivando' : 'Recuperando'}
          onClick={() => {
            void archivarORecuperar();
          }}
        >
          {plato.activo ? 'Archivar' : 'Recuperar'}
        </Boton>
        <Boton
          tono="principal"
          disabled={!hayCambios || nombre.trim() === '' || unidadesMal}
          cargando={trabajando === 'guardando'}
          textoCargando="Guardando"
          onClick={() => {
            void guardar();
          }}
        >
          Guardar
        </Boton>
      </Botones>

      {/*
        **Borrar, para siempre** (Richi, 19-oct). Abajo y pequeño, y con su pregunta: no hay
        vuelta atrás. Archivar sigue siendo lo de quitarlo un tiempo de la carta.
      */}
      {borrando ? (
        <div
          role="alertdialog"
          aria-label={`¿Borrar «${plato.nombre}»?`}
          className="flex flex-col gap-e3 rounded-grande border border-mal p-e4"
        >
          <p className="text-cuerpo font-semibold">¿Borrar «{plato.nombre}» para siempre?</p>
          <p className="text-secundario text-texto-suave">
            No hay vuelta atrás: se borra con su escandallo, su ficha técnica y sus precios. Si solo
            quieres quitarlo de la carta un tiempo, archívalo.
          </p>
          <Botones>
            <Boton
              tono="secundario"
              onClick={() => {
                setBorrando(false);
              }}
            >
              No, dejarlo
            </Boton>
            <Boton
              tono="peligro"
              cargando={trabajando === 'borrando'}
              textoCargando="Borrando"
              onClick={() => {
                void borrar();
              }}
            >
              Borrar para siempre
            </Boton>
          </Botones>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setBorrando(true);
          }}
          className="flex min-h-toque items-center gap-e2 self-start text-secundario font-medium text-mal hover:underline"
        >
          <IconoBorrar size={16} />
          Borrar el plato
        </button>
      )}

      <Historial datos={datos} carta={carta} abierto={conHistorial} alCambiar={alVerHistorial} />

      {vinculando && (
        <VincularAlAlmacen
          platoId={plato.id}
          nombre={plato.nombre}
          alCerrar={() => {
            setVinculando(false);
          }}
          alHecho={(frase) => {
            setVinculando(false);
            setHecho(frase);
          }}
        />
      )}
    </div>
  );
}

// ── El vínculo con el Almacén, y el escandallo ──────────────────────────────────

function ElVinculo({
  plato,
  puedeVincular,
  puedeVerLaFicha,
  alVincular,
  alQuitar,
  alVerLaFicha,
}: {
  readonly plato: ElPlato['plato'];
  readonly puedeVincular: boolean;
  readonly puedeVerLaFicha: boolean;
  readonly alVincular: () => void;
  readonly alQuitar: () => Promise<void>;
  readonly alVerLaFicha: () => void;
}) {
  const [quitando, setQuitando] = useState(false);
  if (plato.vinculadoA !== null) {
    return (
      <div className="flex items-center gap-e3 rounded-grande bg-fondo px-e3 py-e2">
        <IconoVincular size={18} className="shrink-0 text-texto-suave" />
        <span className="min-w-0 flex-1 text-secundario">
          Vinculado a <strong className="font-semibold">{plato.vinculadoA.nombre}</strong>
          {plato.vinculadoA.racion !== null && (
            <span className="tabular-nums"> · {plato.vinculadoA.racion}</span>
          )}
        </span>
        {puedeVincular && (
          <Boton
            tono="texto"
            tamano="s"
            icono={<IconoDesvincular size={16} />}
            cargando={quitando}
            textoCargando="Quitando"
            onClick={() => {
              setQuitando(true);
              void alQuitar().finally(() => {
                setQuitando(false);
              });
            }}
          >
            Quitar
          </Boton>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-e2">
      {/* Sin escandallo no se sabe lo que cuesta ni lo que gasta (0095): se dice, sin
          cortar nada. Se vende igual; desgranarlo es cosa de la app, nunca del camarero. */}
      {!plato.tieneFicha && puedeVerLaFicha && (
        <p className="text-secundario text-texto-suave">
          Sin escandallo: no sabrás lo que cuesta ni lo que gasta.
        </p>
      )}
      {/* Desgranar primero y grande; vincular, pequeño y diciendo para qué es (Richi,
          19-oct: «el de enlazar solo se suele usar para bebidas, y confunde»). */}
      {puedeVerLaFicha && (
        <div>
          <Boton
            tono={plato.tieneFicha ? 'secundario' : 'principal'}
            icono={<IconoEscandallos size={18} />}
            onClick={alVerLaFicha}
          >
            {/* El escandallo, no «la ficha» (Richi, 16-oct): la ficha técnica es otra cosa. */}
            {plato.tieneFicha ? 'Su escandallo' : 'Desgranar'}
          </Boton>
        </div>
      )}
      {!plato.tieneFicha && puedeVincular && (
        <button
          type="button"
          onClick={alVincular}
          className="flex min-h-toque items-start gap-e2 self-start text-left text-secundario text-texto-suave hover:text-texto"
        >
          <IconoVincular size={16} className="mt-[3px] shrink-0" />
          <span>
            <span className="font-semibold text-texto underline decoration-borde-fuerte underline-offset-4">
              Vincular a un producto
            </span>{' '}
            · para lo que se vende tal cual: una bebida, un postre comprado
          </span>
        </button>
      )}
    </div>
  );
}

// ── Para quien solo la mira ──────────────────────────────────────────────────

function ParaMirar({ datos, carta }: { readonly datos: ElPlato; readonly carta: MiCarta }) {
  const plato = datos.plato;
  const { permisos } = usarSesion();
  const navegar = useNavigate();
  return (
    <div className="flex flex-col gap-e4 pt-e3">
      {plato.foto !== null && (
        <img
          src={plato.foto}
          alt={`Foto de ${plato.nombre}`}
          className="max-h-[40vh] w-full rounded-grande bg-fondo object-cover"
        />
      )}
      <p className="text-secundario text-texto-suave">
        {nombreDeLaSeccion(carta)(plato.seccionId)}
      </p>
      {plato.descripcion !== null && <p className="text-cuerpo">{plato.descripcion}</p>}
      <LosAlergenos
        alergenos={losAlergenosDe(plato)}
        picante={plato.picante}
        distintivos={plato.distintivos}
        lado={26}
        conNombre
      />
      {plato.unidadesPorRacion !== null && (
        <p className="text-secundario text-texto-suave">{plato.unidadesPorRacion} ud por ración</p>
      )}
      <dl className="flex flex-col gap-e2">
        <div className="flex justify-between gap-e3">
          <dt className="text-texto-suave">Sala, con IVA</dt>
          <dd className="font-semibold tabular-nums">{comoDinero(plato.precioCentimos)}</dd>
        </div>
        {canalesDeLaFicha(carta.canales).map((canal) => (
          <div key={canal.canal} className="flex justify-between gap-e3">
            <dt className="text-texto-suave">{canal.nombre}, con IVA</dt>
            <dd className="font-semibold tabular-nums">
              {comoDinero(plato.precios[canal.canal] ?? plato.precioCentimos)}
            </dd>
          </div>
        ))}
      </dl>
      <ParaHaciendaDelPlato plato={plato} tipos={carta.tiposParaHacienda} puedeCambiar={false} />
      {plato.tieneFicha && puedeVer(permisos, 'app.escandallos') && (
        <Boton
          tono="secundario"
          icono={<IconoEscandallos size={18} />}
          onClick={() => {
            // Quien solo mira la carta (la sala) va a la ficha técnica: cómo se hace y
            // qué lleva, sin un euro (0090).
            void navegar(`/escandallos/fichas/todas?ficha=plato.${plato.id}`);
          }}
        >
          Ver la ficha técnica
        </Boton>
      )}
    </div>
  );
}

// ── El historial, plegado ────────────────────────────────────────────────────

function Historial({
  datos,
  carta,
  abierto,
  alCambiar,
}: {
  readonly datos: ElPlato;
  readonly carta: MiCarta;
  readonly abierto: boolean;
  readonly alCambiar: (abierto: boolean) => void;
}) {
  if (datos.historial.length === 0) return null;
  const seccion = nombreDeLaSeccion(carta);
  return (
    <details
      open={abierto}
      onToggle={(evento) => {
        alCambiar(evento.currentTarget.open);
      }}
      className="rounded-grande border border-borde"
    >
      <summary className="flex min-h-toque cursor-pointer items-center px-e3 text-secundario font-semibold text-texto-suave">
        Historial
      </summary>
      <ol aria-label="Historial del plato" className="flex flex-col gap-e2 px-e3 pb-e3">
        {datos.historial.map((cambio) => (
          <li key={`${cambio.cuando}-${cambio.que}`} className="flex flex-col">
            <span className="text-etiqueta text-texto-tenue">
              {comoSeLeeElCuando(cambio.cuando)}
              {cambio.quien === null ? '' : ` · ${cambio.quien}`}
            </span>
            {queCambio(cambio, seccion).map((linea) => (
              <span key={linea} className="text-secundario">
                {linea}
              </span>
            ))}
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Recién puesta la foto, cómo queda en la carta (0199, punto 24; la maqueta, escena 2). */
function AsiLaVeTuCliente({
  nombre,
  miniatura,
  precio,
}: {
  readonly nombre: string;
  readonly miniatura: string;
  readonly precio: number | null;
}) {
  return (
    <section aria-label="Así la ve tu cliente">
      <h3 className="mb-e2 text-secundario font-bold text-texto-suave">Así la ve tu cliente</h3>
      <div className="flex items-center gap-e3 rounded-grande border border-borde bg-superficie p-e3">
        <img src={miniatura} alt="" className="size-14 shrink-0 rounded-grande object-cover" />
        <span className="min-w-0 flex-1 leading-snug">
          <b className="block text-cuerpo font-bold">{nombre}</b>
          <span className="block text-secundario text-texto-suave">
            En tu carta online, con IVA
          </span>
        </span>
        {precio !== null && (
          <span className="text-cuerpo font-bold tabular-nums">{comoDinero(precio)}</span>
        )}
      </div>
    </section>
  );
}
