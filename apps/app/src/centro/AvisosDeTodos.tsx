import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { enumerar } from '@estook/dominio';
import { IconoFlechaDerecha, IconoSinConexion } from '@estook/iconos';
import { EstadoVacio, usarElReloj } from '@estook/ui';
import { cuandoEnLaLista } from '../chat/contrato.ts';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn, usarLosMios, usarMisRestaurantes } from '../ganchos/usarElCentro.ts';
import { usarLeerAvisos, usarMisAvisos, type UnAviso } from '../ganchos/usarLosAvisos.ts';
import { Cabeza, Hueco, Marca } from './Piezas.tsx';

interface LosDeUno {
  readonly id: string | null;
  readonly nombre: string;
  readonly sinLeer: number;
  readonly avisos: readonly UnAviso[];
}

/**
 * Los avisos de todos, cada uno debajo de su restaurante (lámina 11). Tocarlo entra en él y abre lo que toca;
 * al volver, se sigue aquí.
 */
export function AvisosDeTodos() {
  const enMovil = usarElAncho() === 'movil';
  const navegar = useNavigate();
  const entrarEn = usarEntrarEn();
  const mios = usarLosMios();
  const enSuOrden = usarMisRestaurantes().data?.restaurantes;
  const consulta = usarMisAvisos(true);
  const leer = usarLeerAvisos();
  const [solo, setSolo] = useState<string | null>(null);
  const ahora = new Date(usarElReloj(60_000));
  const datos = consulta.data;

  const grupos = useMemo((): readonly LosDeUno[] => {
    if (datos === undefined) return [];
    const puesto = (id: string | null) => {
      const donde = (enSuOrden ?? mios).findIndex((r) => r.id === id);
      return donde === -1 ? Number.MAX_SAFE_INTEGER : donde;
    };
    const suyos = mios.map((l) => ({
      id: l.id,
      nombre: l.nombre,
      avisos: datos.avisos.filter((a) => a.localId === l.id),
    }));
    const deLaEmpresa = {
      id: null,
      nombre: 'De tu empresa',
      avisos: datos.avisos.filter((a) => a.localId === null),
    };
    return [...suyos, deLaEmpresa]
      .filter((g) => g.avisos.length > 0)
      .map((g) => ({
        ...g,
        sinLeer: Math.max(
          g.avisos.filter((a) => !a.leido).length,
          // Con más de los que se enseñan, el número es el de verdad.
          g.avisos.some((a) => !a.leido)
            ? (datos.porLocal?.find((l) => l.localId === g.id)?.sinLeer ?? 0)
            : 0,
        ),
      }))
      .sort(
        (a, b) =>
          Number(b.sinLeer > 0) - Number(a.sinLeer > 0) ||
          // El mismo orden que en el Resumen: el que más lo necesita, delante.
          puesto(a.id) - puesto(b.id),
      );
  }, [datos, mios, enSuOrden]);

  const conAlgo = grupos.filter((g) => g.sinLeer > 0);
  const sinLeer = conAlgo.reduce((n, g) => n + g.sinLeer, 0);
  const seVen = grupos.filter((g) => solo === null || g.id === solo);

  function abrir(aviso: UnAviso) {
    if (!aviso.leido) void leer([aviso.id]);
    if (aviso.localId === null) void navegar(aviso.ir ?? '/');
    else void entrarEn(aviso.localId, aviso.ir);
  }

  const marcarTodo = sinLeer > 0 && (
    <button
      type="button"
      className="cc-boton chico"
      onClick={() => {
        setSolo(null);
        void leer();
      }}
    >
      {enMovil ? 'Todo leído' : 'Marcar todo como leído'}
    </button>
  );

  return (
    <div className="cc">
      <Cabeza
        titulo="Avisos"
        {...(enMovil || datos === undefined
          ? {}
          : {
              frase:
                sinLeer === 0
                  ? 'Todo visto'
                  : `${String(sinLeer)} sin leer, en ${
                      conAlgo.length === 1
                        ? (conAlgo[0]?.nombre ?? '')
                        : conAlgo.length === 2
                          ? enumerar(conAlgo.map((g) => g.nombre))
                          : `${String(conAlgo.length)} restaurantes`
                    }`,
            })}
      >
        {marcarTodo}
      </Cabeza>
      {!enMovil && conAlgo.length > 1 && (
        <div className="cc-filtros" role="group" aria-label="De qué restaurante">
          <button
            type="button"
            className="cc-filtro"
            aria-pressed={solo === null}
            onClick={() => {
              setSolo(null);
            }}
          >
            Todos · {sinLeer}
          </button>
          {[...conAlgo]
            .sort((a, b) => b.sinLeer - a.sinLeer)
            .map((g) => (
              <button
                key={g.id ?? 'empresa'}
                type="button"
                className="cc-filtro"
                aria-pressed={solo === g.id && solo !== null}
                onClick={() => {
                  setSolo(g.id);
                }}
              >
                {g.nombre} · {g.sinLeer}
              </button>
            ))}
        </div>
      )}
      {consulta.isError && (
        <div className="cc-aviso rojo" role="alert">
          <IconoSinConexion size={22} />
          <div className="cuerpo">
            <strong>No han llegado tus avisos</strong>
            <span>Comprueba tu conexión y vuelve a probar.</span>
          </div>
          <button
            type="button"
            className="cc-boton chico"
            onClick={() => {
              void consulta.refetch();
            }}
          >
            Reintentar
          </button>
        </div>
      )}
      {datos === undefined && !consulta.isError && (
        <div className="cc-tarjeta">
          <p role="status" className="sr-only">
            Cargando tus avisos
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="cc-fila">
              <span className="cuerpo flex flex-col gap-e2">
                <Hueco ancho={260} alto={15} />
                <Hueco ancho={180} alto={12} />
              </span>
            </div>
          ))}
        </div>
      )}
      {datos !== undefined && grupos.length === 0 && (
        <EstadoVacio
          compacto
          dibujo="todo-en-orden"
          titulo="Todo al día"
          frase="Aquí llega lo que pasa en cada restaurante y tienes que saber: una subida de precio, una caja que no cuadra, un pedido que no llega."
          sinAccionPorque="No hay nada que hacer aquí."
        />
      )}
      {seVen.map((g) => (
        <section key={g.id ?? 'empresa'} aria-label={g.nombre} className="cc-tarjeta">
          <header>
            {g.id !== null && <Marca id={g.id} nombre={g.nombre} tamano={enMovil ? 28 : 30} />}
            <h2 className="min-w-0 truncate">{g.nombre}</h2>
            {g.sinLeer > 0 && (
              <span className="cc-numero">
                {g.sinLeer}
                <span className="sr-only"> sin leer</span>
              </span>
            )}
            {!enMovil && g.id !== null && (
              <button
                type="button"
                aria-label={`Entrar en ${g.nombre}`}
                className="-my-e2 ml-auto inline-flex min-h-toque items-center gap-e2 text-[calc(14px*var(--e))] font-medium text-texto-suave hover:text-texto"
                onClick={() => {
                  if (g.id !== null) void entrarEn(g.id);
                }}
              >
                Entrar
                <IconoFlechaDerecha size={16} />
              </button>
            )}
          </header>
          <ul>
            {g.avisos.map((aviso) => (
              <li key={aviso.id}>
                <button
                  type="button"
                  className="cc-fila"
                  onClick={() => {
                    abrir(aviso);
                  }}
                >
                  {(!enMovil || !aviso.leido) && (
                    <span
                      {...(aviso.leido
                        ? { 'aria-hidden': true }
                        : { role: 'img', 'aria-label': 'Sin leer' })}
                      className={`size-[9px] shrink-0 rounded-redondo ${aviso.leido ? '' : 'bg-naranja'}`}
                    />
                  )}
                  <span className="cuerpo">
                    <span className={`nombre${aviso.leido ? ' !font-normal' : ' !font-bold'}`}>
                      {aviso.titulo}
                    </span>
                    {aviso.detalle !== null && (
                      <span className="de line-clamp-2">{aviso.detalle}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-[calc(13px*var(--e))] tabular-nums text-texto-suave">
                    {cuandoEnLaLista(aviso.cuando, ahora)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
