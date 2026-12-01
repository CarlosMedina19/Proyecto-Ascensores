<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Solicitud de soporte técnico, PQR o de datos personales (Habeas Data). Se crea desde la página pública,
 * el panel o la app; el administrador la atiende y responde.
 */
class SolicitudSoporte extends Model
{
    protected $table = 'solicitudes_soporte';

    public const CATEGORIAS = [
        'falla' => 'Falla del sistema',
        'uso' => 'Duda de uso',
        'sugerencia' => 'Sugerencia',
        'peticion' => 'Petición',
        'queja' => 'Queja',
        'reclamo' => 'Reclamo',
        'datos_personales' => 'Datos personales',
    ];

    /** Derechos del titular (Ley 1581 de 2012, art. 8). */
    public const TIPOS_DATOS = [
        'consulta' => 'Conocer qué datos míos tienen',
        'actualizacion' => 'Actualizar o corregir mis datos',
        'supresion' => 'Eliminar mis datos',
        'revocatoria' => 'Revocar la autorización',
    ];

    public const ESTADOS = [
        'abierta' => 'Abierta',
        'en_proceso' => 'En proceso',
        'resuelta' => 'Resuelta',
        'cerrada' => 'Cerrada',
    ];

    protected $fillable = [
        'numero', 'usuario_id', 'nombre', 'correo', 'telefono', 'documento', 'categoria', 'tipo_datos', 'asunto',
        'mensaje', 'estado', 'respuesta', 'respondida_por', 'respondida_en', 'vence_en', 'origen', 'autorizacion_datos_en',
    ];

    protected function casts(): array
    {
        return [
            'respondida_en' => 'datetime',
            'vence_en' => 'date',
            'autorizacion_datos_en' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class);
    }

    public function respondidaPor(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'respondida_por');
    }

    /**
     * Días hábiles para responder:
     * - consultas de datos personales, 10 (Ley 1581, art. 14);
     * - reclamos de datos personales (actualizar, eliminar, revocar), 15 (art. 15);
     * - peticiones, quejas y reclamos, 15;
     * - fallas, 1; dudas de uso, 2; las sugerencias no tienen plazo.
     */
    public static function diasHabilesPara(string $categoria, ?string $tipoDatos): ?int
    {
        return match ($categoria) {
            'datos_personales' => $tipoDatos === 'consulta' ? 10 : 15,
            'peticion', 'queja', 'reclamo' => 15,
            'falla' => 1,
            'uso' => 2,
            default => null,
        };
    }

    public function abierta(): bool
    {
        return in_array($this->estado, ['abierta', 'en_proceso'], true);
    }
}
