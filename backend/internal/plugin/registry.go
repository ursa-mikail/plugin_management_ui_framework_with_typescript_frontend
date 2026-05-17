package plugin

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type PluginStatus string

const (
	StatusActive   PluginStatus = "active"
	StatusInactive PluginStatus = "inactive"
	StatusError    PluginStatus = "error"
)

type IOSchema struct {
	Name        string   `json:"name"`
	Type        string   `json:"type"` // string, file, number, select
	Description string   `json:"description"`
	Required    bool     `json:"required"`
	Options     []string `json:"options,omitempty"`
	Default     string   `json:"default,omitempty"`
	Placeholder string   `json:"placeholder,omitempty"`
}

type Plugin struct {
	ID           string       `json:"id"`
	Name         string       `json:"name"`
	Version      string       `json:"version"`
	Description  string       `json:"description"`
	Author       string       `json:"author"`
	Category     string       `json:"category"`
	Tags         []string     `json:"tags"`
	Status       PluginStatus `json:"status"`
	Inputs       []IOSchema   `json:"inputs"`
	Outputs      []IOSchema   `json:"outputs"`
	ManifestPath string       `json:"manifest_path"`
	AddedAt      time.Time    `json:"added_at"`
	Command      string       `json:"command,omitempty"`
	Icon         string       `json:"icon"`
}

type Manifest struct {
	Name        string     `json:"name"`
	Version     string     `json:"version"`
	Description string     `json:"description"`
	Author      string     `json:"author"`
	Category    string     `json:"category"`
	Tags        []string   `json:"tags"`
	Inputs      []IOSchema `json:"inputs"`
	Outputs     []IOSchema `json:"outputs"`
	Command     string     `json:"command"`
	Icon        string     `json:"icon"`
}

type Registry struct {
	mu      sync.RWMutex
	plugins map[string]*Plugin
}

func NewRegistry() *Registry {
	return &Registry{plugins: make(map[string]*Plugin)}
}

func (r *Registry) ScanDir(dir string) error {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return fmt.Errorf("cannot read plugin dir: %w", err)
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		manifestPath := filepath.Join(dir, entry.Name(), "plugin.json")
		if _, err := os.Stat(manifestPath); err == nil {
			if err := r.LoadPlugin(manifestPath); err != nil {
				fmt.Printf("⚠️  Failed to load %s: %v\n", entry.Name(), err)
			}
		}
	}
	return nil
}

func (r *Registry) LoadPlugin(manifestPath string) error {
	data, err := os.ReadFile(manifestPath)
	if err != nil {
		return err
	}
	var m Manifest
	if err := json.Unmarshal(data, &m); err != nil {
		return fmt.Errorf("invalid manifest JSON: %w", err)
	}
	id := strings.ToLower(strings.ReplaceAll(strings.ReplaceAll(m.Name, " ", "-"), "/", "-"))
	// strip emoji from id
	id = strings.Map(func(r rune) rune {
		if r > 127 {
			return -1
		}
		return r
	}, id)
	id = strings.Trim(id, "-")
	if id == "" {
		id = fmt.Sprintf("plugin-%d", time.Now().UnixNano())
	}

	p := &Plugin{
		ID:           id,
		Name:         m.Name,
		Version:      m.Version,
		Description:  m.Description,
		Author:       m.Author,
		Category:     m.Category,
		Tags:         m.Tags,
		Status:       StatusActive,
		Inputs:       m.Inputs,
		Outputs:      m.Outputs,
		ManifestPath: manifestPath,
		AddedAt:      time.Now(),
		Command:      m.Command,
		Icon:         m.Icon,
	}
	if p.Icon == ""     { p.Icon = "⚙️" }
	if p.Category == "" { p.Category = "General" }
	if p.Inputs == nil  { p.Inputs = []IOSchema{} }
	if p.Outputs == nil { p.Outputs = []IOSchema{} }
	if p.Tags == nil    { p.Tags = []string{} }

	r.mu.Lock()
	r.plugins[id] = p
	r.mu.Unlock()

	fmt.Printf("✅ Loaded plugin: %s v%s\n", p.Name, p.Version)
	return nil
}

func (r *Registry) RemovePlugin(id string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	p, exists := r.plugins[id]
	if !exists {
		return fmt.Errorf("plugin %s not found", id)
	}
	pluginDir := filepath.Dir(p.ManifestPath)
	if err := os.RemoveAll(pluginDir); err != nil {
		return fmt.Errorf("failed to remove plugin dir: %w", err)
	}
	delete(r.plugins, id)
	return nil
}

func (r *Registry) PurgeAll() error {
	r.mu.Lock()
	defer r.mu.Unlock()
	for id, p := range r.plugins {
		pluginDir := filepath.Dir(p.ManifestPath)
		os.RemoveAll(pluginDir)
		delete(r.plugins, id)
	}
	return nil
}

func (r *Registry) GetAll() []*Plugin {
	r.mu.RLock()
	defer r.mu.RUnlock()
	result := make([]*Plugin, 0, len(r.plugins))
	for _, p := range r.plugins {
		result = append(result, p)
	}
	return result
}

func (r *Registry) GetByID(id string) (*Plugin, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	p, ok := r.plugins[id]
	return p, ok
}

func (r *Registry) Search(query string) []*Plugin {
	r.mu.RLock()
	defer r.mu.RUnlock()
	query = strings.ToLower(query)
	var results []*Plugin
	for _, p := range r.plugins {
		if strings.Contains(strings.ToLower(p.Name), query) ||
			strings.Contains(strings.ToLower(p.Description), query) ||
			strings.Contains(strings.ToLower(p.Category), query) {
			results = append(results, p)
			continue
		}
		for _, tag := range p.Tags {
			if strings.Contains(strings.ToLower(tag), query) {
				results = append(results, p)
				break
			}
		}
	}
	return results
}

func (r *Registry) UnloadByManifest(manifestPath string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for id, p := range r.plugins {
		if p.ManifestPath == manifestPath {
			delete(r.plugins, id)
			fmt.Printf("🗑️  Unloaded plugin: %s\n", p.Name)
			return
		}
	}
}
