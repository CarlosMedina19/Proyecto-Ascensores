<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Aviso de que el usuario tiene una notificación nueva: la campana se actualiza sin recargar y, si es una
 * emergencia, el panel la muestra como alerta con el botón «Ver».
 *
 * Se transmite en el acto (ShouldBroadcastNow) desde el trabajo que entrega la notificación, sin volver a la cola.
 */
class NotificacionRecibida implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public function __construct(
        public int $usuarioId,
        public string $titulo,
        public string $mensaje,
        public string $tipo = '',
        public ?string $enlace = null,
        public bool $urgente = false,
    ) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel("usuarios.{$this->usuarioId}")];
    }

    public function broadcastAs(): string
    {
        return 'notificacion.recibida';
    }

    public function broadcastWith(): array
    {
        return [
            'titulo' => $this->titulo,
            'mensaje' => $this->mensaje,
            'tipo' => $this->tipo,
            'enlace' => $this->enlace,
            'urgente' => $this->urgente,
        ];
    }
}
