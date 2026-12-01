<?php

namespace Tests\Feature;

use App\Models\Rol;
use App\Models\SolicitudSoporte;
use App\Models\Usuario;
use App\Notifications\SolicitudSoporteNotification;
use App\Services\SoporteService;
use Carbon\CarbonImmutable;
use Database\Seeders\PermisoSeeder;
use Database\Seeders\RolSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Soporte técnico, PQR y datos personales (Ley 1581 de 2012), y aceptación de los términos y la política de datos.
 */
class PruebasSoporteYDatosTest extends TestCase
{
    use RefreshDatabase;

    private Usuario $administrador;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolSeeder::class, PermisoSeeder::class]);
        Notification::fake();
        RateLimiter::clear('soporte-ip|127.0.0.1');
        $this->administrador = $this->crearUsuario('administrador');
    }

    private function crearUsuario(string $rol): Usuario
    {
        return Usuario::factory()->create(['rol_id' => Rol::where('nombre', $rol)->firstOrFail()->id, 'activo' => true]);
    }

    public function test_sin_sesion_se_pide_autorizacion_y_documento_para_una_solicitud_de_datos(): void
    {
        $this->postJson('/api/v1/publico/soporte', [
            'nombre' => 'Laura Gómez', 'correo' => 'laura@ejemplo.co', 'categoria' => 'datos_personales',
            'asunto' => 'Eliminar mis datos', 'mensaje' => 'Reporté una emergencia y quiero que borren mi teléfono.',
        ])->assertUnprocessable()->assertJsonValidationErrors(['autorizacion_datos', 'documento', 'tipo_datos'], 'errores');

        $respuesta = $this->postJson('/api/v1/publico/soporte', [
            'nombre' => 'Laura Gómez', 'correo' => 'laura@ejemplo.co', 'documento' => '1012345678',
            'categoria' => 'datos_personales', 'tipo_datos' => 'supresion', 'autorizacion_datos' => true,
            'asunto' => 'Eliminar mis datos', 'mensaje' => 'Reporté una emergencia y quiero que borren mi teléfono.',
        ])->assertCreated();

        $solicitud = SolicitudSoporte::firstOrFail();
        $this->assertMatchesRegularExpression('/^SOP-\d{4}-00001$/', $solicitud->numero);
        $this->assertSame('web', $solicitud->origen);
        $this->assertNotNull($solicitud->autorizacion_datos_en);
        // Reclamo de datos personales: 15 días hábiles (Ley 1581, art. 15).
        $esperado = app(SoporteService::class)->sumarDiasHabiles(CarbonImmutable::now(), 15)->toDateString();
        $this->assertSame($esperado, $solicitud->vence_en->toDateString());
        $this->assertStringContainsString($solicitud->numero, $respuesta->json('mensaje'));
        Notification::assertSentTo($this->administrador, SolicitudSoporteNotification::class);
    }

    public function test_los_dias_habiles_saltan_fines_de_semana_y_festivos(): void
    {
        $servicio = app(SoporteService::class);
        // Viernes 4 de diciembre de 2026 + 1 día hábil = lunes 7.
        $this->assertSame('2026-12-07', $servicio->sumarDiasHabiles(CarbonImmutable::parse('2026-12-04'), 1)->toDateString());
        // Lunes 7 de diciembre + 1 = miércoles 9 (el 8 es festivo: Inmaculada Concepción).
        $this->assertSame('2026-12-09', $servicio->sumarDiasHabiles(CarbonImmutable::parse('2026-12-07'), 1)->toDateString());
    }

    public function test_cada_usuario_crea_y_ve_solo_sus_solicitudes_y_el_administrador_las_responde(): void
    {
        $tecnico = $this->crearUsuario('tecnico');
        $cliente = $this->crearUsuario('cliente');

        Sanctum::actingAs($tecnico);
        $id = $this->withHeader('X-Origen', 'app')->postJson('/api/v1/soporte', ['categoria' => 'falla', 'asunto' => 'No sube la foto', 'mensaje' => 'La planilla no guarda la foto del cuarto de máquinas.'])
            ->assertCreated()->json('datos.id');
        $this->assertSame('app', SolicitudSoporte::find($id)->origen);
        $this->assertSame($tecnico->nombre, SolicitudSoporte::find($id)->nombre, 'los datos salen del perfil');
        $this->getJson('/api/v1/soporte')->assertForbidden();

        Sanctum::actingAs($cliente);
        $this->assertCount(0, $this->getJson('/api/v1/soporte/mias')->assertOk()->json('datos'), 'no ve las del técnico');

        Sanctum::actingAs($this->administrador);
        $this->getJson('/api/v1/soporte?estado=pendientes')->assertOk()->assertJsonPath('resumen.pendientes', 1);
        $this->patchJson("/api/v1/soporte/{$id}", ['estado' => 'resuelta'])->assertUnprocessable()->assertJsonValidationErrors(['respuesta'], 'errores');
        $this->patchJson("/api/v1/soporte/{$id}", ['estado' => 'resuelta', 'respuesta' => 'Corregido: vuelva a intentarlo.'])->assertOk();

        Notification::assertSentTo($tecnico, SolicitudSoporteNotification::class);
        Sanctum::actingAs($tecnico);
        $mia = $this->getJson('/api/v1/soporte/mias')->json('datos.0');
        $this->assertSame('resuelta', $mia['estado']);
        $this->assertSame('Corregido: vuelva a intentarlo.', $mia['respuesta']);
    }

    public function test_cada_usuario_acepta_los_terminos_y_la_politica_de_datos_una_vez_por_version(): void
    {
        $cliente = $this->crearUsuario('cliente');
        Sanctum::actingAs($cliente);

        $this->getJson('/api/v1/perfil')->assertOk()->assertJsonPath('datos.politicas_pendientes', true);
        $this->postJson('/api/v1/perfil/politicas', [])->assertUnprocessable();
        $this->postJson('/api/v1/perfil/politicas', ['acepto' => true])->assertOk()->assertJsonPath('datos.politicas_pendientes', false);
        $this->assertNotNull($cliente->refresh()->politicas_aceptadas_en);

        // Con una versión nueva de la política se vuelve a pedir.
        config(['sigma.politicas.version' => '2027-01-15']);
        $this->getJson('/api/v1/perfil')->assertJsonPath('datos.politicas_pendientes', true);
    }

    public function test_el_formulario_publico_limita_los_envios(): void
    {
        $datos = ['nombre' => 'Ana', 'correo' => 'ana@ejemplo.co', 'categoria' => 'uso', 'asunto' => 'Duda', 'mensaje' => '¿Cómo funciona?', 'autorizacion_datos' => true];
        foreach (range(1, 3) as $_) {
            $this->postJson('/api/v1/publico/soporte', $datos)->assertCreated();
        }
        $this->postJson('/api/v1/publico/soporte', $datos)->assertStatus(429);
    }
}
