<?php

use App\Http\Controllers\Api\AsignacionPlanController;
use App\Http\Controllers\Api\AsistenteController;
use App\Http\Controllers\Api\AutenticacionController;
use App\Http\Controllers\Api\BusquedaController;
use App\Http\Controllers\Api\CarteraController;
use App\Http\Controllers\Api\CatalogoController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\ConfiguracionController;
use App\Http\Controllers\Api\ConjuntoController;
use App\Http\Controllers\Api\ContratoController;
use App\Http\Controllers\Api\EdificioController;
use App\Http\Controllers\Api\EquipoController;
use App\Http\Controllers\Api\EstadoRegistroController;
use App\Http\Controllers\Api\ExcelController;
use App\Http\Controllers\Api\FotoEquipoController;
use App\Http\Controllers\Api\InventarioController;
use App\Http\Controllers\Api\MantenimientoController;
use App\Http\Controllers\Api\NotificacionController;
use App\Http\Controllers\Api\OrdenTrabajoController;
use App\Http\Controllers\Api\PagoEnLineaController;
use App\Http\Controllers\Api\PanelController;
use App\Http\Controllers\Api\PermisoController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\PlanillaController;
use App\Http\Controllers\Api\PlantillaPlanillaController;
use App\Http\Controllers\Api\RegistroAuditoriaController;
use App\Http\Controllers\Api\ResumenController;
use App\Http\Controllers\Api\RolController;
use App\Http\Controllers\Api\ServicioController;
use App\Http\Controllers\Api\SoporteController;
use App\Http\Controllers\Api\TecnicoController;
use App\Http\Controllers\Api\UbicacionController;
use App\Http\Controllers\Api\UsuarioController;
use App\Http\Controllers\Api\VisitaTecnicaController;
use App\Http\Middleware\EnvioSinDuplicados;
use App\Http\Middleware\LimitarTokenAsistente;
use Illuminate\Support\Facades\Route;

// RF-001: rutas públicas de autenticación.
Route::post('/iniciar-sesion', [AutenticacionController::class, 'iniciarSesion'])->middleware('throttle:iniciar-sesion');
Route::post('/recuperar-contrasena', [AutenticacionController::class, 'recuperarContrasena'])->middleware('throttle:recuperar-contrasena');
Route::post('/restablecer-contrasena', [AutenticacionController::class, 'restablecerContrasena'])->middleware('throttle:restablecer-contrasena');
// Verificación en dos pasos (código al correo) y recuperación con el número de teléfono (código por SMS).
Route::post('/iniciar-sesion/verificar', [AutenticacionController::class, 'verificarInicioSesion'])->middleware('throttle:verificar-codigo');
Route::post('/codigo-verificacion/reenviar', [AutenticacionController::class, 'reenviarCodigo'])->middleware('throttle:recuperar-contrasena');
Route::get('/publico/acceso', [AutenticacionController::class, 'accesoPublico'])->middleware('throttle:60,1');
Route::post('/recuperar-contrasena/telefono', [AutenticacionController::class, 'recuperarConTelefono'])->middleware('throttle:recuperar-contrasena');
Route::post('/restablecer-contrasena/telefono', [AutenticacionController::class, 'restablecerConTelefono'])->middleware('throttle:verificar-codigo');
Route::get('/verificar-correo/{usuario}/{hash}', [AutenticacionController::class, 'verificarCorreo'])
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verificacion.verificar');

// Reporte de fallas por el QR de la cabina, sin iniciar sesión.
Route::get('/publico/ascensores/{codigo}', [ServicioController::class, 'ascensorPublico'])->middleware('throttle:30,1');
Route::post('/publico/ascensores/{codigo}/reportes', [ServicioController::class, 'reportarPorQr'])->middleware('throttle:reporte-qr');
// Soporte técnico y solicitudes de datos personales desde la página pública (Ley 1581 de 2012).
Route::get('/publico/soporte/catalogos', [SoporteController::class, 'catalogos'])->middleware('throttle:60,1');
Route::post('/publico/soporte', [SoporteController::class, 'publico'])->middleware('throttle:soporte-publico');
// Asistente de la página pública (información general y contacto).
Route::post('/publico/asistente', [AsistenteController::class, 'publico'])->middleware('throttle:asistente-publico');

// Eventos de la pasarela Wompi (PSE): sin sesión, firmados con el secreto de eventos.
Route::post('/publico/wompi/eventos', [PagoEnLineaController::class, 'evento'])->middleware('throttle:60,1');

// EnvioSinDuplicados: los cambios que la app guardó sin conexión no se aplican dos veces al reintentarlos.
Route::middleware(['auth:sanctum', LimitarTokenAsistente::class, EnvioSinDuplicados::class])->group(function () {
    // Asistente del panel: responde según el rol; el agente de n8n consulta datos por /asistente/herramienta.
    Route::post('/asistente', [AsistenteController::class, 'panel'])->middleware('throttle:30,1');
    Route::post('/asistente/herramienta', [AsistenteController::class, 'herramienta'])->name('asistente.herramienta')->middleware('throttle:60,1');

    Route::post('/cerrar-sesion', [AutenticacionController::class, 'cerrarSesion']);
    Route::get('/perfil', [AutenticacionController::class, 'perfil']);
    Route::put('/perfil/contrasena', [AutenticacionController::class, 'cambiarContrasena']);
    Route::patch('/perfil', [AutenticacionController::class, 'actualizarPerfil']);
    Route::put('/perfil/doble-factor', [AutenticacionController::class, 'cambiarDobleFactor'])->middleware('throttle:10,1');
    Route::delete('/perfil/dispositivos-confianza', [AutenticacionController::class, 'olvidarDispositivos'])->middleware('throttle:10,1');
    // Aceptación de los términos y autorización del tratamiento de datos (la primera vez y con cada versión nueva).
    Route::post('/perfil/politicas', [AutenticacionController::class, 'aceptarPoliticas'])->middleware('throttle:10,1');

    // Soporte técnico: cada usuario crea y consulta sus solicitudes; el administrador las atiende.
    Route::get('/soporte/catalogos', [SoporteController::class, 'catalogos']);
    Route::get('/soporte/mias', [SoporteController::class, 'mias']);
    Route::post('/soporte', [SoporteController::class, 'store'])->middleware('throttle:10,1');
    Route::get('/soporte', [SoporteController::class, 'index']);
    Route::patch('/soporte/{soporte}', [SoporteController::class, 'responder']);
    Route::get('/resumen', [ResumenController::class, 'index']);
    Route::get('/panel', PanelController::class);
    Route::get('/buscar', BusquedaController::class)->middleware('throttle:60,1');

    // RF-002: roles y permisos.
    Route::get('/roles', [RolController::class, 'index']);
    Route::get('/roles/credenciales', [RolController::class, 'credenciales']);
    Route::post('/roles/{rol}/credencial', [RolController::class, 'credencial'])->middleware('throttle:10,1');
    Route::get('/roles/{rol}', [RolController::class, 'show']);
    Route::post('/roles', [RolController::class, 'store']);
    Route::patch('/roles/{rol}', [RolController::class, 'update']);
    Route::put('/roles/{rol}/permisos', [RolController::class, 'sincronizarPermisos']);
    Route::get('/permisos', [PermisoController::class, 'index']);

    // RF-003: usuarios. Se desactivan o se eliminan (eliminación lógica, conserva su historial).
    Route::delete('/usuarios/{usuario}', [EstadoRegistroController::class, 'eliminarUsuario']);
    // Activar o desactivar desde las tablas.
    Route::patch('/clientes/{cliente}/alternar-estado', [EstadoRegistroController::class, 'cliente']);
    Route::patch('/edificios/{edificio}/alternar-estado', [EstadoRegistroController::class, 'edificio']);
    Route::patch('/equipos/{equipo}/alternar-estado', [EstadoRegistroController::class, 'equipo']);
    Route::patch('/planes/{plan}/alternar-estado', [EstadoRegistroController::class, 'plan']);
    Route::patch('/usuarios/{usuario}/alternar-estado', [UsuarioController::class, 'alternarEstado']);
    Route::apiResource('usuarios', UsuarioController::class)->except(['destroy']);

    // RF-004: auditoría.
    Route::get('/registros-auditoria', [RegistroAuditoriaController::class, 'index']);
    Route::get('/registros-auditoria/modulos', [RegistroAuditoriaController::class, 'modulos']);
    Route::get('/auditoria/en-vivo', [UbicacionController::class, 'enVivo']);
    Route::post('/ordenes/{orden}/ubicacion', [UbicacionController::class, 'registrar'])->middleware('throttle:120,1');

    // RF-005 y RF-006: clientes, contactos y edificios.
    Route::get('/clientes/{cliente}/estructura', [ClienteController::class, 'estructura']);
    Route::post('/clientes/{cliente}/contactos', [ClienteController::class, 'agregarContacto']);
    Route::apiResource('clientes', ClienteController::class);
    Route::apiResource('edificios', EdificioController::class);
    Route::patch('/conjuntos/{conjunto}/alternar-estado', [EstadoRegistroController::class, 'conjunto']);
    Route::apiResource('conjuntos', ConjuntoController::class);
    Route::get('/ubicaciones', [ConjuntoController::class, 'ubicaciones']);

    // RF-007, RF-008 y RF-009: equipos, ascensores e historial.
    Route::get('/equipos/{equipo}/historial', [EquipoController::class, 'historial']);
    Route::post('/equipos/{equipo}/historial', [EquipoController::class, 'agregarHistorial']);
    Route::get('/equipos/{equipo}/fotos', [FotoEquipoController::class, 'index']);
    Route::post('/equipos/{equipo}/fotos', [FotoEquipoController::class, 'store']);
    Route::get('/equipos/{equipo}/fotos/{foto}/archivo', [FotoEquipoController::class, 'archivo']);
    Route::delete('/equipos/{equipo}/fotos/{foto}', [FotoEquipoController::class, 'destroy']);
    Route::apiResource('equipos', EquipoController::class);

    // Notificaciones del usuario autenticado.
    Route::get('/notificaciones', [NotificacionController::class, 'index']);
    Route::patch('/notificaciones/leer-todas', [NotificacionController::class, 'marcarTodasLeidas']);
    Route::patch('/notificaciones/{notificacion}/leer', [NotificacionController::class, 'marcarLeida']);
    // Clave pública del WebSocket (Reverb) para que la app móvil reciba las notificaciones en vivo.
    Route::get('/tiempo-real', [NotificacionController::class, 'tiempoReal']);

    // Configuración del sistema y periodicidades (RF-011).
    Route::get('/configuracion', [ConfiguracionController::class, 'index']);
    Route::put('/configuracion', [ConfiguracionController::class, 'update']);
    Route::get('/periodicidades', [ConfiguracionController::class, 'periodicidades']);
    Route::get('/festivos', [ConfiguracionController::class, 'festivos']);
    Route::get('/tipos-ascensor', [CatalogoController::class, 'tiposAscensor']);
    Route::get('/catalogos', [CatalogoController::class, 'index']);
    Route::post('/catalogos/{catalogo}', [CatalogoController::class, 'store']);
    Route::patch('/catalogos/{catalogo}/{id}', [CatalogoController::class, 'update'])->whereNumber('id');
    Route::delete('/catalogos/{catalogo}/{id}', [CatalogoController::class, 'destroy'])->whereNumber('id');

    // RF-010, RF-012 y RF-015: planes, precios por periodicidad e historial de precios.
    Route::put('/planes/{plan}/precios', [PlanController::class, 'actualizarPrecios']);
    Route::get('/planes/{plan}/historial-precios', [PlanController::class, 'historialPrecios']);
    Route::apiResource('planes', PlanController::class)->parameters(['planes' => 'plan']);

    // RF-013 a RF-016: asignación de planes a ascensores.
    Route::patch('/asignaciones/{asignacion}/plan', [AsignacionPlanController::class, 'cambiarPlan']);
    Route::patch('/asignaciones/{asignacion}/precio', [AsignacionPlanController::class, 'cambiarPrecio']);
    Route::patch('/asignaciones/{asignacion}/vigencia', [AsignacionPlanController::class, 'cambiarVigencia']);
    Route::patch('/asignaciones/{asignacion}/finalizar', [AsignacionPlanController::class, 'finalizar']);
    Route::apiResource('asignaciones', AsignacionPlanController::class)
        ->only(['index', 'store', 'show'])
        ->parameters(['asignaciones' => 'asignacion']);

    // RF-017 y RF-018: calendario de mantenimientos preventivos.
    Route::get('/mantenimientos', [MantenimientoController::class, 'index']);
    Route::post('/mantenimientos', [MantenimientoController::class, 'store']);
    Route::get('/mantenimientos/{mantenimiento}', [MantenimientoController::class, 'show']);
    Route::patch('/mantenimientos/{mantenimiento}/reprogramar', [MantenimientoController::class, 'reprogramar']);
    Route::patch('/mantenimientos/{mantenimiento}/cancelar', [MantenimientoController::class, 'cancelar']);
    Route::patch('/mantenimientos/{mantenimiento}/ejecutar', [MantenimientoController::class, 'ejecutar']);

    // RF-019 a RF-021: contratos y renovaciones.
    Route::post('/contratos/{contrato}/seguimientos', [ContratoController::class, 'registrarSeguimiento']);
    Route::post('/contratos/{contrato}/renovar', [ContratoController::class, 'renovar']);
    Route::get('/contratos/{contrato}/pdf', [ContratoController::class, 'pdf']);
    Route::patch('/contratos/{contrato}/cancelar', [ContratoController::class, 'cancelar']);
    Route::apiResource('contratos', ContratoController::class)->except(['destroy']);

    // RF-022: técnicos, especialidades y disponibilidad.
    Route::get('/especialidades', [TecnicoController::class, 'especialidades']);
    Route::get('/tecnicos/disponibilidad', [TecnicoController::class, 'disponibilidad']);
    Route::get('/tecnicos', [TecnicoController::class, 'index']);
    Route::post('/tecnicos', [TecnicoController::class, 'store']);
    Route::get('/tecnicos/{usuario}', [TecnicoController::class, 'show']);
    Route::put('/tecnicos/{usuario}/perfil', [TecnicoController::class, 'guardarPerfil']);
    Route::patch('/tecnicos/{usuario}/estado', [TecnicoController::class, 'cambiarEstado']);

    // RF-023 a RF-029: agenda y órdenes de trabajo.
    Route::get('/ordenes/agenda', [OrdenTrabajoController::class, 'agenda']);
    Route::put('/ordenes/{orden}/tecnicos', [OrdenTrabajoController::class, 'asignar']);
    Route::patch('/ordenes/{orden}/reprogramar', [OrdenTrabajoController::class, 'reprogramar']);
    Route::patch('/ordenes/{orden}/prioridad', [OrdenTrabajoController::class, 'prioridad']);
    Route::patch('/ordenes/{orden}/estado', [OrdenTrabajoController::class, 'estado']);
    Route::patch('/ordenes/{orden}/cancelar', [OrdenTrabajoController::class, 'cancelar']);
    Route::patch('/ordenes/{orden}/cerrar', [OrdenTrabajoController::class, 'cerrar']);
    Route::apiResource('ordenes', OrdenTrabajoController::class)
        ->only(['index', 'store', 'show'])
        ->parameters(['ordenes' => 'orden']);

    // Fase 4 (RF-030 a RF-039): planilla, fotos, firmas, correctivo derivado e informe PDF.
    // Carga y descarga en Excel (plantilla, exportación por módulo e importación en dos pasos).
    Route::get('/excel/plantilla', [ExcelController::class, 'plantilla']);
    Route::get('/excel/exportar/{modulo}', [ExcelController::class, 'exportar']);
    Route::post('/excel/importaciones', [ExcelController::class, 'previsualizar']);
    Route::post('/excel/importaciones/{id}/confirmar', [ExcelController::class, 'confirmar']);
    Route::get('/excel/importaciones/{id}/errores', [ExcelController::class, 'errores']);

    // Cartera mínima (la facturación completa llega en la fase 5).
    // Servicio comercial: certificación anual, emergencias 24/7, cotizaciones, indicadores y documentos.
    Route::get('/certificaciones', [ServicioController::class, 'tableroCertificaciones']);
    Route::get('/equipos/{equipo}/certificaciones', [ServicioController::class, 'certificacionesEquipo']);
    Route::post('/equipos/{equipo}/certificaciones', [ServicioController::class, 'registrarCertificacion']);
    Route::post('/certificaciones/{certificacion}/archivo', [ServicioController::class, 'adjuntarCertificado']);
    Route::get('/certificaciones/{certificacion}/archivo', [ServicioController::class, 'archivoCertificado']);
    Route::get('/equipos/{equipo}/qr', [ServicioController::class, 'codigoQr']);
    Route::get('/qr/{codigo}', [ServicioController::class, 'qrTecnico']);
    Route::post('/qr/{codigo}/mantenimiento', [ServicioController::class, 'mantenimientoDesdeQr'])->middleware('throttle:20,1');
    Route::get('/equipos/{equipo}/documentos', [ServicioController::class, 'documentosEquipo']);
    Route::get('/emergencias', [ServicioController::class, 'emergencias']);
    Route::post('/emergencias', [ServicioController::class, 'reportarEmergencia']);
    Route::get('/emergencias/{emergencia}', [ServicioController::class, 'verEmergencia']);
    Route::post('/emergencias/{emergencia}/estado', [ServicioController::class, 'cambiarEstadoEmergencia']);
    Route::post('/emergencias/{emergencia}/orden', [ServicioController::class, 'ordenDesdeEmergencia']);
    Route::get('/cotizaciones', [ServicioController::class, 'cotizaciones']);
    Route::post('/cotizaciones', [ServicioController::class, 'crearCotizacion']);
    Route::get('/cotizaciones/{cotizacion}', [ServicioController::class, 'verCotizacion']);
    Route::post('/cotizaciones/{cotizacion}/respuesta', [ServicioController::class, 'responderCotizacion']);
    Route::post('/cotizaciones/{cotizacion}/orden', [ServicioController::class, 'ordenDesdeCotizacion']);
    Route::post('/cotizaciones/{cotizacion}/factura', [ServicioController::class, 'facturarCotizacion']);
    Route::get('/indicadores/servicio', [ServicioController::class, 'indicadores']);
    Route::get('/indicadores/servicio/pdf', [ServicioController::class, 'indicadoresPdf']);
    Route::get('/analitica/resumen', [ServicioController::class, 'analiticaResumen'])->middleware('throttle:30,1');
    Route::get('/analitica/predicciones', [ServicioController::class, 'analiticaPredicciones'])->middleware('throttle:30,1');

    // RF-040 a RF-043: inventario de repuestos y repuestos usados en las órdenes.
    Route::patch('/repuestos/{repuesto}/alternar-estado', [InventarioController::class, 'alternarEstado']);
    Route::get('/repuestos/{repuesto}/movimientos', [InventarioController::class, 'movimientos']);
    Route::post('/repuestos/{repuesto}/movimientos', [InventarioController::class, 'registrarMovimiento']);
    Route::apiResource('repuestos', InventarioController::class);
    Route::get('/ordenes/{orden}/repuestos', [InventarioController::class, 'repuestosOrden']);
    Route::post('/ordenes/{orden}/repuestos', [InventarioController::class, 'agregarAOrden']);
    Route::delete('/ordenes/{orden}/repuestos/{registro}', [InventarioController::class, 'quitarDeOrden']);

    Route::get('/cartera/resumen', [CarteraController::class, 'resumen']);
    Route::get('/facturas', [CarteraController::class, 'facturas']);
    Route::post('/facturas', [CarteraController::class, 'crearFactura']);
    Route::get('/facturas/{factura}', [CarteraController::class, 'verFactura']);
    Route::post('/pagos', [CarteraController::class, 'registrarPago']);
    Route::get('/pagos-en-linea/configuracion', [PagoEnLineaController::class, 'configuracion']);
    Route::get('/pagos-en-linea', [PagoEnLineaController::class, 'listar']);
    Route::get('/pagos-en-linea/{referencia}', [PagoEnLineaController::class, 'mostrar'])->where('referencia', 'SIGMA-[A-Za-z0-9-]+');
    Route::post('/pagos-en-linea/{referencia}/simular', [PagoEnLineaController::class, 'simular'])->where('referencia', 'SIGMA-[A-Za-z0-9-]+')->middleware('throttle:20,1');
    Route::post('/facturas/{factura}/pago-en-linea', [PagoEnLineaController::class, 'iniciar'])->middleware('throttle:20,1');
    Route::post('/pagos-en-linea/confirmar', [PagoEnLineaController::class, 'confirmar'])->middleware('throttle:30,1');

    Route::get('/checklist/items', [PlanillaController::class, 'catalogo']);
    // Planilla de asistencia técnica: plantilla editable (administrador) y planillas de cada visita.
    Route::get('/planilla/plantilla', [PlantillaPlanillaController::class, 'index']);
    Route::post('/planilla/secciones', [PlantillaPlanillaController::class, 'guardarSeccion']);
    Route::patch('/planilla/secciones/{seccion}', [PlantillaPlanillaController::class, 'actualizarSeccion']);
    Route::delete('/planilla/secciones/{seccion}', [PlantillaPlanillaController::class, 'eliminarSeccion']);
    Route::post('/planilla/items', [PlantillaPlanillaController::class, 'guardarItem']);
    Route::patch('/planilla/items/{item}', [PlantillaPlanillaController::class, 'actualizarItem']);
    Route::delete('/planilla/items/{item}', [PlantillaPlanillaController::class, 'eliminarItem']);
    Route::post('/planilla/restablecer', [PlantillaPlanillaController::class, 'restablecer']);
    Route::get('/equipos/{equipo}/visitas', [VisitaTecnicaController::class, 'index']);
    Route::post('/equipos/{equipo}/visitas', [VisitaTecnicaController::class, 'store'])->middleware('throttle:20,1');
    Route::get('/visitas', [VisitaTecnicaController::class, 'recientes']);
    Route::get('/visitas/{visita}/pdf', [VisitaTecnicaController::class, 'pdf']);
    Route::get('/ordenes/{orden}/planilla', [PlanillaController::class, 'show']);
    Route::put('/ordenes/{orden}/planilla', [PlanillaController::class, 'guardar']);
    Route::post('/ordenes/{orden}/planilla/fotos', [PlanillaController::class, 'agregarFoto']);
    Route::get('/ordenes/{orden}/planilla/fotos/{foto}/archivo', [PlanillaController::class, 'foto']);
    Route::delete('/ordenes/{orden}/planilla/fotos/{foto}', [PlanillaController::class, 'eliminarFoto']);
    Route::post('/ordenes/{orden}/planilla/resultados/{resultado}/correctivo', [PlanillaController::class, 'crearCorrectivo']);
    Route::post('/ordenes/{orden}/firmas', [PlanillaController::class, 'firmar']);
    Route::get('/ordenes/{orden}/firmas/{firma}/archivo', [PlanillaController::class, 'firma']);
    Route::get('/ordenes/{orden}/informes', [PlanillaController::class, 'informes']);
    Route::post('/ordenes/{orden}/informes', [PlanillaController::class, 'nuevaVersion']);
    Route::get('/ordenes/{orden}/informes/{informe}/pdf', [PlanillaController::class, 'pdf']);
});
