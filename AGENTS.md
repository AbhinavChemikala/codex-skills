# Repository Instructions

This repository publishes Abhinav's custom Codex skills.

## Keep Skills Synced

When Abhinav creates or updates a local custom skill, sync it into this repository and push it to GitHub.

Source folder:

```text
C:\Users\Abhinav\.codex\skills
```

Repository:

```text
https://github.com/AbhinavChemikala/codex-skills
```

Sync rules:

- Copy custom skill directories from `C:\Users\Abhinav\.codex\skills` into the repository root.
- Skip `.system`, plugin/cache folders, empty runtime folders, and generated dependency folders such as `node_modules` or `__pycache__`.
- A publishable skill directory should normally contain `SKILL.md`.
- Preserve existing skill assets, scripts, references, and agent files.
- Update `README.md` when adding a new skill so the install docs and included skill list stay accurate.
- Commit with a concise message such as `Add <skill-name> skill` or `Update custom skills`.
- Push to `origin/main` on `AbhinavChemikala/codex-skills`.
- Do not delete skills from the repository unless Abhinav explicitly asks.

If Git authentication points at the wrong GitHub account, switch to `AbhinavChemikala` before pushing:

```powershell
gh auth switch --hostname github.com --user AbhinavChemikala
gh auth setup-git
```
