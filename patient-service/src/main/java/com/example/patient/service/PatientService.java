package com.example.patient.service;

import com.example.patient.dto.BloodGroupCountResponseEntity;
import com.example.patient.dto.CreatePatientRequestDto;
import com.example.patient.dto.PatientCreatedEvent;
import com.example.patient.dto.PatientResponseDto;
import com.example.patient.entity.Patient;
import com.example.patient.repository.PatientRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.persistence.EntityNotFoundException;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class PatientService {

    private final PatientRepository patientRepository;
    private final ModelMapper modelMapper;
    private final PatientKafkaProducer patientKafkaProducer;

    @Value("${jwt.secretKey:defaultSecretKeyForDevelopmentShouldBeAtLeast32BytesLong}")
    private String jwtSecretKey;

    public PatientService(PatientRepository patientRepository, ModelMapper modelMapper, PatientKafkaProducer patientKafkaProducer) {
        this.patientRepository = patientRepository;
        this.modelMapper = modelMapper;
        this.patientKafkaProducer = patientKafkaProducer;
    }

    @Transactional(readOnly = true)
    public PatientResponseDto getPatientById(Long patientId) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new EntityNotFoundException("Patient with id: " + patientId + " not found"));
        return modelMapper.map(patient, PatientResponseDto.class);
    }

    /**
     * Returns the patient record owned by the caller.
     * The userId is extracted from the signed JWT — not from a URL parameter —
     * so this endpoint cannot be used to query another patient's data.
     */
    @Transactional(readOnly = true)
    public PatientResponseDto getPatientByJwt(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            throw new IllegalArgumentException("Missing or malformed Authorization header");
        }
        String token = authorizationHeader.substring(7);
        Long userId = extractUserIdFromJwt(token);
        Patient patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new EntityNotFoundException(
                        "No patient profile linked to this account. " +
                        "Please ask a staff member to create your patient record."));
        return modelMapper.map(patient, PatientResponseDto.class);
    }

    private Long extractUserIdFromJwt(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(Keys.hmacShaKeyFor(jwtSecretKey.getBytes(StandardCharsets.UTF_8)))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            String userIdStr = claims.get("userId", String.class);
            if (userIdStr == null) {
                throw new IllegalArgumentException("JWT is missing the userId claim");
            }
            return Long.parseLong(userIdStr);
        } catch (io.jsonwebtoken.JwtException e) {
            throw new IllegalArgumentException("Invalid or expired token: " + e.getMessage());
        }
    }

    public List<PatientResponseDto> getAllPatients(Integer pageNumber, Integer pageSize) {
        Pageable pageable = PageRequest.of(pageNumber, pageSize);

        return patientRepository.findAllPatients(pageable)
                .stream()
                .map(patient -> modelMapper.map(patient, PatientResponseDto.class))
                .collect(Collectors.toList());
    }

    @Transactional
    public PatientResponseDto createPatient(CreatePatientRequestDto requestDto) {
        Patient patient = Patient.builder()
                .firstName(requestDto.getFirstName())
                .lastName(requestDto.getLastName())
                .email(requestDto.getEmail())
                .gender(requestDto.getGender())
                .birthDate(requestDto.getBirthDate())
                .bloodGroupType(requestDto.getBloodGroupType())
                .userId(requestDto.getUserId())
                .build();

        Patient saved = patientRepository.save(patient);

        // Publish event to Kafka
        PatientCreatedEvent event = new PatientCreatedEvent(saved.getId(), saved.getFirstName(), saved.getLastName(), saved.getEmail());
        patientKafkaProducer.sendPatientCreatedEvent(event);

        return modelMapper.map(saved, PatientResponseDto.class);
    }

    public List<BloodGroupCountResponseEntity> getBloodGroupCounts() {
        return patientRepository.countEachBloodGroupType();
    }
}
