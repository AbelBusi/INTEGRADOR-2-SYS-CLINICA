package com.salud.consultorio.configuration;

import com.salud.consultorio.auth.exception.CorreoEnvioException;
import com.salud.consultorio.auth.exception.MfaException;
import com.salud.consultorio.auth.exception.OperacionBloqueadaException;
import com.salud.consultorio.auth.exception.UsuarioInactivoException;
import com.salud.consultorio.model.payload.MensajeResponse;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.HashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(OperacionBloqueadaException.class)
    public ResponseEntity<Map<String, Object>> handleOperacionBloqueada(OperacionBloqueadaException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("object", null);
        return ResponseEntity.status(HttpStatus.CONFLICT).body(respuesta);
    }

    @ExceptionHandler(MfaException.class)
    public ResponseEntity<Map<String, Object>> handleMfa(MfaException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("codigo", e.getCodigo());
        respuesta.put("object", null);
        return ResponseEntity.status(e.getEstado()).body(respuesta);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public Map<String,String> handleMethodArgumentNotValidException(MethodArgumentNotValidException e){

        Map<String,String> errorMap= new HashMap<>();

        e.getBindingResult().getAllErrors().forEach( error ->{

                    String fieldName = ((FieldError) error).getField();

                    String message = error.getDefaultMessage();

                    errorMap.put(fieldName,message);

                }
        );

        return errorMap;
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleEntityNotFoundException(EntityNotFoundException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("object", null);

        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(respuesta);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrityViolationException(DataIntegrityViolationException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("object", null);

        return ResponseEntity.status(HttpStatus.CONFLICT).body(respuesta);
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleRuntimeException(RuntimeException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("object", null);

        return ResponseEntity.status(HttpStatus.CONFLICT).body(respuesta);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgumentException(IllegalArgumentException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("object", null);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(respuesta);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<Map<String, Object>> handleBadCredentialsException(BadCredentialsException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", "Usuario o contraseña incorrectos.");
        respuesta.put("object", null);

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(respuesta);
    }

    @ExceptionHandler(UsernameNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleUsernameNotFoundException(UsernameNotFoundException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", e.getMessage());
        respuesta.put("object", null);

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(respuesta);
    }

    @ExceptionHandler(UsuarioInactivoException.class)
    public ResponseEntity<Map<String, Object>> manejarUsuarioInactivo(UsuarioInactivoException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                "mensaje", ex.getMessage(),
                "codigo", "USUARIO_INACTIVO"
        ));
    }

    @ExceptionHandler(CorreoEnvioException.class)
    public ResponseEntity<Map<String, Object>> manejarCorreoEnvio(CorreoEnvioException ex) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("mensaje", ex.getMessage()));
    }

    @ExceptionHandler(PessimisticLockingFailureException.class)
    public ResponseEntity<Map<String, Object>> handleBloqueo(PessimisticLockingFailureException e) {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("mensaje", "La cita está siendo modificada por otro usuario. Inténtalo nuevamente.");
        respuesta.put("object", null);
        return ResponseEntity.status(HttpStatus.CONFLICT).body(respuesta);
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<MensajeResponse> conflictoConcurrencia(ObjectOptimisticLockingFailureException ex) {

        return new ResponseEntity<>(MensajeResponse.builder()
                .mensaje("La historia clínica fue modificada por otro usuario. Recarga la información e inténtalo de nuevo.")
                .build(), HttpStatus.CONFLICT);

    }

}