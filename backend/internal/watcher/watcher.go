package watcher

import (
	"log"
	"os"
	"path/filepath"
	"time"

	"github.com/ite/backend/internal/api"
	"github.com/ite/backend/internal/plugin"
)

type FileWatcher struct {
	dir      string
	registry *plugin.Registry
	hub      *api.Hub
	known    map[string]time.Time
}

func NewFileWatcher(dir string, registry *plugin.Registry, hub *api.Hub) *FileWatcher {
	return &FileWatcher{
		dir:      dir,
		registry: registry,
		hub:      hub,
		known:    make(map[string]time.Time),
	}
}

func (fw *FileWatcher) Watch() {
	log.Printf("👀 Polling plugin directory: %s (every 2s)", fw.dir)
	for {
		fw.scan()
		time.Sleep(2 * time.Second)
	}
}

func (fw *FileWatcher) scan() {
	entries, err := os.ReadDir(fw.dir)
	if err != nil {
		return
	}

	seen := map[string]bool{}

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		manifestPath := filepath.Join(fw.dir, entry.Name(), "plugin.json")
		info, err := os.Stat(manifestPath)
		if err != nil {
			continue
		}

		seen[manifestPath] = true
		modTime := info.ModTime()

		if prev, exists := fw.known[manifestPath]; !exists || modTime.After(prev) {
			fw.known[manifestPath] = modTime
			if err := fw.registry.LoadPlugin(manifestPath); err != nil {
				log.Printf("failed to load %s: %v", manifestPath, err)
				fw.hub.Broadcast("plugin_error", map[string]string{
					"path":  manifestPath,
					"error": err.Error(),
				})
			} else {
				plugins := fw.registry.GetAll()
				fw.hub.Broadcast("plugin_added", plugins)
			}
		}
	}

	// Detect removals
	for path := range fw.known {
		if !seen[path] {
			delete(fw.known, path)
			fw.registry.UnloadByManifest(path)
			plugins := fw.registry.GetAll()
			fw.hub.Broadcast("plugin_removed", plugins)
		}
	}
}
