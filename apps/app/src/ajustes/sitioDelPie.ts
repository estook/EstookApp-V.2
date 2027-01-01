import { createContext } from 'react';

/** El sitio del pie, que lo pone la hoja. Nulo fuera de ella. */
export const SitioDelPie = createContext<HTMLElement | null>(null);
