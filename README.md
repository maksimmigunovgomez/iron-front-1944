# IRON FRONT 1944

Prototipo jugable de conducción. La primera zona alpina tiene 480 × 480 m y montañas exteriores de fondo. Al abandonar la zona de pruebas o volcar, el vehículo vuelve al inicio. La orientación prevista es horizontal.

## Conducir

- Empiezas en primera. Empuja el mando izquierdo hacia delante para acelerar, hacia atrás para frenar y a los lados para girar. Con el mando horizontal puedes pivotar. También puedes acelerar y frenar con los pedales derechos.
- Las flechas centrales recorren R, N y las marchas 1 a 8. Para retroceder desde primera, frena, baja dos marchas y acelera.
- Arrastra la escena o mueve el mando derecho para mirar. Al avanzar, la cámara recupera la vista de seguimiento. Puedes ajustar el zoom, centrar la cámara o esconder el HUD desde pausa. El botón del ojo recupera la interfaz.
- En teclado, usa W, A y D, espacio para frenar, Q y E para bajar y subir marcha, y Escape para pausar. El sonido se inicia tras la primera interacción.
- El camino atraviesa la zona. Cerca de 49 m al norte del inicio hay barro y una zanja fuera del camino. Al sur, entre 44 y 76 m, hay una franja helada.

## Ejecutar y comprobar

Usa Node 24, npm y un navegador compatible con WebGL 2. Ejecuta `npm ci` y `npm run dev`. Para distribuir, ejecuta `npm run build` y sirve el contenido de dist desde la raíz de un servidor HTTPS. Todos los recursos de ejecución son locales. Los modelos fuente de alta densidad no son necesarios para jugar.

| Comando | Alcance |
|---|---|
| npm test | Dinámica, suspensión, transmisión, frenado, superficies, colisión e interpolación del terreno |
| npm run endurance | 72.000 pasos físicos acelerados con obstáculos |
| npm run preview | Versión compilada en el puerto 4173 |
| npm run touch | Controles y cancelación de tres contactos en Chromium |
| WK=1 npm run touch | Controles en WebKit emulando tableta táctil |
| npm run soak | Conducción en Chromium durante 20 minutos de reloj |
| URL=http://127.0.0.1:4173 WK=1 npm run benchmark | Muestra de 30 segundos tras el arranque en WebKit |

Los ensayos de navegador usan Playwright y necesitan el servidor activo. Chromium se busca en /usr/bin/chromium. Para WebKit se usa la instalación de Playwright o WK_BIN. La variable URL permite escoger otro servidor. Los ensayos guardan las capturas en el directorio superior del proyecto.

## Arquitectura

- Three.js sobre WebGL 2, ACES, entorno panorámico derivado de HDR y convertido a JPEG, materiales PBR, bruma por distancia y altitud, sombras direccionales y oclusión aproximada de contacto. No hay un backend WebGPU validado.
- Rapier resuelve la dinámica del cuerpo rígido de 57 t y colisiones con árboles y rocas grandes. La suspensión calcula 16 contactos sobre una función de altura compartida con el terreno visual. Cada impulso se calcula antes de aplicar el conjunto para evitar sesgo lateral. El integrador usa 1/60 s e interpola el chasis. El tiempo acumulado por fotograma está limitado a 167 ms, por lo que la simulación se ralentiza a FPS muy bajos.
- Dos velocidades de oruga, ruedas intercaladas, eslabones animados y relaciones manuales simplificadas. La dinámica y dimensiones son aproximaciones para el juego. El sonido se sintetiza mediante Web Audio.
- La malla de terreno cambia la separación de índices con la distancia. Árboles con troncos, coronas por niveles y representaciones simplificadas a distancia. Se instancian rocas, grava, hierbas y helechos. La escala automática reduce primero el detalle secundario y después la resolución.
- En pausa aparecen media de sesión, muestra reciente, percentil 95 del tiempo entre fotogramas, resolución y carga hasta el primer envío al renderizador. La latencia se mide desde el evento hasta el siguiente ciclo, sin incluir la presentación física. Las mediciones se quedan en el navegador.

## Alcance actual

Fase 1 abierta. El entorno de pruebas carece de GPU física y de Safari en iPad. Los datos de WebKit en Linux no predicen el rendimiento en iPadOS. El vehículo está modelado para la vista exterior. No hay combate, tripulación, cámaras interiores, mapas completos, garaje, editor ni guardado. La cámara comprueba el relieve pero puede atravesar vegetación. Los cambios de detalle pueden apreciarse en movimiento. El prototipo aún no alcanza el objetivo de realismo fotográfico.

Consulta [créditos y licencias](CREDITS.md) y [mediciones](QA.md).
