import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../configuracion.dart';

/// Preferencias locales del dispositivo (tema claro/oscuro y servidor).
class Preferencias extends ChangeNotifier {
  static const _claveTema = 'sigma.tema';
  // Modo demostración (ya no existe en la app): se borra lo que haya quedado guardado.
  static const _claveDemostracion = 'sigma.demostracion';
  static const _claveServidor = 'sigma.servidor';

  ThemeMode modoTema = ThemeMode.system;

  Future<void> cargar() async {
    final preferencias = await SharedPreferences.getInstance();
    modoTema = switch (preferencias.getString(_claveTema)) {
      'oscuro' => ThemeMode.dark,
      'claro' => ThemeMode.light,
      _ => ThemeMode.system,
    };
    if (preferencias.containsKey(_claveDemostracion)) await preferencias.remove(_claveDemostracion);
    Configuracion.urlPersonalizada = preferencias.getString(_claveServidor);
    notifyListeners();
  }

  /// Guarda la dirección del servidor elegida en el teléfono (vacía = la de compilación).
  Future<void> cambiarServidor(String? url) async {
    Configuracion.urlPersonalizada = (url == null || url.isEmpty) ? null : url;
    notifyListeners();
    final preferencias = await SharedPreferences.getInstance();
    if (Configuracion.urlPersonalizada == null) {
      await preferencias.remove(_claveServidor);
    } else {
      await preferencias.setString(_claveServidor, Configuracion.urlPersonalizada!);
    }
  }

  Future<void> cambiarTema(ThemeMode modo) async {
    modoTema = modo;
    notifyListeners();
    final preferencias = await SharedPreferences.getInstance();
    await preferencias.setString(_claveTema, modo == ThemeMode.dark ? 'oscuro' : 'claro');
  }
}
