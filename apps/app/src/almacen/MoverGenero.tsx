import { useState } from 'react';
import {
  FAMILIAS_DE_SALIDA,
  NOMBRE_DE_LA_FAMILIA,
  NOMBRE_DE_LA_PARTIDA,
  QUE_ES_CADA_FAMILIA,
  QUE_ES_CADA_SALIDA,
  esMerma,
  noPareceLoQueHay,
  esVenta,
  losQueQuedan,
  partidaDe,
  type MotivoDeMerma,
  type MotivoDeSalida,
} from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Boton, Botones, Campo, Hoja, Interruptor, Selector, clases } from '@estook/ui';
import { IconoDinero } from '@estook/iconos';
import type { Centimos } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { CampoPrecioDeCompra } from './CampoPrecioDeCompra.tsx';
import { comoDinero, conUnidadDeUso, delEnvase, type ProductoEnLista } from './contrato.ts';

/**
 * Mover género · «ha llegado», «ha salido» y, a un lado, «no cuadra» (M6½).
 *
 * ── Por qué vive en su propio fichero ───────────────────────────────────────
 *
 * Porque ahora se abre **desde dos sitios**: la ficha del producto y los botones
 * **+** y **−** de cada fila de la lista. Con el formulario dentro de la ficha, la
 * lista tenía que abrir la ficha entera para apuntar dos kilos de algo, que es
 * justo el gesto que se hace cuarenta veces al día.
 *
 * ── Lo que cambia respecto de M6 ────────────────────────────────────────────
 *
 *   · **El precio de la entrada viene puesto.** Es el de la lista. Si esta vez
 *     costó otro, se borra y se pone el de verdad: queda apuntado en esa línea del
 *     libro —y el precio medio se mueve con él— y, si se quiere, pasa a ser el
 *     precio del producto desde hoy. **No se olvida**: cada entrada guarda lo que
 *     costó, que es de donde saldrá «este mes has pagado el aceite un 8 % más».
 *
 *   · **La salida pregunta por qué, y en tres familias** (M7, repaso). Antes la
 *     primera opción era «Gastado o vendido», las dos cosas en el mismo botón, y
 *     con ellas juntas Estook no podía saber cuánto se había vendido de nada.
 *     Ahora se elige dentro de una de tres, y cada una dice lo que significa:
 *
 *       **Se ha vendido** · entra dinero. Se apunta lo que se ha cobrado.
 *       **Se ha usado** · no entra dinero: se cocinó, se fue a otro local.
 *       **No se ha aprovechado** · merma, con su motivo y su partida.
 *
 *     El catálogo vive en el dominio (`salida.ts`) y lo leen esta pantalla y el
 *     servidor, para que no haya dos sitios diciendo cómo se llama cada cosa.
 *
 *   · **Y lo vendido no suma dinero desde aquí.** Se guarda lo que se cobró, y
 *     el dinero del día lo cuenta el cierre de caja, que es su único dueño: al
 *     cerrarla, esto sale propuesto. Sumarlo en los dos sitios contaría el día
 *     dos veces sin que se viera, que es el fallo más caro que hay en una caja.
 *
 *   · **«Ajustar lo que hay» deja de ser un botón de los tres.** Tres botones del
 *     mismo tamaño decían que las tres cosas eran igual de normales, y no lo son:
 *     entrar y salir es el día a día, y cuadrar es la excepción. Sigue existiendo,
 *     porque una cámara que no cuadra hay que poder corregirla, pero se abre desde
 *     la propia cifra de lo que hay —«¿no cuadra?»—, que es donde se nota.
 */

export type QueSeMueve = 'entrada' | 'salida' | 'ajuste';

/** Lo que se cuenta en g o ml se escribe, de entrada, en kg o l. */
const UNIDAD_GRANDE: Readonly<Record<string, string>> = { g: 'kg', ml: 'l' };

export function MoverGenero({
  que,
  producto,
  puedeVerPrecios,
  preciosConIva,
  alCerrar,
  alHecho,
  alFallar,
}: {
  readonly que: QueSeMueve | null;
  readonly producto: ProductoEnLista;
  readonly puedeVerPrecios: boolean;
  /** Cómo apunta este local los precios: con IVA o sin él (Ajustes). */
  readonly preciosConIva: boolean;
  readonly alCerrar: () => void;
  readonly alHecho: (frase: string) => void;
  readonly alFallar: (error: ErrorDeLaApi) => void;
}) {
  if (que === null) return null;
  // La `key` es lo que hace que abrir la hoja otra vez empiece limpia, con el
  // precio de la lista puesto de nuevo, en vez de con lo que se tecleó la vez
  // anterior.
  return (
    <ElFormulario
      key={`${producto.id}-${que}`}
      que={que}
      producto={producto}
      puedeVerPrecios={puedeVerPrecios}
      preciosConIva={preciosConIva}
      alCerrar={alCerrar}
      alHecho={alHecho}
      alFallar={alFallar}
    />
  );
}

function ElFormulario({
  que,
  producto,
  puedeVerPrecios,
  preciosConIva,
  alCerrar,
  alHecho,
  alFallar,
}: {
  readonly que: QueSeMueve;
  readonly producto: ProductoEnLista;
  readonly puedeVerPrecios: boolean;
  readonly preciosConIva: boolean;
  readonly alCerrar: () => void;
  readonly alHecho: (frase: string) => void;
  readonly alFallar: (error: ErrorDeLaApi) => void;
}) {
  const { cliente, permisos, yo } = usarSesion();
  const deLaLista = producto.precioCentimos ?? null;
  // **Nada se resta dos veces** (M20 · 1, 0149): si las ventas del local ya restan solas, lo vendido
  // y lo cocinado no se ofrecen. Se empieza en lo que queda más a mano.
  const loVendidoBaja = yo?.local?.loVendidoBaja === true;

  const [cuanto, setCuanto] = useState('');
  const [como, setComo] = useState<'formatos' | 'unidades_de_uso'>(
    producto.formato !== null && !producto.pesoVariable ? 'formatos' : 'unidades_de_uso',
  );
  const [nota, setNota] = useState('');
  const [precio, setPrecio] = useState<Centimos | null>(deLaLista as Centimos | null);
  const [quedarseConElPrecio, setQuedarseConElPrecio] = useState(false);
  const [lote, setLote] = useState('');
  const [caduca, setCaduca] = useState('');
  const [porQue, setPorQue] = useState<MotivoDeSalida>(loVendidoBaja ? 'traspaso' : 'gastado');
  const [guardando, setGuardando] = useState(false);
  /** Lo que hay según el servidor, si al apuntar resultó que la lista iba atrasada. */
  const [hayDeVerdad, setHayDeVerdad] = useState<number | null>(null);
  /** La cantidad que se ha confirmado: cambiar el número pide confirmar otra vez. */
  const [confirmadoPara, setConfirmadoPara] = useState<number | null>(null);

  // **En kilos, o en gramos si se elige** (Richi, 19-oct: «solo pregunta en gramos;
  // en hostelería casi siempre son kilos»). Lo que se cuenta en g o ml se escribe de
  // entrada en kg o l, con un selector al lado, y aquí se pasa a lo que guarda el libro.
  const grande = UNIDAD_GRANDE[producto.unidadDeUso] ?? null;
  const [medida, setMedida] = useState<string>(grande ?? producto.unidadDeUso);
  const porMedida = grande !== null && medida === grande ? 1000 : 1;
  const numero = Number(cuanto.replace(',', '.'));
  const hayNumero = cuanto.trim() !== '' && Number.isFinite(numero);
  // **«¿No cuadra?» cuenta siempre en kilos, litros o unidades, nunca en cajas** (20-oct).
  // Su hoja no enseña «Cómo lo cuentas», pero `como` arrancaba en «por envases» en los
  // productos con caja: Richi escribió 50 kg de contramuslos y se guardaron 50 cajas de
  // 5 kg, 250 kg. «Ha salido género» sí enseña el selector, y por eso restaba bien.
  const enEnvases = que !== 'ajuste' && como === 'formatos';
  const enUnidadesDeUso = enEnvases ? numero * producto.factor : numero * porMedida;
  /** El selector de kilos o gramos, para los campos que cuentan en la unidad de uso. */
  const laMedida =
    grande === null
      ? null
      : {
          valor: medida,
          opciones: [
            { valor: grande, larga: grande === 'kg' ? 'kilos' : 'litros' },
            {
              valor: producto.unidadDeUso,
              larga: producto.unidadDeUso === 'g' ? 'gramos' : 'mililitros',
            },
          ],
          alElegir: (valor: string) => {
            setMedida(valor);
          },
        };
  const hayAhora = hayDeVerdad ?? producto.cantidad;

  // ── Más de lo que consta, solo confirmándolo (3-oct) ──────────────────────
  //
  // Santi sacó 2.000 kg de atún donde había 6,6: tenía elegido «por kilo» y
  // escribió 2000. El negativo se permite (Manifiesto 28), pero no de un descuido:
  // se dice cuánto hay y en cuánto quedará, y hay que confirmarlo.
  const pasaDeLoQueHay =
    que === 'salida' && hayNumero && numero > 0 && enUnidadesDeUso > Math.max(hayAhora, 0);
  // Una merma, no: nunca se tira más de lo que hay (23-sep, `mas_de_lo_que_hay`), así
  // que no se ofrece confirmarlo, se dice que no se puede.
  const esUnaMerma = que === 'salida' && esMerma(porQue);
  const confirmado = !esUnaMerma && confirmadoPara === enUnidadesDeUso;
  // Y al corregir, si lo nuevo no parece lo que hay (cinco veces más, o lo de antes por
  // la caja), se pregunta antes de guardarlo.
  const raroAlCorregir =
    que === 'ajuste' && hayNumero
      ? noPareceLoQueHay(enUnidadesDeUso, hayAhora, producto.factor)
      : null;
  const puedeTocarPrecios = puedeEditar(permisos, 'dato.precio_de_compra');
  const precioDistinto = precio !== null && deLaLista !== null && precio !== deLaLista;
  const queEsEstaSalida = QUE_ES_CADA_SALIDA[porQue];

  const listo =
    hayNumero &&
    (que === 'ajuste' ? numero >= 0 && nota.trim() !== '' : numero > 0) &&
    (que !== 'salida' || !queEsEstaSalida.pideNota || nota.trim() !== '') &&
    (!pasaDeLoQueHay || confirmado) &&
    (raroAlCorregir === null || confirmado) &&
    !guardando;

  async function guardar() {
    setGuardando(true);

    // ── La salida que es merma va como merma ─────────────────────────────────
    //
    // Y va por su comando, no por este: la merma tiene su partida, su lista
    // cerrada de motivos y **su permiso**, que es el de la camarera, que no tiene
    // Almacén. El catálogo dice cuáles son; aquí solo se obedece.
    if (que === 'salida' && esMerma(porQue)) {
      const respuesta = await cliente.ejecutar<{ cantidad: number; unidadDeUso: string }>(
        'apuntar_merma',
        {
          producto_id: producto.id,
          cuanto: Math.abs(enUnidadesDeUso),
          motivo: queEsEstaSalida.motivoDeMerma,
          ...(nota.trim() === '' ? {} : { detalle: nota.trim() }),
        },
      );
      setGuardando(false);
      if (!respuesta.ok) {
        alFallar(respuesta.error);
        return;
      }
      alHecho(
        `Merma apuntada (${NOMBRE_DE_LA_PARTIDA[partidaDe(queEsEstaSalida.motivoDeMerma as MotivoDeMerma)].toLowerCase()}). Quedan ${conUnidadDeUso(respuesta.datos.cantidad, respuesta.datos.unidadDeUso)}.`,
      );
      return;
    }

    const comando =
      que === 'ajuste' ? 'ajustar_stock' : que === 'entrada' ? 'apuntar_entrada' : 'apuntar_salida';

    const cuerpo =
      que === 'ajuste'
        ? { producto_id: producto.id, hay: enUnidadesDeUso, motivo: nota.trim() }
        : que === 'entrada'
          ? {
              producto_id: producto.id,
              cuanto: Math.abs(enEnvases ? numero : enUnidadesDeUso),
              como: enEnvases ? 'formatos' : 'unidades_de_uso',
              precio_centimos: precio,
              ...(lote.trim() === '' ? {} : { lote: lote.trim() }),
              ...(caduca === '' ? {} : { caduca_el: caduca }),
              ...(nota.trim() === '' ? {} : { motivo: nota.trim() }),
            }
          : {
              producto_id: producto.id,
              cuanto: Math.abs(enEnvases ? numero : enUnidadesDeUso),
              como: enEnvases ? 'formatos' : 'unidades_de_uso',
              por_que: porQue,
              // Cómo se llama cada porqué lo escribe el servidor desde el mismo
              // catálogo: aquí solo viaja la nota, que es lo que ha escrito una
              // persona.
              ...(nota.trim() === '' ? {} : { motivo: nota.trim() }),
              ...(pasaDeLoQueHay && confirmado ? { aunque_no_conste: true } : {}),
            };

    const respuesta = await cliente.ejecutar<{
      cantidad: number;
      unidadDeUso: string;
      yaCuadraba?: boolean;
    }>(comando, cuerpo);

    if (!respuesta.ok) {
      setGuardando(false);
      // La lista iba atrasada y hay menos de lo que creía esta hoja: se dice aquí
      // mismo, con lo que hay de verdad, para confirmarlo o corregir el número.
      if (respuesta.error.codigo === 'no_consta_tanto') {
        setHayDeVerdad(Number(respuesta.error.detalle?.hay ?? 0));
        return;
      }
      alFallar(respuesta.error);
      return;
    }

    // ── Y el precio nuevo, si se ha dicho que se quede ──────────────────────
    //
    // Va **después** de apuntar la entrada, y es a propósito: la entrada ya lleva
    // lo que costó esta vez, que es lo que mueve el precio medio. Esto solo
    // cambia el precio de la lista, que es el que se propone la próxima vez.
    let frasePrecio = '';
    // `precioDistinto` ya dice que hay precio: no se pregunta otra vez.
    if (que === 'entrada' && precioDistinto && quedarseConElPrecio) {
      const puesto = await cliente.ejecutar<{ frase: string }>('poner_precio', {
        producto_id: producto.id,
        precio_centimos: precio,
        proveedor_id: producto.proveedorId,
      });
      if (puesto.ok) frasePrecio = ` ${puesto.datos.frase}`;
    }

    setGuardando(false);

    if (respuesta.datos.yaCuadraba === true) {
      alHecho('Ya cuadraba, así que no he apuntado nada.');
      return;
    }

    // Y cuando se ha vendido, se dice **dónde cuenta ese dinero**. Callarlo
    // dejaría a quien lo apunta creyendo que ya está sumado a las ganancias, que
    // es justo lo que no pasa.
    const fraseVenta =
      que === 'salida' && esVenta(porQue) ? ' Sale propuesto al cerrar la caja de hoy.' : '';

    alHecho(
      `Apuntado. Quedan ${conUnidadDeUso(respuesta.datos.cantidad, respuesta.datos.unidadDeUso)}.${frasePrecio}${fraseVenta}`,
    );
  }

  const TITULOS: Record<QueSeMueve, { titulo: string; boton: string }> = {
    entrada: { titulo: 'Ha llegado género', boton: 'Apuntar la entrada' },
    salida: { titulo: 'Ha salido género', boton: 'Apuntar la salida' },
    ajuste: { titulo: 'No cuadra lo que hay', boton: 'Corregir' },
  };

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo={`${TITULOS[que].titulo} · ${producto.nombre}`}
      pie={
        <Botones>
          <Boton tono="texto" onClick={alCerrar}>
            Dejarlo
          </Boton>
          <Boton
            tono="principal"
            disabled={!listo}
            cargando={guardando}
            textoCargando="Apuntando"
            onClick={() => {
              void guardar();
            }}
          >
            {TITULOS[que].boton}
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e3 pt-e3">
        <p className="text-secundario text-texto-suave">
          Ahora hay {conUnidadDeUso(hayAhora, producto.unidadDeUso)}.
        </p>

        {que === 'ajuste' ? (
          <>
            <Campo
              etiqueta="Cuánto hay de verdad"
              tipo="numero"
              obligatorio
              autoFocus
              {...(laMedida === null ? { detras: producto.unidadDeUso } : { unidad: laMedida })}
              value={cuanto}
              onChange={(e) => {
                setCuanto(e.currentTarget.value);
              }}
            />
            {/* Lo que va a quedar, dicho antes de guardar: «50 kg» no puede acabar en 250. */}
            {hayNumero && numero >= 0 && raroAlCorregir === null && (
              <p aria-live="polite" className="text-secundario text-texto-suave">
                Pasa de {conUnidadDeUso(hayAhora, producto.unidadDeUso)} a{' '}
                <strong className="text-texto">
                  {conUnidadDeUso(enUnidadesDeUso, producto.unidadDeUso)}
                </strong>
                .
              </p>
            )}
            {raroAlCorregir !== null && (
              <>
                <Aviso
                  tono="atencion"
                  titulo={`¿De verdad hay ${conUnidadDeUso(enUnidadesDeUso, producto.unidadDeUso)}?`}
                >
                  Ahora constan {conUnidadDeUso(hayAhora, producto.unidadDeUso)}.{' '}
                  {raroAlCorregir === 'envases'
                    ? `Es justo lo de antes por ${producto.formato?.toLowerCase() ?? 'el envase'}: aquí se escribe lo que hay, no cuántas cajas.`
                    : 'Es cinco veces lo que consta, o más. Mira la cifra y si está en kilos o en gramos.'}
                </Aviso>
                <Interruptor
                  etiqueta="Sí, hay eso"
                  puesto={confirmado}
                  alCambiar={(puesto) => {
                    setConfirmadoPara(puesto ? enUnidadesDeUso : null);
                  }}
                />
              </>
            )}
            <Campo
              etiqueta="Por qué no cuadraba"
              obligatorio
              ayuda="«Se rompió una caja», «faltaba en el albarán»."
              value={nota}
              onChange={(e) => {
                setNota(e.currentTarget.value);
              }}
            />
          </>
        ) : (
          <>
            {/* ── Por qué sale · solo en la salida ─────────────────────────── */}
            {/*
              Tres grupos con su título, y no once pastillas seguidas. Las once
              estaban, y la primera decía «Gastado o vendido»: con las dos cosas
              en el mismo botón nadie elegía mal, porque no había nada que elegir,
              y Estook se quedaba sin saber lo único que importa —si por eso que
              salió entró dinero o no—.
            */}
            {que === 'salida' && (
              <div
                role="radiogroup"
                aria-labelledby="por-que-sale"
                className="flex flex-col gap-e3"
              >
                <p id="por-que-sale" className="text-secundario font-medium text-texto-suave">
                  Por qué sale
                </p>

                {FAMILIAS_DE_SALIDA.filter(
                  (familia) => losQueQuedan(familia, loVendidoBaja).length > 0,
                ).map((familia) => (
                  <div key={familia} className="flex flex-col gap-e2">
                    <p className="text-secundario font-semibold">
                      {NOMBRE_DE_LA_FAMILIA[familia]}
                      <span className="ml-e2 font-normal text-texto-suave">
                        {QUE_ES_CADA_FAMILIA[familia]}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-e2">
                      {losQueQuedan(familia, loVendidoBaja).map((cual) => {
                        const puesto = cual === porQue;
                        return (
                          <button
                            key={cual}
                            type="button"
                            role="radio"
                            aria-checked={puesto}
                            title={QUE_ES_CADA_SALIDA[cual].que}
                            onClick={() => {
                              setPorQue(cual);
                            }}
                            className={clases(
                              'inline-flex min-h-toque items-center rounded-medio border px-e3 text-secundario font-medium',
                              puesto
                                ? 'border-naranja bg-naranja-suave text-texto'
                                : 'border-borde-fuerte bg-superficie text-texto-suave hover:bg-fondo',
                            )}
                          >
                            {QUE_ES_CADA_SALIDA[cual].nombre}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {esMerma(porQue) && (
                  <p aria-live="polite" className="text-secundario text-texto-suave">
                    Se apunta como merma, en la partida de{' '}
                    <strong>
                      {NOMBRE_DE_LA_PARTIDA[
                        partidaDe(queEsEstaSalida.motivoDeMerma as MotivoDeMerma)
                      ].toLowerCase()}
                    </strong>
                    .
                  </p>
                )}

                {/* Para quien busca lo que ya no está (0149): una línea, y solo entonces. */}
                {loVendidoBaja && (
                  <p className="text-secundario text-texto-suave">
                    Lo vendido y lo cocinado ya lo resta cada cobro de Estook TPV.
                  </p>
                )}
              </div>
            )}

            {/* ── Cuánto ────────────────────────────────────────────────────── */}
            {!producto.pesoVariable && producto.formato !== null && (
              <Selector
                etiqueta="Cómo lo cuentas"
                opciones={[
                  { valor: 'formatos', texto: `Por envases (${producto.formato.toLowerCase()})` },
                  {
                    valor: 'unidades_de_uso',
                    texto:
                      grande === null
                        ? `En ${producto.unidadDeUso}`
                        : `En ${grande} o ${producto.unidadDeUso}`,
                  },
                ]}
                value={como}
                onChange={(e) => {
                  setComo(e.currentTarget.value as 'formatos' | 'unidades_de_uso');
                }}
              />
            )}

            {producto.pesoVariable && que === 'entrada' && (
              <Aviso tono="info" titulo="Este va a peso variable">
                Pon el peso que ha llegado de verdad, no cuántas cajas.
              </Aviso>
            )}

            <Campo
              etiqueta="Cuánto"
              tipo="numero"
              obligatorio
              autoFocus
              value={cuanto}
              {...(como === 'formatos'
                ? { detras: 'envases' }
                : laMedida === null
                  ? { detras: producto.unidadDeUso }
                  : { unidad: laMedida })}
              {...(como === 'formatos' && hayNumero && numero > 0
                ? { ayuda: `Son ${conUnidadDeUso(enUnidadesDeUso, producto.unidadDeUso)}.` }
                : {})}
              onChange={(e) => {
                setCuanto(e.currentTarget.value);
              }}
            />

            {pasaDeLoQueHay && esUnaMerma && (
              <Aviso
                tono="mal"
                titulo={`No se puede tirar más de lo que hay: ${conUnidadDeUso(hayAhora, producto.unidadDeUso)}`}
              >
                Mira la cantidad y si es por envase o por {producto.unidadDeUso}. Si hay más, apunta
                antes lo que ha llegado.
              </Aviso>
            )}
            {pasaDeLoQueHay && !esUnaMerma && (
              <>
                <Aviso
                  tono="atencion"
                  titulo={`Sale más de lo que hay: ${conUnidadDeUso(hayAhora, producto.unidadDeUso)}`}
                >
                  Con {conUnidadDeUso(enUnidadesDeUso, producto.unidadDeUso)}, quedaría en{' '}
                  {conUnidadDeUso(hayAhora - enUnidadesDeUso, producto.unidadDeUso)}. Mira la
                  cantidad y si es por envase o por {producto.unidadDeUso}.
                </Aviso>
                <Interruptor
                  etiqueta="Sí, ha salido eso"
                  ayuda="Quedará en negativo hasta que entre género o se cuadre."
                  puesto={confirmado}
                  alCambiar={(puesto) => {
                    setConfirmadoPara(puesto ? enUnidadesDeUso : null);
                  }}
                />
              </>
            )}

            {/* ── Lo vendido, y dónde se cuenta ──────────────────────────── */}
            {/*
              ── «¿Esto se suma a mis ganancias?», contestado ─────────────────

              Sí, y **aquí no se teclea ni un euro**. Es la corrección de lo que
              se entregó primero: se preguntaba «cuánto has cobrado», y eso es
              pedir dos veces un dato que ya tiene dueño. Lo que se cobra por algo
              lo dice la carta; lo que ha entrado hoy, la caja al cerrarla.

              Lo que sí hace falta saber aquí —y era lo que faltaba de verdad— es
              **que se vendió**: eso distingue lo que cuesta lo que vendes de lo
              que se perdió. Al cerrar la caja, esto sale propuesto con su nombre
              y sus unidades, y con el precio que ya se sabe de la última vez.
            */}
            {que === 'salida' && esVenta(porQue) && (
              <div className="flex items-start gap-e3 rounded-medio border border-borde bg-fondo p-e3">
                <span aria-hidden className="mt-[2px] shrink-0 text-texto-tenue">
                  <IconoDinero size={20} />
                </span>
                <div className="min-w-0">
                  <p className="text-secundario text-texto-suave">
                    <strong className="text-texto">El dinero lo cuenta la caja.</strong> Esto sale
                    de cámara y se apunta como vendido; al cerrar la caja de hoy te saldrá
                    propuesto, con lo que costó la última vez.
                  </p>
                  <p className="mt-e1 text-etiqueta text-texto-tenue">
                    Y puedes ahorrártelo entero: conectando el TPV, o subiendo el fichero o la foto
                    del cierre, lo vendido se descuenta del almacén sin apuntarlo.
                  </p>
                </div>
              </div>
            )}

            {/* ── Lo que ha costado · solo en la entrada ──────────────────── */}
            {que === 'entrada' && puedeVerPrecios && (
              <>
                <CampoPrecioDeCompra
                  etiqueta={`Precio ${delEnvase(producto.formato, producto.unidadDeUso)}`}
                  ayuda={
                    deLaLista === null
                      ? 'Si lo dejas en blanco, entra sin valorar.'
                      : 'Es el de tu lista. Si esta vez te ha costado otro, cámbialo: queda apuntado.'
                  }
                  valor={precio}
                  alCambiar={setPrecio}
                  iva={producto.ivaDeCompra}
                  conIvaDeEntrada={preciosConIva}
                />
                {/* Tres veces el de la lista, o un tercio: casi siempre es el precio de
                    otra cosa (el del gramo, el de una botella y no la caja). 19-oct. */}
                {precio !== null &&
                  deLaLista !== null &&
                  deLaLista > 0 &&
                  (precio >= deLaLista * 3 || precio * 3 <= deLaLista) && (
                    <Aviso
                      tono="atencion"
                      titulo={`Tu lista dice ${comoDinero(deLaLista)} sin IVA`}
                    >
                      Mira que sea el precio {delEnvase(producto.formato, producto.unidadDeUso)}: lo
                      que escribas aquí es lo que valdrá lo que entra.
                    </Aviso>
                  )}
                {precioDistinto && puedeTocarPrecios && (
                  <Interruptor
                    etiqueta="Usarlo como su precio a partir de hoy"
                    ayuda={`Ahora es ${comoDinero(deLaLista)} sin IVA. El de antes queda en el histórico.`}
                    puesto={quedarseConElPrecio}
                    alCambiar={setQuedarseConElPrecio}
                  />
                )}
                <div className="grid gap-e3 sm:grid-cols-2">
                  <Campo
                    etiqueta="Caduca el"
                    tipo="fecha"
                    ayuda="Opcional. La más próxima si hay varias."
                    value={caduca}
                    onChange={(e) => {
                      setCaduca(e.currentTarget.value);
                    }}
                  />
                  <Campo
                    etiqueta="Lote"
                    ayuda="Opcional."
                    value={lote}
                    onChange={(e) => {
                      setLote(e.currentTarget.value);
                    }}
                  />
                </div>
              </>
            )}

            <Campo
              etiqueta={que === 'salida' && queEsEstaSalida.pideNota ? 'Qué ha pasado' : 'Nota'}
              obligatorio={que === 'salida' && queEsEstaSalida.pideNota}
              {...(que === 'salida' && queEsEstaSalida.pideNota ? {} : { ayuda: 'Opcional.' })}
              value={nota}
              onChange={(e) => {
                setNota(e.currentTarget.value);
              }}
            />
          </>
        )}
      </div>
    </Hoja>
  );
}
