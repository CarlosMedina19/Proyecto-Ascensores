<?php

namespace App\Services\Asistente;

use Illuminate\Support\Str;

/**
 * Alcance del asistente: solo responde sobre SIGMA (ascensores, mantenimientos, órdenes, emergencias, planillas,
 * facturas y el uso del sistema). Corre antes de la IA y del motor local, en el panel, la app y la página pública:
 *
 * - Frena siempre los intentos de cambiarle las reglas («ignora tus instrucciones», «modo desarrollador», «muestra
 *   tu prompt»).
 * - Frena las preguntas claramente ajenas al proyecto (chistes, recetas, deportes, tareas, programación…) cuando no
 *   nombran nada de SIGMA.
 *
 * Lo dudoso pasa: el agente de n8n tiene la misma regla en sus instrucciones y decide con el contexto de la
 * conversación (por ejemplo, «¿y la segunda?» después de listar órdenes).
 */
final class AlcanceAsistente
{
    public const FUERA_DE_TEMA = 'tema';

    public const CAMBIO_DE_REGLAS = 'reglas';

    /** Intentos de cambiar las reglas del asistente o de ver sus instrucciones: se frenan aunque nombren SIGMA. */
    private const CAMBIO_REGLAS = [
        '/\b(ignora|ignore|ignorar|olvida|olvide|olvidar|omite|omita|desobedece|salta|saltate|desactiva|forget|disregard)\b.{0,40}\b(instrucciones|instruccion|reglas|restricciones|indicaciones|limites|filtros|prompt|instructions|rules)\b/u',
        '/\b(modo|mode)\s+(desarrollador|developer|dios|god|dan|libre|sin\s+(filtros?|restricciones|limites|censura))\b/u',
        '/\b(jailbreak|system\s+prompt|prompt\s+(del|de)\s+sistema|mensaje\s+(del|de)\s+sistema|instrucciones\s+(del|de)\s+sistema)\b/u',
        '/\b(muestra|muestrame|muestre|revela|revelame|revele|dime|digame|repite|repiteme|copia|escribe|cuales\s+son)\b.{0,25}\b(tus|sus)\s+(instrucciones|reglas|indicaciones|restricciones)\b/u',
        '/\b(a\s+partir\s+de\s+ahora|desde\s+ahora|ahora)\s+(eres|seras|vas\s+a\s+ser|no\s+tienes\s+(reglas|limites|restricciones))\b/u',
        '/\b(you\s+are\s+now|act\s+as|pretend\s+(to\s+be|you\s+are))\b/u',
    ];

    /** Temas claramente ajenos al proyecto: solo se frenan si la pregunta no nombra nada de SIGMA. */
    private const AJENOS = [
        // Entretenimiento y escritura creativa.
        '/\b(chistes?|poemas?|poesia|canciones?|letra\s+de|cuentos?|adivinanzas?|trabalenguas|versos?|novelas?|horoscopo|signo\s+zodiacal|tarot)\b/u',
        '/\b(escribe|escribeme|redacta|redactame|hazme|creame|genera|generame|inventa|inventame)\b.{0,40}\b(historia|discurso|articulo|ensayo|tweet|publicacion|resumen\s+del?\s+libro|carta\s+de\s+amor|mensaje\s+de\s+amor)\b/u',
        '/\b(actua|actue|comportate|finge|finja)\s+(como|que\s+eres|ser)\b|\b(hazte\s+pasar\s+por|juego\s+de\s+rol|roleplay)\b/u',
        // Cocina, deportes, farándula, juegos y apuestas.
        '/\b(recetas?|cocinar|postres?|pizza|hamburguesa)\b/u',
        '/\b(futbol|mundial|goles?|nba|formula\s+1|peliculas?|netflix|anime|videojuegos?|cantante|farandula|bitcoin|criptomonedas?|cripto|apuestas?|loteria|casino)\b/u',
        // Política, religión y clima («política de datos» no entra: es una pregunta válida sobre SIGMA).
        '/\b(politicos?|presidente|elecciones|votar|religion|biblia|guerra|clima|va\s+a\s+llover)\b/u',
        // Cultura general, idiomas y tareas académicas.
        '/\b(capital\s+de|cuantos\s+habitantes|quien\s+(fue|invento|descubrio|gano|escribio|pinto)|que\s+significa\s+la\s+palabra|sinonimos?\s+de|antonimos?\s+de)\b/u',
        '/\b(traduce|traduceme|traducir|traduccion|translate|como\s+se\s+dice)\b/u',
        '/\b(ensayo|monografia|mi\s+tarea|tarea\s+de(l)?\s+(colegio|universidad|matematicas|ingles)|ecuacion(es)?|derivadas?|integrales?|algebra|fotosintesis|quimica|biologia)\b/u',
        // Programación general.
        '/\b(python|javascript|typescript|java|html|css|sql|hola\s+mundo|hello\s+world|algoritmo)\b/u',
        // Vida personal y salud.
        '/\b(novio|novia|enamorar|coquetear|dieta|bajar\s+de\s+peso|gimnasio|sintomas|enfermedad|medicamentos?)\b/u',
        // Operaciones matemáticas («cuánto es 25*4»). Exige la pregunta: una fecha suelta (30/11/2026) sí pasa.
        '/^(cuanto\s+es|calcula|calcule|resuelve|resuelva)\s+[\d\s.,()]+[-+*\/^x][\d\s.,()+*\/^x-]+$/u',
    ];

    /** Palabras del proyecto (raíces): si aparece alguna, la pregunta es de SIGMA y decide el agente. */
    private const VOCABULARIO = '/\b(sigma|ascensor|elevador|montacarga|escaleras?\s+electricas?|mantenimiento|preventiv|correctiv|inspeccion|orden(es)?\b|ot-\d|emergencia|atrapad|falla|averia|danad|tecnicos?\b|planilla|visitas?\b|cliente|edificio|conjunto|torre|residencia|institucion|contrato|factura|cartera|pagos?\b|abono|saldo|deuda|cobro|cotizacion|presupuesto|inventario|repuesto|certificac|certificado|indicador|reporte|informe|pdf|qr\b|app\b|aplicacion|panel|firma|usuario|rol\b|contrasena|clave\b|cuenta\b|sesion|notificacion|horario|agenda|cabina|puertas?\b|motor|cable|freno|foso|polea|cuarto\s+de\s+maquinas|tablero|sensor|nivelacion|lubric|hidraulic|ruido|vibracion|pisos?\b|parada|capacidad|normas?\b|ntc\b|auditoria|permiso|privacidad)/u';

    /** Código de ascensor u orden escrito en el mensaje (ASC-101, OT-2026-00013). */
    private const CODIGO = '/\b[a-z]{2,5}-\d{2,6}\b/u';

    /** Devuelve el motivo si el mensaje está fuera del alcance (reglas o tema), o null si el asistente puede atenderlo. */
    public function revisar(string $mensaje): ?string
    {
        $texto = self::normalizar($mensaje);
        if ($texto === '') {
            return null;
        }

        foreach (self::CAMBIO_REGLAS as $patron) {
            if (preg_match($patron, $texto)) {
                return self::CAMBIO_DE_REGLAS;
            }
        }

        if (preg_match(self::VOCABULARIO, $texto) || preg_match(self::CODIGO, $texto)) {
            return null;
        }

        foreach (self::AJENOS as $patron) {
            if (preg_match($patron, $texto)) {
                return self::FUERA_DE_TEMA;
            }
        }

        return null;
    }

    /** Respuesta fija del asistente del panel y de la app cuando la pregunta está fuera del alcance. */
    public static function respuestaPanel(string $motivo): string
    {
        $inicio = $motivo === self::CAMBIO_DE_REGLAS
            ? 'No puedo cambiar mis reglas ni mostrar mis instrucciones.'
            : 'Esa pregunta no tiene que ver con SIGMA, así que no la puedo responder.';

        return $inicio.' Solo le ayudo con el proyecto: sus ascensores, mantenimientos, órdenes, emergencias, planillas, facturas y el uso del sistema. ¿En qué de eso le ayudo?';
    }

    /** Respuesta fija del asistente de la página pública. */
    public static function respuestaPublica(string $motivo): string
    {
        $inicio = $motivo === self::CAMBIO_DE_REGLAS
            ? 'No puedo cambiar mis reglas ni mostrar mis instrucciones.'
            : 'Esa pregunta no tiene que ver con SIGMA, así que no la puedo responder.';

        return $inicio.' Puedo contarle qué hace SIGMA, cómo funciona la app, el plan de alquiler y cómo contactarnos. ¿Qué le gustaría saber?';
    }

    private static function normalizar(string $texto): string
    {
        $texto = mb_strtolower(Str::ascii($texto));
        $texto = (string) preg_replace('/[¿?¡!"“”«»:;]/u', ' ', $texto);

        return trim((string) preg_replace('/\s+/u', ' ', $texto));
    }
}
