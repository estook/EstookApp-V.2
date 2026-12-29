import { useId, useState, type FormEvent } from 'react';
import { MESES_COMO_MUCHO, porQueNoValeLaComision } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  Boton,
  Botones,
  CAJA,
  Campo,
  Envoltorio,
  ErrorEnCristiano,
  PanelLateral,
  clases,
} from '@estook/ui';
import { Cabecera } from '../../armazon/Cabecera.tsx';
import { Carta, Casilla, Grupo, Interruptor, Volver } from '../../armazon/piezas.tsx';
import { fechaCorta } from '../../datos/clientes.ts';
import type { LasDeUnVendedor, VendedorEnLista } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { COMISION_EN_BLANCO, laComisionDelBorrador } from './borrador-de-la-comision.ts';
import { ComoCobra, CuantoCobra } from './Comision.tsx';
import { SuContrato, type ContratoElegido } from './Contrato.tsx';
import { Pasos } from './Pasos.tsx';
import { FilaDelTipo } from './piezas-de-la-oferta.tsx';

/** Dar de alta a un vendedor, y ver y cambiar sus datos (A3 · 0076; el aspecto, de la 0247). */

const sinVacio = (valor: string) => (valor.trim() === '' ? null : valor.trim());

interface Datos {
  readonly nombre: string;
  readonly telefono: string;
  readonly correo: string;
}

function LosCampos({
  datos,
  alCambiar,
  apagados = false,
}: {
  readonly datos: Datos;
  readonly alCambiar: (cambio: Partial<Datos>) => void;
  readonly apagados?: boolean;
}) {
  return (
    <>
      <Campo
        etiqueta="Nombre"
        name="nombre"
        value={datos.nombre}
        placeholder="Nombre y apellido"
        disabled={apagados}
        onChange={(evento) => {
          alCambiar({ nombre: evento.target.value });
        }}
        obligatorio
      />
      <div className="grid grid-cols-1 gap-[22px] min-[861px]:grid-cols-2 min-[861px]:gap-e4">
        <Campo
          etiqueta="Teléfono"
          tipo="telefono"
          name="telefono"
          value={datos.telefono}
          placeholder="600 000 000"
          disabled={apagados}
          onChange={(evento) => {
            alCambiar({ telefono: evento.target.value });
          }}
        />
        <Campo
          etiqueta="Correo"
          tipo="correo"
          name="correo"
          value={datos.correo}
          placeholder="nombre@ejemplo.es"
          disabled={apagados}
          onChange={(evento) => {
            alCambiar({ correo: evento.target.value });
          }}
        />
      </div>
    </>
  );
}

const PASOS = ['Quién es', 'Cómo cobra', 'Cuánto'] as const;

/** Por pasos (0245): quién es, cómo cobra y cuánto. Sin las comisiones en la base, solo quién es. */
export function NuevoVendedor({
  conComision,
  conContratos,
  alVolver,
  alCrear,
}: {
  /** Si la API y la base conocen las comisiones (0248). */
  readonly conComision: boolean;
  /** Y si saben guardar su contrato (0249). */
  readonly conContratos: boolean;
  readonly alVolver: () => void;
  readonly alCrear: (vendedorId: string) => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [datos, setDatos] = useState<Datos>({ nombre: '', telefono: '', correo: '' });
  const [conCodigo, setConCodigo] = useState(true);
  const [paso, setPaso] = useState(0);
  const [borrador, setBorrador] = useState(COMISION_EN_BLANCO);
  const [contrato, setContrato] = useState<ContratoElegido | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const pila = datos.nombre.trim().split(' ')[0] ?? '';
  const comision = laComisionDelBorrador(borrador);
  const ultimo = !conComision || paso === 2;

  function ir(a: number) {
    setError(null);
    setPaso(a);
    window.scrollTo(0, 0);
  }

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (!ultimo) {
      ir(paso + 1);
      return;
    }
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ vendedorId: string }>('admin_crear_vendedor', {
      nombre: datos.nombre,
      telefono: sinVacio(datos.telefono),
      correo: sinVacio(datos.correo),
      notas: null,
      con_codigo: conCodigo,
      ...(conComision ? { comision } : {}),
      ...(conComision && contrato !== null ? { contrato } : {}),
    });
    if (!respuesta.ok) {
      setEnviando(false);
      // Un correo que no lo es se arregla donde se escribe.
      const campos = respuesta.error.detalle?.['campos'];
      if (Array.isArray(campos) && campos.some((c) => String(c) in datos)) ir(0);
      setError(respuesta.error);
      return;
    }
    await alCrear(respuesta.datos.vendedorId);
  }

  const codigo = (
    <FilaDelTipo
      tipo="sin"
      nombre="Código sin descuento"
      que={`Se crea ya${pila === '' ? '' : ` con ${pila}`}. Quien lo usa paga el precio normal y cuenta como cliente suyo.`}
    >
      <Interruptor nombre="Código sin descuento" puesto={conCodigo} alCambiar={setConCodigo} />
    </FilaDelTipo>
  );

  return (
    <form
      onSubmit={(evento) => {
        void alEnviar(evento);
      }}
      className="mx-auto flex w-full max-w-[920px] flex-col"
    >
      <Volver a="Vendedores" alVolver={alVolver} />
      <Cabecera titulo="Nuevo vendedor" />
      {conComision && <Pasos pasos={PASOS} aqui={paso} alIr={ir} />}
      <div
        className={clases('flex flex-col gap-e4 min-[861px]:gap-[20px]', !conComision && 'mt-e5')}
      >
        {paso === 0 && (
          <Carta campos titulo="Quién es">
            <LosCampos
              datos={datos}
              alCambiar={(cambio) => {
                setDatos((antes) => ({ ...antes, ...cambio }));
              }}
            />
          </Carta>
        )}
        {!conComision && codigo}
        {conComision && paso === 1 && (
          <Carta campos>
            {codigo}
            <h2 className="text-seccion font-semibold tracking-[-0.01em]">Cómo cobra {pila}</h2>
            <ComoCobra
              alElegir={(tipo) => {
                setBorrador((b) => ({ ...b, tipo }));
                ir(2);
              }}
            />
          </Carta>
        )}
        {paso === 2 && <CuantoCobra borrador={borrador} alCambiar={setBorrador} />}
        {paso === 2 && conContratos && <SuContrato elegido={contrato} alElegir={setContrato} />}
        {error !== null && <ErrorEnCristiano error={error} />}
        <div className="flex justify-between gap-e3 [&>:last-child:not(:first-child)]:min-w-[200px] [&>:only-child[type=submit]]:ml-auto">
          {paso > 0 && (
            <Boton
              tono="secundario"
              onClick={() => {
                ir(paso - 1);
              }}
            >
              Atrás
            </Boton>
          )}
          {paso !== 1 && (
            <Boton
              type="submit"
              tono="principal"
              cargando={enviando}
              textoCargando="Un momento"
              disabled={paso === 2 && porQueNoValeLaComision(comision) !== null}
            >
              {ultimo ? 'Crear el vendedor' : 'Siguiente'}
            </Boton>
          )}
        </div>
      </div>
    </form>
  );
}

export function SusDatos({
  vendedor: v,
  comisiones,
  alCerrar,
  alHecho,
}: {
  readonly vendedor: VendedorEnLista;
  /** Falta, o es nulo, si la API o la base todavía no conocen las comisiones (0248). */
  readonly comisiones: LasDeUnVendedor | null | undefined;
  readonly alCerrar: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const id = useId();
  const [datos, setDatos] = useState({
    nombre: v.nombre,
    telefono: v.telefono ?? '',
    correo: v.correo ?? '',
    notas: v.notas ?? '',
  });
  const [deBaja, setDeBaja] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const yaNoEsta = v.bajaEn !== null;

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_cambiar_el_vendedor', {
      vendedor_id: v.id,
      nombre: datos.nombre,
      telefono: sinVacio(datos.telefono),
      correo: sinVacio(datos.correo),
      notas: sinVacio(datos.notas),
    });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alHecho();
    alCerrar();
  }

  if (deBaja) {
    return (
      <DarDeBaja
        vendedor={v}
        conComision={comisiones != null}
        alCerrar={() => {
          setDeBaja(false);
        }}
        alHecho={async () => {
          await alHecho();
          alCerrar();
        }}
      />
    );
  }

  return (
    <PanelLateral abierta titulo="Sus datos" alCerrar={alCerrar}>
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="flex flex-col gap-[20px] pt-e4"
      >
        <LosCampos
          datos={datos}
          apagados={yaNoEsta}
          alCambiar={(cambio) => {
            setDatos((antes) => ({ ...antes, ...cambio }));
          }}
        />
        <Envoltorio id={id} etiqueta="Notas" ayuda="Solo las ve Estook.">
          <textarea
            id={id}
            rows={4}
            maxLength={2000}
            value={datos.notas}
            disabled={yaNoEsta}
            onChange={(evento) => {
              setDatos((antes) => ({ ...antes, notas: evento.target.value }));
            }}
            className={clases(CAJA, 'py-e2')}
          />
        </Envoltorio>
        {error !== null && <ErrorEnCristiano error={error} />}
        {v.bajaEn !== null ? (
          <p className="text-secundario text-texto-suave">
            De baja desde el {fechaCorta(v.bajaEn)}: sus códigos están cerrados.{' '}
            {comisiones?.baja == null
              ? 'Sus clientes siguen siendo suyos.'
              : comisiones.baja.aunGana
                ? `Sigue ganando por sus clientes hasta el ${fechaCorta(comisiones.baja.ganaHasta)}.`
                : 'Ya no gana nada: todo se queda en Estook.'}
          </p>
        ) : (
          <Botones>
            <Boton type="submit" tono="principal" cargando={enviando} textoCargando="Guardando">
              Guardar
            </Boton>
            <Boton tono="secundario" onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton
              tono="peligro"
              onClick={() => {
                setDeBaja(true);
              }}
            >
              Dar de baja
            </Boton>
          </Botones>
        )}
      </form>
    </PanelLateral>
  );
}

/** Los meses que vienen puestos al irse sin haber fallado (0245). */
const MESES_QUE_SIGUE = 12;

function DarDeBaja({
  vendedor: v,
  conComision,
  alCerrar,
  alHecho,
}: {
  readonly vendedor: VendedorEnLista;
  readonly conComision: boolean;
  readonly alCerrar: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [porque, setPorque] = useState<'fallo' | 'se_va'>('fallo');
  const [meses, setMeses] = useState(MESES_QUE_SIGUE);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const siguen = v.cifras.pagando;

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_dar_de_baja_al_vendedor', {
      vendedor_id: v.id,
      ...(!conComision ? { motivo } : porque === 'fallo' ? { porque, motivo } : { porque, meses }),
    });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alHecho();
  }

  const quePaso = (
    <Campo
      etiqueta={conComision ? 'Qué ha pasado' : 'Por qué'}
      name="motivo"
      value={motivo}
      ayuda={
        conComision
          ? 'Queda guardado, por si hay que enseñarlo.'
          : 'Se queda escrito en la auditoría.'
      }
      onChange={(evento) => {
        setMotivo(evento.target.value);
      }}
      obligatorio
    />
  );

  return (
    <PanelLateral abierta titulo={`Dar de baja a ${v.nombre}`} alCerrar={alCerrar}>
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="flex flex-col gap-[20px] pt-e4"
      >
        {conComision ? (
          <>
            <p>
              Sus códigos se cierran.{' '}
              {siguen === 0
                ? 'Sus clientes siguen con Estook y no notan nada.'
                : siguen === 1
                  ? 'El cliente que paga sigue con Estook y no nota nada.'
                  : `Los ${String(siguen)} clientes que pagan siguen con Estook y no notan nada.`}
            </p>
            <div role="radiogroup" aria-label="Por qué se va" className="flex flex-col gap-[10px]">
              {(
                [
                  [
                    'fallo',
                    'Ha fallado a su contrato',
                    'Deja de ganar hoy. Todo lo que paguen sus locales se queda en Estook.',
                  ],
                  [
                    'se_va',
                    'Se va sin haber fallado',
                    'Sigue ganando los meses que diga su contrato, solo por los locales que paguen.',
                  ],
                ] as const
              ).map(([cual, titulo, que]) => (
                <button
                  key={cual}
                  type="button"
                  role="radio"
                  aria-checked={porque === cual}
                  onClick={() => {
                    setPorque(cual);
                  }}
                  className={clases(
                    'rounded-grande border px-[18px] py-[14px] text-left',
                    porque === cual
                      ? 'border-naranja bg-naranja-suave [box-shadow:inset_0_0_0_1px_var(--color-naranja)]'
                      : 'border-borde-fuerte',
                  )}
                >
                  <span className="block font-semibold">{titulo}</span>
                  <span className="block text-secundario text-texto-suave">{que}</span>
                </button>
              ))}
            </div>
            {porque === 'fallo' ? (
              quePaso
            ) : (
              <Grupo titulo="Sigue ganando durante" nota="Con 0, deja de ganar hoy.">
                <Casilla
                  nombre="Cuántos meses sigue ganando"
                  valor={meses}
                  minimo={0}
                  maximo={MESES_COMO_MUCHO}
                  unidad={['mes', 'meses']}
                  alCambiar={setMeses}
                />
              </Grupo>
            )}
            <p className="text-secundario text-texto-suave">
              Lo que ya había ganado se le paga igual.
            </p>
          </>
        ) : (
          <>
            <p>
              Sus códigos se cierran. Sus clientes siguen con Estook, no notan nada y siguen
              apuntados como suyos.
            </p>
            {quePaso}
          </>
        )}
        {error !== null && <ErrorEnCristiano error={error} />}
        <Botones>
          <Boton type="submit" tono="peligro" cargando={enviando} textoCargando="Un momento">
            Dar de baja a {v.nombre.split(' ')[0]}
          </Boton>
          <Boton tono="secundario" onClick={alCerrar}>
            Cancelar
          </Boton>
        </Botones>
      </form>
    </PanelLateral>
  );
}
