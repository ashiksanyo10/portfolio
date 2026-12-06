#!/bin/sh
# Install the Q-Day skill. One SKILL.md, copied to every folder agents read skills from:
#   ~/.agents/skills   Codex, Cursor, Gemini CLI, Kiro CLI, Windsurf/Devin, VS Code
#   ~/.claude/skills   Claude Code
#   ~/.copilot/skills  GitHub Copilot (VS Code)
#   ~/.kiro/skills     Kiro IDE
# Usage:
#   curl -fsSL https://<site>/projects/q-day/install.sh | QDAY_BASE=https://<site>/projects/q-day sh
#   sh install.sh --claude         only some: --agents --claude --copilot --kiro
set -eu
BASE="${QDAY_BASE:-__BASE__}"
HERE="$(cd "$(dirname "$0")" 2>/dev/null && pwd || echo .)"

all="agents claude copilot kiro"
want="$all"
if [ $# -gt 0 ]; then
  want=""
  for a in "$@"; do
    case "$a" in
      --agents|--codex|--cursor|--gemini) want="$want agents" ;;
      --claude) want="$want claude" ;; --copilot) want="$want copilot" ;; --kiro) want="$want kiro" ;;
      *) echo "unknown option: $a (use --agents, --claude, --copilot, --kiro)"; exit 1 ;;
    esac
  done
fi

install_to() { # install_to <skills-root>
  dest="$1/q-day/SKILL.md"
  mkdir -p "$(dirname "$dest")"
  if [ -f "$HERE/skill/SKILL.md" ]; then cp "$HERE/skill/SKILL.md" "$dest"
  elif [ "$BASE" = "__BASE__" ]; then
    echo "Set QDAY_BASE to the folder URL, e.g. QDAY_BASE=https://your-site/projects/q-day sh install.sh"; exit 1
  else curl -fsSL "$BASE/skill/SKILL.md" -o "$dest"; fi
  echo "  installed $dest"
}

for t in $want; do install_to "$HOME/.$t/skills"; done
echo "Done. Restart your agent, then ask it: make example.com Q-Day ready"
