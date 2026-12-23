# Pasos de la misma regla en todas las puertas

> **Para qué es esto:** poner en marcha la [0209](../decisiones/0209-la-misma-regla-en-todas-las-puertas.md). **No hay migración.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«La misma regla en todas las puertas (0209)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto.

## 3 · Probarlo

1. **Equipo › Personas**, invita a alguien nuevo de camarero: entra y sale su PIN, como siempre.
2. **Invita otra vez a esa persona**, con el mismo correo y de cocinero: también entra. Después, retírale el acceso.
3. **Si algo de esto no va**, dime qué frase sale en la pantalla.
