package dev.crcardoza.reports;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

class PdfReportRendererTest {
    @TempDir Path directory;

    @Test void spanishReportPreservesUserContent() throws Exception {
        var job = new ReportJob(UUID.randomUUID(), "My report", ReportStatus.RUNNING, 1,
                new BigDecimal("8.30"), Instant.now(), Instant.now(), null);
        var rows = List.of(new ReportRow(LocalDate.now(), "Food", job.total(), "Café"));
        Path pdf = directory.resolve("informe.pdf");
        new PdfReportRenderer().render(job, rows, pdf, true);
        try (var reader = new PdfReader(Files.readAllBytes(pdf))) {
            String text = new PdfTextExtractor(reader).getTextFromPage(1);
            for (String word : List.of("Moneda", "Categoría", "Descripción", "Food", "Café", "8.30")) {
                assertTrue(text.contains(word), text);
            }
        }
    }

    @Test void createsARealPdfWithRowsAndExactTotal() throws Exception {
        var job = new ReportJob(UUID.randomUUID(), "Expense report", ReportStatus.RUNNING, 2,
                new BigDecimal("35.30"), Instant.parse("2026-12-14T12:00:00Z"), Instant.now(), null);
        var rows = List.of(new ReportRow(LocalDate.of(2026, 12, 1), "Food", new BigDecimal("25.10"), "Lunch"),
                new ReportRow(LocalDate.of(2026, 12, 2), "Transport", new BigDecimal("10.20"), "Bus"));
        Path pdf = directory.resolve("report.pdf");
        new PdfReportRenderer().render(job, rows, pdf);
        assertTrue(Files.readString(pdf, java.nio.charset.StandardCharsets.ISO_8859_1).startsWith("%PDF-"));
        try (var reader = new PdfReader(Files.readAllBytes(pdf))) {
            String text = new PdfTextExtractor(reader).getTextFromPage(1);
            assertTrue(text.contains("Expense report"));
            assertTrue(text.contains("Food"));
            assertTrue(text.contains("35.30"));
        }
    }
}
