import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../configuracion.dart';

/// Versión de la app publicada en el servidor. Se lee de `/descargas/version.json`, que se sube junto al APK
/// (ver README de la app, «Publicar una versión»).
class VersionPublicada {
  const VersionPublicada({
    required this.version,
    required this.compilacion,
    required this.url,
    this.minima = 0,
    this.novedades = const [],
  });

  /// Versión para mostrar (ej. 1.11.0).
  final String version;

  /// Número de compilación (el «+17» de pubspec.yaml): es el que se compara.
  final int compilacion;

  /// Las compilaciones menores a esta ya no sirven: la actualización es obligatoria.
  final int minima;

  /// Dónde se descarga el APK.
  final Uri url;

  /// Qué trae la versión (unas pocas líneas).
  final List<String> novedades;

  /// Lee el JSON del servidor; si le falta algo esencial devuelve null. La URL relativa se completa con [base].
  static VersionPublicada? desdeJson(Object? json, Uri base) {
    if (json is! Map) return null;
    final version = json['version'];
    final compilacion = json['compilacion'];
    if (version is! String || version.isEmpty || compilacion is! int) return null;
    final url = json['url'] is String ? base.resolve(json['url'] as String) : base.resolve('/descargas/sigma.apk');
    return VersionPublicada(
      version: version,
      compilacion: compilacion,
      url: url,
      minima: json['minima'] is int ? json['minima'] as int : 0,
      novedades: json['novedades'] is List ? (json['novedades'] as List).whereType<String>().take(5).toList() : const [],
    );
  }
}

enum ResultadoRevision { nueva, alDia, sinRespuesta }

/// Avisa cuando hay una versión nueva de la app para descargarla.
///
/// Solo en Android, porque el APK se descarga de la página de SIGMA (en iPhone la app se instala aparte). Si no hay
/// internet o el servidor no responde, no pasa nada: se vuelve a intentar al abrir la app otra vez.
class Actualizacion extends ChangeNotifier {
  Actualizacion({
    http.Client? cliente,
    bool? habilitada,
    Future<({String version, int compilacion})> Function()? leerInstalada,
    DateTime Function()? reloj,
  }) : _cliente = cliente ?? http.Client(),
       habilitada = habilitada ?? (_forzada || (!kIsWeb && defaultTargetPlatform == TargetPlatform.android)),
       _leerInstalada = leerInstalada ?? _instaladaDelSistema,
       _reloj = reloj ?? DateTime.now;

  static const _clavePospuesta = 'sigma.actualizacion.pospuesta';

  /// Solo para las capturas del prototipo (versión web): --dart-define=SIGMA_FORZAR_ACTUALIZACION=true.
  static const _forzada = bool.fromEnvironment('SIGMA_FORZAR_ACTUALIZACION');

  /// Revisiones automáticas (al abrir o volver a la app) como mucho cada media hora.
  static const intervalo = Duration(minutes: 30);

  /// «Más tarde» deja de avisar de esa versión por un día.
  static const espera = Duration(hours: 24);

  final http.Client _cliente;
  final bool habilitada;
  final Future<({String version, int compilacion})> Function() _leerInstalada;
  final DateTime Function() _reloj;

  String? versionInstalada;
  int? compilacionInstalada;
  VersionPublicada? disponible;
  DateTime? _ultimaRevision;

  static Future<({String version, int compilacion})> _instaladaDelSistema() async {
    final info = await PackageInfo.fromPlatform();
    return (version: info.version, compilacion: int.tryParse(info.buildNumber) ?? 0);
  }

  /// Versión instalada en el celular (para el perfil y para comparar).
  Future<void> cargarInstalada() async {
    if (compilacionInstalada != null) return;
    try {
      final instalada = await _leerInstalada().timeout(const Duration(seconds: 5));
      versionInstalada = instalada.version;
      compilacionInstalada = instalada.compilacion;
      notifyListeners();
    } catch (_) {}
  }

  /// La versión publicada ya no admite la instalada: hay que actualizar para seguir.
  bool get obligatoria => disponible != null && (compilacionInstalada ?? 0) < disponible!.minima;

  /// Pregunta al servidor por la última versión. Sin [forzar], no repite la consulta antes de [intervalo].
  Future<ResultadoRevision> revisar({bool forzar = false}) async {
    if (!habilitada) return ResultadoRevision.sinRespuesta;
    final ahora = _reloj();
    if (!forzar && _ultimaRevision != null && ahora.difference(_ultimaRevision!) < intervalo) {
      return disponible != null ? ResultadoRevision.nueva : ResultadoRevision.alDia;
    }
    await cargarInstalada();
    final instalada = compilacionInstalada;
    if (instalada == null) return ResultadoRevision.sinRespuesta;

    try {
      // La carpeta /descargas está en el mismo servidor de la API (https://…/api/v1 → https://…/descargas/…).
      final servidor = Uri.parse(Configuracion.urlApi);
      final respuesta = await _cliente
          .get(servidor.resolve('/descargas/version.json'), headers: {'Accept': 'application/json'})
          .timeout(const Duration(seconds: 10));
      if (respuesta.statusCode != 200) return ResultadoRevision.sinRespuesta;
      // El servidor entrega el archivo sin juego de caracteres: se lee como UTF-8 para conservar las tildes.
      final publicada = VersionPublicada.desdeJson(jsonDecode(utf8.decode(respuesta.bodyBytes)), servidor);
      if (publicada == null) return ResultadoRevision.sinRespuesta;

      _ultimaRevision = ahora;
      final nueva = publicada.compilacion > instalada ? publicada : null;
      if (nueva?.compilacion != disponible?.compilacion) {
        disponible = nueva;
        notifyListeners();
      }
      return nueva != null ? ResultadoRevision.nueva : ResultadoRevision.alDia;
    } catch (_) {
      return ResultadoRevision.sinRespuesta;
    }
  }

  /// Si corresponde mostrar el aviso: hay versión nueva y no se pospuso (la obligatoria siempre se muestra).
  Future<bool> debeAvisar() async {
    final nueva = disponible;
    if (nueva == null) return false;
    if (obligatoria) return true;
    try {
      final guardado = (await SharedPreferences.getInstance()).getString(_clavePospuesta);
      final partes = guardado?.split('|');
      if (partes != null && partes.length == 2 && partes[0] == '${nueva.compilacion}') {
        final hasta = DateTime.tryParse(partes[1]);
        if (hasta != null && _reloj().isBefore(hasta)) return false;
      }
    } catch (_) {}
    return true;
  }

  /// «Más tarde»: no vuelve a avisar de esta versión durante [espera] (o [por]). Una versión más nueva sí avisa.
  Future<void> posponer({Duration? por}) async {
    final nueva = disponible;
    if (nueva == null) return;
    try {
      final hasta = _reloj().add(por ?? espera).toIso8601String();
      await (await SharedPreferences.getInstance()).setString(_clavePospuesta, '${nueva.compilacion}|$hasta');
    } catch (_) {}
  }
}
