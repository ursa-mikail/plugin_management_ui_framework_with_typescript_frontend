# ⚡ ITE — Integrated Tool Environment

A hot-reloading plugin desk with a dark, beautiful TypeScript/React frontend and a Go backend. Drop a folder with a `plugin.json` — it appears live. Run it, pipe outputs to the UI or a file, remove individual plugins or purge the whole desk.

---

## 🚀 Quick Start

```bash
chmod +x up.sh down.sh clean.sh
./up.sh
```

| Service   | URL                          |
|-----------|------------------------------|
| Frontend  | http://localhost:3000        |
| Backend   | http://localhost:8080        |
| WebSocket | ws://localhost:8080/ws       |
| Health    | http://localhost:8080/health |

---

## 📁 Adding a Plugin

Drop a folder into `backend/plugins/` with a `plugin.json`:

```
backend/plugins/
└── my-tool/
    ├── plugin.json   ← required manifest
    └── run.sh        ← your executable (any language)
```

**The plugin auto-appears in the UI in real-time — no restart needed.**

### plugin.json schema

```json
{
  "name": "My Tool",
  "version": "1.0.0",
  "description": "What this tool does",
  "author": "You",
  "category": "Data",
  "icon": "🔧",
  "tags": ["util", "data"],
  "command": "sh run.sh",
  "inputs": [
    {
      "name": "my_param",
      "type": "string",
      "description": "Describe the input",
      "required": true
    }
  ],
  "outputs": [
    {
      "name": "result",
      "type": "string",
      "description": "What gets returned"
    }
  ]
}
```

### Input types

| type     | UI rendered as        |
|----------|-----------------------|
| `string` | Text input            |
| `number` | Number input          |
| `file`   | Path text input       |
| `select` | Dropdown (+ options)  |

### Reading inputs in your script

Inputs are passed as env vars prefixed with `ITE_`, uppercased:

```bash
# Input named "file_path" → env var ITE_FILE_PATH
FILE=${ITE_FILE_PATH:-"default.csv"}
```

---

## 🖥 UI Features

- **Live search** with autocomplete from plugin names, categories and tags
- **Category tabs** — auto-generated from your plugins' categories
- **▶ Run** — opens an input form auto-built from the plugin manifest
- **Output routing** — send output to the UI panel or pipe to any file path
- **🗑 Remove** — per-plugin with confirm guard
- **🧹 Purge All** — wipe the entire desk (with confirmation)
- **WebSocket indicator** — green = live, yellow = connecting, red = lost
- **Toast notifications** — every action gives feedback
- **Hot reload** — add/remove files from `plugins/` folder, UI updates instantly

---

## 🔧 API Endpoints

| Method | Path                    | Description               |
|--------|-------------------------|---------------------------|
| GET    | `/api/plugins`          | List all plugins          |
| GET    | `/api/plugins/:id`      | Get single plugin         |
| DELETE | `/api/plugins/:id`      | Remove plugin             |
| DELETE | `/api/plugins/purge`    | Remove all plugins        |
| GET    | `/api/search?q=text`    | Search plugins            |
| POST   | `/api/execute`          | Execute a plugin          |
| GET    | `/ws`                   | WebSocket (real-time)     |
| GET    | `/health`               | Health check              |

### Execute payload

```json
{
  "plugin_id": "my-tool",
  "inputs": {
    "my_param": "hello"
  },
  "output_to": "stdout"
}
```

Set `output_to` to a file path (e.g. `/tmp/out.txt`) to pipe the output there.

---

## 🐳 Docker Commands

```bash
./up.sh      # Build + start (checks ports, auto-kill prompt)
./down.sh    # Stop containers
./clean.sh   # Full reset: containers, images, ports, volumes
```

---

## 🗂 Project Structure

```
ite-framework/
├── backend/
│   ├── cmd/server/main.go           # Entry point
│   ├── internal/
│   │   ├── api/                     # HTTP router + WebSocket hub
│   │   ├── plugin/                  # Registry + executor
│   │   └── watcher/                 # File system hot-reload
│   ├── plugins/examples/            # 3 sample plugins
│   ├── go.mod
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.tsx                  # Main UI (all components)
│   │   ├── App.css                  # Dark theme design system
│   │   ├── hooks/                   # usePlugins, useWebSocket
│   │   ├── types/                   # TypeScript interfaces
│   │   └── utils/api.ts             # API client
│   ├── public/index.html
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
├── up.sh / down.sh / clean.sh
└── README.md
```

---

## 💡 Improvement Roadmap (v2 ideas)

### Near-term
- **Plugin chaining** — pipe output of plugin A as input to plugin B (visual DAG)
- **Execution history** — persist recent runs with timestamps and outputs
- **Plugin templates** — "New Plugin" wizard generates the folder + manifest
- **Health checks per plugin** — run a `health` command and show status

### Architecture
- **gRPC plugin protocol** — replace shell exec with typed streaming RPC
- **OCI sandbox** — run each plugin in a rootless container for isolation
- **Plugin marketplace** — pull from a remote registry URL
- **Auth layer** — JWT for multi-user deployments

### UX
- **Drag-and-drop** pipeline composer — chain plugins visually
- **Dark/light theme toggle**
- **Keyboard shortcuts** — `⌘K` command palette, `R` to run selected
- **Split-pane layout** — plugin list left, output right
- **Plugin YAML/TOML** manifest alternative (friendlier to write)

---

## ❓ Should you use Go as the plugin backend?

**Yes, for this use case — here's why:**

| Concern | Go verdict |
|---|---|
| **Performance** | Goroutines handle 1000s of concurrent plugin executions cheaply |
| **Binary size** | Single static binary, trivial to ship in Docker |
| **File watching** | `fsnotify` is rock-solid and idiomatic |
| **WebSocket** | `gorilla/websocket` is the gold standard |
| **Plugin isolation** | Go can exec any language via subprocess — Python, Node, Bash, Rust |
| **gRPC** | First-class support for v2 typed protocol |

The only trade-off: if your plugins are *themselves* Go libraries you want to `dlopen`, Go's plugin system is limited. For subprocess-based plugins (any language via shell), Go is the perfect fit.
