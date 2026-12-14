package dev.crcardoza.reports;

import org.springframework.http.HttpStatus;
import java.util.UUID;

public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final UUID reportId;

    public ApiException(HttpStatus status, String message) {
        this(status, message, null);
    }

    public ApiException(HttpStatus status, String message, UUID reportId) {
        super(message);
        this.status = status;
        this.reportId = reportId;
    }

    public HttpStatus status() { return status; }
    public UUID reportId() { return reportId; }
}
