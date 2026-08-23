# Pi Agent API Server 🤖

API server untuk men-trigger **pi coding agent** via HTTP dengan **format standar OpenAI API**, lengkap dengan **Swagger UI di root**. Berjalan di **port 8888**.

## 🚀 Menjalankan

```bash
# Development (hot reload)
npm run dev

# Production (compile + run)
npm run build && npm run serve:dist

# Docker
make up   # docker compose up -d --build
```

## 📡 Endpoint

| Endpoint | Fungsi |
|----------|--------|
| `GET /` | **Swagger UI** — API docs langsung tampil di root |
| `GET /health` | Health check |
| `GET /v1/models` | Daftar model (format OpenAI) |
| `POST /v1/chat/completions` | Chat API — support non-stream & SSE (`stream: true`) |

## 🔧 Environment Variables

| Var | Default | Keterangan |
|-----|---------|------------|
| `PORT` | `8888` | Port server |
| `PI_API_KEY` | _(kosong)_ | Bearer token proteksi API. **Wajib di-set** jika exposed di luar localhost |
| `PI_WORKDIR` | `cwd` | Working directory agent pi |
| `PI_TOOLS` | `read,bash,edit,write` | Tools yang diaktifkan |

### 🔐 Manajemen Secret (.env) — SOPS + age

File `.env` berisi `PI_API_KEY` sehingga **tidak boleh di-commit**. Versi ter-encrypt `.env.sops` (AES256_GCM via age key `~/.config/age/k8s-secrets.key`) **aman di-commit**.

```bash
# Generate token standar (prefix piak- + 32 byte random)
API_KEY="piak-$(openssl rand -hex 32)"

# Encrypt .env -> .env.sops (untuk di-commit)
SOPS_AGE_KEY_FILE=~/.config/age/k8s-secrets.key sops --encrypt \
  --age age1sth5u8y96gx0fd60n87wkse44qwft0fwq4rwthj8prme4q8zqemq2rad0v \
  --input-type dotenv --output-type dotenv .env > .env.sops

# Restore .env.sops -> .env (mis. di mesin baru)
SOPS_AGE_KEY_FILE=~/.config/age/k8s-secrets.key sops --decrypt \
  --input-type dotenv --output-type dotenv .env.sops > .env
chmod 600 .env

# Edit langsung file ter-encrypt
SOPS_AGE_KEY_FILE=~/.config/age/k8s-secrets.key sops .env.sops
```

## 💡 Contoh Pemakaian

### curl

```bash
# Non-stream
curl -X POST http://localhost:8888/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $PI_API_KEY" \
  -d '{"model":"pi-default","messages":[{"role":"user","content":"halo"}]}'

# Stream (SSE)
curl -N -X POST http://localhost:8888/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"pi-default","stream":true,"messages":[{"role":"user","content":"halo"}]}'
```

### OpenAI SDK (Python)

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8888/v1", api_key="anything")

# Non-stream
r = client.chat.completions.create(
    model="pi-default",
    messages=[{"role": "user", "content": "cek status file di cwd"}],
)
print(r.choices[0].message.content)

# Stream
s = client.chat.completions.create(
    model="pi-default",
    stream=True,
    messages=[{"role": "user", "content": "halo"}],
)
for c in s:
    print(c.choices[0].delta.content or "", end="")
```

## ⚙️ Catatan Perilaku

- **Stateless**: setiap request membuat `AgentSession` baru (in-memory) lalu dispose.
- Field `model` pada request **diabaikan** — agent memakai model default dari settings pi (`~/.pi/agent/settings.json`).
- `role: system` digabung sebagai instruksi prefix; pesan `user` terakhir dikirim sebagai prompt.
- `temperature` diabaikan (pi memakai `thinkingLevel` sendiri).
- Auth model pi memakai `~/.pi/agent/auth.json` — tidak ada API key yang di-commit.

## 🛡️ Keamanan

- Jangan commit `.env` (sudah di `.gitignore`).
- Jika server di-expose, selalu set `PI_API_KEY`.
- Batasi `PI_TOOLS` (mis. hanya `read,grep`) untuk mengurangi risiko.

## 🗂️ Struktur

```
src/
├── index.ts              # entrypoint (:8888)
├── openai/
│   ├── handler.ts        # POST /v1/chat/completions, GET /v1/models
│   └── format.ts         # helper format respons OpenAI + SSE chunk
├── agent/
│   └── session-pool.ts   # bridge ke pi SDK (createAgentSession)
├── docs/
│   ├── openapi.json      # spec OpenAPI 3.0
│   └── swagger.ts        # mount Swagger UI di "/"
└── middleware/
    └── auth.ts           # Bearer token auth
```
