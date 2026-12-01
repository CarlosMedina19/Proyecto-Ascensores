<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Soporte técnico y protección de datos personales (Ley 1581 de 2012):
 * - solicitudes_soporte: fallas, dudas, PQR y solicitudes sobre datos personales (consulta, actualización,
 *   eliminación, revocatoria), con su plazo de respuesta en días hábiles.
 * - usuarios: cuándo y qué versión de los términos y la política de datos aceptó cada usuario (prueba de la
 *   autorización).
 * - emergencias: cuándo autorizó el tratamiento de su nombre y teléfono quien reportó por el QR.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('solicitudes_soporte', function (Blueprint $tabla) {
            $tabla->id();
            $tabla->string('numero', 20)->unique();
            $tabla->foreignId('usuario_id')->nullable()->constrained('usuarios')->nullOnDelete();
            $tabla->string('nombre', 120);
            $tabla->string('correo', 150)->nullable();
            $tabla->string('telefono', 30)->nullable();
            $tabla->string('documento', 30)->nullable();
            $tabla->string('categoria', 30);
            $tabla->string('tipo_datos', 20)->nullable();
            $tabla->string('asunto', 150);
            $tabla->text('mensaje');
            $tabla->string('estado', 20)->default('abierta');
            $tabla->text('respuesta')->nullable();
            $tabla->foreignId('respondida_por')->nullable()->constrained('usuarios')->nullOnDelete();
            $tabla->timestamp('respondida_en')->nullable();
            $tabla->date('vence_en')->nullable();
            $tabla->string('origen', 10)->default('web');
            $tabla->timestamp('autorizacion_datos_en')->nullable();
            $tabla->timestamps();
            $tabla->index(['estado', 'categoria']);
        });

        Schema::table('usuarios', function (Blueprint $tabla) {
            $tabla->timestamp('politicas_aceptadas_en')->nullable();
            $tabla->string('politicas_version', 20)->nullable();
        });

        Schema::table('emergencias', function (Blueprint $tabla) {
            $tabla->timestamp('autorizacion_datos_en')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('emergencias', fn (Blueprint $tabla) => $tabla->dropColumn('autorizacion_datos_en'));
        Schema::table('usuarios', fn (Blueprint $tabla) => $tabla->dropColumn(['politicas_aceptadas_en', 'politicas_version']));
        Schema::dropIfExists('solicitudes_soporte');
    }
};
