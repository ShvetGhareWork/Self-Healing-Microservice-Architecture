package com.example.clinical.dto.response;

public record AuthorResponse(
        Long userId,
        String staffId,
        String role
) {}
