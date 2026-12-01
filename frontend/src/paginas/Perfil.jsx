import { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { autenticacion } from "../api/servicios";
import { olvidarConfianza } from "../api/confianza";
import { useAutenticacion } from "../contexto/AutenticacionContexto";
import { useNotificar } from "../contexto/NotificacionesContexto";
import { useFormulario } from "../hooks/useFormulario";
import {
  Alerta,
  Datos,
  EncabezadoPagina,
  Insignia,
  Modal,
  Tarjeta,
} from "../componentes/Basicos";
import { CampoContrasena, CampoTexto } from "../componentes/Campos";
import { fechaHora, nombreRol } from "../utilidades/formato";

export default function Perfil() {
  const { usuario } = useAutenticacion();
  const notificar = useNotificar();
  const {
    datos,
    setDatos,
    cambiar,
    errores,
    error,
    mensajeError,
    enviando,
    enviar,
  } = useFormulario({
    contrasena_actual: "",
    password: "",
    password_confirmation: "",
  });

  async function alEnviar(evento) {
    evento.preventDefault();
    const respuesta = await enviar(() =>
      autenticacion.cambiarContrasena(datos),
    );
    if (respuesta) {
      notificar(respuesta.mensaje);
      setDatos({
        contrasena_actual: "",
        password: "",
        password_confirmation: "",
      });
    }
  }

  return (
    <>
      <EncabezadoPagina
        titulo="Mi perfil"
        descripcion={[
          "Datos de su cuenta",
          "Seguridad y correo de respaldo",
          "Privacidad y datos",
        ]}
      />
      <div className="rejilla rejilla--2" style={{ alignItems: "start" }}>
        <div className="rejilla">
          <Tarjeta titulo="Datos de la cuenta">
            <Datos
              elementos={[
                ["Nombre", usuario.nombre],
                ["Correo", usuario.correo],
                ["Correo de respaldo", usuario.correo_respaldo],
                ["Rol", nombreRol(usuario.rol?.nombre)],
                ["Cliente", usuario.cliente?.nombre],
                [
                  "Verificación",
                  usuario.correo_verificado_en ? (
                    <Insignia tipo="info">Verificado</Insignia>
                  ) : (
                    <Insignia>Sin verificar</Insignia>
                  ),
                ],
                ["Último acceso", fechaHora(usuario.ultimo_acceso_en)],
              ]}
            />
          </Tarjeta>
        <Tarjeta titulo="Cambiar contraseña">
          <form className="formulario" onSubmit={alEnviar} noValidate>
            {mensajeError && !Object.keys(errores).length && (
              <Alerta>{mensajeError}</Alerta>
            )}
            <CampoContrasena
              etiqueta="Contraseña actual"
              obligatorio
              valor={datos.contrasena_actual}
              alCambiar={cambiar("contrasena_actual")}
              error={error("contrasena_actual")}
              autoComplete="current-password"
            />
            <CampoContrasena
              etiqueta="Nueva contraseña"
              obligatorio
              valor={datos.password}
              alCambiar={cambiar("password")}
              error={error("password")}
              autoComplete="new-password"
              ayuda="Mínimo 8 caracteres, con letras y números."
            />
            <CampoContrasena
              etiqueta="Confirmar nueva contraseña"
              obligatorio
              valor={datos.password_confirmation}
              alCambiar={cambiar("password_confirmation")}
              autoComplete="new-password"
            />
            <div className="formulario__acciones">
              <button type="submit" className="boton" disabled={enviando}>
                <KeyRound size={16} />{" "}
                {enviando ? "Guardando…" : "Cambiar contraseña"}
              </button>
            </div>
            <span className="campo__ayuda">
              Al cambiarla se cerrarán sus sesiones abiertas en otros
              dispositivos.
            </span>
          </form>
        </Tarjeta>
        </div>
        {/* Seguridad (la más alta) va con Privacidad: las dos columnas quedan parejas, sin espacio vacío. */}
        <div className="rejilla">
          <TarjetaSeguridad />
          <TarjetaPrivacidad />
        </div>
      </div>
    </>
  );
}

/** Celular y correo de respaldo (para recuperar la contraseña) y verificación en dos pasos con un código al correo. */
function TarjetaSeguridad() {
  const { usuario, recargarPerfil } = useAutenticacion();
  const notificar = useNotificar();
  const [telefono, setTelefono] = useState(usuario.telefono || "");
  const [errorTelefono, setErrorTelefono] = useState("");
  const [respaldo, setRespaldo] = useState(usuario.correo_respaldo || "");
  const [errorRespaldo, setErrorRespaldo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [password, setPassword] = useState("");
  const [errorClave, setErrorClave] = useState("");

  async function guardarTelefono(evento) {
    evento.preventDefault();
    setGuardando(true);
    setErrorTelefono("");
    try {
      await autenticacion.actualizarPerfil({ telefono: telefono.trim() || null });
      await recargarPerfil();
      notificar("Celular actualizado.");
    } catch (e) {
      setErrorTelefono(e.errores?.telefono?.[0] || e.message);
    } finally {
      setGuardando(false);
    }
  }

  async function guardarRespaldo(evento) {
    evento.preventDefault();
    setGuardando(true);
    setErrorRespaldo("");
    try {
      const respuesta = await autenticacion.actualizarPerfil({ correo_respaldo: respaldo.trim() || null });
      await recargarPerfil();
      setRespaldo(respuesta.datos?.correo_respaldo || "");
      notificar(respaldo.trim() ? "Correo de respaldo guardado." : "Correo de respaldo eliminado.");
    } catch (e) {
      setErrorRespaldo(e.errores?.correo_respaldo?.[0] || e.message);
    } finally {
      setGuardando(false);
    }
  }

  async function olvidarDispositivos() {
    setGuardando(true);
    try {
      const respuesta = await autenticacion.olvidarDispositivos();
      olvidarConfianza(usuario.correo);
      await recargarPerfil();
      notificar(respuesta.mensaje);
    } catch (e) {
      notificar(e.message, "error");
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarDobleFactor() {
    setGuardando(true);
    setErrorClave("");
    try {
      const respuesta = await autenticacion.cambiarDobleFactor(!usuario.doble_factor, password);
      await recargarPerfil();
      notificar(respuesta.mensaje);
      setConfirmar(false);
      setPassword("");
    } catch (e) {
      setErrorClave(e.errores?.password?.[0] || e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Tarjeta titulo="Seguridad de la cuenta">
      <form className="formulario" onSubmit={guardarTelefono} noValidate>
        <div className="perfil__campo-accion">
          <CampoTexto
            etiqueta="Celular"
            tipo="tel"
            valor={telefono}
            alCambiar={setTelefono}
            error={errorTelefono}
            placeholder="300 123 4567"
            inputMode="tel"
            ayuda="Con este número puede recuperar la contraseña por SMS."
          />
          <button type="submit" className="boton boton--secundario" disabled={guardando || telefono === (usuario.telefono || "")}>
            <Smartphone size={16} /> Guardar
          </button>
        </div>
      </form>
      <form className="formulario perfil__respaldo" onSubmit={guardarRespaldo} noValidate>
        <div className="perfil__campo-accion">
          <CampoTexto
            etiqueta="Correo de respaldo"
            tipo="email"
            valor={respaldo}
            alCambiar={setRespaldo}
            error={errorRespaldo}
            placeholder="otro.correo@ejemplo.com"
            autoComplete="email"
            ayuda="Si pierde el acceso a su correo principal, recupere la contraseña escribiendo este correo: el enlace llegará aquí."
          />
          <button type="submit" className="boton boton--secundario" disabled={guardando || respaldo.trim().toLowerCase() === (usuario.correo_respaldo || "")}>
            <Mail size={16} /> Guardar
          </button>
        </div>
      </form>
      <div className="perfil__doble-factor">
        <div>
          <b>Verificación en dos pasos</b>{" "}
          {usuario.doble_factor ? <Insignia tipo="exito">Activa</Insignia> : <Insignia>Inactiva</Insignia>}
          <p className="campo__ayuda">
            Después de la contraseña le pediremos un código de 6 dígitos enviado a <b>{usuario.correo}</b>. Actívela solo si ese correo es real y lo revisa.
          </p>
        </div>
        <button type="button" className={`boton${usuario.doble_factor ? " boton--secundario" : ""}`} onClick={() => setConfirmar(true)}>
          <ShieldCheck size={16} /> {usuario.doble_factor ? "Desactivar" : "Activar"}
        </button>
      </div>
      {usuario.doble_factor && (
        <div className="perfil__doble-factor">
          <div>
            <b>Dispositivos de confianza: {usuario.dispositivos_confianza ?? 0}</b>
            <p className="campo__ayuda">
              El código solo se pide la primera vez en cada navegador o celular. Si perdió un dispositivo o usó uno ajeno, olvídelos todos: cada uno volverá a pedir el código.
            </p>
          </div>
          <button type="button" className="boton boton--secundario" onClick={olvidarDispositivos} disabled={guardando || !usuario.dispositivos_confianza}>
            Olvidar dispositivos
          </button>
        </div>
      )}
      <Modal
        abierto={confirmar}
        titulo={usuario.doble_factor ? "Desactivar la verificación en dos pasos" : "Activar la verificación en dos pasos"}
        alCerrar={() => !guardando && setConfirmar(false)}
        pie={
          <>
            <button type="button" className="boton boton--secundario" onClick={() => setConfirmar(false)} disabled={guardando}>
              Cancelar
            </button>
            <button type="button" className="boton" onClick={cambiarDobleFactor} disabled={guardando || !password}>
              {guardando ? "Guardando…" : "Confirmar"}
            </button>
          </>
        }
      >
        <form
          className="formulario"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) cambiarDobleFactor();
          }}
        >
          <p style={{ margin: 0 }}>Escriba su contraseña para confirmar el cambio.</p>
          <CampoContrasena etiqueta="Su contraseña" obligatorio valor={password} alCambiar={setPassword} error={errorClave} autoComplete="current-password" autoFocus />
        </form>
      </Modal>
    </Tarjeta>
  );
}

/** Privacidad y datos (Ley 1581): cuándo aceptó la política, los documentos y cómo pedir sus datos o su eliminación. */
function TarjetaPrivacidad() {
  const { usuario } = useAutenticacion();
  return (
    <Tarjeta titulo="Privacidad y datos">
      <p style={{ marginTop: 0 }}>
        {usuario?.politicas_aceptadas_en
          ? `Aceptó los términos y la política de datos el ${fechaHora(usuario.politicas_aceptadas_en)}.`
          : "Aún no ha aceptado los términos y la política de datos."}
      </p>
      <p className="campo__ayuda" style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
        <a href="/legal/terminos" target="_blank" rel="noreferrer">Términos y condiciones</a>
        <a href="/legal/tratamiento-datos" target="_blank" rel="noreferrer">Política de tratamiento de datos</a>
        <a href="/legal/privacidad" target="_blank" rel="noreferrer">Política de privacidad</a>
        <a href="/legal/cookies" target="_blank" rel="noreferrer">Cookies</a>
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <Link className="boton boton--secundario boton--pequeno" to="/soporte/solicitudes?categoria=datos_personales&tipo=consulta">
          Consultar mis datos
        </Link>
        <Link className="boton boton--secundario boton--pequeno" to="/soporte/solicitudes?categoria=datos_personales&tipo=supresion">
          Solicitar eliminación de mis datos
        </Link>
      </div>
    </Tarjeta>
  );
}
