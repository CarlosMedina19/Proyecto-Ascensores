<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SolicitudSoporte;
use App\Services\SoporteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Soporte técnico: la página pública y cada usuario (panel o app) envían solicitudes; el administrador
 * (permiso «soporte.gestionar») las atiende. Incluye las solicitudes de datos personales de la Ley 1581.
 */
class SoporteController extends Controller
{
    public function __construct(private readonly SoporteService $soporte) {}

    /** Sin sesión (página pública, «Soporte técnico» y «Solicitud de eliminación de datos»). */
    public function publico(Request $solicitud): JsonResponse
    {
        $datos = $solicitud->validate($this->reglas(true), $this->mensajes(), $this->atributos());

        return $this->creada($this->soporte->crear($datos, null, 'web'));
    }

    /** Con sesión: el nombre, el correo y el teléfono salen del perfil si no se envían. */
    public function store(Request $solicitud): JsonResponse
    {
        $datos = $solicitud->validate($this->reglas(false), $this->mensajes(), $this->atributos());
        $origen = $solicitud->header('X-Origen') === 'app' ? 'app' : 'panel';

        return $this->creada($this->soporte->crear($datos, $solicitud->user(), $origen));
    }

    /** Las solicitudes del usuario con su estado y la respuesta. */
    public function mias(Request $solicitud): JsonResponse
    {
        $pagina = SolicitudSoporte::where('usuario_id', $solicitud->user()->id)->latest('id')->paginate($this->porPagina($solicitud), ['*'], 'pagina');

        return response()->json(['datos' => $pagina->getCollection()->map(fn ($s) => $this->presentar($s, false)), 'metadatos' => $this->metadatos($pagina)]);
    }

    /** Bandeja del administrador: filtros por estado, categoría y texto. */
    public function index(Request $solicitud): JsonResponse
    {
        $this->exigirGestor($solicitud);
        $filtros = $solicitud->validate([
            'estado' => ['nullable', Rule::in([...array_keys(SolicitudSoporte::ESTADOS), 'pendientes'])],
            'categoria' => ['nullable', Rule::in(array_keys(SolicitudSoporte::CATEGORIAS))],
            'busqueda' => ['nullable', 'string', 'max:100'],
        ]);
        $consulta = SolicitudSoporte::query()
            ->when(($filtros['estado'] ?? null) === 'pendientes', fn ($c) => $c->whereIn('estado', ['abierta', 'en_proceso']))
            ->when(in_array($filtros['estado'] ?? null, array_keys(SolicitudSoporte::ESTADOS), true), fn ($c) => $c->where('estado', $filtros['estado']))
            ->when($filtros['categoria'] ?? null, fn ($c, $categoria) => $c->where('categoria', $categoria))
            ->when($filtros['busqueda'] ?? null, fn ($c, $texto) => $c->where(fn ($q) => $q
                ->where('numero', 'ilike', "%{$texto}%")->orWhere('nombre', 'ilike', "%{$texto}%")
                ->orWhere('correo', 'ilike', "%{$texto}%")->orWhere('asunto', 'ilike', "%{$texto}%")))
            // Lo pendiente primero, y entre lo pendiente lo que vence antes.
            ->orderByRaw("CASE WHEN estado IN ('abierta', 'en_proceso') THEN 0 ELSE 1 END")
            ->orderByRaw('vence_en IS NULL, vence_en')
            ->latest('id');
        $pagina = $consulta->paginate($this->porPagina($solicitud), ['*'], 'pagina');

        return response()->json([
            'datos' => $pagina->getCollection()->map(fn ($s) => $this->presentar($s, true)),
            'metadatos' => $this->metadatos($pagina),
            'resumen' => [
                'pendientes' => SolicitudSoporte::whereIn('estado', ['abierta', 'en_proceso'])->count(),
                'vencidas' => SolicitudSoporte::whereIn('estado', ['abierta', 'en_proceso'])->whereDate('vence_en', '<', today())->count(),
                'datos_personales' => SolicitudSoporte::whereIn('estado', ['abierta', 'en_proceso'])->where('categoria', 'datos_personales')->count(),
            ],
        ]);
    }

    public function responder(Request $solicitud, SolicitudSoporte $soporte): JsonResponse
    {
        $gestor = $this->exigirGestor($solicitud);
        $datos = $solicitud->validate([
            'estado' => ['required', Rule::in(array_keys(SolicitudSoporte::ESTADOS))],
            'respuesta' => ['nullable', 'required_if:estado,resuelta,cerrada', 'string', 'max:3000'],
        ], ['respuesta.required_if' => 'Escriba la respuesta para quien hizo la solicitud.']);

        return response()->json([
            'datos' => $this->presentar($this->soporte->responder($soporte, $datos, $gestor), true),
            'mensaje' => "Solicitud {$soporte->numero} actualizada. Se avisó a quien la hizo.",
        ]);
    }

    /** Catálogos para los formularios (categorías y derechos sobre los datos). */
    public function catalogos(): JsonResponse
    {
        return response()->json(['datos' => [
            'categorias' => SolicitudSoporte::CATEGORIAS,
            'tipos_datos' => SolicitudSoporte::TIPOS_DATOS,
            'estados' => SolicitudSoporte::ESTADOS,
            'contacto' => config('services.asistente.contacto'),
        ]]);
    }

    private function reglas(bool $publico): array
    {
        return [
            'nombre' => [$publico ? 'required' : 'nullable', 'string', 'max:120'],
            'correo' => [$publico ? 'required' : 'nullable', 'email', 'max:150'],
            'telefono' => ['nullable', 'string', 'max:30', 'regex:/^[0-9 +()-]{7,30}$/'],
            'documento' => ['nullable', 'required_if:categoria,datos_personales', 'string', 'max:30'],
            'categoria' => ['required', Rule::in(array_keys(SolicitudSoporte::CATEGORIAS))],
            'tipo_datos' => ['nullable', 'required_if:categoria,datos_personales', Rule::in(array_keys(SolicitudSoporte::TIPOS_DATOS))],
            'asunto' => ['required', 'string', 'max:150'],
            'mensaje' => ['required', 'string', 'max:3000'],
            // Ley 1581: sin sesión se pide la autorización expresa para tratar los datos de contacto.
            'autorizacion_datos' => $publico ? ['accepted'] : ['nullable'],
        ];
    }

    private function mensajes(): array
    {
        return [
            'autorizacion_datos.accepted' => 'Debe autorizar el tratamiento de sus datos para que podamos responderle.',
            'documento.required_if' => 'Escriba su número de documento: lo necesitamos para verificar que los datos son suyos.',
            'tipo_datos.required_if' => 'Elija qué quiere hacer con sus datos.',
            'telefono.regex' => 'Escriba un teléfono válido (solo números, espacios, +, paréntesis o guiones).',
        ];
    }

    private function atributos(): array
    {
        return ['correo' => 'correo electrónico', 'tipo_datos' => 'solicitud sobre sus datos', 'autorizacion_datos' => 'autorización'];
    }

    private function creada(SolicitudSoporte $s): JsonResponse
    {
        $plazo = $s->vence_en ? ' Le responderemos a más tardar el '.$s->vence_en->format('d/m/Y').'.' : '';

        return response()->json([
            'datos' => $this->presentar($s, false),
            'mensaje' => "Recibimos su solicitud {$s->numero}.{$plazo}",
        ], 201);
    }

    private function presentar(SolicitudSoporte $s, bool $completo): array
    {
        $datos = [
            'id' => $s->id,
            'numero' => $s->numero,
            'categoria' => $s->categoria,
            'categoria_nombre' => SolicitudSoporte::CATEGORIAS[$s->categoria] ?? $s->categoria,
            'tipo_datos' => $s->tipo_datos,
            'tipo_datos_nombre' => $s->tipo_datos ? (SolicitudSoporte::TIPOS_DATOS[$s->tipo_datos] ?? $s->tipo_datos) : null,
            'asunto' => $s->asunto,
            'mensaje' => $s->mensaje,
            'estado' => $s->estado,
            'estado_nombre' => SolicitudSoporte::ESTADOS[$s->estado] ?? $s->estado,
            'respuesta' => $s->respuesta,
            'respondida_en' => $s->respondida_en?->toIso8601String(),
            'vence_en' => $s->vence_en?->toDateString(),
            'vencida' => $s->abierta() && $s->vence_en?->isBefore(today()),
            'created_at' => $s->created_at?->toIso8601String(),
        ];
        if ($completo) {
            $datos += [
                'nombre' => $s->nombre,
                'correo' => $s->correo,
                'telefono' => $s->telefono,
                'documento' => $s->documento,
                'origen' => $s->origen,
                'usuario_id' => $s->usuario_id,
                'autorizacion_datos_en' => $s->autorizacion_datos_en?->toIso8601String(),
            ];
        }

        return $datos;
    }

    private function exigirGestor(Request $solicitud)
    {
        $usuario = $solicitud->user();
        abort_unless($usuario->tienePermiso('soporte.gestionar'), 403, 'Su rol no tiene permiso para atender el soporte.');

        return $usuario;
    }

    private function metadatos($pagina): array
    {
        return [
            'pagina_actual' => $pagina->currentPage(),
            'ultima_pagina' => $pagina->lastPage(),
            'por_pagina' => $pagina->perPage(),
            'total' => $pagina->total(),
        ];
    }
}
