# RACP :: IDONEIDAD — MLG EDITION 🔥🌮🥤

Examen práctico de **idoneidad RACP** (Reglamento de Aviación Civil de Panamá) con estética
*super gamer MLG / época dorada de CoD*: RGB, airhorns, hitmarkers, killstreaks y pantalla
**WASTED**. 100% web estático, sin backend.

## Cómo funciona
- 40 preguntas (de un banco de 41), opciones **mezcladas** en cada intento.
- Modo **HARDCORE**: 90% para aprobar, sin volver atrás, **timer global** de 12:00.
- Feedback inmediato (✅/❌), killstreaks estilo announcer, y al final una
  **revisión de fallos** (tu respuesta vs. la correcta) + stats.
- Sonido **sintetizado con Web Audio** (cero archivos con copyright), con botón **MUTE**.

## Personalizar el nombre
Por defecto saluda a `Kamikaze940`. Se puede cambiar por URL:
```
?name=ElNombre
```

## Archivos
| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura y pantallas (splash / examen / resultados) |
| `styles.css` | Toda la estética MLG/RGB y animaciones |
| `questions.js` | Banco de preguntas + clave de respuestas |
| `sfx.js` | Efectos de sonido sintetizados (Web Audio) |
| `quiz.js` | Lógica: selección, timer, scoring, killstreaks, resultados |

## Fuente del contenido
Preguntas y clave de respuestas tomadas del banco público del test
"RACP - Reglamento Aviación Civil Panamá", verificadas de forma independiente
contra la normativa. Es material de **práctica/estudio**, no el examen oficial.

## Correr local
```bash
python3 -m http.server 8765
# abrir http://localhost:8765/
```
