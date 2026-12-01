<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Autenticacion\CambiarContrasenaRequest;
use App\Http\Requests\Autenticacion\IniciarSesionRequest;
use App\Http\Requests\Autenticacion\RecuperarContrasenaRequest;
use App\Http\Requests\Autenticacion\RestablecerContrasenaRequest;
use App\Http\Resources\UsuarioResource;
use App\Models\Usuario;
use App\Notifications\CorreoRespaldoNotification;
use App\Services\AutenticacionService;
use App\Services\MensajeTextoService;
use App\Services\NotificacionService;
use App\Services\RegistroAuditoriaService;
use App\Support\CorreoRespaldo;
use App\Support\Telefono;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * RF-001: autenticación.
 */
class AutenticacionController extends Controller
{
    public function __construct(
        protected AutenticacionService $servicioAutenticacion
    ) {}

    public function iniciarSesion(IniciarSesionRequest $solicitud): JsonResponse
    {
        $resultado = $this->servicioAutenticacion->iniciarSesion(
            $solicitud->validated('correo'),
            $solicitud->validated('password'),
            $solicitud->validated('dispositivo'),
            $solicitud->validated('dispositivo_confianza'),
        );

        if (isset($resultado['verificacion'])) {
            return response()->json([
                'requiere_verificacion' => true,
                'mensaje' => "Enviamos un código de 6 dígitos a {$resultado['verificacion']['destino']}.",
                ...$resultado['verificacion'],
            ]);
        }

        return $this->respuestaSesion($resultado);
    }

    /** Segundo paso del inicio de sesión: el código que llegó al correo. */
    public function verificarInicioSesion(Request $solicitud): JsonResponse
    {
        $datos = $solicitud->validate([
            'desafio' => ['required', 'string', 'max:100'],
            'codigo' => ['required', 'string', 'max:12'],
            'dispositivo' => ['nullable', 'string', 'max:100'],
        ], [], ['codigo' => 'código']);

        return $this->respuestaSesion($this->servicioAutenticacion->verificarInicioSesion($datos['desafio'], $datos['codigo'], $datos['dispositivo'] ?? null));
    }

    public function reenviarCodigo(Request $solicitud): JsonResponse
    {
        $datos = $solicitud->validate(['desafio' => ['required', 'string', 'max:100'], 'proposito' => ['nullable', 'in:inicio_sesion,recuperacion']]);
        $resultado = ($datos['proposito'] ?? 'inicio_sesion') === 'recuperacion'
            ? $this->servicioAutenticacion->reenviarCodigoTelefono($datos['desafio'])
            : $this->servicioAutenticacion->reenviarCodigoInicioSesion($datos['desafio']);

        return response()->json(['mensaje' => "Enviamos un código nuevo a {$resultado['destino']}.", ...$resultado]);
    }

    private function respuestaSesion(array $resultado): JsonResponse
    {
        return response()->json([
            'usuario' => new UsuarioResource($resultado['usuario']->load(['rol.permisos', 'cliente'])),
            'token_acceso' => $resultado['token'],
            'tipo_token' => 'Bearer',
            'minutos_inactividad' => config('sigma.sesion.minutos_inactividad'),
            // Llave de este dispositivo: se envía en los próximos ingresos para no pedir de nuevo el código.
            ...(isset($resultado['confianza']) ? ['dispositivo_confianza' => $resultado['confianza']] : []),
        ]);
    }

    public function olvidarDispositivos(Request $solicitud): JsonResponse
    {
        $borrados = $this->servicioAutenticacion->olvidarDispositivos($solicitud->user());

        return response()->json(['mensaje' => $borrados
            ? 'Listo: en el próximo ingreso cada dispositivo volverá a pedir el código.'
            : 'No había dispositivos de confianza guardados.']);
    }

    public function cerrarSesion(Request $solicitud): JsonResponse
    {
        $this->servicioAutenticacion->cerrarSesion($solicitud->user());

        return response()->json(['mensaje' => 'Sesión cerrada correctamente.']);
    }

    public function perfil(Request $solicitud): UsuarioResource
    {
        return new UsuarioResource($solicitud->user()->load(['rol.permisos', 'cliente'])->loadCount(['dispositivosConfianza' => fn ($c) => $c->where('expira_en', '>', now())]));
    }

    /** Acepta los términos y autoriza el tratamiento de datos (Ley 1581 de 2012): queda la fecha y la versión. */
    public function aceptarPoliticas(Request $solicitud): UsuarioResource
    {
        $solicitud->validate(['acepto' => ['accepted']], ['acepto.accepted' => 'Debe aceptar los términos y la política de datos para continuar.']);
        $solicitud->user()->forceFill(['politicas_aceptadas_en' => now(), 'politicas_version' => config('sigma.politicas.version')])->save();

        return $this->perfil($solicitud);
    }

    public function cambiarContrasena(CambiarContrasenaRequest $solicitud): JsonResponse
    {
        $this->servicioAutenticacion->cambiarContrasena(
            $solicitud->user(),
            $solicitud->validated('contrasena_actual'),
            $solicitud->validated('password')
        );

        return response()->json(['mensaje' => 'Contraseña actualizada. Se cerraron las demás sesiones abiertas.']);
    }

    public function recuperarContrasena(RecuperarContrasenaRequest $solicitud): JsonResponse
    {
        $this->servicioAutenticacion->enviarEnlaceRecuperacion($solicitud->validated('correo'));

        return response()->json([
            'mensaje' => 'Si el correo está registrado (como principal o de respaldo), recibirá un enlace para restablecer la contraseña.',
        ]);
    }

    /** Opciones de acceso para las pantallas públicas: si la recuperación por celular está disponible. */
    public function accesoPublico(MensajeTextoService $sms): JsonResponse
    {
        return response()->json(['datos' => ['sms_disponible' => $sms->disponible()]]);
    }

    /** Recuperación con el número de teléfono (paso 1): envía un código por SMS. */
    public function recuperarConTelefono(Request $solicitud): JsonResponse
    {
        // Sin operador de SMS en producción no se envía nada (la respuesta es la misma para cualquier número).
        abort_unless(app(MensajeTextoService::class)->disponible(), 503, 'La recuperación por celular no está disponible. Recupere la contraseña por correo.');
        $datos = $solicitud->validate(['telefono' => ['required', 'string', 'max:20']], [], ['telefono' => 'número de celular']);
        if (Telefono::normalizar($datos['telefono']) === null) {
            throw ValidationException::withMessages(['telefono' => 'Escriba un celular colombiano de 10 dígitos (ej. 300 123 4567).']);
        }
        $resultado = $this->servicioAutenticacion->enviarCodigoTelefono($datos['telefono']);

        return response()->json([
            'mensaje' => "Si el número {$resultado['destino']} está registrado, recibirá un SMS con un código de 6 dígitos.",
            ...$resultado,
        ]);
    }

    /** Recuperación con el número de teléfono (paso 2): código del SMS y contraseña nueva. */
    public function restablecerConTelefono(Request $solicitud): JsonResponse
    {
        $datos = $solicitud->validate([
            'desafio' => ['required', 'string', 'max:100'],
            'codigo' => ['required', 'string', 'max:12'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)->letters()->numbers()],
        ], [], ['codigo' => 'código', 'password' => 'nueva contraseña']);
        $this->servicioAutenticacion->restablecerConTelefono($datos['desafio'], $datos['codigo'], $datos['password']);

        return response()->json(['mensaje' => 'Contraseña restablecida. Ya puede iniciar sesión.']);
    }

    /** Datos propios que el usuario puede cambiar: por ahora, su celular. */
    /** Celular y correo de respaldo del propio usuario: cada uno cambia solo si viene en la solicitud. */
    public function actualizarPerfil(Request $solicitud): UsuarioResource
    {
        $usuario = $solicitud->user();
        if ($solicitud->exists('correo_respaldo')) {
            $solicitud->merge(['correo_respaldo' => CorreoRespaldo::normalizar($solicitud->input('correo_respaldo'))]);
        }
        $datos = $solicitud->validate([
            'telefono' => ['sometimes', 'nullable', 'string', 'max:20'],
            'correo_respaldo' => ['sometimes', ...CorreoRespaldo::reglas($usuario->id, $usuario->correo)],
        ], CorreoRespaldo::mensajes(), ['telefono' => 'celular', 'correo_respaldo' => 'correo de respaldo']);

        $cambios = [];
        $auditoria = [];
        if (array_key_exists('telefono', $datos)) {
            $telefono = filled($datos['telefono']) ? Telefono::normalizar($datos['telefono']) : null;
            if (filled($datos['telefono']) && $telefono === null) {
                throw ValidationException::withMessages(['telefono' => 'Escriba un celular colombiano de 10 dígitos (ej. 300 123 4567).']);
            }
            if ($telefono && Usuario::where('telefono', $telefono)->whereKeyNot($usuario->id)->exists()) {
                throw ValidationException::withMessages(['telefono' => 'Ese celular ya está registrado en otra cuenta.']);
            }
            $cambios['telefono'] = $telefono;
            $auditoria['telefono'] = Telefono::enmascarar($telefono);
        }
        if (array_key_exists('correo_respaldo', $datos)) {
            $cambios['correo_respaldo'] = $datos['correo_respaldo'];
            $auditoria['correo_respaldo'] = CorreoRespaldo::enmascarar($datos['correo_respaldo']);
        }

        $usuario->forceFill($cambios)->save();
        RegistroAuditoriaService::registrar('perfil_actualizado', $usuario, $auditoria, $usuario->id, 'autenticacion');
        if ($usuario->wasChanged('correo_respaldo')) {
            app(NotificacionService::class)->enviar(
                [$usuario],
                new CorreoRespaldoNotification($usuario->correo_respaldo),
                'correo_respaldo_'.now()->format('YmdHis'),
                'usuario',
                $usuario->id,
            );
        }

        return new UsuarioResource($usuario->load(['rol.permisos', 'cliente']));
    }

    public function cambiarDobleFactor(Request $solicitud): JsonResponse
    {
        $datos = $solicitud->validate(['activo' => ['required', 'boolean'], 'password' => ['required', 'string', 'max:255']], [], ['password' => 'contraseña']);
        $this->servicioAutenticacion->cambiarDobleFactor($solicitud->user(), (bool) $datos['activo'], $datos['password']);

        return response()->json([
            'mensaje' => $datos['activo']
                ? 'Verificación en dos pasos activada: al iniciar sesión le pediremos un código enviado a su correo.'
                : 'Verificación en dos pasos desactivada.',
            'doble_factor' => (bool) $datos['activo'],
        ]);
    }

    public function restablecerContrasena(RestablecerContrasenaRequest $solicitud): JsonResponse
    {
        $this->servicioAutenticacion->restablecerContrasena(
            $solicitud->validated('correo'),
            $solicitud->validated('token'),
            $solicitud->validated('password')
        );

        return response()->json(['mensaje' => 'Contraseña restablecida. Ya puede iniciar sesión.']);
    }

    /**
     * Enlace firmado enviado por correo al crear el usuario.
     */
    public function verificarCorreo(Usuario $usuario, string $hash): RedirectResponse
    {
        abort_unless(hash_equals(sha1($usuario->correo), $hash), 403, 'El enlace de verificación no es válido.');

        if ($usuario->correo_verificado_en === null) {
            $usuario->forceFill(['correo_verificado_en' => now()])->save();
            RegistroAuditoriaService::registrar('correo_verificado', $usuario, [], $usuario->id, 'autenticacion');
        }

        return redirect()->away(config('sigma.url_frontend').'/iniciar-sesion?verificado=1');
    }
}
