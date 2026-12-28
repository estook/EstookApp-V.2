# Pasos de Servicio y Negocio, entrega 1

> **Para qué es esto:** poner en marcha la [0241](../decisiones/0241-jornadas-cierres-personal-y-los-objetivos.md): el menú nuevo, Jornadas, Cierres de caja, Delivery, Personal y los objetivos de cada uno. Lleva **una migración (0203) y la API**.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Servicio y Negocio, entrega 1 (0241)». **Después de la de la propuesta (la #359), nunca antes.**
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerla y poner la migración

En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0203** y que está todo al día, con 203.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · El menú y Servicio, en IKATZ

1. Abre Estook y mira el menú.
   - **Debe salir:** Negocio, Servicio y Equipo, y después Almacén, Escandallos, Carta y Calendario. En Servicio ya no está Empleados y sí **Cierres de caja**.
2. En **Servicio** → **Jornadas**, cambia de **Día** a **Semana** y a **Mes**, y usa las flechas.
   - **Debe salir:** todo en una pantalla, sin pestañas, y el periodo que has elegido entre las flechas.
3. En **Servicio** → **Cierres de caja**, toca un día del calendario.
   - **Debe salir:** al lado, lo que debía haber, lo que se contó y la diferencia. **Ver el … entero** abre ese día como siempre.
4. En **Servicio** → **Delivery**, mira Uber Eats y para llevar.
   - **Debe salir:** lo vendido, lo que se queda la plataforma y lo que te llega. Glovo, si no está conectado, lo dice.

## 5 · Los objetivos

1. En **Equipo** → **Personas**, toca **Poner un objetivo a todos**, escribe una cifra al mes y **Guardar**.
   - **Debe salir:** «El objetivo de todos: … al mes por persona».
2. En una persona de sala, toca **Objetivos**, a la izquierda de **Acceso**. Ponle otra cifra, y en **Añadir un objetivo de platos** elige una sección, por ejemplo los postres.
   - **Debe salir:** arriba, lo que lleva este mes y lo que tocaría llevar hoy.
3. Entra en Estook con la cuenta de esa persona.
   - **Debe salir:** en su Panel, la tarjeta morada **Tu objetivo**, con lo suyo y nada de los demás.
4. Mira a un cocinero en **Personas**.
   - **Debe salir:** solo **Acceso**. A la cocina no se le ponen objetivos de ventas.

## 6 · Personal

1. En **Negocio** → **Personal**, toca a alguien.
   - **Debe salir:** a la derecha, sus ventas, sus platos, sus horas y cómo va con su objetivo.
2. Compara lo que pone ahí con lo que ve esa persona en su Panel.
   - **Debe salir:** la misma cifra.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla.
