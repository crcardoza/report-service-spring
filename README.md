# Report Studio

**[Try Report Studio live ↗](https://reports.carlosrcardoza.uk/)** · [View portfolio](https://carlosrcardoza.uk/)

Choose **Español** before generating a report to get Spanish PDF headings. The API also accepts an optional `language` field (`en` by default, or `es`).

Selecciona **Usar datos de ejemplo** y luego **Generar PDF**. El informe conserva tus textos y el idioma elegido al enviarlo.

Generate PDF expense reports in the background with Java 21, Spring Boot 4.2.0, H2 and OpenPDF 3.0.8.

Select **Use sample data**, then **Generate PDF**. When the job shows **COMPLETED**, select **Download PDF** and check the **$69.80** total.

The live demo accepts up to 25 rows per report. Use fictional data and download your PDF before your 30-minute session ends. The local version below supports up to 500 rows and keeps the report history on disk.

This personal project was developed with AI assistance. The local server binds to `127.0.0.1` and uses one shared workspace without accounts.

## Local application features

- Browser interface for adding rows and loading synthetic sample data.
- Validated JSON API: 1-500 rows, positive USD amounts, dates, category, and optional description.
- Durable job metadata and rows in a local H2 database.
- Bounded background processing: 2 workers and a queue of 16.
- Visible `QUEUED`, `RUNNING`, `COMPLETED`, and `FAILED` states.
- PDF generation with table headers and exact decimal totals.
- Download access only for completed jobs.
- Interrupted jobs become `FAILED` on startup, with a message to submit again.

## Requirements and run

Use JDK 21+ and Maven 3.9+:

```powershell
git clone https://github.com/crcardoza/report-service-spring.git
Set-Location report-service-spring
mvn clean verify
java -jar target/report-service.jar
```

Open **http://127.0.0.1:8083**. Select **Use sample data**, then **Generate PDF**. The workspace polls recent job status and offers a download once generation finishes.

The JAR includes the web interface. No npm installation is required.

## API

| Method | Endpoint | Result |
| --- | --- | --- |
| POST | `/api/reports` | Validate and enqueue; `202` with job and `Location` |
| GET | `/api/reports` | Latest 20 jobs |
| GET | `/api/reports/{id}` | Job status, total, timestamps, and public error message |
| GET | `/api/reports/{id}/file` | PDF attachment; completed jobs only |

Example request body:

```json
{
  "title": "Synthetic expense report",
  "rows": [
    {"date": "2026-12-14", "category": "Food", "amount": 25.10, "note": "Demo lunch"},
    {"date": "2026-12-14", "category": "Transport", "amount": 10.20, "note": "Demo bus fare"}
  ]
}
```

PowerShell example:

```powershell
$body = @{
  title = 'Synthetic expense report'
  rows = @(@{date='2026-12-14'; category='Food'; amount=25.10; note='Demo lunch'})
} | ConvertTo-Json -Depth 4
$job = Invoke-RestMethod 'http://127.0.0.1:8083/api/reports' -Method Post -ContentType 'application/json' -Body $body
Invoke-RestMethod "http://127.0.0.1:8083/api/reports/$($job.id)"
```

Query the status until it is `COMPLETED`, then download `/api/reports/{id}/file` using that identifier. Request submission returns the initial `QUEUED` state; processing may already have advanced when you query it.

## Validation and responses

- Maximum JSON request body: 256 KiB, including chunked requests.
- Between 1 and 500 rows. Each amount is positive with at most 10 integer digits and 2 decimal places.
- Title: 1-120 characters; category: 1-60; optional description: up to 200.
- Text supports printable Latin characters, including Spanish accents, using built-in PDF fonts. Unsupported characters are rejected rather than silently omitted.
- `400`: malformed request, invalid date, identifier, amount, or field.
- `404`: report identifier not found.
- `409`: the report is not completed, including failed reports.
- `410`: metadata exists but the completed PDF file is missing.
- `413`: request body too large.
- `503`: queue full; a failed job is retained, and the error includes its `reportId`.

## Storage and restart behavior

H2 files are stored under `data/`; generated PDFs are under `data/reports/`. These paths are relative to the process working directory and excluded from Git. The service never sends data to an external storage provider.

Job rows are committed before scheduling. A worker claims a queued job, renders to a temporary file, atomically publishes the PDF, and then marks the job completed. On startup, queued or running jobs from an interrupted process are marked failed. They are not automatically replayed. A crash between file publication and the completion update can leave an unreferenced PDF; no cleanup or retention policy is implemented in this MVP.

Keep the database and report directory together when backing up. The latest-20 listing is not a retention limit: older records remain stored. There is no automatic expiry or deletion endpoint.

The local workspace has no authentication, multi-user isolation, encrypted storage, external object storage, email delivery, or financial integration. It is intended for local synthetic demonstrations, not exposure as a public service.

## Configuration

```properties
server.port=8083
server.address=127.0.0.1
spring.datasource.url=jdbc:h2:file:./data/report-jobs;DB_CLOSE_ON_EXIT=FALSE
report.storage-directory=./data/reports
```

Change settings with Spring Boot command-line properties or environment variables. The worker pool and queue bounds are defined in `ReportConfig`.

## Checks

```powershell
mvn clean verify
node --check src/main/resources/static/app.js
```

Tests exercise PDF text and totals, HTTP submission and download, validation, generation failure, queue rejection, interrupted-job recovery, missing artifacts, request-size limits, and static response headers. GitHub Actions runs these checks with Java 21.

Detailed function-by-function personal manuals are kept outside this repository.
