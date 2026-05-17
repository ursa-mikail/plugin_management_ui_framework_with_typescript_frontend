package main

import (
	"log"
	"net/http"
	"os"

	"github.com/ite/backend/internal/api"
	"github.com/ite/backend/internal/plugin"
	"github.com/ite/backend/internal/watcher"
)

type corsMiddleware struct{ next http.Handler }

func (c *corsMiddleware) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "*")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	c.next.ServeHTTP(w, r)
}

func main() {
	pluginDir := os.Getenv("PLUGIN_DIR")
	if pluginDir == "" {
		pluginDir = "./plugins"
	}

	os.MkdirAll(pluginDir, 0755)

	registry := plugin.NewRegistry()
	hub := api.NewHub()
	go hub.Run()

	fw := watcher.NewFileWatcher(pluginDir, registry, hub)
	go fw.Watch()

	// Load existing plugins at startup
	if err := registry.ScanDir(pluginDir); err != nil {
		log.Printf("Initial scan: %v", err)
	}

	router := api.NewRouter(registry, hub)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("🚀 ITE Backend running on :%s", port)
	log.Printf("📁 Plugin dir: %s", pluginDir)
	log.Fatal(http.ListenAndServe(":"+port, &corsMiddleware{next: router}))
}
