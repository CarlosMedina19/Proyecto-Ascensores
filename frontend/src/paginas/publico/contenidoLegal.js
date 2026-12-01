// Documentos legales de SIGMA (Colombia): términos, privacidad, tratamiento de datos (Ley 1581 de 2012 y
// Decreto 1377 de 2013, compilado en el Decreto 1074 de 2015), cookies, aviso de privacidad, autorización,
// derechos del consumidor (Ley 1480 de 2011) y solicitudes sobre datos personales.
// Se muestran en /legal/:documento. Al cambiar la política de datos o los términos, suba también
// SIGMA_POLITICAS_VERSION en el backend para que cada usuario los vuelva a aceptar.
import { CONTACTO } from './contenidoLanding';

export const ACTUALIZADO = '1 de diciembre de 2026';

export const RESPONSABLE = {
  nombre: 'SIGMA — Sistema Integral de Gestión y Mantenimiento de Ascensores',
  domicilio: 'Colombia',
  correo: CONTACTO.correo,
  whatsapp: '+57 300 000 0000',
  sitio: 'https://sigma.proyectoscampus.top',
};

const contacto = `correo ${RESPONSABLE.correo}, WhatsApp ${RESPONSABLE.whatsapp} o el formulario de Soporte técnico del sitio (${RESPONSABLE.sitio}/soporte)`;

export const DOCUMENTOS = [
  {
    slug: 'terminos',
    titulo: 'Términos y condiciones',
    resumen: 'Las reglas para usar SIGMA: qué ofrecemos, qué se compromete a hacer cada usuario y cómo se maneja la información.',
    secciones: [
      {
        titulo: '1. Qué es SIGMA',
        texto: [
          'SIGMA es un software alquilable para la gestión del mantenimiento preventivo y correctivo de ascensores. Incluye el panel web, la app móvil para técnicos y clientes, el código QR de cada ascensor, informes en PDF, emergencias 24/7, cotizaciones, inventario, cartera, certificación anual e indicadores.',
          'Al crear una cuenta, iniciar sesión o usar el sitio, usted acepta estos términos. Si no está de acuerdo, no use el servicio.',
        ],
      },
      {
        titulo: '2. Cuentas y seguridad',
        lista: [
          'Cada cuenta es personal. Usted cuida su contraseña y no la comparte; avísenos de inmediato si sospecha un uso no autorizado.',
          'El rol de cada usuario (administrador, coordinador, técnico, cliente, contador o supervisor) define qué puede ver y hacer.',
          'Por seguridad, la sesión se cierra tras 10 minutos sin actividad, la cuenta se bloquea 15 minutos después de 5 intentos fallidos y el administrador puede usar la verificación en dos pasos.',
          'Las acciones importantes quedan en la auditoría del sistema.',
        ],
      },
      {
        titulo: '3. Uso permitido',
        texto: ['Usted se compromete a usar SIGMA solo para la gestión de mantenimiento de ascensores y a no:'],
        lista: [
          'cargar información falsa, de terceros sin autorización o contenido ilegal;',
          'intentar acceder a información de otros clientes o saltarse los permisos de su rol;',
          'atacar, sobrecargar o copiar el sistema, ni usar programas automáticos no autorizados;',
          'usar el asistente de inteligencia artificial para fines distintos al proyecto.',
        ],
      },
      {
        titulo: '4. Información de cada cliente',
        texto: [
          'La información que cada empresa carga (clientes, edificios, ascensores, órdenes, planillas, fotos, firmas, facturas) es suya. SIGMA la trata solo para prestar el servicio, actuando como encargado del tratamiento de esos datos por cuenta de la empresa cliente, que es la responsable frente a sus propios titulares.',
          'Al terminar el contrato, la empresa puede pedir una copia de su información (Excel y PDF) y su eliminación, salvo lo que la ley obligue a conservar.',
        ],
      },
      {
        titulo: '5. Alquiler, pagos y suspensión',
        lista: [
          'SIGMA se alquila con un plan que incluye todas las funciones; el valor depende del tiempo de alquiler y del número de ascensores y se acuerda en la cotización y el contrato.',
          'Las facturas se pagan en las fechas acordadas. El pago en línea usa una pasarela de pagos (PSE); mientras el proyecto no tenga cuenta de pasarela activa, el pago en línea es de prueba y no mueve dinero.',
          'Si una factura vence sin pago, podemos avisar y, después de un plazo razonable, suspender el acceso hasta que se ponga al día. La información no se borra por la suspensión.',
        ],
      },
      {
        titulo: '6. Disponibilidad y respaldos',
        texto: [
          'Trabajamos para que SIGMA esté disponible todos los días, con copias de seguridad diarias y monitoreo cada 15 minutos. Puede haber interrupciones por mantenimiento, fallas de proveedores o de internet; las avisaremos cuando sea posible.',
          'La app guarda en el celular lo que el técnico registra sin conexión y lo envía al volver internet.',
        ],
      },
      {
        titulo: '7. Límites de responsabilidad',
        lista: [
          'SIGMA es una herramienta de gestión: no reemplaza la responsabilidad técnica de la empresa de mantenimiento ni las normas aplicables a los ascensores (por ejemplo, la NTC 5926-1 y la certificación anual).',
          'El reporte de emergencias por el código QR avisa al equipo de mantenimiento, pero no reemplaza a las líneas de emergencia. Ante un riesgo para la vida llame al 123.',
          'Las respuestas del asistente de inteligencia artificial son orientativas y pueden equivocarse; verifique la información importante en el panel.',
          'No respondemos por daños causados por el mal uso de las cuentas, por información cargada incorrectamente ni por fallas de servicios de terceros fuera de nuestro control.',
        ],
      },
      {
        titulo: '8. Propiedad intelectual',
        texto: [
          'El software, el diseño, la marca y los contenidos de SIGMA están protegidos. El alquiler da un derecho de uso temporal, personal e intransferible; no transfiere la propiedad del software.',
        ],
      },
      {
        titulo: '9. Cambios, ley aplicable y contacto',
        texto: [
          'Podemos actualizar estos términos. Si el cambio es importante, se lo pediremos aceptar de nuevo al iniciar sesión.',
          'Estos términos se rigen por las leyes de Colombia, incluidas la Ley 527 de 1999 (comercio electrónico), la Ley 1480 de 2011 (protección al consumidor) y la Ley 1581 de 2012 (protección de datos personales).',
          `Para preguntas o reclamos escríbanos por ${contacto}.`,
        ],
      },
    ],
  },
  {
    slug: 'privacidad',
    titulo: 'Política de privacidad',
    resumen: 'En palabras sencillas: qué datos tenemos, para qué los usamos, con quién los compartimos y cómo los cuidamos.',
    secciones: [
      {
        titulo: 'Qué datos tenemos',
        lista: [
          'De los usuarios: nombre, correo, teléfono, rol, empresa, fecha del último acceso y registros de auditoría.',
          'De los técnicos: documento, especialidad, horario y, solo mientras una orden está en proceso, su ubicación para el mapa de seguimiento.',
          'De la operación: edificios, ascensores, órdenes, planillas, fotos de los equipos, firmas de quienes reciben el servicio, cotizaciones, facturas y pagos.',
          'De quien reporta una emergencia por el QR o escribe a soporte: nombre, teléfono, correo y lo que nos cuente.',
          'Del navegador: datos técnicos necesarios para mantener la sesión y sus preferencias (ver la Política de cookies).',
        ],
      },
      {
        titulo: 'Para qué los usamos',
        lista: [
          'Prestar el servicio: programar mantenimientos, asignar técnicos, atender emergencias, generar informes y facturas.',
          'Avisar por notificaciones y correo lo que le corresponde a cada usuario.',
          'Proteger las cuentas, llevar la auditoría y prevenir fraudes.',
          'Responder solicitudes de soporte y de datos personales.',
          'Calcular indicadores agregados del servicio. No vendemos datos ni los usamos para publicidad.',
        ],
      },
      {
        titulo: 'Con quién los compartimos',
        texto: ['Solo con proveedores que nos ayudan a prestar el servicio, bajo acuerdos de confidencialidad, y con autoridades cuando la ley lo exija:'],
        lista: [
          'proveedores de servidores y de almacenamiento de archivos en la nube, que pueden estar fuera de Colombia;',
          'el servicio de correo electrónico para enviar avisos y códigos;',
          'el proveedor de inteligencia artificial del asistente (DeepSeek, a través de la plataforma n8n). El asistente recibe sus preguntas y los datos que su rol puede consultar; no escriba en el chat datos sensibles;',
          'la pasarela de pagos, cuando el pago en línea esté activo.',
        ],
      },
      {
        titulo: 'Cómo los cuidamos',
        lista: [
          'Conexión cifrada (HTTPS) en el sitio, la app y el WebSocket de las notificaciones.',
          'Contraseñas protegidas con cifrado, permisos por rol y aislamiento entre clientes.',
          'Copias de seguridad diarias fuera del servidor y monitoreo permanente.',
          'Los datos se conservan mientras dure la relación y el tiempo que exija la ley (por ejemplo, la información contable y las facturas).',
        ],
      },
      {
        titulo: 'Sus derechos',
        texto: [
          'Puede conocer, actualizar, corregir y pedir que eliminemos sus datos, revocar la autorización y pedir prueba de ella. Hágalo desde «Solicitud de eliminación de datos» o escribiéndonos. Los detalles están en la Política de tratamiento de datos.',
        ],
        enlaces: [
          { texto: 'Política de tratamiento de datos', ruta: '/legal/tratamiento-datos' },
          { texto: 'Solicitud de eliminación de datos', ruta: '/legal/eliminacion-datos' },
        ],
      },
    ],
  },
  {
    slug: 'tratamiento-datos',
    titulo: 'Política de tratamiento de datos personales',
    resumen: 'Política exigida por la Ley 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015).',
    secciones: [
      {
        titulo: '1. Responsable del tratamiento',
        texto: [`${RESPONSABLE.nombre}, con domicilio en ${RESPONSABLE.domicilio}. Contacto: ${contacto}.`],
      },
      {
        titulo: '2. Definiciones',
        lista: [
          'Titular: la persona dueña de los datos.',
          'Tratamiento: cualquier operación con los datos (recoger, guardar, usar, circular o eliminar).',
          'Responsable: quien decide sobre el tratamiento. Encargado: quien trata los datos por cuenta del responsable.',
          'Dato sensible: el que afecta la intimidad o puede generar discriminación (salud, biometría, origen, creencias, entre otros). SIGMA no pide datos sensibles.',
        ],
      },
      {
        titulo: '3. Tratamiento y finalidades',
        texto: ['Recogemos, almacenamos, usamos y, cuando hace falta, transmitimos los datos para:'],
        lista: [
          'crear y administrar las cuentas de usuario y sus permisos;',
          'programar, ejecutar y documentar los mantenimientos (órdenes, planillas, fotos, firmas e informes);',
          'atender emergencias, incluidas las reportadas por el código QR de la cabina;',
          'ubicar al técnico solo mientras tiene una orden en proceso, para la seguridad y la trazabilidad del servicio;',
          'enviar notificaciones, correos y códigos de verificación;',
          'facturar, registrar pagos y gestionar la cartera;',
          'responder soporte, peticiones, quejas, reclamos y solicitudes de datos;',
          'cumplir obligaciones legales y atender requerimientos de autoridades;',
          'elaborar indicadores agregados del servicio.',
        ],
      },
      {
        titulo: '4. Datos de los clientes de nuestros clientes',
        texto: [
          'Cuando una empresa de mantenimiento o una administración carga en SIGMA datos de sus propios clientes, residentes o contactos, esa empresa es la responsable de haber obtenido la autorización. SIGMA actúa como encargado y trata esos datos solo para prestar el servicio.',
        ],
      },
      {
        titulo: '5. Derechos del titular (Ley 1581, art. 8)',
        lista: [
          'Conocer, actualizar y rectificar sus datos.',
          'Pedir prueba de la autorización otorgada.',
          'Ser informado del uso que se ha dado a sus datos.',
          'Presentar quejas ante la Superintendencia de Industria y Comercio (SIC), después de agotar el trámite con nosotros.',
          'Revocar la autorización y pedir la eliminación de sus datos cuando no exista un deber legal o contractual de conservarlos.',
          'Acceder gratis a sus datos.',
        ],
      },
      {
        titulo: '6. Cómo ejercer sus derechos',
        lista: [
          'Use el formulario «Solicitud de eliminación de datos» (sirve también para consultas, actualizaciones y revocatorias) o escríbanos por los canales de contacto. Indique su nombre, documento, qué pide y cómo responderle.',
          'Consultas: respondemos en máximo 10 días hábiles; si no es posible, le avisamos el motivo y respondemos en máximo 5 días hábiles más (art. 14).',
          'Reclamos (corrección, actualización, eliminación o revocatoria): respondemos en máximo 15 días hábiles, prorrogables 8 días hábiles más avisándole el motivo (art. 15). Si el reclamo está incompleto, le pediremos completarlo dentro de los 5 días siguientes.',
          'Cada solicitud recibe un número de seguimiento y su fecha límite de respuesta.',
        ],
        enlaces: [{ texto: 'Ir al formulario', ruta: '/legal/eliminacion-datos' }],
      },
      {
        titulo: '7. Área responsable',
        texto: [`El equipo de Soporte de SIGMA atiende las consultas y reclamos: ${contacto}.`],
      },
      {
        titulo: '8. Seguridad, transmisión y conservación',
        texto: [
          'Aplicamos medidas técnicas y administrativas para evitar el acceso no autorizado, la pérdida o la alteración de los datos (cifrado en tránsito, permisos por rol, auditoría, respaldos diarios). Los proveedores de nube, correo e inteligencia artificial actúan como encargados y pueden estar fuera de Colombia; solo reciben lo necesario para prestar el servicio.',
          'Conservamos los datos mientras dure la relación y el tiempo necesario para cumplir obligaciones legales, contables y contractuales.',
        ],
      },
      {
        titulo: '9. Vigencia',
        texto: [`Esta política rige desde el ${ACTUALIZADO}. Los cambios importantes se publicarán en este sitio y se pedirán aceptar de nuevo al iniciar sesión.`],
      },
    ],
  },
  {
    slug: 'cookies',
    titulo: 'Política de cookies',
    resumen: 'SIGMA no usa cookies de publicidad ni de rastreo. Solo guarda en su navegador lo necesario para funcionar.',
    secciones: [
      {
        titulo: 'Qué guardamos en su navegador',
        texto: ['SIGMA usa el almacenamiento local del navegador (una tecnología parecida a las cookies) solo para funcionar:'],
        lista: [
          'Sesión: el token de acceso y los minutos de inactividad (se borran al cerrar el navegador o la sesión).',
          'Preferencias: tema claro u oscuro, menú contraído, modo demostración y el recorrido guiado ya visto.',
          'Seguridad: si este dispositivo ya pasó la verificación en dos pasos.',
          'Este aviso: que usted ya leyó la información sobre cookies.',
        ],
      },
      {
        titulo: 'Qué no hacemos',
        lista: ['No usamos cookies de publicidad.', 'No usamos herramientas de analítica de terceros ni redes de anuncios.', 'No vendemos ni compartimos esta información.'],
      },
      {
        titulo: 'Servicios de terceros',
        texto: [
          'Las fuentes tipográficas se cargan desde Google Fonts, que recibe la dirección IP del navegador para entregarlas. Los enlaces a WhatsApp, correo o redes sociales abren servicios de terceros con sus propias políticas.',
        ],
      },
      {
        titulo: 'Cómo controlarlas',
        texto: [
          'Puede borrar el almacenamiento del sitio desde la configuración de su navegador. Si lo hace, tendrá que iniciar sesión de nuevo y sus preferencias volverán a los valores iniciales. Como solo usamos almacenamiento necesario para el funcionamiento, no pedimos un consentimiento aparte.',
        ],
      },
    ],
  },
  {
    slug: 'aviso-privacidad',
    titulo: 'Aviso de privacidad',
    resumen: 'Aviso corto del Decreto 1377 de 2013 (artículos 14 y 15, compilado en el Decreto 1074 de 2015).',
    secciones: [
      {
        titulo: 'Responsable',
        texto: [`${RESPONSABLE.nombre}. Contacto: ${contacto}.`],
      },
      {
        titulo: 'Tratamiento y finalidades',
        texto: [
          'Sus datos personales se recogen, almacenan, usan y, cuando hace falta, se transmiten a proveedores encargados, para prestar el servicio de gestión de mantenimiento de ascensores, atender emergencias, enviar notificaciones, facturar, dar soporte y cumplir la ley.',
          'SIGMA no pide datos sensibles. Si alguna vez se le pregunta por uno, responder es opcional.',
        ],
      },
      {
        titulo: 'Sus derechos',
        texto: [
          'Conocer, actualizar, rectificar y suprimir sus datos, revocar la autorización, pedir prueba de ella, ser informado del uso de sus datos y presentar quejas ante la Superintendencia de Industria y Comercio.',
        ],
      },
      {
        titulo: 'Dónde consultar la política',
        texto: ['La Política de tratamiento de datos completa está publicada en este sitio.'],
        enlaces: [{ texto: 'Política de tratamiento de datos', ruta: '/legal/tratamiento-datos' }],
      },
    ],
  },
  {
    slug: 'autorizacion-datos',
    titulo: 'Autorización de tratamiento de datos',
    resumen: 'El texto que usted acepta al iniciar sesión por primera vez, al reportar por el QR o al escribirnos.',
    secciones: [
      {
        titulo: 'Autorización',
        texto: [
          `Autorizo de manera previa, expresa e informada a ${RESPONSABLE.nombre} para recoger, almacenar, usar, circular, transmitir a sus proveedores encargados y suprimir mis datos personales, de acuerdo con la Ley 1581 de 2012, el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015) y la Política de tratamiento de datos de SIGMA, para las finalidades descritas en ella: prestar el servicio de gestión de mantenimiento de ascensores, atender emergencias, enviar notificaciones, facturar, dar soporte y cumplir obligaciones legales.`,
          'Declaro que me informaron que:',
        ],
        lista: [
          'no estoy obligado a entregar datos sensibles ni datos de niños, niñas o adolescentes;',
          'puedo conocer, actualizar, rectificar y suprimir mis datos, revocar esta autorización y pedir prueba de ella;',
          'puedo presentar quejas ante la Superintendencia de Industria y Comercio;',
          `puedo ejercer mis derechos por ${contacto}.`,
        ],
      },
      {
        titulo: 'Cómo se otorga',
        texto: [
          'La autorización se otorga por medios electrónicos (Ley 527 de 1999), marcando la casilla correspondiente. SIGMA guarda la fecha y la versión aceptada como prueba.',
          'En el panel y la app se pide al iniciar sesión por primera vez y cada vez que cambie esta política. En el reporte por el código QR y en los formularios de soporte se pide antes de enviar.',
        ],
      },
    ],
  },
  {
    slug: 'derechos-consumidor',
    titulo: 'Derechos del consumidor',
    resumen: 'Sus derechos según el Estatuto del Consumidor (Ley 1480 de 2011) y cómo presentar una petición, queja o reclamo.',
    secciones: [
      {
        titulo: 'Sus derechos',
        lista: [
          'Recibir un servicio de calidad, de acuerdo con lo ofrecido y contratado.',
          'Recibir información clara, veraz y suficiente sobre el servicio, su precio total y sus condiciones.',
          'Estar protegido contra la publicidad engañosa y las cláusulas abusivas.',
          'Reclamar directamente ante nosotros y obtener una respuesta.',
          'Que sus datos personales sean tratados de forma segura y conforme a la ley.',
          'Acudir a la Superintendencia de Industria y Comercio (www.sic.gov.co) si su reclamo no es atendido.',
        ],
      },
      {
        titulo: 'Compras a distancia y pagos electrónicos',
        lista: [
          'Derecho de retracto (art. 47): si contrató a distancia como consumidor final, puede retractarse dentro de los 5 días hábiles siguientes a la contratación, siempre que el servicio no haya comenzado a prestarse con su consentimiento. Devolvemos el dinero en máximo 30 días calendario.',
          'Reversión del pago (art. 51): si pagó por medios electrónicos y fue víctima de fraude, la operación no fue solicitada o el servicio no se prestó, puede pedir la reversión dentro de los 5 días hábiles siguientes a enterarse, informándonos y a su entidad financiera.',
          'Las garantías y el retracto aplican cuando usted adquiere el servicio como consumidor final. Si contrata para una actividad empresarial ligada a su negocio, rigen las condiciones del contrato.',
        ],
      },
      {
        titulo: 'Peticiones, quejas y reclamos (PQR)',
        texto: [
          'Puede presentar su PQR desde el formulario de Soporte técnico (elija «Petición», «Queja» o «Reclamo»), por correo o por WhatsApp. Le damos un número de seguimiento y respondemos en máximo 15 días hábiles.',
          `Datos del proveedor: ${RESPONSABLE.nombre}, ${RESPONSABLE.domicilio}. Contacto: ${contacto}.`,
        ],
        enlaces: [{ texto: 'Ir a Soporte técnico', ruta: '/soporte' }],
      },
    ],
  },
  {
    slug: 'eliminacion-datos',
    titulo: 'Solicitud de eliminación de datos',
    resumen: 'Pida que eliminemos sus datos, que los corrijamos, saber cuáles tenemos o revocar su autorización.',
    formulario: true,
    secciones: [
      {
        titulo: 'Cómo funciona',
        lista: [
          'Diligencie el formulario con su nombre, documento y correo, y elija qué quiere hacer con sus datos.',
          'Verificamos que la solicitud la haga el titular (o su representante) antes de entregar o borrar información.',
          'Recibe un número de seguimiento. Consultas: respuesta en máximo 10 días hábiles. Eliminación, corrección o revocatoria: máximo 15 días hábiles.',
          'No eliminamos lo que la ley o un contrato vigente obligan a conservar (por ejemplo, facturas y registros contables o la trazabilidad de un mantenimiento ya ejecutado). En ese caso le explicamos qué se conserva y por qué, y lo bloqueamos para cualquier otro uso.',
          'Si tiene una cuenta en SIGMA, también puede pedirlo desde «Mi perfil» o desde Soporte en el panel o la app.',
        ],
      },
    ],
  },
];

export const documentoLegal = (slug) => DOCUMENTOS.find((d) => d.slug === slug);
