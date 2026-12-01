<?php

namespace App\Notifications;

use App\Models\Usuario;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * RF-001: el enlace de recuperación vence a los 60 minutos y es de un solo uso.
 */
class RestablecerContrasenaNotification extends Notification
{
    /** $cuenta: la cuenta a restablecer cuando el enlace va al correo de respaldo (destinatario sin modelo). */
    public function __construct(public readonly string $token, public readonly ?Usuario $cuenta = null) {}

    public function via(object $notificable): array
    {
        return ['mail'];
    }

    public function toMail(object $notificable): MailMessage
    {
        $cuenta = $this->cuenta ?? $notificable;
        $enlace = config('sigma.url_frontend').'/restablecer-contrasena?'.http_build_query([
            'token' => $this->token,
            'correo' => $cuenta->correo,
        ]);

        $minutos = config('auth.passwords.usuarios.expire');

        return (new MailMessage)
            ->subject('SIGMA — Recuperación de contraseña')
            ->greeting("Hola, {$cuenta->nombre}")
            ->line('Recibimos una solicitud para restablecer la contraseña de su cuenta en SIGMA.')
            ->action('Restablecer contraseña', $enlace)
            ->line("Este enlace vence en {$minutos} minutos y solo puede usarse una vez.")
            ->line('Si usted no hizo esta solicitud, ignore este mensaje.')
            ->salutation('Equipo SIGMA');
    }
}
