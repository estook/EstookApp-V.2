import { useMemo, useState } from 'react';
import { Aviso, Boton, ErrorEnCristiano, Hoja, clases, esUnaBebida } from '@estook/ui';
import { IconoHecho } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import { lasFotosQuePonemos, ponerEnFila, type FotoQuePonemos } from '../fotos/todasDeUnaVez.ts';
import { laFotoDeLaMarca } from '../fotos/nuestrasFotos.ts';
import { laDireccionDeLaFoto, traerLaFoto } from '../fotos/traerLaFoto.ts';
import type { MiCarta } from './contrato.ts';

/**
 * **Todas las bebidas de marca de una vez** (0199, punto 24; la maqueta «las-bebidas-de-marca»,
 * escena 3). Encima de la lista de Carta › Bebidas, y solo cuando hay alguna: las que **no tienen foto**
 * y cuya marca se sabe **del todo**. Se ven todas antes, se quita la que no sea, y se ponen de un toque.
 */
export function LasFotosDeTusBebidas({ datos }: { readonly datos: MiCarta }) {
  const [abierta, setAbierta] = useState(false);
  const propuestas = useMemo(
    () =>
      datos.puedeEditar
        ? lasFotosQuePonemos(
            datos.platos.map((p) => ({
              id: p.id,
              nombre: p.nombre,
              activo: p.activo,
              tieneFoto: p.foto !== null,
              esBebida: esUnaBebida(p),
              delAlmacen: p.vinculadoA?.nombre ?? null,
            })),
          )
        : [],
    [datos],
  );

  // Abierta se queda aunque ya no falte ninguna: es donde se dice cuántas se han puesto.
  if (propuestas.length === 0 && !abierta) return null;
  return (
    <>
      {propuestas.length > 0 && (
        <div className="flex flex-wrap items-center gap-e3 rounded-mayor border border-naranja/40 bg-naranja-suave p-e3">
          <span className="flex shrink-0 -space-x-3" aria-hidden>
            {propuestas.slice(0, 3).map((p) => (
              <img
                key={p.id}
                src={laDireccionDeLaFoto(laFotoDeLaMarca(p.marca.id), 'mini')}
                alt=""
                className="size-11 rounded-grande border-2 border-superficie object-cover"
              />
            ))}
          </span>
          <div className="min-w-[11rem] flex-1 leading-snug">
            <p className="text-cuerpo font-bold">
              {propuestas.length === 1
                ? 'Tenemos la foto de una de tus bebidas'
                : `Tenemos la foto de ${String(propuestas.length)} de tus bebidas`}
            </p>
            <p className="text-secundario text-texto-suave">
              {propuestas.length === 1 ? 'Ahora no tiene ninguna.' : 'Ahora no tienen ninguna.'}
            </p>
          </div>
          <Boton
            tono="principal"
            onClick={() => {
              setAbierta(true);
            }}
          >
            {propuestas.length === 1 ? 'Verla' : 'Verlas'}
          </Boton>
        </div>
      )}
      {abierta && (
        <PonerTodas
          alEmpezar={propuestas}
          alCerrar={() => {
            setAbierta(false);
          }}
        />
      )}
    </>
  );
}

function PonerTodas({
  alEmpezar,
  alCerrar,
}: {
  readonly alEmpezar: readonly FotoQuePonemos[];
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  // La lista de cuando se abrió: refrescar la carta la dejaría vacía a mitad, y no se vería qué ha pasado.
  const [lista, setLista] = useState(alEmpezar);
  const [quitadas, setQuitadas] = useState<ReadonlySet<string>>(new Set());
  const [puestas, setPuestas] = useState<number | null>(null);
  const [fin, setFin] = useState<{
    readonly cuantas: number;
    readonly fallo: ErrorDeLaApi | null;
  } | null>(null);
  const elegidas = lista.filter((p) => !quitadas.has(p.id));
  const trabajando = puestas !== null;

  async function poner() {
    setFin(null);
    setPuestas(0);
    const { hechas, fallo } = await ponerEnFila(
      elegidas,
      async (p) => {
        const foto = await traerLaFoto(laFotoDeLaMarca(p.marca.id));
        return cliente.ejecutar('poner_foto_de_plato', { plato_id: p.id, ...foto });
      },
      setPuestas,
    );
    await refrescar();
    setPuestas(null);
    setLista((antes) => antes.filter((p) => !hechas.includes(p.id)));
    setFin({ cuantas: hechas.length, fallo });
  }

  const acabado = fin !== null && fin.fallo === null;
  return (
    <Hoja
      abierta
      ajustada
      alCerrar={() => {
        if (!trabajando) alCerrar();
      }}
      titulo="Fotos para tus bebidas"
      pie={
        acabado ? (
          <Boton tono="principal" ancho onClick={alCerrar}>
            Hecho
          </Boton>
        ) : (
          <Boton
            tono="principal"
            ancho
            icono={<IconoHecho size={18} />}
            disabled={elegidas.length === 0}
            cargando={trabajando}
            textoCargando={`Poniendo ${String(Math.min((puestas ?? 0) + 1, elegidas.length))} de ${String(elegidas.length)}`}
            onClick={() => {
              void poner();
            }}
          >
            {elegidas.length === 1 ? 'Poner 1 foto' : `Poner ${String(elegidas.length)} fotos`}
          </Boton>
        )
      }
    >
      <div className="flex flex-col gap-e3 pt-e4">
        {fin !== null && fin.fallo !== null && (
          <>
            <ErrorEnCristiano error={fin.fallo} />
            {fin.cuantas > 0 && (
              <p className="text-secundario text-texto-suave">
                {cuantasPuestas(fin.cuantas)} Faltan las de abajo.
              </p>
            )}
          </>
        )}
        {acabado ? (
          <Aviso tono="bien" titulo={cuantasPuestas(fin.cuantas)}>
            Ya salen en tu carta. Si alguna no te gusta, se cambia en su ficha.
          </Aviso>
        ) : (
          <p className="text-secundario text-texto-suave">
            Son los logos de las marcas. Quita la que no sea.
          </p>
        )}
        {!acabado && (
          <ul className="flex flex-col">
            {lista.map((p) => {
              const puesta = !quitadas.has(p.id);
              return (
                <li key={p.id} className="border-b border-borde last:border-b-0">
                  <label className="flex min-h-[4rem] items-center gap-e3 py-e2">
                    <img
                      src={laDireccionDeLaFoto(laFotoDeLaMarca(p.marca.id), 'mini')}
                      alt=""
                      className="size-12 shrink-0 rounded-grande border border-borde object-cover"
                    />
                    <span className="min-w-0 flex-1 leading-snug">
                      <b className="block text-cuerpo font-semibold">{p.nombre}</b>
                      <span className="block text-secundario text-texto-suave">
                        {p.porque === 'nombre'
                          ? 'Por su nombre'
                          : `Por tu almacén: ${p.delAlmacen}`}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={puesta}
                      disabled={trabajando}
                      onChange={() => {
                        setQuitadas((antes) => {
                          const ahora = new Set(antes);
                          if (puesta) ahora.add(p.id);
                          else ahora.delete(p.id);
                          return ahora;
                        });
                      }}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={clases(
                        'grid size-7 shrink-0 place-items-center rounded-[8px] border-2',
                        'peer-focus-visible:ring-3 peer-focus-visible:ring-naranja/50',
                        puesta
                          ? 'border-naranja bg-naranja text-sobre-naranja'
                          : 'border-borde-fuerte bg-superficie',
                      )}
                    >
                      {puesta && <IconoHecho size={16} strokeWidth={3} />}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Hoja>
  );
}

const cuantasPuestas = (n: number) => (n === 1 ? '1 foto puesta.' : `${String(n)} fotos puestas.`);
