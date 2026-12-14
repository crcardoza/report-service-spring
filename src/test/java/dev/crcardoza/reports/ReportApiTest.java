package dev.crcardoza.reports;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.json.JsonMapper;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"spring.datasource.url=jdbc:h2:mem:report-api-tests;DB_CLOSE_DELAY=-1", "logging.level.root=ERROR"})
class ReportApiTest {
    @TempDir static Path directory;
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("report.storage-directory", () -> directory.toString());
    }
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper mapper;
    @Autowired ReportService service;
    @Autowired ReportWorker worker;
    @MockitoBean(name = "reportExecutor") Executor executor;
    @MockitoSpyBean PdfReportRenderer renderer;
    private final HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
    private static final String VALID = """
            {"title":"Synthetic expenses","rows":[{"date":"2026-12-14","category":"Food","amount":12.50,"note":"Demo"}]}
            """;

    @BeforeEach void resetData() {
        jdbc.update("DELETE FROM report_rows");
        jdbc.update("DELETE FROM report_jobs");
        reset(executor);
    }

    @Test void acceptsQueuesGeneratesAndDownloadsRealPdf() throws Exception {
        var submitted = post(VALID);
        assertEquals(202, submitted.statusCode());
        String id = mapper.readTree(submitted.body()).path("id").asString();
        assertEquals("QUEUED", mapper.readTree(submitted.body()).path("status").asString());
        assertEquals("/api/reports/" + id, submitted.headers().firstValue("Location").orElseThrow());
        assertEquals(409, get("/api/reports/" + id + "/file").statusCode());
        var capture = ArgumentCaptor.forClass(Runnable.class);
        verify(executor).execute(capture.capture());
        capture.getValue().run();
        var completed = get("/api/reports/" + id);
        assertTrue(completed.body().contains("COMPLETED"));
        var pdf = client.send(HttpRequest.newBuilder(uri("/api/reports/" + id + "/file")).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
        assertEquals(200, pdf.statusCode());
        assertTrue(new String(pdf.body(), 0, 5, StandardCharsets.US_ASCII).equals("%PDF-"));
        assertEquals("application/pdf", pdf.headers().firstValue("Content-Type").orElseThrow());
        assertTrue(pdf.headers().firstValue("Content-Disposition").orElseThrow().contains(id));
        assertTrue(get("/api/reports").body().contains(id));
    }

    @Test void validatesRowsAmountsDatesAndIdentifiers() throws Exception {
        for (String invalid : new String[]{"{}", VALID.replace("12.50", "-1"), VALID.replace("12.50", "1.001"),
                VALID.replace("2026-12-14", "2026-02-30"), VALID.replace("Food", "\\u4e2d"), "{bad}", "{\"title\":\"Empty\",\"rows\":[]}"}) {
            assertEquals(400, post(invalid).statusCode(), invalid);
        }
        assertEquals(400, get("/api/reports/not-a-uuid").statusCode());
        assertEquals(404, get("/api/reports/" + UUID.randomUUID()).statusCode());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM report_jobs", Integer.class));
    }

    @Test void failedGenerationPersistsFailureAndPreventsDownload() throws Exception {
        doThrow(new IOException("Synthetic test failure")).when(renderer).render(any(), anyList(), any());
        String id = mapper.readTree(post(VALID).body()).path("id").asString();
        worker.process(UUID.fromString(id));
        assertTrue(get("/api/reports/" + id).body().contains("FAILED"));
        assertEquals(409, get("/api/reports/" + id + "/file").statusCode());
        assertFalse(Files.exists(directory.resolve(id + ".pdf")));
        assertFalse(Files.exists(directory.resolve(id + ".tmp")));
    }

    @Test void saturationReturns503AndTracksTheRejectedJob() throws Exception {
        doThrow(new RejectedExecutionException("full")).when(executor).execute(any(Runnable.class));
        var response = post(VALID);
        assertEquals(503, response.statusCode());
        String id = mapper.readTree(response.body()).path("reportId").asString();
        assertTrue(get("/api/reports/" + id).body().contains("FAILED"));
    }

    @Test void recoveryFailsInterruptedJobsAndMissingArtifactsReturn410() throws Exception {
        String interrupted = mapper.readTree(post(VALID).body()).path("id").asString();
        service.recoverInterrupted();
        assertTrue(get("/api/reports/" + interrupted).body().contains("FAILED"));
        String id = mapper.readTree(post(VALID).body()).path("id").asString();
        worker.process(UUID.fromString(id));
        Files.delete(directory.resolve(id + ".pdf"));
        assertEquals(410, get("/api/reports/" + id + "/file").statusCode());
    }

    @Test void enforcesBodyLimitForKnownLengthAndChunkedRequests() throws Exception {
        String oversized = "x".repeat(262145);
        assertEquals(413, post(oversized).statusCode());
        var chunked = HttpRequest.newBuilder(uri("/api/reports")).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(oversized.getBytes(StandardCharsets.UTF_8)))).build();
        assertEquals(413, client.send(chunked, HttpResponse.BodyHandlers.ofString()).statusCode());
    }

    @Test void servesWorkspaceWithLocalOnlyAssetsAndResponseHeaders() throws Exception {
        var index = get("/");
        assertEquals(200, index.statusCode());
        assertTrue(index.body().contains("Report Studio"));
        assertTrue(index.headers().firstValue("Content-Security-Policy").orElseThrow().contains("default-src 'self'"));
        assertEquals("nosniff", index.headers().firstValue("X-Content-Type-Options").orElseThrow());
        assertEquals(200, get("/app.js").statusCode());
        assertEquals(200, get("/styles.css").statusCode());
    }

    private HttpResponse<String> post(String json) throws Exception {
        return client.send(HttpRequest.newBuilder(uri("/api/reports")).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(String path) throws Exception {
        return client.send(HttpRequest.newBuilder(uri(path)).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + path);
    }
}
