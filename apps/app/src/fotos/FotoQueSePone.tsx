import { useRef, useState } from 'react';
import { Boton, Botones, ErrorEnCristiano, FotoDeProducto, Hoja, clases } from '@estook/ui';
import { IconoCamara, IconoFotos } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { Respuesta } from '@estook/cliente-api';
import { reducirFoto } from '../almacen/reducirFoto.ts';
import { ElegirLaFoto, type ParaQueFoto } from './ElegirLaFoto.tsx';
import { traerLaFoto } from './traerLaFoto.ts';

/** Cuando el teléfono no sabe abrir la foto, o no cabe ni reducida. */
const NO_SE_HA_PODIDO_LEER: ErrorDeLaApi = {
  codigo: 'faltan_datos',
  quePasa: 'No hemos podido leer esa foto.',
  queSePuedeHacer: 'Prueba a hacerla otra vez, o elige otra.',
  boton: null,
};

/** Una de las nuestras que no ha llegado: es la conexión, no la foto. */
const NO_HA_LLEGADO: ErrorDeLaApi = {
  codigo: 'sin_conexion',
  quePasa: 'No hemos podido traer esa foto.',
  queSePuedeHacer: 'Mira tu conexión y vuelve a intentarlo.',
  boton: null,
};

/** Lo que sube: la foto y su miniatura, ya reducidas en el teléfono. */
export interface FotoReducida {
  readonly tipo: string;
  readonly foto: string;
  readonly miniatura: string;
}

/**
 * La foto de una ficha —un producto, un plato (0086)—, con poner, ver, cambiar y
 * quitar. Nació como la del producto (entrega V, punto 5):
 *
 * Arriba del todo, al lado de las pastillas de qué es, de quién y en qué envase:
 * es lo primero que hace falta para reconocerlo, y a un cocinero nuevo le dice más
 * una foto de la garrafa que «Aceite de oliva · 5 l». **Pequeña**, para no empujar
 * hacia abajo lo que hay en cámara, que es a lo que se viene; tocándola se ve
 * grande, y ahí se cambia o se quita.
 *
 * Sin foto y con permiso, el recuadro **es** el botón de ponerla: en el móvil abre
 * la cámara o la galería, que es la pregunta que hace el propio teléfono. Sin
 * permiso, la inicial con el color de su categoría, como en la lista.
 *
 * En la Carta, además, se puede elegir **una de las nuestras** (0199, punto 24): la marca de una
 * bebida, que se encuentra por su nombre, o una foto de comida. Se pasa `nuestras` y ya está.
 *
 * La foto se reduce en el teléfono antes de subir (`reducirFoto`): lo que viaja
 * son unos cien kilobytes, no los cuatro megas que saca la cámara.
 */
export function FotoQueSePone({
  nombre,
  categoria,
  foto,
  miniatura,
  puedeTocar,
  poner,
  quitar: quitarLaFoto,
  alHecho,
  alFallar,
  prestada,
  nuestras,
}: {
  readonly nombre: string;
  /** Para el color de la inicial cuando no hay foto. */
  readonly categoria: string | null;
  readonly foto: string | null;
  readonly miniatura: string | null;
  readonly puedeTocar: boolean;
  readonly poner: (reducida: FotoReducida) => Promise<Respuesta<unknown>>;
  readonly quitar: () => Promise<Respuesta<unknown>>;
  /** Lo que se ha hecho, en una frase, para el aviso de la ficha. */
  readonly alHecho: (frase: string) => Promise<void>;
  readonly alFallar: (error: ErrorDeLaApi) => void;
  /**
   * **La foto no es suya, es prestada** (la Ampliación, 0153): la del producto del almacén en un plato
   * que se vende tal cual. No se quita (no hay nada que quitar del plato); se pone la suya.
   */
  readonly prestada?: string;
  /** Lo que hace falta para ofrecer «Nuestras fotos». Sin ello, solo la suya (el almacén). */
  readonly nuestras?: Omit<ParaQueFoto, 'nombre'>;
}) {
  const elFichero = useRef<HTMLInputElement>(null);
  const [trabajando, setTrabajando] = useState<'subiendo' | 'quitando' | null>(null);
  const [viendo, setViendo] = useState(false);
  /** La hoja de elegir: al ponerla por primera vez, o para cambiarla por una de las nuestras. */
  const [eligiendo, setEligiendo] = useState<'la primera' | 'otra' | null>(null);
  const [falloAlElegir, setFalloAlElegir] = useState<ErrorDeLaApi | null>(null);

  const tiene = foto !== null;

  function elegir() {
    elFichero.current?.click();
  }

  function abrirLaEleccion(cual: 'la primera' | 'otra') {
    setFalloAlElegir(null);
    setEligiendo(cual);
  }

  async function subir(traer: () => Promise<FotoReducida>, siNoSale: ErrorDeLaApi) {
    // Con la hoja de elegir delante, el fallo se dice en ella: en la ficha quedaría tapado.
    const decirlo = eligiendo === null ? alFallar : setFalloAlElegir;
    setFalloAlElegir(null);
    setTrabajando('subiendo');
    try {
      const respuesta = await poner(await traer());
      if (!respuesta.ok) decirlo(respuesta.error);
      else {
        setViendo(false);
        setEligiendo(null);
        await alHecho(tiene ? 'Foto cambiada' : 'Foto puesta');
      }
    } catch {
      // Lo que falla aquí es el teléfono, no la API: una foto que no sabe abrir
      // (un formato raro) o que no cabe ni reducida. Se dice igual que un error
      // del servidor, en el mismo sitio de la ficha.
      decirlo(siNoSale);
    }
    setTrabajando(null);
  }

  async function quitar() {
    setTrabajando('quitando');
    const respuesta = await quitarLaFoto();
    setTrabajando(null);
    if (!respuesta.ok) {
      alFallar(respuesta.error);
      return;
    }
    setViendo(false);
    await alHecho('Foto quitada');
  }

  const recuadro = (
    <FotoDeProducto nombre={nombre} categoria={categoria} enlace={miniatura} lado={88} />
  );

  return (
    <>
      {tiene ? (
        <button
          type="button"
          aria-label={`Ver la foto de ${nombre}`}
          onClick={() => {
            setViendo(true);
          }}
          className="shrink-0 rounded-grande"
        >
          {recuadro}
        </button>
      ) : puedeTocar ? (
        <button
          type="button"
          aria-label={`Poner una foto de ${nombre}`}
          onClick={() => {
            if (nuestras === undefined) elegir();
            else abrirLaEleccion('la primera');
          }}
          disabled={trabajando !== null}
          className={clases(
            'flex size-[88px] shrink-0 flex-col items-center justify-center gap-e1 rounded-grande',
            'border-2 border-dashed border-borde-fuerte text-texto-suave',
            'transition-colors duration-rapido hover:border-naranja hover:text-texto',
            'disabled:cursor-wait disabled:opacity-60',
          )}
        >
          <IconoCamara size={22} />
          <span className="text-etiqueta font-medium">
            {trabajando === 'subiendo' ? 'Subiendo' : 'Poner foto'}
          </span>
        </button>
      ) : (
        recuadro
      )}

      {puedeTocar && (
        <input
          ref={elFichero}
          type="file"
          // «image/*» y no una lista: en el teléfono es lo que ofrece hacer la foto
          // con la cámara, y el iPhone convierte sus HEIC a JPG por el camino.
          accept="image/*"
          className="sr-only"
          aria-label={`Elegir la foto de ${nombre}`}
          onChange={(evento) => {
            const fichero = evento.currentTarget.files?.[0];
            if (fichero) void subir(() => reducirFoto(fichero), NO_SE_HA_PODIDO_LEER);
            // Se limpia para que elegir la misma foto otra vez vuelva a valer.
            evento.currentTarget.value = '';
          }}
        />
      )}

      <Hoja
        abierta={viendo}
        alCerrar={() => {
          setViendo(false);
        }}
        titulo={nombre}
        {...(puedeTocar
          ? {
              pie: (
                <Botones>
                  {prestada === undefined && (
                    <Boton
                      tono="secundario"
                      cargando={trabajando === 'quitando'}
                      textoCargando="Quitando"
                      disabled={trabajando !== null}
                      onClick={() => {
                        void quitar();
                      }}
                    >
                      Quitar la foto
                    </Boton>
                  )}
                  <Boton
                    tono="principal"
                    icono={<IconoCamara size={18} />}
                    cargando={trabajando === 'subiendo'}
                    textoCargando="Subiendo"
                    disabled={trabajando !== null}
                    onClick={elegir}
                  >
                    {prestada === undefined ? 'Cambiar la foto' : 'Poner la suya'}
                  </Boton>
                </Botones>
              ),
            }
          : {})}
      >
        {foto !== null && (
          <img
            src={foto}
            alt={`Foto de ${nombre}`}
            className="mx-auto max-h-[60vh] w-full rounded-grande bg-fondo object-contain"
          />
        )}
        {prestada !== undefined && (
          <p className="mt-e3 text-center text-secundario text-texto-suave">{prestada}</p>
        )}
        {puedeTocar && nuestras !== undefined && (
          <div className="mt-e3 flex justify-center">
            <Boton
              tono="texto"
              icono={<IconoFotos size={18} />}
              disabled={trabajando !== null}
              onClick={() => {
                setViendo(false);
                abrirLaEleccion('otra');
              }}
            >
              Elegir de nuestras fotos
            </Boton>
          </div>
        )}
      </Hoja>

      {eligiendo !== null && nuestras !== undefined && (
        <ElegirLaFoto
          para={{ nombre, ...nuestras }}
          directoATodas={eligiendo === 'otra'}
          subiendo={trabajando === 'subiendo'}
          error={falloAlElegir === null ? null : <ErrorEnCristiano error={falloAlElegir} />}
          alUsar={(id) => {
            void subir(() => traerLaFoto(id), NO_HA_LLEGADO);
          }}
          alPonerLaSuya={elegir}
          alCerrar={() => {
            setEligiendo(null);
          }}
        />
      )}
    </>
  );
}
