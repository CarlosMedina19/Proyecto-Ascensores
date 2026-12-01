# SIGMA — app móvil (Flutter)

Una sola app con interfaces según el rol, conectada a la API de SIGMA (`/api/v1`).

| Rol | Pestañas |
| --- | --- |
| Técnico | Inicio, Ascensores, Edificios, Visitas, Perfil |
| Cliente | Inicio (portal), Mis ascensores, Edificios, Perfil |
| Administrativos | Inicio con resumen, Ascensores, Edificios, Perfil (y Visitas si pueden registrar historial) |

## Ejecutar

```sh
flutter pub get
flutter run                                   # emulador Android: usa http://10.0.2.2:8000/api/v1
flutter run --dart-define=API_URL=http://192.168.1.10:8000/api/v1   # teléfono físico en la misma red
```

En web y escritorio la URL por defecto es `http://localhost:8000/api/v1`. Para compilar
plugins en Windows active el Modo de desarrollador (`start ms-settings:developers`).

## Fase 3

- **Órdenes** (pestaña nueva): el técnico ve sus órdenes activas y finalizadas. En el detalle avanza el
  estado (voy en camino, iniciar trabajo, dejar pendiente con motivo, finalizar con informe), y ve los
  tiempos, los técnicos y la trazabilidad.
- **Inicio del técnico:** "Mis próximas órdenes".

## Fase 4

- **Planilla** (orden preventiva en proceso): pestañas por sección, INS/EST/N.A., B/R/M, observación
  obligatoria en R o M, orden correctiva desde un ítem, recomendaciones y fotos (cámara o galería).
- **Firmas** del técnico y de quien recibe. Sin la planilla completa y las dos firmas, la orden no se finaliza.

## Trabajo sin conexión (técnico)

- Lo que el técnico consulta (órdenes, planillas, emergencias, ascensores, inventario) queda copiado en el celular
  (`lib/datos/copia_local.dart`); sin internet la app muestra esa copia y no cierra la sesión al abrirse.
- Sus cambios (estado de la orden, planilla, fotos, firmas, repuestos, llegada o solución de emergencias y planillas de
  visita) pasan por la cola `lib/estado/cola_envios.dart`: sin conexión se guardan en el celular, la pantalla los
  refleja de inmediato y se envían solos, en orden, al volver la conexión (cada 20 s, al volver a la app y en cuanto
  una consulta responde). Cada envío lleva `X-Clave-Envio` para que el servidor no lo aplique dos veces, y los cambios
  de estado llevan `ocurrido_en` con la hora real.
- La franja sobre la barra inferior avisa «Sin conexión · N cambios guardados»; al tocarla se abre «Cambios sin
  enviar», donde se ven los pendientes y los que el servidor rechazó (se pueden descartar).
- Requieren conexión: iniciar un mantenimiento desde el QR, reportar emergencias y el asistente.

## Notificaciones, soporte y términos

- **Notificaciones** (`lib/estado/notificaciones.dart`): la campana del Inicio abre la bandeja y muestra cuántas hay
  sin leer. La app escucha el WebSocket del servidor (Laravel Reverb, protocolo de Pusher en
  `lib/datos/tiempo_real.dart`) en el canal privado del usuario; lo nuevo sale en pantalla y una emergencia recién
  reportada sale en rojo, vibra y tiene «Ver». Sin WebSocket la bandeja se consulta cada minuto. Con la app cerrada
  no llegan avisos del sistema (eso requeriría notificaciones push).
- **Soporte técnico** (Mi perfil): fallas, dudas, PQR y solicitudes de datos personales, con su estado y respuesta.
- **Términos y datos**: la primera vez que entra (y con cada versión nueva de la política) el usuario acepta los
  términos y autoriza el tratamiento de sus datos; los documentos se abren en el navegador.

## Diseño (prototipo SIGMA)

Mismo sistema visual del panel web: morado #4E29AA, verde lima para datos en vivo y verde/ámbar/rojo
para Bueno/Regular/Malo (en modo oscuro pasan a sus variantes claras). Tarjetas con borde luminoso
degradado, encabezados con brillo, marca SIGMA en Michroma, títulos en Bricolage Grotesque, texto en
Geist y etiquetas en JetBrains Mono. Las fuentes van incluidas en `assets/fuentes` (licencia OFL)
para que la app funcione sin conexión. La planilla usa los botones B / R / M cuadrados y el botón
punteado INS → EST → N.A.; la orden muestra su avance por etapas. Al ingresar, unas puertas de
ascensor se cierran y se abren ya dentro de la app (se omite si el sistema desactiva las animaciones).

### APK para Android (liviano)

```sh
flutter build apk --release --split-per-abi --obfuscate --split-debug-info=build/simbolos \n  --dart-define=API_URL=https://sigma.proyectoscampus.top/api/v1
```

Sin `API_URL` el APK busca la API en `10.0.2.2:8000` (el computador visto desde el emulador) y en un
celular real no conecta. Desde el inicio de sesión, «Servidor» permite cambiar la dirección sin recompilar.

Genera un APK por tipo de procesador en `build/app/outputs/flutter-apk/` (unos 8–9 MB cada uno):
`app-arm64-v8a-release.apk` sirve para casi todos los teléfonos actuales y `app-armeabi-v7a-release.apk`
para los más antiguos. El APK de depuración (`flutter build apk --debug`) pesa más de 150 MB y no es para
instalar en usuarios. El tamaño se logra con R8 (código y recursos sin uso eliminados), librerías nativas
comprimidas y los símbolos de depuración guardados aparte en `build/simbolos`, que sirven para leer los
errores con `flutter symbolize`.

### Publicar una versión nueva (la app avisa sola)

Al abrirse y al volver a primer plano (como mucho cada 30 minutos), la app de Android lee
`https://sigma.proyectoscampus.top/descargas/version.json`. Si la compilación publicada es mayor que la instalada,
muestra «Nueva versión de SIGMA» con «Descargar» (abre el APK en el navegador) y «Más tarde» (no vuelve a avisar
de esa versión durante un día). En Perfil, «Versión de la app» muestra la instalada y busca una nueva al tocarla.

1. Suba `version:` en `pubspec.yaml`. El número después de `+` debe crecer siempre (1.11.0+17 → 1.12.0+18).
2. Compile el APK con el comando de arriba, en este mismo computador: el APK se firma con su llave de
   depuración y Android solo instala una actualización encima si la firma es la misma.
3. Suba `app-arm64-v8a-release.apk` al servidor como `/opt/apps/sigma/backend/descargas/sigma.apk`.
4. Después (no antes, para que nadie descargue la versión anterior) suba en la misma carpeta `version.json`:

```json
{
  "version": "1.11.0",
  "compilacion": 17,
  "minima": 0,
  "url": "/descargas/sigma.apk",
  "novedades": ["Aviso de versiones nuevas dentro de la app", "Asistente solo para preguntas del proyecto"]
}
```

`minima` vuelve obligatoria la actualización para las compilaciones menores (el aviso no tiene «Más tarde»).
Úselo solo cuando las versiones anteriores ya no funcionen con la API. Sin internet, o si el archivo no
existe, la app sigue normal y vuelve a revisar la próxima vez.

### App para iPhone (iOS)

Compilar para iOS exige una Mac, así que la compila **GitHub Actions** en una máquina macOS 15 con Xcode
(`.github/workflows/app-ios.yml`, gratis en repositorios públicos). Flutter genera el proyecto de Xcode, así que no
hace falta XcodeGen. El flujo verifica macOS, Xcode y Flutter, corre las pruebas, compila para el **simulador** y
para **iPhone** (release, sin firma, apuntando a producción) y publica tres artefactos durante 30 días:

| Artefacto | Qué es |
|---|---|
| `SIGMA-iOS-IPA` | `SIGMA-ios-sin-firmar.ipa` (Payload/Runner.app): el paquete para firmar e instalar |
| `SIGMA-iOS-Simulador` | `Runner.app` para el simulador de iOS de una Mac (no instala en un iPhone) |
| `SIGMA-iOS-Dispositivo` | `Runner.app` compilado para iPhone, sin firma |

Se lanza en GitHub → Actions → **App iOS** → *Run workflow* (o solo, al cambiar la app en `main`). Para descargar:
abra la ejecución más reciente, sección **Artifacts** (con la sesión de GitHub iniciada); GitHub entrega un ZIP
que hay que descomprimir.

**Instalar en un iPhone desde Windows (gratis, 7 días):**

1. Instale **Apple Devices** (o iTunes) y **Sideloadly** en Windows; conecte el iPhone por cable y confíe en el equipo.
2. Arrastre `SIGMA-ios-sin-firmar.ipa` a Sideloadly, escriba su Apple ID y pulse *Start*: Sideloadly firma e instala.
3. En el iPhone: *Ajustes → General → VPN y gestión de dispositivos* → confíe en su perfil; en iOS 16 o superior
   active *Ajustes → Privacidad y seguridad → Modo de desarrollador* y reinicie.
4. La firma gratuita vence a los 7 días: se repite el paso 2.

La app ya apunta a `https://sigma.proyectoscampus.top/api/v1` (HTTPS, sin excepciones de ATS); para otro servidor se
cambia `API_URL` en el flujo o desde «Servidor» en el inicio de sesión. Para TestFlight o la App Store se necesita la
cuenta de desarrollador de Apple (USD 99 al año) y guardar el certificado y el perfil de aprovisionamiento como
secretos del repositorio para firmar en el flujo. Identificador: `co.proyectoscampus.sigma`; iOS 15 o superior;
versión tomada de `pubspec.yaml`.

### Versión web

```sh
flutter build web --release --pwa-strategy=none --no-tree-shake-icons
cd build/web && python -m http.server 5180
```

Se compila **sin service worker** y con la fuente de íconos completa. Con el service worker, el
navegador mezclaba archivos de compilaciones anteriores y los íconos se veían como cuadros
vacíos; `web/index.html` además elimina el service worker que haya quedado de antes.

## Pruebas

```sh
flutter analyze
flutter test
```

## Qué hace (fase 1)

- **Inicio de sesión** real contra la API, recuperación de contraseña, cambio de contraseña.
  El token se guarda cifrado (`flutter_secure_storage`).
- **Inactividad (RF-001):** aviso al minuto 9 y cierre a los 10; cualquier toque cuenta como actividad.
- **Ascensores:** búsqueda, filtro por estado, ficha técnica (capacidad, velocidad, paradas,
  puertas de cabina y de piso), historial y registro de eventos.
- **Edificios:** listado y detalle con sus ascensores.
- **Visita de mantenimiento (técnico):** revisión de las 6 zonas del ascensor con B/R/M
  (Regular o Malo exigen observación), actividades, diagnóstico, observaciones, repuestos,
  fotos y firma. Se guarda en el dispositivo sin conexión y no se pierde al cerrar sesión;
  al enviarla, el resumen queda en el historial del ascensor.
- **Modo oscuro** y colores del sistema visual de SIGMA.

## Fase 2

- **Plan de mantenimiento** en el detalle del ascensor: plan, periodicidad, precio con IVA,
  vigencia, contrato, último y próximo mantenimiento, y las próximas visitas.
- **Próximos mantenimientos** en el inicio: visitas pendientes de los próximos 30 días
  (las atrasadas se resaltan en rojo). Solo consulta; la gestión se hace en el panel web.

## Estructura

```
lib/
  configuracion.dart   URL de la API y parámetros
  tema.dart            colores y tema claro/oscuro
  datos/               cliente HTTP, modelos y repositorio
  estado/              sesión, preferencias y borradores de visitas
  pantallas/           inicio de sesión, principal por rol, inicio, ascensores, edificios, visitas, visita, perfil
  widgets/             componentes comunes (logo, insignias, línea de tiempo)
test/                  pruebas de datos, sesión y pantallas
```

## Próximas fases

Checklist completo con informe PDF y carga de fotos y firmas al servidor (fase 4; también será
requisito para finalizar una orden), solicitudes del cliente y sincronización con control de
conflictos (fase 6).
