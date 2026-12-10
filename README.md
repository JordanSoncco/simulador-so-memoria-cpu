<div align="center">

# SO Memory & CPU Studio

**Simulador interactivo de gestión de memoria y planificación de CPU para Sistemas Operativos.**
Visualiza paso a paso cómo se asignan procesos en memoria y cómo la CPU los planifica.

[![Demo en vivo](https://img.shields.io/badge/Demo-en%20vivo-1d4ed8?style=for-the-badge&logo=githubpages&logoColor=white)](https://jordansoncco.github.io/simulador-so-memoria-cpu/)

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6e9f18?logo=vitest&logoColor=white)

</div>

---

## ¿Qué es?

**SO Memory & CPU Studio** es una aplicación web que permite experimentar con los algoritmos clásicos de Sistemas Operativos de forma visual e interactiva. Puedes cargar escenarios de ejemplo o crear los tuyos, reproducir la simulación a la velocidad que prefieras y comparar algoritmos lado a lado.

> Funciona 100 % en el navegador: sin backend, sin cuentas y sin instalar nada para usar la [demo en vivo](https://jordansoncco.github.io/simulador-so-memoria-cpu/).

## Módulos y algoritmos

| Módulo | Qué simula | Algoritmos y políticas |
| --- | --- | --- |
| **Particiones fijas** | Memoria dividida en particiones de tamaño fijo, con fragmentación interna y externa | Mejor, Primer y Peor Ajuste · FCFS, SJF, SRTF (expulsivo) y Round Robin · cola única o por partición |
| **Particiones dinámicas** | Memoria con huecos de tamaño variable, fusión de huecos y compactación | Primer, Mejor y Peor Ajuste · FCFS, SJF, SRTF (expulsivo) y Round Robin · auto-compactación |
| **Paginación, TLB y EAT** | Marcos no contiguos, tabla de páginas, traducción MMU, bit de validez, demanda y rendimiento | Asignación no contigua/secuencial/manual · TLB (LRU/FIFO) · Demanda activa (V=0→1) · EAT 1 y 2 niveles |
| **Planificación de CPU** | Plano de Gantt cartesiano 2D interactivo, cola de procesos por unidad de tiempo, cuadro de métricas (`T.LL`, `T.S.`, `T.F.`, `T.R.`, `T.E.`) y fórmulas paso a paso | FCFS (No Expulsivo), SJF (No Expulsivo), SRTF (Expulsivo) y Round Robin (Quantum configurable) |

## Características

- **Reproducción a tu ritmo:** velocidad continua de `0.1x` a `10x`, paso a paso, y botones para **Reiniciar** o **Terminar** la simulación al instante.
- **Indicadores en cada instante:** memoria ocupada, libre, fragmentación interna y externa, en **K** y en **%**, con explicaciones de las fórmulas.
- **Módulo completo de Paginación y Memoria Virtual:** mapeo interactivo **Memoria Lógica ↔ Tabla de Páginas ↔ Marcos Físicos**, circuito **MMU + TLB** (políticas `LRU` / `FIFO`) paso a paso, **paginación por demanda** con bit de validez (`V=1/0`), calculadora **EAT** de **1 y 2 niveles** con despejes inversos (`h mín` y `p máx`) y gráficas SVG de sensibilidad, además de presets listos para todas las **Actividades (1–4)** y **Talleres (1–4)**.
- **Plano de Gantt Cartesiano 2D (CPU):** visualización con ejes cartesianos, bloques unitarios coloreados, marca roja `+` en `T.F.`, vista previa punteada en `t=0`, cola por unidad de tiempo sincronizada, Zoom `+/-`, Lupa rectangular, Modo Mover y scrollbars.
- **Comparadores sincronizados:** observa varios algoritmos de memoria al mismo tiempo o abre la comparativa modal de las **4 políticas clásicas de CPU** destacando el menor tiempo de espera promedio (`TĒ`).
- **Fórmulas paso a paso:** desglose explícito de sumatorias y cálculo de promedios (`TR̄` y `TĒ`) junto al cuadro de métricas.
- **Editores amigables:** edita trabajos y particiones con formularios validados, genera escenarios **aleatorios** o impórtalos desde `.txt` / `.csv`.
- **Narrador de eventos:** muestra qué ocurre en cada instante sin mover el resto de la interfaz.
- **Exportación:** descarga los resultados en **CSV**, exporta el plano de Gantt 2D y la cola en **PNG de alta resolución** o imprime el reporte en **PDF**.
- **Accesible y adaptable:** tema claro, oscuro o del sistema, atajos de teclado y diseño responsive.
- **Versión portable:** genera un único archivo HTML que funciona sin conexión.

## Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `Espacio` | Reproducir / pausar |
| `←` / `→` | Paso anterior / siguiente |
| `Home` / `End` | Reiniciar / terminar |
| `F` | Modo presentación |

## Inicio rápido

Requiere [Node.js](https://nodejs.org/) 20 o superior.

```bash
git clone https://github.com/JordanSoncco/simulador-so-memoria-cpu.git
cd simulador-so-memoria-cpu
npm install
npm run dev
```

### Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm test` | Pruebas unitarias de los motores (Vitest) |
| `npm run typecheck` | Verificación de tipos con TypeScript |
| `npm run build` | Compilación de producción en `dist/` |
| `npm run build:portable` | Archivo único offline en `dist-portable/index.html` |

## Arquitectura

La lógica de Sistemas Operativos está separada de la interfaz: los motores son funciones puras, fáciles de probar y de reutilizar.

```text
src/
├── engines/         # Lógica pura (sin UI): memoria fija, memoria dinámica, paginación y planificador de CPU
│   └── __tests__/   # Pruebas automatizadas de los algoritmos
├── components/
│   ├── common/      # Barra de tiempo, narrador, gráficas, editor de trabajos, diálogos
│   ├── layout/      # Cabecera e indicadores (KPIs)
│   └── modules/     # Vistas de particiones fijas, dinámicas, paginación y CPU
├── hooks/           # Reproducción (velocidad, atajos) y notificaciones
├── data/            # Escenarios de ejemplo y fórmulas didácticas
├── utils/           # Colores, CSV, tema y utilidades de UI
└── types/           # Contratos TypeScript compartidos
```

## Tecnologías

React 19 · TypeScript · Vite · Tailwind CSS 4 · Vitest · Lucide Icons

---

<div align="center">

Hecho por [Jordan Soncco](https://github.com/JordanSoncco)

</div>
