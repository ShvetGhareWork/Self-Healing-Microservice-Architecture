package com.example.clinical.security;

import java.util.Set;

public record ClinicalPrincipal(String subject, String userId, String staffId, Set<String> roles) {
}