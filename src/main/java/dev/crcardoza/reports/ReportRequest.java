package dev.crcardoza.reports;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public record ReportRequest(
        @NotBlank @Size(max = 120) @Pattern(regexp = "[\\x20-\\x7E\\u00A0-\\u00FF]+", message = "must use printable Latin characters") String title,
        @NotEmpty @Size(max = 500) List<@NotNull @Valid ReportRow> rows,
        @Pattern(regexp = "en|es") String language) {}
