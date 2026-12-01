import 'dart:async';
import 'dart:convert';

import 'package:web_socket_channel/web_socket_channel.dart';

import 'conector_ws_web.dart' if (dart.library.io) 'conector_ws_io.dart';

typedef AbrirWebSocket = WebSocketChannel Function(Uri direccion, {String? origen});

/// Conexión en vivo con el servidor (Laravel Reverb, protocolo de Pusher) para un canal privado del usuario.
///
/// 1. Abre wss://servidor/app/{clave} y recibe su identificador (socket_id).
/// 2. Pide la firma del canal a /api/broadcasting/auth con el token y se suscribe.
/// 3. Entrega cada evento del canal a [alEvento] y responde los «ping» del servidor.
/// Si se cae la conexión, reintenta sola con esperas crecientes (2 s, 5 s, 10 s, 30 s, 60 s).
class ConexionTiempoReal {
  ConexionTiempoReal({
    required this.direccion,
    required this.canal,
    required this.autorizar,
    required this.alEvento,
    this.origen,
    this.alCambiarConexion,
    AbrirWebSocket? abrir,
  }) : _abrir = abrir ?? abrirWebSocket;

  /// wss://… a partir de la URL de la API (https://sigma…/api/v1 → wss://sigma…/app/{clave}).
  static Uri direccionPara(String urlApi, String clave) {
    final api = Uri.parse(urlApi);
    final seguro = api.scheme == 'https';
    return Uri(
      scheme: seguro ? 'wss' : 'ws',
      host: api.host,
      // En el servidor nginx lleva /app/ a Reverb; en desarrollo Reverb escucha directo en el 8080.
      port: seguro ? (api.hasPort ? api.port : null) : 8080,
      path: '/app/$clave',
      queryParameters: {'protocol': '7', 'client': 'sigma-app', 'version': '1.0', 'flash': 'false'},
    );
  }

  /// Origen del servidor (https://sigma…) para la cabecera Origin.
  static String origenPara(String urlApi) {
    final api = Uri.parse(urlApi);
    return '${api.scheme}://${api.authority}';
  }

  static const esperas = [Duration(seconds: 2), Duration(seconds: 5), Duration(seconds: 10), Duration(seconds: 30), Duration(seconds: 60)];

  final Uri direccion;
  final String canal;
  final String? origen;
  final Future<String?> Function(String socketId, String canal) autorizar;
  final void Function(String evento, Map<String, dynamic> datos) alEvento;
  final void Function(bool conectado)? alCambiarConexion;
  final AbrirWebSocket _abrir;

  WebSocketChannel? _ws;
  StreamSubscription<dynamic>? _escucha;
  Timer? _reintento;
  Timer? _latido;
  DateTime _ultimoMensaje = DateTime.now();
  Duration _inactividad = const Duration(seconds: 30);
  int _intentos = 0;
  bool _cerrada = false;
  bool _conectado = false;

  bool get conectado => _conectado;

  void conectar() {
    if (_cerrada) return;
    _reintento?.cancel();
    try {
      final ws = _abrir(direccion, origen: origen);
      _ws = ws;
      _ultimoMensaje = DateTime.now();
      _escucha = ws.stream.listen(_alMensaje, onError: (_) => _caida(), onDone: _caida, cancelOnError: true);
    } catch (_) {
      _caida();
    }
  }

  /// Al volver a la app: si estaba esperando para reintentar, se conecta ya.
  void reconectar() {
    if (_cerrada || _ws != null) return;
    _intentos = 0;
    conectar();
  }

  Future<void> cerrar() async {
    _cerrada = true;
    _reintento?.cancel();
    _latido?.cancel();
    await _escucha?.cancel();
    _soltar();
    _marcar(false);
  }

  /// Cierra el socket sin esperar el saludo de cierre del servidor: sin red podría no llegar nunca.
  void _soltar() {
    final ws = _ws;
    if (ws == null) return;
    unawaited(ws.sink.close().catchError((_) {}));
  }

  void _marcar(bool conectado) {
    if (_conectado == conectado) return;
    _conectado = conectado;
    alCambiarConexion?.call(conectado);
  }

  void _enviar(Map<String, Object?> mensaje) {
    try {
      _ws?.sink.add(jsonEncode(mensaje));
    } catch (_) {}
  }

  static Map<String, dynamic> _datos(Object? crudo) {
    if (crudo is Map<String, dynamic>) return crudo;
    if (crudo is String && crudo.isNotEmpty) {
      try {
        final decodificado = jsonDecode(crudo);
        if (decodificado is Map<String, dynamic>) return decodificado;
      } catch (_) {}
    }
    return const {};
  }

  Future<void> _alMensaje(dynamic crudo) async {
    _ultimoMensaje = DateTime.now();
    Map<String, dynamic> mensaje;
    try {
      mensaje = jsonDecode(crudo as String) as Map<String, dynamic>;
    } catch (_) {
      return;
    }
    final evento = mensaje['event'] as String? ?? '';
    final datos = _datos(mensaje['data']);

    switch (evento) {
      case 'pusher:connection_established':
        _intentos = 0;
        final segundos = datos['activity_timeout'];
        if (segundos is int && segundos > 0) _inactividad = Duration(seconds: segundos);
        _programarLatido();
        await _suscribir(datos['socket_id'] as String? ?? '');
      case 'pusher:ping':
        _enviar({'event': 'pusher:pong', 'data': {}});
      case 'pusher_internal:subscription_succeeded':
        _marcar(true);
      case 'pusher:error':
        // 4000–4099: error de la aplicación (clave u origen no válidos): no sirve reintentar seguido.
        final codigo = datos['code'];
        if (codigo is int && codigo >= 4000 && codigo < 4100) _intentos = esperas.length - 1;
      default:
        if (mensaje['channel'] == canal && !evento.startsWith('pusher')) alEvento(evento, datos);
    }
  }

  Future<void> _suscribir(String socketId) async {
    String? firma;
    try {
      firma = await autorizar(socketId, canal);
    } catch (_) {
      firma = null;
    }
    if (firma == null || _cerrada) {
      _soltar();
      return;
    }
    _enviar({
      'event': 'pusher:subscribe',
      'data': {'auth': firma, 'channel': canal},
    });
  }

  /// Si el servidor calla más de lo acordado se le envía un ping; si sigue sin responder, se reconecta.
  void _programarLatido() {
    _latido?.cancel();
    _latido = Timer.periodic(_inactividad, (_) {
      final silencio = DateTime.now().difference(_ultimoMensaje);
      if (silencio > _inactividad * 2) {
        _soltar();
      } else if (silencio >= _inactividad) {
        _enviar({'event': 'pusher:ping', 'data': {}});
      }
    });
  }

  void _caida() {
    _latido?.cancel();
    _escucha?.cancel();
    _ws = null;
    _marcar(false);
    if (_cerrada) return;
    final espera = esperas[_intentos.clamp(0, esperas.length - 1)];
    _intentos++;
    _reintento?.cancel();
    _reintento = Timer(espera, conectar);
  }
}
