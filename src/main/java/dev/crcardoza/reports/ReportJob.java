package dev.crcardoza.reports;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ReportJob(UUID id, String title, ReportStatus status, int rowCount, BigDecimal total,
                        Instant createdAt, Instant updatedAt, String error) {}
