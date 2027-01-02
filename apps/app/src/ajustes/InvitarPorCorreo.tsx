import { useId, useState, type FormEvent } from 'react';
import { PUESTOS_POR_CORREO, seEligenLosLocales, type PuestoPorCorreo } from '@estook/dominio';
import { IconoAnadir } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Avatar, Boton, Campo, ErrorEnCristiano, Hoja, Interruptor } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { Que } from './piezas.tsx';
import type { QuienLlevaLaEmpresa } from './quienLaLleva.ts';

/** Qué hace cada puesto, en una línea. El nombre lo dice la API. */
const QUE_HACE: Readonly<Record<PuestoPorCorreo, string>> = {
  direccion: 'Lo ve y lo cambia todo, también el plan y los pagos',
  area_manager: 'Lleva los restaurantes que elijas, con sus números y su equipo',
  gerente: 'Lleva un restaurante, con su equipo y su caja',
  administrador_de_cuenta: 'El plan, los pagos y dar de alta a la gente',
  rrhh: 'El equipo, los horarios y lo que cuestan, en todos',
  chef_corporativo: 'Los escandallos y la carta de todos',
  compras_central: 'El almacén, los proveedores y los precios de todos',
  gestoria: 'Las facturas y el trimestre. Mira, y no cambia nada',
};

/** Los que se ofrecen a la vista. Los de oficina, plegados: no los usa casi nadie con pocos restaurantes. */
const A_LA_VISTA: readonly PuestoPorCorreo[] = ['direccion', 'area_manager', 'gerente'];

/** Los que da también quien lleva un solo local: con ellos no se invita por correo. */
const DE_UN_LOCAL: readonly string[] = [
  'gerente',
  'jefe_de_cocina',
  'jefe_de_sala',
  'cocinero',
  'camarero',
];

/**
 * **Invitar por correo a quien lleva la empresa** (0284): otro propietario, un manager o la oficina. Igual que su
 * maqueta, la pantalla 11 de `docs/maquetas/locales-y-planes.html`. A la plantilla se le da su PIN en mano, desde
 * Equipo › Personas.
 */
export function InvitarPorCorreo({
  la,
  alVolver,
  alCerrar,
  alMandarla,
}: {
  readonly la: QuienLlevaLaEmpresa;
  readonly alVolver?: () => void;
  readonly alCerrar: () => void;
  readonly alMandarla: (correo: string) => void;
}) {
  const { cliente } = usarSesion();
  const suFormulario = useId();
  const varios = la.locales.length > 1;
  // Con un restaurante no hay área que llevar: es su gerente.
  const puestos = la.puedoDar.flatMap((p) => {
    const rol = PUESTOS_POR_CORREO.find((uno) => uno === p.rol);
    return rol === undefined || (rol === 'area_manager' && !varios)
      ? []
      : [{ rol, puesto: p.puesto }];
  });
  const [correo, setCorreo] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [rol, setRol] = useState<PuestoPorCorreo | null>(null);
  // Ninguno puesto: lo que ve alguien se elige, no se le escapa a quien invita. Con uno solo, ese.
  const deEntrada = varios ? [] : la.locales.map((l) => l.id);
  const [locales, setLocales] = useState<readonly string[]>(deEntrada);
  const [conOficina, setConOficina] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const aLaVista = puestos.filter((p) => A_LA_VISTA.includes(p.rol));
  const deOficina = puestos.filter((p) => !A_LA_VISTA.includes(p.rol));
  const elige = rol !== null && seEligenLosLocales(rol);
  const listo = rol !== null && (!elige || locales.length > 0);

  function elegirPuesto(nuevo: PuestoPorCorreo) {
    setRol(nuevo);
    // El gerente es de uno y el manager de varios: al cambiar, se elige otra vez.
    setLocales(deEntrada);
  }

  async function mandarla(evento: FormEvent) {
    evento.preventDefault();
    if (enviando || rol === null) return;
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('invitar_por_correo', {
      correo,
      nombre,
      ...(apellidos.trim() === '' ? {} : { apellidos }),
      rol,
      ...(elige ? { locales } : {}),
    });
    setEnviando(false);
    if (respuesta.ok) alMandarla(correo.trim().toLowerCase());
    else setError(respuesta.error);
  }

  return (
    <Hoja
      abierta
      estrecha
      ajustada
      titulo="Invitar por correo"
      {...(alVolver === undefined ? {} : { alVolver })}
      alCerrar={alCerrar}
      pie={
        <div className="aj-pie aj-pie-entero">
          <Boton
            type="submit"
            form={suFormulario}
            tono="principal"
            ancho
            cargando={enviando}
            textoCargando="Enviándola"
            disabled={!listo}
          >
            Enviar la invitación
          </Boton>
        </div>
      }
    >
      <form
        id={suFormulario}
        className="aj-hoja flex flex-col gap-e4"
        onSubmit={(evento) => {
          void mandarla(evento);
        }}
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <Campo
          etiqueta="Su correo"
          tipo="correo"
          autoComplete="off"
          value={correo}
          onChange={(evento) => {
            setCorreo(evento.currentTarget.value);
          }}
          obligatorio
        />
        <div className="aj-parejas grid grid-cols-2 gap-e3">
          <Campo
            etiqueta="Nombre"
            value={nombre}
            onChange={(evento) => {
              setNombre(evento.currentTarget.value);
            }}
            obligatorio
          />
          <Campo
            etiqueta="Apellidos"
            value={apellidos}
            onChange={(evento) => {
              setApellidos(evento.currentTarget.value);
            }}
          />
        </div>

        <div>
          <p className="aj-rotulo">Su puesto</p>
          <div className="aj-enlista aj-elige" role="radiogroup" aria-label="Su puesto">
            {[...aLaVista, ...(conOficina ? deOficina : [])].map((p) => (
              <button
                key={p.rol}
                type="button"
                role="radio"
                aria-checked={rol === p.rol}
                onClick={() => {
                  elegirPuesto(p.rol);
                }}
              >
                <i aria-hidden="true" />
                <Que titulo={p.puesto} debajo={QUE_HACE[p.rol]} />
              </button>
            ))}
            {!conOficina && deOficina.length > 0 && (
              <button
                type="button"
                aria-expanded={false}
                onClick={() => {
                  setConOficina(true);
                }}
              >
                <IconoAnadir size={20} aria-hidden />
                <Que titulo="Puestos de oficina" />
              </button>
            )}
          </div>
        </div>

        {elige && varios && (
          <QueRestaurantes
            la={la}
            uno={rol === 'gerente'}
            elegidos={locales}
            alCambiar={setLocales}
          />
        )}
      </form>
    </Hoja>
  );
}

/**
 * La misma hoja, desde donde se añade a la plantilla (Equipo › Personas y el alta): «¿Otro propietario o un
 * manager?». Solo a quien lleva la empresa entera y puede invitar.
 */
export function OtroPropietarioOManager({
  alMandarla,
}: {
  readonly alMandarla: (correo: string) => void;
}) {
  const { yo } = usarSesion();
  const puede = (yo?.rolesQuePuedoDar ?? []).some((rol) => !DE_UN_LOCAL.includes(rol));
  const [abierta, setAbierta] = useState(false);
  const { data: la } = usarLectura<QuienLlevaLaEmpresa>('quien_lleva_la_empresa', {}, puede);
  if (!puede || la === undefined || la.puedoDar.length === 0) return null;
  return (
    <>
      <p className="text-center text-secundario text-texto-suave">
        ¿Otro propietario o un manager?{' '}
        <button
          type="button"
          className="min-h-toque font-semibold text-texto underline underline-offset-2"
          onClick={() => {
            setAbierta(true);
          }}
        >
          Invítalo por correo
        </button>
      </p>
      {abierta && (
        <InvitarPorCorreo
          la={la}
          alCerrar={() => {
            setAbierta(false);
          }}
          alMandarla={(correo) => {
            setAbierta(false);
            alMandarla(correo);
          }}
        />
      )}
    </>
  );
}

/** Los restaurantes, con su interruptor; a un gerente, uno solo. */
export function QueRestaurantes({
  la,
  uno = false,
  elegidos,
  alCambiar,
}: {
  readonly la: Pick<QuienLlevaLaEmpresa, 'locales'>;
  readonly uno?: boolean;
  readonly elegidos: readonly string[];
  readonly alCambiar: (elegidos: readonly string[]) => void;
}) {
  const titulo = uno ? 'Qué restaurante lleva' : 'Qué restaurantes lleva';
  if (uno) {
    return (
      <div>
        <p className="aj-rotulo">{titulo}</p>
        <div className="aj-enlista aj-elige" role="radiogroup" aria-label={titulo}>
          {la.locales.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={elegidos.includes(l.id)}
              onClick={() => {
                alCambiar([l.id]);
              }}
            >
              <i aria-hidden="true" />
              <Que titulo={l.nombre} />
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div>
      <p className="aj-rotulo">{titulo}</p>
      <ul className="aj-enlista" aria-label={titulo}>
        {la.locales.map((l) => (
          <li key={l.id}>
            <Avatar nombre={l.nombre} tamano={34} />
            <Que titulo={l.nombre} />
            <Interruptor
              etiquetaOculta
              etiqueta={l.nombre}
              puesto={elegidos.includes(l.id)}
              alCambiar={(puesto) => {
                alCambiar(puesto ? [...elegidos, l.id] : elegidos.filter((otro) => otro !== l.id));
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
