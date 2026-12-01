<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificacionResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Bandeja de notificaciones del usuario autenticado (emergencias, órdenes, mantenimientos, contratos…),
 * la usan el panel y la app móvil.
 */
class NotificacionController extends Controller
{
    public function index(Request $solicitud): AnonymousResourceCollection
    {
        $consulta = $solicitud->user()->notifications();
        if ($solicitud->boolean('solo_no_leidas')) {
            $consulta->whereNull('read_at');
        }

        return NotificacionResource::collection(
            $consulta->paginate($this->porPagina($solicitud), ['*'], 'pagina')
        )->additional([
            'no_leidas' => $solicitud->user()->unreadNotifications()->count(),
        ]);
    }

    public function marcarLeida(Request $solicitud, string $notificacion): JsonResponse
    {
        $registro = $solicitud->user()->notifications()->whereKey($notificacion)->firstOrFail();
        $registro->markAsRead();

        return response()->json(['mensaje' => 'Notificación marcada como leída']);
    }

    /**
     * Datos públicos del WebSocket para la app móvil: la clave de Reverb (la misma que lleva el panel compilado).
     * La app se conecta a /app/{clave} en el mismo dominio y se autoriza en /api/broadcasting/auth con su token.
     * Sin Reverb configurado devuelve clave null y la app consulta la bandeja cada minuto.
     */
    public function tiempoReal(): JsonResponse
    {
        $clave = config('broadcasting.default') === 'reverb' ? config('broadcasting.connections.reverb.key') : null;

        return response()->json(['datos' => ['clave' => filled($clave) ? $clave : null, 'canal' => 'private-usuarios.'.auth()->id()]]);
    }

    public function marcarTodasLeidas(Request $solicitud): JsonResponse
    {
        $marcadas = $solicitud->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->json([
            'mensaje' => $marcadas > 0 ? 'Notificaciones marcadas como leídas' : 'No había notificaciones pendientes',
            'marcadas' => $marcadas,
        ]);
    }
}
