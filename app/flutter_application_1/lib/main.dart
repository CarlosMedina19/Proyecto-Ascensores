import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';

import 'datos/cliente_api.dart';
import 'datos/repositorio.dart';
import 'estado/actualizacion.dart';
import 'estado/notificaciones.dart';
import 'estado/preferencias.dart';
import 'estado/sesion.dart';
import 'pantallas/inicio_sesion.dart';
import 'pantallas/legal.dart';
import 'pantallas/principal.dart';
import 'tema.dart';
import 'widgets/aviso_actualizacion.dart';
import 'widgets/comunes.dart';
import 'widgets/puertas.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Si algo falla al preparar fechas o preferencias, la app arranca igual con los valores por defecto.
  try {
    await initializeDateFormatting('es');
  } catch (_) {}

  final preferencias = Preferencias();
  try {
    await preferencias.cargar().timeout(const Duration(seconds: 5));
  } catch (_) {}
  final sesion = Sesion(repositorio: Repositorio(ClienteApi()));
  sesion.iniciar();
  // Aviso de versiones nuevas de la app (solo Android: el APK se descarga de la página de SIGMA).
  final actualizacion = Actualizacion();
  unawaited(actualizacion.cargarInstalada());

  // Notificaciones del usuario (bandeja y WebSocket); se inician al entrar y se cortan al cerrar la sesión.
  final notificaciones = Notificaciones(sesion.repositorio);

  runApp(SigmaApp(sesion: sesion, preferencias: preferencias, actualizacion: actualizacion, notificaciones: notificaciones));
}

/// SIGMA — Sistema Integral de Gestión y Mantenimiento de Ascensores.
/// Una sola app con interfaces según el rol del usuario.
class SigmaApp extends StatelessWidget {
  SigmaApp({super.key, required this.sesion, required this.preferencias, Actualizacion? actualizacion, Notificaciones? notificaciones})
    : actualizacion = actualizacion ?? Actualizacion(habilitada: false),
      notificaciones = notificaciones ?? Notificaciones(sesion.repositorio, habilitada: false);

  final Sesion sesion;
  final Preferencias preferencias;
  final Actualizacion actualizacion;
  final Notificaciones notificaciones;

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: sesion),
        // Cambios del técnico guardados sin conexión (se envían solos al volver la conexión).
        ChangeNotifierProvider.value(value: sesion.repositorio.cola),
        ChangeNotifierProvider.value(value: preferencias),
        ChangeNotifierProvider.value(value: actualizacion),
        ChangeNotifierProvider.value(value: notificaciones),
      ],
      child: Consumer<Preferencias>(
        builder: (context, preferencias, _) => MaterialApp(
          debugShowCheckedModeBanner: false,
          title: 'SIGMA',
          theme: temaSigma(Brightness.light),
          darkTheme: temaSigma(Brightness.dark),
          themeMode: preferencias.modoTema,
          locale: const Locale('es', 'CO'),
          supportedLocales: const [Locale('es', 'CO'), Locale('es')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          // Las puertas de ascensor quedan por encima de todas las pantallas.
          builder: (context, child) => PuertasSigma(child: child!),
          home: const _Raiz(),
        ),
      ),
    );
  }
}

/// Muestra el inicio de sesión o la app según el estado de la sesión.
class _Raiz extends StatelessWidget {
  const _Raiz();

  @override
  Widget build(BuildContext context) {
    final sesion = context.watch<Sesion>();
    final Widget pantalla;
    if (sesion.cargando) {
      pantalla = const Scaffold(body: Center(child: LogoSigma(tamano: 64)));
    } else {
      // Al cerrar la sesión se descartan las pantallas abiertas.
      pantalla = !sesion.autenticado
          ? const PantallaInicioSesion(key: ValueKey('inicio-sesion'))
          // La primera vez (y con cada versión nueva) acepta los términos y la política de datos.
          : sesion.usuario!.politicasPendientes
          ? const PantallaAceptarPoliticas(key: ValueKey('politicas'))
          : const PantallaPrincipal(key: ValueKey('principal'));
    }
    // Con o sin sesión, la app avisa cuando hay una versión nueva para descargar.
    return VigilanteActualizacion(child: pantalla);
  }
}
