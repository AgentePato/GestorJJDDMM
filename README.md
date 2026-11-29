# 🏸 Gestor JJDDMM

Aplicación para gestionar los torneos de bádminton de los Juegos Deportivos Municipales:
**Individual**, **Dobles** y **Equipos**.

Funciona en el navegador (Safari, Chrome…), en Mac o en Windows, **sin instalar nada y sin internet**.

## Cómo abrirla en el Mac

1. En GitHub, pulsa el botón verde **Code → Download ZIP**.
2. Abre el ZIP descargado (se descomprime solo en la carpeta *Descargas*).
3. Mueve la carpeta `GestorJJDDMM-main` a un sitio fijo, por ejemplo *Documentos*.
4. Haz doble clic en **`index.html`**. Se abre en el navegador.

> Consejo: abre siempre el mismo `index.html` con el mismo navegador. Los datos se guardan
> en ese navegador; si cambias de carpeta o de navegador, usa **Ajustes → Cargar copia**.

## Qué hace

- **Jugadores / Parejas / Equipos**: alta, edición sobre la marcha, cambio de parejas,
  cabezas de serie, bajas (el rival pasa automáticamente) y pegar listas desde Excel.
- **Cuadros**:
  - Eliminatoria directa con byes y cabezas de serie colocados como en los cuadros oficiales.
    Se evita que se crucen en primera ronda los de la misma entidad.
  - Fase de grupos y cuadro final con los clasificados («1º Grupo 3», mejores segundos…).
  - Edición manual de cualquier hueco del cuadro.
- **Consolación**: avisa de quién ha quedado eliminado con menos de 2 partidos y crea los
  partidos de consolación automáticamente (o a mano).
- **Partidos**: lista de partidos por jugar, en juego (con pista) y jugados, con filtros.
- **Exportar a Excel**: genera el `.xlsx` con hojas de HORARIOS, MONITORES, participantes
  y una hoja por categoría con grupos, cuadro de juego y consolación.
- **Copia de seguridad**: descarga y carga de todos los datos en un archivo `.json`.

## Estructura

```
index.html          Página principal
css/styles.css      Estilos
js/data.js          Lógica de torneos (cuadros, grupos, consolación)
js/export.js        Exportación a Excel
js/app.js           Interfaz
vendor/exceljs.min.js  Librería para crear el Excel (ExcelJS 4.4.0, licencia MIT)
```
