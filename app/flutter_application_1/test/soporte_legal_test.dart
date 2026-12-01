import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_application_1/datos/cliente_api.dart';
import 'package:flutter_application_1/datos/modelos.dart';
import 'package:flutter_application_1/datos/repositorio.dart';
import 'package:flutter_application_1/estado/preferencias.dart';
import 'package:flutter_application_1/estado/sesion.dart';
import 'package:flutter_application_1/main.dart';
import 'package:flutter_application_1/pantallas/soporte.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Aceptación de términos y datos (Ley 1581) y soporte técnico en la app.
void main() {
  setUpAll(() => initializeDateFormatting('es'));
  setUp(() => SharedPreferences.setMockInitialValues({}));

  late List<(String, Object?)> solicitudes;
  late bool pendientes;

  MockClient api() => MockClient((s) async {
    final ruta = s.url.path.replaceFirst('/api/v1', '');
    solicitudes.add(('${s.method} $ruta', s.body.isEmpty ? null : jsonDecode(s.body)));
    final usuario = {
      'id': 3,
      'nombre': 'Lucía Pardo',
      'correo': 'lucia@sigma.test',
      'politicas_pendientes': pendientes,
      'politicas_aceptadas_en': pendientes ? null : '2026-12-01T10:00:00-05:00',
      'rol': {'nombre': 'cliente', 'permisos': <String>[]},
    };
    final Object cuerpo = switch ('${s.method} $ruta') {
      'POST /iniciar-sesion' => {'usuario': usuario, 'token_acceso': 'token', 'minutos_inactividad': 10},
      'GET /perfil' => {'datos': usuario},
      'PATCH /perfil' => {'datos': {...usuario, 'correo_respaldo': (jsonDecode(s.body) as Map)['correo_respaldo']}},
      'POST /perfil/politicas' => () {
        pendientes = false;
        return {'datos': {...usuario, 'politicas_pendientes': false}};
      }(),
      'GET /soporte/mias' => {
        'datos': [
          {
            'id': 4,
            'numero': 'SOP-2026-00004',
            'categoria': 'falla',
            'categoria_nombre': 'Falla del sistema',
            'asunto': 'No carga el informe',
            'estado': 'resuelta',
            'estado_nombre': 'Resuelta',
            'respuesta': 'Corregido: vuelva a intentarlo.',
            'created_at': '2026-11-30T09:00:00-05:00',
          },
        ],
      },
      'POST /soporte' => {
        'datos': {'id': 5, 'numero': 'SOP-2026-00005', 'categoria': 'datos_personales', 'asunto': 'Eliminar mis datos', 'estado': 'abierta'},
        'mensaje': 'Recibimos su solicitud SOP-2026-00005. Le responderemos a más tardar el 22/12/2026.',
      },
      _ => {'datos': <Object>[], 'metadatos': {'pagina_actual': 1, 'ultima_pagina': 1, 'total': 0}},
    };
    return http.Response(jsonEncode(cuerpo), 200, headers: {'content-type': 'application/json; charset=utf-8'});
  });

  Sesion crearSesion() => Sesion(
    repositorio: Repositorio(ClienteApi(http: api(), urlBase: 'http://api.test/api/v1')),
    almacen: AlmacenTokenMemoria(),
    intervaloRevision: const Duration(hours: 1),
  );

  Future<void> asentar(WidgetTester tester) async {
    for (var i = 0; i < 20; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  test('el perfil trae si faltan aceptar los términos', () {
    final usuario = Usuario.desdeJson({
      'id': 1,
      'nombre': 'Ana',
      'correo': 'ana@sigma.test',
      'politicas_pendientes': true,
      'rol': {'nombre': 'tecnico', 'permisos': <String>[]},
    });
    expect(usuario.politicasPendientes, isTrue);
    expect(usuario.politicasAceptadasEn, isNull);
  });

  test('guarda el correo de respaldo en el perfil y lo lee de vuelta', () async {
    solicitudes = [];
    pendientes = false;
    final sesion = crearSesion();
    await sesion.iniciar();
    await sesion.iniciarSesion('lucia@sigma.test', 'Clave2026');

    await sesion.guardarCorreoRespaldo('lucia.casa@gmail.com');
    expect(sesion.usuario!.correoRespaldo, 'lucia.casa@gmail.com');
    expect(solicitudes.last.$1, 'PATCH /perfil');
    expect(solicitudes.last.$2, {'correo_respaldo': 'lucia.casa@gmail.com'});

    await sesion.guardarCorreoRespaldo(null);
    expect(sesion.usuario!.correoRespaldo, isNull);
    await sesion.cerrarSesion();
  });

  testWidgets('la primera vez pide aceptar los términos y la política de datos antes de entrar', (tester) async {
    solicitudes = [];
    pendientes = true;
    final sesion = crearSesion();
    await tester.runAsync(sesion.iniciar);
    await tester.runAsync(() => sesion.iniciarSesion('lucia@sigma.test', 'Clave2026'));
    await tester.pumpWidget(SigmaApp(sesion: sesion, preferencias: Preferencias()));
    await asentar(tester);

    expect(find.text('Antes de continuar'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Aceptar y continuar'), 200, scrollable: find.byType(Scrollable).first);
    final boton = find.widgetWithText(FilledButton, 'Aceptar y continuar');
    expect(tester.widget<FilledButton>(boton).onPressed, isNull, reason: 'sin marcar la casilla no deja continuar');

    await tester.tap(find.byType(CheckboxListTile));
    await tester.pump();
    await tester.ensureVisible(boton);
    await tester.tap(boton);
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await asentar(tester);

    expect(solicitudes.map((s) => s.$1), contains('POST /perfil/politicas'));
    expect(find.text('Antes de continuar'), findsNothing);
    expect(sesion.usuario!.politicasPendientes, isFalse);
  });

  testWidgets('envía una solicitud de eliminación de datos y muestra las anteriores con su respuesta', (tester) async {
    solicitudes = [];
    pendientes = false;
    final sesion = crearSesion();
    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: sesion,
        child: const MaterialApp(home: PantallaSoporte(categoriaInicial: 'datos_personales', tipoDatosInicial: 'supresion')),
      ),
    );
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await asentar(tester);

    await tester.scrollUntilVisible(find.text('SOP-2026-00004'), 300, scrollable: find.byType(Scrollable).first);
    expect(find.text('SOP-2026-00004'), findsOneWidget);
    expect(find.text('Respuesta: Corregido: vuelva a intentarlo.'), findsOneWidget);

    await tester.scrollUntilVisible(find.text('Número de documento'), -300, scrollable: find.byType(Scrollable).first);
    await tester.enterText(find.widgetWithText(TextFormField, 'Número de documento'), '1012345678');
    await tester.enterText(find.widgetWithText(TextFormField, 'Detalle de su solicitud'), 'Quiero que eliminen mi teléfono.');
    await tester.ensureVisible(find.text('Enviar solicitud'));
    await tester.tap(find.text('Enviar solicitud'));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await asentar(tester);

    expect(find.text('Recibimos su solicitud'), findsOneWidget);
    final envio = solicitudes.firstWhere((s) => s.$1 == 'POST /soporte').$2! as Map<String, dynamic>;
    expect(envio, {
      'categoria': 'datos_personales',
      'asunto': 'Eliminar mis datos',
      'mensaje': 'Quiero que eliminen mi teléfono.',
      'tipo_datos': 'supresion',
      'documento': '1012345678',
    });
  });
}
