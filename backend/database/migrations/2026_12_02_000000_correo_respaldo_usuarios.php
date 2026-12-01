<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Correo de respaldo de cada usuario: si pierde el acceso a su correo principal, puede recuperar la contraseña
 * escribiendo este correo (el enlace llega a esa dirección).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('usuarios', function (Blueprint $tabla) {
            $tabla->string('correo_respaldo', 255)->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('usuarios', function (Blueprint $tabla) {
            $tabla->dropUnique(['correo_respaldo']);
            $tabla->dropColumn('correo_respaldo');
        });
    }
};
