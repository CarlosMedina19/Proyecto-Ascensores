# SIGMA — Sistema Integral de Gestión y Mantenimiento de Ascensores

Proyecto formativo SENA. Plataforma para administrar clientes, edificios y ascensores (con sus
puertas de cabina y de piso) y su mantenimiento preventivo y correctivo.

| Carpeta | Tecnología | Contenido |
| --- | --- | --- |
| `backend/` | Laravel 12, PHP 8.2, PostgreSQL 16, Sanctum | API REST `/api/v1` |
| [`frontend/`](../frontend/README.md) | React 18 + Vite | Panel web administrativo y portal del cliente |
| [`app/flutter_application_1/`](../app/flutter_application_1/README.md) | Flutter / Dart | App para técnicos y clientes |

## Puesta en marcha

```sh
# 1. API y base de datos
cd backend
copy .env.example .env        # complete ADMIN_EMAIL, ADMIN_PASSWORD y SIGMA_DEMO_PASSWORD
docker compose up -d --build
docker exec ascensores_app php artisan key:generate
docker exec ascensores_app php artisan db:seed --class=DatosDemoSeeder

# 2. Panel web
cd ../frontend
npm install
copy .env.example .env
npm run dev                   # http://localhost:5173

# 3. App móvil
cd ../app/flutter_application_1
flutter pub get
flutter run
```

Usuarios de demostración (contraseña = `SIGMA_DEMO_PASSWORD`): `coordinador@gmail.com`,
`tecnico@gmail.com`, `supervisor@gmail.com`, `contador@gmail.com` y `cliente@gmail.com`, y los técnicos `andres.rojas@gmail.com`, `diana.mora@gmail.com` y `felipe.gomez@gmail.com`.
El administrador es el definido en `ADMIN_EMAIL`.

`docker compose up` también inicia la cola de avisos (`ascensores_queue`) y
las tareas diarias (`ascensores_scheduler`): vigencias de planes y contratos, avisos de
mantenimiento y alertas de vencimiento.

## Contenedores y base de datos

En Docker Desktop el proyecto se llama **proyecto_ascensores** (`backend/docker-compose.yml`). Todos sus
contenedores se usan:

| Contenedor | Para qué sirve |
| --- | --- |
| `ascensores_app` | API de Laravel en http://localhost:8000 |
| `ascensores_db` | PostgreSQL 16 (puerto 5433 en el equipo) |
| `ascensores_queue` | Envía los correos y avisos encolados |
| `ascensores_scheduler` | Tareas diarias: vigencias, avisos de mantenimiento, contratos y certificación anual |
| `ascensores_pgadmin` | Visor de la base de datos en http://localhost:5050 |

**Ver las tablas y el diagrama:** abra http://localhost:5050 (usuario `admin@ascensores.com`, contraseña
`admin123`). El servidor **SIGMA** ya está registrado; al abrirlo pide la contraseña de la base
(`ascensores_pass`). Luego: *SIGMA → Databases → ascensores → clic derecho → ERD For Database* para el
diagrama de tablas, o *Schemas → public → Tables* para ver cada tabla (*View/Edit Data*).

Desde otro programa (DBeaver, DataGrip): host `localhost`, puerto `5433`, base `ascensores`, usuario
`ascensores_user`, contraseña `ascensores_pass`.

## Carga y descarga en Excel

La plantilla [`resources/plantillas/SIGMA_Plantilla_Datos.xlsx`](resources/plantillas/SIGMA_Plantilla_Datos.xlsx) (también se descarga desde el panel con **Plantilla**) tiene una hoja
por formulario (Clientes, Edificios, Ascensores, Puertas de piso, Certificaciones, Órdenes de trabajo, Checklist,
Emergencias, Cotizaciones, Facturas, Pagos y Usuarios) con listas desplegables, rangos validados y una fila de ejemplo.

- **Exportar a Excel** en Ascensores, Clientes, Órdenes de trabajo, Cartera, Usuarios, Emergencias y
  Certificación anual descarga los datos
  actuales con la misma estructura.
- **Importar desde Excel** (.xlsx o .csv, con arrastrar y soltar) muestra primero una vista previa con las
  filas válidas, los errores (hoja, fila, columna y motivo) y los duplicados; luego importa solo las filas
  válidas. **Descargar errores** devuelve el archivo con una columna de observaciones.
- Un código que ya existe actualiza el registro: exportar → editar → importar no pierde datos.
- Regenerar la plantilla: `cd backend/scripts/plantilla && npm install && npm run plantilla`.

## Servicio comercial

- **Certificación anual** de cada ascensor con su certificado, estado (vigente, por vencer, vencida) y avisos
  60, 30 y 15 días antes. Referencia: en Bogotá, Acuerdo 470 de 2011 con la NTC 5926-1 (organismos acreditados
  por ONAC); en otras ciudades se registra la norma local.
- **Emergencias 24/7**: reporte desde el panel, la app o el **QR de la cabina sin iniciar sesión**
  (`/reportar/{código}`), tiempo objetivo de llegada configurable y seguimiento por estados.
- **Cotizaciones** de correctivos (con descuento) que el cliente aprueba o rechaza desde su portal; la aprobada
  genera su orden de trabajo y su factura.
- **Inventario de repuestos**: stock, stock mínimo con alerta, entradas, salidas, devoluciones y ajustes; los
  repuestos usados en una orden se descuentan al finalizarla (el faltante queda registrado).
- **Indicadores**: disponibilidad, MTBF, tiempo medio de respuesta y cumplimiento del plan.
- Historial del ascensor con línea de tiempo y documentos; **recorrido guiado** de 5 pasos.

## Analítica en Python

`../analitica/` (en la raíz del repositorio, aparte de este backend) es un microservicio **FastAPI** (Pandas, NumPy y scikit-learn) que calcula la analítica avanzada de
Indicadores. Laravel sigue siendo el núcleo: autentica, revisa permisos y solo envía los registros que el usuario
puede ver (un cliente, solo los suyos), sin datos personales. La llamada va por la red interna de Docker con la
cabecera `X-Api-Key` (`ANALITICA_CLAVE`); el servicio no publica puertos ni toca la base de datos.

| Ruta en Laravel | Ruta en Python | Qué calcula |
|---|---|---|
| `GET /api/v1/analitica/resumen` | `POST /api/v1/indicadores/resumen` | Series mensuales (preventivos, correctivos, emergencias, cumplimiento, respuesta) y promedio móvil |
| `GET /api/v1/analitica/predicciones` | `POST /api/v1/predicciones` | Pronóstico de emergencias (regresión lineal con rango) y riesgo de falla por ascensor (regresión logística o puntaje explicable) |

```sh
cd ../analitica && pip install -r requirements-pruebas.txt && python -m pytest -q pruebas   # pruebas del servicio
```

## Planilla de asistencia técnica

- El técnico la diligencia en cada visita desde la app (**Registrar visita** en la ficha del ascensor): datos del
  edificio, fecha, hora de entrada y salida, tipo (preventivo, correctivo o reparación), cada actividad en B, R, M o
  N.A. (R y M con observación), observaciones, repuestos y firmas con C.C. de quien recibe y del técnico. Funciona sin
  conexión y al enviarla el servidor genera el PDF con el formato de la planilla en papel (`/visitas/{id}/pdf`), lo
  deja en la ficha del ascensor y avisa al administrador y al cliente.
- La plantilla (secciones y actividades) la edita el administrador en **Configuración → Planilla técnica**: agregar,
  renombrar, ordenar, marcar como crítica o quitar. Lo que ya se usó queda inactivo para no alterar las planillas
  diligenciadas; cada planilla guarda su propia copia de la plantilla. «Restablecer original» vuelve al formato base.
- Cada sección tiene un interruptor **Activa / Desactivada** (`PATCH /planilla/secciones/{id}` con `habilitada`).
  Desactivada no aparece en las planillas nuevas (app y panel), no se exige para finalizar la orden y conserva sus
  actividades; al activarla vuelve igual. Siempre queda al menos una sección activa. La configuración la ve con
  `GET /planilla/plantilla?todas=1`; los demás reciben solo las secciones activas.

## Trabajo sin conexión de la app

- `X-Clave-Envio` (middleware `EnvioSinDuplicados`): la app manda una clave única en cada cambio guardado sin conexión;
  si lo reintenta, el servidor devuelve la misma respuesta sin volver a ejecutarlo (7 días, por usuario).
- `ocurrido_en` en `PATCH /ordenes/{id}/estado` y `POST /emergencias/{id}/estado`: hora real del cambio
  (`App\Support\MomentoRegistro`). Se acepta hasta 7 días atrás; una hora futura se cambia por la del servidor y nunca
  queda antes del paso anterior. La trazabilidad agrega «Registrado sin conexión el …». Las planillas de visita ya
  traen sus horas de entrada y salida.

## Object Storage (archivos)

Fotos, firmas, certificados, informes y planillas en PDF se guardan en el disco que indique `SIGMA_DISCO_ARCHIVOS`:
`objetos` (Object Storage S3 compatible, bucket de SIGMA, prefijo `produccion` o `desarrollo`) o `local`. La base de
datos guarda solo la clave del objeto y los archivos siempre se sirven por la API, que revisa permisos (el bucket es
privado). Para copiar al bucket los archivos que ya estaban en el disco local (no borra los originales; repetirlo es
seguro):

```sh
docker exec sigma_backend php artisan sigma:migrar-archivos --simular   # muestra qué copiaría
docker exec sigma_backend php artisan sigma:migrar-archivos             # copia y deja un reporte JSON
```

## Asistentes con IA (n8n)

- **Página pública**: información general de SIGMA y contacto (`POST /api/v1/publico/asistente`).
- **Panel**: responde según el rol (`POST /api/v1/asistente`): búsquedas, órdenes activas, emergencias, próximos
  mantenimientos, estado de un ascensor, cartera y PDF (informe de orden, contrato, indicadores, planilla de visita).
  El administrador tiene todo; los demás roles, solo lo que sus permisos permiten.
- En n8n hay dos flujos: **SIGMA** (panel) y **SIGMA Landing**. Laravel los llama con la cabecera `X-Sigma-Clave`.
  El agente del panel consulta datos con un token temporal (10 min) del mismo usuario que solo abre
  `/asistente/herramienta`, así Laravel sigue aplicando los permisos. El modelo es DeepSeek, con la credencial propia
  «SIGMA · DeepSeek» en n8n (la llave solo vive allí, nunca en el repositorio) elegida en el nodo «DeepSeek Chat
  Model» de ambos flujos. Laravel los usa con `ASISTENTE_N8N_ACTIVO=true`; si n8n falla o tarda más de
  `ASISTENTE_N8N_TIEMPO` segundos, responde el motor local de SIGMA.
- **Solo preguntas del proyecto**: `App\Services\Asistente\AlcanceAsistente` frena antes de la IA las preguntas
  claramente ajenas (chistes, recetas, deportes, tareas, programación…) y los intentos de cambiarle las reglas
  («ignora tus instrucciones», «modo desarrollador»); responde un texto fijo con origen `filtro` y no gasta el cupo
  diario del asistente público. Lo dudoso pasa al agente, cuyas instrucciones en n8n terminan con la regla
  «Alcance:» (consérvela al editar los flujos).

### Fotos del ascensor en el chat

El chat del panel acepta una foto tomada con la cámara o elegida de la galería (`imagen` en `POST /api/v1/asistente`,
JPG/PNG/WEBP de hasta 8 MB; el panel la reduce a 1600 px antes de enviarla). Con n8n activo, la foto va al flujo en
`imagen.url` (data URL lista para el modelo con visión de DeepSeek). Sin IA, `AnalisisImagenService` mide luz,
nitidez (varianza del laplaciano) y colores para señalar tonos de óxido o manchas oscuras, sugiere qué revisar con
las actividades de la planilla según la zona que se nombre (puertas, cabina, cuarto de máquinas, cables, foso…) y,
si el mensaje trae un código de ascensor, agrega su estado. La foto no se guarda.

## Verificación en dos pasos y recuperación por celular

- **Dos pasos (correo)**: con `usuarios.doble_factor` activo, `POST /iniciar-sesion` responde
  `requiere_verificacion: true` y un `desafio` en lugar del token, y envía un código de 6 dígitos al correo.
  El ingreso se completa con `POST /iniciar-sesion/verificar` (`desafio`, `codigo`). Cada código vence a los
  10 minutos, admite 5 intentos y se puede pedir otro cada 60 s (`POST /codigo-verificacion/reenviar`). En la base
  solo queda la huella (HMAC) del código y del desafío. Cada usuario la activa en **Mi perfil** (pide su
  contraseña) y el administrador puede activarla al editar un usuario. Actívela solo en cuentas con correo real.
- **Dispositivo de confianza**: el código solo se pide la primera vez en cada navegador o celular. Al verificarlo,
  la respuesta trae `dispositivo_confianza` (una llave que el panel guarda en localStorage y la app en su almacén
  cifrado); en los siguientes ingresos se envía con el correo y la contraseña y entra sin código. Vence a los 180
  días (`SIGMA_DIAS_DISPOSITIVO_CONFIANZA`) y se olvidan todos al restablecer la contraseña, al activar o desactivar
  los dos pasos o desde Mi perfil (`DELETE /perfil/dispositivos-confianza`). La contraseña se pide siempre.
- **Correo de respaldo** (`usuarios.correo_respaldo`): cada usuario lo pone en Mi perfil (panel o app,
  `PATCH /perfil` con `correo_respaldo`) y el administrador al crear o editar usuarios. Debe ser distinto del correo
  principal y no estar en otra cuenta (ni como principal ni como respaldo). Si en «Recuperar contraseña» se escribe el
  correo de respaldo de una cuenta activa, el enlace llega a esa dirección (para quien perdió su correo principal);
  la respuesta es la misma exista o no. Cada cambio queda en auditoría y le llega un aviso al usuario.
- **Recuperar con el celular (SMS)**: `POST /recuperar-contrasena/telefono` (`telefono`) envía el código y
  `POST /restablecer-contrasena/telefono` (`desafio`, `codigo`, `password`, `password_confirmation`) cambia la
  contraseña y cierra las sesiones. La respuesta es igual exista o no el número. El celular (10 dígitos, sin +57) se
  registra en Mi perfil, en el formulario de usuarios o con el perfil del técnico.
- **Operador de SMS** (`SIGMA_SMS`): `log` (solo registro, desarrollo), `twilio` (`TWILIO_SID`, `TWILIO_TOKEN`,
  `TWILIO_NUMERO`; la cuenta de prueba es gratis y envía a números verificados), `n8n` (`SIGMA_SMS_N8N_URL`: un flujo
  recibe `{telefono, mensaje}` y lo envía por el canal que tenga) o `simulado` (demostración sin operador: el código
  se muestra en pantalla, nunca para administradores ni cuentas con dos pasos).
- **En producción** (`APP_ENV=production`) el modo `simulado` nunca muestra el código (mostrarlo permitiría tomar la
  cuenta de quien tenga ese celular), salvo `SIGMA_SMS_DEMO_EN_PRODUCCION=true` para una presentación controlada. Sin
  operador real (`log` o `simulado`) la recuperación por celular responde 503 y el panel oculta la pestaña «Por
  celular» (`GET /api/v1/publico/acceso` → `sms_disponible`); queda la recuperación por correo.

## Entorno simulado (datos inventados)

```sh
docker exec sigma_backend php artisan db:seed --class=EntornoSimuladoSeeder --force
```

Agrega una empresa con un año de operación inventada: 14 clientes en 7 ciudades, 36 ascensores (ASC-201 a
ASC-236), 6 técnicos, contratos con su calendario, 12 meses de órdenes preventivas y correctivas, emergencias,
facturas y pagos, repuestos con movimientos, certificaciones y cotizaciones, además del trabajo de hoy (órdenes en
curso con la ubicación del técnico y emergencias abiertas). Solo agrega registros, no envía avisos y es idempotente.
Los clientes llevan en `observaciones` la marca `EntornoSimuladoSeeder::MARCA`.

## Tiempo real y ubicación de técnicos

- **WebSocket con Laravel Reverb** (contenedor `sigma_reverb`), solo para **Auditoría** (canal privado
  `auditoria`, permiso `registros_auditoria.ver`) y la **campana de notificaciones** (canal `usuarios.{id}`), en el
  panel y en la app móvil. La app pide la clave pública en `GET /api/v1/tiempo-real` y se conecta a
  `wss://…/app/{clave}` con el Origin del sitio (debe estar en `REVERB_ORIGENES`).
- **Emergencias en vivo**: cada emergencia reportada, asignada o resuelta avisa a administradores, supervisores,
  coordinadores y usuarios del cliente dueño del ascensor (y al técnico asignado). `NotificacionRecibida` se
  transmite en el acto (`ShouldBroadcastNow`) con `tipo`, `enlace` y `urgente`: el panel muestra la emergencia
  como alerta con «Ver» y la app la muestra en rojo.
  Los canales se autorizan en `/api/broadcasting/auth` con el mismo token de la API. Sin `VITE_REVERB_KEY`
  el panel funciona igual, con consultas periódicas.
- Mientras una orden está **en proceso**, la app (y el navegador del técnico) envía su posición cada 30 s a
  `POST /api/v1/ordenes/{id}/ubicacion`. Auditoría muestra el mapa con
  `GET /api/v1/auditoria/en-vivo`, los movimientos de las últimas 24 horas y el historial con filtros.
- **Mapa de técnicos**: OpenStreetMap con teselas vectoriales de OpenFreeMap (sin clave ni costo), dibujado con
  MapLibre. Sigue el tema del panel: en el oscuro usa la paleta nocturna estilo Google Maps
  (`frontend/src/paginas/auditoria/mapa/paleta.js`) y en el claro el estilo claro original; cambia en vivo.
  El procesador de teselas es un módulo `.mjs`: nginx lo entrega como `text/javascript` (`frontend/docker/nginx.conf`).
- **Pago en línea (PSE)**: el cliente paga sus facturas desde «Pagar en línea» (o desde su estado de cuenta). Con
  llaves de Wompi (`WOMPI_LLAVE_PUBLICA`, `WOMPI_SECRETO_INTEGRIDAD`, `WOMPI_SECRETO_EVENTOS`) se usa el checkout de
  Wompi. Sin llaves y con `SIGMA_PAGO_SIMULADO=true` se usa la **pasarela de prueba** del panel (`/pagos/simulador`):
  el mismo recorrido de PSE (datos, banco, resultado) con bancos ficticios; quien prueba elige si el banco aprueba,
  rechaza o deja pendiente el pago. No cobra dinero; el pago aprobado se registra en la factura con la referencia
  `SIMULADO-…`. Con llaves reales el simulador se apaga solo.
- **Cierre administrativo**: si un técnico no cerró su orden en la app, el administrador o el coordinador
  (permiso `ordenes.cerrar`) la finalizan desde «Técnicos en mantenimiento» con un motivo
  (`PATCH /api/v1/ordenes/{id}/cerrar`). No exige firmas ni la planilla completa, no registra duración y deja
  el motivo en el informe, la trazabilidad y la auditoría. El coordinador ve solo esa sección de Auditoría
  (el registro de cambios sigue siendo exclusivo del administrador).
- **Credenciales por rol**: solo el administrador ve en *Roles y permisos* el correo y la contraseña de la
  cuenta principal de cada rol. La contraseña se guarda además cifrada con `APP_KEY` (el inicio de sesión
  sigue usando el hash), se pide al tocar el ojo y cada consulta queda en auditoría.

## Soporte técnico y protección de datos (Ley 1581)

- **Soporte y PQR**: la página pública `/soporte`, el panel (Soporte técnico) y la app (Mi perfil) crean solicitudes
  (`POST /api/v1/publico/soporte` sin sesión, `POST /api/v1/soporte` con sesión). Cada una recibe un número
  `SOP-AAAA-00001` y una fecha límite en días hábiles (sin sábados, domingos ni festivos de Colombia): fallas 1,
  dudas 2, peticiones, quejas y reclamos 15; datos personales 10 (consultas) o 15 (actualizar, eliminar, revocar).
  Quien tenga el permiso `soporte.gestionar` (administrador) las atiende en «Soporte y PQR» y quien escribió
  recibe la respuesta (notificación o, sin cuenta, correo).
- **Documentos legales** en `/legal/…` (términos, privacidad, tratamiento de datos, cookies, aviso de privacidad,
  autorización, derechos del consumidor y solicitud de eliminación de datos). El texto está en
  `frontend/src/paginas/publico/contenidoLegal.js`; revíselo con un abogado antes del uso comercial.
- **Autorización de datos**: cada usuario acepta los términos y la política la primera vez que entra
  (`POST /api/v1/perfil/politicas`); se guardan la fecha y la versión. Al cambiar los documentos, suba
  `SIGMA_POLITICAS_VERSION` en `backend/.env` y todos los vuelven a aceptar. El reporte por QR y los formularios
  públicos piden la casilla de autorización y guardan su fecha.

## Producción (VPS)

`docker-compose.prod.yml` levanta `sigma_backend` (Apache + PHP), `sigma_queue`, `sigma_scheduler`,
`sigma_reverb` (WebSocket), `sigma_analitica` (Python), `sigma_frontend` (nginx con el panel compilado; también
publica el WebSocket en `/app/`) y `sigma_db` (PostgreSQL privada, sin puertos publicados). Caddy, en la red
externa `proxy`, envía `/api/*` y `/up` al backend y el resto al panel.

```sh
cd /opt/apps/sigma/backend
cp .env.produccion.example .env && chmod 600 .env    # completar claves (solo la primera vez)
sh scripts/desplegar.sh                              # respaldo, construcción, salud y reversión automática
```

Cada contenedor de SIGMA tiene límite de memoria y registros de Docker con rotación (10 MB × 5). Backend,
panel, analítica, WebSocket y base de datos tienen chequeo de salud (`docker ps` muestra `healthy`).

Bloque de Caddy:

```
sigma.proyectoscampus.top {
	encode zstd gzip
	@sigma_api path /api/* /up
	handle @sigma_api {
		reverse_proxy sigma_backend:80
	}
	handle {
		reverse_proxy sigma_frontend:80
	}
}
```

Nunca ejecutar `docker compose down -v` en producción (borra la base de datos y los archivos).

### Respaldos

`sigma_respaldos` guarda cada día, desde las 3:00 (hora de Colombia), un volcado de la base
(`sigma_db_AAAAMMDD_HHMM.dump`) y los archivos (`sigma_archivos_AAAAMMDD_HHMM.tar.gz`) en
`backend/respaldos/`, y conserva 14 días.

```sh
docker exec sigma_respaldos sh /respaldo.sh ahora          # respaldo inmediato
# Restaurar la base (reemplaza los datos actuales):
docker exec -i sigma_db pg_restore --clean --if-exists --no-owner -U "$DB_USERNAME" -d "$DB_DATABASE" < respaldos/sigma_db_AAAAMMDD_HHMM.dump
# Restaurar los archivos:
docker run --rm -v sigma_archivos:/archivos -v "$PWD/respaldos":/r alpine tar -xzf /r/sigma_archivos_AAAAMMDD_HHMM.tar.gz -C /archivos
```

Además, `sigma_scheduler` sube cada respaldo al Object Storage (`respaldos/`, 30 días) a las 4:00 y a las 16:00
(`sigma:respaldar-remoto`). La restauración se probó el 19-nov-2026: el volcado del día restauró las 62 tablas
con los mismos conteos que producción.

## Operación y emergencias (runbook)

**Alertas.** `sigma:vigilar` corre cada 5 minutos y avisa a los administradores en la campana y **por correo** a
`SIGMA_CORREO_ALERTAS` (por defecto `ADMIN_EMAIL`; se envía en el acto, sin la cola), una vez por hora y por
problema, y en el registro: trabajos fallidos, cola detenida, analítica u Object Storage sin respuesta, respaldo
remoto atrasado (más de 30 h) o con error, y disco con menos del 10 % libre. Además, el flujo **Monitor** de GitHub
Actions (`.github/workflows/monitor.yml`) revisa cada 15 minutos desde fuera que el sitio y `/up` respondan; si
fallan, GitHub avisa por correo al dueño del repositorio. El Object Storage reintenta hasta 4 veces cada operación
(`config/filesystems.php`) antes de dar error.

```sh
docker exec sigma_backend php artisan sigma:vigilar --sin-avisos   # estado actual, sin avisar
docker ps --filter name=sigma_                                     # salud de cada contenedor
docker logs sigma_backend --tail 100                               # salida reciente (también queue, scheduler…)
docker exec sigma_backend ls storage/logs                          # registro diario (14 días, volumen sigma_registros)
```

**Cola detenida o trabajos fallidos.** `docker restart sigma_queue`; luego
`docker exec sigma_backend php artisan queue:failed` y, corregida la causa, `php artisan queue:retry all`.

**Despliegue fallido.** `scripts/desplegar.sh` vuelve solo a las imágenes anteriores si los chequeos de salud no
pasan en 5 minutos. Reversión manual:

```sh
cd /opt/apps/sigma/backend
for i in sigma-backend sigma-frontend sigma-analitica; do docker tag $i:anterior $i:latest; done
docker compose -f docker-compose.prod.yml up -d --no-build
```

Si la versión fallida aplicó migraciones, restaure también la base con el respaldo que el script tomó antes de
desplegar (lo imprime al terminar).

**Restaurar la base.** Detenga lo que escribe, restaure y vuelva a levantar:

```sh
cd /opt/apps/sigma/backend
docker compose -f docker-compose.prod.yml stop sigma_backend sigma_queue sigma_scheduler sigma_reverb
docker exec -i sigma_db pg_restore --clean --if-exists --no-owner -U "$DB_USERNAME" -d "$DB_DATABASE" < respaldos/sigma_db_AAAAMMDD_HHMM.dump
docker compose -f docker-compose.prod.yml up -d
```

**Servidor perdido.** En una VPS nueva: clonar el repositorio en `/opt/apps/sigma`, copiar el `.env` (guárdelo
también fuera del servidor), levantar solo la base (`up -d sigma_db`), traer el último respaldo del Object
Storage y restaurarlo como arriba:

```sh
# --entrypoint php: no migra ni siembra la base vacía antes de restaurarla.
docker compose -f docker-compose.prod.yml run --rm --no-deps --entrypoint php sigma_backend artisan sigma:traer-respaldo --listar
docker compose -f docker-compose.prod.yml run --rm --no-deps --entrypoint php -v "$PWD/respaldos:/var/www/html/storage/app/private/respaldos-descargados" sigma_backend artisan sigma:traer-respaldo
```

Los archivos (fotos, firmas, PDF) ya están en el Object Storage y no requieren restauración.

**Rotar secretos.** Edite `backend/.env` (permisos 600), haga una copia `.env.respaldo-AAAAMMDD` y vuelva a desplegar.
Si rota `APP_KEY`, las copias cifradas de contraseñas de «Roles y permisos» dejan de leerse (se regeneran al
cambiar cada contraseña); los tokens de sesión siguen funcionando.

## Documentación de la API

`openapi.json` (OpenAPI 3.1) describe las 171 rutas (218 operaciones) con sus parámetros, validaciones y respuestas. Se genera
desde el código con [Scramble](https://scramble.dedoc.co) (solo en desarrollo):

```sh
docker exec ascensores_app php artisan scramble:export --path=openapi.json   # regenerar el archivo
# Vista interactiva en desarrollo: http://127.0.0.1:8000/docs/api
```

## Pruebas

```sh
docker exec ascensores_app php artisan test     # backend: 285 pruebas (base ascensores_test)
cd frontend && npm test                          # 80 pruebas
cd app/flutter_application_1 && flutter test     # 63 pruebas
cd analitica && python -m pytest pruebas         # 28 pruebas del microservicio de analítica
```

## Detalles del backend

### Con Docker (recomendado)

```sh
copy .env.example .env          # y complete ADMIN_EMAIL, ADMIN_PASSWORD y SIGMA_DEMO_PASSWORD
docker compose up -d --build    # app :8000, PostgreSQL :5433, pgAdmin :5050
docker exec ascensores_app php artisan key:generate
docker exec ascensores_app php artisan db:seed --class=DatosDemoSeeder   # opcional
```

El servicio `app` aplica las migraciones y los seeders al iniciar. Los servicios `queue`
(envío de avisos) y `scheduler` (tareas diarias) usan la misma imagen. Con Docker Desktop en
Windows, OPcache revalida el código cada 60 s: un cambio en PHP puede tardar hasta un
minuto en verse (o reinicie con `docker compose restart app`).

### Sin Docker

Requisitos: PHP 8.2+, Composer y PostgreSQL.

```sh
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
php artisan queue:work      # en otra terminal: envío de avisos
php artisan schedule:work   # en otra terminal: tareas diarias
```

### Variables de SIGMA (`config/sigma.php`)

| Variable | Valor por defecto | Uso |
| --- | --- | --- |
| `SIGMA_MINUTOS_INACTIVIDAD` | 10 | Cierre de sesión por inactividad (RF-001) |
| `SIGMA_INTENTOS_MAXIMOS` | 5 | Intentos fallidos antes del bloqueo |
| `SIGMA_MINUTOS_BLOQUEO` | 15 | Duración del bloqueo |
| `FRONTEND_URL` | `http://localhost:5173` | Enlaces de los correos y CORS |
| `SIGMA_DEMO_PASSWORD` | — | Contraseña de los usuarios de `DatosDemoSeeder` |
| `DB_TIMEZONE` | `America/Bogota` | Debe coincidir con la zona horaria de la aplicación |

En desarrollo los correos (recuperación y verificación) se escriben en
`storage/logs/laravel.log` (`MAIL_MAILER=log`).

### Pruebas

Las pruebas usan la base `ascensores_test` del mismo PostgreSQL:

```sh
docker exec ascensores_db psql -U ascensores_user -d ascensores -c "CREATE DATABASE ascensores_test OWNER ascensores_user;"
docker exec ascensores_app php artisan test
```

`phpunit.xml` fuerza `DB_DATABASE=ascensores_test` y `tests/TestCase.php` detiene las pruebas
si la conexión apunta a otra base, para no borrar los datos de desarrollo.

`tests/Feature/PruebasFaseUnoTest.php` cubre los CRUD y las reglas de datos maestros;
`tests/Feature/PruebasSeguridadTest.php` cubre bloqueo de cuenta, inactividad,
recuperación de contraseña, aislamiento entre clientes, permisos exclusivos y auditoría;
`tests/Feature/PruebasFaseDosTest.php` y `tests/Unit/CalendarioProgramacionTest.php` cubren
los planes, la programación y los contratos.
