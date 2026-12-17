# Validación del prototipo alpino

El equipo de pruebas es Linux x86-64, con cuota de cuatro CPU y sin GPU física. La aplicación usa WebGL 2. La emulación móvil reproduce tamaño de pantalla, densidad y parte de la entrada táctil. Safari en iPadOS, la temperatura y el consumo energético del dispositivo siguen sin comprobarse.

## Dinámica

Pasaron los 11 casos de npm test y las comprobaciones adicionales de interpolación sobre triángulos de distintos tamaños. Se comparó la distancia a los seis segundos de aceleración en cuarta, sobre superficies planas controladas.

| Superficie | Recorrido |
|---|---:|
| Carretera | 27,83 m |
| Hierba | 26,87 m |
| Barro | 23,49 m |
| Hielo | 15,82 m |

Con una pendiente del 12 % el recorrido horizontal fue de 20,29 m al subir y de 31,71 m al bajar. Se verificaron marcha atrás, frenado, velocidades distintas, pivote, detección de un obstáculo y asimetría de suspensión al cruzar una zanja. La corrección de fuerzas simultáneas redujo la deriva recta a menos de 1 cm en la prueba sobre plano.

El ensayo acelerado con 956 colisionadores completó 72.000 pasos sin valores no finitos. Recorrió 1.486 m acumulados en 1.200 segundos simulados. El percentil 95 del coste de un paso fue 1,14 ms en esta ejecución. [Registro de física](qa/physics.txt).

## Entrada y presentación

- Chromium con SwiftShader, pantalla de 1024 × 768. La prueba envió tres contactos simultáneos al mando de conducción, mando de cámara y acelerador. Comprobó avance, cambio de inclinación y cancelación de la aceleración al soltar. También verificó pausa, reinicio y selección de marcha atrás. [Registro táctil](qa/chromium-touch.txt).
- WebKit de Playwright en Linux, emulación móvil 1024 × 768 a escala 2. El ensayo combinó pulsaciones táctiles de cambio de marcha, pausa y reinicio con aceleración por teclado. [Registro móvil](qa/webkit-mobile.txt).
- Inspección visual del encuadre en reposo y en marcha. Se corrigieron los trazos del camuflaje, la altura de seguimiento al acelerar y el apoyo de la vegetación sobre la malla simplificada. Persisten posibles cambios visibles en el contorno de las copas con la distancia.
- La cifra de carga mide el tiempo desde la navegación hasta el primer envío al renderizador. No incluye una garantía de presentación en pantalla. El intervalo de entrada hasta la actualización tampoco equivale a latencia táctil de hardware.

## Sesión continua de la primera compilación

Chromium se mantuvo abierto durante 1.207,3 segundos tras el arranque. [Registro completo](qa/chromium-initial.txt). La versión usada era previa a la optimización del terreno y al nuevo bosque. Se envió aceleración y giro intermitente. Hubo un 404 al cargar un recurso en esa compilación y el juego continuó funcionando. Se añadió después el icono embebido y la nueva prueba de navegador comprueba errores de carga.

En 121 muestras se mantuvieron 14 geometrías y 15 texturas registradas por Three.js. El heap JavaScript muestreado osciló entre 36,7 y 42,0 MB. Es una medición parcial de memoria. El renderizado por software compartió CPU con otras tareas y produjo 0,59 FPS de media. Al limitar el tiempo integrado por fotograma, solo avanzaron 109 s simulados, con tramos de poco desplazamiento. Esta sesión verifica que el proceso siguió abierto y no creció el recuento de recursos gráficos. No valida 20 minutos de conducción fluida ni la estabilidad térmica del iPad.

## Medición aislada de la versión con vegetación detallada

[Medición final](qa/webkit-final.json) sobre la compilación servida en el puerto 3000 con WebKit Linux a 1024 × 768 y sin otras pruebas gráficas activas. La carga local hasta el primer envío fue de 3,95 s. Tras arrancar en segunda y dejar que se ajustara la resolución, se registraron 314 intervalos durante 30 segundos, con una media de 10,49 FPS, 95,31 ms por fotograma y percentil 95 de 126 ms. La escala final fue del 60 %. El vehículo encontró resistencia fuera del camino y terminó casi detenido. No se detectaron errores de consola en esa medición.

No se considera superado el objetivo de rendimiento. La siguiente verificación requiere el dispositivo físico con Safari. Sigue pendiente repetir la sesión prolongada con el bosque final. Las batallas, el interior y las transiciones de cámaras no están disponibles en esta fase.
