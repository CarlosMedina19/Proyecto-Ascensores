<?php

namespace App\Notifications;

use App\Support\CorreoRespaldo;

/** Aviso al usuario cuando se agrega, cambia o quita su correo de respaldo (por seguridad de la cuenta). */
class CorreoRespaldoNotification extends NotificacionSigma
{
    public function __construct(public ?string $correo, public bool $porAdministrador = false) {}

    public function titulo(): string
    {
        return $this->correo ? 'Correo de respaldo actualizado' : 'Correo de respaldo eliminado';
    }

    public function mensaje(): string
    {
        $quien = $this->porAdministrador ? 'El administrador' : 'Usted';
        $accion = $this->correo
            ? "dejó {$this->enmascarado()} como correo de respaldo. Con él puede recuperar la contraseña."
            : 'quitó el correo de respaldo de su cuenta.';

        return "{$quien} {$accion} Si no reconoce este cambio, cambie su contraseña y avise a soporte.";
    }

    public function enlace(): ?string
    {
        return '/perfil';
    }

    private function enmascarado(): string
    {
        return (string) CorreoRespaldo::enmascarar($this->correo);
    }
}
