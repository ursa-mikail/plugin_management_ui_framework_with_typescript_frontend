package api

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"

	"github.com/ite/backend/internal/plugin"
)

type Router struct {
	registry *plugin.Registry
	hub      *Hub
	mux      *http.ServeMux
}

func NewRouter(registry *plugin.Registry, hub *Hub) *Router {
	r := &Router{registry: registry, hub: hub, mux: http.NewServeMux()}
	r.routes()
	return r
}

func (r *Router) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	r.mux.ServeHTTP(w, req)
}

func (r *Router) routes() {
	r.mux.HandleFunc("/ws", r.hub.ServeWS)
	r.mux.HandleFunc("/api/plugins", r.handlePlugins)
	r.mux.HandleFunc("/api/plugins/", r.handlePlugin)
	r.mux.HandleFunc("/api/execute", r.handleExecute)
	r.mux.HandleFunc("/api/search", r.handleSearch)
	r.mux.HandleFunc("/api/output/files", r.handleOutputFiles)
	r.mux.HandleFunc("/api/output/read", r.handleOutputRead)
	r.mux.HandleFunc("/health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, map[string]string{"status": "ok"})
	})
}

func writeJSON(w http.ResponseWriter, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func (r *Router) handlePlugins(w http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	plugins := r.registry.GetAll()
	if plugins == nil {
		plugins = []*plugin.Plugin{}
	}
	writeJSON(w, plugins)
}

func (r *Router) handlePlugin(w http.ResponseWriter, req *http.Request) {
	path := req.URL.Path
	id := strings.TrimPrefix(path, "/api/plugins/")

	if id == "purge" {
		if req.Method != http.MethodDelete {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		r.registry.PurgeAll()
		r.hub.Broadcast("plugins_purged", nil)
		writeJSON(w, map[string]string{"message": "all plugins purged"})
		return
	}

	if id == "" {
		http.Error(w, "missing plugin id", http.StatusBadRequest)
		return
	}

	switch req.Method {
	case http.MethodGet:
		p, ok := r.registry.GetByID(id)
		if !ok {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		writeJSON(w, p)

	case http.MethodDelete:
		if err := r.registry.RemovePlugin(id); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		r.hub.Broadcast("plugin_removed", map[string]string{"id": id})
		writeJSON(w, map[string]string{"message": "plugin removed"})

	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func (r *Router) handleExecute(w http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var execReq plugin.ExecuteRequest
	if err := json.NewDecoder(req.Body).Decode(&execReq); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	p, ok := r.registry.GetByID(execReq.PluginID)
	if !ok {
		http.Error(w, "plugin not found", http.StatusNotFound)
		return
	}

	r.hub.Broadcast("execution_started", map[string]string{"plugin_id": execReq.PluginID})
	result := plugin.Execute(context.Background(), p, execReq)
	r.hub.Broadcast("execution_complete", result)

	writeJSON(w, result)
}

func (r *Router) handleSearch(w http.ResponseWriter, req *http.Request) {
	q := req.URL.Query().Get("q")
	var results []*plugin.Plugin
	if q == "" {
		results = r.registry.GetAll()
	} else {
		results = r.registry.Search(q)
	}
	if results == nil {
		results = []*plugin.Plugin{}
	}
	writeJSON(w, results)
}


// handleOutputFiles lists files in /output (the shared volume)
func (r *Router) handleOutputFiles(w http.ResponseWriter, req *http.Request) {
	if req.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	type FileEntry struct {
		Name    string `json:"name"`
		Path    string `json:"path"`
		SizeKB  int64  `json:"size_kb"`
		ModTime string `json:"mod_time"`
	}

	entries, err := os.ReadDir("/output")
	if err != nil {
		writeJSON(w, []FileEntry{})
		return
	}

	var files []FileEntry
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		files = append(files, FileEntry{
			Name:    e.Name(),
			Path:    "/output/" + e.Name(),
			SizeKB:  info.Size() / 1024,
			ModTime: info.ModTime().Format("15:04:05"),
		})
	}
	if files == nil {
		files = []FileEntry{}
	}
	writeJSON(w, files)
}

// handleOutputRead returns the content of a file in /output
func (r *Router) handleOutputRead(w http.ResponseWriter, req *http.Request) {
	name := req.URL.Query().Get("name")
	if name == "" {
		http.Error(w, "missing name", http.StatusBadRequest)
		return
	}
	// safety: no path traversal
	if strings.Contains(name, "/") || strings.Contains(name, "..") {
		http.Error(w, "invalid filename", http.StatusBadRequest)
		return
	}
	data, err := os.ReadFile("/output/" + name)
	if err != nil {
		http.Error(w, "file not found", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Write(data)
}
