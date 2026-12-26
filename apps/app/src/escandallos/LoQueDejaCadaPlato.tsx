import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { deCuantoACuanto } from '@estook/dominio';
import { IconoAnadir, IconoAtencion, IconoFlechaAbajo } from '@estook/iconos';
import { clases } from '@estook/ui';
import { comoDinero } from '../almacen/contrato.ts';
import { usarElHuecoDeLosBotones } from '../ganchos/laCabecera.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import type { MisFichas, QueFicha, QueHaCambiado } from './contrato.ts';
import '../centro/centro.css';
import './lo-que-deja.css';

const ORDENES = {
  menos_que_antes: 'Primero, los que dejan menos que hace un mes',
  deja_menos: 'Primero, los que dejan menos',
  deja_mas: 'Primero, los que dejan más',
  nombre: 'Por su nombre',
} as const;
type Orden = keyof typeof ORDENES;

/** Menos de esto es un redondeo, no una noticia. */
const SE_NOTA_DESDE = 20;

interface UnaFila {
  readonly id: string;
  readonly nombre: string;
  readonly precio: number;
  readonly cuesta: number;
  readonly deja: number;
  /** Lo que deja de más o de menos que hace un mes. */
  readonly cambia: number;
}

function lasFilas(datos: MisFichas, cambios: QueHaCambiado | undefined): readonly UnaFila[] {
  const deAntes = new Map((cambios?.platos ?? []).map((p) => [p.id, p]));
  return datos.platos.flatMap((p) => {
    const { costeCentimos, precioCentimos, dejaCentimos } = p.coste ?? {};
    if (!p.tieneFicha || costeCentimos == null || precioCentimos == null || dejaCentimos == null) {
      return [];
    }
    const dejaba = deAntes.get(p.id)?.dejabaCentimos ?? dejaCentimos;
    return [
      {
        id: p.id,
        nombre: p.nombre,
        precio: precioCentimos,
        cuesta: costeCentimos,
        deja: dejaCentimos,
        cambia: dejaCentimos - dejaba,
      },
    ];
  });
}

function enOrden(filas: readonly UnaFila[], orden: Orden): readonly UnaFila[] {
  const porNombre = (a: UnaFila, b: UnaFila) => a.nombre.localeCompare(b.nombre, 'es');
  const como: Record<Orden, (a: UnaFila, b: UnaFila) => number> = {
    menos_que_antes: (a, b) => a.cambia - b.cambia || a.deja - b.deja,
    deja_menos: (a, b) => a.deja - b.deja,
    deja_mas: (a, b) => b.deja - a.deja,
    nombre: porNombre,
  };
  return [...filas].sort((a, b) => como[orden](a, b) || porNombre(a, b));
}

const conSigno = (c: number) =>
  c > 0 ? `+${comoDinero(c)}` : c < 0 ? `−${comoDinero(-c)}` : comoDinero(0);

/**
 * **Lo que deja cada plato** (0232, lámina 14): no necesita ventas, sale de la receta, del precio y de lo
 * que cobra el proveedor. Primero, los que dejan menos que hace un mes, con el ingrediente que lo explica.
 */
export function LoQueDejaCadaPlato({
  datos,
  alAbrir,
}: {
  readonly datos: MisFichas;
  readonly alAbrir: (ficha: QueFicha) => void;
}) {
  const navegar = useNavigate();
  const [orden, setOrden] = useState<Orden>('menos_que_antes');
  const cambios = usarLectura<QueHaCambiado>('que_ha_cambiado', { dias: '30' });
  const hueco = usarElHuecoDeLosBotones(datos.puedeEditar);
  const filas = enOrden(lasFilas(datos, cambios.data), orden);
  const con = datos.cifras.platos - datos.cifras.sinFicha;
  const peor = enOrden(filas, 'menos_que_antes')[0];
  const porQue = cambios.data?.platos.find((p) => p.id === peor?.id);
  const abrir = (id: string) => {
    alAbrir({ tipo: 'plato', id });
  };

  return (
    <div className="cc">
      {hueco !== null &&
        createPortal(
          <div className="cc">
            <button
              type="button"
              className="cc-boton principal"
              onClick={() => {
                void navegar('/escandallos/escandallos/carta?hacer=anadir-plato');
              }}
            >
              <IconoAnadir size={18} />
              Nuevo escandallo
            </button>
          </div>,
          hueco,
        )}
      <p className="ld-cuantos">
        {con === 1 ? '1 plato con su receta' : `${String(con)} platos con su receta`}
        {datos.cifras.sinFicha === 0 ? '' : ` · ${String(datos.cifras.sinFicha)} sin ella`}
      </p>

      {filas.length > 0 && (
        <section className="cc-tarjeta">
          <header>
            <h2>Lo que deja cada plato</h2>
            <label className="cc-elegir ld-orden">
              <span className="sr-only">Orden</span>
              <select
                value={orden}
                onChange={(e) => {
                  setOrden(e.target.value as Orden);
                }}
              >
                {(Object.keys(ORDENES) as Orden[]).map((o) => (
                  <option key={o} value={o}>
                    {ORDENES[o]}
                  </option>
                ))}
              </select>
              <span aria-hidden>{ORDENES[orden]}</span>
              <IconoFlechaAbajo size={16} />
            </label>
          </header>
          <table className="cc-tabla ld-tabla">
            <thead>
              <tr>
                <th>Plato</th>
                <th className="num">Precio en carta</th>
                <th className="num">Cuesta</th>
                <th className="num">Deja, sin IVA</th>
                <th className="num">En un mes</th>
                <th>
                  <span className="sr-only">Abrir</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr
                  key={f.id}
                  className="se-toca"
                  onClick={() => {
                    abrir(f.id);
                  }}
                >
                  <td>{f.nombre}</td>
                  <td className="num">{comoDinero(f.precio)}</td>
                  <td className="num">{comoDinero(f.cuesta)}</td>
                  <td className="num deja">{comoDinero(f.deja)}</td>
                  <td className={clases('num', f.cambia <= -SE_NOTA_DESDE ? 'mal' : 'suave')}>
                    {conSigno(f.cambia)}
                  </td>
                  <td className="num">
                    <button
                      type="button"
                      className="cc-boton chico"
                      aria-label={`Ver ${f.nombre}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        abrir(f.id);
                      }}
                    >
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* En el móvil, la misma lista en dos líneas. */}
          <ul className="ld-lista">
            {filas.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  className="cc-fila"
                  onClick={() => {
                    abrir(f.id);
                  }}
                >
                  <span className="cuerpo">
                    <span className="que">{f.nombre}</span>
                    <span className="porque">
                      {comoDinero(f.precio)} · cuesta {comoDinero(f.cuesta)}
                    </span>
                  </span>
                  <span className="cifra">
                    <b>{comoDinero(f.deja)}</b>
                    <span className={f.cambia <= -SE_NOTA_DESDE ? 'mal' : 'suave'}>
                      {conSigno(f.cambia)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {peor !== undefined && peor.cambia <= -SE_NOTA_DESDE && (
        <div className="cc-aviso ambar">
          <IconoAtencion size={20} />
          <div className="cuerpo">
            <strong>
              {peor.nombre} deja {comoDinero(-peor.cambia)} menos que hace un mes
            </strong>
            <span>
              {porQue?.porQue?.dePrecioAPrecio == null
                ? ''
                : `${porQue.porQue.nombre} ha pasado ${deCuantoACuanto(porQue.porQue.dePrecioAPrecio)}. `}
              Con el precio de hoy en carta, deja {comoDinero(peor.deja)}.
            </span>
          </div>
          <button
            type="button"
            className="cc-boton chico"
            onClick={() => {
              abrir(peor.id);
            }}
          >
            Ver el plato
          </button>
        </div>
      )}
    </div>
  );
}
