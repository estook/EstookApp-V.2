/** Las pantallas del APPCC que son las mismas en Gestión y en la tablet de cocina (0238). */
export * from './contrato.ts';
export * from './puerta.tsx';
export * from './piezas.tsx';
export * from './comoSeDice.ts';
export { losGrados } from './losGrados.ts';
export { conLoPendiente, type LoGuardado } from './loPendiente.ts';
export { AbrirLaCocina } from './AbrirLaCocina.tsx';
export { ElNumeroMalo, MedirDeNuevo, QueHaPasado } from './AlgoVaMal.tsx';
export { CerrarElDia, DarPorResuelto, LoDelCierre } from './CerrarElDia.tsx';
export { ElAceite } from './ElAceite.tsx';
export { Etiquetar, VerLaEtiqueta } from './Etiquetar.tsx';
export { LaEtiqueta } from './LaEtiqueta.tsx';
export { LaLimpieza } from './LaLimpieza.tsx';
export {
  AcabarElProceso,
  EmpezarUnProceso,
  Fichas,
  FilaDeUnProceso,
  LoEnMarcha,
} from './LoQueLlevaSuTiempo.tsx';
export { MedirUno } from './MedirUno.tsx';
export { RevisarElGenero } from './RevisarElGenero.tsx';
export { Disco, LosAlergenos } from './LosAlergenos.tsx';
export { LaTabletDelAppcc } from './tablet/LaTabletDelAppcc.tsx';
export { olvidarLasCopias } from './tablet/usarLaTablet.ts';
