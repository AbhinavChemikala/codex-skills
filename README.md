# Codex Skills

Custom Codex skills for PDF workflows and Construct 3 project automation.

## Install

These commands install the skills into Codex's local skills folder. Restart Codex, or start a new Codex thread, after installing so the skills are discovered.

### Install With Codex

Open Codex and paste this prompt:

```text
Install the Codex skills from https://github.com/AbhinavChemikala/codex-skills into my local Codex skills folder.

Please:
1. Clone the repo to a temporary folder.
2. Create my local skills folder if it does not exist.
3. Copy the skill folders into the local skills folder without deleting any unrelated existing skills.
4. Tell me which skills were installed and whether I need to restart Codex or open a new thread.
```

Codex should install the skills into `~/.codex/skills` on macOS/Linux or `$HOME\.codex\skills` on Windows. If your setup uses the older `~/.agents/skills` path, tell Codex to use that folder instead.

### macOS/Linux

Fresh install when you do not already have a local skills folder:

```bash
git clone https://github.com/AbhinavChemikala/codex-skills.git "$HOME/.codex/skills"
```

If you already have `~/.codex/skills`, copy these skills into it:

```bash
tmp_dir="$(mktemp -d)"
git clone https://github.com/AbhinavChemikala/codex-skills.git "$tmp_dir/codex-skills"
mkdir -p "$HOME/.codex/skills"
cp -R "$tmp_dir/codex-skills"/construct3-* "$HOME/.codex/skills/"
cp -R "$tmp_dir/codex-skills"/pdf "$HOME/.codex/skills/"
```

### Windows (PowerShell)

Fresh install when you do not already have a local skills folder:

```powershell
git clone https://github.com/AbhinavChemikala/codex-skills.git "$HOME\.codex\skills"
```

If you already have `$HOME\.codex\skills`, copy these skills into it:

```powershell
$tmp = Join-Path $env:TEMP "codex-skills"
Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
git clone https://github.com/AbhinavChemikala/codex-skills.git $tmp
New-Item -ItemType Directory -Force "$HOME\.codex\skills" | Out-Null
Copy-Item -LiteralPath "$tmp\construct3-organize-events" -Destination "$HOME\.codex\skills\construct3-organize-events" -Recurse -Force
Copy-Item -LiteralPath "$tmp\construct3-pdf-scaffold" -Destination "$HOME\.codex\skills\construct3-pdf-scaffold" -Recurse -Force
Copy-Item -LiteralPath "$tmp\construct3-pdf-scaffold-v2" -Destination "$HOME\.codex\skills\construct3-pdf-scaffold-v2" -Recurse -Force
Copy-Item -LiteralPath "$tmp\construct3-resize-project" -Destination "$HOME\.codex\skills\construct3-resize-project" -Recurse -Force
Copy-Item -LiteralPath "$tmp\pdf" -Destination "$HOME\.codex\skills\pdf" -Recurse -Force
```

Some older examples use `~/.agents/skills` instead of `~/.codex/skills`. If your Codex or agent build reads that older folder, replace `.codex` with `.agents` in the commands above.

## Included Skills

| Skill | Purpose |
| --- | --- |
| `construct3-organize-events` | Organize Construct 3 event sheet JSON into readable top-level groups while preserving behavior. |
| `construct3-pdf-scaffold` | Create a Construct 3 source project scaffold from a PDF story or activity document using the included template. |
| `construct3-pdf-scaffold-v2` | Create a Construct 3 source project scaffold from a PDF story/activity document using the updated Letter G V2 template. |
| `construct3-resize-project` | Resize Construct 3 source projects, including layouts, objects, event-sheet values, and simple script constants. |
| `pdf` | Read, create, render, and review PDF files with layout-aware workflows. |

## Update

If you cloned this repository directly into your skills folder:

```bash
git -C "$HOME/.codex/skills" pull
```

On Windows:

```powershell
git -C "$HOME\.codex\skills" pull
```

If you copied the folders into an existing skills directory, rerun the copy install commands to refresh them.

## Use

Once installed, ask Codex for tasks that match the skill names or descriptions, for example:

```text
Use construct3-resize-project to convert this Construct 3 project from 1920x1080 to 1280x720.
```

```text
Use pdf to render and inspect this PDF before editing it.
```

## Notes

- These are local Codex skills. Each skill folder contains its own `SKILL.md`.
- The Construct 3 scaffold skill includes a template project under `construct3-pdf-scaffold/assets/goat-template`.
- Keep your own private or sensitive project files out of the skills directory before publishing or syncing.
