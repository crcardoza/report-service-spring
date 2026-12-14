package dev.crcardoza.reports;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ReportJobRepository {
    private final JdbcTemplate jdbc;

    public ReportJobRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        initializeSchema();
    }

    private void initializeSchema() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS report_jobs (
                    id VARCHAR(36) PRIMARY KEY, title VARCHAR(120) NOT NULL,
                    status VARCHAR(16) NOT NULL CHECK(status IN ('QUEUED','RUNNING','COMPLETED','FAILED')),
                    row_count INT NOT NULL CHECK(row_count BETWEEN 1 AND 500), total NUMERIC(15,2) NOT NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL, updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
                    error VARCHAR(240))
                """);
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS report_rows (
                    job_id VARCHAR(36) NOT NULL REFERENCES report_jobs(id), row_index INT NOT NULL,
                    entry_date DATE NOT NULL, category VARCHAR(60) NOT NULL, amount NUMERIC(12,2) NOT NULL CHECK(amount > 0),
                    note VARCHAR(200) NOT NULL, PRIMARY KEY(job_id,row_index))
                """);
        jdbc.execute("CREATE INDEX IF NOT EXISTS report_jobs_created_idx ON report_jobs(created_at)");
    }

    @Transactional
    public ReportJob create(ReportRequest request) {
        UUID id = UUID.randomUUID();
        Instant now = Instant.now();
        BigDecimal total = request.rows().stream().map(ReportRow::amount).reduce(new BigDecimal("0.00"), BigDecimal::add);
        var timestamp = OffsetDateTime.ofInstant(now, ZoneOffset.UTC);
        jdbc.update("INSERT INTO report_jobs(id,title,status,row_count,total,created_at,updated_at,error) VALUES (?,?,?,?,?,?,?,?)", id.toString(), request.title().strip(),
                ReportStatus.QUEUED.name(), request.rows().size(), total, timestamp, timestamp, null);
        for (int index = 0; index < request.rows().size(); index++) {
            ReportRow row = request.rows().get(index);
            jdbc.update("INSERT INTO report_rows VALUES (?,?,?,?,?,?)", id.toString(), index, row.date(),
                    row.category().strip(), row.amount(), row.note() == null ? "" : row.note().strip());
        }
        return new ReportJob(id, request.title().strip(), ReportStatus.QUEUED, request.rows().size(), total, now, now, null);
    }

    public Optional<ReportJob> find(UUID id) {
        return jdbc.query("SELECT * FROM report_jobs WHERE id=?", this::mapJob, id.toString()).stream().findFirst();
    }

    public List<ReportJob> recent() {
        return jdbc.query("SELECT * FROM report_jobs ORDER BY created_at DESC,id LIMIT 20", this::mapJob);
    }

    public List<ReportRow> rows(UUID id) {
        return jdbc.query("SELECT * FROM report_rows WHERE job_id=? ORDER BY row_index",
                (row, number) -> new ReportRow(row.getDate("entry_date").toLocalDate(), row.getString("category"),
                        row.getBigDecimal("amount"), row.getString("note")), id.toString());
    }

    public boolean markRunning(UUID id) {
        return jdbc.update("UPDATE report_jobs SET status='RUNNING',updated_at=? WHERE id=? AND status='QUEUED'",
                OffsetDateTime.now(ZoneOffset.UTC), id.toString()) == 1;
    }

    public void complete(UUID id) {
        jdbc.update("UPDATE report_jobs SET status='COMPLETED',updated_at=? WHERE id=? AND status='RUNNING'",
                OffsetDateTime.now(ZoneOffset.UTC), id.toString());
    }

    public void fail(UUID id, String error) {
        jdbc.update("UPDATE report_jobs SET status='FAILED',error=?,updated_at=? WHERE id=? AND status IN ('QUEUED','RUNNING')",
                error, OffsetDateTime.now(ZoneOffset.UTC), id.toString());
    }

    public int failInterrupted() {
        return jdbc.update("UPDATE report_jobs SET status='FAILED',error=?,updated_at=? WHERE status IN ('QUEUED','RUNNING')",
                "Interrupted by a previous shutdown. Submit the report again.", OffsetDateTime.now(ZoneOffset.UTC));
    }

    private ReportJob mapJob(ResultSet row, int rowNumber) throws SQLException {
        return new ReportJob(UUID.fromString(row.getString("id")), row.getString("title"),
                ReportStatus.valueOf(row.getString("status")), row.getInt("row_count"), row.getBigDecimal("total"),
                row.getObject("created_at", OffsetDateTime.class).toInstant(), row.getObject("updated_at", OffsetDateTime.class).toInstant(),
                row.getString("error"));
    }
}
