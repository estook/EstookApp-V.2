import { useState, type ReactNode } from 'react';
import {
  centimos,
  conSimbolo,
  entreFactor,
  type EstadoDeLaFactura,
  type LineaDelProveedor,
} from '@estook/dominio';
import { clases, ErrorEnCristiano } from '@estook/ui';
import {
  IconoAtencion,
  IconoBuscar,
  IconoDocumento,
  IconoEditar,
  IconoHecho,
} from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  comoSeLlamaElPapel,
  cuantosProductos,
  loQueLlego,
  type AlbaranParaLaFactura,
  type LineaDelAlbaran,
  type ParaConciliar,
} from './contrato.ts';
import { diaYMes } from './cuandoFue.ts';
import {
  alCorregir,
  alDecirCualEsElBueno,
  alDecirQueNoHaLlegado,
  alMarcar,
  laCuenta,
  losQueNoCuadran,
  type CompraEnLaRevision,
  type DatosDeLaFactura,
  type ElBueno,
  type FaltaEnLaRevision,
  type Revision,
} from './cuentaDeLaFactura.ts';
import { enEur } from './utilidades.ts';
import {
  BotonDeIcono,
  BotonRedondo,
  CajaDePrecio,
  MosaicoDe,
  Pagina,
  PieDeLaPagina,
} from './piezas.tsx';

const cuantasCompras = (n: number) => `${String(n)} ${n === 1 ? 'compra' : 'compras'}`;

const TONO: Readonly<Record<EstadoDeLaFactura['tono'], string>> = {
  bien: 'bg-bien-suave text-bien',
  atencion: 'bg-atencion-suave text-atencion',
  mal: 'bg-mal-suave text-mal',
};

/** «Cuadra», «Te cobran 12,40 € de más»: lo mismo al revisarla y en su ficha. */
export function ComoVa({ estado }: { readonly estado: EstadoDeLaFactura }) {
  return (
    <p
      role="status"
      className={clases(
        'flex items-center gap-[10px] rounded-[14px] px-[14px] py-[11px] text-[0.9375rem] font-semibold',
        TONO[estado.tono],
      )}
    >
      <span aria-hidden className="shrink-0">
        {estado.tono === 'bien' ? <IconoHecho size={20} /> : <IconoAtencion size={20} />}
      </span>
      {estado.frase}
    </p>
  );
}

/**
 * «Revisa la factura»: lo que te cobran, contra lo que registraste (0199, 25; la maqueta, 7).
 *
 * **Lo que no cuadra, lo primero**, y con una sola pregunta: ¿cuál es el bueno? Si todo cuadra no hay
 * nada que tocar, y guardarla se puede siempre.
 */
export function RevisarLaFactura({
  donde,
  paso,
  proveedor,
  datos,
  hoy,
  revision,
  compras,
  contra,
  lineas,
  hojas,
  guardar,
  guardando,
  error,
  alCambiar,
  alCambiarLosDatos,
  alVerLaFactura,
  alRegistrarLaQueFalta,
  alGuardar,
  alVolver,
}: {
  readonly donde: string;
  readonly paso?: readonly [number, number];
  readonly proveedor: string;
  readonly datos: DatosDeLaFactura;
  readonly hoy: string;
  readonly revision: Revision;
  readonly compras: readonly AlbaranParaLaFactura[];
  readonly contra: Pick<ParaConciliar, 'yaFacturados' | 'cobraronDeMas'>;
  /** Lo que cobra el papel, línea a línea. Vacío si se han escrito los datos. */
  readonly lineas: readonly LineaDelProveedor[];
  /** Las hojas del papel, para tenerlo delante. Nulo si no hay. */
  readonly hojas: readonly string[] | null;
  readonly guardar: string;
  readonly guardando: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alCambiar: (revision: Revision) => void;
  readonly alCambiarLosDatos: () => void;
  /** Nulo si no tiene papel. */
  readonly alVerLaFactura: (() => void) | null;
  readonly alRegistrarLaQueFalta: (numero: string) => void;
  readonly alGuardar: () => void;
  readonly alVolver: () => void;
}) {
  const cuenta = laCuenta(datos, revision, compras, contra);
  const primera = hojas?.[0];
  const conHoja = primera !== undefined && alVerLaFactura !== null;
  const { esAbono } = datos;
  const papel = esAbono ? 'el abono' : 'la factura';
  const cuadra = cuenta.estado.como === 'cuadra';

  return (
    <Pagina
      ancha
      donde={donde}
      alVolver={alVolver}
      {...(paso === undefined ? {} : { paso })}
      titulo={esAbono ? 'Revisa el abono' : 'Revisa la factura'}
      guia={
        esAbono
          ? 'Lo que te devuelven, contra lo que esperabas.'
          : 'Lo que te cobran, contra lo que registraste.'
      }
      pie={
        <PieDeLaPagina
          titulo={cuantasCompras(cuenta.cuantas)}
          debajo={
            cuadra ? `Quedan con su ${esAbono ? 'abono' : 'factura'}` : 'Se guarda aunque no cuadre'
          }
        >
          <BotonRedondo
            tono="principal"
            cargando={guardando}
            icono={<IconoHecho size={20} />}
            onClick={alGuardar}
          >
            {guardar}
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <div
        className={clases(
          'grid grid-cols-[minmax(0,1fr)] items-start gap-e5',
          conHoja && 'lg:grid-cols-[286px_minmax(0,1fr)]',
        )}
      >
        {conHoja && (
          <div className="hidden flex-col gap-[12px] lg:flex">
            <button
              type="button"
              aria-label="Ver la factura más grande"
              onClick={alVerLaFactura}
              className="block overflow-hidden rounded-[14px] border border-borde bg-white [box-shadow:var(--sombra-tarjeta)]"
            >
              <img
                src={primera}
                alt="La factura"
                className="max-h-[25rem] w-full object-cover object-top"
              />
            </button>
            <BotonRedondo ancho icono={<IconoBuscar size={18} />} onClick={alVerLaFactura}>
              Ver más grande
            </BotonRedondo>
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-[14px]">
          <Caja>
            <div className="flex items-center gap-e3">
              <MosaicoDe nombre={proveedor} />
              <span className="min-w-0 flex-1">
                <b className="block text-[1rem] font-semibold leading-snug">{proveedor}</b>
                <small className="block text-[0.84375rem] leading-[1.4] text-texto-suave">
                  {esAbono ? 'Abono' : 'Factura'} {datos.numero} · {diaYMes(datos.fecha, hoy)}
                  {datos.venceEl === null
                    ? ''
                    : ` · vence el ${diaYMes(datos.venceEl, datos.venceEl)}`}
                </small>
              </span>
              <BotonDeIcono etiqueta="Cambiar los datos" alPulsar={alCambiarLosDatos}>
                <IconoEditar size={20} />
              </BotonDeIcono>
            </div>
            {alVerLaFactura !== null && (
              <div className={clases('mt-[12px]', conHoja && 'lg:hidden')}>
                <BotonRedondo ancho icono={<IconoDocumento size={18} />} onClick={alVerLaFactura}>
                  Ver la factura
                </BotonRedondo>
              </div>
            )}
          </Caja>

          <Caja>
            <div className="grid grid-cols-2 gap-x-[12px] tabular-nums">
              <Cifra
                que={esAbono ? 'El abono es de' : 'La factura cobra'}
                cuanto={datos.baseCentimos}
              />
              <Cifra
                que={
                  cuenta.cuantas === 1
                    ? 'Tu compra suma'
                    : `Tus ${String(cuenta.cuantas)} compras suman`
                }
                cuanto={cuenta.sumaCentimos}
              />
            </div>
            {datos.cargosCentimos !== 0 && (
              <p className="mt-[8px] text-secundario tabular-nums text-texto-suave">
                {datos.cargosCentimos > 0
                  ? `${enEur(datos.cargosCentimos)} son portes o envases`
                  : `Lleva ${enEur(-datos.cargosCentimos)} de descuento`}
                : no se cuentan como diferencia.
              </p>
            )}
            <div className="mt-[12px]">
              <ComoVa estado={cuenta.estado} />
            </div>
          </Caja>

          {esAbono && contra.cobraronDeMas.length > 0 && (
            <LaQueArregla
              contra={contra.cobraronDeMas}
              arreglaA={revision.arreglaA}
              alElegir={(arreglaA) => {
                alCambiar({ ...revision, arreglaA });
              }}
            />
          )}

          <Caja titulo={esAbono ? 'Lo que devolviste' : 'Las compras que cubre'} junto="sin IVA">
            {cuenta.faltan.map((a) => (
              <LaQueFalta
                key={a.numero}
                a={a}
                hoy={hoy}
                papel={papel}
                ocupado={guardando}
                alRegistrar={() => {
                  alRegistrarLaQueFalta(a.numero);
                }}
                alNoHaberLlegado={() => {
                  alCambiar(alDecirQueNoHaLlegado(revision, a.numero));
                }}
              />
            ))}
            {cuenta.compras.length === 0 ? (
              <p className="py-e3 text-cuerpo text-texto-suave">
                No hay compras de {proveedor} sin factura. Guárdala igual: se comparará cuando
                registres las suyas.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-borde">
                {cuenta.compras.map((c) => (
                  <li key={c.compra.id} className="py-[6px]">
                    <UnaCompraDeLaFactura
                      c={c}
                      hoy={hoy}
                      esAbono={esAbono}
                      desajuste={!cuadra && cuenta.estado.como !== 'falta_albaran'}
                      revision={revision}
                      lineas={lineas}
                      alMarcar={() => {
                        alCambiar(alMarcar(revision, c.compra, esAbono));
                      }}
                      alElegir={(cual) => {
                        alCambiar(alDecirCualEsElBueno(revision, c.compra, cual, lineas));
                      }}
                      alCorregir={(linea, importe) => {
                        alCambiar(alCorregir(revision, linea, importe));
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Caja>
        </div>
      </div>
    </Pagina>
  );
}

function Caja({
  titulo,
  junto,
  children,
}: {
  readonly titulo?: string;
  readonly junto?: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      {...(titulo === undefined ? {} : { 'aria-label': titulo })}
      className="min-w-0 rounded-[20px] border border-borde bg-superficie p-[14px] [box-shadow:var(--sombra-tarjeta)] lg:rounded-[22px] lg:px-[18px] lg:py-e4"
    >
      {titulo !== undefined && (
        <h2 className="mb-[6px] text-[0.96875rem] font-semibold">
          {titulo}{' '}
          <small className="ml-e1 text-secundario font-medium text-texto-tenue">{junto}</small>
        </h2>
      )}
      {children}
    </section>
  );
}

function Cifra({ que, cuanto }: { readonly que: string; readonly cuanto: number }) {
  return (
    <div className="flex min-w-0 flex-col justify-between">
      <small className="block text-[0.84375rem] leading-snug text-texto-suave">{que}</small>
      <b className="block text-[1.3125rem] font-bold tracking-[-0.01em] lg:text-[1.5rem]">
        {enEur(cuanto)}
      </b>
    </div>
  );
}

/** El recuadro de lo que hay que mirar. */
function Pregunta({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={titulo}
      className="mb-[10px] mt-e1 rounded-[16px] border border-atencion/35 bg-atencion-suave px-[14px] py-[13px] text-[0.90625rem]"
    >
      <b className="mb-[2px] block font-semibold tabular-nums">{titulo}</b>
      {children}
    </div>
  );
}

/** Dos respuestas, una al lado de la otra, y la elegida en naranja. */
function Respuestas({ children }: { readonly children: ReactNode }) {
  return <div className="mt-[11px] grid grid-cols-2 gap-[8px]">{children}</div>;
}

function Respuesta({
  puesta,
  disabled = false,
  alPulsar,
  children,
}: {
  /** Sin decir: es un botón que hace algo, no una respuesta que se queda puesta. */
  readonly puesta?: boolean;
  readonly disabled?: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      {...(puesta === undefined ? {} : { 'aria-pressed': puesta })}
      disabled={disabled}
      onClick={alPulsar}
      className={clases(
        'ms-0! min-h-[46px] rounded-redondo border px-[12px] py-[6px] text-[0.875rem] font-semibold leading-tight disabled:opacity-50',
        puesta === true
          ? 'border-naranja bg-naranja-suave text-[color-mix(in_oklab,var(--color-naranja)_62%,var(--color-texto))] [[data-cocina=si]_&]:text-texto'
          : 'border-borde-fuerte/60 bg-superficie text-texto hover:bg-fondo',
      )}
    >
      {children}
    </button>
  );
}

function LaQueFalta({
  a,
  hoy,
  papel,
  ocupado,
  alRegistrar,
  alNoHaberLlegado,
}: {
  readonly a: FaltaEnLaRevision;
  readonly hoy: string;
  readonly papel: string;
  readonly ocupado: boolean;
  readonly alRegistrar: () => void;
  readonly alNoHaberLlegado: () => void;
}) {
  const titulo = [
    `Albarán ${a.numero}`,
    ...(a.fecha === null ? [] : [diaYMes(a.fecha, hoy)]),
    ...(a.importeCentimos === null ? [] : [enEur(a.importeCentimos)]),
  ].join(' · ');
  if (a.enLaFactura !== null) {
    return (
      <Pregunta titulo={titulo}>
        Ya estaba en la factura {a.enLaFactura}: te lo cobran dos veces.
      </Pregunta>
    );
  }
  return (
    <Pregunta titulo={titulo}>
      Está en {papel}, pero no entre tus compras.
      <Respuestas>
        <Respuesta disabled={ocupado} alPulsar={alRegistrar}>
          Registrar esa compra
        </Respuesta>
        <Respuesta puesta={a.noHaLlegado} alPulsar={alNoHaberLlegado}>
          No ha llegado
        </Respuesta>
      </Respuestas>
    </Pregunta>
  );
}

/** Un abono puede devolver lo que otra factura cobró de más, sin que se devolviera género. */
function LaQueArregla({
  contra,
  arreglaA,
  alElegir,
}: {
  readonly contra: ParaConciliar['cobraronDeMas'];
  readonly arreglaA: string | null;
  readonly alElegir: (id: string | null) => void;
}) {
  return (
    <Caja titulo="Las facturas que cobraron de más" junto="sin IVA">
      <ul className="flex flex-col divide-y divide-borde">
        {contra.map((f) => (
          <li key={f.id} className="py-[6px]">
            <Marca
              puesta={arreglaA === f.id}
              titulo={`Factura ${f.numero}`}
              debajo="El abono es por lo que cobró de más"
              importe={enEur(f.deMasCentimos)}
              alPulsar={() => {
                alElegir(arreglaA === f.id ? null : f.id);
              }}
            />
          </li>
        ))}
      </ul>
    </Caja>
  );
}

function Marca({
  puesta,
  titulo,
  debajo,
  importe,
  alPulsar,
}: {
  readonly puesta: boolean;
  readonly titulo: string;
  readonly debajo: string;
  readonly importe: string;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={puesta}
      onClick={alPulsar}
      className="ms-0! flex min-h-[52px] w-full items-center gap-[12px] text-left"
    >
      <span
        aria-hidden
        className={clases(
          'grid size-[26px] shrink-0 place-items-center rounded-[9px] border-2',
          puesta ? 'border-naranja bg-naranja text-sobre-naranja' : 'border-borde-fuerte/60',
        )}
      >
        {puesta && <IconoHecho size={16} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[0.9375rem] font-semibold leading-snug">{titulo}</b>
        <small className="block text-secundario leading-snug text-texto-tenue">{debajo}</small>
      </span>
      <b className="shrink-0 text-[0.9375rem] font-semibold tabular-nums">{importe}</b>
    </button>
  );
}

function UnaCompraDeLaFactura({
  c,
  hoy,
  esAbono,
  desajuste,
  revision,
  lineas,
  alMarcar,
  alElegir,
  alCorregir,
}: {
  readonly c: CompraEnLaRevision;
  readonly hoy: string;
  readonly esAbono: boolean;
  /** Algo no cuadra y el papel no dice en cuál: se deja mirar en cada una. */
  readonly desajuste: boolean;
  readonly revision: Revision;
  readonly lineas: readonly LineaDelProveedor[];
  readonly alMarcar: () => void;
  readonly alElegir: (cual: ElBueno) => void;
  readonly alCorregir: (lineaId: string, importe: number | null) => void;
}) {
  const { compra } = c;
  const [mirando, setMirando] = useState(false);
  const elBueno = revision.elBueno.get(compra.id);
  const titulo =
    compra.tipo === 'devolucion'
      ? `Devolución${compra.numero === null ? '' : ` ${compra.numero}`}`
      : comoSeLlamaElPapel(compra.papel, compra.numero);
  const sinPrecio = compra.lineas.filter(
    (l) => l.cantidad > 0 && (l.importeCentimos ?? null) === null,
  );
  const dice = esAbono ? 'El abono' : 'La factura';

  const productos = (cuales: readonly LineaDelAlbaran[]) => (
    <ul className="mt-[11px] flex flex-col">
      {cuales.map((l) => (
        <ElProducto
          key={l.id}
          l={l}
          etiqueta={`${dice} dice`}
          corregido={revision.correcciones.get(l.id) ?? null}
          esEntrega={compra.tipo === 'entrega'}
          alCorregir={(importe) => {
            alCorregir(l.id, importe);
          }}
        />
      ))}
    </ul>
  );
  const losSuyos = () => {
    // Los que no coinciden, y los que ya se han corregido.
    const ids = new Set(losQueNoCuadran(revision, compra, lineas).map((x) => x.id));
    return compra.lineas.filter(
      (l) => l.cantidad > 0 && (ids.has(l.id) || revision.correcciones.has(l.id)),
    );
  };

  return (
    <>
      <Marca
        puesta={c.marcada}
        titulo={titulo}
        debajo={`${diaYMes(compra.fecha, hoy)} · ${cuantosProductos(compra.lineas.length)}`}
        importe={enEur(c.sumaCentimos)}
        alPulsar={alMarcar}
      />
      {c.marcada && sinPrecio.length > 0 ? (
        <Pregunta
          titulo={
            sinPrecio.length === 1
              ? '1 producto entró sin precio'
              : `${String(sinPrecio.length)} productos entraron sin precio`
          }
        >
          {dice} lo pone.
          {productos(sinPrecio)}
        </Pregunta>
      ) : c.noCuadra !== null ? (
        <Pregunta
          titulo={`${dice} cobra ${enEur(c.noCuadra.cobra)} y registraste ${enEur(c.noCuadra.registrado)}`.replace(
            'El abono cobra',
            'El abono devuelve',
          )}
        >
          ¿Cuál es el bueno?
          <Respuestas>
            <Respuesta
              puesta={elBueno === 'factura'}
              alPulsar={() => {
                alElegir('factura');
              }}
            >
              {esAbono ? 'El del abono' : 'El de la factura'}
            </Respuesta>
            <Respuesta
              puesta={elBueno === 'mio'}
              alPulsar={() => {
                alElegir('mio');
              }}
            >
              El que registré
            </Respuesta>
          </Respuestas>
          {elBueno === 'factura' && productos(losSuyos())}
          {elBueno === 'mio' &&
            (esAbono
              ? c.noCuadra.cobra < c.noCuadra.registrado
              : c.noCuadra.cobra > c.noCuadra.registrado) && (
              <small className="mt-[9px] block text-[0.84375rem]">
                Al guardarla tendrás el mensaje para reclamarlo.
              </small>
            )}
        </Pregunta>
      ) : c.marcada && (mirando || elBueno === 'factura') ? (
        <Pregunta titulo={`Lo que ${dice.toLowerCase()} cobra por cada producto`}>
          Escribe solo el que no coincida.
          {productos(compra.lineas.filter((l) => l.cantidad > 0))}
        </Pregunta>
      ) : (
        c.marcada &&
        desajuste && (
          <button
            type="button"
            onClick={() => {
              setMirando(true);
            }}
            className="mb-e1 ml-[38px] inline-flex min-h-toque items-center text-secundario font-semibold text-texto-suave underline decoration-borde-fuerte underline-offset-2 hover:text-texto"
          >
            Mirar sus productos
          </button>
        )
      )}
    </>
  );
}

/** Un producto con lo que registraste y lo que dice la factura. Y qué cambia si es ese. */
function ElProducto({
  l,
  etiqueta,
  corregido,
  esEntrega,
  alCorregir,
}: {
  readonly l: LineaDelAlbaran;
  readonly etiqueta: string;
  readonly corregido: number | null;
  readonly esEntrega: boolean;
  readonly alCorregir: (importe: number | null) => void;
}) {
  const registrado = l.importeCentimos ?? null;
  const cambio = esEntrega ? comoQuedaElPrecio(l, registrado, corregido) : null;
  return (
    <li className="border-t border-atencion/30 py-[10px] last:pb-0">
      <div className="grid grid-cols-1 items-center gap-x-[12px] gap-y-[6px] sm:grid-cols-[minmax(0,1fr)_15rem]">
        <span className="min-w-0">
          <b className="block font-semibold leading-snug">
            {l.producto} · {loQueLlego(l)}
          </b>
          <small className="block text-secundario tabular-nums text-texto-suave">
            {registrado === null ? 'Entró sin precio' : `Registraste ${enEur(registrado)}`}
          </small>
        </span>
        <span className="block min-w-0">
          <CajaDePrecio
            etiqueta={etiqueta}
            nombre={`${etiqueta} de ${l.producto}`}
            valor={corregido}
            alCambiar={alCorregir}
          />
        </span>
      </div>
      {cambio !== null && (
        <small className="mt-[6px] block text-[0.84375rem] tabular-nums">{cambio}</small>
      )}
    </li>
  );
}

/** «Solomillo pasa de 24,80 a 27,90 €/kg desde hoy.» */
function comoQuedaElPrecio(
  l: LineaDelAlbaran,
  antes: number | null,
  ahora: number | null,
): string | null {
  if (ahora === null || ahora === antes || l.cantidad <= 0) return null;
  const alPeso = l.unidadDeUso === 'g' ? 'kg' : l.unidadDeUso === 'ml' ? 'l' : null;
  const porMil = alPeso !== null && (l.pesoVariable || l.formatos === null);
  const entre = porMil ? l.cantidad / 1000 : (l.formatos ?? l.cantidad);
  if (entre <= 0) return null;
  // «1 kg», «1 l»: el formato ya es la unidad, y se dice como en la carnicería, «27,90 €/kg».
  const deUno = /^1 (kg|l|ud)$/i.exec(l.formatos === null ? '' : (l.formato ?? ''))?.[1];
  const en = porMil
    ? `/${alPeso}`
    : deUno !== undefined
      ? `/${deUno}`
      : ` cada ${l.formatos === null ? 'uno' : (l.formato ?? 'uno')}`;
  const precio = (importe: number) => conSimbolo(entreFactor(centimos(importe), entre));
  return antes === null
    ? `${l.producto} entra a ${precio(ahora)}${en}.`
    : `${l.producto} pasa de ${precio(antes).replace(/\s?€$/, '')} a ${precio(ahora)}${en} desde hoy.`;
}
