import 'package:web_socket_channel/io.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

/// Android e iOS: el WebSocket envía el Origin del servidor, que Reverb exige (REVERB_ORIGENES).
WebSocketChannel abrirWebSocket(Uri direccion, {String? origen}) =>
    IOWebSocketChannel.connect(direccion, headers: {'Origin': ?origen}, connectTimeout: const Duration(seconds: 15));
