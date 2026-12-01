import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_application_1/configuracion.dart';
import 'package:flutter_application_1/estado/actualizacion.dart';
import 'package:flutter_application_1/widgets/aviso_actualizacion.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// la app avisa cuando hay una versión nueva y lleva a descargarla.
void main() {
  late DateTime ahora;
  late int consultas;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    Configuracion.urlPersonalizada = 'https://sigma.ejemplo/api/v1';
    ahora = DateTime(2026, 11, 30, 8);
    consultas = 0;
  });

  tearDown(() => Configuracion.urlPersonalizada = null);

  /// El servidor responde [cuerpo] como lo entrega nginx: bytes sin juego de caracteres.
  Actualizacion crear(Object? cuerpo, {int estado = 200, int instalada = 16, bool falla = false}) {
    final cliente = MockClient((solicitud) async {
      consultas++;
      expect(solicitud.url.toString(), 'https://sigma.ejemplo/descargas/version.json');
      if (falla) throw http.ClientException('Sin conexión');
      return http.Response.bytes(utf8.encode(jsonEncode(cuerpo)), estado);
    });
    return Actualizacion(
      cliente: cliente,
      habilitada: true,
      leerInstalada: () async => (version: '1.10.1', compilacion: instalada),
      reloj: () => ahora,
    );
  }

  const publicada = {
    'version': '1.11.0',
    'compilacion': 17,
    'url': '/descargas/sigma.apk',
    'novedades': ['Aviso de versiones nuevas', 'Planilla más rápida'],
  };

  test('hay una versión nueva: la anuncia con su descarga y sus novedades (con tildes)', () async {
    final actualizacion = crear(publicada);

    expect(await actualizacion.revisar(), ResultadoRevision.nueva);
    final nueva = actualizacion.disponible!;
    expect(nueva.version, '1.11.0');
    expect(nueva.url.toString(), 'https://sigma.ejemplo/descargas/sigma.apk');
    expect(nueva.novedades, contains('Planilla más rápida'));
    expect(actualizacion.obligatoria, isFalse);
    expect(await actualizacion.debeAvisar(), isTrue);
  });

  test('con la misma versión no avisa', () async {
    final actualizacion = crear(publicada, instalada: 17);

    expect(await actualizacion.revisar(), ResultadoRevision.alDia);
    expect(actualizacion.disponible, isNull);
    expect(await actualizacion.debeAvisar(), isFalse);
  });

  test('sin internet, sin archivo o con un archivo dañado no pasa nada', () async {
    expect(await crear(publicada, falla: true).revisar(), ResultadoRevision.sinRespuesta);
    expect(await crear(publicada, estado: 404).revisar(), ResultadoRevision.sinRespuesta);
    expect(await crear({'version': '1.11.0'}).revisar(), ResultadoRevision.sinRespuesta);
  });

  test('no consulta el servidor más de una vez cada media hora, salvo que se pida', () async {
    final actualizacion = crear(publicada);
    await actualizacion.revisar();
    await actualizacion.revisar();
    expect(consultas, 1);

    await actualizacion.revisar(forzar: true);
    expect(consultas, 2);

    ahora = ahora.add(const Duration(minutes: 31));
    await actualizacion.revisar();
    expect(consultas, 3);
  });

  test('«Más tarde» deja de avisar por un día, pero una versión más nueva sí avisa', () async {
    final actualizacion = crear(publicada);
    await actualizacion.revisar();
    await actualizacion.posponer();
    expect(await actualizacion.debeAvisar(), isFalse);

    ahora = ahora.add(const Duration(hours: 25));
    expect(await actualizacion.debeAvisar(), isTrue);

    await actualizacion.posponer();
    final masNueva = crear({...publicada, 'version': '1.12.0', 'compilacion': 18});
    await masNueva.revisar();
    expect(await masNueva.debeAvisar(), isTrue);
  });

  test('si la versión instalada ya no sirve, el aviso es obligatorio aunque se haya pospuesto', () async {
    final actualizacion = crear({...publicada, 'minima': 17});
    await actualizacion.revisar();
    await actualizacion.posponer();

    expect(actualizacion.obligatoria, isTrue);
    expect(await actualizacion.debeAvisar(), isTrue);
  });

  test('fuera de Android no consulta nada', () async {
    final actualizacion = Actualizacion(
      cliente: MockClient((_) async => fail('no debe consultar')),
      habilitada: false,
    );
    expect(await actualizacion.revisar(forzar: true), ResultadoRevision.sinRespuesta);
  });

  Future<void> abrirAviso(WidgetTester tester, Actualizacion actualizacion) async {
    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: actualizacion,
        child: MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(onPressed: () => mostrarAvisoActualizacion(context, actualizacion), child: const Text('abrir')),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('abrir'));
    await tester.pumpAndSettle();
  }

  testWidgets('el aviso muestra la versión nueva y deja posponerla', (tester) async {
    final actualizacion = crear(publicada);
    await tester.runAsync(actualizacion.revisar);
    await abrirAviso(tester, actualizacion);

    expect(find.text('Nueva versión de SIGMA'), findsOneWidget);
    expect(find.textContaining('Ya está disponible la versión 1.11.0. Usted tiene la 1.10.1.'), findsOneWidget);
    expect(find.text('• Planilla más rápida'), findsOneWidget);
    expect(find.text('Descargar'), findsOneWidget);

    await tester.tap(find.text('Más tarde'));
    await tester.pumpAndSettle();
    expect(find.text('Nueva versión de SIGMA'), findsNothing);
    expect(await tester.runAsync(actualizacion.debeAvisar), isFalse);
  });

  testWidgets('el aviso obligatorio no se puede cerrar sin descargar', (tester) async {
    final actualizacion = crear({...publicada, 'minima': 17});
    await tester.runAsync(actualizacion.revisar);
    await abrirAviso(tester, actualizacion);

    expect(find.text('Actualice SIGMA para continuar'), findsOneWidget);
    expect(find.text('Más tarde'), findsNothing);
    await tester.tapAt(const Offset(5, 5));
    await tester.pumpAndSettle();
    expect(find.text('Actualice SIGMA para continuar'), findsOneWidget);
  });
}
