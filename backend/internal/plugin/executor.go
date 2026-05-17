package plugin

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

type ExecuteRequest struct {
	PluginID string            `json:"plugin_id"`
	Inputs   map[string]string `json:"inputs"`
	OutputTo string            `json:"output_to"` // "stdout" | filepath
}

type ExecuteResult struct {
	PluginID  string        `json:"plugin_id"`
	Success   bool          `json:"success"`
	Output    string        `json:"output"`
	Error     string        `json:"error,omitempty"`
	FilePath  string        `json:"file_path,omitempty"`
	Duration  time.Duration `json:"duration_ms"`
	Timestamp time.Time     `json:"timestamp"`
	Command   string        `json:"command"`
	WorkDir   string        `json:"work_dir"`
}

func Execute(ctx context.Context, p *Plugin, req ExecuteRequest) ExecuteResult {
	start := time.Now()
	pluginDir := filepath.Dir(p.ManifestPath)

	result := ExecuteResult{
		PluginID:  p.ID,
		Timestamp: start,
		Command:   p.Command,
		WorkDir:   pluginDir,
	}

	if p.Command == "" {
		result.Error = "plugin has no command defined in plugin.json"
		return result
	}

	// Build env — inputs become ITE_<NAME> uppercased with spaces→underscores
	env := os.Environ()
	for k, v := range req.Inputs {
		key := strings.ToUpper(strings.ReplaceAll(k, "-", "_"))
		env = append(env, fmt.Sprintf("ITE_%s=%s", key, v))
	}

	parts := strings.Fields(p.Command)
	if len(parts) == 0 {
		result.Error = "command is empty"
		return result
	}

	// Resolve executable relative to plugin dir if it's not on PATH
	exe := parts[0]
	if _, err := exec.LookPath(exe); err != nil {
		candidate := filepath.Join(pluginDir, exe)
		if _, err2 := os.Stat(candidate); err2 == nil {
			parts[0] = candidate
		}
	}

	cmdCtx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()

	cmd := exec.CommandContext(cmdCtx, parts[0], parts[1:]...)
	cmd.Dir = pluginDir
	cmd.Env = env

	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	runErr := cmd.Run()

	// Always combine stdout + stderr so the user sees everything
	stdoutStr := stdout.String()
	stderrStr := stderr.String()

	combined := stdoutStr
	if stderrStr != "" {
		// Only append stderr if it contains something useful (not just deprecation warnings)
		stderrLines := strings.Split(stderrStr, "\n")
		var realErrors []string
		for _, line := range stderrLines {
			if line == "" { continue }
			if strings.Contains(line, "DeprecationWarning") { continue }
			if strings.Contains(line, "scheduled for removal") { continue }
			realErrors = append(realErrors, line)
		}
		if len(realErrors) > 0 {
			if combined != "" {
				combined += "\n"
			}
			combined += "--- stderr ---\n" + strings.Join(realErrors, "\n")
		}
	}

	if runErr != nil {
		if combined == "" {
			combined = fmt.Sprintf("Process failed: %v", runErr)
		} else {
			combined = fmt.Sprintf("Process failed: %v\n\n%s", runErr, combined)
		}
		result.Error = combined
		result.Output = combined // show in UI even on failure
		result.Duration = time.Since(start)
		return result
	}

	// Route output
	if req.OutputTo != "" && req.OutputTo != "stdout" {
		outPath := req.OutputTo
		// Ensure parent dir exists
		os.MkdirAll(filepath.Dir(outPath), 0755)
		if err := os.WriteFile(outPath, []byte(stdoutStr), 0644); err != nil {
			result.Error = fmt.Sprintf("failed to write to %s: %v\n\nPlugin output was:\n%s", outPath, err, stdoutStr)
			result.Output = result.Error
			result.Duration = time.Since(start)
			return result
		}
		result.FilePath = outPath
		result.Output = fmt.Sprintf("✅ Output written to: %s\n\n%s", outPath, stdoutStr)
	} else {
		result.Output = combined
	}

	result.Success = true
	result.Duration = time.Since(start)
	return result
}
