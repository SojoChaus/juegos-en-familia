# Juegos en familia: especificación (fuente de verdad)

Web instalable (PWA) en castellano de España, para Android y PC, sin dependencias ni compilación:
HTML + CSS + módulos ES nativos. Se publica en GitHub Pages (rutas SIEMPRE relativas).
La usa un coordinador en UN solo dispositivo con 17 personas (de 8 años en adelante, casi todas de más de 50).
Letra grande, botones grandes (mínimo 56 px), mucho contraste, una sola acción principal por pantalla.
Código con comentarios en línea en castellano.

## Reglas comunes
- Personas registradas una sola vez: nombre, equipo y nivel (`nino`, `joven`, `adulto`). 3 equipos editables.
- El coordinador también juega, salvo en «El precio justo».
- Cada partida tiene su marcador. Al TERMINARLA, el marcador general suma por puesto: 5, 3, 2 y 1 al resto.
  - Empates: mismo puesto y mismos puntos; el puesto siguiente se salta (1.º, 1.º, 3.º).
  - Quien termina con 0 puntos recibe 1 (participación), nunca premio de puesto.
  - Equipos: ordenados por la MEDIA de puntos por participante. Excepción: mímica, por aciertos del equipo.
- Una partida a medias no puntúa. Cada juego guarda la suya por separado: jugar a uno no borra otro.
- Autoguardado continuo, también mientras se escribe. Deshacer el último punto.
- Lo que se vea al recargar nunca debe desvelar secretos (autor, mentira, precio, texto de otra persona).

## Juegos
### refranes
1. Elegir participantes. Turno automático, alternando equipos (`interleaveByTeam`).
2. «Le toca a Marta», con su nivel propuesto y modificable (niño, joven, adulto). Botón «Mostrar refrán».
3. Se ve SOLO el final («…que mal acompañado») y corre la cuenta atrás (5 s, configurable).
4. Al acabar: pitido (si está activado) y «Tiempo finalizado». El coordinador puede pulsar «Solución» también antes.
5. «Solución» muestra el refrán completo. El coordinador marca «Correcto» (1 punto) o «Incorrecto».
6. Sin rebote. El refrán queda gastado, también para partidas futuras; al agotarse un nivel se recicla, avisando.
7. Al completar una vuelta se propone «Otra vuelta» o «Terminar». Todos deben tener los mismos turnos.
8. Si se recarga con la cuenta atrás en marcha, se da el tiempo por finalizado (nadie gana tiempo extra).

### mimica
1. Participantes y nivel (`facil` o `medio`). Alternan los equipos y rota el actor dentro de cada equipo.
2. «Actúa Marta (Equipo Rojo)». Botón «Ver palabra», para que nadie más la lea.
3. Con la palabra a la vista: «Otra palabra» (sin penalización ni límite; la descartada puede salir más adelante) y «Comenzar».
4. «Comenzar» OCULTA la palabra e inicia la cuenta atrás (60 s, configurable). El actor puede volver a verla manteniendo pulsado un botón.
5. El coordinador marca «¡Acertada!» (y toca quién la adivina, de ese equipo y distinto del actor) o «No acertada». Se puede marcar antes de que acabe el tiempo. Al final se ve la palabra.
6. Acierto: 1 al equipo, 1 al actor, 1 a quien adivina. «Siguiente» mantiene el nivel (se puede cambiar).
7. Solo se propone terminar cuando todos los equipos han tenido los mismos turnos. Equipos por aciertos, no por media.
8. Un equipo con una sola persona participante no puede jugar: avisar al elegir participantes.
9. Palabras de cualquier categoría: oficios, películas, acciones, objetos, animales, deportes…

### anecdota
1. Participantes. Pantalla con la lista de quién ha escrito y quién falta. Se escribe a lo largo del día, en cualquier orden.
2. Se toca un nombre («Pásale el móvil a Marta») y escribe o dicta. El dictado se puede corregir. Aviso: si dictas, vete a otra habitación.
3. «Finalizar» borra el texto de la pantalla. Reabrir una ya escrita exige confirmar que el móvil lo tiene esa persona.
4. Se juega por tandas (6 por defecto, configurable) con las escritas y no jugadas, al azar, no editables y SIN autor.
5. El coordinador la lee. Todos señalan a la vez. Voto ágil: tocar al sospechoso y después, de una vez, a todos los que lo han señalado.
6. «Mostrar autor»: 1 punto a cada acertante y 1 al autor por cada persona que votó mal. El voto del autor no cuenta (ni suma ni engaña), pero se apunta para que no se delate. Quien no vota no cuenta.
   La app no debe delatar al autor antes de tiempo en ningún mensaje.
7. Fin de tanda: marcador de la partida y «Otra tanda», «Seguir escribiendo» o «Menú». La partida sigue guardada entre tandas.
8. Se propone terminar cuando se han jugado todas. Se puede terminar antes, avisando de las que faltan.

### verdades (2 verdades-1 mentira)
Igual que `anecdota`, pero con tres frases (cada una se escribe o dicta) y marcando cuál es la mentira. Tanda por defecto: 5.
- Las frases salen desordenadas (orden fijado y guardado) y sin autor.
- Votación 1: ¿de quién son? Se revela el autor. Puntúa como en `anecdota`.
- Votación 2: ¿cuál es la mentira? El autor ya no vota. Se revela. 1 por acierto y 1 al autor por cada engañado.
- No se puede finalizar sin las tres frases y la mentira marcada.

### precio (El precio justo)
1. El coordinador mete productos con su precio en euros (lista guardada para otras partidas, editable, precios con coma o punto).
2. Participantes, SIN el coordinador (si no hay coordinador definido, se elige).
3. Sale un producto al azar, sin precio, con la lista de participantes y un recuadro para cada apuesta.
4. Cuando todos tienen apuesta aparece «Mostrar resultado». Se puede marcar a alguien como ausente en esa ronda.
5. Precio real y lista de más a menos cercano. Da igual pasarse o quedarse corto. Comparar en céntimos enteros.
6. 3, 2 y 1 puntos a los tres primeros puestos, más 2 a quien lo clave. Empatados: los mismos puntos (puestos 1, 1, 3).
7. El producto no se repite en la partida. Termina cuando se acaban o cuando el coordinador quiera.

## Ejemplos del usuario (incluir siempre, con este nivel)
- Refranes niño: «Más vale estar solo que mal acompañado», «De tal palo, tal astilla», «Cada oveja con su pareja».
- Refranes joven: «A lo hecho, pecho», «Tira la piedra y esconde la mano», «A palabras necias, oídos sordos».
- Refranes adulto: «Crea fama y acuéstate a dormir», «Hombre precavido vale por dos», «En la variedad está el gusto».
- Los más conocidos son de niños; joven y adulto, progresivamente menos usados. Sin contenido sexista, cruel o inadecuado para niños.
- Mímica fácil: pintor, El rey león, dormir, saltar. Medio: exprimir un limón, escurrir un trapo, voltear una tortilla, informático, Aladdín.

## Arquitectura
- `core/`, `css/base.css`, `index.html`, `sw.js`: base común. Los juegos NO la modifican.
- `core/registry.js`: metadatos, reglas («Cómo se juega») y ajustes de cada juego.
- `games/<id>/index.js` exporta `mount(el, ctx)`. `games/<id>/logic.js`: lógica pura, probada en `tests/<id>.test.js` (`npm test`).
- `games/<id>/style.css` opcional: se carga con `loadCss(import.meta.url)`. Clases con el prefijo del juego.
- `games/contenido/index.js` exporta `mount(el)`: pantalla para editar refranes y palabras (`#/contenido`).

### Contrato de `mount(el, ctx)`
`mount` pinta SIEMPRE a partir de `ctx.state` (null si la partida es nueva). Para cambiar de pantalla: modificar el estado, guardar y `ctx.render()`.
- `ctx.state`: estado guardado (objeto JSON) o null.
- `ctx.save(state)`: guarda sin punto de deshacer (escritura, cambios de fase).
- `ctx.commit(state, etiqueta)`: guarda creando un punto de deshacer. Usarlo al puntuar. «Deshacer» vuelve al estado guardado justo antes del commit.
- `ctx.render()`: ejecuta las limpiezas, vacía `el` y vuelve a llamar a `mount`.
- `ctx.onCleanup(fn)`: para temporizadores y dictado.
- `ctx.setFinish(fn)`: registrar en CADA mount si ya se puede puntuar. `fn()` devuelve `{people:[{id,points}], teams?:[{id,points}], warning?}`.
  `people` incluye a todos los participantes, también con 0. Sin `teams`, se calcula la media.
- `ctx.requestFinish()`: abre el diálogo «Terminar» (el mismo que el botón de la cabecera).
- `ctx.goMenu()`: vuelve al menú con la partida guardada.
- `ctx.settings`: ajustes del juego (claves en `registry.js`).
- `ctx.persist.get(clave, defecto)` / `.set(clave, valor)`: datos que sobreviven a las partidas.
- Personas: `core/people.js`. Interfaz: `core/ui.js`. Cronómetro: `core/timer.js`. Sonido: `core/audio.js` (`unlockAudio()` dentro del toque que inicia la cuenta atrás). Dictado: `core/dictation.js`.
- El armazón ya pinta la cabecera (menú, reglas, deshacer, terminar) y el resultado final. Los juegos no los repiten.
