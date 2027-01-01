// Idiomes: el català és l'original; cada entrada és [español, English]. {0}, {1}... són valors.
const D = {
  // menús
  'JUGAR': ['JUGAR', 'PLAY'], 'GARATGE': ['GARAJE', 'GARAGE'], 'motos, cascs i roba': ['motos, cascos y ropa', 'bikes, helmets and gear'], 'RÀNQUING': ['RANKING', 'LEADERBOARD'],
  'OPCIONS': ['OPCIONES', 'OPTIONS'], 'versió {0}': ['versión {0}', 'version {0}'], 'TRIA FASE': ['ELIGE FASE', 'PICK A STAGE'], 'MOTOS': ['MOTOS', 'BIKES'], 'CASCS': ['CASCOS', 'HELMETS'],
  'JAQUETES': ['CHAQUETAS', 'JACKETS'], 'PANTALONS': ['PANTALONES', 'TROUSERS'], 'DE SEMPRE': ['DE SIEMPRE', 'ALL TIME'], '7 DIES': ['7 DÍAS', '7 DAYS'],
  'Esborra el meu nom i les meves marques': ['Borrar mi nombre y mis marcas', 'Delete my name and my scores'], 'Qualitat': ['Calidad', 'Quality'], 'Estil píxel': ['Estilo píxel', 'Pixel style'],
  'Girar inclinant el mòbil': ['Girar inclinando el móvil', 'Tilt phone to steer'], 'So del motor': ['Sonido del motor', 'Engine sound'], 'TORNAR': ['VOLVER', 'BACK'], 'PAUSA': ['PAUSA', 'PAUSED'],
  'CONTINUAR': ['CONTINUAR', 'RESUME'], 'TORNAR A COMENÇAR': ['VOLVER A EMPEZAR', 'START OVER'], 'FASES': ['FASES', 'STAGES'], 'TOCA PER TORNAR-HI': ['TOCA PARA REINTENTAR', 'TAP TO RETRY'], 'REPETIR': ['REPETIR', 'REPLAY'],
  'AUTO': ['AUTO', 'AUTO'], 'ALTA': ['ALTA', 'HIGH'], 'BAIXA': ['BAJA', 'LOW'], 'SÍ': ['SÍ', 'ON'], 'NO': ['NO', 'OFF'], 'TURBO': ['TURBO', 'TURBO'], 'WHEELIE': ['WHEELIE', 'WHEELIE'], 'PARAR': ['PARAR', 'STOP'],
  'Vides': ['Vidas', 'Lives'], 'Esquerra': ['Izquierda', 'Left'], 'Dreta': ['Derecha', 'Right'], 'Pausa': ['Pausa', 'Pause'], 'So': ['Sonido', 'Sound'], 'Tornar': ['Volver', 'Back'], 'Anterior': ['Anterior', 'Previous'], 'Següent': ['Siguiente', 'Next'], 'Tornar a jugar': ['Volver a jugar', 'Play again'],
  'Aquest navegador no pot mostrar gràfics 3D (WebGL). Prova-ho amb la versió més recent de Chrome, Safari o Firefox.': ['Este navegador no puede mostrar gráficos 3D (WebGL). Pruébalo con la última versión de Chrome, Safari o Firefox.', 'This browser cannot show 3D graphics (WebGL). Try the latest version of Chrome, Safari or Firefox.'],
  // fases
  'Aprèn a pilotar': ['Aprende a pilotar', 'Learn to ride'], 'Camí de Montblanc': ['Camino de Montblanc', 'Montblanc Trail'], 'Camí de terra': ['Camino de tierra', 'Dirt track'], 'Port de muntanya': ['Puerto de montaña', 'Mountain pass'],
  'Contrabandistes': ['Contrabandistas', 'Smugglers'], 'Andorra · només per a valents': ['Andorra · solo para valientes', 'Andorra · only for the brave'],
  'Terra plana i vinyes. Agafa-li el truc.': ['Tierra llana y viñas. Píllale el truco.', 'Flat land and vineyards. Get the hang of it.'], 'Vaques al mig i corbes que ja demanen girar.': ['Vacas en medio y curvas que ya piden girar.', 'Cows in the way and bends that need real steering.'],
  'Llicorella, vinyes i revolts sense parar.': ['Pizarra, viñas y curvas sin parar.', 'Slate, vineyards and non-stop bends.'], "Contra rellotge: passa els controls abans que s'acabi el temps.": ['Contrarreloj: pasa los controles antes de que se acabe el tiempo.', 'Time trial: reach the checkpoints before time runs out.'],
  'Pista de bosc vora la Noguera Pallaresa. Boira, roques i bestiar.': ['Pista de bosque junto al Noguera Pallaresa. Niebla, rocas y ganado.', 'Forest track by the Noguera Pallaresa. Fog, rocks and cattle.'], 'Cotxes de cara i el barranc a la dreta.': ['Coches de cara y el barranco a la derecha.', 'Oncoming cars, and the ravine on your right.'],
  'De nit, carregat de fardells i amb la patrulla al darrere. No afluixis.': ['De noche, cargado de fardos y con la patrulla detrás. No aflojes.', 'At night, loaded with bales and the patrol behind you. Keep going.'], "Pujada dura, revolts tancats i sense barrera. A dalt t'espera la furgoneta.": ['Subida dura, curvas cerradas y sin barrera. Arriba te espera la furgoneta.', 'Steep climb, tight bends and no barrier. The old van awaits at the top.'],
  'Rècord: {0}': ['Récord: {0}', 'Best: {0}'], 'TANCADA': ['CERRADA', 'LOCKED'], 'Acaba «{0}»': ['Acaba «{0}»', 'Finish “{0}”'], 'Acaba «{0}» i aconsegueix {1} estrelles': ['Acaba «{0}» y consigue {1} estrellas', 'Finish “{0}” and earn {1} stars'], 'Et falta 1 estrella': ['Te falta 1 estrella', '1 more star needed'], 'Et falten {0} estrelles': ['Te faltan {0} estrellas', '{0} more stars needed'],
  // reptes
  'Arriba al final': ['Llega al final', 'Reach the finish'], 'Fes un salt': ['Haz un salto', 'Do a jump'], 'Fes {0} salts': ['Haz {0} saltos', 'Do {0} jumps'], 'Perd com a molt {0} vida': ['Pierde como mucho {0} vida', 'Lose no more than {0} life'], 'Perd com a molt {0} vides': ['Pierde como mucho {0} vidas', 'Lose no more than {0} lives'], 'No perdis cap vida': ['No pierdas ninguna vida', 'Lose no lives'],
  'Derrapa {0} m': ['Derrapa {0} m', 'Drift for {0} m'], 'Passa de {0} punts': ['Supera los {0} puntos', 'Score over {0} points'], 'Arriba a x{0}': ['Llega a x{0}', 'Reach x{0}'], 'Baixa de {0} s': ['Baja de {0} s', 'Finish under {0} s'], 'Esquiva {0} cops pels pèls': ['Esquiva {0} veces por los pelos', 'Get {0} near misses'], 'Recull {0} fardells': ['Recoge {0} fardos', 'Collect {0} bales'],
  // motos
  'Ténéré 660 del 2009': ['Ténéré 660 de 2009', '2009 Ténéré 660'], 'Poca potència, molta agilitat': ['Poca potencia, mucha agilidad', 'Little power, lots of agility'], 'Del 1994. Gairebé una Ténéré, i barata': ['De 1994. Casi una Ténéré, y barata', 'From 1994. Almost a Ténéré, and cheap'], 'Del 2026. Lleugera i juganera': ['De 2026. Ligera y juguetona', 'From 2026. Light and playful'],
  'Per carretera va fent. Pel camí, pateix': ['Por carretera va tirando. Por tierra, sufre', 'Fine on the road. Struggles on dirt'], 'Amb maletes i més vides': ['Con maletas y más vidas', 'With panniers and more lives'], 'Més potent que la Ténéré i encara àgil': ['Más potente que la Ténéré y aún ágil', 'More power than the Ténéré, still agile'], 'Del 2025. Molt potent, una mica pesada': ['De 2025. Muy potente, algo pesada', 'From 2025. Very powerful, a bit heavy'], 'Una bèstia: corre molt i costa de girar': ['Una bestia: corre mucho y cuesta girarla', 'A beast: very fast and hard to turn'],
  'Potència': ['Potencia', 'Power'], 'Velocitat': ['Velocidad', 'Speed'], 'Agilitat': ['Agilidad', 'Agility'], 'CV': ['CV', 'hp'], 'TRIAT': ['ELEGIDO', 'SELECTED'], 'TRIA': ['ELEGIR', 'SELECT'], '{0} PUNTS': ['{0} PUNTOS', '{0} POINTS'], 'Et falten {0} punts': ['Te faltan {0} puntos', '{0} more points needed'], '{0} punts': ['{0} puntos', '{0} points'],
  // cascs i roba
  'Casc Trailrider': ['Casco Trailrider', 'Trailrider helmet'], 'Negre, vermell i taronja. El de la casa': ['Negro, rojo y naranja. El de la casa', 'Black, red and orange. The house one'], 'Casc clàssic': ['Casco clásico', 'Classic helmet'], 'Blanc amb franja taronja': ['Blanco con franja naranja', 'White with an orange stripe'], 'Casc senyera': ['Casco senyera', 'Senyera helmet'], 'Quatre barres': ['Cuatro barras', 'Four Catalan stripes'],
  'Casc glacera': ['Casco glaciar', 'Glacier helmet'], 'Blanc i blau de port': ['Blanco y azul de puerto', 'Mountain-pass white and blue'], 'Casc llicorella': ['Casco pizarra', 'Slate helmet'], 'Pissarra i vi negre': ['Pizarra y vino tinto', 'Slate and red wine'], "Casc d'or": ['Casco de oro', 'Gold helmet'], 'Per a qui ho ha guanyat tot': ['Para quien lo ha ganado todo', 'For those who have won it all'],
  'Jaqueta Trailrider': ['Chaqueta Trailrider', 'Trailrider jacket'], 'Vermella. La de la casa': ['Roja. La de la casa', 'Red. The house one'], 'Jaqueta negra': ['Chaqueta negra', 'Black jacket'], 'Discreta, per anar per feina': ['Discreta, para ir al grano', 'Discreet and down to business'], 'Texana': ['Vaquera', 'Denim jacket'], 'De tota la vida': ['De toda la vida', 'A timeless classic'], 'Camisa de quadres': ['Camisa de cuadros', 'Checked shirt'], 'De llenyataire': ['De leñador', 'Lumberjack style'],
  'Cuir amb serrells': ['Cuero con flecos', 'Fringed leather'], 'Queda de luxe amb la Intruder': ['Queda de lujo con la Intruder', 'Looks great on the Intruder'], 'Reflectant': ['Reflectante', 'Hi-vis'], "Que et vegin des d'Andorra": ['Que te vean desde Andorra', 'They can see you from Andorra'], 'Samarreta de cros': ['Camiseta de cross', 'Motocross jersey'], 'Blava, blanca i taronja': ['Azul, blanca y naranja', 'Blue, white and orange'], 'Jaqueta senyera': ['Chaqueta senyera', 'Senyera jacket'], 'Esmòquing': ['Esmoquin', 'Tuxedo'], 'Per arribar mudat a dalt del port': ['Para llegar elegante a lo alto del puerto', 'Reach the summit in style'],
  'Pantalons Trailrider': ['Pantalones Trailrider', 'Trailrider trousers'], 'Negres. Els de la casa': ['Negros. Los de la casa', 'Black. The house ones'], 'Texans': ['Vaqueros', 'Jeans'], 'Els de cada dia': ['Los de cada día', 'For every day'], 'Cordura grisa': ['Cordura gris', 'Grey Cordura'], 'Amb genolleres negres': ['Con rodilleras negras', 'With black knee pads'], 'Pijama de quadres': ['Pijama de cuadros', 'Checked pyjamas'], 'Has sortit de casa amb presses': ['Has salido de casa con prisas', 'You left home in a hurry'],
  'Camuflatge': ['Camuflaje', 'Camouflage'], 'Per passar a Tor sense que et vegin': ['Para pasar a Tor sin que te vean', 'To slip into Tor unseen'], 'Xaps de cuir': ['Zahones de cuero', 'Leather chaps'], 'Sobre texans, molt de custom': ['Sobre vaqueros, muy custom', 'Over jeans, very cruiser'], 'Pantalons de cros': ['Pantalones de cross', 'Motocross trousers'], 'Blaus, blancs i taronja': ['Azules, blancos y naranja', 'Blue, white and orange'], "Pantalons d'or": ['Pantalones de oro', 'Gold trousers'], 'Perquè pots': ['Porque puedes', 'Because you can'],
  // avisos de la cursa
  'PATRULLA!': ['¡PATRULLA!', 'PATROL!'], 'CAVALL!': ['¡CABALLO!', 'HORSE!'], 'FARDELL': ['FARDO', 'BALE'], 'ROCA': ['ROCA', 'ROCK'], 'VACA!': ['¡VACA!', 'COW!'], 'COTXE!': ['¡COCHE!', 'CAR!'], 'MATOLL': ['MATORRAL', 'BUSH'], 'CICLISTA': ['CICLISTA', 'CYCLIST'], '+1 VIDA': ['+1 VIDA', '+1 LIFE'], 'RED BULL!': ['¡RED BULL!', 'RED BULL!'], 'WHEELIE = SALT!': ['¡WHEELIE = SALTO!', 'WHEELIE = JUMP!'],
  'GIRA AMB ◀ ▶': ['GIRA CON ◀ ▶', 'STEER WITH ◀ ▶'], 'GIRA AMB ← →': ['GIRA CON ← →', 'STEER WITH ← →'], 'ESQUIVA ELS MATOLLS': ['ESQUIVA LOS MATORRALES', 'DODGE THE BUSHES'], 'MANTÉN WHEELIE I SALTA EL SOT': ['MANTÉN WHEELIE Y SALTA EL BACHE', 'HOLD WHEELIE AND JUMP THE DITCH'], 'MANTÉN ESPAI (WHEELIE) I SALTA': ['MANTÉN ESPACIO (WHEELIE) Y SALTA', 'HOLD SPACE (WHEELIE) AND JUMP'], 'EL RED BULL OMPLE EL TURBO': ['EL RED BULL LLENA EL TURBO', 'RED BULL FILLS YOUR TURBO'], 'ARA PREM TURBO!': ['¡AHORA PULSA TURBO!', 'NOW PRESS TURBO!'], 'ARA PREM ↓ (TURBO)!': ['¡AHORA PULSA ↓ (TURBO)!', 'NOW PRESS ↓ (TURBO)!'], 'PREM TURBO UN ALTRE COP PER PARAR-LO': ['PULSA TURBO OTRA VEZ PARA PARARLO', 'PRESS TURBO AGAIN TO STOP IT'],
  'PER SOBRE!': ['¡POR ENCIMA!', 'OVER THE TOP!'], 'PELS PÈLS!': ['¡POR LOS PELOS!', 'NEAR MISS!'], 'COMBO PERDUT': ['COMBO PERDIDO', 'COMBO LOST'], 'TURBO A PUNT!': ['¡TURBO LISTO!', 'TURBO READY!'], 'TURBO PARAT': ['TURBO PARADO', 'TURBO STOPPED'], 'TURBO!': ['¡TURBO!', 'TURBO!'], "FORA D'AQUÍ!": ['¡FUERA DE AQUÍ!', 'GET OUT OF HERE!'], 'ESQUITXADA!': ['¡SALPICÓN!', 'SPLASH!'], 'DE REFILÓ! -2 VIDES': ['¡DE REFILÓN! -2 VIDAS', 'CLIPPED IT! -2 LIVES'], 'FARDELL {0}': ['FARDO {0}', 'BALE {0}'], 'VIDA PLENA +50': ['VIDA LLENA +50', 'FULL HEALTH +50'], 'SALT!': ['¡SALTO!', 'JUMP!'], 'SOTRAC!': ['¡BACHE!', 'BUMP!'], 'TRITURAT!': ['¡TRITURADO!', 'CRUSHED!'], '-1 VIDA': ['-1 VIDA', '-1 LIFE'], 'DERRAPADA!': ['¡DERRAPE!', 'DRIFT!'], 'AL RIU! -1 VIDA': ['¡AL RÍO! -1 VIDA', 'IN THE RIVER! -1 LIFE'], "T'HAS PERDUT! -1 VIDA": ['¡TE HAS PERDIDO! -1 VIDA', 'YOU GOT LOST! -1 LIFE'], 'FORA PISTA!': ['¡FUERA DE PISTA!', 'OFF TRACK!'], 'GIRA O SORTIRÀS RECTE!': ['¡GIRA O SALDRÁS RECTO!', 'STEER OR GO STRAIGHT OFF!'], 'CONTROL! +{0} s': ['¡CONTROL! +{0} s', 'CHECKPOINT! +{0} s'], 'TEMPS!': ['¡TIEMPO!', 'TIME UP!'], 'ENXAMPAT!': ['¡PILLADO!', 'BUSTED!'], 'RÈCORD!': ['¡RÉCORD!', 'NEW BEST!'], 'MÉS LLUNY QUE MAI!': ['¡MÁS LEJOS QUE NUNCA!', 'FURTHER THAN EVER!'], 'ARRIBADA!': ['¡META!', 'FINISH!'], 'SOM-HI!': ['¡VAMOS!', "LET'S GO!"], 'FANTASMA {0} m': ['FANTASMA {0} m', 'GHOST {0} m'], 'PATRULLA {0} m': ['PATRULLA {0} m', 'PATROL {0} m'],
  // final
  "T'HA ENVESTIT UNA VACA!": ['¡TE HA EMBESTIDO UNA VACA!', 'HIT BY A COW!'], "T'HAS MENJAT UN ARBRE!": ['¡TE HAS COMIDO UN ÁRBOL!', 'YOU HIT A TREE!'], "T'HA ENVESTIT UN CAVALL!": ['¡TE HA EMBESTIDO UN CABALLO!', 'HIT BY A HORSE!'], "T'HA ENVESTIT UN COTXE!": ['¡TE HA EMBESTIDO UN COCHE!', 'HIT BY A CAR!'], 'HAS CAIGUT AL BARRANC!': ['¡HAS CAÍDO AL BARRANCO!', 'YOU FELL INTO THE RAVINE!'], "S'HA ACABAT EL TEMPS!": ['¡SE HA ACABADO EL TIEMPO!', 'TIME RAN OUT!'], "T'HA ENXAMPAT LA PATRULLA!": ['¡TE HA PILLADO LA PATRULLA!', 'THE PATROL CAUGHT YOU!'], 'HAS ARRIBAT!': ['¡HAS LLEGADO!', 'YOU MADE IT!'], 'GAME OVER': ['GAME OVER', 'GAME OVER'],
  'Et faltaven {0} m': ['Te faltaban {0} m', '{0} m short'], 'NOU RÈCORD: {0}!': ['¡NUEVO RÉCORD: {0}!', 'NEW BEST: {0}!'], 'HAS EMPATAT EL TEU RÈCORD!': ['¡HAS IGUALADO TU RÉCORD!', 'YOU TIED YOUR BEST!'], "T'ha faltat 1 punt per al rècord": ['Te ha faltado 1 punto para el récord', '1 point short of your best'], "T'han faltat {0} punts per al rècord": ['Te han faltado {0} puntos para el récord', '{0} points short of your best'], 'Tens tot el garatge!': ['¡Tienes todo el garaje!', 'You own the whole garage!'], 'Ja pots comprar «{0}» al garatge!': ['¡Ya puedes comprar «{0}» en el garaje!', 'You can now buy “{0}” in the garage!'], 'Et falten {0} punts per a «{1}»': ['Te faltan {0} puntos para «{1}»', '{0} more points for “{1}”'],
  '+{0} punts': ['+{0} puntos', '+{0} points'], '+{0} per estrelles': ['+{0} por estrellas', '+{0} for stars'], 'MILLOR TEMPS!': ['¡MEJOR TIEMPO!', 'BEST TIME!'], 'Millor temps: {0} s': ['Mejor tiempo: {0} s', 'Best time: {0} s'], 'NOVA FASE: {0}!': ['¡NUEVA FASE: {0}!', 'NEW STAGE: {0}!'], 'SEGÜENT: {0}': ['SIGUIENTE: {0}', 'NEXT: {0}'],
  // rànquing
  'POSA EL TEU NOM AL RÀNQUING': ['PON TU NOMBRE EN EL RANKING', 'ADD YOUR NAME TO THE BOARD'], 'ETS EL NÚMERO {0} DEL RÀNQUING!': ['¡ERES EL NÚMERO {0} DEL RANKING!', "YOU'RE NUMBER {0} ON THE BOARD!"], 'RÀNQUING: ETS EL NÚMERO {0}': ['RANKING: ERES EL NÚMERO {0}', "LEADERBOARD: YOU'RE NUMBER {0}"], 'Total': ['Total', 'Overall'], 'Suma de la millor partida de cada fase': ['Suma de la mejor partida de cada fase', 'Sum of your best run on each stage'], 'Millor temps': ['Mejor tiempo', 'Best time'], 'Millor puntuació': ['Mejor puntuación', 'Best score'],
  'Jugues com a {0}': ['Juegas como {0}', 'Playing as {0}'], 'Posa un nom per sortir-hi. El veurà tothom.': ['Pon un nombre para salir. Lo verá todo el mundo.', 'Enter a name to appear here. Everyone will see it.'], 'CANVIA': ['CAMBIAR', 'CHANGE'], "APUNTA-M'HI": ['APÚNTAME', 'SIGN ME UP'], 'Carregant...': ['Cargando...', 'Loading...'], 'Encara no hi ha ningú. Sigues el primer!': ['Todavía no hay nadie. ¡Sé el primero!', 'Nobody here yet. Be the first!'], 'Fet!': ['¡Hecho!', 'Done!'], 'Segur? Torna a tocar per esborrar-ho': ['¿Seguro? Vuelve a tocar para borrarlo', 'Sure? Tap again to delete'], 'Esborrat': ['Borrado', 'Deleted'],
  'Sense connexió. Torna-ho a provar': ['Sin conexión. Inténtalo de nuevo', 'No connection. Try again'],
  'De 3 a 14 lletres o números': ['De 3 a 14 letras o números', '3 to 14 letters or numbers'], 'Massa gent alhora. Torna-ho a provar': ['Demasiada gente a la vez. Inténtalo de nuevo', 'Too many people at once. Try again'], 'Aquest jugador ja no existeix': ['Ese jugador ya no existe', 'That player no longer exists'],
  // coll de lilla
  "Crono Coll de Lilla": ["Crono Coll de Lilla", "Coll de Lilla Time Trial"],
  "Masmolets > Lilla · N-240": ["Masmolets > Lilla · N-240", "Masmolets > Lilla · N-240"],
  "La N-240 de veritat, revolt a revolt. A fons!": ["La N-240 de verdad, curva a curva. ¡A fondo!", "The real N-240, bend by bend. Flat out!"],
  "CAMIÓ!": ["¡CAMIÓN!", "LORRY!"],
  "Relleu i traçat de Lilla i Llessui: ICGC (CC BY 4.0)": ["Relieve y trazado de Lilla y Llessui: ICGC (CC BY 4.0)", "Lilla and Llessui terrain and route: ICGC (CC BY 4.0)"],
  // mode festa
  "Torna a tocar per sortir": ["Toca otra vez para salir", "Tap again to leave"], "Sortir de la cursa": ["Salir de la carrera", "Leave the race"],
  "FESTA": ["FIESTA", "PARTY"],
  "els mòbils fan de comandament": ["los móviles hacen de mando", "phones as controllers"],
  "ESCANEJA-HO AMB EL MÒBIL": ["ESCANÉALO CON EL MÓVIL", "SCAN IT WITH YOUR PHONE"],
  "O entra a": ["O entra en", "Or go to"],
  "amb el codi": ["con el código", "and enter the code"],
  "Connectant...": ["Conectando...", "Connecting..."],
  "MODE FESTA": ["MODO FIESTA", "PARTY MODE"],
  "Motos": ["Motos", "Bikes"],
  "COMENÇA!": ["¡EMPEZAR!", "START!"],
  "El primer jugador també pot triar la fase i començar des del mòbil.": ["El primer jugador también puede elegir la fase y empezar desde el móvil.", "Player one can also pick the stage and start from their phone."],
  "Torna al joc normal": ["Volver al juego normal", "Back to the normal game"],
  "REVENJA!": ["¡REVANCHA!", "REMATCH!"],
  "CANVIA DE FASE": ["CAMBIAR DE FASE", "CHANGE STAGE"],
  "CARREGANT LA PISTA...": ["CARGANDO LA PISTA...", "LOADING THE TRACK..."],
  "Codi QR per entrar amb el mòbil": ["Código QR para entrar con el móvil", "QR code to join with your phone"],
  "El PC i els mòbils, millor al mateix wifi": ["El PC y los móviles, mejor en el mismo wifi", "Best with the PC and phones on the same Wi-Fi"],
  "Sense connexió. Ho torno a provar...": ["Sin conexión. Lo intento de nuevo...", "No connection. Trying again..."],
  "Jugador": ["Jugador", "Player"],
  "Lliure": ["Libre", "Free"],
  "IGUALADES": ["IGUALADAS", "EQUAL"],
  "DE VERITAT": ["DE VERDAD", "REAL"],
  "No s'ha pogut carregar. Torna-ho a provar.": ["No se ha podido cargar. Inténtalo de nuevo.", "It could not load. Try again."],
  "S'acaba en {0}": ["Se acaba en {0}", "Ending in {0}"],
  "GUANYA {0}!": ["¡GANA {0}!", "{0} WINS!"],
  "{0} m": ["{0} m", "{0} m"],
  "1r": ["1.º", "1st"],
  "2n": ["2.º", "2nd"],
  "3r": ["3.º", "3rd"],
  "4t": ["4.º", "4th"],
  "CODI DE LA PANTALLA": ["CÓDIGO DE LA PANTALLA", "SCREEN CODE"],
  "EL TEU NOM": ["TU NOMBRE", "YOUR NAME"],
  "ENTRA": ["ENTRAR", "JOIN"],
  "El codi té 5 lletres: és a la pantalla gran": ["El código tiene 5 letras: está en la pantalla grande", "The code has 5 letters: it is on the big screen"],
  "Posa un nom": ["Pon un nombre", "Enter a name"],
  "Buscant la pantalla...": ["Buscando la pantalla...", "Looking for the screen..."],
  "La sala és plena: ja sou 4": ["La sala está llena: ya sois 4", "The room is full: 4 players already"],
  "S'ha tancat la pantalla gran": ["Se ha cerrado la pantalla grande", "The big screen was closed"],
  "Comença quan hi sigueu tots": ["Empieza cuando estéis todos", "Start when everyone is in"],
  "Espera que {0} comenci": ["Espera a que {0} empiece", "Waiting for {0} to start"],
  "directe": ["directo", "direct"],
  "per internet": ["por internet", "via internet"],
  "No trobo la pantalla. Mira que el codi sigui el mateix.": ["No encuentro la pantalla. Comprueba que el código sea el mismo.", "Screen not found. Check that the code matches."],
  // via verda
  "Via Verda dels Ports": ["Vía Verde dels Ports", "Ports Greenway"], "Una via de tren abandonada: túnels, ponts i poc lloc per passar.": ["Una vía de tren abandonada: túneles, puentes y poco sitio para pasar.", "An abandoned railway: tunnels, bridges and very little room."],
  "CABRA!": ["¡CABRA!", "GOAT!"], "VAGONETA!": ["¡VAGONETA!", "MINE CART!"],
  // monegros
  "Monegros": ["Monegros", "Monegros"], "Desert, tren i festival": ["Desierto, tren y festival", "Desert, train and festival"],
  "Desert, rampes i un tren que no frena. Pel mig, el festival!": ["Desierto, rampas y un tren que no frena. ¡Y en medio, el festival!", "Desert, ramps and a train that won't stop. And a festival in the middle!"],
  "SOTRACS!": ["¡BACHES!", "BUMPY!"], "DUBBIES! WHEELIE!": ["¡DUBBIES! ¡WHEELIE!", "WHOOPS! WHEELIE!"], "DUBBIES NETS!": ["¡DUBBIES LIMPIOS!", "CLEAN WHOOPS!"], "A LA RAMPA!": ["¡A LA RAMPA!", "HIT THE RAMP!"], "TREN!": ["¡TREN!", "TRAIN!"], "MATOLL RODANT": ["PLANTA RODADORA", "TUMBLEWEED"],
  "EL TREN! SALTA PER LA RAMPA!": ["¡EL TREN! ¡SALTA POR LA RAMPA!", "THE TRAIN! JUMP OFF THE RAMP!"], "HAS SALTAT EL TREN!": ["¡HAS SALTADO EL TREN!", "YOU JUMPED THE TRAIN!"], "YIHA!": ["¡YIHA!", "YEEHAW!"],
  "EL PÚBLIC EMBOGEIX!": ["¡EL PÚBLICO ENLOQUECE!", "THE CROWD GOES WILD!"], "FESTIVAL!": ["¡FESTIVAL!", "FESTIVAL!"], "CROS!": ["¡CROSS!", "MOTOCROSS!"], "T'HA ATROPELLAT EL TREN!": ["¡TE HA ATROPELLADO EL TREN!", "HIT BY THE TRAIN!"],
  // llessui
  "Llessui": ["Llessui", "Llessui"],
  "Llessui > Pas de la Mainera": ["Llessui > Pas de la Mainera", "Llessui > Pas de la Mainera"],
  "Paret a una banda i timba a l'altra. No miris avall!": ["Pared a un lado y precipicio al otro. ¡No mires abajo!", "Rock wall on one side, sheer drop on the other. Don't look down!"],
  "PEL MIG!": ["¡POR EL MEDIO!", "GO THROUGH!"],
  "COMPTE, ES MOU!": ["¡CUIDADO, SE MUEVE!", "WATCH OUT, IT SWINGS!"],
  "TOLL!": ["¡CHARCO!", "PUDDLE!"],
  "AGAFA'T FORT!": ["¡AGÁRRATE!", "HOLD ON!"],
  "PER LA TIMBA! -1 VIDA": ["¡POR EL PRECIPICIO! -1 VIDA", "OVER THE EDGE! -1 LIFE"],
  "T'HAS MENJAT LA PARET!": ["¡TE HAS COMIDO LA PARED!", "YOU HIT THE ROCK WALL!"],
  // coll del bruc
  "Coll del Bruc": ["Coll del Bruc", "Coll del Bruc"],
  "Asfalt > pista > senderó": ["Asfalto > pista > sendero", "Tarmac > dirt road > trail"],
  "Port de muntanya, pista i senderó, amb Montserrat al davant.": ["Puerto de montaña, pista y sendero, con Montserrat delante.", "Mountain pass, dirt road and trail, with Montserrat ahead."],
  "PISTA!": ["¡PISTA!", "DIRT ROAD!"],
  "SENDERÓ!": ["¡SENDERO!", "TRAIL!"],
  "SENGLAR!": ["¡JABALÍ!", "WILD BOAR!"],
  // fantasmes
  "{0} monedes": ["{0} monedas", "{0} coins"],
  "{0} MONEDES": ["{0} MONEDAS", "{0} COINS"],
  "+{0} monedes": ["+{0} monedas", "+{0} coins"],
  "Et falten {0} monedes": ["Te faltan {0} monedas", "{0} more coins needed"],
  "Et falten {0} monedes per a «{1}»": ["Te faltan {0} monedas para «{1}»", "{0} more coins for “{1}”"],
  "Guanya {0} monedes": ["Gana {0} monedas", "Earn {0} coins"],
  "Campionat": ["Campeonato", "Championship"],
  "Com més amunt quedes a cada fase, més punts": ["Cuanto más arriba quedes en cada fase, más puntos", "The higher you finish on each stage, the more points"],
  "{0}/{2} fases · 1 victòria": ["{0}/{2} fases · 1 victoria", "{0}/{2} stages · 1 win"],
  "{0}/{2} fases · {1} victòries": ["{0}/{2} fases · {1} victorias", "{0}/{2} stages · {1} wins"],
  "pt": ["pt", "pt"],
  "El teu temps: {0}": ["Tu tiempo: {0}", "Your time: {0}"],
  "1r: {0}": ["1.º: {0}", "1st: {0}"],
  "(tu)": ["(tú)", "(you)"],
  "Encara no hi ha arribat ningú": ["Aún no ha llegado nadie", "Nobody has finished yet"],
  "Vas primer! Corres contra el teu rècord": ["¡Vas primero! Corres contra tu récord", "You are first! Racing your own record"],
  "EL MÉS RÀPID": ["EL MÁS RÁPIDO", "THE FASTEST"],
  "EL MEU TEMPS": ["MI TIEMPO", "MY TIME"],
  "PUNTS": ["PUNTOS", "POINTS"],
  "TEMPS": ["TIEMPO", "TIME"],
  "RÀNQUING: {0} PER PUNTS, {1} PER TEMPS": ["RANKING: {0} POR PUNTOS, {1} POR TIEMPO", "RANKING: {0} ON POINTS, {1} ON TIME"],
  "Ets el més ràpid! Et segueix {0}": ["¡Eres el más rápido! Te sigue {0}", "You are the fastest! Next is {0}"],
  "CORRE CONTRA": ["CORRE CONTRA", "RACE AGAINST"],
  "NINGÚ": ["NADIE", "NOBODY"],
  "CORRE CONTRA {0}": ["CORRE CONTRA {0}", "RACE {0}"],
  "Atrapa {0}! {1}": ["¡Atrapa a {0}! {1}", "Catch {0}! {1}"],
  "Encara no hi ha cap cursa gravada": ["Aún no hay ninguna carrera grabada", "No recorded run yet"],
  // nom
  "Aquest nom ja el té algú. Tria'n un altre": ["Ese nombre ya es de alguien. Elige otro", "That name is taken. Pick another one"],
  "CANVIA EL NOM": ["CAMBIA EL NOMBRE", "CHANGE NAME"],
  "POSA EL TEU NOM": ["PON TU NOMBRE", "ADD YOUR NAME"],
  "NOM": ["NOMBRE", "NAME"],
  // reptes
  "No tenim gravada la teva millor cursa. Torna-la a fer i podràs enviar el repte.": ["No tenemos grabada tu mejor carrera. Vuelve a hacerla y podrás enviar el reto.", "Your best run was not recorded. Ride it again and you can send the challenge."],
  "REPTA UN AMIC": ["RETA A UN AMIGO", "CHALLENGE A FRIEND"],
  "TAULA DEL REPTE": ["TABLA DEL RETO", "CHALLENGE TABLE"],
  "MENÚ": ["MENÚ", "MENU"],
  "D'ACORD": ["VALE", "OK"],
  "Nom": ["Nombre", "Name"],
  "AVANCES EL FANTASMA!": ["¡ADELANTAS AL FANTASMA!", "YOU PASS THE GHOST!"],
  "AVANCES {0}!": ["¡ADELANTAS A {0}!", "YOU PASS {0}!"],
  "{0} T'AVANÇA!": ["¡{0} TE ADELANTA!", "{0} PASSES YOU!"],
  "Et faltaven {0} m per acabar el repte de {1}": ["Te faltaban {0} m para acabar el reto de {1}", "{0} m short of finishing {1}'s challenge"],
  "HAS GUANYAT {0}!": ["¡HAS GANADO A {0}!", "YOU BEAT {0}!"],
  "{0} ET GUANYA": ["{0} TE GANA", "{0} BEATS YOU"],
  "Has arribat {0} s abans": ["Has llegado {0} s antes", "You finished {0} s ahead"],
  "T'han faltat {0} s": ["Te han faltado {0} s", "You were {0} s behind"],
  "Corres contra {0}, amb la mateixa moto": ["Corres contra {0}, con la misma moto", "Racing {0} on the same bike"],
  "ha llançat el repte": ["ha lanzado el reto", "set the challenge"],
  "Et repto a {0} al Trailrider! He fet {1}. Em guanyes?": ["¡Te reto en {0} en Trailrider! He hecho {1}. ¿Me ganas?", "I challenge you at {0} in Trailrider! I did {1}. Can you beat me?"],
  "Enllaç copiat! Enganxa'l al grup.": ["¡Enlace copiado! Pégalo en el grupo.", "Link copied! Paste it in your group."],
  "COM ET DIUS?": ["¿CÓMO TE LLAMAS?", "WHAT'S YOUR NAME?"],
  "Els amics veuran aquest nom quan corrin contra tu.": ["Tus amigos verán este nombre cuando corran contra ti.", "Your friends will see this name when they race you."],
  "PREPARANT EL REPTE...": ["PREPARANDO EL RETO...", "PREPARING CHALLENGE..."],
  "REPTE A PUNT!": ["¡RETO LISTO!", "CHALLENGE READY!"],
  "ENVIA L'ENLLAÇ": ["ENVÍA EL ENLACE", "SEND THE LINK"],
  "Qui l'obri correrà contra tu amb la mateixa moto.": ["Quien lo abra correrá contra ti con la misma moto.", "Whoever opens it will race you on the same bike."],
  "NO HA POGUT SER": ["NO HA PODIDO SER", "THAT DIDN'T WORK"],
  "TORNA-HO A PROVAR": ["INTÉNTALO DE NUEVO", "TRY AGAIN"],
  "REPTE CADUCAT": ["RETO CADUCADO", "CHALLENGE EXPIRED"],
  "Aquest repte ja no existeix. Demana'n un de nou!": ["Este reto ya no existe. ¡Pide uno nuevo!", "This challenge no longer exists. Ask for a new one!"],
  "Aquest repte ja no existeix": ["Este reto ya no existe", "This challenge no longer exists"],
  "EL TEU REPTE": ["TU RETO", "YOUR CHALLENGE"],
  "{0} ET REPTA!": ["¡{0} TE RETA!", "{0} CHALLENGES YOU!"],
  "CORRE-HI": ["CORRER", "RACE IT"],
  "ACCEPTO EL REPTE": ["ACEPTO EL RETO", "CHALLENGE ACCEPTED"],
  "ENVIA-HO A MÉS AMICS": ["ENVÍALO A MÁS AMIGOS", "SEND TO MORE FRIENDS"],
  "TORNA-HI": ["OTRA VEZ", "RACE AGAIN"],
  "ENTRA A LA TAULA": ["ENTRA EN LA TABLA", "JOIN THE TABLE"],
  "Posa un nom i hi sortirà la teva marca.": ["Pon un nombre y saldrá tu marca.", "Enter a name to post your time."],
  "EL REPTE DE {0}": ["EL RETO DE {0}", "{0}'S CHALLENGE"],
};
const ORDER = ['es', 'en'], KEY = 'trailrider.idioma';
let saved = null; try { saved = localStorage.getItem(KEY); } catch { /* mode privat */ }
// Sense tria prèvia: català, i anglès si el dispositiu no està ni en català ni en castellà
const abroad = !(navigator.languages || [navigator.language || 'ca']).some((l) => /^(ca|es)/i.test(l));
export const lang = ['ca', 'es', 'en'].includes(saved) ? saved : abroad ? 'en' : 'ca';
export const COMA = lang === 'en' ? '.' : ',', LOCALE = lang === 'en' ? 'en' : 'ca';
export const missing = new Set();
export function tr(s, ...v) {
  let o = s;
  if (lang !== 'ca') { const e = Object.hasOwn(D, s) ? D[s][ORDER.indexOf(lang)] : null; if (e) o = e; else missing.add(s); }
  return v.length ? o.replace(/\{(\d)\}/g, (_, i) => v[i]) : o;
}
export function setLang(l) { try { localStorage.setItem(KEY, l); } catch { /* mode privat */ } location.reload(); }
// Textos fixos de la pàgina
export function trPage() {
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll('#langs button')) { b.classList.toggle('sel', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); b.addEventListener('click', () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang); }); }
  if (lang === 'ca') return;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('script,#langs') || !/[a-zà-ú]{2}/i.test(n.data) || n.data.trim() === 'km/h' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  while (w.nextNode()) { const n = w.currentNode, t = n.data.trim(), m = /^versió (\d+)$/.exec(t); n.data = m ? tr('versió {0}', m[1]) : tr(t); }
  for (const e of document.querySelectorAll('[aria-label]')) if (!e.closest('#langs')) e.setAttribute('aria-label', tr(e.getAttribute('aria-label')));
}
// Noms i descripcions de fases, motos i roba
const PROPER = /^(El Pla|Priorat|Crono Scala Dei|Montgarri|Port de la Bonaigua|Pic Negre|.* > .*|Suzuki.*|CFMOTO.*|Ténéré Adventure|Aprilia.*|Africa.*|KTM.*)$/;
export function trList(...lists) { if (lang !== 'ca') for (const l of lists) for (const o of l) for (const k of ['name', 'sub', 'intro', 'info']) if (o[k] && !PROPER.test(o[k])) o[k] = tr(o[k]); }
