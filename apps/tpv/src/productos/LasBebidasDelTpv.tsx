import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconoAnadir } from '@estook/iconos';
import {
  AnadirBebida,
  BebidasPorTipos,
  Boton,
  Cargando,
  DosisDeLasCopas,
  ErrorEnCristiano,
  elTextoDeLasDosis,
  laParteDeLaCarta,
  soloLoDeLaCarta,
  usarLasDosisDeLaCasa,
  type CosteDeLaBebida,
} from '@estook/ui';
import type { LaBotonera } from '../datos/tipos.ts';
import { FalloDeLaSala } from '../ganchos/usarLaSala.ts';
import { irA } from '../navegar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { lasSeccionesQueSonDeBebidas } from './lasSeccionesDeBebidas.ts';
import { usarMiCarta } from '../ganchos/usarMiCarta.ts';

/** `mis_fichas`, lo que se lee aquí: el coste de cada plato, a quien lo ve. */
interface LasFichas {
  readonly conImportes: boolean;
  readonly platos: readonly { readonly id: string; readonly coste?: CosteDeLaBebida }[];
}

/**
 * **Ajustes del TPV › Productos › Bebidas** (0190, la parte 3): **la misma pantalla que Carta ›
 * Bebidas en Estook**, con los mismos datos. Lo que antes era «Monta tus bebidas» (T3 · 2 · 2) es
 * ahora «Añadir bebida» y sus tres caminos; lo que se añade aquí entra en el TPV en ese momento, en la
 * página de su tipo.
 *
 * Tocar una bebida abre su botón (la hoja de Productos: el precio, sus opciones y «Quitar del TPV»).
 * Si está en la carta y no en el TPV, se pone primero. Cambiarla de tipo se hace en Estook, donde se
 * monta la carta. **El lápiz de un tipo abre su sección del TPV**: quién lo prepara, su icono, su nombre
 * y el orden de sus productos (0199, parte 2, punto 11).
 */
export function LasBebidasDelTpv({
  botonera,
  alAbrirElBoton,
  alPonerEnElTpv,
  tipo,
}: {
  readonly botonera: LaBotonera;
  readonly alAbrirElBoton: (platoId: string) => void;
  /** Pone en el TPV lo que está en la carta y no tiene botón (`traer_de_la_carta`). */
  readonly alPonerEnElTpv: (platoId: string) => Promise<void>;
  /** El tipo que se abre, al venir de «Secciones» tocando el suyo. */
  readonly tipo: string | null;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const carta = usarMiCarta();
  const fichas = useQuery({
    queryKey: ['mis_fichas'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LasFichas>('mis_fichas');
      // Quien no ve Escandallos no ve costes: la lista sale con su precio, sin más.
      return respuesta.ok ? respuesta.datos : null;
    },
  });
  const dosis = usarLasDosisDeLaCasa(cliente);
  const [anadiendo, setAnadiendo] = useState<
    { readonly id: string; readonly saleAlFinal: boolean } | null | undefined
  >(undefined);
  const [cambiandoLasDosis, setCambiandoLasDosis] = useState(false);

  const bebidas = useMemo(
    () =>
      carta.data === undefined
        ? undefined
        : laParteDeLaCarta(soloLoDeLaCarta(carta.data), 'bebidas'),
    [carta.data],
  );
  /** La sección del TPV de cada tipo: la que abre su lápiz. */
  const paginaDelTipo = useMemo(
    () =>
      new Map(
        [...lasSeccionesQueSonDeBebidas(botonera.paginas, carta.data)].map(([pagina, seccion]) => [
          seccion,
          pagina,
        ]),
      ),
    [botonera.paginas, carta.data],
  );
  const costeDe = useMemo(() => {
    const mapa = new Map<string, CosteDeLaBebida>();
    if (fichas.data?.conImportes !== true) return mapa;
    for (const p of fichas.data.platos) if (p.coste !== undefined) mapa.set(p.id, p.coste);
    return mapa;
  }, [fichas.data]);
  const conBoton = useMemo(
    () => new Set(botonera.paginas.flatMap((p) => p.botones.map((b) => b.platoId))),
    [botonera.paginas],
  );

  async function refrescar() {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['mi_carta'] }),
      cache.invalidateQueries({ queryKey: ['mis_fichas'] }),
      cache.invalidateQueries({ queryKey: ['botonera'] }),
      cache.invalidateQueries({ queryKey: ['carta_de_la_sala'] }),
    ]);
  }

  if (carta.error instanceof FalloDeLaSala) return <ErrorEnCristiano error={carta.error.error} />;
  if (bebidas === undefined) return <Cargando que="tus bebidas" />;

  return (
    <div className="flex flex-col gap-e4">
      <div className="flex flex-wrap items-center gap-e3">
        <h1 className="text-pantalla font-bold">Bebidas</h1>
        {bebidas.puedeEditar && (
          <div className="ml-auto flex flex-wrap gap-e2">
            <Boton
              tono="secundario"
              onClick={() => {
                setCambiandoLasDosis(true);
              }}
            >
              {elTextoDeLasDosis(dosis.datos)}
            </Boton>
            <Boton
              tono="principal"
              icono={<IconoAnadir size={18} />}
              onClick={() => {
                setAnadiendo(null);
              }}
            >
              Añadir bebida
            </Boton>
          </div>
        )}
      </div>

      <BebidasPorTipos
        datos={bebidas}
        costeDe={costeDe}
        veCostes={fichas.data?.conImportes === true}
        tipoInicial={tipo}
        tieneLapiz={(id) => paginaDelTipo.has(id)}
        alEditarTipo={({ id }) => {
          const pagina = paginaDelTipo.get(id);
          if (pagina !== undefined) irA(`ajustes/productos/seccion/${pagina}`);
        }}
        alAbrir={(b) => {
          if (conBoton.has(b.id)) {
            alAbrirElBoton(b.id);
            return;
          }
          void alPonerEnElTpv(b.id).then(() => {
            alAbrirElBoton(b.id);
          });
        }}
        alAnadir={(seccionId) => {
          const suya = bebidas.secciones.find((s) => s.id === seccionId);
          setAnadiendo(
            suya === undefined ? null : { id: suya.id, saleAlFinal: suya.saleAlFinal === true },
          );
        }}
      />

      {anadiendo !== undefined && (
        <AnadirBebida
          cliente={cliente}
          seccion={anadiendo}
          alCerrar={() => {
            setAnadiendo(undefined);
          }}
          alAnadida={refrescar}
        />
      )}
      {cambiandoLasDosis && (
        <DosisDeLasCopas
          cliente={cliente}
          alCerrar={() => {
            setCambiandoLasDosis(false);
          }}
          alCambiadas={async () => {
            await Promise.all([dosis.otraVez(), refrescar()]);
          }}
        />
      )}
    </div>
  );
}
