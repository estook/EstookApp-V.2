import { useRef, useState } from 'react';
import { LADO_DE_LA_FOTO_PARA_FOGON } from '@estook/dominio';
import { IconoCamara, IconoDocumento } from '@estook/iconos';
import { Boton, ErrorEnCristiano, IconoDeFogon, clases } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { reducirParaLeer, type FotoParaLeer } from '../almacen/reducirFoto.ts';
import type { QueSeLePide } from '@estook/dominio';
import { usarLoQueGasta } from '../ganchos/usarLoQueGasta.ts';
import { hojasParaLeer } from './hojasParaLeer.ts';

/**
 * «Hazle una foto y lo lee Fogón» (Fogón 1 · 2, decisión 0098): el albarán, el Z, lo
 * que se tira. Un recuadro con un botón que abre la cámara (o la galería, en el
 * ordenador) y **dice lo que gasta**. La foto se reduce aquí, se le enseña a Fogón y
 * no se guarda. Lo que vuelve **es un borrador**: la pantalla lo rellena y la persona lo
 * revisa antes de apuntar nada.
 *
 * Con `hojas`, otro botón deja elegir **un PDF o varias fotos del mismo papel** (el albarán).
 */
export function FotoParaFogon({
  titulo,
  ayuda,
  boton,
  gasta,
  alLeer,
  compacto = false,
  hojas,
}: {
  readonly titulo: string;
  readonly ayuda: string;
  readonly boton: string;
  readonly gasta: QueSeLePide;
  /** Manda la foto; devuelve el error si no ha salido. */
  readonly alLeer: (foto: FotoParaLeer) => Promise<ErrorDeLaApi | null>;
  /** Solo el botón, sin el recuadro: donde ya hay otro recuadro de Fogón. */
  readonly compacto?: boolean;
  /** El papel puede traer varias hojas, o ser un PDF: cuántas caben y qué se hace con ellas. */
  readonly hojas?: {
    readonly boton: string;
    readonly tope: number;
    readonly alLeer: (hojas: readonly FotoParaLeer[]) => Promise<ErrorDeLaApi | null>;
  };
}) {
  const fichero = useRef<HTMLInputElement>(null);
  const loQueGasta = usarLoQueGasta();
  const documento = useRef<HTMLInputElement>(null);
  const [leyendo, setLeyendo] = useState<'foto' | 'hojas' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [noSeAbre, setNoSeAbre] = useState<string | null>(null);

  async function leer<T>(
    cual: 'foto' | 'hojas',
    preparar: () => Promise<T>,
    mandar: (listo: T) => Promise<ErrorDeLaApi | null>,
  ) {
    setError(null);
    setNoSeAbre(null);
    setLeyendo(cual);
    let listo: T;
    try {
      listo = await preparar();
    } catch (fallo) {
      setLeyendo(null);
      setNoSeAbre(fallo instanceof Error ? fallo.message : 'No se ha podido abrir ese fichero.');
      return;
    }
    const fallo = await mandar(listo);
    setLeyendo(null);
    setError(fallo);
  }

  const elBoton = (
    <>
      <div className={clases('grid gap-e2', hojas !== undefined && 'w-full sm:grid-cols-2')}>
        <input
          ref={fichero}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label={boton}
          className="hidden"
          onChange={(e) => {
            const elegido = e.currentTarget.files?.[0];
            // Se vacía: elegir la misma foto otra vez tiene que volver a leerla.
            e.currentTarget.value = '';
            if (elegido === undefined) return;
            void leer('foto', () => reducirParaLeer(elegido, LADO_DE_LA_FOTO_PARA_FOGON), alLeer);
          }}
        />
        <Boton
          tono="secundario"
          icono={<IconoCamara size={18} />}
          cargando={leyendo === 'foto'}
          disabled={leyendo === 'hojas'}
          textoCargando="Fogón está leyendo"
          onClick={() => {
            fichero.current?.click();
          }}
        >
          {boton} · {loQueGasta(gasta)}
        </Boton>
        {hojas !== undefined && (
          <>
            <input
              ref={documento}
              type="file"
              accept="image/*,application/pdf"
              multiple
              aria-label={hojas.boton}
              className="hidden"
              onChange={(e) => {
                const elegidos = Array.from(e.currentTarget.files ?? []);
                e.currentTarget.value = '';
                if (elegidos.length === 0) return;
                void leer('hojas', () => hojasParaLeer(elegidos, hojas.tope), hojas.alLeer);
              }}
            />
            <Boton
              tono="secundario"
              icono={<IconoDocumento size={18} />}
              cargando={leyendo === 'hojas'}
              textoCargando="Fogón está leyendo"
              disabled={leyendo === 'foto'}
              onClick={() => {
                documento.current?.click();
              }}
            >
              {hojas.boton} · {loQueGasta(gasta)}
            </Boton>
          </>
        )}
      </div>
      {noSeAbre !== null && <p className="text-secundario text-mal">{noSeAbre}</p>}
      {error !== null && <ErrorEnCristiano error={error} />}
    </>
  );

  if (compacto) return <div className="flex flex-col gap-e2">{elBoton}</div>;

  return (
    <div className="flex flex-col gap-e2 rounded-grande bg-fondo p-e4">
      <p className="flex items-center gap-e2 text-cuerpo font-semibold">
        <span aria-hidden className="text-naranja">
          <IconoDeFogon size={20} />
        </span>
        {titulo}
      </p>
      <p className="text-secundario text-texto-suave">{ayuda}</p>
      <div className="flex flex-col items-start gap-e2">{elBoton}</div>
    </div>
  );
}
