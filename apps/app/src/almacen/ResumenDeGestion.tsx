import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  deCuantoACuanto,
  diaYMes,
  fechaEnElLocal,
  fechaOperativa,
  masDias,
  nombreDelDia,
  plural,
  type FechaOperativa,
} from '@estook/dominio';
import { IconoCamara, IconoFlechaDerecha } from '@estook/iconos';
import { puedeEditar, puedeVer } from '@estook/permisos';
import { clases } from '@estook/ui';
import type { CompararPrecios } from '../compras/contrato.ts';
import type { MisFichas } from '../escandallos/contrato.ts';
import { usarElHuecoDeLosBotones } from '../ganchos/laCabecera.ts';
import { usarAccion } from '../ganchos/usarAccion.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { euros } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { conUnidadDeUso, type AlmacenHoy, type ProductoEnLista } from './contrato.ts';
import type { ElFoodCostReal } from './contratoDeLaDesviacion.ts';
import type { ElInventario } from './contratoDelInventario.ts';
import '../centro/centro.css';
import './resumen-de-gestion.css';

/** Cuántos se enseñan en cada lista antes de «Ver todos». */
const A_LA_VISTA = 3;

/**
 * **El Almacén, cuando no baja solo** (0232, lámina 10): sin las ventas de cada plato, lo gastado se sabe
 * contando. Arriba, contar; después, lo gastado entre los dos últimos recuentos, lo que falta por pedir
 * **según el último**, y lo que más ha subido.
 */
export function ResumenDeGestion({
  hoy,
  alAbrirProducto,
}: {
  readonly hoy: AlmacenHoy;
  readonly alAbrirProducto: (id: string) => void;
}) {
  const { permisos } = usarSesion();
  const conPrecios = puedeVer(permisos, 'dato.precio_de_compra');
  const conVentas = puedeVer(permisos, 'dato.ventas');
  const inventario = usarLectura<ElInventario>('el_inventario');
  const gastado = usarLectura<ElFoodCostReal>('el_food_cost_real', {}, conPrecios && conVentas);
  const precios = usarLectura<CompararPrecios>('comparar_precios', {}, conPrecios);

  // En la hora del aparato, como las demás fechas de los inventarios.
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const ultimo = inventario.data?.cerrados.find((i) => i.estado === 'cerrado')?.contadoEn;
  const contadoEl = ultimo === undefined ? null : fechaEnElLocal(new Date(ultimo), zona);

  return (
    <div className="cc">
      <Botones />
      {inventario.data !== undefined && (
        <p className="ga-ultimo">{elUltimoRecuento(contadoEl, inventario.data.hoy)}</p>
      )}
      {conPrecios && conVentas && <LoGastado f={gastado.data ?? null} fallo={gastado.isError} />}
      <div className="ga-dos">
        <PorPedir productos={hoy.atencion} contadoEl={contadoEl} alAbrir={alAbrirProducto} />
        {conPrecios && (
          <LoQueMasHaSubido precios={precios.data ?? null} alAbrir={alAbrirProducto} />
        )}
      </div>
    </div>
  );
}

/** «Último recuento: lunes 14, hace 11 días». */
function elUltimoRecuento(contadoEl: FechaOperativa | null, hoy: string): string {
  if (contadoEl === null) return 'Todavía no se ha contado ninguna vez';
  const dia = `${nombreDelDia(contadoEl)} ${String(Number(contadoEl.slice(8)))}`;
  if (contadoEl === hoy) return 'Último recuento: hoy';
  if (contadoEl === masDias(fechaOperativa(hoy), -1)) return 'Último recuento: ayer';
  const dias = Math.trunc((Date.parse(hoy) - Date.parse(contadoEl)) / 86_400_000);
  return dias > 27
    ? `Último recuento: ${diaYMes(contadoEl)}, hace ${plural(dias, 'día', 'días')}`
    : `Último recuento: ${dia}, hace ${plural(dias, 'día', 'días')}`;
}

/** Las dos cosas que alimentan este almacén: el albarán y contar. Junto al título. */
function Botones() {
  const navegar = useNavigate();
  const recibir = usarAccion('recibir');
  const contar = usarAccion('hacer-recuento');
  const hueco = usarElHuecoDeLosBotones(recibir !== null || contar !== null);
  if (hueco === null) return null;
  return createPortal(
    <div className="cc ga-botones">
      {recibir !== null && (
        <button
          type="button"
          className="cc-boton"
          onClick={() => {
            void navegar('/almacen/compras/pedidos?registrar=foto');
          }}
        >
          <IconoCamara size={18} />
          Foto de un albarán
        </button>
      )}
      {contar !== null && (
        <button
          type="button"
          className="cc-boton principal"
          onClick={() => {
            void navegar(contar.ir);
          }}
        >
          Contar
        </button>
      )}
    </div>,
    hueco,
  );
}

function LoGastado({ f, fallo }: { readonly f: ElFoodCostReal | null; readonly fallo: boolean }) {
  const { permisos } = usarSesion();
  const fichas = usarLectura<MisFichas>(
    'mis_fichas',
    {},
    puedeVer(permisos, 'app.escandallos') && puedeVer(permisos, 'dato.coste_de_plato'),
  );
  if (fallo) return null;
  if (f === null) {
    return (
      <div className="cc-tarjeta ga-gastado" aria-hidden>
        <span className="cc-hueco" style={{ width: 220, height: 18 }} />
        <span className="cc-hueco" style={{ width: '100%', height: 44, marginTop: 14 }} />
      </div>
    );
  }
  if (f.inventarios === null) {
    return (
      <section className="cc-tarjeta ga-gastado">
        <h2>Lo que se gasta, contando</h2>
        <p className="de">
          Cuenta el almacén dos veces, en días distintos, y aquí sale lo gastado entre una y otra:
          lo que había, más lo comprado, menos lo que queda.
        </p>
      </section>
    );
  }
  const partes = [
    { que: 'Había', signo: '', valor: f.habiaCentimos },
    { que: 'Se compró', signo: '+', valor: f.comprasCentimos },
    { que: 'Quedaba', signo: '−', valor: f.quedaCentimos },
    // Lo que salió sin ser del servicio: para que la suma cuadre a la vista.
    ...(f.traspasosCentimos + f.aparteCentimos === 0
      ? []
      : [
          {
            que: 'Traspasos y otros usos',
            signo: '−',
            valor: f.traspasosCentimos + f.aparteCentimos,
          },
        ]),
  ];
  const recetas = fichas.data?.cifras.foodCostMedio ?? null;
  return (
    <section className="cc-tarjeta ga-gastado">
      <h2>
        <span className="con-sitio">Lo gastado entre los dos últimos recuentos</span>
        <span className="en-corto">Lo gastado, {enCorto(f.desde, f.hasta)}</span>
      </h2>
      <p className="de con-sitio">{entreQueDias(f.desde, f.hasta)}</p>
      <div className="cuenta">
        <dl>
          {partes.map((p) => (
            <div key={p.que}>
              {p.signo !== '' && <i aria-hidden>{p.signo}</i>}
              <dt>{p.que}</dt>
              <dd>{euros(p.valor)}</dd>
            </div>
          ))}
          <div className="total">
            <i aria-hidden>=</i>
            <dt>Se gastó</dt>
            <dd>{euros(f.consumoRealCentimos)}</dd>
          </div>
        </dl>
        <LaComparacion f={f} recetas={recetas} />
      </div>
    </section>
  );
}

/** Cuánto es de lo vendido y, al lado, lo que dan las recetas de media. Con días sin total, se dice. */
function LaComparacion({
  f,
  recetas,
}: {
  readonly f: ElFoodCostReal;
  readonly recetas: number | null;
}) {
  if (f.real === null || f.ventasSinImpuestoCentimos === null) {
    return (
      <p className="frase">
        Pon los totales de esos días en Cuentas y verás qué parte es de lo vendido.
      </p>
    );
  }
  if (f.faltanDiasDeCaja > 0) {
    return (
      <p className="frase">
        {f.faltanDiasDeCaja === 1
          ? 'Falta el total de 1 día'
          : `Faltan los totales de ${String(f.faltanDiasDeCaja)} días`}
        : ponlos en Cuentas y verás qué parte es de lo vendido.
      </p>
    );
  }
  const parte = String(Math.trunc(f.real + 0.5));
  if (recetas === null) {
    return (
      <p className="frase">
        <strong>{parte} % de lo vendido.</strong>
      </p>
    );
  }
  const diferencia = Math.trunc((f.ventasSinImpuestoCentimos * (f.real - recetas)) / 100);
  const deMas = diferencia > 0 && f.real - recetas >= 1;
  return (
    <p className="frase">
      <strong className={deMas ? 'mal' : 'bien'}>{parte} % de lo vendido.</strong> Tus recetas dan
      un {Math.trunc(recetas + 0.5)}
      {'\u00a0'}% de media
      {deMas ? `: la diferencia son ${euros(diferencia)}.` : '.'}
    </p>
  );
}

/** «Del 7 al 14 de diciembre». */
function entreQueDias(desde: string, hasta: string): string {
  const [a, b] = [diaYMes(fechaOperativa(desde)), diaYMes(fechaOperativa(hasta))];
  return desde.slice(0, 7) === hasta.slice(0, 7)
    ? `Del ${String(Number(desde.slice(8)))} al ${b}`
    : `Del ${a} al ${b}`;
}

/** «del 7 al 14», o «del 28 de noviembre al 5 de diciembre». */
function enCorto(desde: string, hasta: string): string {
  return desde.slice(0, 7) === hasta.slice(0, 7)
    ? `del ${String(Number(desde.slice(8)))} al ${String(Number(hasta.slice(8)))}`
    : entreQueDias(desde, hasta).replace('Del', 'del');
}

function PorPedir({
  productos,
  contadoEl,
  alAbrir,
}: {
  readonly productos: readonly ProductoEnLista[];
  readonly contadoEl: string | null;
  readonly alAbrir: (id: string) => void;
}) {
  const { permisos } = usarSesion();
  const navegar = useNavigate();
  const puedePedir = puedeEditar(permisos, 'accion.enviar_pedidos');
  const [todos, setTodos] = useState(false);
  return (
    <section className="cc-tarjeta">
      <header>
        <h2>Por pedir</h2>
        <span className="ga-segun">
          {contadoEl === null ? (
            'Según lo apuntado'
          ) : (
            <>
              <span className="con-sitio">
                Según el recuento del {String(Number(contadoEl.slice(8)))}
              </span>
              <span className="en-corto">Del día {String(Number(contadoEl.slice(8)))}</span>
            </>
          )}
        </span>
      </header>
      {productos.length === 0 ? (
        <p className="ga-nada">Todo por encima de su mínimo.</p>
      ) : (
        <ul>
          {(todos ? productos : productos.slice(0, A_LA_VISTA)).map((p) => (
            <li key={p.id} className="cc-fila">
              <button
                type="button"
                className="cuerpo text-left"
                aria-label={`${p.nombre}: ver la ficha`}
                onClick={() => {
                  alAbrir(p.id);
                }}
              >
                <span className="que">{p.nombre}</span>
                <span className="porque con-sitio">
                  Quedaban {conUnidadDeUso(p.cantidad, p.unidadDeUso)}
                  {p.minimo === null ? '' : ` · mínimo, ${conUnidadDeUso(p.minimo, p.unidadDeUso)}`}
                </span>
              </button>
              {puedePedir && p.proveedorId !== null && (
                <button
                  type="button"
                  className="cc-boton chico con-sitio"
                  aria-label={`Pedir ${p.nombre}`}
                  onClick={() => {
                    void navegar(`/almacen/compras/pedidos?pedir=${p.proveedorId ?? ''}`);
                  }}
                >
                  Pedir
                </button>
              )}
              <IconoFlechaDerecha
                size={18}
                className={clases(puedePedir && p.proveedorId !== null && 'en-corto')}
              />
            </li>
          ))}
        </ul>
      )}
      <VerTodos cuantos={productos.length} todos={todos} alCambiar={setTodos} />
    </section>
  );
}

function LoQueMasHaSubido({
  precios,
  alAbrir,
}: {
  readonly precios: CompararPrecios | null;
  readonly alAbrir: (id: string) => void;
}) {
  const [todos, setTodos] = useState(false);
  if (precios === null) return null;
  const suben = precios.suben;
  return (
    <section className="cc-tarjeta">
      <header>
        <h2>Lo que más ha subido</h2>
        <span className="ga-segun">En un mes</span>
      </header>
      {suben.length === 0 ? (
        <p className="ga-nada">Ningún precio ha subido.</p>
      ) : (
        <ul>
          {(todos ? suben : suben.slice(0, A_LA_VISTA)).map((s) => (
            <li key={`${s.productoId}-${s.proveedorId}`}>
              <button
                type="button"
                className="cc-fila"
                onClick={() => {
                  alAbrir(s.productoId);
                }}
              >
                <span className="cuerpo">
                  <span className="que">{s.producto}</span>
                  <span className="porque">{conMayuscula(deCuantoACuanto(s.dePrecioAPrecio))}</span>
                </span>
                <span className="cifra mal">{s.variacion}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <VerTodos cuantos={suben.length} todos={todos} alCambiar={setTodos} />
    </section>
  );
}

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

function VerTodos({
  cuantos,
  todos,
  alCambiar,
}: {
  readonly cuantos: number;
  readonly todos: boolean;
  readonly alCambiar: (todos: boolean) => void;
}) {
  if (cuantos <= A_LA_VISTA) return null;
  return (
    <button
      type="button"
      className="ga-todos"
      aria-expanded={todos}
      onClick={() => {
        alCambiar(!todos);
      }}
    >
      {todos ? 'Ver menos' : `Ver todos · ${String(cuantos - A_LA_VISTA)} más`}
    </button>
  );
}
