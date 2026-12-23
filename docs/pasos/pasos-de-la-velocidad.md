# Pasos de la velocidad

> **Para qué es esto:** poner en marcha lo que hace que el TPV y la app respondan antes, y comprobarlo en tus aparatos ([la decisión](../decisiones/0205-que-todo-responda-al-momento.md),
> [el informe](../auditorias/auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md)). **Con migración (la 0181) y desplegando la API.** Ninguna pantalla cambia, y ningún ticket ni
> ninguna cifra tampoco.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Que todo responda al momento (0205)»** ([#322](https://github.com/estook/EstookApp-V.2/pull/322)).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

**Mejor con el local cerrado**: mientras se hacen los índices, durante unos segundos no se puede cobrar.

En PowerShell, en la carpeta de Estook, de uno en uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** la `0181` aplicada, y **181 migraciones**.
- **Si falla:** no sigas y mándame lo que sale. No se queda a medias.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto. Todo sigue funcionando como antes.

## 4 · En el TPV

Cierra y abre Estook TPV una vez, para que coja lo nuevo. Con la tablet o la caja que uses de verdad:

1. **Abre una mesa libre.** Se ve al momento.
2. **Añade cuatro platos** seguidos y **mándalos**. Los platos salen al tocar; mandar, en medio segundo.
3. **Dale a Cobrar.** La ventana sale al momento, sin «Cargando la cuenta».
4. **Cobra en efectivo.** Menos de un segundo. Con la facturación encendida, algo más: espera a Verifacti.
5. **Venta rápida:** marca una caña, **Efectivo**. La ventana sale ya. Ciérrala sin cobrar: la caña sigue en el ticket.
6. **Vuelve a darle y cobra.** Sale un solo ticket.

- **Si algo tarda más de un segundo:** dime qué, en qué aparato, y si era la primera vez del día.

## 5 · En la app

1. **Sal y vuelve a entrar.** El Panel, lleno en unos 2 o 3 segundos (antes, 8).
2. **Pasa de Almacén a Escandallos, Carta, Equipo y Ventas.** Cada una, en medio segundo más o menos.
3. **Mira que las cifras son las de siempre**: Ventas de ayer y el food cost.

## 6 · Encendido todo un fin de semana

- **Qué hacer:** deja la caja y la tablet encendidas de viernes a lunes, sin cerrarlas.
- **Qué debe salir:** el lunes van igual de rápido.
- **Si van lentas:** no las cierres; hazme una foto y dime qué aparato es.
