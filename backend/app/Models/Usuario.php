<?php

namespace App\Models;

use App\Notifications\RestablecerContrasenaNotification;
use App\Notifications\VerificarCorreoNotification;
use Illuminate\Contracts\Auth\CanResetPassword;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

class Usuario extends Authenticatable implements CanResetPassword
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $table = 'usuarios';

    protected $fillable = [
        'nombre',
        'correo',
        'password',
        'rol_id',
        'cliente_id',
        'activo',
        'telefono',
        'doble_factor',
        'correo_respaldo',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'contrasena_cifrada',
    ];

    /**
     * Cada vez que se asigna una contraseña en texto plano (crear, editar, cambiar o restablecer) se guarda
     * además una copia cifrada con APP_KEY para la consulta del administrador en «Roles y permisos».
     */
    public function setAttribute($key, $value)
    {
        if ($key === 'password' && is_string($value) && $value !== '' && ! Hash::isHashed($value)) {
            parent::setAttribute('contrasena_cifrada', Crypt::encryptString($value));
        }

        return parent::setAttribute($key, $value);
    }

    /** La contraseña vigente, si se guardó su copia cifrada. */
    public function contrasenaVisible(): ?string
    {
        if (blank($this->contrasena_cifrada)) {
            return null;
        }
        try {
            return Crypt::decryptString($this->contrasena_cifrada);
        } catch (DecryptException) {
            return null;
        }
    }

    protected function casts(): array
    {
        return [
            'correo_verificado_en' => 'datetime',
            'bloqueado_hasta' => 'datetime',
            'ultimo_acceso_en' => 'datetime',
            'politicas_aceptadas_en' => 'datetime',
            'intentos_fallidos' => 'integer',
            'password' => 'hashed',
            'activo' => 'boolean',
            'doble_factor' => 'boolean',
        ];
    }

    /**
     * El correo se guarda en minúsculas para que el inicio de sesión no dependa de mayúsculas.
     */
    protected function correo(): Attribute
    {
        return Attribute::make(set: fn (string $valor) => Str::lower(trim($valor)));
    }

    public function rol(): BelongsTo
    {
        return $this->belongsTo(Rol::class, 'rol_id');
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class, 'cliente_id');
    }

    /** Navegadores y celulares donde ya verificó el código de dos pasos. */
    public function dispositivosConfianza(): HasMany
    {
        return $this->hasMany(DispositivoConfianza::class, 'usuario_id');
    }

    /** RF-022: perfil de técnico (solo los usuarios de rol técnico lo tienen). */
    public function tecnico(): HasOne
    {
        return $this->hasOne(Tecnico::class, 'usuario_id');
    }

    public function esTecnico(): bool
    {
        return $this->tieneRol('tecnico');
    }

    public function tieneRol(string $nombreRol): bool
    {
        return $this->rol?->nombre === $nombreRol;
    }

    public function esCliente(): bool
    {
        return $this->tieneRol('cliente');
    }

    public function tienePermiso(string $nombrePermiso): bool
    {
        return $this->rol?->tienePermiso($nombrePermiso) ?? false;
    }

    /**
     * Un usuario con rol cliente solo accede a los datos de su propio cliente (RNF-02).
     */
    public function puedeVerCliente(?int $clienteId): bool
    {
        return ! $this->esCliente() || ($clienteId !== null && $this->cliente_id === $clienteId);
    }

    public function estaBloqueado(): bool
    {
        return $this->bloqueado_hasta !== null && $this->bloqueado_hasta->isFuture();
    }

    public function getAuthPasswordName(): string
    {
        return 'password';
    }

    public function getEmailForPasswordReset(): string
    {
        return $this->correo;
    }

    public function routeNotificationForMail(): string
    {
        return $this->correo;
    }

    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new RestablecerContrasenaNotification($token));
    }

    public function enviarVerificacionCorreo(): void
    {
        $this->notify(new VerificarCorreoNotification);
    }
}
