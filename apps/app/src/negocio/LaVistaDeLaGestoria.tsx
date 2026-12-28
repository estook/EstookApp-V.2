import { Suspense, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { IconoAjustes, IconoAtras, IconoSalir } from '@estook/iconos';
import { puedeVer } from '@estook/permisos';
import { Boton, Cargando, EstadoVacio, Logo, LogoDelLocal, SiAlgoFalla } from '@estook/ui';
import { avisarDelFallo } from '@estook/utiles/observabilidad';
import { usarVolverAlCentro } from '../ganchos/usarElCentro.ts';
import { usarSigoAqui } from '../ganchos/usarSigoAqui.ts';
import { Ajustes, Gestoria, TicketsYFacturas } from '../pantallas/lasPantallas.ts';
import { BandaDeDemostracion } from '../sesion/BandaDeDemostracion.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { Carril } from './piezas.tsx';

/**
 * **Lo que ve una gestoría al entrar** (Roles 1.8; 0243): el trimestre del local para descargarlo, y sus tickets y
 * facturas. Una vista aparte, sin las apps del restaurante, que no son suyas.
 */
export function LaVistaDeLaGestoria() {
  const { yo, salir } = usarSesion();
  const navegar = useNavigate();
  const volver = usarVolverAlCentro();
  usarSigoAqui();
  const local = yo?.local ?? null;
  const varios =
    (yo?.locales ?? []).filter((l) => l.organizacionId === yo?.organizacion?.id).length > 1;
  return (
    <div className="min-h-dvh bg-fondo">
      <BandaDeDemostracion />
      <header className="border-b border-borde bg-superficie">
        <div className="mx-auto flex w-full max-w-[82rem] flex-wrap items-center gap-x-e4 gap-y-e2 px-e4 py-e3 max-[479px]:gap-x-e2">
          <Logo alto={24} />
          {local !== null && (
            <div className="flex min-w-[88px] flex-1 items-center gap-e2">
              <LogoDelLocal
                nombre={local.nombre}
                logo={local.logo}
                colorDeMarca={local.colorDeMarca}
                alto={32}
                cuadrado
              />
              <h1 className="truncate font-semibold text-texto">{local.nombre}</h1>
            </div>
          )}
          <nav
            className="ml-auto flex items-center gap-e2 max-[479px]:gap-0"
            aria-label="Tu cuenta"
          >
            {varios && (
              <Boton
                tono="secundario"
                icono={<IconoAtras size={18} />}
                onClick={() => {
                  void volver();
                }}
              >
                <Palabra>Otro local</Palabra>
              </Boton>
            )}
            <Boton
              tono="texto"
              icono={<IconoAjustes size={18} />}
              onClick={() => {
                void navegar('/ajustes');
              }}
            >
              <Palabra>Ajustes</Palabra>
            </Boton>
            <Boton
              tono="texto"
              icono={<IconoSalir size={18} />}
              onClick={() => {
                void salir();
              }}
            >
              <Palabra>Salir</Palabra>
            </Boton>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[82rem] px-e4 py-e5">
        <SiAlgoFalla
          clave="gestoria"
          alFallar={(fallo) => {
            avisarDelFallo(fallo, '/gestoria');
          }}
        >
          <Suspense fallback={<Cargando que="lo del trimestre" />}>
            <Routes>
              <Route path="ajustes" element={<ConVuelta />} />
              <Route path="ajustes/:seccion" element={<ConVuelta />} />
              <Route path="*" element={<LoSuyo />} />
            </Routes>
          </Suspense>
        </SiAlgoFalla>
      </main>
    </div>
  );
}

/** En el móvil quedan los dibujos; el lector de pantalla sigue diciendo la palabra. */
const Palabra = ({ children }: { readonly children: string }) => (
  <span className="max-[479px]:sr-only">{children}</span>
);

function ConVuelta() {
  const navegar = useNavigate();
  return (
    <div className="flex flex-col gap-e4">
      <div>
        <Boton
          tono="secundario"
          icono={<IconoAtras size={18} />}
          onClick={() => {
            void navegar('/');
          }}
        >
          Volver al trimestre
        </Boton>
      </div>
      <Ajustes />
    </div>
  );
}

function LoSuyo() {
  const { yo, permisos } = usarSesion();
  const [que, setQue] = useState<'trimestre' | 'documentos'>('trimestre');
  // En el plan de gestión no hay tickets de Estook: lo de la gestoría lo descarga el local, en Cuentas.
  if (yo?.cuenta?.enGestion === true) {
    return (
      <EstadoVacio
        dibujo="candado"
        titulo="Este local lo prepara y te lo manda"
        frase="Con su plan, los datos para la gestoría los descarga quien lleva el local."
        sinAccionPorque="Está en Cuentas › Para la gestoría."
      />
    );
  }
  return (
    <div className="syn-vista-de-la-gestoria">
      {puedeVer(permisos, 'accion.ver_documentos') && (
        <div className="syn">
          <Carril
            etiqueta="Qué quieres ver"
            opciones={[
              { valor: 'trimestre', texto: 'El trimestre' },
              { valor: 'documentos', texto: 'Tickets y facturas' },
            ]}
            valor={que}
            alElegir={setQue}
          />
        </div>
      )}
      {que === 'trimestre' ? <Gestoria suya /> : <TicketsYFacturas />}
    </div>
  );
}
