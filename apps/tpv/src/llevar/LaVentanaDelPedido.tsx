import { elCambioDelRepartidor } from '@estook/dominio';
import {
  IconoBien,
  IconoCajon,
  IconoCerrar,
  IconoCobrar,
  IconoEditar,
  IconoEntrar,
  IconoImprimir,
  IconoModoCocina,
  IconoMovil,
} from '@estook/iconos';
import { Hoja } from '@estook/ui';
import type { PedidoParaLlevar } from '../datos/tipos.ts';
import { euros, eurosConSimbolo, laHora } from '../logica/texto.ts';
import { irALaMesa } from '../navegar.ts';
import { ElBotonDeAcabados, ElNumero, type LoQueSeHaceConEl } from './ElResguardo.tsx';
import { elTipo, hablaDeAlergia, NOMBRE_DEL_TIPO } from './lasFases.ts';
import { elNombreDelPedido } from './logica.ts';
import { ElCodigoDeGlovo, LaAlergiaDeGlovo, LogoDeGlovo, PagoEnLaRecogida } from './LoDeGlovo.tsx';
import { LogoDeUber } from './LoDeUber.tsx';

/**
 * **La ventana de un pedido** (Richi, 30-dic: «dando click al pedido que te muestre más información»; 0253,
 * maqueta aprobada): por dónde va, a dónde va —la calle en grande, el piso y la nota—, el teléfono, todo lo
 * que lleva con su precio y cómo paga. Desde aquí se cambian los datos, se vuelve a imprimir y se abre la
 * cuenta. Arriba y abajo, siempre a mano; lo de en medio se desplaza.
 */
export function LaVentanaDelPedido({
  p,
  enCurso,
  haciendo,
  hacer,
  alCambiar,
  alReimprimir,
  alCerrar,
}: {
  readonly p: PedidoParaLlevar;
  /** Lo está haciendo la cocina: el botón es «Pedido listo». Programado, ninguno. */
  readonly enCurso: boolean;
  readonly haciendo: boolean;
  readonly hacer: LoQueSeHaceConEl;
  /** Nulo: es de una plataforma, o la API aún no sabe. */
  readonly alCambiar: (() => void) | null;
  readonly alReimprimir: (() => void) | null;
  readonly alCerrar: () => void;
}) {
  const tipo = elTipo(p);
  const nombre = p.nombre === null ? NOMBRE_DEL_TIPO[tipo] : elNombreDelPedido(p);
  const deFuera = tipo === 'uber_eats' || tipo === 'glovo';
  const aCasa = tipo === 'domicilio';
  const cambio = elCambioDelRepartidor(p.pagaCon, p.pendienteCentimos);
  const pasos = [
    { que: 'Pedido', hora: p.mandadoEn ?? p.abiertoEn, si: true },
    { que: 'Listo', hora: p.listoEn, si: p.listo },
    {
      que: aCasa || p.glovo?.quienLoLleva === 'local' ? 'Entregado' : 'Recogido',
      hora: null,
      si: false,
    },
  ];
  const forma = p.formaPrevista;
  const Dibujo = forma === 'tarjeta' ? IconoCobrar : forma === 'bizum' ? IconoMovil : IconoCajon;
  const paga =
    forma === 'tarjeta'
      ? 'Paga con tarjeta'
      : forma === 'bizum'
        ? 'Paga por Bizum'
        : `Paga en efectivo${p.pagaCon === null ? '' : `, con ${euros(p.pagaCon).replace(/,00$/, '')} €`}`;

  return (
    <Hoja
      abierta
      enMedio
      amplia
      titulo={nombre}
      alCerrar={alCerrar}
      cabecera={
        <header className="flex items-center gap-e3 px-[18px] pb-e3 pt-e4">
          {tipo === 'uber_eats' ? (
            <LogoDeUber tam={44} />
          ) : tipo === 'glovo' ? (
            <LogoDeGlovo tam={44} />
          ) : (
            <ElNumero
              tipo={tipo}
              numero={p.numero}
              clase="grid h-11 min-w-11 shrink-0 place-items-center rounded-[13px] px-2 letra-[21px] font-extrabold tracking-[-0.02em] text-white"
            />
          )}
          <h2 className="min-w-0 flex-1 letra-[20px] font-extrabold leading-[1.2]">
            <span className="[overflow-wrap:anywhere]">{nombre}</span>
            <small className="mt-[2px] block letra-[13.5px] font-semibold text-texto-tenue">
              {tipo === 'rapida'
                ? 'Rápida, para llevar'
                : tipo === 'recoge'
                  ? 'Lo recoge en el local'
                  : deFuera
                    ? `${NOMBRE_DEL_TIPO[tipo]} · #${p.codigo ?? ''}`
                    : 'A domicilio'}
            </small>
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={alCerrar}
            className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[var(--relieve-fuerte)]"
          >
            <IconoCerrar size={20} aria-hidden />
          </button>
        </header>
      }
      pie={
        <div className="flex flex-wrap gap-[10px]">
          {alReimprimir !== null && (
            <button
              type="button"
              disabled={haciendo}
              onClick={alReimprimir}
              className={`${BOTON_DEL_PIE} flex-1 bg-[var(--relieve-fuerte)]`}
            >
              <IconoImprimir size={18} aria-hidden />
              Reimprimir
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              irALaMesa(p.cuentaId);
            }}
            className={`${BOTON_DEL_PIE} flex-1 bg-[var(--relieve-fuerte)]`}
          >
            <IconoEntrar size={18} aria-hidden />
            Abrir la cuenta
          </button>
          {enCurso ? (
            <button
              type="button"
              disabled={haciendo}
              onClick={() => {
                hacer.alListo(p);
              }}
              className="boton-del-resguardo de-cocina en-la-ventana"
            >
              <IconoModoCocina size={18} aria-hidden />
              Pedido listo
            </button>
          ) : p.listo ? (
            <ElBotonDeAcabados p={p} haciendo={haciendo} hacer={hacer} clase="en-la-ventana" />
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-[14px]">
        <ol aria-label="Por dónde va" className="camino-del-pedido">
          {pasos.map((x) => (
            <li key={x.que} className={x.si ? 'si' : undefined}>
              <b>{x.que}</b>
              {x.si && x.hora !== null ? laHora(x.hora) : '·'}
            </li>
          ))}
        </ol>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            {aCasa && (
              <Caja titulo="Dónde va">
                <b className="block letra-[22px] font-extrabold leading-[1.15] [overflow-wrap:anywhere]">
                  {p.direccion}
                </b>
                {p.piso !== null && (
                  <span className="mt-[3px] block letra-[17px] font-bold">{p.piso}</span>
                )}
                {p.nota !== null && (
                  <span className="mt-2 block letra-[14.5px] font-bold text-atencion">
                    {p.nota}
                  </span>
                )}
              </Caja>
            )}
            {p.telefono !== null && (
              <Caja titulo="Teléfono">
                <a
                  href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`}
                  className="block letra-[22px] font-extrabold leading-[1.15] tabular-nums"
                >
                  {p.telefono}
                </a>
              </Caja>
            )}
            {p.glovo != null && p.glovo.codigoDeRecogida !== null && (
              <div className="flex">
                <ElCodigoDeGlovo codigo={p.glovo.codigoDeRecogida} tam="grande" />
              </div>
            )}
            {p.glovo != null && <LaAlergiaDeGlovo alergia={p.glovo.alergia} />}
            {alCambiar !== null && (
              <button
                type="button"
                onClick={alCambiar}
                className={`${BOTON_DEL_PIE} w-full bg-[var(--relieve-fuerte)]`}
              >
                <IconoEditar size={18} aria-hidden />
                Cambiar los datos
              </button>
            )}
          </div>
          <Caja titulo="Lo que lleva">
            <ul className="font-semibold">
              {p.platos.map((x, i) => (
                <li
                  key={`${x.nombre}-${String(i)}`}
                  className="flex items-baseline gap-[10px] border-b border-[var(--linea-vidrio)] py-2"
                >
                  <b className="min-w-3">{x.cantidad}</b>
                  <span className="min-w-0 flex-1">
                    {x.nombre}
                    {x.opciones.length > 0 && (
                      <small className="block letra-[13px] text-texto-suave">
                        {x.opciones.join(' · ')}
                      </small>
                    )}
                    {x.nota !== null && (
                      <small
                        className={`block letra-[13px] font-bold ${hablaDeAlergia(x.nota) ? 'text-mal' : 'text-atencion'}`}
                      >
                        {deFuera ? x.nota : `«${x.nota}»`}
                      </small>
                    )}
                  </span>
                  {/* De una plataforma solo se sabe lo que pagó el cliente en total. */}
                  {!deFuera && x.importeCentimos !== undefined && (
                    <span className="shrink-0 tabular-nums">
                      {eurosConSimbolo(x.importeCentimos)}
                    </span>
                  )}
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-[10px] pt-2 letra-[18px] font-extrabold">
                <span>Total</span>
                <span className="tabular-nums">{eurosConSimbolo(p.totalCentimos)}</span>
              </li>
            </ul>
            <div className="mt-2 flex flex-wrap gap-[6px]">
              {p.glovo?.pagaElRepartidor === true ? (
                <PagoEnLaRecogida />
              ) : p.pagada ? (
                <span className={`${CHIP} bg-[var(--bien-tinte)] text-bien`}>
                  <IconoBien size={16} aria-hidden />
                  Pagado
                </span>
              ) : (
                <>
                  {forma !== null && (
                    <span className={`${CHIP} bg-[var(--relieve-fuerte)]`}>
                      <Dibujo size={16} aria-hidden />
                      {paga}
                    </span>
                  )}
                  {cambio > 0 && (
                    <span className={`${CHIP} bg-atencion-suave text-atencion`}>
                      Cambio: {eurosConSimbolo(cambio)}
                    </span>
                  )}
                </>
              )}
            </div>
          </Caja>
        </div>
      </div>
    </Hoja>
  );
}

const BOTON_DEL_PIE =
  'inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-[14px] px-4 letra-[15px] font-bold disabled:opacity-55';
const CHIP =
  'inline-flex min-h-[30px] items-center gap-[6px] rounded-[10px] px-[10px] py-[2px] letra-[13px] font-bold leading-[1.2]';

function Caja({
  titulo,
  children,
}: {
  readonly titulo: string;
  readonly children: React.ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="min-w-0 rounded-[18px] border border-[var(--linea-vidrio)] bg-[var(--relieve)] p-[14px]"
    >
      <h3 className="mb-2 letra-[13.5px] font-bold text-texto-tenue">{titulo}</h3>
      {children}
    </section>
  );
}
