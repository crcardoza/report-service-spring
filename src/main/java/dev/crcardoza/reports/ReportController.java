package dev.crcardoza.reports;

import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final ReportService service;

    public ReportController(ReportService service) {
        this.service = service;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ReportJob> submit(@Valid @RequestBody ReportRequest request) {
        ReportJob job = service.submit(request);
        return ResponseEntity.accepted().location(URI.create("/api/reports/" + job.id())).cacheControl(CacheControl.noStore()).body(job);
    }

    @GetMapping
    public List<ReportJob> recent() {
        return service.recent();
    }

    @GetMapping("/{id}")
    public ReportJob get(@PathVariable UUID id) {
        return service.get(id);
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> download(@PathVariable UUID id) throws IOException {
        var path = service.download(id);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).contentLength(Files.size(path))
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("report-" + id + ".pdf").build().toString())
                .body(new FileSystemResource(path));
    }
}
