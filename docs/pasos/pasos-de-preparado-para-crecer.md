# Pasos de «Preparado para crecer»

> **Para qué es esto:** poner en marcha la [0225](../decisiones/0225-preparado-para-crecer.md). **Con tres migraciones y la API.** Va después de la de Stripe (la 111). Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Preparado para crecer (0225)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla y migrar

En el terminal, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que ha puesto la **0191**, la **0192** y la **0193**.
- **Si falla alguna:** no despliegues la API. Mándame lo que pone. Lo de siempre sigue funcionando.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

La caja para Windows no hay que publicarla ahora: lo suyo va con la entrega siguiente. Mientras, trabaja como hasta hoy.

## 4 · Probarlo en IKATZ

1. **Dos aparatos.** Abre Estook TPV en el ordenador y en el móvil (en el navegador, `estook.com/tpv/`), con la caja abierta. En uno, saca 5 € de la caja. **En el otro, mira la caja: baja en un par de segundos**, sin tocar nada.
2. **Las fotos.** En el móvil, abre **Carta**, sal y vuelve a entrar. La segunda vez, las fotos salen al momento.
3. **El Almacén.** Baja hasta el final de la lista y busca un producto por su nombre: sale igual que siempre, y el número de productos es el mismo.
4. **El admin.** Abre **Clientes**: salen todos.

**Si algo no sale así:** una foto y la hora.
