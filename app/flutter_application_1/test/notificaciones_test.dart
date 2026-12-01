import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_application_1/datos/cliente_api.dart';
import 'package:flutter_application_1/datos/modelos.dart';
import 'package:flutter_application_1/datos/repositorio.dart';
import 'package:flutter_application_1/datos/tiempo_real.dart';
import 'package:flutter_application_1/estado/notificaciones.dart';
import 'package:flutter_application_1/pantallas/notificaciones.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

/// WebSocket simulado: lo que «envía el servidor» entra por [recibir] y lo que envía la app queda en [enviados].
class CanalFalso implements WebSocketChannel {
  final entrada = StreamController<dynamic>();
  final enviados = <Map<String, dynamic>>[];
  late final _SinkFalso _sink = _SinkFalso(this);

  @override
  Stream<dynamic> get stream => entrada.stream;

  @override
  WebSocketSink get sink => _sink;

  void recibir(String evento, {Object? datos, String? canal}) =>
      entrada.add(jsonEncode({'event': evento, 'data': datos is String ? datos : jsonEncode(datos ?? {}), 'channel': ?canal}));

  @override
  dynamic noSuchMethod(Invocation invocacion) => super.noSuchMethod(invocacion);
}

class _SinkFalso implements WebSocketSink {
  _SinkFalso(this.canal);

  final CanalFalso canal;

  @override
  void add(dynamic datos) => canal.enviados.add(jsonDecode(datos as String) as Map<String, dynamic>);

  @override
  Future<void> close([int? codigo, String? motivo]) async {
    // Como un socket real: avisa el cierre a quien escucha, sin esperar a que lo procese.
    if (!canal.entrada.isClosed) unawaited(canal.entrada.close());
  }

  @override
  dynamic noSuchMethod(Invocation invocacion) => super.noSuchMethod(invocacion);
}

Map<String, dynamic> _aviso(String id, {String tipo = 'EmergenciaNotification', bool leida = false, bool urgente = true, String? enlace}) => {
  'id': id,
  'tipo': tipo,
  'titulo': tipo == 'EmergenciaNotification' ? 'Personas atrapadas en ASC-225' : 'Contrato por vencer',
  'mensaje': 'Torre A. Tiempo objetivo de llegada: 30 minutos.',
  'enlace': enlace ?? (tipo == 'EmergenciaNotification' ? '/emergencias/51' : '/contratos/3'),
  'leida': leida,
  'urgente': urgente,
  'created_at': '2026-11-30T20:30:09-05:00',
};

void main() {
  setUpAll(() => initializeDateFormatting('es'));
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('conexión en vivo (protocolo de Reverb)', () {
    test('arma la dirección wss y el origen a partir de la API', () {
      expect(
        ConexionTiempoReal.direccionPara('https://sigma.ejemplo/api/v1', 'abc').toString(),
        'wss://sigma.ejemplo/app/abc?protocol=7&client=sigma-app&version=1.0&flash=false',
      );
      expect(ConexionTiempoReal.direccionPara('http://192.168.1.10:8000/api/v1', 'abc').toString(), startsWith('ws://192.168.1.10:8080/app/abc'));
      expect(ConexionTiempoReal.origenPara('https://sigma.ejemplo/api/v1'), 'https://sigma.ejemplo');
    });

    test('se autoriza, se suscribe al canal del usuario, responde los ping y entrega los eventos', () async {
      final canal = CanalFalso();
      String? origenUsado;
      final autorizaciones = <String>[];
      final eventos = <(String, Map<String, dynamic>)>[];
      final estados = <bool>[];
      final conexion = ConexionTiempoReal(
        direccion: Uri.parse('wss://sigma.ejemplo/app/abc'),
        canal: 'private-usuarios.5',
        origen: 'https://sigma.ejemplo',
        autorizar: (socket, nombre) async {
          autorizaciones.add('$socket|$nombre');
          return 'abc:firma';
        },
        alEvento: (evento, datos) => eventos.add((evento, datos)),
        alCambiarConexion: estados.add,
        abrir: (direccion, {origen}) {
          origenUsado = origen;
          return canal;
        },
      )..conectar();

      canal.recibir('pusher:connection_established', datos: {'socket_id': '123.456', 'activity_timeout': 30});
      await pumpEventQueue();
      expect(origenUsado, 'https://sigma.ejemplo');
      expect(autorizaciones, ['123.456|private-usuarios.5']);
      expect(canal.enviados.last, {
        'event': 'pusher:subscribe',
        'data': {'auth': 'abc:firma', 'channel': 'private-usuarios.5'},
      });

      canal.recibir('pusher_internal:subscription_succeeded', canal: 'private-usuarios.5');
      canal.recibir('pusher:ping');
      canal.recibir('notificacion.recibida', canal: 'private-usuarios.5', datos: {'titulo': 'Emergencia en ASC-225'});
      canal.recibir('notificacion.recibida', canal: 'private-usuarios.9', datos: {'titulo': 'De otro usuario'});
      await pumpEventQueue();

      expect(conexion.conectado, isTrue);
      expect(estados, [true]);
      expect(canal.enviados.last['event'], 'pusher:pong');
      expect(eventos, hasLength(1));
      expect(eventos.single.$1, 'notificacion.recibida');
      expect(eventos.single.$2['titulo'], 'Emergencia en ASC-225');
      await conexion.cerrar();
    });

    test('si se cae la conexión, reintenta sola', () async {
      var aperturas = 0;
      late CanalFalso canal;
      final conexion = ConexionTiempoReal(
        direccion: Uri.parse('wss://sigma.ejemplo/app/abc'),
        canal: 'private-usuarios.5',
        autorizar: (_, _) async => 'abc:firma',
        alEvento: (_, _) {},
        abrir: (direccion, {origen}) {
          aperturas++;
          return canal = CanalFalso();
        },
      )..conectar();
      expect(aperturas, 1);

      unawaited(canal.entrada.close());
      await pumpEventQueue();
      expect(conexion.conectado, isFalse);
      await Future<void>.delayed(const Duration(milliseconds: 2500));
      expect(aperturas, 2, reason: 'a los 2 segundos vuelve a conectar');
      await conexion.cerrar();
    });
  });

  group('bandeja de notificaciones', () {
    late List<Map<String, dynamic>> bandeja;
    late List<String> solicitudes;
    late CanalFalso ws;

    Notificaciones crear({String? clave = 'abc'}) {
      solicitudes = [];
      final api = ClienteApi(
        urlBase: 'https://sigma.ejemplo/api/v1',
        http: MockClient((s) async {
          solicitudes.add('${s.method} ${s.url.path}');
          final cuerpo = switch (s.url.path) {
            '/api/v1/notificaciones' => {'datos': bandeja, 'no_leidas': bandeja.where((n) => n['leida'] != true).length},
            '/api/v1/tiempo-real' => {
              'datos': {'clave': clave, 'canal': 'private-usuarios.5'},
            },
            '/api/broadcasting/auth' => {'auth': 'abc:firma'},
            _ => {'mensaje': 'ok'},
          };
          return http.Response(jsonEncode(cuerpo), 200, headers: {'content-type': 'application/json; charset=utf-8'});
        }),
      )..token = 'token';
      return Notificaciones(
        Repositorio(api),
        crearConexion: ({required direccion, required canal, required origen, required autorizar, required alEvento, required alCambiarConexion}) =>
            ConexionTiempoReal(
              direccion: direccion,
              canal: canal,
              origen: origen,
              autorizar: autorizar,
              alEvento: alEvento,
              alCambiarConexion: alCambiarConexion,
              abrir: (_, {origen}) => ws = CanalFalso(),
            ),
      );
    }

    testWidgets('carga la bandeja y anuncia al instante lo que llega por WebSocket', (tester) async {
      bandeja = [_aviso('a', tipo: 'ContratoNotification', leida: true, urgente: false)];
      final notificaciones = crear();
      final anunciadas = <Notificacion>[];
      notificaciones.avisos.listen(anunciadas.add);

      await tester.runAsync(() => notificaciones.iniciar(5));
      expect(notificaciones.lista, hasLength(1));
      expect(notificaciones.noLeidas, 0);
      expect(anunciadas, isEmpty, reason: 'la primera carga no anuncia lo que ya había');

      ws.recibir('pusher:connection_established', datos: {'socket_id': '1.2', 'activity_timeout': 30});
      await tester.runAsync(() => pumpEventQueue());
      ws.recibir('pusher_internal:subscription_succeeded', canal: 'private-usuarios.5');
      await tester.runAsync(() => pumpEventQueue());
      expect(notificaciones.enVivo, isTrue);

      bandeja = [_aviso('b'), ...bandeja];
      ws.recibir('notificacion.recibida', canal: 'private-usuarios.5', datos: {'titulo': 'Personas atrapadas en ASC-225'});
      await tester.runAsync(() => pumpEventQueue(times: 50));

      expect(notificaciones.noLeidas, 1);
      expect(anunciadas.single.titulo, 'Personas atrapadas en ASC-225');
      expect(anunciadas.single.urgente, isTrue);
      expect(anunciadas.single.destino, (recurso: 'emergencias', id: 51));
      // Lo que se abrió con tiempo real se cierra con tiempo real.
      await tester.runAsync(notificaciones.detener);
    });

    testWidgets('sin WebSocket revisa la bandeja cada minuto y también anuncia lo nuevo', (tester) async {
      bandeja = [];
      final notificaciones = crear(clave: null);
      final anunciadas = <Notificacion>[];
      notificaciones.avisos.listen(anunciadas.add);
      await notificaciones.iniciar(5);
      await tester.pump();
      expect(notificaciones.enVivo, isFalse);

      bandeja = [_aviso('c')];
      await tester.pump(const Duration(seconds: 61));
      await tester.pump();
      expect(anunciadas.map((n) => n.id), ['c']);
      await notificaciones.detener();
    });

    testWidgets('la pantalla lista los avisos y marca como leídos', (tester) async {
      bandeja = [_aviso('d', tipo: 'ContratoNotification', urgente: false), _aviso('e', leida: true)];
      final notificaciones = crear(clave: null);
      await tester.runAsync(() => notificaciones.iniciar(5));

      await tester.pumpWidget(
        ChangeNotifierProvider.value(
          value: notificaciones,
          child: const MaterialApp(home: PantallaNotificaciones()),
        ),
      );
      await tester.pump();
      expect(notificaciones.error, isNull);
      expect(find.text('Contrato por vencer'), findsOneWidget);
      expect(find.text('Personas atrapadas en ASC-225'), findsOneWidget);
      expect(find.byKey(const ValueKey('sin-leer')), findsOneWidget);

      await tester.tap(find.text('Marcar leídas'));
      await tester.pump();
      expect(notificaciones.noLeidas, 0);
      expect(find.byKey(const ValueKey('sin-leer')), findsNothing);
      await tester.runAsync(() => pumpEventQueue());
      expect(solicitudes, contains('PATCH /api/v1/notificaciones/leer-todas'));

      await tester.runAsync(notificaciones.detener);
      await tester.pumpWidget(const SizedBox());
    });

    testWidgets('la alerta de una emergencia sale en pantalla con «Ver»', (tester) async {
      final emergencia = Notificacion.desdeJson(_aviso('f'));
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(onPressed: () => mostrarAvisoNotificacion(context, emergencia), child: const Text('llega')),
            ),
          ),
        ),
      );
      await tester.tap(find.text('llega'));
      await tester.pump();
      expect(find.text('Personas atrapadas en ASC-225'), findsOneWidget);
      expect(find.widgetWithText(SnackBarAction, 'Ver'), findsOneWidget);
      await tester.pump(const Duration(seconds: 20));
    });
  });
}
