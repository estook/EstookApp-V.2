import { useState } from 'react';
import { TOPES_DE_LA_DOSIS, aCentimos, type Centimos } from '@estook/dominio';
import { IconoAnadir, IconoBien, IconoCerrar, IconoHecho } from '@estook/iconos';
import { Boton } from '../Boton.tsx';
import { CAJA, Campo, CampoMoneda } from '../Campo.tsx';
import { clases } from '../../clases.ts';
import { comoEuros, elColorDelTipo } from './laCartaDeBebidas.ts';
import {
  elCosteDeLaCantidad,
  elCosteDelCafe,
  laCuenta,
  laUnidadDeLaRacion,
  loQueLlevaDicho,
  type CafeParaAnadir,
} from './paraAnadir.ts';
import {
  ElPie,
  ElegirDelAlmacen,
  Etiqueta,
  LaCuentaDelCoste,
  PrecioEnCadaCanal,
  elNumero,
  losPreciosEscritos,
  type ParaLosCaminos,
  type VistaDelCamino,
} from './piezas.tsx';

/**
 * **Elaborada** (0190, la parte 3; la maqueta, escena «Cafés»): lo que se prepara con varias cosas.
 *
 *   · **Tus cafés, sin escandallos**: el kilo de café, el litro de leche y la dosis por café; se marcan
 *     los que se venden, cada uno con su precio, y se ve lo que cuesta y lo que deja. El café y la
 *     leche que no están en el almacén se dan de alta al guardar, con el precio escrito aquí.
 *   · **Crea la tuya**: el batido, la limonada; su nombre, su precio y lo que lleva del almacén.
 */

/** Un café, con la dosis de la hoja: lo de cada taza cambia al cambiarla. */
function conLaDosis(cafe: CafeParaAnadir, dosisG: number): CafeParaAnadir {
  return {
    ...cafe,
    lleva: cafe.lleva.map((l) =>
      l.que === 'cafe' || l.que === 'descafeinado' ? { ...l, cantidad: dosisG } : l,
    ),
  };
}

export function usarLosCafes(comun: ParaLosCaminos): VistaDelCamino {
  const { datos } = comun;
  const [kilo, setKilo] = useState<Centimos | null>(null);
  const [litro, setLitro] = useState<Centimos | null>(null);
  const [dosis, setDosis] = useState<string | null>(null);
  /** Nulo: los de serie que están puestos y aún no se venden. */
  const [marcados, setMarcados] = useState<ReadonlySet<string> | null>(null);
  const [precios, setPrecios] = useState<Record<string, Centimos | null>>({});

  const titulo = 'Elaborada · tus cafés';
  if (datos === undefined) return { titulo, contenido: null, pie: undefined };

  const { cafe, leche } = datos.cafes;
  const dosisEscrita = elNumero(dosis ?? String(datos.dosis.cafeG));
  const dosisG =
    dosisEscrita !== null &&
    dosisEscrita >= TOPES_DE_LA_DOSIS.minimoG &&
    dosisEscrita <= TOPES_DE_LA_DOSIS.maximoG
      ? dosisEscrita
      : null;
  const lista = datos.cafes.lista.map((c) => conLaDosis(c, dosisG ?? datos.dosis.cafeG));
  const nuevos = lista.filter((c) => c.platoId === null);
  const losMarcados = marcados ?? new Set(nuevos.filter((c) => c.puesto).map((c) => c.clave));
  const aGuardar = nuevos.filter((c) => losMarcados.has(c.clave));
  const sinPrecio = aGuardar.filter((c) => (precios[c.clave] ?? null) === null).length;
  const delAlmacen = cafe !== null && leche !== null;
  // Lo que falta se da de alta con el precio escrito, si quien añade puede (la maqueta).
  const puedeDarDeAlta = datos.puede.altaEnElAlmacen;
  const escrito = {
    kiloDeCafe: cafe === null ? kilo : null,
    litroDeLeche: leche === null ? litro : null,
  };

  const contenido = (
    <>
      <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-3">
        <CampoMoneda
          etiqueta="Kilo de café"
          valor={cafe === null ? kilo : (cafe.kiloCentimos as Centimos | null)}
          disabled={cafe !== null || !puedeDarDeAlta}
          alCambiar={setKilo}
        />
        <CampoMoneda
          etiqueta="Litro de leche"
          valor={leche === null ? litro : (leche.litroCentimos as Centimos | null)}
          disabled={leche !== null || !puedeDarDeAlta}
          alCambiar={setLitro}
        />
        {/* Igual que las otras dos (la maqueta): su etiqueta, su caja y la unidad dentro. */}
        <Campo
          etiqueta="Dosis por café"
          inputMode="decimal"
          value={dosis ?? String(datos.dosis.cafeG).replace('.', ',')}
          detras="g"
          {...(dosisG === null
            ? {
                error: `De ${String(TOPES_DE_LA_DOSIS.minimoG)} a ${String(TOPES_DE_LA_DOSIS.maximoG)} g.`,
              }
            : {})}
          onChange={(e) => {
            setDosis(e.target.value);
          }}
        />
      </div>
      {delAlmacen ? (
        <span className="inline-flex items-center gap-[6px] text-[12.5px] font-semibold text-bien">
          <IconoBien size={15} aria-hidden />
          Café y leche, del almacén: el coste es el real y se descuentan al vender
        </span>
      ) : (
        <span className="text-[12.5px] font-semibold text-texto-suave">
          {puedeDarDeAlta
            ? 'Lo que no está en el almacén se da de alta al guardar, con su precio. Mientras no lo pongas, el coste es aproximado (≈).'
            : 'Sin café o leche en el almacén, el coste es aproximado (≈): se dan de alta en Almacén.'}
        </span>
      )}
      <div role="table" aria-label="Tus cafés">
        <div
          role="row"
          className="grid grid-cols-[26px_minmax(0,1fr)_56px_76px_56px] items-center gap-e2 pb-[2px] text-[11.5px] font-semibold text-texto-tenue"
        >
          <span role="columnheader" />
          <span role="columnheader">Marca los que vendes</span>
          <span role="columnheader" className="text-right">
            Coste
          </span>
          <span role="columnheader" className="text-right">
            Precio
          </span>
          <span role="columnheader" className="text-right">
            Te deja
          </span>
        </div>
        {lista.map((c) => {
          const yaEsta = c.platoId !== null;
          const marcado = yaEsta || losMarcados.has(c.clave);
          const coste = elCosteDelCafe(c.lleva, escrito);
          const precio = yaEsta ? c.precioCentimos : (precios[c.clave] ?? null);
          const cuenta = laCuenta(precio, datos.ivaEnElLocal, coste.milesimas);
          const conAlcohol = c.lleva.some((l) => l.que === 'brandy');
          return (
            <div
              key={c.clave}
              role="row"
              className="grid grid-cols-[26px_minmax(0,1fr)_56px_76px_56px] items-center gap-e2 border-t border-borde py-[7px] text-[13.5px] tabular-nums"
            >
              <span role="cell">
                <button
                  type="button"
                  aria-pressed={marcado}
                  aria-label={yaEsta ? `${c.nombre}, ya en tu carta` : `Vender ${c.nombre}`}
                  disabled={yaEsta}
                  onClick={() => {
                    const otros = new Set(losMarcados);
                    if (otros.has(c.clave)) otros.delete(c.clave);
                    else otros.add(c.clave);
                    setMarcados(otros);
                  }}
                  className={clases(
                    'grid size-[22px] place-items-center rounded-[7px]',
                    marcado
                      ? yaEsta
                        ? 'bg-bien text-white'
                        : 'bg-naranja text-sobre-naranja'
                      : 'border-[1.5px] border-borde-fuerte bg-transparent',
                  )}
                >
                  {marcado && <IconoHecho size={14} aria-hidden />}
                </button>
              </span>
              <span role="cell" className="min-w-0">
                <b className="block font-semibold">
                  {c.nombre}
                  {conAlcohol && (
                    <span
                      className="ml-e1 inline-flex h-5 items-center rounded-redondo px-[7px] align-[1px] text-[11px] font-bold"
                      style={{
                        color: elColorDelTipo('bebida_alcoholica'),
                        background: `color-mix(in srgb, ${elColorDelTipo('bebida_alcoholica')} 13%, transparent)`,
                      }}
                    >
                      Con alcohol
                    </span>
                  )}
                </b>
                <small className="block truncate text-[12px] text-texto-tenue">
                  {yaEsta ? 'Ya en tu carta' : loQueLlevaDicho(c)}
                </small>
              </span>
              <span role="cell" className="text-right">
                {datos.puede.verCostes
                  ? `${coste.aproximado ? '≈' : ''}${comoEuros(aCentimos(coste.milesimas))}`
                  : '—'}
              </span>
              <span role="cell" className="text-right">
                {yaEsta || !marcado ? (
                  precio === null ? (
                    '—'
                  ) : (
                    comoEuros(precio)
                  )
                ) : (
                  <PrecioCorto
                    nombre={c.nombre}
                    valor={precio as Centimos | null}
                    alCambiar={(valor) => {
                      setPrecios({ ...precios, [c.clave]: valor });
                    }}
                  />
                )}
              </span>
              <span
                role="cell"
                className={clases(
                  'text-right font-bold',
                  cuenta !== null && cuenta.dejaCentimos < 0 ? 'text-mal' : 'text-bien',
                )}
              >
                {datos.puede.verCostes && cuenta !== null && marcado
                  ? comoEuros(cuenta.dejaCentimos)
                  : '—'}
              </span>
            </div>
          );
        })}
      </div>
      {aGuardar.length > 0 && sinPrecio > 0 && (
        <p className="m-0 text-secundario text-texto-suave">
          Falta el precio de {sinPrecio === 1 ? 'uno' : String(sinPrecio)}.
        </p>
      )}
    </>
  );

  const sePuede = aGuardar.length > 0 && sinPrecio === 0 && dosisG !== null;
  const pie = (
    <div className="flex flex-wrap justify-end gap-[10px]">
      <Boton
        tono="secundario"
        icono={<IconoAnadir size={18} />}
        onClick={() => {
          comun.irA('tuya');
        }}
      >
        Crea la tuya
      </Boton>
      <Boton
        tono="principal"
        disabled={!sePuede}
        cargando={comun.guardando}
        textoCargando="Guardando"
        onClick={() => {
          if (!sePuede) return;
          void comun.guardar('anadir_cafes', {
            cafes: aGuardar.map((c) => ({ clave: c.clave, precio_centimos: precios[c.clave] })),
            ...(dosisG !== datos.dosis.cafeG ? { dosis_g: dosisG } : {}),
            ...(cafe === null && kilo !== null ? { kilo_de_cafe_centimos: kilo } : {}),
            ...(leche === null && litro !== null ? { litro_de_leche_centimos: litro } : {}),
          });
        }}
      >
        {aGuardar.length === 1 ? 'Guardar 1 café' : `Guardar ${String(aGuardar.length)} cafés`}
      </Boton>
    </div>
  );
  return { titulo, contenido, pie };
}

/** El precio de un café en su fila: corto, con su coma. */
function PrecioCorto({
  nombre,
  valor,
  alCambiar,
}: {
  readonly nombre: string;
  readonly valor: Centimos | null;
  readonly alCambiar: (valor: Centimos | null) => void;
}) {
  return (
    <span className="[&_label]:sr-only [&_input]:min-h-[36px] [&_input]:px-e1 [&_input]:text-right [&_input]:text-[13.5px]">
      <CampoMoneda etiqueta={`Precio de ${nombre}`} valor={valor} alCambiar={alCambiar} />
    </span>
  );
}

// ═══ Crea la tuya ═══════════════════════════════════════════════════════════════

interface LineaDeLaTuya {
  readonly productoId: string;
  readonly cantidad: string;
}

export function usarTuBebida(comun: ParaLosCaminos): VistaDelCamino {
  const { datos } = comun;
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState<Centimos | null>(null);
  const [lineas, setLineas] = useState<readonly LineaDeLaTuya[]>([]);
  const [anadiendo, setAnadiendo] = useState(true);
  const [verCanales, setVerCanales] = useState(false);
  const [precios, setPrecios] = useState<Record<string, Centimos | null>>({});

  const titulo = 'Crea la tuya';
  if (datos === undefined) return { titulo, contenido: null, pie: undefined };

  const ingredientes = datos.ingredientes ?? [];
  const conSuProducto = lineas.flatMap((l) => {
    const producto = ingredientes.find((i) => i.productoId === l.productoId);
    return producto === undefined ? [] : [{ ...l, producto }];
  });
  const costes = conSuProducto.map((l) => {
    const cantidad = elNumero(l.cantidad);
    return cantidad === null || cantidad <= 0
      ? null
      : elCosteDeLaCantidad(l.producto.costeDeUno, cantidad, laUnidadDeLaRacion(l.producto.unidad));
  });
  const coste = costes.some((c) => c === null)
    ? null
    : costes.reduce<number>((n, c) => n + (c ?? 0), 0);
  const todasConCantidad = conSuProducto.every((l) => {
    const n = elNumero(l.cantidad);
    return n !== null && n > 0;
  });

  const contenido = (
    <>
      <div className="grid grid-cols-1 gap-e3 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor="nombre-de-tu-bebida">Nombre</Etiqueta>
          <input
            id="nombre-de-tu-bebida"
            value={nombre}
            maxLength={120}
            placeholder="Batido de fresa"
            className={CAJA}
            onChange={(e) => {
              setNombre(e.target.value);
            }}
          />
        </div>
        <CampoMoneda etiqueta="Precio en sala" valor={precio} alCambiar={setPrecio} />
      </div>
      <div>
        <Etiqueta>Lo que lleva, del almacén</Etiqueta>
        {conSuProducto.length > 0 && (
          <ul className="mb-e2 flex flex-col rounded-[15px] border border-borde">
            {conSuProducto.map((l, i) => (
              <li
                key={l.productoId}
                className="flex items-center gap-e2 border-t border-borde px-e3 py-e1 first:border-t-0"
              >
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
                  {l.producto.nombre}
                </span>
                <input
                  aria-label={`Cuánto ${l.producto.nombre}`}
                  inputMode="decimal"
                  value={l.cantidad}
                  className={clases(CAJA, 'max-w-[6rem] text-right')}
                  onChange={(e) => {
                    setLineas(
                      lineas.map((x, j) => (j === i ? { ...x, cantidad: e.target.value } : x)),
                    );
                  }}
                />
                <span className="w-6 text-secundario font-semibold text-texto-suave">
                  {laUnidadDeLaRacion(l.producto.unidad)}
                </span>
                <button
                  type="button"
                  aria-label={`Quitar ${l.producto.nombre}`}
                  onClick={() => {
                    setLineas(lineas.filter((_, j) => j !== i));
                  }}
                  className="grid size-toque place-items-center rounded-medio text-texto-suave hover:bg-fondo"
                >
                  <IconoCerrar size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {anadiendo || conSuProducto.length === 0 ? (
          <ElegirDelAlmacen
            etiqueta="Añadir lo que lleva"
            cosas={ingredientes
              .filter((i) => !lineas.some((l) => l.productoId === i.productoId))
              .map((i) => ({ id: i.productoId, nombre: i.nombre, debajo: null }))}
            vacio="El almacén está vacío: da de alta lo que lleva en Almacén."
            alElegir={(id) => {
              setLineas([...lineas, { productoId: id, cantidad: '' }]);
              setAnadiendo(false);
            }}
          />
        ) : (
          <Boton
            tono="texto"
            icono={<IconoAnadir size={16} />}
            onClick={() => {
              setAnadiendo(true);
            }}
          >
            Añadir otra cosa
          </Boton>
        )}
      </div>
      {datos.puede.verCostes && coste !== null && conSuProducto.length > 0 && (
        <LaCuentaDelCoste
          lineas={[{ texto: 'Coste de lo que lleva', milesimas: coste }]}
          cuenta={laCuenta(precio, datos.ivaEnElLocal, coste)}
        />
      )}
      {verCanales && (
        <PrecioEnCadaCanal
          canales={datos.canales}
          precios={precios}
          enSala={precio}
          alCambiar={(canal, valor) => {
            setPrecios({ ...precios, [canal]: valor });
          }}
        />
      )}
    </>
  );

  const sePuede =
    nombre.trim() !== '' && precio !== null && conSuProducto.length > 0 && todasConCantidad;
  const pie = (
    <ElPie
      canales={datos.canales.length > 0}
      verCanales={verCanales}
      alVerCanales={() => {
        setVerCanales(!verCanales);
      }}
    >
      <Boton
        tono="principal"
        disabled={!sePuede}
        cargando={comun.guardando}
        textoCargando="Guardando"
        onClick={() => {
          if (!sePuede) return;
          const escritos = losPreciosEscritos(precios);
          void comun.guardar('crear_tu_bebida', {
            nombre: nombre.trim(),
            precio_centimos: precio,
            lineas: conSuProducto.map((l) => ({
              producto_id: l.productoId,
              cantidad: elNumero(l.cantidad),
              unidad: laUnidadDeLaRacion(l.producto.unidad),
            })),
            ...(escritos === undefined ? {} : { precios: escritos }),
          });
        }}
      >
        Guardar bebida
      </Boton>
    </ElPie>
  );
  return { titulo, contenido, pie };
}
