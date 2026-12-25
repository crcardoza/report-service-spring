package dev.crcardoza.reports;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Component
public class ReportWorker {
    private static final Logger LOG = LoggerFactory.getLogger(ReportWorker.class);
    private final ReportJobRepository repository;
    private final PdfReportRenderer renderer;
    private final Path directory;

    public ReportWorker(ReportJobRepository repository, PdfReportRenderer renderer,
                        @Value("${report.storage-directory}") String storageDirectory) throws IOException {
        this.repository = repository;
        this.renderer = renderer;
        this.directory = Path.of(storageDirectory).toAbsolutePath().normalize();
        Files.createDirectories(directory);
    }

    public void process(UUID id) {
        process(id, false);
    }

    public void process(UUID id, boolean spanish) {
        if (!repository.markRunning(id)) {
            return;
        }
        Path temporary = directory.resolve(id + ".tmp");
        Path output = file(id);
        try {
            ReportJob job = repository.find(id).orElseThrow();
            if (spanish) renderer.render(job, repository.rows(id), temporary, true);
            else renderer.render(job, repository.rows(id), temporary);
            Files.move(temporary, output, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            repository.complete(id);
        } catch (Exception exception) {
            LOG.warn("Report generation failed for {}", id, exception);
            removeFile(output);
            repository.fail(id, "PDF generation failed. Submit the report again.");
        } finally {
            removeFile(temporary);
        }
    }

    public Path file(UUID id) {
        return directory.resolve(id + ".pdf");
    }

    private void removeFile(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException exception) {
            LOG.warn("Unable to remove report artifact {}", path.getFileName());
        }
    }
}
