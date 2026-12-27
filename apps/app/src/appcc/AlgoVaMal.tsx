import { useRef, useState } from 'react';
import {
  enGrados,
  LAS_CAUSAS,
  loQueCuestaTirar,
  NOMBRE_DE_LO_QUE_SE_HACE,
  OTRA_CAUSA,
  type DeQueEsElProblema,
  type QueSeHaceConLaComida,
} from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import {
  IconoAlmacen,
  IconoBorrar,
  IconoCamara,
  IconoCongelado,
  IconoFogon,
  IconoHecho,
  IconoPausa,
} from '@estook/iconos';
import { comoDinero, conUnidadDeUso } from '../almacen/contrato.ts';
import { reducirFoto, type FotoReducida } from '../almacen/reducirFoto.ts';
import { Dictar } from '../fogon/Dictar.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { ProductoDeDentro } from './contrato.ts';
import { losGrados } from './comoSeDice.ts';
import {
  BotonDelAppcc,
  DeDonde,
  Elegible,
  Heroe,
  Nota,
  PantallaDeUnTiron,
  Porque,
  VisorYTeclado,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from '../ganchos/usarHacerEnElAppcc.ts';

/**
 * Algo va mal (0236, lámina 3): qué ha pasado, qué se hace con la comida y volver a medir.
 *
 * El problema **ya está apuntado** cuando se llega aquí: si alguien cierra a medias porque entra un pedido,
 * no se pierde nada, y «Hoy» lo enseña abierto con lo que falta por contar.
 */

export interface ElProblemaDeAhora {
  readonly id: string;
  readonly deQue: DeQueEsElProblema;
  /** «Mesa fría», o lo que sea que está mal. */
  readonly nombre: string;
  readonly hora: string | null;
  readonly grados: number | null;
  readonly limite: number | null;
  readonly equipoId: string | null;
}

/** El número en rojo, grande, para que se vea de qué se habla en cada paso. */
export function ElNumeroMalo({
  nombre,
  hora,
  grados,
  limite,
}: Pick<ElProblemaDeAhora, 'nombre' | 'hora' | 'grados' | 'limite'>) {
  return (
    <Heroe
      tono="mal"
      arriba={
        grados === null ? (hora ?? undefined) : hora === null ? nombre : `${nombre} · ${hora}`
      }
      titulo={
        grados === null ? (
          nombre
        ) : (
          <span className="flex flex-wrap items-baseline gap-x-[12px]">
            <span className="text-[2.75rem] leading-none tracking-[-0.04em]">
              {enGrados(grados)}
            </span>
            {limite !== null && (
              <span className="text-[0.9375rem] font-medium tracking-normal">
                Límite: {enGrados(limite)}
              </span>
            )}
          </span>
        )
      }
    />
  );
}

const LO_QUE_SE_PUEDE_HACER = [
  ['tirar', IconoBorrar],
  ['otra_camara', IconoCongelado],
  ['cocinar', IconoFogon],
  ['apartar', IconoPausa],
] as const satisfies readonly (readonly [QueSeHaceConLaComida, typeof IconoBorrar])[];

/** Si por esa causa hay comida de la que decir algo. Una persona enferma no la tiene. */
const hayComida = (deQue: DeQueEsElProblema, causa: string) =>
  deQue === 'equipo' || (deQue === 'otro' && causa !== 'Una persona está enferma');

export function QueHaPasado({
  problema,
  antes,
  alAcabar,
}: {
  readonly problema: ElProblemaDeAhora;
  /** Si aún no está apuntado, cómo se apunta con su causa. Verdadero si ha salido. */
  readonly antes?: (causa: string) => Promise<boolean>;
  readonly alAcabar: () => void;
}) {
  const { cliente } = usarSesion();
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [causa, setCausa] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [foto, setFoto] = useState<FotoReducida | null>(null);
  const [sinFoto, setSinFoto] = useState<string | null>(null);
  const [enLaComida, setEnLaComida] = useState(false);
  const [comida, setComida] = useState<QueSeHaceConLaComida | null>(null);
  const [aLaBasura, setALaBasura] = useState<ReadonlyMap<string, string>>(new Map());
  const [yaApuntado, setYaApuntado] = useState(false);
  const elFichero = useRef<HTMLInputElement>(null);

  const dentro = usarLectura<{ readonly productos: readonly ProductoDeDentro[] }>(
    'appcc_lo_de_dentro',
    problema.equipoId === null ? {} : { equipo_id: problema.equipoId },
    hayComida(problema.deQue, '') || problema.deQue === 'otro',
  );

  const productos = dentro.data?.productos ?? [];
  const tirar =
    comida !== 'tirar'
      ? []
      : [...aLaBasura].flatMap(([id, cuanto]) => {
          const numero = Number(cuanto.replace(',', '.'));
          const suyo = productos.find((p) => p.id === id);
          return suyo !== undefined && Number.isFinite(numero) && numero > 0
            ? [{ suyo, cuanto: Math.min(numero, suyo.cantidad) }]
            : [];
        });
  const loQueCuesta =
    tirar.length === 0
      ? null
      : loQueCuestaTirar(
          tirar.map((t) => ({
            cuanto: t.cuanto,
            hay: t.suyo.cantidad,
            centimos: t.suyo.centimos,
          })),
        );

  async function guardar(conCausa: string, conComida: QueSeHaceConLaComida | null) {
    if (antes !== undefined && !yaApuntado) {
      if (!(await antes(conCausa))) return;
      setYaApuntado(true);
    }
    const escrita = nota.trim();
    const hecho = await hacer(
      'lo_que_se_hizo_en_el_appcc',
      {
        problema_id: problema.id,
        ...(conCausa === OTRA_CAUSA && escrita !== '' ? {} : { causa: conCausa }),
        ...(escrita === '' ? {} : { nota: escrita }),
        ...(conComida === null ? {} : { comida: conComida }),
        ...(tirar.length === 0
          ? {}
          : { tirar: tirar.map((t) => ({ producto_id: t.suyo.id, cuanto: t.cuanto })) }),
      },
      `APPCC · ${problema.nombre}: ${conCausa}`,
      tirar.length > 0,
    );
    if (hecho === null) return;
    if (foto !== null) {
      // La foto va después y por su lado: lo apuntado ya está, suba o no.
      await cliente.ejecutar('poner_foto_del_appcc', {
        problema_id: problema.id,
        tipo: foto.tipo,
        foto: foto.foto,
      });
    }
    alAcabar();
  }

  function elegirCausa(cual: string) {
    setCausa(cual);
    if (cual === OTRA_CAUSA) return;
    seguirCon(cual);
  }
  function seguirCon(cual: string) {
    if (hayComida(problema.deQue, cual)) setEnLaComida(true);
    else void guardar(cual, null);
  }

  const pasos = hayComida(problema.deQue, causa ?? '') ? 2 : 1;

  if (!enLaComida || causa === null) {
    return (
      <PantallaDeUnTiron
        nombre="Algo va mal"
        paso={[1, pasos]}
        alCerrar={alAcabar}
        pie={
          <>
            {causa === OTRA_CAUSA && (
              <BotonDelAppcc
                alto
                cargando={haciendo}
                disabled={nota.trim() === ''}
                onClick={() => {
                  seguirCon(OTRA_CAUSA);
                }}
              >
                Seguir
              </BotonDelAppcc>
            )}
            <div className="grid grid-cols-2 items-start gap-[10px]">
              <input
                ref={elFichero}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                aria-label="Foto del problema"
                onChange={(e) => {
                  const fichero = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (fichero === undefined) return;
                  setSinFoto(null);
                  reducirFoto(fichero)
                    .then(setFoto)
                    .catch(() => {
                      setSinFoto('Esa foto no se puede usar. Prueba con otra.');
                    });
                }}
              />
              <BotonDelAppcc
                tono="blanco"
                medio
                icono={foto === null ? <IconoCamara size={19} /> : <IconoHecho size={19} />}
                onClick={() => {
                  elFichero.current?.click();
                }}
              >
                {foto === null ? 'Foto' : 'Con foto'}
              </BotonDelAppcc>
              <span className="[&_button]:min-h-[52px] [&_button]:w-full [&_button]:justify-center [&_button]:rounded-redondo [&_button]:border [&_button]:border-borde-fuerte/60 [&_button]:bg-superficie [&_button]:text-[0.9375rem] [&_button]:font-bold [&_button]:text-texto [&>span]:w-full">
                <Dictar
                  alDecir={(dicho) => {
                    setCausa(OTRA_CAUSA);
                    setNota((antesEscrito) =>
                      antesEscrito === '' ? dicho : `${antesEscrito} ${dicho}`,
                    );
                  }}
                />
              </span>
            </div>
          </>
        }
      >
        <ElNumeroMalo {...problema} />
        <h2 className="text-[1.5rem] font-extrabold leading-[1.2] tracking-[-0.02em]">
          ¿Qué ha pasado?
        </h2>
        {error !== null && <ErrorEnCristiano error={error} />}
        {sinFoto !== null && <Nota tono="ambar">{sinFoto}</Nota>}
        <div role="radiogroup" aria-label="Qué ha pasado" className="flex flex-col gap-[14px]">
          {[...LAS_CAUSAS[problema.deQue], OTRA_CAUSA].map((cual) => (
            <Elegible
              key={cual}
              elegida={causa === cual}
              titulo={cual}
              alPulsar={() => {
                elegirCausa(cual);
              }}
            />
          ))}
        </div>
        {causa === OTRA_CAUSA && (
          <textarea
            aria-label="Cuéntalo en una línea"
            placeholder="Cuéntalo en una línea"
            value={nota}
            maxLength={280}
            rows={2}
            onChange={(e) => {
              setNota(e.currentTarget.value);
            }}
            className="w-full rounded-[18px] border-2 border-borde bg-superficie px-[14px] py-[12px] text-cuerpo"
          />
        )}
      </PantallaDeUnTiron>
    );
  }

  const encajan = productos.filter((p) => p.encaja);
  const aLaVista = encajan.length > 0 ? encajan : productos;

  return (
    <PantallaDeUnTiron
      nombre="Algo va mal"
      paso={[2, 2]}
      alCerrar={alAcabar}
      alVolver={() => {
        setEnLaComida(false);
      }}
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={comida === null}
          onClick={() => {
            if (comida !== null) void guardar(causa, comida);
          }}
        >
          Guardar
        </BotonDelAppcc>
      }
    >
      <ElNumeroMalo {...problema} />
      <div>
        <h2 className="text-balance text-[1.5rem] font-extrabold leading-[1.2] tracking-[-0.02em]">
          ¿Qué se hace con la comida?
        </h2>
        <p className="mt-[5px] text-[0.90625rem] text-texto-suave">
          {comida === 'tirar'
            ? 'Lo que hay de eso en el Almacén.'
            : 'Vale para toda la que estaba dentro.'}
        </p>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <div
        role="radiogroup"
        aria-label="Qué se hace con la comida"
        className="grid grid-cols-2 gap-[10px]"
      >
        {LO_QUE_SE_PUEDE_HACER.map(([cual, Suyo]) => (
          <Elegible
            key={cual}
            chica
            elegida={comida === cual}
            icono={<Suyo size={21} className="shrink-0" />}
            titulo={NOMBRE_DE_LO_QUE_SE_HACE[cual]}
            alPulsar={() => {
              setComida(cual);
            }}
          />
        ))}
      </div>
      {comida !== 'tirar' && (
        <Elegible
          chica
          elegida={comida === 'nada'}
          titulo={NOMBRE_DE_LO_QUE_SE_HACE.nada}
          alPulsar={() => {
            setComida('nada');
          }}
        />
      )}
      {comida === 'tirar' && (
        <LoQueSeTira
          productos={aLaVista}
          todos={productos}
          elegidos={aLaBasura}
          alCambiar={setALaBasura}
        />
      )}
      <Porque titulo="Qué hacer según el tiempo sin frío">
        <DeDonde sale="consejo">
          La ley no pone un tiempo. Si no se sabe cuánto lleva sin frío, lo más seguro es tirarla.
        </DeDonde>
      </Porque>
      {tirar.length > 0 && (
        <Nota tono="ambar" icono={<IconoAlmacen size={18} />}>
          Lo que se tira baja del Almacén como merma
          {loQueCuesta === null ? '.' : ': '}
          {loQueCuesta !== null && <b className="font-extrabold">{comoDinero(loQueCuesta)}</b>}
        </Nota>
      )}
    </PantallaDeUnTiron>
  );
}

/** Lo que se tira, con su cantidad: entera al marcarlo, y se baja si solo es una parte. */
function LoQueSeTira({
  productos,
  todos,
  elegidos,
  alCambiar,
}: {
  readonly productos: readonly ProductoDeDentro[];
  readonly todos: readonly ProductoDeDentro[];
  readonly elegidos: ReadonlyMap<string, string>;
  readonly alCambiar: (nuevos: ReadonlyMap<string, string>) => void;
}) {
  const [verTodos, setVerTodos] = useState(false);
  const [busca, setBusca] = useState('');
  const lista = (verTodos ? todos : productos)
    .filter((p) => p.nombre.toLocaleLowerCase('es').includes(busca.trim().toLocaleLowerCase('es')))
    .slice(0, 40);
  if (todos.length === 0) {
    return (
      <Nota>El Almacén no tiene nada apuntado: se guarda que se ha tirado, sin cantidades.</Nota>
    );
  }
  return (
    <div className="flex flex-col gap-[10px]">
      {(verTodos || productos.length > 12) && (
        <input
          type="search"
          aria-label="Buscar un producto"
          placeholder="Buscar un producto"
          value={busca}
          onChange={(e) => {
            setBusca(e.currentTarget.value);
          }}
          className="min-h-toque w-full rounded-redondo border border-borde bg-superficie px-[18px] text-cuerpo"
        />
      )}
      <ul className="overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)] [&>*+*]:border-t [&>*+*]:border-borde">
        {lista.map((p) => {
          const cuanto = elegidos.get(p.id);
          const marcado = cuanto !== undefined;
          return (
            <li key={p.id} className="flex items-center gap-[10px] px-[14px] py-[9px]">
              <span className="min-w-0 flex-1">
                <b className="block text-[0.96875rem] font-semibold leading-tight">{p.nombre}</b>
                <small className="text-[0.8125rem] text-texto-suave">
                  {conUnidadDeUso(p.cantidad, p.unidadDeUso)}
                </small>
              </span>
              {marcado && (
                <span className="flex items-center gap-[6px] text-secundario">
                  <input
                    inputMode="decimal"
                    aria-label={`Cuánto se tira de ${p.nombre}`}
                    value={cuanto}
                    onChange={(e) => {
                      alCambiar(new Map(elegidos).set(p.id, e.currentTarget.value));
                    }}
                    className="h-[40px] w-[72px] rounded-[12px] border border-borde bg-fondo px-[8px] text-right font-semibold tabular-nums"
                  />
                  {p.unidadDeUso}
                </span>
              )}
              <button
                type="button"
                role="checkbox"
                aria-checked={marcado}
                aria-label={`Tirar ${p.nombre}`}
                onClick={() => {
                  const nuevos = new Map(elegidos);
                  if (marcado) nuevos.delete(p.id);
                  else nuevos.set(p.id, String(p.cantidad).replace('.', ','));
                  alCambiar(nuevos);
                }}
                className="-mr-[7px] grid size-toque shrink-0 place-items-center"
              >
                <span
                  className={
                    marcado
                      ? 'grid size-[30px] place-items-center rounded-[9px] bg-[#0f8b8d] text-white'
                      : 'size-[30px] rounded-[9px] border-2 border-borde-fuerte'
                  }
                >
                  {marcado && <IconoHecho size={18} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!verTodos && productos.length < todos.length && (
        <button
          type="button"
          onClick={() => {
            setVerTodos(true);
          }}
          className="min-h-toque self-center px-e3 text-[0.875rem] font-semibold underline-offset-4 hover:underline"
        >
          Ver todo el Almacén
        </button>
      )}
    </div>
  );
}

/** Volver a medir: un número y, si ya está bien, el problema se cierra solo. */
export function MedirDeNuevo({
  problema,
  bajoCero,
  alAcabar,
}: {
  readonly problema: ElProblemaDeAhora;
  readonly bajoCero: boolean;
  readonly alAcabar: (resuelto: boolean) => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [escrito, setEscrito] = useState('');
  const grados = losGrados(escrito);
  const sigue = grados !== null && problema.limite !== null && grados > problema.limite;
  return (
    <PantallaDeUnTiron
      nombre="Medir de nuevo"
      paso={[1, 1]}
      titulo={problema.nombre}
      guia="Mira el visor y pon lo que marca ahora."
      alCerrar={() => {
        alAcabar(false);
      }}
      pie={
        <BotonDelAppcc
          alto
          tono={sigue ? 'naranja' : 'verde'}
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={grados === null}
          onClick={() => {
            void (async () => {
              const hecho = await hacer<{ resuelto: boolean }>(
                'medir_de_nuevo',
                { problema_id: problema.id, grados },
                `APPCC · ${problema.nombre}, medida de nuevo`,
              );
              if (hecho !== null) alAcabar(!sigue);
            })();
          }}
        >
          {sigue ? 'Guardar, sigue alta' : 'Guardar'}
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <VisorYTeclado
        titulo={problema.nombre}
        limite={problema.limite}
        escrito={escrito}
        bajoCero={bajoCero}
        alEscribir={setEscrito}
      />
    </PantallaDeUnTiron>
  );
}
