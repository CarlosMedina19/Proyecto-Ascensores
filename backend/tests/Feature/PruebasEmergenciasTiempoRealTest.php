<?php

namespace Tests\Feature;

use App\Events\NotificacionRecibida;
use App\Models\Cliente;
use App\Models\Emergencia;
use App\Models\Equipo;
use App\Models\Rol;
use App\Models\Tecnico;
use App\Models\Usuario;
use Database\Seeders\PermisoSeeder;
use Database\Seeders\RolSeeder;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

/**
 * Cada emergencia llega en vivo (WebSocket) a la campana del administrador, del supervisor, de los coordinadores
 * y de los usuarios del cliente dueño del ascensor, sin recargar la página.
 */
class PruebasEmergenciasTiempoRealTest extends TestCase
{
    use RefreshDatabase;

    private Equipo $equipo;

    /** @var array<string, Usuario> */
    private array $usuarios = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolSeeder::class, PermisoSeeder::class]);
        Event::fake([NotificacionRecibida::class]);
        RateLimiter::clear('qr-ip|127.0.0.1');

        $propio = Cliente::create(['tipo' => 'juridica', 'nombre' => 'Conjunto Mirador', 'nit' => '900123456-1', 'estado' => true]);
        $otro = Cliente::create(['tipo' => 'juridica', 'nombre' => 'Torre Norte', 'nit' => '900765432-1', 'estado' => true]);
        $edificio = $propio->edificios()->create([
            'tipo' => 'residencial', 'nombre' => 'Torre A', 'direccion' => 'Calle 10 # 5-20', 'ciudad' => 'Bogotá',
            'nombre_contacto' => 'Ana Torres', 'telefono_contacto' => '3001112233',
        ]);
        $this->equipo = $edificio->equipos()->create(['codigo' => 'ASC-100', 'tipo' => 'ascensor', 'estado' => 'activo']);

        foreach (['administrador', 'supervisor', 'coordinador', 'tecnico', 'contador'] as $rol) {
            $this->usuarios[$rol] = $this->crearUsuario($rol);
        }
        $this->usuarios['cliente'] = $this->crearUsuario('cliente', ['cliente_id' => $propio->id]);
        $this->usuarios['otro_cliente'] = $this->crearUsuario('cliente', ['cliente_id' => $otro->id]);
        $this->usuarios['inactivo'] = $this->crearUsuario('administrador', ['activo' => false]);
    }

    private function crearUsuario(string $rol, array $datos = []): Usuario
    {
        return Usuario::factory()->create($datos + ['rol_id' => Rol::where('nombre', $rol)->firstOrFail()->id, 'activo' => true]);
    }

    /** @return list<int> usuarios a los que se les anunció en vivo */
    private function anunciados(): array
    {
        return Event::dispatched(NotificacionRecibida::class)->map(fn ($e) => $e[0]->usuarioId)->unique()->sort()->values()->all();
    }

    private function ids(string ...$roles): array
    {
        return collect($roles)->map(fn ($r) => $this->usuarios[$r]->id)->sort()->values()->all();
    }

    public function test_la_emergencia_llega_en_vivo_al_admin_supervisor_coordinador_y_cliente_del_ascensor(): void
    {
        $this->postJson("/api/v1/publico/ascensores/{$this->equipo->codigo_qr}/reportes", [
            'tipo' => 'atrapamiento', 'reportante_nombre' => 'Portería', 'reportante_telefono' => '3001234567', 'autorizacion_datos' => true,
        ])->assertCreated();
        $emergencia = Emergencia::firstOrFail();

        $this->assertSame($this->ids('administrador', 'supervisor', 'coordinador', 'cliente'), $this->anunciados());

        Event::assertDispatched(NotificacionRecibida::class, fn (NotificacionRecibida $e) => $e->usuarioId === $this->usuarios['administrador']->id
            && $e->tipo === 'EmergenciaNotification'
            && $e->urgente
            && $e->enlace === "/emergencias/{$emergencia->id}"
            && str_contains($e->titulo, 'Personas atrapadas en ASC-100'));

        // También queda en el buzón de la campana de cada uno.
        foreach (['administrador', 'supervisor', 'coordinador', 'cliente'] as $rol) {
            $this->assertSame(1, $this->usuarios[$rol]->notifications()->count(), $rol);
        }
        $this->assertSame(0, $this->usuarios['otro_cliente']->notifications()->count(), 'otro cliente no ve emergencias ajenas');
    }

    public function test_la_asignacion_y_la_solucion_tambien_llegan_en_vivo_y_al_tecnico_asignado(): void
    {
        $tecnico = Tecnico::create([
            'usuario_id' => $this->usuarios['tecnico']->id, 'tipo_documento' => 'CC', 'numero_documento' => '1012345678',
            'telefono' => '3105556677', 'disponibilidad' => 'disponible',
        ]);
        $id = $this->actingAs($this->usuarios['coordinador'], 'sanctum')
            ->postJson('/api/v1/emergencias', ['equipo_id' => $this->equipo->id, 'tipo' => 'falla'])
            ->assertCreated()->json('datos.id');
        Event::fake([NotificacionRecibida::class]);

        $this->actingAs($this->usuarios['coordinador'], 'sanctum')
            ->postJson("/api/v1/emergencias/{$id}/estado", ['estado' => 'asignada', 'tecnico_id' => $tecnico->id])
            ->assertOk();

        $this->assertSame($this->ids('administrador', 'supervisor', 'coordinador', 'cliente', 'tecnico'), $this->anunciados());
        Event::assertDispatched(NotificacionRecibida::class, fn (NotificacionRecibida $e) => ! $e->urgente && $e->tipo === 'EmergenciaNotification');
    }

    public function test_la_app_movil_obtiene_la_clave_del_websocket_y_solo_se_autoriza_en_su_canal(): void
    {
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'clave-publica',
            'broadcasting.connections.reverb.secret' => 'secreto',
            'broadcasting.connections.reverb.app_id' => 'sigma',
        ]);
        // Las pruebas arrancan con el broadcaster «null»: los canales se registran de nuevo en Reverb, como en producción.
        require base_path('routes/channels.php');
        $cliente = $this->usuarios['cliente'];
        $token = $cliente->createToken('app')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/tiempo-real')
            ->assertOk()
            ->assertJsonPath('datos.clave', 'clave-publica')
            ->assertJsonPath('datos.canal', "private-usuarios.{$cliente->id}");

        $this->withToken($token)->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => "private-usuarios.{$cliente->id}"])
            ->assertOk()
            ->assertJsonStructure(['auth']);
        $this->withToken($token)->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => "private-usuarios.{$this->usuarios['administrador']->id}"])
            ->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->withoutToken()->getJson('/api/v1/tiempo-real')->assertUnauthorized();
    }

    public function test_el_aviso_se_transmite_sin_volver_a_la_cola(): void
    {
        $this->assertInstanceOf(ShouldBroadcastNow::class, new NotificacionRecibida(1, 'Título', 'Mensaje'));
    }
}
