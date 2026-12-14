package dev.crcardoza.reports;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ReportRow(
        @NotNull LocalDate date,
        @NotBlank @Size(max = 60) @Pattern(regexp = "[\\x20-\\x7E\\u00A0-\\u00FF]+", message = "must use printable Latin characters") String category,
        @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal amount,
        @Size(max = 200) @Pattern(regexp = "[\\x20-\\x7E\\u00A0-\\u00FF]*", message = "must use printable Latin characters") String note) {}
