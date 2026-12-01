import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../datos/cliente_api.dart';
import '../datos/modelos.dart';
import '../estado/sesion.dart';
import '../widgets/comunes.dart';
import 'legal.dart';

const categoriasSoporte = {
  'falla': 'Falla del sistema',
  'uso': 'Duda de uso',
  'sugerencia': 'Sugerencia',
  'peticion': 'Petición',
  'queja': 'Queja',
  'reclamo': 'Reclamo',
  'datos_personales': 'Datos personales',
};

/// Derechos del titular (Ley 1581 de 2012, art. 8).
const tiposDatos = {
  'consulta': 'Conocer qué datos míos tienen',
  'actualizacion': 'Actualizar o corregir mis datos',
  'supresion': 'Eliminar mis datos',
  'revocatoria': 'Revocar la autorización',
};

/// Soporte técnico: nueva solicitud (fallas, dudas, PQR, datos personales) y las solicitudes del usuario con su
/// respuesta. El administrador las atiende en el panel web.
class PantallaSoporte extends StatefulWidget {
  const PantallaSoporte({super.key, this.categoriaInicial, this.tipoDatosInicial});

  final String? categoriaInicial;
  final String? tipoDatosInicial;

  @override
  State<PantallaSoporte> createState() => _PantallaSoporteState();
}

class _PantallaSoporteState extends State<PantallaSoporte> {
  final _formulario = GlobalKey<FormState>();
  final _asunto = TextEditingController();
  final _mensaje = TextEditingController();
  final _documento = TextEditingController();
  late String? _categoria = widget.categoriaInicial;
  late String? _tipoDatos = widget.tipoDatosInicial;
  bool _enviando = false;
  String? _error;
  Map<String, List<String>> _errores = const {};
  late Future<List<SolicitudSoporte>> _mias;

  @override
  void initState() {
    super.initState();
    _mias = context.read<Sesion>().repositorio.misSolicitudesSoporte();
  }

  @override
  void dispose() {
    _asunto.dispose();
    _mensaje.dispose();
    _documento.dispose();
    super.dispose();
  }

  bool get _esDatos => _categoria == 'datos_personales';

  Future<void> _enviar() async {
    if (!_formulario.currentState!.validate()) return;
    setState(() {
      _enviando = true;
      _error = null;
      _errores = const {};
    });
    try {
      final r = await context.read<Sesion>().repositorio.enviarSoporte(
        categoria: _categoria!,
        asunto: _asunto.text.trim().isEmpty && _esDatos ? tiposDatos[_tipoDatos]! : _asunto.text.trim(),
        mensaje: _mensaje.text.trim(),
        tipoDatos: _esDatos ? _tipoDatos : null,
        documento: _esDatos ? _documento.text.trim() : null,
      );
      if (!mounted) return;
      _asunto.clear();
      _mensaje.clear();
      _documento.clear();
      final mias = context.read<Sesion>().repositorio.misSolicitudesSoporte();
      setState(() {
        _mias = mias;
      });
      await showDialog<void>(
        context: context,
        builder: (contexto) => AlertDialog(
          icon: const Icon(Icons.check_circle_outline),
          title: const Text('Recibimos su solicitud'),
          content: Text(r.mensaje),
          actions: [FilledButton(onPressed: () => Navigator.of(contexto).pop(), child: const Text('Entendido'))],
        ),
      );
    } on ErrorApi catch (e) {
      if (mounted) {
        setState(() {
          _error = e.mensaje;
          _errores = e.errores;
        });
      }
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final esquema = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Soporte técnico')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Cuéntenos qué pasa: fallas, dudas, sugerencias, peticiones, quejas, reclamos o solicitudes sobre sus datos. '
            'Le damos un número de seguimiento y aquí verá la respuesta.',
            style: TextStyle(color: esquema.onSurfaceVariant),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formulario,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    DropdownButtonFormField<String>(
                      initialValue: _categoria,
                      decoration: InputDecoration(labelText: 'Tipo de solicitud', errorText: _errores['categoria']?.first),
                      items: [for (final e in categoriasSoporte.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
                      onChanged: (valor) => setState(() {
                        _categoria = valor;
                        if (_esDatos) _tipoDatos ??= 'consulta';
                      }),
                      validator: (valor) => valor == null ? 'Elija el tipo de solicitud.' : null,
                    ),
                    if (_esDatos) ...[
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String>(
                        initialValue: _tipoDatos,
                        decoration: InputDecoration(labelText: '¿Qué quiere hacer con sus datos?', errorText: _errores['tipo_datos']?.first),
                        items: [for (final e in tiposDatos.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
                        onChanged: (valor) => setState(() => _tipoDatos = valor),
                        validator: (valor) => valor == null ? 'Elija qué quiere hacer.' : null,
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _documento,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          labelText: 'Número de documento',
                          helperText: 'Lo usamos para verificar que los datos son suyos.',
                          errorText: _errores['documento']?.first,
                        ),
                        validator: (valor) => (valor ?? '').trim().isEmpty ? 'Escriba su número de documento.' : null,
                      ),
                    ],
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _asunto,
                      maxLength: 150,
                      decoration: InputDecoration(labelText: _esDatos ? 'Asunto (opcional)' : 'Asunto', errorText: _errores['asunto']?.first),
                      validator: (valor) => !_esDatos && (valor ?? '').trim().isEmpty ? 'Escriba el asunto.' : null,
                    ),
                    TextFormField(
                      controller: _mensaje,
                      maxLines: 4,
                      maxLength: 3000,
                      decoration: InputDecoration(
                        labelText: _esDatos ? 'Detalle de su solicitud' : 'Cuéntenos qué pasa',
                        alignLabelWithHint: true,
                        errorText: _errores['mensaje']?.first,
                      ),
                      validator: (valor) => (valor ?? '').trim().isEmpty ? 'Cuéntenos qué necesita.' : null,
                    ),
                    if (_error != null && _errores.isEmpty) ...[
                      Text(_error!, style: TextStyle(color: esquema.error)),
                      const SizedBox(height: 8),
                    ],
                    FilledButton.icon(
                      onPressed: _enviando ? null : _enviar,
                      icon: const Icon(Icons.send_outlined),
                      label: Text(_enviando ? 'Enviando…' : 'Enviar solicitud'),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),
          TextButton.icon(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PantallaLegal())),
            icon: const Icon(Icons.policy_outlined),
            label: const Text('Términos, políticas y derechos sobre sus datos'),
          ),
          const SizedBox(height: 8),
          Text('Mis solicitudes', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          FutureBuilder<List<SolicitudSoporte>>(
            future: _mias,
            builder: (context, estado) {
              if (estado.connectionState != ConnectionState.done) return const Cargando();
              if (estado.hasError) return Text('${estado.error}', style: TextStyle(color: esquema.error));
              final lista = estado.data ?? const [];
              if (lista.isEmpty) {
                return const EstadoVacio(
                  titulo: 'Aún no tiene solicitudes',
                  descripcion: 'Cuando envíe una, verá aquí su estado y nuestra respuesta.',
                  icono: Icons.support_agent_outlined,
                );
              }
              return Column(children: [for (final s in lista) _TarjetaSolicitud(solicitud: s)]);
            },
          ),
        ],
      ),
    );
  }
}

class _TarjetaSolicitud extends StatelessWidget {
  const _TarjetaSolicitud({required this.solicitud});

  final SolicitudSoporte solicitud;

  @override
  Widget build(BuildContext context) {
    final s = solicitud;
    final esquema = Theme.of(context).colorScheme;
    final color = s.abierta ? esquema.tertiary : esquema.primary;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(child: Text(s.numero, style: const TextStyle(fontWeight: FontWeight.w600))),
                Chip(
                  label: Text(s.estadoNombre),
                  visualDensity: VisualDensity.compact,
                  side: BorderSide(color: color),
                  labelStyle: TextStyle(color: color),
                ),
              ],
            ),
            Text(s.asunto),
            Text(
              [s.categoriaNombre, ?s.tipoDatosNombre, fechaHora(s.creada), if (s.abierta && s.venceEn != null) 'respuesta antes del ${fecha(s.venceEn)}'].join(' · '),
              style: TextStyle(fontSize: 12, color: esquema.onSurfaceVariant),
            ),
            if (s.respuesta != null && s.respuesta!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text('Respuesta: ${s.respuesta}'),
            ],
          ],
        ),
      ),
    );
  }
}
