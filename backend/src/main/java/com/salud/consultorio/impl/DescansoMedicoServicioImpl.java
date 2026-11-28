package com.salud.consultorio.impl;

import com.salud.consultorio.dto.descansoMedico.*;
import com.salud.consultorio.model.entity.CitaMedica;
import com.salud.consultorio.model.entity.DescansoMedico;
import com.salud.consultorio.model.entity.Usuario;
import com.salud.consultorio.repository.ICitaMedicaRepositorio;
import com.salud.consultorio.repository.IDescansoMedicoRepositorio;
import com.salud.consultorio.service.IAuditoriaDescansoMedicoServicio;
import com.salud.consultorio.service.IDescansoMedicoServicio;
import com.salud.consultorio.service.IFirmaElectronicaServicio;
import com.salud.consultorio.service.IFirmaElectronicaServicio.DatosFirma;
import com.salud.consultorio.service.IFirmaElectronicaServicio.FirmaElectronica;
import com.salud.consultorio.service.IVerificacionDobleFactorServicio;
import com.salud.consultorio.util.DescansoMedicoReglas;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DescansoMedicoServicioImpl implements IDescansoMedicoServicio {

    private static final int ESTADO_ATENDIDA = 3;

    private final ICitaMedicaRepositorio citaRepositorio;
    private final UsuarioActualResolver usuarioActualResolver;
    private final IDescansoMedicoRepositorio descansoRepositorio;
    private final IVerificacionDobleFactorServicio verificacionServicio;
    private final IFirmaElectronicaServicio firmaServicio;
    private final IAuditoriaDescansoMedicoServicio auditoriaServicio;
    private final DescansoMedicoMapeador mapeador;

    @PersistenceContext
    private EntityManager em;

    private record Bloqueo(String codigo, HttpStatus estado, String mensaje) {
    }

    @Override
    @Transactional(readOnly = true)
    public DescansoMedicoContextoDTO contexto(Integer idCita) {
        CitaMedica cita = buscarCita(idCita);
        DescansoMedicoDatosBaseDTO datos = mapeador.datosBase(cita);

        var vigentes = descansoRepositorio.findVigentesByCita(idCita);
        if (!vigentes.isEmpty()) {
            return new DescansoMedicoContextoDTO(mapeador.respuesta(vigentes.get(0)), datos, false,
                    "Ya existe un descanso médico vigente para esta atención.", "YA_EMITIDO", null);
        }

        Bloqueo bloqueo = bloqueo(cita, usuarioActualResolver.obtener());
        return new DescansoMedicoContextoDTO(null, datos, bloqueo == null,
                bloqueo == null ? null : bloqueo.mensaje(),
                bloqueo == null ? null : bloqueo.codigo(),
                limiteEmision(cita));
    }

    @Override
    @Transactional
    public DescansoMedicoRespuestaDTO emitir(Integer idCita, DescansoMedicoCrearDTO dto, String ipOrigen) {
        CitaMedica cita = buscarCitaBloqueada(idCita);
        Usuario usuario = usuarioActualResolver.obtener();

        if (!descansoRepositorio.findVigentesByCita(idCita).isEmpty()) {
            throw yaExiste();
        }

        Bloqueo bloqueo = bloqueo(cita, usuario);
        if (bloqueo != null) {
            throw new ResponseStatusException(bloqueo.estado(), bloqueo.mensaje());
        }

        validarPeriodo(dto);

        if (!verificacionServicio.verificar(usuario.getId(), dto.codigoVerificacion())) {
            auditoriaServicio.registrarCodigoInvalido(cita, usuario, dto, ipOrigen);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El código de verificación es incorrecto.");
        }

        // Sin fracciones de segundo: coincide exactamente con lo que guarda la base de datos.
        LocalDateTime ahora = LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS);
        String codigoDocumento = UUID.randomUUID().toString();

        // Primera emisión: DM-2026-000027. Reemisiones tras una cancelación: DM-2026-000027-R1, -R2...
        long previos = descansoRepositorio.countByCitaMedica_Id(idCita);
        String base = String.format("DM-%d-%06d", ahora.getYear(), idCita);
        String numero = previos == 0 ? base : base + "-R" + previos;

        String justificacion = dto.justificacion().trim();
        String metodo = verificacionServicio.metodo();

        var datos = mapeador.datosBase(cita);
        FirmaElectronica firma = firmaServicio.firmar(new DatosFirma(
                codigoDocumento, numero, idCita,
                cita.getPaciente().getId(), datos.pacienteDocumento(),
                cita.getMedico().getId(), datos.medicoNombre(), datos.numeroColegiatura(), datos.especialidad(),
                datos.fechaAtencion(), dto.fechaInicio(), dto.fechaFin(), dto.dias(),
                justificacion, ahora, metodo));

        DescansoMedico descanso;
        try {
            descanso = descansoRepositorio.saveAndFlush(DescansoMedico.builder()
                    .citaMedica(cita)
                    .paciente(cita.getPaciente())
                    .medico(cita.getMedico())
                    .usuario(usuario)
                    .numero(numero)
                    .codigoDocumento(codigoDocumento)
                    .pacienteNombre(datos.pacienteNombre())
                    .pacienteDocumento(datos.pacienteDocumento())
                    .medicoNombre(datos.medicoNombre())
                    .medicoEspecialidad(datos.especialidad())
                    .medicoColegiatura(datos.numeroColegiatura())
                    .fechaAtencion(datos.fechaAtencion())
                    .fechaInicio(dto.fechaInicio())
                    .fechaFin(dto.fechaFin())
                    .dias(dto.dias())
                    .justificacion(justificacion)
                    .fechaEmision(ahora)
                    .metodoConfirmacion(metodo)
                    .fechaConfirmacion(ahora)
                    .tipoFirma(firma.tipo())
                    .algoritmoFirma(firma.algoritmo())
                    .firma(firma.firma())
                    .hashContenido(firma.hashContenido())
                    .build());
        } catch (DataIntegrityViolationException e) {
            throw yaExiste();
        }

        auditoriaServicio.registrarEmision(descanso, ipOrigen);
        return mapeador.respuesta(descanso);
    }

    // ---- reglas (todas en backend) ----

    private Bloqueo bloqueo(CitaMedica cita, Usuario usuario) {
        if (cita.getEstado() == null || cita.getEstado() != ESTADO_ATENDIDA) {
            return new Bloqueo("NO_ATENDIDA", HttpStatus.BAD_REQUEST,
                    "Solo se puede generar el descanso médico de una atención realizada.");
        }
        if (LocalDateTime.now().isAfter(limiteEmision(cita))) {
            return new Bloqueo("PLAZO_VENCIDO", HttpStatus.BAD_REQUEST,
                    "Pasaron más de " + DescansoMedicoReglas.HORAS_PARA_EMITIR
                            + " horas desde la atención médica.");
        }
        if (!esMedicoResponsable(cita, usuario)) {
            return new Bloqueo("NO_RESPONSABLE", HttpStatus.FORBIDDEN,
                    "Solo el médico responsable de la atención puede generar el descanso médico.");
        }
        if (!verificacionServicio.estaHabilitado(usuario.getId())) {
            return new Bloqueo("MFA_NO_ACTIVADO", HttpStatus.FORBIDDEN,
                    "Para emitir descansos médicos debes activar la verificación en dos pasos.");
        }
        return null;
    }

    private LocalDateTime limiteEmision(CitaMedica cita) {
        LocalDateTime fin = cita.getFinAtencion() != null
                ? cita.getFinAtencion()
                : LocalDateTime.of(cita.getFechaCita(), cita.getHoraSalida());
        return fin.plusHours(DescansoMedicoReglas.HORAS_PARA_EMITIR);
    }

    private boolean esMedicoResponsable(CitaMedica cita, Usuario usuario) {
        return usuario.getPersona() != null
                && usuario.getPersona().getId().equals(cita.getMedico().getEmpleado().getPersona().getId());
    }

    private void validarPeriodo(DescansoMedicoCrearDTO dto) {
        if (dto.fechaInicio().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La fecha de inicio no puede ser anterior a hoy.");
        }
        if (dto.fechaFin().isBefore(dto.fechaInicio())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La fecha de fin no puede ser anterior a la fecha de inicio.");
        }
        long esperados = ChronoUnit.DAYS.between(dto.fechaInicio(), dto.fechaFin()) + 1;
        if (esperados > DescansoMedicoReglas.MAX_DIAS_DESCANSO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El descanso médico no puede superar los " + DescansoMedicoReglas.MAX_DIAS_DESCANSO + " días.");
        }
        if (dto.dias() != esperados) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La cantidad de días no corresponde al periodo indicado (" + esperados + ").");
        }
    }

    private ResponseStatusException yaExiste() {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                "Ya existe un descanso médico vigente para esta atención.");
    }

    private CitaMedica buscarCita(Integer idCita) {
        return citaRepositorio.findById(idCita).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita médica no encontrada."));
    }

    /** Serializa las emisiones de una misma atención: nunca habrá dos descansos vigentes a la vez. */
    private CitaMedica buscarCitaBloqueada(Integer idCita) {
        CitaMedica cita = em.find(CitaMedica.class, idCita, LockModeType.PESSIMISTIC_WRITE);
        if (cita == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita médica no encontrada.");
        }
        return cita;
    }
}