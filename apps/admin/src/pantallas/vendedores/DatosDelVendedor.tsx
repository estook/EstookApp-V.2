import { useId, useState, type FormEvent } from 'react';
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
import { Carta, Interruptor, Volver } from '../../armazon/piezas.tsx';
import { fechaCorta } from '../../datos/clientes.ts';
import type { VendedorEnLista } from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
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

export function NuevoVendedor({
  alVolver,
  alCrear,
}: {
  readonly alVolver: () => void;
  readonly alCrear: (vendedorId: string) => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [datos, setDatos] = useState<Datos>({ nombre: '', telefono: '', correo: '' });
  const [conCodigo, setConCodigo] = useState(true);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const pila = datos.nombre.trim().split(' ')[0] ?? '';

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ vendedorId: string }>('admin_crear_vendedor', {
      nombre: datos.nombre,
      telefono: sinVacio(datos.telefono),
      correo: sinVacio(datos.correo),
      notas: null,
      con_codigo: conCodigo,
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    await alCrear(respuesta.datos.vendedorId);
  }

  return (
    <form
      onSubmit={(evento) => {
        void alEnviar(evento);
      }}
      className="mx-auto flex w-full max-w-[920px] flex-col"
    >
      <Volver a="Vendedores" alVolver={alVolver} />
      <Cabecera titulo="Nuevo vendedor" />
      <div className="mt-e5 flex flex-col gap-e4 min-[861px]:gap-[20px]">
        <Carta campos titulo="Quién es">
          <LosCampos
            datos={datos}
            alCambiar={(cambio) => {
              setDatos((antes) => ({ ...antes, ...cambio }));
            }}
          />
        </Carta>
        <FilaDelTipo
          tipo="sin"
          nombre="Código sin descuento"
          que={`Se crea ya${pila === '' ? '' : ` con ${pila}`}. Quien lo usa paga el precio normal y cuenta como cliente suyo.`}
        >
          <Interruptor nombre="Código sin descuento" puesto={conCodigo} alCambiar={setConCodigo} />
        </FilaDelTipo>
        {error !== null && <ErrorEnCristiano error={error} />}
        <div className="flex justify-end">
          <Boton type="submit" tono="principal" cargando={enviando} textoCargando="Un momento">
            Crear el vendedor
          </Boton>
        </div>
      </div>
    </form>
  );
}

export function SusDatos({
  vendedor: v,
  alCerrar,
  alHecho,
}: {
  readonly vendedor: VendedorEnLista;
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
            De baja desde el {fechaCorta(v.bajaEn)}: sus códigos están cerrados. Sus clientes siguen
            siendo suyos.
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

function DarDeBaja({
  vendedor: v,
  alCerrar,
  alHecho,
}: {
  readonly vendedor: VendedorEnLista;
  readonly alCerrar: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_dar_de_baja_al_vendedor', {
      vendedor_id: v.id,
      motivo,
    });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alHecho();
  }

  return (
    <PanelLateral abierta titulo={`Dar de baja a ${v.nombre}`} alCerrar={alCerrar}>
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="flex flex-col gap-[20px] pt-e4"
      >
        <p>
          Sus códigos se cierran. Sus clientes siguen con Estook, no notan nada y siguen apuntados
          como suyos.
        </p>
        <Campo
          etiqueta="Por qué"
          name="motivo"
          value={motivo}
          autoFocus
          ayuda="Se queda escrito en la auditoría."
          onChange={(evento) => {
            setMotivo(evento.target.value);
          }}
          obligatorio
        />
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
