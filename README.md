# SO Memory & CPU Studio — Simulador de Sistemas Operativos

Aplicación web interactiva para simular **gestión de memoria (particiones fijas y dinámicas)** y **planificación de procesos de CPU**, diseñada para presentaciones en clase y entregas académicas.

---

## Cumplimiento del Enunciado

1. **Políticas de planificación de procesos:** `FCFS`, `SJF`, `SRTF`, `Round Robin`, `Prioridad (NP / Apropiativo)` y `HRRN` (integradas en los simuladores de memoria y en el laboratorio de CPU).
2. **Políticas de gestión de memoria:** **Mejor Ajuste** (*Best Fit*), **Peor Ajuste** (*Worst Fit*), **Primer Ajuste** (*First Fit*) y **Siguiente Ajuste** (*Next Fit* en dinámicas).
3. **Particiones fijas y dinámicas:**
   - **Particiones Fijas:** Incluye los presets de clase (*Taller 1*, *Round Robin*, *15 Procesos*), colas por partición o cola única, diagrama Gantt por partición y comparador visual sincronizado de los 3 algoritmos.
   - **Particiones Dinámicas:** Modo **Temporal** (con fusión de huecos, detección de fragmentación externa y auto-compactación opcional) + modo **Taller 2 (170K)** interactivo con liberación de bloques al clic, puntero visual de Siguiente Ajuste y compactación manual.
4. **Gráficas e indicadores en cada instante $t$:** Ocupado, Libre, Fragmentación Interna (FI) y Fragmentación Externa (FE) expresados simultáneamente en forma **cuantitativa (`K`) y porcentual (`%`)**, con narrador de eventos paso a paso y popovers `?` con las fórmulas.

---

## Comandos Principales

```powershell
npm install           # Instala dependencias (solo la primera vez)
npm run dev           # Inicia el servidor local de desarrollo (Vite)
npm test              # Ejecuta las pruebas unitarias (Vitest)
npm run typecheck     # Verifica el tipado estricto de TypeScript
npm run build         # Genera la versión web estándar en dist/
npm run build:portable # Genera UN SOLO archivo offline en dist-portable/index.html (ideal Moodle)
```

> **Entrega en Moodle:** Tras ejecutar `npm run build:portable`, puedes subir directamente `dist-portable/index.html` (pesa menos de 1 MB y funciona con doble clic sin servidor ni conexión a internet). El archivo original se conserva respaldado en `legacy/`.

---

## Arquitectura del Código (Fácil de Explicar)

El proyecto separa estrictamente la **lógica matemática de Sistemas Operativos** de la **interfaz visual React**:

```text
src/
├── types/simulation.ts        # Contratos TypeScript de trabajos, bloques, snapshots y métricas
├── data/presets.ts            # Escenarios de clase (Taller 1, Taller 2 170K, CPU) y fórmulas didácticas
├── engines/                   # Lógica 100 % pura sin dependencias de UI
│   ├── fixedMemory.ts         # Motor de particiones fijas + eventos por instante
│   ├── dynamicMemory.ts       # Primitivas allocate / coalesce / compact + motor temporal
│   ├── cpuScheduler.ts        # Motor de planificación de CPU (7 políticas)
│   └── __tests__/             # Pruebas automatizadas que garantizan exactitud matemática
├── hooks/
│   ├── usePlayback.ts         # Reproducción Play/Pausa, velocidad (0.5x/1x/2x) y atajos de teclado
│   └── useToast.ts            # Notificaciones no intrusivas accesibles
├── utils/
│   ├── colors.ts              # Paleta semántica y formateadores (K, %, décimas)
│   ├── csv.ts                 # Importación .txt/.csv y exportación UTF-8 para Excel
│   ├── theme.ts               # Tema Claro / Oscuro / Sistema sin parpadeos
│   └── topLayer.ts            # Cierre suave y accesibilidad de modales nativos
└── components/
    ├── layout/                # Header (Modo Presentación, tema, guía) y KpiStrip con popovers ?
    ├── common/                # TimelineBar, EventNarrator, EvolutionChart, MemoryDonut, JobEditorList, ImportDialog
    └── modules/
        ├── fixed/             # Particiones Fijas + Comparador visual 3-en-1
        ├── dynamic/           # Particiones Dinámicas Temporal + Comparador 4-en-1 + Taller 2 (170K)
        └── cpu/               # Planificación de CPU + Diagrama de Gantt interactivo
```

---

## Guion Rápido de Exposición (3 Minutos)

1. **Particiones Fijas (`Taller 1`):** Muestra `t=0.0` (Ocupado `36K / 90.0%`, FI `4K / 10.0%`), avanza con `→` hasta `t=0.4` para señalar la aparición de **Fragmentación Externa (`4K`)** en el narrador, y abre **Comparar 3** para ver Mejor vs Primer vs Peor Ajuste lado a lado.
2. **Particiones Dinámicas (`Frag. Externa`):** En **Temporal**, avanza hasta ver el aviso ámbar de bloqueo (`⚠ Bloq.`), luego marca **Auto-compactar** para demostrar cómo desaparece el bloqueo. Cambia a **Taller 2 (170K)** y presiona **Ubicar P1+P2** y **Comparar 4**.
3. **Planificación CPU (`5P`):** Alterna entre `FCFS`, `SRTF` y `RR` y abre **Comparar 7** para destacar el mejor Retorno Medio.
4. **Tip al proyectar:** Presiona `F` (o el botón **Presentación**) para ocultar el panel lateral y ampliar las gráficas. Atajos: `Espacio` (Play/Pausa), `← / →` (paso anterior/siguiente).
