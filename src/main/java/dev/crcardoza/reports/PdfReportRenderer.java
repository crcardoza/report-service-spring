package dev.crcardoza.reports;

import org.openpdf.text.*;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;
import org.springframework.stereotype.Component;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

@Component
public class PdfReportRenderer {
    public void render(ReportJob job, List<ReportRow> rows, Path target) throws IOException {
        render(job, rows, target, false);
    }

    public void render(ReportJob job, List<ReportRow> rows, Path target, boolean spanish) throws IOException {
        var document = new Document(PageSize.A4, 36, 36, 42, 42);
        try (var output = Files.newOutputStream(target)) {
            try {
                PdfWriter.getInstance(document, output);
                document.addTitle(job.title());
                document.addAuthor("Report Studio");
                document.open();
                document.add(new Paragraph(job.title(), FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18)));
                document.add(new Paragraph((spanish ? "Fecha de creación: " : "Created: ") + job.createdAt()));
                document.add(new Paragraph((spanish ? "Informe: " : "Report: ") + job.id()));
                document.add(new Paragraph((spanish ? "Filas: " : "Rows: ") + rows.size()
                        + (spanish ? " | Moneda: USD" : " | Currency: USD")));
                document.add(Chunk.NEWLINE);
                var table = new PdfPTable(new float[]{2, 2.4f, 4.2f, 2});
                table.setWidthPercentage(100);
                for (String header : spanish ? List.of("Fecha", "Categoría", "Descripción", "Importe (USD)")
                        : List.of("Date", "Category", "Description", "Amount (USD)")) {
                    table.addCell(new Phrase(header, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));
                }
                table.setHeaderRows(1);
                for (ReportRow row : rows) {
                    table.addCell(row.date().toString());
                    table.addCell(row.category());
                    table.addCell(row.note() == null ? "" : row.note());
                    table.addCell(row.amount().setScale(2).toPlainString());
                }
                document.add(table);
                document.add(new Paragraph("Total: USD " + job.total().setScale(2).toPlainString(),
                        FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12)));
            } catch (DocumentException exception) {
                throw new IOException("Unable to create PDF document.", exception);
            } finally {
                document.close();
            }
        }
    }
}
