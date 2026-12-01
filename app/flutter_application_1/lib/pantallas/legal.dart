import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../configuracion.dart';
import '../estado/sesion.dart';
import '../widgets/comunes.dart';
import 'soporte.dart';

/// Documentos legales publicados en la página de SIGMA (/legal/…).
const documentosLegales = [
  (slug: 'terminos', titulo: 'Términos y condiciones', icono: Icons.gavel_outlined),
  (slug: 'privacidad', titulo: 'Política de privacidad', icono: Icons.privacy_tip_outlined),
  (slug: 'tratamiento-datos', titulo: 'Política de tratamiento de datos', icono: Icons.shield_outlined),
  (slug: 'cookies', titulo: 'Política de cookies', icono: Icons.cookie_outlined),
  (slug: 'aviso-privacidad', titulo: 'Aviso de privacidad', icono: Icons.info_outline),
  (slug: 'autorizacion-datos', titulo: 'Autorización de tratamiento de datos', icono: Icons.how_to_reg_outlined),
  (slug: 'derechos-consumidor', titulo: 'Derechos del consumidor', icono: Icons.balance_outlined),
  (slug: 'eliminacion-datos', titulo: 'Solicitud de eliminación de datos', icono: Icons.delete_outline),
];

/// Dirección pública del sitio (la de la API sin /api/v1).
Uri direccionSitio(String ruta) {
  final api = Uri.parse(Configuracion.urlApi);
  return Uri(scheme: api.scheme, host: api.host, port: api.hasPort ? api.port : null, path: ruta);
}

/// Abre un documento legal en el navegador del celular.
Future<void> abrirDocumentoLegal(BuildContext context, String slug) async {
  final mensajero = ScaffoldMessenger.maybeOf(context);
  final direccion = direccionSitio('/legal/$slug');
  var abierto = false;
  try {
    abierto = await launchUrl(direccion, mode: LaunchMode.externalApplication);
  } catch (_) {}
  if (!abierto) mensajero?.showSnackBar(SnackBar(content: Text('No se pudo abrir el navegador. Consulte $direccion')));
}

/// Términos, políticas y derechos sobre los datos personales.
class PantallaLegal extends StatelessWidget {
  const PantallaLegal({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Términos y políticas')),
      body: ListView(
        padding: const EdgeInsets.symmetric(vertical: 8),
        children: [
          for (final d in documentosLegales)
            ListTile(
              leading: Icon(d.icono),
              title: Text(d.titulo),
              trailing: const Icon(Icons.open_in_new, size: 18),
              onTap: () => abrirDocumentoLegal(context, d.slug),
            ),
          const Divider(),
          ListTile(
            leading: const Icon(Icons.support_agent_outlined),
            title: const Text('Solicitud sobre mis datos personales'),
            subtitle: const Text('Consultar, corregir o eliminar sus datos, o revocar la autorización.'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const PantallaSoporte(categoriaInicial: 'datos_personales', tipoDatosInicial: 'consulta')),
            ),
          ),
        ],
      ),
    );
  }
}

/// La primera vez que entra (y cuando cambian los documentos), el usuario acepta los términos y autoriza el
/// tratamiento de sus datos (Ley 1581 de 2012). El servidor guarda la fecha y la versión como prueba.
class PantallaAceptarPoliticas extends StatefulWidget {
  const PantallaAceptarPoliticas({super.key});

  @override
  State<PantallaAceptarPoliticas> createState() => _PantallaAceptarPoliticasState();
}

class _PantallaAceptarPoliticasState extends State<PantallaAceptarPoliticas> {
  bool _acepto = false;
  bool _enviando = false;
  String? _error;

  Future<void> _aceptar() async {
    setState(() {
      _enviando = true;
      _error = null;
    });
    try {
      await context.read<Sesion>().aceptarPoliticas();
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final esquema = Theme.of(context).colorScheme;
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const Center(child: LogoSigma(tamano: 56)),
            const SizedBox(height: 20),
            Text('Antes de continuar', style: Theme.of(context).textTheme.headlineSmall, textAlign: TextAlign.center),
            const SizedBox(height: 12),
            const Text(
              'Para usar SIGMA necesitamos que acepte los Términos y condiciones y autorice el tratamiento de sus datos personales '
              'según la Política de tratamiento de datos.',
            ),
            const SizedBox(height: 12),
            for (final punto in const [
              'Usamos sus datos solo para prestar el servicio: cuentas, mantenimientos, emergencias, notificaciones, facturación y soporte.',
              'Puede consultarlos, corregirlos, pedir que los eliminemos o revocar esta autorización desde Soporte técnico.',
              'No vendemos sus datos ni los usamos para publicidad.',
            ])
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.check_circle_outline, size: 18, color: esquema.primary),
                    const SizedBox(width: 8),
                    Expanded(child: Text(punto)),
                  ],
                ),
              ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 4,
              children: [
                for (final slug in const ['terminos', 'tratamiento-datos', 'autorizacion-datos'])
                  TextButton(
                    onPressed: () => abrirDocumentoLegal(context, slug),
                    child: Text(documentosLegales.firstWhere((d) => d.slug == slug).titulo),
                  ),
              ],
            ),
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              value: _acepto,
              onChanged: (valor) => setState(() => _acepto = valor ?? false),
              title: const Text('Acepto los Términos y condiciones y autorizo el tratamiento de mis datos personales.'),
            ),
            if (_error != null) Text(_error!, style: TextStyle(color: esquema.error)),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: _acepto && !_enviando ? _aceptar : null,
              child: Text(_enviando ? 'Guardando…' : 'Aceptar y continuar'),
            ),
            const SizedBox(height: 8),
            OutlinedButton(onPressed: () => context.read<Sesion>().cerrarSesion(), child: const Text('Cerrar sesión')),
          ],
        ),
      ),
    );
  }
}
