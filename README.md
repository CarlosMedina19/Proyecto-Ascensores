# SIGMA

Sistema Integral de Gestión y Mantenimiento de Ascensores: clientes, edificios y ascensores, planes y contratos,
órdenes de trabajo con planilla e informe, emergencias 24/7, cotizaciones, cartera e indicadores, con panel web,
portal del cliente y app móvil para técnicos.

- Sistema desplegado: https://sigma.proyectoscampus.top
- App Android: https://sigma.proyectoscampus.top/descargas/sigma.apk
- Versión: 1.5 (app móvil 1.12.1)

## Requisitos

- Git
- Docker y Docker Compose
- Node.js 22 (panel web)
- Flutter 3.47.6 (app móvil)
- Python 3.12 (analítica; opcional fuera de Docker)

## Instalación

1. `git clone https://github.com/CarlosMedina19/Proyecto-Ascensores.git`
2. `cd Proyecto-Ascensores/backend`
3. `cp .env.example .env` y complete `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `SIGMA_DEMO_PASSWORD`
4. `docker compose up -d --build` (migra la base y crea los roles y el administrador)
5. `docker exec ascensores_app php artisan key:generate`
6. `docker exec ascensores_app php artisan db:seed --class=DatosDemoSeeder` (datos de demostración)
7. Panel web: `cd ../frontend && npm install && cp .env.example .env && npm run dev`
8. App móvil: `cd ../app/flutter_application_1 && flutter pub get && flutter run`

## Uso

- Panel web: http://localhost:5173 (ingrese con `ADMIN_EMAIL` o con una cuenta de demostración, por ejemplo
  `coordinador@gmail.com` con la contraseña `SIGMA_DEMO_PASSWORD`).
- API: http://localhost:8000/api/v1 · salud: http://localhost:8000/up
- Base de datos: pgAdmin en http://localhost:5050 · PostgreSQL en `localhost:5433`

## Pruebas

```sh
docker exec ascensores_app php artisan test        # API: 285 pruebas
cd frontend && npm test                             # panel web: 80 pruebas
cd app/flutter_application_1 && flutter test        # app móvil: 63 pruebas
cd analitica && python -m pytest pruebas            # analítica: 28 pruebas
```

La integración continua (`.github/workflows/pruebas.yml`) corre todas en cada push.

## Producción

```sh
cd /opt/apps/sigma
git pull --ff-only
sh backend/scripts/desplegar.sh     # respaldo, construcción, chequeo de salud y reversión automática
```

Variables, respaldos, restauración y solución de problemas: [backend/README.md](backend/README.md).

## Estructura

| Carpeta | Tecnología | Contenido |
| --- | --- | --- |
| [`backend/`](backend/README.md) | Laravel 12 · PHP 8.3 · PostgreSQL 16 · Reverb | API REST `/api/v1`, tareas, tiempo real ([OpenAPI](backend/openapi.json)) |
| [`frontend/`](frontend/README.md) | React 18 · Vite | Panel web y portal del cliente |
| [`app/flutter_application_1/`](app/flutter_application_1/README.md) | Flutter · Dart | App de técnicos y clientes, con trabajo sin conexión |
| [`analitica/`](analitica/README.md) | Python · FastAPI · scikit-learn | Indicadores, pronóstico y riesgo de falla |

## Tecnologías

Laravel · PostgreSQL · React · Flutter · FastAPI · Reverb (WebSocket) · Docker · Caddy · nginx · GitHub Actions

## Autores

- Carlos Medina — Product Owner y desarrollo
- Juan Saavedra — Scrum Master y desarrollo
- Maicol Soler — Desarrollo
- Johan Andrade — Desarrollo
- Juan Mur — Desarrollo

Análisis y Desarrollo de Software, ficha 3172409 — SENA · Instructor: Jorge Yesid Vasquez Rey · Proyecto formativo
