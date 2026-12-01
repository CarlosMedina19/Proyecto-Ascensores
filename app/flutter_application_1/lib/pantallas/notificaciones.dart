import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../datos/modelos.dart';
import '../estado/notificaciones.dart';
import '../widgets/comunes.dart';
import 'emergencias.dart';
import 'ordenes.dart';

IconData _iconoDe(Notificacion n) {
  if (n.esEmergencia) return Icons.emergency_outlined;
  if (n.esOrden) return Icons.assignment_outlined;
  if (n.tipo.contains('Contrato')) return Icons.description_outlined;
  if (n.tipo.contains('Soporte')) return Icons.support_agent_outlined;
  if (n.tipo.contains('Mantenimiento') || n.tipo.contains('Visita')) return Icons.event_outlined;
  return Icons.notifications_outlined;
}

/// Abre la pantalla del aviso (emergencia u orden) y lo marca como leído.
Future<void> abrirNotificacion(BuildContext context, Notificacion notificacion) async {
  final notificaciones = context.read<Notificaciones>();
  final navegador = Navigator.of(context);
  await notificaciones.marcarLeida(notificacion);
  final destino = notificacion.destino;
  if (destino == null) return;
  await navegador.push(
    MaterialPageRoute(
      builder: (_) => destino.recurso == 'emergencias'
          ? PantallaDetalleEmergencia(emergenciaId: destino.id)
          : PantallaDetalleOrden(ordenId: destino.id),
    ),
  );
}

/// Aviso en pantalla cuando llega una notificación nueva. Las emergencias recién reportadas salen en rojo,
/// más tiempo y con vibración.
void mostrarAvisoNotificacion(BuildContext context, Notificacion notificacion) {
  final esquema = Theme.of(context).colorScheme;
  final urgente = notificacion.urgente;
  if (urgente) HapticFeedback.heavyImpact();
  ScaffoldMessenger.maybeOf(context)
    ?..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        duration: Duration(seconds: urgente ? 15 : 6),
        backgroundColor: urgente ? esquema.error : null,
        content: Row(
          children: [
            Icon(_iconoDe(notificacion), color: urgente ? esquema.onError : null),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(notificacion.titulo, style: TextStyle(fontWeight: FontWeight.w600, color: urgente ? esquema.onError : null)),
                  Text(
                    notificacion.mensaje,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(color: urgente ? esquema.onError : null),
                  ),
                ],
              ),
            ),
          ],
        ),
        action: SnackBarAction(
          label: 'Ver',
          textColor: urgente ? esquema.onError : null,
          onPressed: () => abrirNotificacion(context, notificacion),
        ),
      ),
    );
}

/// Campana con el número de avisos sin leer. Abre la bandeja.
class BotonNotificaciones extends StatelessWidget {
  const BotonNotificaciones({super.key});

  @override
  Widget build(BuildContext context) {
    final noLeidas = context.select<Notificaciones, int>((n) => n.noLeidas);
    return IconButton(
      tooltip: noLeidas > 0 ? 'Notificaciones: $noLeidas sin leer' : 'Notificaciones',
      onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PantallaNotificaciones())),
      icon: Badge(
        isLabelVisible: noLeidas > 0,
        label: Text(noLeidas > 9 ? '9+' : '$noLeidas'),
        child: Icon(noLeidas > 0 ? Icons.notifications : Icons.notifications_none),
      ),
    );
  }
}

/// Bandeja de notificaciones: emergencias, órdenes, mantenimientos y demás avisos del usuario.
class PantallaNotificaciones extends StatefulWidget {
  const PantallaNotificaciones({super.key});

  @override
  State<PantallaNotificaciones> createState() => _PantallaNotificacionesState();
}

class _PantallaNotificacionesState extends State<PantallaNotificaciones> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<Notificaciones>().cargar();
    });
  }

  @override
  Widget build(BuildContext context) {
    final notificaciones = context.watch<Notificaciones>();
    final esquema = Theme.of(context).colorScheme;
    final lista = notificaciones.lista;

    Widget cuerpo;
    if (lista.isEmpty && notificaciones.cargando) {
      cuerpo = const Cargando();
    } else if (lista.isEmpty && notificaciones.error != null) {
      cuerpo = VistaError(mensaje: notificaciones.error!, alReintentar: notificaciones.cargar);
    } else if (lista.isEmpty) {
      cuerpo = ListView(
        children: const [
          EstadoVacio(
            titulo: 'No tiene notificaciones',
            descripcion: 'Aquí verá las emergencias, órdenes y mantenimientos que le corresponden.',
            icono: Icons.notifications_none,
          ),
        ],
      );
    } else {
      cuerpo = ListView.separated(
        padding: const EdgeInsets.symmetric(vertical: 8),
        itemCount: lista.length,
        separatorBuilder: (context, indice) => const Divider(height: 1),
        itemBuilder: (context, i) {
          final n = lista[i];
          final color = n.esEmergencia ? esquema.error : esquema.primary;
          return ListTile(
            leading: CircleAvatar(
              backgroundColor: color.withValues(alpha: 0.12),
              child: Icon(_iconoDe(n), color: color),
            ),
            title: Text(n.titulo, style: TextStyle(fontWeight: n.leida ? FontWeight.w400 : FontWeight.w600)),
            subtitle: Text(
              '${n.mensaje}\n${fechaHora(n.creada)}',
              maxLines: 4,
              overflow: TextOverflow.ellipsis,
            ),
            isThreeLine: true,
            trailing: n.leida
                ? null
                : Semantics(
                    label: 'Sin leer',
                    child: Container(
                      key: const ValueKey('sin-leer'),
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(color: esquema.primary, shape: BoxShape.circle),
                    ),
                  ),
            onTap: () => abrirNotificacion(context, n),
          );
        },
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Notificaciones'),
        actions: [
          if (notificaciones.noLeidas > 0)
            TextButton.icon(
              onPressed: notificaciones.marcarTodas,
              icon: const Icon(Icons.done_all),
              label: const Text('Marcar leídas'),
            ),
        ],
      ),
      body: Column(
        children: [
          if (!notificaciones.enVivo)
            Material(
              color: esquema.surfaceContainerHighest,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Row(
                  children: [
                    Icon(Icons.sync, size: 16, color: esquema.onSurfaceVariant),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Se actualiza cada minuto. Con conexión en vivo, los avisos llegan al instante.',
                        style: TextStyle(fontSize: 12, color: esquema.onSurfaceVariant),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          Expanded(child: RefreshIndicator(onRefresh: notificaciones.cargar, child: cuerpo)),
        ],
      ),
    );
  }
}
