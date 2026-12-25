package dev.crcardoza.reports;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;

@Service
public class ReportService {
    private static final Logger LOG = LoggerFactory.getLogger(ReportService.class);
    private final ReportJobRepository repository;
    private final ReportWorker worker;
    private final Executor executor;

    public ReportService(ReportJobRepository repository, ReportWorker worker, @Qualifier("reportExecutor") Executor executor) {
        this.repository = repository;
        this.worker = worker;
        this.executor = executor;
    }

    @PostConstruct
    public void recoverInterrupted() {
        int count = repository.failInterrupted();
        if (count > 0) {
            LOG.info("Marked {} interrupted reports as failed", count);
        }
    }

    public ReportJob submit(ReportRequest request) {
        ReportJob job = repository.create(request);
        try {
            executor.execute(() -> worker.process(job.id(), "es".equals(request.language())));
        } catch (RejectedExecutionException exception) {
            repository.fail(job.id(), "Processing queue is full. Submit the report again later.");
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Processing queue is full. Try again later.", job.id());
        }
        return job;
    }

    public ReportJob get(UUID id) {
        return repository.find(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
    }

    public List<ReportJob> recent() {
        return repository.recent();
    }

    public Path download(UUID id) {
        ReportJob job = get(id);
        if (job.status() != ReportStatus.COMPLETED) {
            throw new ApiException(HttpStatus.CONFLICT, "Report is not completed. Current status: " + job.status());
        }
        Path file = worker.file(id);
        if (!Files.isRegularFile(file)) {
            throw new ApiException(HttpStatus.GONE, "The report file is unavailable. Submit the report again.");
        }
        return file;
    }
}
