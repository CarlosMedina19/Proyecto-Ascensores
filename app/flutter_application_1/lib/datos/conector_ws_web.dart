import 'package:web_socket_channel/web_socket_channel.dart';

/// Versión web (prototipo): el navegador pone el Origin por su cuenta.
WebSocketChannel abrirWebSocket(Uri direccion, {String? origen}) => WebSocketChannel.connect(direccion);
