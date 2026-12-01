import 'dart:async';

import 'package:flutter/foundation.dart';

import '../datos/modelos.dart';
import '../datos/repositorio.dart';
import '../datos/tiempo_real.dart';

/// Bandeja de notificaciones de la app (cliente, técnico y demás roles).
///
/// - Carga los avisos del usuario y cuenta los no leídos.
/// - Escucha el WebSocket del servidor (canal privado del usuario): cada aviso nuevo llega al instante.
/// - Si el WebSocket no está disponible (sin internet o sin Reverb), consulta la bandeja cada minuto.
/// - Cada aviso nuevo sin leer se anuncia por [avisos] para mostrarlo en pantalla, esté donde esté el usuario.
class Notificaciones extends ChangeNotifier {
  Notificaciones(
    this.repositorio, {
    this.habilitada = true,
    ConexionTiempoReal Function({
      required Uri direccion,
      required String canal,
      required String origen,
      required Future<String?> Function(String, String) autorizar,
      required void Function(String, Map<String, dynamic>) alEvento,
      required void Function(bool) alCambiarConexion,
    })?
    crearConexion,
  }) : _crearConexion = crearConexion ?? _conexionReal;

  static ConexionTiempoReal _conexionReal({
    required Uri direccion,
    required String canal,
    required String origen,
    required Future<String?> Function(String, String) autorizar,
    required void Function(String, Map<String, dynamic>) alEvento,
    required void Function(bool) alCambiarConexion,
  }) => ConexionTiempoReal(
    direccion: direccion,
    canal: canal,
    origen: origen,
    autorizar: autorizar,
    alEvento: alEvento,
    alCambiarConexion: alCambiarConexion,
  );

  /// Con WebSocket la consulta periódica queda de respaldo (cada 5 minutos); sin él, cada minuto.
  static const consultaSinVivo = Duration(minutes: 1);
  static const consultaConVivo = Duration(minutes: 5);

  final Repositorio repositorio;

  /// En las pruebas de otras pantallas se desactiva para no abrir conexiones ni temporizadores.
  final bool habilitada;
  final ConexionTiempoReal Function({
    required Uri direccion,
    required String canal,
    required String origen,
    required Future<String?> Function(String, String) autorizar,
    required void Function(String, Map<String, dynamic>) alEvento,
    required void Function(bool) alCambiarConexion,
  })
  _crearConexion;

  List<Notificacion> lista = const [];
  int noLeidas = 0;
  bool cargando = false;
  String? error;

  /// El WebSocket está conectado y suscrito.
  bool enVivo = false;

  final _avisos = StreamController<Notificacion>.broadcast();

  /// Avisos nuevos sin leer (llegados por WebSocket o por la consulta periódica).
  Stream<Notificacion> get avisos => _avisos.stream;

  int? _usuarioId;
  ConexionTiempoReal? _conexion;
  Timer? _consulta;
  final Set<String> _conocidas = {};
  bool _primeraCarga = true;

  Future<void> iniciar(int usuarioId) async {
    if (!habilitada || _usuarioId == usuarioId) return;
    await detener();
    _usuarioId = usuarioId;
    await cargar();
    _programarConsulta();
    await _conectar();
  }

  Future<void> _conectar() async {
    try {
      final datos = await repositorio.tiempoReal();
      if (datos.clave == null || datos.canal.isEmpty || _usuarioId == null) return;
      final urlApi = repositorio.api.urlBase;
      _conexion = _crearConexion(
        direccion: ConexionTiempoReal.direccionPara(urlApi, datos.clave!),
        canal: datos.canal,
        origen: ConexionTiempoReal.origenPara(urlApi),
        autorizar: repositorio.api.autorizarCanal,
        alEvento: _alEvento,
        alCambiarConexion: (conectado) {
          enVivo = conectado;
          _programarConsulta();
          // Al reconectar se revisa lo que pudo llegar mientras estaba caído.
          if (conectado) unawaited(cargar());
          notifyListeners();
        },
      )..conectar();
    } catch (_) {
      // Sin internet: queda la consulta periódica, y al volver a la app se intenta de nuevo.
    }
  }

  void _alEvento(String evento, Map<String, dynamic> datos) {
    if (evento == 'notificacion.recibida') unawaited(cargar());
  }

  void _programarConsulta() {
    _consulta?.cancel();
    if (_usuarioId == null) return;
    _consulta = Timer.periodic(enVivo ? consultaConVivo : consultaSinVivo, (_) => cargar());
  }

  /// Al volver a la app: revisa la bandeja y, si el WebSocket no se pudo abrir, lo intenta otra vez.
  Future<void> alVolver() async {
    if (_usuarioId == null) return;
    await cargar();
    if (_conexion == null) {
      await _conectar();
    } else {
      _conexion!.reconectar();
    }
  }

  Future<void> cargar() async {
    if (_usuarioId == null) return;
    cargando = true;
    notifyListeners();
    try {
      final resultado = await repositorio.notificaciones();
      // Avisos nuevos: los sin leer que no estaban en la carga anterior (la primera carga no anuncia nada).
      final nuevas = resultado.lista.where((n) => !n.leida && !_conocidas.contains(n.id)).toList();
      _conocidas.addAll(resultado.lista.map((n) => n.id));
      if (!_primeraCarga) {
        for (final n in nuevas.reversed) {
          _avisos.add(n);
        }
      }
      _primeraCarga = false;
      lista = resultado.lista;
      noLeidas = resultado.noLeidas;
      error = null;
    } catch (e) {
      error = '$e';
    } finally {
      cargando = false;
      notifyListeners();
    }
  }

  Future<void> marcarLeida(Notificacion notificacion) async {
    if (notificacion.leida) return;
    lista = [for (final n in lista) n.id == notificacion.id ? n.comoLeida() : n];
    noLeidas = (noLeidas - 1).clamp(0, 1 << 30);
    notifyListeners();
    try {
      await repositorio.marcarNotificacionLeida(notificacion.id);
    } catch (_) {}
  }

  Future<void> marcarTodas() async {
    lista = [for (final n in lista) n.comoLeida()];
    noLeidas = 0;
    notifyListeners();
    try {
      await repositorio.marcarNotificacionesLeidas();
    } catch (_) {}
  }

  /// Al cerrar la sesión: corta el WebSocket y olvida la bandeja.
  Future<void> detener() async {
    _consulta?.cancel();
    _consulta = null;
    final conexion = _conexion;
    _conexion = null;
    await conexion?.cerrar();
    _usuarioId = null;
    _conocidas.clear();
    _primeraCarga = true;
    lista = const [];
    noLeidas = 0;
    enVivo = false;
  }

  @override
  void dispose() {
    unawaited(detener());
    _avisos.close();
    super.dispose();
  }
}
