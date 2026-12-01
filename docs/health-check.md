# Health Check & Message Queue

> Kembali ke [README utama](../README.md)

## Health Check Endpoint

Bot menyediakan HTTP health check endpoint untuk monitoring:

- **URL**: `http://localhost:3001/health` (default port 3001, bind 127.0.0.1)
- **Response**: JSON dengan status bot
- **Auth**: Opsional Bearer token via `health_token` di config

Contoh response:

```json
{
  "status": "healthy",
  "wa_connected": true,
  "uptime_ms": 123456,
  "last_message_ms": 1692600000000,
  "connection_lost_ms": null,
  "groups_served": 3,
  "bot_jid": "6283164457305:5@s.whatsapp.net",
  "timestamp": "2026-11-02T02:37:15.478Z"
}
```

Status: `healthy` / `degraded` / `offline`

- `healthy`: WA connected, last message < 60 detik lalu
- `degraded`: WA connected, tapi tidak ada pesan > 60 detik
- `offline`: WA disconnected

Daftar endpoint lainnya: lihat [api.md](api.md).

## Message Queue

Konfigurasi di `config.json`:

```json
{
  "queue_file": "queue.jsonl",
  "queue_flush_interval_ms": 500,
  "queue_max_size": 10000
}
```

Queue dipakai untuk fallback mention grup bila DM gagal (Error 463 / account restricted).

## Monitoring Otomatis

### Windows (Task Scheduler)

Buat task yang panggil health endpoint berkala, misal tiap 5 menit:

```powershell
schtasks /create /tn "WhatsAppReportBot HealthCheck" `
  /tr "powershell -Command \"try { $r = Invoke-RestMethod http://localhost:3001/health; if ($r.status -ne 'healthy') { Write-EventLog -LogName Application -Source 'WhatsAppReportBot' -EventId 1001 -Message \"Health degraded: $($r.status)\" } } catch { Write-EventLog -LogName Application -Source 'WhatsAppReportBot' -EventId 1002 -Message 'Health check failed' }\" " `
  /sc minute /mo 5 /ru SYSTEM /rl HIGHEST /f
```

### Linux (systemd timer / cron)

```bash
# cron tiap 5 menit
*/5 * * * * curl -sf http://localhost:3001/health | jq -e '.status == "healthy"' || logger -t wa-bot "Health check failed"
```

## Konfigurasi Keamanan

- `health_host: "127.0.0.1"` — hanya localhost yang bisa akses (default aman)
- `health_token: "secret"` — tambahkan Bearer token jika perlu expose ke jaringan
- Firewall: buka port 3001 **hanya** untuk IP monitoring server, bukan public