<?php

namespace Tests\Feature;

use App\Models\Rol;
use App\Models\Usuario;
use App\Notifications\CorreoRespaldoNotification;
use App\Notifications\RestablecerContrasenaNotification;
use Database\Seeders\PermisoSeeder;
use Database\Seeders\RolSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Correo de respaldo de cada usuario: se configura en el perfil o lo pone el administrador, y sirve para recuperar la contraseña. */
class PruebasCorreoRespaldoTest extends TestCase
{
    use RefreshDatabase;

    private Usuario $tecnico;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolSeeder::class, PermisoSeeder::class]);
        Notification::fake();
        RateLimiter::clear('recuperar-contrasena');
        $this->tecnico = $this->crearUsuario('tecnico', ['correo' => 'andres@sigma.co', 'telefono' => '3001112233']);
    }

    private function crearUsuario(string $rol, array $datos = []): Usuario
    {
        return Usuario::factory()->create($datos + ['rol_id' => Rol::where('nombre', $rol)->firstOrFail()->id, 'activo' => true]);
    }

    public function test_el_usuario_pone_su_correo_de_respaldo_sin_tocar_el_celular_y_se_le_avisa(): void
    {
        Sanctum::actingAs($this->tecnico);

        $this->patchJson('/api/v1/perfil', ['correo_respaldo' => '  Andres.Personal@Gmail.com '])
            ->assertOk()
            ->assertJsonPath('datos.correo_respaldo', 'andres.personal@gmail.com')
            ->assertJsonPath('datos.telefono', '3001112233');

        Notification::assertSentTo($this->tecnico, CorreoRespaldoNotification::class);
        $this->assertDatabaseHas('registros_auditoria', ['accion' => 'perfil_actualizado']);

        // Quitarlo también se puede.
        $this->patchJson('/api/v1/perfil', ['correo_respaldo' => ''])->assertOk()->assertJsonPath('datos.correo_respaldo', null);
    }

    public function test_el_respaldo_debe_ser_distinto_del_principal_y_no_estar_en_otra_cuenta(): void
    {
        $otro = $this->crearUsuario('cliente', ['correo' => 'lucia@sigma.co', 'correo_respaldo' => 'lucia.casa@gmail.com']);
        Sanctum::actingAs($this->tecnico);

        $this->patchJson('/api/v1/perfil', ['correo_respaldo' => 'ANDRES@sigma.co'])->assertUnprocessable()->assertJsonValidationErrors(['correo_respaldo'], 'errores');
        $this->patchJson('/api/v1/perfil', ['correo_respaldo' => $otro->correo])->assertUnprocessable()->assertJsonValidationErrors(['correo_respaldo'], 'errores');
        $this->patchJson('/api/v1/perfil', ['correo_respaldo' => 'lucia.casa@gmail.com'])->assertUnprocessable()->assertJsonValidationErrors(['correo_respaldo'], 'errores');
        $this->patchJson('/api/v1/perfil', ['correo_respaldo' => 'no-es-correo'])->assertUnprocessable();
    }

    public function test_con_el_correo_de_respaldo_el_enlace_de_recuperacion_llega_a_esa_direccion(): void
    {
        $this->tecnico->forceFill(['correo_respaldo' => 'andres.personal@gmail.com'])->save();

        $this->postJson('/api/v1/recuperar-contrasena', ['correo' => 'Andres.Personal@gmail.com'])->assertOk();

        Notification::assertSentTo(new AnonymousNotifiable, RestablecerContrasenaNotification::class, function ($aviso, $canales, $destino) {
            $correo = $aviso->toMail($destino);

            return $destino->routes['mail'] === 'andres.personal@gmail.com'
                && $aviso->cuenta->is($this->tecnico)
                && str_contains($correo->actionUrl, 'correo='.urlencode('andres@sigma.co'));
        });
        Notification::assertNotSentTo($this->tecnico, RestablecerContrasenaNotification::class);
    }

    public function test_con_el_correo_principal_sigue_igual_y_un_correo_desconocido_no_revela_nada(): void
    {
        $this->postJson('/api/v1/recuperar-contrasena', ['correo' => 'andres@sigma.co'])->assertOk();
        Notification::assertSentTo($this->tecnico, RestablecerContrasenaNotification::class);

        $mensaje = $this->postJson('/api/v1/recuperar-contrasena', ['correo' => 'nadie@ejemplo.co'])->assertOk()->json('mensaje');
        $this->assertStringContainsString('Si el correo está registrado', $mensaje);
    }

    public function test_el_administrador_pone_el_correo_de_respaldo_al_crear_y_editar(): void
    {
        $administrador = $this->crearUsuario('administrador');
        Sanctum::actingAs($administrador);
        $rol = Rol::where('nombre', 'tecnico')->value('id');

        $id = $this->postJson('/api/v1/usuarios', [
            'nombre' => 'Marta Ríos', 'correo' => 'marta@sigma.co', 'password' => 'Clave2026', 'rol_id' => $rol,
            'correo_respaldo' => 'marta.rios@gmail.com',
        ])->assertCreated()->assertJsonPath('datos.correo_respaldo', 'marta.rios@gmail.com')->json('datos.id');

        $this->putJson("/api/v1/usuarios/{$id}", ['correo_respaldo' => 'marta@sigma.co'])->assertUnprocessable()->assertJsonValidationErrors(['correo_respaldo'], 'errores');
        $this->putJson("/api/v1/usuarios/{$id}", ['correo_respaldo' => 'marta.casa@gmail.com'])->assertOk()->assertJsonPath('datos.correo_respaldo', 'marta.casa@gmail.com');
        Notification::assertSentTo(Usuario::find($id), CorreoRespaldoNotification::class, fn ($aviso) => $aviso->porAdministrador);

        // Un correo principal nuevo no puede ser el respaldo de otra cuenta.
        $this->putJson("/api/v1/usuarios/{$this->tecnico->id}", ['correo' => 'marta.casa@gmail.com'])->assertUnprocessable()->assertJsonValidationErrors(['correo'], 'errores');
    }
}
