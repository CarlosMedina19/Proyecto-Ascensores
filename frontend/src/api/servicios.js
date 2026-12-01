import { api, descargarArchivo } from './cliente';
import { leerConfianza } from './confianza';

// RF-001 Autenticación
export const autenticacion = {
  // Si este navegador ya verificó el código de dos pasos, envía su llave para no pedirlo de nuevo.
  iniciarSesion: (correo, password) =>
    api.crear('/iniciar-sesion', { correo, password, dispositivo: 'web', dispositivo_confianza: leerConfianza(correo) || undefined }),
  cerrarSesion: () => api.crear('/cerrar-sesion'),
  perfil: () => api.obtener('/perfil'),
  cambiarContrasena: (datos) => api.reemplazar('/perfil/contrasena', datos),
  recuperarContrasena: (correo) => api.crear('/recuperar-contrasena', { correo }),
  restablecerContrasena: (datos) => api.crear('/restablecer-contrasena', datos),
  // Verificación en dos pasos: el código llega al correo.
  verificarInicioSesion: (desafio, codigo) => api.crear('/iniciar-sesion/verificar', { desafio, codigo, dispositivo: 'web' }),
  reenviarCodigo: (desafio, proposito = 'inicio_sesion') => api.crear('/codigo-verificacion/reenviar', { desafio, proposito }),
  // Recuperación con el número de celular: el código llega por SMS.
  recuperarConTelefono: (telefono) => api.crear('/recuperar-contrasena/telefono', { telefono }),
  restablecerConTelefono: (datos) => api.crear('/restablecer-contrasena/telefono', datos),
  // Opciones públicas de acceso: si hay operador de SMS para recuperar con el celular.
  opcionesAcceso: () => api.obtener('/publico/acceso'),
  actualizarPerfil: (datos) => api.actualizar('/perfil', datos),
  cambiarDobleFactor: (activo, password) => api.reemplazar('/perfil/doble-factor', { activo, password }),
  olvidarDispositivos: () => api.eliminar('/perfil/dispositivos-confianza'),
  // Términos y autorización de tratamiento de datos (Ley 1581 de 2012): la primera vez y con cada versión nueva.
  aceptarPoliticas: () => api.crear('/perfil/politicas', { acepto: true }),
};

// Soporte técnico, PQR y solicitudes de datos personales.
export const soporte = {
  enviarPublico: (datos) => api.crear('/publico/soporte', datos),
  enviar: (datos) => api.crear('/soporte', datos),
  mias: (filtros) => api.obtener('/soporte/mias', filtros),
  listar: (filtros) => api.obtener('/soporte', filtros),
  responder: (id, datos) => api.actualizar(`/soporte/${id}`, datos),
};

export const resumen = {
  obtener: () => api.obtener('/resumen'),
};

// RF-002 Roles y permisos
export const roles = {
  listar: () => api.obtener('/roles'),
  obtener: (id) => api.obtener(`/roles/${id}`),
  crear: (datos) => api.crear('/roles', datos),
  actualizar: (id, datos) => api.actualizar(`/roles/${id}`, datos),
  sincronizarPermisos: (id, permisos) => api.reemplazar(`/roles/${id}/permisos`, { permisos }),
  permisos: () => api.obtener('/permisos'),
  // Solo el administrador: correo de la cuenta principal de cada rol y, al pedirla, su contraseña.
  credenciales: () => api.obtener('/roles/credenciales'),
  credencial: (id, password) => api.crear(`/roles/${id}/credencial`, { password }),
};

// RF-003 Usuarios
export const usuarios = {
  listar: (filtros) => api.obtener('/usuarios', filtros),
  obtener: (id) => api.obtener(`/usuarios/${id}`),
  crear: (datos) => api.crear('/usuarios', datos),
  actualizar: (id, datos) => api.actualizar(`/usuarios/${id}`, datos),
  alternarEstado: (id) => api.actualizar(`/usuarios/${id}/alternar-estado`),
  eliminar: (id) => api.eliminar(`/usuarios/${id}`),
};

// RF-004 Auditoría
export const auditoria = {
  listar: (filtros) => api.obtener('/registros-auditoria', filtros),
  modulos: () => api.obtener('/registros-auditoria/modulos'),
  // Mantenimientos en proceso y la última ubicación de cada técnico (mapa).
  enVivo: () => api.obtener('/auditoria/en-vivo'),
};

// RF-005 Clientes
export const clientes = {
  listar: (filtros) => api.obtener('/clientes', filtros),
  obtener: (id) => api.obtener(`/clientes/${id}`),
  crear: (datos) => api.crear('/clientes', datos),
  actualizar: (id, datos) => api.actualizar(`/clientes/${id}`, datos),
  eliminar: (id) => api.eliminar(`/clientes/${id}`),
  alternarEstado: (id) => api.actualizar(`/clientes/${id}/alternar-estado`),
  agregarContacto: (id, datos) => api.crear(`/clientes/${id}/contactos`, datos),
  // Tipos de edificio que tiene el cliente, con sus edificios y ascensores.
  estructura: (id) => api.obtener(`/clientes/${id}/estructura`),
};

// RF-006 Edificios
export const edificios = {
  listar: (filtros) => api.obtener('/edificios', filtros),
  obtener: (id) => api.obtener(`/edificios/${id}`),
  crear: (datos) => api.crear('/edificios', datos),
  actualizar: (id, datos) => api.actualizar(`/edificios/${id}`, datos),
  eliminar: (id) => api.eliminar(`/edificios/${id}`),
  alternarEstado: (id) => api.actualizar(`/edificios/${id}/alternar-estado`),
};

// Conjuntos, instituciones y residencias: agrupan los edificios de un cliente.
export const conjuntos = {
  listar: (filtros) => api.obtener('/conjuntos', filtros),
  obtener: (id) => api.obtener(`/conjuntos/${id}`),
  crear: (datos) => api.crear('/conjuntos', datos),
  actualizar: (id, datos) => api.actualizar(`/conjuntos/${id}`, datos),
  eliminar: (id) => api.eliminar(`/conjuntos/${id}`),
  alternarEstado: (id) => api.actualizar(`/conjuntos/${id}/alternar-estado`),
};

export const ubicaciones = {
  listar: () => api.obtener('/ubicaciones'),
};

// RF-007, RF-008 y RF-009 Equipos, ascensores e historial
export const equipos = {
  listar: (filtros) => api.obtener('/equipos', filtros),
  obtener: (id) => api.obtener(`/equipos/${id}`),
  crear: (datos) => api.crear('/equipos', datos),
  actualizar: (id, datos) => api.actualizar(`/equipos/${id}`, datos),
  eliminar: (id) => api.eliminar(`/equipos/${id}`),
  alternarEstado: (id) => api.actualizar(`/equipos/${id}/alternar-estado`),
  historial: (id) => api.obtener(`/equipos/${id}/historial`),
  agregarHistorial: (id, datos) => api.crear(`/equipos/${id}/historial`, datos),
};

// Notificaciones del usuario (avisos de mantenimiento y alertas de contratos)
export const notificaciones = {
  listar: (filtros) => api.obtener('/notificaciones', filtros),
  marcarLeida: (id) => api.actualizar(`/notificaciones/${id}/leer`),
  marcarTodas: () => api.actualizar('/notificaciones/leer-todas'),
};

// Configuración del sistema y periodicidades (RF-011)
export const configuracion = {
  obtener: () => api.obtener('/configuracion'),
  actualizar: (datos) => api.reemplazar('/configuracion', datos),
  periodicidades: () => api.obtener('/periodicidades'),
};

// Catálogos editables: especialidades de los técnicos y tipos de ascensor.
export const catalogos = {
  obtener: () => api.obtener('/catalogos'),
  tiposAscensor: () => api.obtener('/tipos-ascensor'),
  agregar: (catalogo, nombre) => api.crear(`/catalogos/${catalogo}`, { nombre }),
  actualizar: (catalogo, id, datos) => api.actualizar(`/catalogos/${catalogo}/${id}`, datos),
  eliminar: (catalogo, id) => api.eliminar(`/catalogos/${catalogo}/${id}`),
};

// RF-010, RF-012 y RF-015 Planes, precios por periodicidad e historial de precios
export const planes = {
  listar: (filtros) => api.obtener('/planes', filtros),
  obtener: (id) => api.obtener(`/planes/${id}`),
  crear: (datos) => api.crear('/planes', datos),
  actualizar: (id, datos) => api.actualizar(`/planes/${id}`, datos),
  eliminar: (id) => api.eliminar(`/planes/${id}`),
  alternarEstado: (id) => api.actualizar(`/planes/${id}/alternar-estado`),
  actualizarPrecios: (id, datos) => api.reemplazar(`/planes/${id}/precios`, datos),
  historialPrecios: (id, filtros) => api.obtener(`/planes/${id}/historial-precios`, filtros),
};

// RF-013 a RF-016 Asignación de planes a los ascensores
export const asignaciones = {
  listar: (filtros) => api.obtener('/asignaciones', filtros),
  obtener: (id) => api.obtener(`/asignaciones/${id}`),
  crear: (datos) => api.crear('/asignaciones', datos),
  cambiarPlan: (id, datos) => api.actualizar(`/asignaciones/${id}/plan`, datos),
  cambiarPrecio: (id, datos) => api.actualizar(`/asignaciones/${id}/precio`, datos),
  cambiarVigencia: (id, datos) => api.actualizar(`/asignaciones/${id}/vigencia`, datos),
  finalizar: (id, motivo) => api.actualizar(`/asignaciones/${id}/finalizar`, { motivo }),
};

// RF-017 y RF-018 Calendario de mantenimientos preventivos
export const mantenimientos = {
  listar: (filtros) => api.obtener('/mantenimientos', filtros),
  obtener: (id) => api.obtener(`/mantenimientos/${id}`),
  reprogramar: (id, datos) => api.actualizar(`/mantenimientos/${id}/reprogramar`, datos),
  cancelar: (id, motivo) => api.actualizar(`/mantenimientos/${id}/cancelar`, { motivo }),
  ejecutar: (id, datos) => api.actualizar(`/mantenimientos/${id}/ejecutar`, datos),
  // Visita adicional en el día elegido en el calendario.
  crear: (datos) => api.crear('/mantenimientos', datos),
};

// RF-019 a RF-021 Contratos y renovaciones
export const contratos = {
  listar: (filtros) => api.obtener('/contratos', filtros),
  obtener: (id) => api.obtener(`/contratos/${id}`),
  crear: (datos) => api.crear('/contratos', datos),
  actualizar: (id, datos) => api.actualizar(`/contratos/${id}`, datos),
  registrarSeguimiento: (id, datos) => api.crear(`/contratos/${id}/seguimientos`, datos),
  renovar: (id, datos) => api.crear(`/contratos/${id}/renovar`, datos),
  cancelar: (id, motivo) => api.actualizar(`/contratos/${id}/cancelar`, { motivo }),
  pdf: (id, numero) => descargarArchivo(`/contratos/${id}/pdf`, `SIGMA_Contrato_${numero}.pdf`),
};

// Panel de operación y búsqueda global (Ctrl+K)
export const panel = {
  obtener: () => api.obtener('/panel'),
};

export const busqueda = {
  buscar: (texto) => api.obtener('/buscar', { q: texto }),
};

// Fotos del ascensor (máximo 3)
export const fotosEquipo = {
  listar: (equipoId) => api.obtener(`/equipos/${equipoId}/fotos`),
  subir: (equipoId, archivos) => {
    const formulario = new FormData();
    archivos.forEach((archivo) => formulario.append('fotos[]', archivo));
    return api.crear(`/equipos/${equipoId}/fotos`, formulario);
  },
  eliminar: (equipoId, fotoId) => api.eliminar(`/equipos/${equipoId}/fotos/${fotoId}`),
};

// Festivos de Colombia (para marcar el calendario)
export const festivos = {
  listar: (anio) => api.obtener('/festivos', { anio }),
};

// RF-022 Técnicos, especialidades y disponibilidad
export const tecnicos = {
  listar: (filtros) => api.obtener('/tecnicos', filtros),
  obtener: (usuarioId) => api.obtener(`/tecnicos/${usuarioId}`),
  crear: (datos) => api.crear('/tecnicos', datos),
  guardarPerfil: (usuarioId, datos) => api.reemplazar(`/tecnicos/${usuarioId}/perfil`, datos),
  cambiarEstado: (usuarioId, activo) => api.actualizar(`/tecnicos/${usuarioId}/estado`, { activo }),
  disponibilidad: (consulta) => api.obtener('/tecnicos/disponibilidad', consulta),
  especialidades: () => api.obtener('/especialidades'),
};

// RF-023 a RF-029 Agenda y órdenes de trabajo
export const ordenes = {
  listar: (filtros) => api.obtener('/ordenes', filtros),
  agenda: (filtros) => api.obtener('/ordenes/agenda', filtros),
  obtener: (id) => api.obtener(`/ordenes/${id}`),
  crear: (datos) => api.crear('/ordenes', datos),
  asignar: (id, tecnicosIds) => api.reemplazar(`/ordenes/${id}/tecnicos`, { tecnicos: tecnicosIds }),
  reprogramar: (id, datos) => api.actualizar(`/ordenes/${id}/reprogramar`, datos),
  cambiarPrioridad: (id, datos) => api.actualizar(`/ordenes/${id}/prioridad`, datos),
  cambiarEstado: (id, datos) => api.actualizar(`/ordenes/${id}/estado`, datos),
  enviarUbicacion: (id, datos) => api.crear(`/ordenes/${id}/ubicacion`, datos),
  cancelar: (id, motivo) => api.actualizar(`/ordenes/${id}/cancelar`, { motivo }),
  // Cierre administrativo de una orden que quedó abierta (administrador y coordinador).
  cerrar: (id, motivo) => api.actualizar(`/ordenes/${id}/cerrar`, { motivo }),
};

// Fase 4 (RF-030 a RF-039): planilla, fotos, firmas, correctivo derivado e informe PDF
// Planilla de asistencia técnica: plantilla editable (administrador) y planillas de cada visita.
export const plantillaPlanilla = {
  // todas=1: también las secciones desactivadas (solo la configuración, para poder activarlas).
  obtener: () => api.obtener('/planilla/plantilla', { todas: 1 }),
  crearSeccion: (nombre) => api.crear('/planilla/secciones', { nombre }),
  actualizarSeccion: (id, datos) => api.actualizar(`/planilla/secciones/${id}`, datos),
  eliminarSeccion: (id) => api.eliminar(`/planilla/secciones/${id}`),
  crearItem: (datos) => api.crear('/planilla/items', datos),
  actualizarItem: (id, datos) => api.actualizar(`/planilla/items/${id}`, datos),
  eliminarItem: (id) => api.eliminar(`/planilla/items/${id}`),
  restablecer: () => api.crear('/planilla/restablecer', {}),
};

export const visitasTecnicas = {
  listar: (equipoId) => api.obtener(`/equipos/${equipoId}/visitas`),
  pdf: (visita) => descargarArchivo(visita.ruta_pdf, `Planilla-${visita.numero}.pdf`),
};

// Asistente con IA: el del panel (según el rol) y el de la página pública.
export const asistente = {
  // Con foto (cámara o galería) se envía como formulario multipart.
  panel: (mensaje, sesion, imagen) => {
    if (!imagen) return api.crear('/asistente', { mensaje, sesion });
    const formulario = new FormData();
    if (mensaje) formulario.append('mensaje', mensaje);
    formulario.append('sesion', sesion);
    formulario.append('imagen', imagen, imagen.name || 'foto.jpg');
    return api.crear('/asistente', formulario);
  },
  publico: (mensaje, sesion) => api.crear('/publico/asistente', { mensaje, sesion }),
  descargar: (ruta, nombre) => descargarArchivo(ruta, nombre),
};

export const planilla = {
  catalogo: () => api.obtener('/checklist/items'),
  obtener: (ordenId) => api.obtener(`/ordenes/${ordenId}/planilla`),
  guardar: (ordenId, datos) => api.reemplazar(`/ordenes/${ordenId}/planilla`, datos),
  subirFoto: (ordenId, archivo, itemId, descripcion) => {
    const formulario = new FormData();
    formulario.append('foto', archivo);
    if (itemId) formulario.append('item_id', itemId);
    if (descripcion) formulario.append('descripcion', descripcion);
    return api.crear(`/ordenes/${ordenId}/planilla/fotos`, formulario);
  },
  eliminarFoto: (ordenId, fotoId) => api.eliminar(`/ordenes/${ordenId}/planilla/fotos/${fotoId}`),
  crearCorrectivo: (ordenId, resultadoId, datos = {}) => api.crear(`/ordenes/${ordenId}/planilla/resultados/${resultadoId}/correctivo`, datos),
  firmar: (ordenId, datos) => api.crear(`/ordenes/${ordenId}/firmas`, datos),
  informes: (ordenId) => api.obtener(`/ordenes/${ordenId}/informes`),
  nuevaVersion: (ordenId, motivo) => api.crear(`/ordenes/${ordenId}/informes`, { motivo }),
};

// Plantilla, exportación e importación en Excel (vista previa y confirmación)
export const excel = {
  // Con módulo, solo trae sus hojas (Ascensores, Técnicos, Inventario…); sin módulo, la plantilla completa.
  plantilla: (modulo) => descargarArchivo(`/excel/plantilla${modulo ? `?modulo=${modulo}` : ''}`, 'SIGMA_Plantilla_Datos.xlsx'),
  // Exporta solo lo que muestra la tabla: se envían sus filtros (tipo de edificio, estado, búsqueda…).
  exportar: (modulo, filtros = {}) => {
    const consulta = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v !== '' && v !== null && v !== undefined)).toString();
    return descargarArchivo(`/excel/exportar/${modulo}${consulta ? `?${consulta}` : ''}`, `SIGMA_${modulo}.xlsx`);
  },
  previsualizar: (archivo) => {
    const formulario = new FormData();
    formulario.append('archivo', archivo);
    return api.crear('/excel/importaciones', formulario);
  },
  confirmar: (id) => api.crear(`/excel/importaciones/${id}/confirmar`),
  errores: (id) => descargarArchivo(`/excel/importaciones/${id}/errores`, 'errores.xlsx'),
};

// Cartera mínima: facturas, pagos y saldo por antigüedad
// RF-040 a RF-043: inventario de repuestos y repuestos usados en las órdenes.
export const inventario = {
  listar: (filtros) => api.obtener('/repuestos', filtros),
  ver: (id) => api.obtener(`/repuestos/${id}`),
  crear: (datos) => api.crear('/repuestos', datos),
  actualizar: (id, datos) => api.reemplazar(`/repuestos/${id}`, datos),
  alternarEstado: (id) => api.actualizar(`/repuestos/${id}/alternar-estado`),
  eliminar: (id) => api.eliminar(`/repuestos/${id}`),
  movimientos: (id, filtros) => api.obtener(`/repuestos/${id}/movimientos`, filtros),
  registrarMovimiento: (id, datos) => api.crear(`/repuestos/${id}/movimientos`, datos),
  deOrden: (ordenId) => api.obtener(`/ordenes/${ordenId}/repuestos`),
  agregarAOrden: (ordenId, datos) => api.crear(`/ordenes/${ordenId}/repuestos`, datos),
  quitarDeOrden: (ordenId, registroId) => api.eliminar(`/ordenes/${ordenId}/repuestos/${registroId}`),
};

export const cartera = {
  resumen: () => api.obtener('/cartera/resumen'),
  facturas: (filtros) => api.obtener('/facturas', filtros),
  factura: (id) => api.obtener(`/facturas/${id}`),
  crearFactura: (datos) => api.crear('/facturas', datos),
  registrarPago: (datos) => api.crear('/pagos', datos),
  // Pago en línea por PSE (Wompi): se abre el checkout y al volver se confirma la transacción.
  pseConfiguracion: () => api.obtener('/pagos-en-linea/configuracion'),
  pagarConPse: (facturaId, monto) => api.crear(`/facturas/${facturaId}/pago-en-linea`, monto ? { monto } : {}),
  confirmarPse: (transaccionId) => api.crear('/pagos-en-linea/confirmar', { transaccion_id: transaccionId }),
  pagosEnLinea: () => api.obtener('/pagos-en-linea'),
  pagoEnLinea: (referencia) => api.obtener(`/pagos-en-linea/${encodeURIComponent(referencia)}`),
  // Pasarela de prueba (sin llaves de Wompi): el usuario elige qué responde el banco.
  simularPago: (referencia, datos) => api.crear(`/pagos-en-linea/${encodeURIComponent(referencia)}/simular`, datos),
};

// Servicio comercial: certificación anual, emergencias 24/7, cotizaciones, indicadores y documentos.
function conArchivo(datos) {
  const formulario = new FormData();
  Object.entries(datos).forEach(([clave, valor]) => {
    if (valor !== null && valor !== undefined && valor !== '') formulario.append(clave, valor);
  });
  return formulario;
}

export const servicio = {
  certificaciones: (filtros) => api.obtener('/certificaciones', filtros),
  certificacionesEquipo: (equipoId) => api.obtener(`/equipos/${equipoId}/certificaciones`),
  registrarCertificacion: (equipoId, datos) => api.crear(`/equipos/${equipoId}/certificaciones`, conArchivo(datos)),
  adjuntarCertificado: (id, archivo) => api.crear(`/certificaciones/${id}/archivo`, conArchivo({ archivo })),
  descargarCertificado: (c) => descargarArchivo(`/certificaciones/${c.id}/archivo`, c.archivo_nombre || 'certificado.pdf'),
  descargarDocumento: (documento) => descargarArchivo(documento.enlace, `${documento.titulo}.pdf`),
  qr: (equipoId) => api.obtener(`/equipos/${equipoId}/qr`),
  documentos: (equipoId) => api.obtener(`/equipos/${equipoId}/documentos`),
  emergencias: (filtros) => api.obtener('/emergencias', filtros),
  emergencia: (id) => api.obtener(`/emergencias/${id}`),
  reportarEmergencia: (datos) => api.crear('/emergencias', datos),
  cambiarEstadoEmergencia: (id, datos) => api.crear(`/emergencias/${id}/estado`, datos),
  ordenDesdeEmergencia: (id, datos = {}) => api.crear(`/emergencias/${id}/orden`, datos),
  cotizaciones: (filtros) => api.obtener('/cotizaciones', filtros),
  cotizacion: (id) => api.obtener(`/cotizaciones/${id}`),
  crearCotizacion: (datos) => api.crear('/cotizaciones', datos),
  responderCotizacion: (id, datos) => api.crear(`/cotizaciones/${id}/respuesta`, datos),
  ordenDesdeCotizacion: (id, datos = {}) => api.crear(`/cotizaciones/${id}/orden`, datos),
  facturarCotizacion: (id, datos) => api.crear(`/cotizaciones/${id}/factura`, datos),
  indicadores: (filtros) => api.obtener('/indicadores/servicio', filtros),
  // Analítica avanzada calculada por el microservicio en Python.
  analiticaResumen: (filtros) => api.obtener('/analitica/resumen', filtros),
  analiticaPredicciones: (filtros) => api.obtener('/analitica/predicciones', filtros),
  indicadoresPdf: (filtros = {}) => {
    const consulta = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v !== '' && v != null)).toString();
    return descargarArchivo(`/indicadores/servicio/pdf${consulta ? `?${consulta}` : ''}`, 'SIGMA_Indicadores.pdf');
  },
};

// Reporte de fallas por el QR de la cabina (sin sesión).
export const publico = {
  ascensor: (codigo) => api.obtener(`/publico/ascensores/${codigo}`),
  reportar: (codigo, datos) => api.crear(`/publico/ascensores/${codigo}/reportes`, datos),
  // Técnico con sesión que escanea el QR.
  tecnico: (codigo) => api.obtener(`/qr/${codigo}`),
  iniciarMantenimiento: (codigo) => api.crear(`/qr/${codigo}/mantenimiento`),
};
