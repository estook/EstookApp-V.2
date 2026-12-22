import { useState } from 'react';
import { Campo, ErrorEnCristiano } from '@estook/ui';
import { IconoAdelante, IconoEditar, IconoHecho } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { ElProveedorLeido } from '../fogon/contrato.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { ListaDeProveedores } from './QueHaLlegado.tsx';
import { BotonRedondo, MosaicoDe, Opcion, Pagina } from './piezas.tsx';

export interface ElProveedor {
  readonly id: string;
  readonly nombre: string;
}

type Dato = 'nombre' | 'nif' | 'telefono' | 'correo';

const LOS_DATOS: readonly { readonly cual: Dato; readonly etiqueta: string }[] = [
  { cual: 'nombre', etiqueta: 'Nombre' },
  { cual: 'nif', etiqueta: 'NIF' },
  { cual: 'telefono', etiqueta: 'Teléfono' },
  { cual: 'correo', etiqueta: 'Correo' },
];

/**
 * De quién es el papel (0199, apartado 21). **No se elige antes**: Estook lo lee del papel.
 *
 *   · **Nuevo**: se propone crearlo, ya relleno con lo que pone su albarán. Cada dato se puede
 *     cambiar antes de crearlo; lo que el papel no trae dice «No viene».
 *   · **Se parece a uno tuyo**: se pregunta, nunca se supone.
 *   · **El papel no lo dice**: se elige de la lista, o se escribe uno nuevo.
 *
 * Lo seguro (el mismo NIF, o el mismo nombre) no pasa por aquí.
 */
export function ElProveedorDelPapel({
  donde = 'Registrar compra',
  paso = [1, 3],
  deQue = 'albarán',
  leido,
  alElegir,
  alVolver,
}: {
  readonly donde?: string;
  readonly paso?: readonly [number, number];
  /** De qué papel salen sus datos: «esto sale de su factura». */
  readonly deQue?: string;
  readonly leido: ElProveedorLeido;
  readonly alElegir: (proveedor: ElProveedor) => void;
  readonly alVolver: () => void;
}) {
  const [deLaLista, setDeLaLista] = useState(
    leido.como === 'no_se_lee' || leido.delPapel.nombre === null,
  );
  const delPapel = leido.delPapel.nombre ?? '';

  if (deLaLista) {
    return (
      <Pagina
        donde={donde}
        alVolver={
          leido.como === 'no_se_lee' || leido.delPapel.nombre === null
            ? alVolver
            : () => {
                setDeLaLista(false);
              }
        }
        paso={paso}
        titulo="¿De quién es este papel?"
        {...(delPapel === '' ? {} : { guia: `El papel dice «${delPapel}».` })}
      >
        <ListaDeProveedores alElegir={alElegir} />
      </Pagina>
    );
  }

  if (leido.como === 'quiza' && leido.id !== null && leido.nombre !== null) {
    const suyo = { id: leido.id, nombre: leido.nombre };
    return (
      <Pagina
        donde={donde}
        alVolver={alVolver}
        paso={paso}
        titulo={`¿Es ${suyo.nombre}?`}
        guia={`El papel dice «${delPapel}».`}
      >
        <Opcion
          principal
          mosaico={<MosaicoDe nombre={suyo.nombre} />}
          titulo={`Sí, es ${suyo.nombre}`}
          debajo="Uno de tus proveedores."
          alPulsar={() => {
            alElegir(suyo);
          }}
        />
        <Opcion
          mosaico={<MosaicoDe color="naranja">?</MosaicoDe>}
          titulo="Es otro"
          debajo="Lo eliges de la lista, o lo creas."
          alPulsar={() => {
            setDeLaLista(true);
          }}
        />
      </Pagina>
    );
  }

  return (
    <ProveedorNuevo
      donde={donde}
      paso={paso}
      deQue={deQue}
      leido={leido}
      alElegir={alElegir}
      alVolver={alVolver}
      alSerUnoDeLosMios={() => {
        setDeLaLista(true);
      }}
    />
  );
}

/** «Mariscos Ría es nuevo»: ya relleno con su albarán, para crearlo de un toque. */
function ProveedorNuevo({
  donde,
  paso,
  deQue,
  leido,
  alElegir,
  alVolver,
  alSerUnoDeLosMios,
}: {
  readonly donde: string;
  readonly paso: readonly [number, number];
  readonly deQue: string;
  readonly leido: ElProveedorLeido;
  readonly alElegir: (proveedor: ElProveedor) => void;
  readonly alVolver: () => void;
  readonly alSerUnoDeLosMios: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarCompras();
  const [datos, setDatos] = useState<Record<Dato, string>>({
    nombre: leido.delPapel.nombre ?? '',
    nif: leido.delPapel.nif ?? '',
    telefono: leido.delPapel.telefono ?? '',
    correo: leido.delPapel.correo ?? '',
  });
  const [cambiando, setCambiando] = useState<Dato | null>(null);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const nombre = datos.nombre.trim();

  async function crear() {
    setCreando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ proveedorId: string; nombre: string }>(
      'crear_proveedor',
      {
        nombre,
        ...(datos.nif.trim() === '' ? {} : { cif: datos.nif.trim() }),
        ...(datos.telefono.trim() === '' ? {} : { telefono: datos.telefono.trim() }),
        ...(datos.correo.trim() === '' ? {} : { correo: datos.correo.trim() }),
      },
    );
    setCreando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    void refrescar();
    alElegir({ id: respuesta.datos.proveedorId, nombre: respuesta.datos.nombre });
  }

  return (
    <Pagina
      donde={donde}
      alVolver={alVolver}
      paso={paso}
      titulo={`${nombre === '' ? 'Este proveedor' : nombre} es nuevo`}
      guia={`No está entre tus proveedores. Esto sale de su ${deQue}.`}
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <ul
        aria-label={`Lo que dice su ${deQue}`}
        className="rounded-[22px] border border-borde bg-superficie px-e4 [box-shadow:var(--sombra-tarjeta)]"
      >
        {LOS_DATOS.map(({ cual, etiqueta }) => (
          <li key={cual} className="border-t border-borde py-e3 first:border-t-0">
            {cambiando === cual ? (
              <form
                className="flex items-end gap-e2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setCambiando(null);
                }}
              >
                <div className="min-w-0 flex-1">
                  <Campo
                    etiqueta={etiqueta}
                    autoFocus
                    value={datos[cual]}
                    onChange={(e) => {
                      const valor = e.currentTarget.value;
                      setDatos((antes) => ({ ...antes, [cual]: valor }));
                    }}
                  />
                </div>
                <BotonRedondo tono="principal" type="submit" icono={<IconoHecho size={18} />}>
                  Listo
                </BotonRedondo>
              </form>
            ) : (
              <div className="flex items-center gap-e3">
                <small className="w-[5.5rem] shrink-0 text-secundario text-texto-tenue">
                  {etiqueta}
                </small>
                <b
                  className={
                    datos[cual].trim() === ''
                      ? 'min-w-0 flex-1 text-cuerpo font-medium text-texto-tenue'
                      : 'min-w-0 flex-1 break-words text-cuerpo font-semibold'
                  }
                >
                  {datos[cual].trim() === '' ? 'No viene' : datos[cual]}
                </b>
                <button
                  type="button"
                  aria-label={`Cambiar ${etiqueta.toLowerCase()}`}
                  onClick={() => {
                    setCambiando(cual);
                  }}
                  className="grid size-toque shrink-0 place-items-center rounded-redondo text-texto-suave hover:bg-fondo"
                >
                  <IconoEditar size={18} />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <BotonRedondo
        tono="principal"
        ancho
        cargando={creando}
        disabled={nombre === '' || cambiando !== null}
        icono={<IconoAdelante size={18} />}
        onClick={() => {
          void crear();
        }}
      >
        Crearlo y seguir
      </BotonRedondo>
      <BotonRedondo ancho disabled={creando} onClick={alSerUnoDeLosMios}>
        Es uno de los míos
      </BotonRedondo>
    </Pagina>
  );
}
