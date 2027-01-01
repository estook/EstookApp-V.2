import { useMemo, useState } from 'react';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  CampoMoneda,
  ErrorEnCristiano,
  Hoja,
  Selector,
} from '@estook/ui';
import { IconoAnadir, IconoVincular } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  centimos,
  elTipoParaHacienda,
  loQueProponeEstook,
  type CategoriaFiscal,
  type LoQuePuedeSer,
} from '@estook/dominio';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import { ElegirAlergenos } from '../escandallos/Alergenos.tsx';
import type { MiCarta } from './contrato.ts';
import { ElegirQueEs, LasSeisOpciones, TarjetaParaHacienda } from './ParaHacienda.tsx';

/**
 * **Nuevo plato** (0185, maqueta `m29-el-iva-de-cada-plato.html`, escenas 1 y 2): qué es, su nombre,
 * su sección, su precio y sus alérgenos, y **para Hacienda**, lo que propone Estook con lo que paga
 * en el local y para llevar. «Cambiar» enseña las seis opciones en la misma hoja.
 *
 * **Lo que se manda**: si nadie toca «¿Qué es?» ni «Cambiar», nada, y la API propone lo mismo (con
 * lo que lleva del almacén, además). Si se elige en las seis opciones, eso. Si solo se toca «¿Qué
 * es?», lo que propone Estook dentro de eso, salvo que siga dudoso: entonces queda «Por revisar».
 *
 * Varios de golpe, como se pasa una carta de papel, sigue en «Añadir varios platos».
 */
export function NuevoPlato({
  carta,
  seccionInicial,
  alCerrar,
  alVarios,
  alDesdeElAlmacen,
}: {
  readonly carta: MiCarta;
  readonly seccionInicial: string | null;
  readonly alCerrar: () => void;
  readonly alVarios: () => void;
  readonly alDesdeElAlmacen?: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  const [nombre, setNombre] = useState('');
  const [seccion, setSeccion] = useState<string>(seccionInicial ?? '');
  const [precio, setPrecio] = useState<number | null>(null);
  const [alergenos, setAlergenos] = useState<readonly string[]>([]);
  const [sinAlergenos, setSinAlergenos] = useState(false);
  /** Una API de antes no sabe lo de «No lleva ninguno» (0275). */
  const sePuedeDecir = carta.platos.some((p) => p.sinAlergenos !== undefined);
  /** Lo tocado en «¿Qué es?»; nulo, lo que propone Estook. */
  const [queEs, setQueEs] = useState<LoQuePuedeSer | null>(null);
  /** Lo elegido en las seis opciones; nulo, lo que propone Estook. */
  const [elegida, setElegida] = useState<CategoriaFiscal | null>(null);
  const [viendo, setViendo] = useState<'plato' | 'opciones'>('plato');
  const [enLasOpciones, setEnLasOpciones] = useState<CategoriaFiscal>('alimento');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [yaEstaba, setYaEstaba] = useState(false);

  const laSeccion = carta.secciones.find((s) => s.id === seccion);
  const nombreDeLaSeccion = laSeccion?.nombre ?? null;
  // **Lo que dice su tipo de bebida** (0190, la parte 2): una bebida nueva en «Kombuchas» ya sabe qué es.
  const delTipo = laSeccion?.paraHacienda ?? null;
  const propuesta = useMemo(() => {
    const sinMas = loQueProponeEstook({
      nombre,
      seccion: nombreDeLaSeccion,
      delAlmacen: [],
      delTipo,
    });
    if (queEs === null || elTipoParaHacienda(sinMas.categoria).queEs === queEs) return sinMas;
    if (queEs === 'otro_articulo') {
      return { categoria: 'otros' as const, dudaCon: null, porque: 'No se come ni se bebe' };
    }
    if (queEs === 'bebida') {
      // Una bebida: lo que diga su nombre como si estuviera entre las bebidas.
      return loQueProponeEstook({ nombre, seccion: 'Bebidas', delAlmacen: [], delTipo });
    }
    return { categoria: 'alimento' as const, dudaCon: null, porque: 'Es comida elaborada' };
  }, [nombre, nombreDeLaSeccion, delTipo, queEs]);
  const categoria = elegida ?? propuesta.categoria;
  const queSeVe: LoQuePuedeSer = queEs ?? elTipoParaHacienda(categoria).queEs;

  /** Lo que se manda: lo elegido, o lo tocado si no queda duda; si no, lo propone la API. */
  const seManda: CategoriaFiscal | undefined =
    elegida ?? (queEs !== null && propuesta.dudaCon === null ? propuesta.categoria : undefined);

  async function guardar() {
    setGuardando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{
      creados: { platoId: string }[];
      yaEstaban: string[];
    }>('crear_platos', {
      seccion_id: seccion === '' ? null : seccion,
      platos: [
        {
          nombre: nombre.trim(),
          precio_centimos: precio,
          ...(seManda === undefined ? {} : { categoria_fiscal: seManda }),
        },
      ],
    });
    if (!respuesta.ok) {
      setGuardando(false);
      setError(respuesta.error);
      return;
    }
    if (respuesta.datos.yaEstaban.length > 0) {
      setGuardando(false);
      setYaEstaba(true);
      return;
    }
    // Los alérgenos, en la ficha recién nacida (versión 1).
    const creado = respuesta.datos.creados[0];
    if (creado !== undefined && (alergenos.length > 0 || sinAlergenos)) {
      const conAlergenos = await cliente.ejecutar('cambiar_plato', {
        plato_id: creado.platoId,
        version: 1,
        ...(alergenos.length > 0 ? { alergenos } : { sin_alergenos: true }),
      });
      if (!conAlergenos.ok) {
        setGuardando(false);
        setError(conAlergenos.error);
        await refrescar();
        return;
      }
    }
    await refrescar();
    setGuardando(false);
    alCerrar();
  }

  if (viendo === 'opciones') {
    const volver = () => {
      setViendo('plato');
    };
    return (
      <Hoja
        abierta
        alCerrar={volver}
        titulo="¿Qué es para Hacienda?"
        pie={
          <Botones>
            <Boton tono="secundario" onClick={volver}>
              Dejarlo
            </Boton>
            <Boton
              tono="principal"
              onClick={() => {
                setElegida(enLasOpciones);
                setQueEs(elTipoParaHacienda(enLasOpciones).queEs);
                volver();
              }}
            >
              Elegir
            </Boton>
          </Botones>
        }
      >
        <LasSeisOpciones
          elegida={enLasOpciones}
          tipos={carta.tiposParaHacienda}
          alElegir={setEnLasOpciones}
        />
      </Hoja>
    );
  }

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo="Nuevo plato"
      pie={
        <Botones>
          <Boton tono="secundario" onClick={alCerrar}>
            Dejarlo
          </Boton>
          <Boton
            tono="principal"
            disabled={nombre.trim() === ''}
            cargando={guardando}
            textoCargando="Guardando"
            onClick={() => {
              void guardar();
            }}
          >
            Guardar plato
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e4 pt-e3">
        {yaEstaba && (
          <Aviso tono="info" titulo="Ya está en tu carta">
            Hay un plato que se llama así. Ábrelo desde la carta para cambiarlo.
          </Aviso>
        )}
        {error !== null && <ErrorEnCristiano error={error} />}
        <ElegirQueEs
          que={queSeVe}
          alElegir={(que) => {
            setQueEs(que);
            setElegida(null);
          }}
        />
        <div className="grid gap-e3 sm:grid-cols-2">
          <Campo
            etiqueta="Nombre"
            value={nombre}
            maxLength={120}
            onChange={(evento) => {
              setNombre(evento.target.value);
              setYaEstaba(false);
            }}
          />
          <Selector
            etiqueta="Sección"
            opciones={[
              { valor: '', texto: 'Sin sección' },
              ...carta.secciones.map((s) => ({ valor: s.id, texto: s.nombre })),
            ]}
            value={seccion}
            onChange={(evento) => {
              setSeccion(evento.target.value);
            }}
          />
          <CampoMoneda
            etiqueta="Precio, con IVA"
            valor={precio === null ? null : centimos(precio)}
            alCambiar={(valor) => {
              setPrecio(valor === null ? null : Number(valor));
            }}
          />
        </div>
        <details className="rounded-grande border border-borde">
          <summary className="flex min-h-toque cursor-pointer items-center px-e3 text-secundario font-semibold text-texto-suave">
            {alergenos.length === 0 ? 'Alérgenos' : `Alérgenos (${String(alergenos.length)})`}
          </summary>
          <div className="px-e3 pb-e3">
            <ElegirAlergenos
              puestos={alergenos}
              deLaReceta={[]}
              alCambiar={(puestos) => {
                setAlergenos(puestos);
                if (puestos.length > 0) setSinAlergenos(false);
              }}
              {...(sePuedeDecir
                ? { ninguno: { puesto: sinAlergenos, alCambiar: setSinAlergenos } }
                : {})}
            />
          </div>
        </details>
        <div className="flex flex-col gap-e2">
          <span className="text-secundario font-medium text-texto-suave">Para Hacienda</span>
          <TarjetaParaHacienda
            categoria={categoria}
            propuestoPorque={elegida === null ? propuesta.porque : null}
            tipos={carta.tiposParaHacienda}
            alCambiar={() => {
              setEnLasOpciones(categoria);
              setViendo('opciones');
            }}
          />
          {elegida === null && propuesta.dudaCon !== null && nombre.trim() !== '' && (
            <p className="text-etiqueta text-texto-suave">
              Estook no lo sabe seguro: quedará por revisar, al tipo más alto mientras tanto.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-e2">
          <Boton tono="texto" icono={<IconoAnadir size={16} />} onClick={alVarios}>
            Añadir varios platos
          </Boton>
          {alDesdeElAlmacen !== undefined && (
            <Boton tono="texto" icono={<IconoVincular size={16} />} onClick={alDesdeElAlmacen}>
              Traer del almacén
            </Boton>
          )}
        </div>
      </div>
    </Hoja>
  );
}
