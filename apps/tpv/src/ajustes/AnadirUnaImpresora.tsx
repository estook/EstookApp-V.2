import { useEffect, useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  COMO_DE_SIEMPRE,
  abrirElCajonEnPapel,
  elIdiomaSiguiente,
  laPruebaEnPapel,
  pareceDePegatinas,
  porDondeVa,
  type AnchoDelPapel,
  type ComoSeLeHabla,
  type IdiomaDeLaImpresora,
  type SensorDelCajon,
} from '@estook/dominio';
import {
  LA_LINEA_DE_LA_PRUEBA,
  aprenderElSensor,
  type ImpresoraDirecta,
  type ImpresoraEncontrada,
} from '@estook/impresion';
import { ErrorEnCristiano } from '@estook/ui';
import { LaDePegatinas } from './LaDePegatinas.tsx';
import { IconoEnSuColor, type Dibujo } from '../iconos.tsx';
import { esDeLaVersion, laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { mirarElCajonYa } from '../ganchos/usarElCajon.ts';

/**
 * **Añadir una impresora o un cajón** (la caja 1.10.0, decisión 0179; maqueta aprobada el 10-dic).
 * Cuatro pasos y nadie teclea una dirección:
 *
 *   1 · **buscar** en todas partes a la vez: la red y el wifi del local, lo enchufado por USB, lo
 *       emparejado por Bluetooth y los cajones (USB, puerto serie o el de un TPV todo en uno)
 *   2 · **la prueba manda**: sale un papel con dos líneas, la 1 en letra y la 2 dibujada. «¿Qué ves?»:
 *       las dos, va en letra; solo la 2, va como imagen; nada, se prueba sola otra forma de hablarle
 *       (el idioma de Star, el de las TSP100…)
 *   3 · **nombre y qué imprime**, el papel y si tiene el cajón enchufado
 *   4 · **el cajón, probado**: se abre, se pregunta, y si tiene sensor se aprende solo
 *
 * Una caja para Windows de antes de la 1.10.0 solo encuentra las de la red, y la prueba es la de antes.
 */

type Imprime = 'cocina' | 'barra' | 'caja' | 'etiquetas';

const DE_QUE_ES: readonly { readonly x: Imprime; readonly texto: string }[] = [
  { x: 'cocina', texto: 'Comandas de cocina' },
  { x: 'barra', texto: 'Lo de la barra' },
  { x: 'caja', texto: 'Cuenta y ticket' },
];
const NOMBRES = ['Caja', 'Cocina', 'Barra', 'Terraza'] as const;

export interface UnaDelLocal {
  readonly nombre: string;
  readonly imprime: readonly Imprime[];
}

type Paso =
  | { readonly paso: 1 }
  | {
      readonly paso: 2;
      readonly probados: readonly IdiomaDeLaImpresora[];
      readonly otraVez: boolean;
    }
  | { readonly paso: 3 }
  | { readonly paso: 'pegatinas' }
  | { readonly paso: 4; readonly cajon: 'probar' | 'preguntar' | 'no' | 'listo' };

function suDibujo(e: ImpresoraEncontrada): Dibujo {
  if (e.clase === 'cajon' || e.camino === 'opos') return 'cajon';
  if (e.camino === 'usb') return 'usb';
  if (e.camino === 'serie' && /bluetooth/i.test(e.modelo ?? '')) return 'bluetooth';
  if (e.camino === 'windows') return 'impresora';
  return 'red';
}

function suFrase(e: ImpresoraEncontrada): string {
  if (e.yaDadaDeAlta !== null) return 'ya añadida';
  const partes = [
    e.camino === 'serie' && /bluetooth/i.test(e.modelo ?? '')
      ? 'emparejada en Windows'
      : e.clase === 'cajon' && e.camino !== 'opos'
        ? 'enchufado al ordenador'
        : porDondeVa(e.camino ?? 'red'),
  ];
  if (e.sinControlador === true)
    partes.push('Windows no tiene su controlador: la preparamos nosotros');
  if (e.impacto === true) partes.push('de cocina, de impacto');
  return partes.join(' · ');
}

export function AnadirUnaImpresora({
  lasDelLocal,
  local,
  alGuardar,
  alAcabar,
  alAyuda,
}: {
  readonly lasDelLocal: readonly UnaDelLocal[];
  readonly local: string;
  /** Guarda con `guardar_impresora`: el fallo, o nulo si salió bien. */
  readonly alGuardar: (entrada: Record<string, unknown>) => Promise<ErrorDeLaApi | null>;
  readonly alAcabar: () => void;
  readonly alAyuda: () => void;
}) {
  const caja = laCajaParaWindows();
  /** Una caja de la 1.10.0 o más: habla con todas. */
  const deTodas = caja?.probarLasLetras !== undefined && caja.imprimirCon !== undefined;
  const [paso, setPaso] = useState<Paso>({ paso: 1 });
  const [encontradas, setEncontradas] = useState<readonly ImpresoraEncontrada[] | null>(null);
  const [elegida, setElegida] = useState<ImpresoraEncontrada | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [porque, setPorque] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // Lo que se va sabiendo de ella.
  const [idioma, setIdioma] = useState<IdiomaDeLaImpresora>('escpos');
  const [letras, setLetras] = useState<ComoSeLeHabla['letras']>('texto');
  const [sensor, setSensor] = useState<SensorDelCajon>('sin_saber');
  const [antes, setAntes] = useState<number | null>(null);
  const falta = (['cocina', 'caja', 'barra'] as const).find(
    (x) => !lasDelLocal.some((i) => i.imprime.includes(x)),
  );
  const nombreQueFalta = (): string => {
    const libre = NOMBRES.find((n) => !lasDelLocal.some((i) => i.nombre === n));
    if (falta === 'cocina') return 'Cocina';
    if (falta === 'caja') return 'Caja';
    if (falta === 'barra') return 'Barra';
    return libre ?? 'Impresora';
  };
  const [nombre, setNombre] = useState(nombreQueFalta);
  const [imprime, setImprime] = useState<readonly Imprime[]>([falta ?? 'cocina']);
  const [ancho, setAncho] = useState<AnchoDelPapel>(80);
  const [conCajon, setConCajon] = useState(falta === 'caja');

  async function buscar() {
    if (caja === null) return;
    setEncontradas(null);
    setPorque(null);
    setEncontradas(await caja.buscarImpresoras().catch(() => []));
  }
  useEffect(() => {
    void buscar();
    // Solo al abrir: «Buscar otra vez» vuelve a llamar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const directa = (e: ImpresoraEncontrada): ImpresoraDirecta => ({
    camino: e.camino ?? 'red',
    direccion: e.direccion,
    anchoMm: ancho,
  });
  const elComo = (): ComoSeLeHabla => ({
    ...COMO_DE_SIEMPRE,
    idioma,
    letras,
    cajon: { patilla: 'las_dos', sensor },
    huella: elegida?.huella ?? {},
  });

  /** La prueba del paso 2, en el idioma que toca. */
  async function probar(e: ImpresoraEncontrada, conIdioma: IdiomaDeLaImpresora) {
    if (caja === null) return;
    setOcupado(true);
    setPorque(null);
    const salio =
      caja.probarLasLetras !== undefined
        ? await caja.probarLasLetras(directa(e), conIdioma, '858')
        : await caja.imprimirDirecto(
            e.direccion,
            80,
            laPruebaEnPapel({
              local,
              impresora: e.modelo ?? 'Impresora nueva',
              cuando: 'Prueba desde la caja',
              imprime: [],
            }),
          );
    setOcupado(false);
    if (!salio.salio) setPorque(salio.porque);
  }

  async function elegir(e: ImpresoraEncontrada) {
    if (caja === null) return;
    let laQueEs = e;
    // Una USB sin controlador: se le pone uno genérico; Windows pide permiso una vez.
    if (e.sinControlador === true && caja.prepararSinControlador !== undefined) {
      setOcupado(true);
      const hecho = await caja.prepararSinControlador(e.direccion, `Estook · ${e.modelo ?? 'USB'}`);
      setOcupado(false);
      if ('porque' in hecho) {
        setPorque('Windows no la ha preparado. Vuelve a tocar «Añadir» y acepta el permiso.');
        return;
      }
      laQueEs = { ...e, direccion: hecho.cola, sinControlador: false };
    }
    setElegida(laQueEs);
    const suIdioma = laQueEs.idioma ?? 'escpos';
    setIdioma(suIdioma);
    setLetras(suIdioma === 'star_grafico' ? 'imagen' : 'texto');
    if (laQueEs.clase !== 'cajon' && pareceDePegatinas(laQueEs.modelo)) {
      // Una de pegatinas no saca comandas ni tickets: se le pregunta el tamaño, y nada más (0238).
      if (!esDeLaVersion(caja.version, '1.18.0')) {
        setPorque(
          'Es una impresora de pegatinas. Hace falta la versión 1.18 de la caja para Windows: se pone sola en cuanto sale, o desde Ajustes del TPV › Aparatos.',
        );
        return;
      }
      setPaso({ paso: 'pegatinas' });
      return;
    }
    if (laQueEs.impacto === true) setAncho(76);
    if (laQueEs.clase === 'cajon') {
      setNombre('El cajón');
      setImprime([]);
      setConCajon(true);
      setPaso({ paso: 3 });
      return;
    }
    setPaso({ paso: 2, probados: [suIdioma], otraVez: false });
    await probar(laQueEs, suIdioma);
  }

  async function guardar(conSensor: SensorDelCajon, tieneCajon: boolean) {
    if (elegida === null) return;
    setOcupado(true);
    setError(null);
    const esCajon = elegida.clase === 'cajon';
    const fallo = await alGuardar({
      nombre: nombre.trim(),
      ...(elegida.modelo === null ? {} : { modelo: elegida.modelo }),
      direccion: elegida.direccion,
      ...(deTodas
        ? {
            camino: elegida.camino ?? 'red',
            clase: esCajon ? 'cajon' : 'impresora',
            como: { ...elComo(), cajon: { patilla: 'las_dos', sensor: conSensor } },
          }
        : {}),
      ancho_mm: ancho,
      imprime: esCajon ? [] : imprime,
      tiene_cajon: esCajon || tieneCajon,
    });
    setOcupado(false);
    if (fallo !== null) {
      setError(fallo);
      return;
    }
    setSensor(conSensor);
    setConCajon(esCajon || tieneCajon);
    setPaso({ paso: 4, cajon: 'listo' });
  }

  /** «Abrir» del paso 4: se lee el sensor con el cajón cerrado, se abre y se vuelve a leer. */
  async function abrirElCajon() {
    if (caja?.imprimirCon === undefined || elegida === null) return;
    setOcupado(true);
    setPorque(null);
    const como = elComo();
    const cerrado = (await caja.leerElSensor?.(directa(elegida), como)) ?? null;
    setAntes(cerrado);
    const salio = await caja.imprimirCon(directa(elegida), como, abrirElCajonEnPapel());
    mirarElCajonYa();
    await new Promise((r) => setTimeout(r, 700));
    setOcupado(false);
    if (!salio.salio) {
      setPorque(salio.porque);
      return;
    }
    setPaso({ paso: 4, cajon: 'preguntar' });
  }

  async function seHaAbierto() {
    if (elegida === null) return;
    const abierto = (await caja?.leerElSensor?.(directa(elegida), elComo())) ?? null;
    const aprendido: SensorDelCajon =
      antes === null || abierto === null ? 'sin_saber' : aprenderElSensor(antes, abierto);
    await guardar(aprendido, true);
  }

  const numero = paso.paso === 'pegatinas' ? 3 : paso.paso;
  return (
    <div className="flex flex-col gap-e4">
      <div aria-hidden className="flex gap-[6px]">
        {[1, 2, 3, 4].map((n) => (
          <i
            key={n}
            className={`h-[5px] flex-1 rounded-full ${n <= numero ? 'bg-naranja' : 'bg-[var(--relieve-fuerte)]'}`}
          />
        ))}
      </div>

      {error !== null && <ErrorEnCristiano error={error} />}

      {paso.paso === 1 && (
        <>
          {encontradas === null ? (
            <div className="flex flex-col gap-e3 py-e1" role="status">
              <Buscando texto="Buscando en la red del local, por cable y por wifi" />
              {deTodas && <Buscando texto="Mirando lo que hay enchufado por USB" />}
              {deTodas && <Buscando texto="Mirando lo emparejado por Bluetooth" />}
            </div>
          ) : (
            <>
              <span className="text-secundario font-bold text-texto-tenue">
                {encontradas.some((e) => e.yaDadaDeAlta === null)
                  ? 'Encontradas · toca la que quieres añadir'
                  : 'No hay ninguna nueva'}
              </span>
              <ul className="flex flex-col">
                {[...encontradas]
                  .sort((a, b) => Number(a.yaDadaDeAlta !== null) - Number(b.yaDadaDeAlta !== null))
                  .map((e) => (
                    <li
                      key={`${e.camino ?? 'red'}|${e.direccion}`}
                      className={`flex items-center gap-e3 border-b border-borde py-e3 last:border-b-0 ${e.yaDadaDeAlta === null ? '' : 'opacity-55'}`}
                    >
                      <IconoEnSuColor dibujo={suDibujo(e)} tono="gris" lado={42} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-bold">{e.modelo ?? 'Impresora'}</span>
                        <span className="text-secundario text-texto-tenue">{suFrase(e)}</span>
                      </span>
                      {e.yaDadaDeAlta === null && (
                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => void elegir(e)}
                          className="boton-naranja min-h-toque shrink-0 rounded-[12px] px-e4 font-bold disabled:opacity-50"
                        >
                          Añadir
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
              {porque !== null && <p className="font-semibold text-mal">{porque}</p>}
              <p className="flex flex-wrap items-center gap-x-e3 text-secundario text-texto-suave">
                ¿No sale la tuya?
                <button type="button" onClick={alAyuda} className="font-bold text-naranja">
                  Ayuda para conectar
                </button>
                <button
                  type="button"
                  onClick={() => void buscar()}
                  className="font-bold text-texto"
                >
                  Buscar otra vez
                </button>
              </p>
              {!deTodas && (
                <p className="text-secundario text-texto-tenue">
                  Esta caja para Windows solo encuentra las de la red. Al ponerse la versión nueva,
                  encontrará también las USB, las Bluetooth y los cajones.
                </p>
              )}
            </>
          )}
        </>
      )}

      {paso.paso === 'pegatinas' && elegida !== null && (
        <LaDePegatinas
          elegida={elegida}
          idioma={idioma}
          local={local}
          otros={lasDelLocal.map((i) => i.nombre)}
          alGuardar={alGuardar}
          alAcabar={alAcabar}
          alAyuda={alAyuda}
        />
      )}

      {paso.paso === 2 && elegida !== null && (
        <LaPrueba
          elegida={elegida}
          idioma={paso.probados[paso.probados.length - 1] ?? 'escpos'}
          deTodas={deTodas}
          otraVez={paso.otraVez}
          ocupado={ocupado}
          porque={porque}
          alLeerseLasDos={() => {
            setLetras(idioma === 'star_grafico' ? 'imagen' : 'texto');
            setPaso({ paso: 3 });
          }}
          alLeerseLa2={() => {
            setLetras('imagen');
            setPaso({ paso: 3 });
          }}
          alNoSalir={() => {
            const siguiente = deTodas ? elIdiomaSiguiente(paso.probados) : null;
            if (siguiente === null || idioma === 'controlador') {
              setPorque(
                'No ha salido de ninguna forma. Mira que tenga papel y la tapa cerrada, y mira la ayuda.',
              );
              return;
            }
            setIdioma(siguiente);
            setLetras(siguiente === 'star_grafico' ? 'imagen' : 'texto');
            setPaso({ paso: 2, probados: [...paso.probados, siguiente], otraVez: true });
            void probar(elegida, siguiente);
          }}
          alProbarOtraVez={() => void probar(elegida, idioma)}
          alAyuda={alAyuda}
        />
      )}

      {paso.paso === 3 && elegida !== null && (
        <div className="flex flex-col gap-e4">
          <label className="flex items-center justify-between gap-e3 rounded-grande border-2 border-borde bg-fondo px-e4 py-e2 focus-within:border-naranja">
            <span className="text-texto-suave">Nombre</span>
            <input
              value={nombre}
              maxLength={40}
              aria-label="Nombre"
              onChange={(ev) => {
                setNombre(ev.currentTarget.value);
              }}
              className="min-w-0 flex-1 bg-transparent text-right text-seccion font-bold outline-none"
            />
          </label>
          {elegida.clase !== 'cajon' && (
            <>
              <div className="-mt-e2 flex flex-wrap gap-e2">
                {NOMBRES.map((n) => (
                  <Chip
                    key={n}
                    si={nombre === n}
                    alTocar={() => {
                      setNombre(n);
                    }}
                  >
                    {n}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-col gap-e2">
                <span className="text-secundario font-bold text-texto-tenue">Qué imprime</span>
                <div className="flex flex-wrap gap-e2">
                  {DE_QUE_ES.map(({ x, texto }) => {
                    const si = imprime.includes(x);
                    return (
                      <Chip
                        key={x}
                        si={si}
                        alTocar={() => {
                          setImprime(si ? imprime.filter((y) => y !== x) : [...imprime, x]);
                          if (x === 'caja' && !si) setConCajon(true);
                        }}
                      >
                        {texto}
                      </Chip>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-e3 border-b border-borde py-e2">
                <span className="flex flex-1 flex-col">
                  <b>Papel de {ancho} mm</b>
                  <span className="text-secundario text-texto-tenue">
                    {ancho === 76
                      ? 'el de las de impacto de cocina'
                      : 'si la raya de la prueba no llegaba de lado a lado, cámbialo'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAncho(ancho === 80 ? 58 : ancho === 58 ? 76 : 80);
                  }}
                  className="relieve min-h-toque rounded-[12px] px-e4 font-bold"
                >
                  Cambiar
                </button>
              </div>
              <div className="flex items-center gap-e3 py-e1">
                <span className="flex flex-1 flex-col">
                  <b>Tiene un cajón enchufado</b>
                  <span className="text-secundario text-texto-tenue">
                    el cable del cajón va a esta impresora
                  </span>
                </span>
                <Chip
                  si={conCajon}
                  alTocar={() => {
                    setConCajon(!conCajon);
                  }}
                >
                  {conCajon ? 'Sí' : 'No'}
                </Chip>
              </div>
            </>
          )}
          <button
            type="button"
            disabled={ocupado || nombre.trim() === ''}
            onClick={() => {
              if ((conCajon || elegida.clase === 'cajon') && deTodas) {
                setPaso({ paso: 4, cajon: 'probar' });
              } else {
                void guardar('sin_saber', conCajon);
              }
            }}
            className="boton-naranja min-h-toque-cocina rounded-grande text-seccion font-bold disabled:opacity-50"
          >
            {ocupado ? 'Un momento…' : 'Seguir'}
          </button>
        </div>
      )}

      {paso.paso === 4 && elegida !== null && (
        <div className="flex flex-col gap-e3">
          {paso.cajon === 'probar' && (
            <>
              <span className="text-seccion font-bold">Probemos el cajón</span>
              <span className="text-texto-suave">Ciérralo y toca «Abrir».</span>
              {porque !== null && <p className="font-semibold text-mal">{porque}</p>}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void abrirElCajon()}
                className="boton-naranja min-h-toque-cocina rounded-grande text-seccion font-bold disabled:opacity-50"
              >
                {ocupado ? 'Abriendo…' : 'Abrir'}
              </button>
            </>
          )}
          {paso.cajon === 'preguntar' && (
            <>
              <span className="text-seccion font-bold">¿Se ha abierto?</span>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void seHaAbierto()}
                className="boton-naranja min-h-toque-cocina rounded-grande text-seccion font-bold disabled:opacity-50"
              >
                Sí
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaso({ paso: 4, cajon: 'no' });
                }}
                className="relieve min-h-toque-cocina rounded-grande font-bold"
              >
                No
              </button>
            </>
          )}
          {paso.cajon === 'no' && (
            <>
              <span className="text-seccion font-bold">No se ha abierto</span>
              <span className="text-texto-suave">
                {elegida.clase === 'cajon'
                  ? 'Mira que esté enchufado al ordenador y con la llave en abierto.'
                  : 'Mira que el cable del cajón vaya a esta impresora, al conector que pone DK o DRAWER, y que la llave del cajón esté en abierto.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPaso({ paso: 4, cajon: 'probar' });
                }}
                className="boton-naranja min-h-toque-cocina rounded-grande text-seccion font-bold"
              >
                Probar otra vez
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void guardar('sin_saber', elegida.clase !== 'cajon' ? false : true)}
                className="relieve min-h-toque rounded-grande font-bold"
              >
                {elegida.clase === 'cajon' ? 'Guardarlo igual' : 'Guardar sin el cajón'}
              </button>
            </>
          )}
          {paso.cajon === 'listo' && (
            <div className="flex flex-col items-start gap-e3">
              <span
                aria-hidden
                className="flex size-14 items-center justify-center rounded-redondo bg-bien text-cifra-media text-fondo"
              >
                ✓
              </span>
              <h2 className="text-pantalla font-bold">{nombre.trim()}, lista</h2>
              <p className="text-texto-suave">
                {loQueSale(elegida.clase === 'cajon' ? [] : imprime)}
                {conCajon &&
                  (sensor === 'abierto_alto' || sensor === 'abierto_bajo'
                    ? ' Este cajón dice cuándo está abierto: si se queda abierto, avisamos.'
                    : ' El cajón se abre al cobrar en efectivo y con su botón, arriba.')}
              </p>
              <button
                type="button"
                onClick={alAcabar}
                className="boton-naranja min-h-toque-cocina self-stretch rounded-grande text-seccion font-bold"
              >
                Listo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function loQueSale(imprime: readonly Imprime[]): string {
  if (imprime.length === 0) return '';
  const cosas = DE_QUE_ES.filter((d) => imprime.includes(d.x)).map((d) =>
    d.x === 'caja' ? 'la cuenta' : d.x === 'cocina' ? 'las comandas de cocina' : 'lo de la barra',
  );
  const lista =
    cosas.length === 1
      ? cosas[0]
      : `${cosas.slice(0, -1).join(', ')} y ${cosas[cosas.length - 1] ?? ''}`;
  const frase = `${lista ?? ''} saldrá${cosas.length === 1 ? '' : 'n'} por aquí.`;
  return frase.charAt(0).toUpperCase() + frase.slice(1);
}

/** El paso 2: la prueba que ha salido, y «¿Qué ves?». */
function LaPrueba({
  elegida,
  idioma,
  deTodas,
  otraVez,
  ocupado,
  porque,
  alLeerseLasDos,
  alLeerseLa2,
  alNoSalir,
  alProbarOtraVez,
  alAyuda,
}: {
  readonly elegida: ImpresoraEncontrada;
  readonly idioma: IdiomaDeLaImpresora;
  readonly deTodas: boolean;
  readonly otraVez: boolean;
  readonly ocupado: boolean;
  readonly porque: string | null;
  readonly alLeerseLasDos: () => void;
  readonly alLeerseLa2: () => void;
  readonly alNoSalir: () => void;
  readonly alProbarOtraVez: () => void;
  readonly alAyuda: () => void;
}) {
  const modelo = elegida.modelo ?? 'la impresora';
  // Las TSP100 y las de su controlador solo sacan la línea dibujada.
  const soloLa2 = !deTodas || idioma === 'star_grafico' || idioma === 'controlador';
  if (ocupado) {
    return (
      <div className="flex flex-col gap-e3 py-e2" role="status">
        <Buscando texto={`Imprimiendo una prueba por ${modelo}…`} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-e3">
      <p className="font-bold">
        {porque === null
          ? `Ha salido una prueba por ${modelo}. ${soloLa2 ? '¿Ha salido bien?' : '¿Qué ves?'}`
          : `No ha llegado a ${modelo}: ${porque}`}
      </p>
      {porque === null && deTodas && (
        <div className="papel-de-prueba mx-auto w-full max-w-[21rem]">
          <div className="text-center font-extrabold">PRUEBA DE ESTOOK</div>
          <div className="my-e2 border-t-2 border-dashed border-current" />
          {!soloLa2 && (
            <>
              <div className="text-etiqueta opacity-60">Línea 1</div>
              <div>{LA_LINEA_DE_LA_PRUEBA}</div>
            </>
          )}
          <div className={`text-etiqueta opacity-60 ${soloLa2 ? '' : 'mt-e2'}`}>Línea 2</div>
          <div className="font-sans font-bold">{LA_LINEA_DE_LA_PRUEBA}</div>
          <div className="my-e2 border-t-2 border-dashed border-current" />
        </div>
      )}
      {otraVez && porque === null && (
        <p className="text-secundario text-texto-suave">
          Probamos de otra forma: mira si sale ahora.
        </p>
      )}
      <div className="flex flex-col gap-e2">
        {porque === null && (
          <button
            type="button"
            onClick={alLeerseLasDos}
            className="boton-naranja min-h-toque-cocina rounded-grande text-seccion font-bold"
          >
            {soloLa2 ? 'Sí, se lee bien' : 'Se leen bien las dos'}
          </button>
        )}
        {porque === null && !soloLa2 && (
          <button
            type="button"
            onClick={alLeerseLa2}
            className="relieve min-h-toque rounded-grande font-bold"
          >
            Solo la línea 2
          </button>
        )}
        <button
          type="button"
          onClick={porque === null ? alNoSalir : alProbarOtraVez}
          className="relieve min-h-toque rounded-grande font-bold"
        >
          {porque === null ? 'No ha salido nada' : 'Probar otra vez'}
        </button>
        {porque !== null && (
          <button type="button" onClick={alAyuda} className="min-h-toque font-bold text-naranja">
            Ayuda para conectar
          </button>
        )}
      </div>
    </div>
  );
}

function Buscando({ texto }: { readonly texto: string }) {
  return (
    <div className="flex items-center gap-e3 font-semibold">
      <span
        aria-hidden
        className="size-[18px] shrink-0 animate-spin rounded-full border-[3px] border-[var(--relieve-fuerte)] border-t-naranja"
      />
      {texto}
    </div>
  );
}

function Chip({
  si,
  alTocar,
  children,
}: {
  readonly si: boolean;
  readonly alTocar: () => void;
  readonly children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={si}
      onClick={alTocar}
      className={`min-h-toque rounded-redondo border-2 px-e4 font-bold ${
        si ? 'border-naranja bg-naranja-suave' : 'border-borde'
      }`}
    >
      {children}
    </button>
  );
}
