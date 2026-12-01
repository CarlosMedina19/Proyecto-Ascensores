<?php

namespace App\Support;

use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Reglas del correo de respaldo (perfil y administración de usuarios): opcional, distinto del correo principal
 * de la cuenta y que no esté en uso por otra cuenta, ni como principal ni como respaldo. Así, al recuperar la
 * contraseña con ese correo, solo puede corresponder a una cuenta.
 */
final class CorreoRespaldo
{
    /** Correo en minúsculas y sin espacios; vacío queda en null. */
    public static function normalizar(mixed $valor): ?string
    {
        if (! is_string($valor)) {
            return null;
        }
        $valor = Str::lower(trim($valor));

        return $valor === '' ? null : $valor;
    }

    /**
     * @param  int|null  $usuarioId  la cuenta que se edita (null al crear)
     * @param  string|null  $correoPrincipal  su correo principal, para exigir que sea distinto
     */
    public static function reglas(?int $usuarioId, ?string $correoPrincipal): array
    {
        return [
            'nullable',
            'email',
            'max:255',
            Rule::unique('usuarios', 'correo_respaldo')->ignore($usuarioId),
            Rule::unique('usuarios', 'correo')->ignore($usuarioId),
            function (string $atributo, mixed $valor, \Closure $fallo) use ($correoPrincipal) {
                if ($correoPrincipal && Str::lower((string) $valor) === Str::lower($correoPrincipal)) {
                    $fallo('El correo de respaldo debe ser distinto del correo principal.');
                }
            },
        ];
    }

    public static function mensajes(): array
    {
        return ['correo_respaldo.unique' => 'Ese correo ya está en uso en otra cuenta.'];
    }

    /** Muestra solo el inicio y el dominio (ej. lu***@gmail.com) en la auditoría y los avisos. */
    public static function enmascarar(?string $correo): ?string
    {
        if (! $correo || ! str_contains($correo, '@')) {
            return $correo;
        }
        [$usuario, $dominio] = explode('@', $correo, 2);

        return Str::substr($usuario, 0, 2).'***@'.$dominio;
    }
}
