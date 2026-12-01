import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../datos/cliente_api.dart';
import '../estado/actualizacion.dart';
import '../estado/preferencias.dart';
import '../estado/sesion.dart';
import '../widgets/aviso_actualizacion.dart';
import '../widgets/comunes.dart';
import 'legal.dart';
import 'soporte.dart';

/// Datos de la cuenta, cambio de contraseña (RF-001), tema y cierre de sesión.
class PantallaPerfil extends StatelessWidget {
  const PantallaPerfil({super.key});

  @override
  Widget build(BuildContext context) {
    final sesion = context.watch<Sesion>();
    final preferencias = context.watch<Preferencias>();
    final usuario = sesion.usuario!;

    return Scaffold(
      appBar: AppBar(title: const Text('Mi perfil')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: Theme.of(context).colorScheme.primary,
                child: Text(
                  usuario.nombre.split(' ').where((p) => p.isNotEmpty).take(2).map((p) => p[0].toUpperCase()).join(),
                  style: TextStyle(color: Theme.of(context).colorScheme.onPrimary, fontWeight: FontWeight.w600, fontSize: 18),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(usuario.nombre, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
                    Text(usuario.correo),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Datos([
            ('Rol', usuario.nombreRol),
            ('Correo de respaldo', usuario.correoRespaldo),
            ('Cliente', usuario.clienteNombre),
            ('Último acceso', fechaHora(usuario.ultimoAcceso)),
            ('Cierre por inactividad', '${sesion.minutosInactividad} min'),
            ('Aceptó términos y datos', fechaHora(usuario.politicasAceptadasEn)),
          ]),
          const SizedBox(height: 18),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.alternate_email),
                  title: const Text('Correo de respaldo'),
                  subtitle: Text(usuario.correoRespaldo ?? 'Para recuperar la contraseña si pierde el acceso a su correo'),
                  trailing: const Icon(Icons.edit_outlined),
                  onTap: () => showDialog<void>(context: context, builder: (_) => _DialogoCorreoRespaldo(actual: usuario.correoRespaldo)),
                ),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.key_outlined),
                  title: const Text('Cambiar contraseña'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PantallaCambiarContrasena())),
                ),
                const Divider(),
                SwitchListTile(
                  secondary: const Icon(Icons.dark_mode_outlined),
                  title: const Text('Modo oscuro'),
                  value: preferencias.modoTema == ThemeMode.dark,
                  onChanged: (oscuro) => preferencias.cambiarTema(oscuro ? ThemeMode.dark : ThemeMode.light),
                ),
                const Divider(),
                const _VersionApp(),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.support_agent_outlined),
                  title: const Text('Soporte técnico'),
                  subtitle: const Text('Fallas, dudas, peticiones, quejas y reclamos'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PantallaSoporte())),
                ),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.policy_outlined),
                  title: const Text('Términos y políticas'),
                  subtitle: const Text('Privacidad, datos personales, cookies y derechos del consumidor'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PantallaLegal())),
                ),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.delete_outline),
                  title: const Text('Solicitar eliminación de mis datos'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const PantallaSoporte(categoriaInicial: 'datos_personales', tipoDatosInicial: 'supresion')),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          OutlinedButton.icon(onPressed: () => sesion.cerrarSesion(), icon: const Icon(Icons.logout), label: const Text('Cerrar sesión')),
          const SizedBox(height: 8),
          Text(
            'Las visitas guardadas en este dispositivo se conservan al cerrar la sesión.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

/// Versión instalada y, en Android, la opción de buscar una nueva.
class _VersionApp extends StatelessWidget {
  const _VersionApp();

  Future<void> _buscar(BuildContext context, Actualizacion actualizacion) async {
    final resultado = await actualizacion.revisar(forzar: true);
    if (!context.mounted) return;
    if (resultado == ResultadoRevision.nueva) {
      await mostrarAvisoActualizacion(context, actualizacion);
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          resultado == ResultadoRevision.alDia
              ? 'Tiene la versión más reciente de SIGMA.'
              : 'No se pudo revisar si hay una versión nueva. Verifique su conexión.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final actualizacion = context.watch<Actualizacion>();
    final instalada = actualizacion.versionInstalada;
    final nueva = actualizacion.disponible;
    final texto = instalada == null ? 'SIGMA' : 'SIGMA $instalada';

    return ListTile(
      leading: const Icon(Icons.system_update_outlined),
      title: const Text('Versión de la app'),
      subtitle: Text(nueva != null ? '$texto · hay una nueva: ${nueva.version}' : texto),
      trailing: !actualizacion.habilitada
          ? null
          : nueva != null
          ? FilledButton.tonal(onPressed: () => mostrarAvisoActualizacion(context, actualizacion), child: const Text('Actualizar'))
          : const Icon(Icons.refresh),
      onTap: actualizacion.habilitada ? () => _buscar(context, actualizacion) : null,
    );
  }
}

/// Agrega, cambia o quita el correo de respaldo (el servidor valida que sea distinto del principal y no esté en otra cuenta).
class _DialogoCorreoRespaldo extends StatefulWidget {
  const _DialogoCorreoRespaldo({this.actual});

  final String? actual;

  @override
  State<_DialogoCorreoRespaldo> createState() => _DialogoCorreoRespaldoState();
}

class _DialogoCorreoRespaldoState extends State<_DialogoCorreoRespaldo> {
  late final _correo = TextEditingController(text: widget.actual ?? '');
  bool _guardando = false;
  String? _error;

  @override
  void dispose() {
    _correo.dispose();
    super.dispose();
  }

  Future<void> _guardar({bool quitar = false}) async {
    final valor = quitar ? null : _correo.text.trim();
    setState(() {
      _guardando = true;
      _error = null;
    });
    try {
      await context.read<Sesion>().guardarCorreoRespaldo(valor == null || valor.isEmpty ? null : valor);
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(valor == null || valor.isEmpty ? 'Correo de respaldo eliminado.' : 'Correo de respaldo guardado.')),
      );
    } on ErrorApi catch (e) {
      if (mounted) setState(() => _error = e.errorDe('correo_respaldo') ?? e.mensaje);
    } finally {
      if (mounted) setState(() => _guardando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Correo de respaldo'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Si pierde el acceso a su correo principal, recupere la contraseña escribiendo este correo: el enlace llegará aquí.'),
          const SizedBox(height: 12),
          TextField(
            controller: _correo,
            keyboardType: TextInputType.emailAddress,
            autocorrect: false,
            decoration: InputDecoration(labelText: 'Correo de respaldo', hintText: 'otro.correo@ejemplo.com', errorText: _error),
          ),
        ],
      ),
      actions: [
        if (widget.actual != null) TextButton(onPressed: _guardando ? null : () => _guardar(quitar: true), child: const Text('Quitar')),
        TextButton(onPressed: _guardando ? null : () => Navigator.of(context).pop(), child: const Text('Cancelar')),
        FilledButton(onPressed: _guardando ? null : _guardar, child: Text(_guardando ? 'Guardando…' : 'Guardar')),
      ],
    );
  }
}

class PantallaCambiarContrasena extends StatefulWidget {
  const PantallaCambiarContrasena({super.key});

  @override
  State<PantallaCambiarContrasena> createState() => _PantallaCambiarContrasenaState();
}

class _PantallaCambiarContrasenaState extends State<PantallaCambiarContrasena> {
  final _actual = TextEditingController();
  final _nueva = TextEditingController();
  final _confirmacion = TextEditingController();
  Map<String, String> _errores = {};
  String? _error;
  bool _enviando = false;

  @override
  void dispose() {
    _actual.dispose();
    _nueva.dispose();
    _confirmacion.dispose();
    super.dispose();
  }

  Future<void> _guardar() async {
    setState(() {
      _enviando = true;
      _errores = {};
      _error = null;
    });
    try {
      final mensaje = await context.read<Sesion>().repositorio.cambiarContrasena(
        actual: _actual.text,
        nueva: _nueva.text,
        confirmacion: _confirmacion.text,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(mensaje)));
      Navigator.of(context).pop();
    } on ErrorApi catch (e) {
      setState(() {
        _errores = {
          for (final c in ['contrasena_actual', 'password'])
            if (e.errorDe(c) != null) c: e.errorDe(c)!,
        };
        if (_errores.isEmpty) _error = e.mensaje;
      });
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Cambiar contraseña')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('Use al menos 8 caracteres, con letras y números. Se cerrarán sus sesiones en otros dispositivos.'),
          const SizedBox(height: 16),
          if (_error != null) Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
          TextField(
            controller: _actual,
            obscureText: true,
            decoration: InputDecoration(labelText: 'Contraseña actual', errorText: _errores['contrasena_actual']),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _nueva,
            obscureText: true,
            decoration: InputDecoration(labelText: 'Nueva contraseña', errorText: _errores['password']),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _confirmacion,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Confirmar nueva contraseña'),
          ),
          const SizedBox(height: 18),
          FilledButton(onPressed: _enviando ? null : _guardar, child: Text(_enviando ? 'Guardando…' : 'Cambiar contraseña')),
        ],
      ),
    );
  }
}
