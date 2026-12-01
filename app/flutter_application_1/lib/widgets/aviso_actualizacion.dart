import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../estado/actualizacion.dart';

/// Revisa si hay una versión nueva de la app al abrirla y al volver a ella, y la anuncia con un diálogo.
class VigilanteActualizacion extends StatefulWidget {
  const VigilanteActualizacion({super.key, required this.child});

  final Widget child;

  @override
  State<VigilanteActualizacion> createState() => _VigilanteActualizacionState();
}

class _VigilanteActualizacionState extends State<VigilanteActualizacion> with WidgetsBindingObserver {
  Timer? _primera;
  bool _mostrando = false;

  @override
  void initState() {
    super.initState();
    if (!context.read<Actualizacion>().habilitada) return;
    WidgetsBinding.instance.addObserver(this);
    // Unos segundos después de abrir, cuando ya pasaron las puertas de bienvenida.
    _primera = Timer(const Duration(seconds: 3), _revisar);
  }

  @override
  void dispose() {
    _primera?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState estado) {
    if (estado == AppLifecycleState.resumed) _revisar();
  }

  Future<void> _revisar() async {
    if (_mostrando) return;
    final actualizacion = context.read<Actualizacion>();
    await actualizacion.revisar();
    if (!mounted || _mostrando || !await actualizacion.debeAvisar() || !mounted) return;
    _mostrando = true;
    await mostrarAvisoActualizacion(context, actualizacion);
    _mostrando = false;
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

/// Diálogo de la versión nueva: «Descargar» abre el APK en el navegador y «Más tarde» deja de avisar por un día.
/// Si la versión es obligatoria no se puede cerrar sin descargar.
Future<void> mostrarAvisoActualizacion(BuildContext context, Actualizacion actualizacion) async {
  final nueva = actualizacion.disponible;
  if (nueva == null) return;
  final obligatoria = actualizacion.obligatoria;
  final instalada = actualizacion.versionInstalada ?? 'anterior';
  final tema = Theme.of(context);

  final descargar = await showDialog<bool>(
    context: context,
    barrierDismissible: !obligatoria,
    builder: (contexto) => PopScope(
      canPop: !obligatoria,
      child: AlertDialog(
        icon: const Icon(Icons.system_update_outlined),
        title: Text(obligatoria ? 'Actualice SIGMA para continuar' : 'Nueva versión de SIGMA'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                obligatoria
                    ? 'Su versión ($instalada) ya no es compatible. Descargue la ${nueva.version} para seguir usando la app.'
                    : 'Ya está disponible la versión ${nueva.version}. Usted tiene la $instalada.',
              ),
              if (nueva.novedades.isNotEmpty) ...[
                const SizedBox(height: 12),
                Text('Novedades', style: tema.textTheme.titleSmall),
                const SizedBox(height: 4),
                for (final novedad in nueva.novedades)
                  Padding(padding: const EdgeInsets.only(bottom: 2), child: Text('• $novedad')),
              ],
              const SizedBox(height: 12),
              Text(
                'Abra el archivo descargado y toque «Instalar». Se instala encima de la actual: no pierde sus datos.',
                style: tema.textTheme.bodySmall?.copyWith(color: tema.colorScheme.onSurfaceVariant),
              ),
            ],
          ),
        ),
        actions: [
          if (!obligatoria) TextButton(onPressed: () => Navigator.of(contexto).pop(false), child: const Text('Más tarde')),
          FilledButton.icon(
            onPressed: () => Navigator.of(contexto).pop(true),
            icon: const Icon(Icons.download_outlined),
            label: const Text('Descargar'),
          ),
        ],
      ),
    ),
  );

  if (descargar == true) {
    // Mientras descarga e instala no se repite el aviso (la obligatoria sí vuelve, hasta que se instale).
    unawaited(actualizacion.posponer(por: const Duration(hours: 1)));
    final abierto = await abrirDescarga(nueva.url);
    if (!abierto && context.mounted) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(content: Text('No se pudo abrir el navegador. Descargue la app en ${nueva.url.host}.')),
      );
    }
  } else if (!obligatoria) {
    await actualizacion.posponer();
  }
}

/// Abre la descarga del APK en el navegador del celular.
Future<bool> abrirDescarga(Uri url) async {
  try {
    return await launchUrl(url, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}
