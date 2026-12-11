/* PaperCode UI text in English, Spanish and German. {x} placeholders are filled by t(). */
(function (root) {
  'use strict';
  const STR = {
    en: {
      navLevels: 'Levels', navInput: 'Input mode', solved: 'solved', starred: 'solved with a star',
      unknownCard: 'Unknown card', keepLast: 'Still using the last program read.',
      photoError: 'Could not open that photo. Try another one.',
      pyDraft: 'Not finished yet: fix the red card first.',
      cellRef: 'column {x} row {y}', boardNoWalls: 'No walls.',
      boardWalls: 'Walls at: {list}.', boardOpen: 'Open squares: {list}. All other squares are walls.',
      boardGems: 'Gems at: {list}.',
      langName: 'English',
      tagline: 'Write your first program with paper cards.',
      cards: { FORWARD: 'Forward', LEFT: 'Turn left', RIGHT: 'Turn right', REPEAT2: 'Repeat 2×',
        REPEAT3: 'Repeat 3×', REPEAT4: 'Repeat 4×', END: 'End', PICK: 'Pick up gem',
        IF_WALL: 'If wall ahead', UNTIL_GOAL: 'Repeat until goal' },
      levels: {
        L1: ['First steps', 'Drive the robot to the flag.'],
        L2: ['Turn the corner', 'The flag is around a corner. Which way should the robot turn?'],
        L3: ['Stairs', 'Climb the stairs. Can you do it with a loop and only 6 cards?'],
        L4: ['Fix the bug', 'This program has a bug. Run it, find the card that is wrong, and swap one card.'],
        L5: ['Gem collector', 'Pick up all 4 gems and come back. Try a loop inside a loop.'],
        L6: ['Smart robot', 'One small program for a long path: repeat until the goal, and turn when there is a wall.']
      },
      levelLabel: 'Level {n}', star: '★ Solve with {n} cards or fewer',
      modeCamera: 'Camera', modeTap: 'Tap cards', modePhoto: 'Photo',
      cameraStart: 'Start camera', cameraStop: 'Stop camera',
      cameraHelp: 'Lay the cards in rows on a table, top to bottom and left to right, like reading a book. Hold the camera above them.',
      cameraNone: 'No camera found or permission was denied. Use Photo or Tap cards instead.',
      seeing: 'I see {n} cards', stable: 'Program read ✓', noCards: 'No cards in view yet',
      photoHelp: 'Take or choose a photo of your cards.', photoPick: 'Choose photo',
      photoFound: 'Found {n} cards in the photo.',
      tapHelp: 'Tap a card to add it to the end of your program. You can use the keyboard too.',
      program: 'Your program', python: 'The same program in Python', empty: 'No cards yet.',
      clear: 'Clear', moveUp: 'Move up', moveDown: 'Move down', remove: 'Remove',
      loadStarter: 'Load the buggy program',
      run: 'Run', step: 'Step', reset: 'Reset', speed: 'Speed',
      predict: 'Predict first', predictAsk: 'Before you run: tap the square where you think the robot will stop.',
      predictSaved: 'Your prediction: column {x}, row {y}.',
      predictRight: 'Your prediction was right!', predictWrong: 'You predicted column {x}, row {y}. Look at the steps to see why.',
      readAloud: 'Read aloud', printCards: 'Print cards', language: 'Language',
      steps: 'What the robot did',
      ev: {
        start: 'Start at column {x}, row {y}, facing {d}.',
        move: 'Card {c}: forward to column {x}, row {y}.',
        turn: 'Card {c}: turn, now facing {d}.',
        pick: 'Card {c}: picked up a gem.',
        loop: 'Card {c}: loop, round {i} of {n}.',
        checkWallYes: 'Card {c}: is there a wall ahead? Yes.',
        checkWallNo: 'Card {c}: is there a wall ahead? No.',
        checkGoalYes: 'Card {c}: at the goal? Yes, stop repeating.',
        checkGoalNo: 'Card {c}: at the goal? Not yet.',
        crash: 'Card {c}: bump! There is a wall ahead.',
        no_gem: 'Card {c}: there is no gem here.'
      },
      dirs: ['north ↑', 'east →', 'south ↓', 'west ←'],
      result: {
        success: 'You did it! The robot reached the goal.',
        successStar: 'You did it, with {n} cards! ★',
        crash: 'Bump! Card {c} drove the robot into a wall. Which card should change?',
        not_at_goal: 'The program finished, but the robot is not at the goal yet.',
        gems_left: 'At the goal, but {n} gem(s) are still waiting.',
        no_gem: 'Card {c} tried to pick up a gem, but there is no gem there.',
        too_long: 'The robot is still going after 400 steps. Is there a loop that never ends?',
        invalid: 'The program has a problem. Look at the red card.'
      },
      err: {
        MISSING_END: 'Card {c} starts a block. Put an End card after the cards that belong inside it.',
        EXTRA_END: 'Card {c} is an End card with no block to close.',
        EMPTY_BLOCK: 'Card {c} starts a block with nothing inside it.',
        UNKNOWN_CARD: 'Card {c} is not a PaperCode card.',
        TOO_DEEP: 'Card {c} puts too many blocks inside each other (more than 8).',
        EMPTY_PROGRAM: 'Add some cards to start.'
      },
      gridLabel: 'Robot world: {w} columns by {h} rows. Robot at column {x}, row {y}, facing {d}. Goal at column {gx}, row {gy}.',
      gemsLeft: 'Gems left: {n}',
      printTitle: 'PaperCode cards', printHelp: 'Print on plain paper. Cut along the dashed lines. Keep the black squares flat and uncovered.',
      offline: 'Works offline. No account. Free.',
      about: 'How it works: the camera finds the black-and-white square on each card, reads the cards in order, turns them into a program, and the robot runs it one step at a time.'
    },
    es: {
      navLevels: 'Niveles', navInput: 'Modo de entrada', solved: 'superado', starred: 'superado con estrella',
      unknownCard: 'Tarjeta desconocida', keepLast: 'Sigo usando el último programa leído.',
      photoError: 'No pude abrir esa foto. Prueba con otra.',
      pyDraft: 'Aún no está terminado: primero arregla la tarjeta roja.',
      cellRef: 'columna {x} fila {y}', boardNoWalls: 'No hay paredes.',
      boardWalls: 'Paredes en: {list}.', boardOpen: 'Casillas libres: {list}. Todas las demás son paredes.',
      boardGems: 'Gemas en: {list}.',
      langName: 'Español',
      tagline: 'Escribe tu primer programa con tarjetas de papel.',
      cards: { FORWARD: 'Adelante', LEFT: 'Gira a la izquierda', RIGHT: 'Gira a la derecha', REPEAT2: 'Repite 2×',
        REPEAT3: 'Repite 3×', REPEAT4: 'Repite 4×', END: 'Fin', PICK: 'Recoge la gema',
        IF_WALL: 'Si hay pared delante', UNTIL_GOAL: 'Repite hasta la meta' },
      levels: {
        L1: ['Primeros pasos', 'Lleva el robot hasta la bandera.'],
        L2: ['Dobla la esquina', 'La bandera está tras una esquina. ¿Hacia dónde debe girar el robot?'],
        L3: ['Escaleras', 'Sube las escaleras. ¿Puedes hacerlo con un bucle y solo 6 tarjetas?'],
        L4: ['Arregla el error', 'Este programa tiene un error. Ejecútalo, encuentra la tarjeta equivocada y cambia una tarjeta.'],
        L5: ['Coleccionista de gemas', 'Recoge las 4 gemas y vuelve. Prueba un bucle dentro de otro bucle.'],
        L6: ['Robot listo', 'Un programa pequeño para un camino largo: repite hasta la meta y gira cuando haya pared.']
      },
      levelLabel: 'Nivel {n}', star: '★ Resuélvelo con {n} tarjetas o menos',
      modeCamera: 'Cámara', modeTap: 'Tocar tarjetas', modePhoto: 'Foto',
      cameraStart: 'Encender cámara', cameraStop: 'Apagar cámara',
      cameraHelp: 'Pon las tarjetas en filas sobre la mesa, de arriba abajo y de izquierda a derecha, como al leer un libro. Sostén la cámara encima.',
      cameraNone: 'No hay cámara o no se dio permiso. Usa Foto o Tocar tarjetas.',
      seeing: 'Veo {n} tarjetas', stable: 'Programa leído ✓', noCards: 'Todavía no veo tarjetas',
      photoHelp: 'Toma o elige una foto de tus tarjetas.', photoPick: 'Elegir foto',
      photoFound: 'Encontré {n} tarjetas en la foto.',
      tapHelp: 'Toca una tarjeta para añadirla al final de tu programa. También puedes usar el teclado.',
      program: 'Tu programa', python: 'El mismo programa en Python', empty: 'Aún no hay tarjetas.',
      clear: 'Borrar', moveUp: 'Subir', moveDown: 'Bajar', remove: 'Quitar',
      loadStarter: 'Cargar el programa con error',
      run: 'Ejecutar', step: 'Paso', reset: 'Reiniciar', speed: 'Velocidad',
      predict: 'Predecir primero', predictAsk: 'Antes de ejecutar: toca la casilla donde crees que se parará el robot.',
      predictSaved: 'Tu predicción: columna {x}, fila {y}.',
      predictRight: '¡Tu predicción fue correcta!', predictWrong: 'Predijiste columna {x}, fila {y}. Mira los pasos para ver por qué.',
      readAloud: 'Leer en voz alta', printCards: 'Imprimir tarjetas', language: 'Idioma',
      steps: 'Lo que hizo el robot',
      ev: {
        start: 'Empieza en columna {x}, fila {y}, mirando al {d}.',
        move: 'Tarjeta {c}: adelante hasta columna {x}, fila {y}.',
        turn: 'Tarjeta {c}: gira, ahora mira al {d}.',
        pick: 'Tarjeta {c}: recogió una gema.',
        loop: 'Tarjeta {c}: bucle, vuelta {i} de {n}.',
        checkWallYes: 'Tarjeta {c}: ¿hay pared delante? Sí.',
        checkWallNo: 'Tarjeta {c}: ¿hay pared delante? No.',
        checkGoalYes: 'Tarjeta {c}: ¿en la meta? Sí, deja de repetir.',
        checkGoalNo: 'Tarjeta {c}: ¿en la meta? Todavía no.',
        crash: 'Tarjeta {c}: ¡choque! Hay una pared delante.',
        no_gem: 'Tarjeta {c}: aquí no hay gema.'
      },
      dirs: ['norte ↑', 'este →', 'sur ↓', 'oeste ←'],
      result: {
        success: '¡Lo lograste! El robot llegó a la meta.',
        successStar: '¡Lo lograste con {n} tarjetas! ★',
        crash: '¡Choque! La tarjeta {c} llevó el robot contra una pared. ¿Qué tarjeta debe cambiar?',
        not_at_goal: 'El programa terminó, pero el robot aún no está en la meta.',
        gems_left: 'En la meta, pero quedan {n} gema(s).',
        no_gem: 'La tarjeta {c} intentó recoger una gema, pero ahí no hay.',
        too_long: 'El robot sigue después de 400 pasos. ¿Hay un bucle que nunca termina?',
        invalid: 'El programa tiene un problema. Mira la tarjeta roja.'
      },
      err: {
        MISSING_END: 'La tarjeta {c} abre un bloque. Pon una tarjeta Fin después de las tarjetas de dentro.',
        EXTRA_END: 'La tarjeta {c} es un Fin sin bloque que cerrar.',
        EMPTY_BLOCK: 'La tarjeta {c} abre un bloque vacío.',
        UNKNOWN_CARD: 'La tarjeta {c} no es de PaperCode.',
        TOO_DEEP: 'La tarjeta {c} mete demasiados bloques unos dentro de otros (más de 8).',
        EMPTY_PROGRAM: 'Añade tarjetas para empezar.'
      },
      gridLabel: 'Mundo del robot: {w} columnas por {h} filas. Robot en columna {x}, fila {y}, mirando al {d}. Meta en columna {gx}, fila {gy}.',
      gemsLeft: 'Gemas restantes: {n}',
      printTitle: 'Tarjetas PaperCode', printHelp: 'Imprime en papel normal. Corta por las líneas discontinuas. No tapes ni dobles los cuadrados negros.',
      offline: 'Funciona sin internet. Sin cuenta. Gratis.',
      about: 'Cómo funciona: la cámara encuentra el cuadrado blanco y negro de cada tarjeta, las lee en orden, las convierte en un programa y el robot lo ejecuta paso a paso.'
    },
    de: {
      navLevels: 'Level', navInput: 'Eingabemodus', solved: 'geschafft', starred: 'mit Stern geschafft',
      unknownCard: 'Unbekannte Karte', keepLast: 'Ich nutze weiter das zuletzt gelesene Programm.',
      photoError: 'Das Foto ließ sich nicht öffnen. Probier ein anderes.',
      pyDraft: 'Noch nicht fertig: Repariere zuerst die rote Karte.',
      cellRef: 'Spalte {x} Reihe {y}', boardNoWalls: 'Keine Wände.',
      boardWalls: 'Wände bei: {list}.', boardOpen: 'Freie Felder: {list}. Alle anderen Felder sind Wände.',
      boardGems: 'Edelsteine bei: {list}.',
      langName: 'Deutsch',
      tagline: 'Schreib dein erstes Programm mit Papierkarten.',
      cards: { FORWARD: 'Vorwärts', LEFT: 'Links drehen', RIGHT: 'Rechts drehen', REPEAT2: '2× wiederholen',
        REPEAT3: '3× wiederholen', REPEAT4: '4× wiederholen', END: 'Ende', PICK: 'Edelstein aufheben',
        IF_WALL: 'Wenn Wand vorne', UNTIL_GOAL: 'Wiederholen bis Ziel' },
      levels: {
        L1: ['Erste Schritte', 'Fahr den Roboter zur Flagge.'],
        L2: ['Um die Ecke', 'Die Flagge ist hinter einer Ecke. In welche Richtung muss der Roboter drehen?'],
        L3: ['Treppe', 'Steig die Treppe hinauf. Schaffst du es mit einer Schleife und nur 6 Karten?'],
        L4: ['Finde den Fehler', 'Dieses Programm hat einen Fehler. Starte es, finde die falsche Karte und tausche eine Karte.'],
        L5: ['Edelstein-Sammler', 'Heb alle 4 Edelsteine auf und komm zurück. Probier eine Schleife in einer Schleife.'],
        L6: ['Schlauer Roboter', 'Ein kleines Programm für einen langen Weg: wiederholen bis zum Ziel und drehen, wenn eine Wand kommt.']
      },
      levelLabel: 'Level {n}', star: '★ Mit {n} Karten oder weniger lösen',
      modeCamera: 'Kamera', modeTap: 'Karten tippen', modePhoto: 'Foto',
      cameraStart: 'Kamera starten', cameraStop: 'Kamera stoppen',
      cameraHelp: 'Leg die Karten in Reihen auf den Tisch, von oben nach unten und von links nach rechts, wie beim Lesen. Halte die Kamera darüber.',
      cameraNone: 'Keine Kamera gefunden oder keine Erlaubnis. Nutze Foto oder Karten tippen.',
      seeing: 'Ich sehe {n} Karten', stable: 'Programm gelesen ✓', noCards: 'Noch keine Karten im Bild',
      photoHelp: 'Mach oder wähle ein Foto deiner Karten.', photoPick: 'Foto wählen',
      photoFound: '{n} Karten im Foto gefunden.',
      tapHelp: 'Tippe auf eine Karte, um sie ans Ende deines Programms zu setzen. Die Tastatur geht auch.',
      program: 'Dein Programm', python: 'Dasselbe Programm in Python', empty: 'Noch keine Karten.',
      clear: 'Leeren', moveUp: 'Nach oben', moveDown: 'Nach unten', remove: 'Entfernen',
      loadStarter: 'Fehlerhaftes Programm laden',
      run: 'Start', step: 'Schritt', reset: 'Zurück', speed: 'Tempo',
      predict: 'Erst vorhersagen', predictAsk: 'Vor dem Start: Tippe auf das Feld, wo der Roboter deiner Meinung nach stehen bleibt.',
      predictSaved: 'Deine Vorhersage: Spalte {x}, Reihe {y}.',
      predictRight: 'Deine Vorhersage stimmt!', predictWrong: 'Du hast Spalte {x}, Reihe {y} vorhergesagt. Schau dir die Schritte an.',
      readAloud: 'Vorlesen', printCards: 'Karten drucken', language: 'Sprache',
      steps: 'Was der Roboter gemacht hat',
      ev: {
        start: 'Start in Spalte {x}, Reihe {y}, Blick nach {d}.',
        move: 'Karte {c}: vorwärts nach Spalte {x}, Reihe {y}.',
        turn: 'Karte {c}: drehen, jetzt Blick nach {d}.',
        pick: 'Karte {c}: Edelstein aufgehoben.',
        loop: 'Karte {c}: Schleife, Runde {i} von {n}.',
        checkWallYes: 'Karte {c}: Wand vorne? Ja.',
        checkWallNo: 'Karte {c}: Wand vorne? Nein.',
        checkGoalYes: 'Karte {c}: am Ziel? Ja, Wiederholung endet.',
        checkGoalNo: 'Karte {c}: am Ziel? Noch nicht.',
        crash: 'Karte {c}: Bumm! Vorne ist eine Wand.',
        no_gem: 'Karte {c}: Hier liegt kein Edelstein.'
      },
      dirs: ['Norden ↑', 'Osten →', 'Süden ↓', 'Westen ←'],
      result: {
        success: 'Geschafft! Der Roboter ist am Ziel.',
        successStar: 'Geschafft, mit {n} Karten! ★',
        crash: 'Bumm! Karte {c} hat den Roboter gegen eine Wand gefahren. Welche Karte muss sich ändern?',
        not_at_goal: 'Das Programm ist fertig, aber der Roboter ist noch nicht am Ziel.',
        gems_left: 'Am Ziel, aber {n} Edelstein(e) fehlen noch.',
        no_gem: 'Karte {c} wollte einen Edelstein aufheben, aber dort liegt keiner.',
        too_long: 'Der Roboter fährt nach 400 Schritten immer noch. Gibt es eine Schleife, die nie endet?',
        invalid: 'Das Programm hat ein Problem. Schau dir die rote Karte an.'
      },
      err: {
        MISSING_END: 'Karte {c} beginnt einen Block. Leg eine Ende-Karte hinter die Karten, die hineingehören.',
        EXTRA_END: 'Karte {c} ist eine Ende-Karte ohne Block.',
        EMPTY_BLOCK: 'Karte {c} beginnt einen leeren Block.',
        UNKNOWN_CARD: 'Karte {c} ist keine PaperCode-Karte.',
        TOO_DEEP: 'Karte {c} schachtelt zu viele Blöcke ineinander (mehr als 8).',
        EMPTY_PROGRAM: 'Leg Karten hin, um anzufangen.'
      },
      gridLabel: 'Roboterwelt: {w} Spalten mal {h} Reihen. Roboter in Spalte {x}, Reihe {y}, Blick nach {d}. Ziel in Spalte {gx}, Reihe {gy}.',
      gemsLeft: 'Edelsteine übrig: {n}',
      printTitle: 'PaperCode-Karten', printHelp: 'Auf normales Papier drucken. An den gestrichelten Linien ausschneiden. Die schwarzen Quadrate nicht knicken oder verdecken.',
      offline: 'Funktioniert offline. Ohne Konto. Kostenlos.',
      about: 'So funktioniert es: Die Kamera findet das schwarz-weiße Quadrat auf jeder Karte, liest die Karten der Reihe nach, macht daraus ein Programm, und der Roboter führt es Schritt für Schritt aus.'
    }
  };

  function make(lang) {
    const table = STR[lang] || STR.en;
    function get(path) {
      return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, table);
    }
    return function t(path, vars) {
      let s = get(path);
      if (s === undefined) s = path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, STR.en);
      if (typeof s !== 'string') return s;
      return s.replace(/\{(\w+)\}/g, function (_, k) { return vars && vars[k] !== undefined ? vars[k] : '{' + k + '}'; });
    };
  }

  const api = { STR: STR, LANGS: Object.keys(STR), make: make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaperCodeI18n = api;
})(typeof self !== 'undefined' ? self : this);
