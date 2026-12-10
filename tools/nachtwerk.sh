#!/bin/bash
# Nachtwerk: Claude Code werkt zelfstandig de takenlijst in docs/nachtwerk.md af.
# Gestart door macOS om 03:05 (~/Library/LaunchAgents/nl.lhoenterprise.kijkboek.nachtwerk.plist); ook met de hand te starten.
# - elke poging is een verse sessie (geen lange oude chat = minder gebruik); docs/nachtwerk.md is het geheugen
# - na een gebruikslimiet of een afgebroken sessie: een kwartier wachten en opnieuw, tot STOP_UUR
# - toestemmingen: alleen wat hieronder bij TOEGESTAAN staat; de rest wordt automatisch geweigerd (nooit wachten)
# Logboek: ~/Library/Logs/kijkboek-nachtwerk.log

export PATH="$HOME/.local/bin:/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd "$(dirname "$0")/.." || exit 1
LOG="$HOME/Library/Logs/kijkboek-nachtwerk.log"
STOP_UUR=14
TAKEN=docs/nachtwerk.md

# slot: er draait er altijd maar één (bijv. met de hand gestart én om 03:05 door macOS)
SLOT=/tmp/kijkboek-nachtwerk.slot
if ! mkdir "$SLOT" 2>/dev/null; then
  if kill -0 "$(cat "$SLOT/pid" 2>/dev/null)" 2>/dev/null; then echo "$(date '+%F %H:%M') draait al, niet opnieuw gestart" >> "$LOG"; exit 0; fi
  rm -rf "$SLOT"; mkdir "$SLOT" || exit 1   # oud slot van een gestopt script
fi
echo $$ > "$SLOT/pid"; trap 'rm -rf "$SLOT"' EXIT

# de prompt: het eerste ```-blok onder '## De prompt' in docs/nachtwerk.md (één plek)
PROMPT="$(awk '/^## De prompt/{z=1} z&&/^```/{n++; next} z&&n==1{print} n>=2{exit}' "$TAKEN")"
[ -n "$PROMPT" ] || { echo "$(date) geen prompt gevonden in $TAKEN" >> "$LOG"; exit 1; }
caffeinate -i -w $$ &   # Mac niet in slaap laten zolang dit script loopt

TOEGESTAAN=(Read Edit Write Glob Grep TodoWrite
  "Bash(npm run *)" "Bash(npm test*)" "Bash(node *)" "Bash(npx cap *)" "Bash(python3 *)"
  "Bash(git status*)" "Bash(git diff*)" "Bash(git log*)" "Bash(git show*)" "Bash(git add *)" "Bash(git commit *)"
  "Bash(ls *)" "Bash(cat *)" "Bash(head *)" "Bash(tail *)" "Bash(wc *)" "Bash(grep *)" "Bash(find *)" "Bash(sed *)"
  "Bash(awk *)" "Bash(sort *)" "Bash(uniq *)" "Bash(cut *)" "Bash(tr *)" "Bash(echo *)" "Bash(mkdir *)" "Bash(cp backups/rooktest-*)"
  "Bash(xcrun simctl *)" "Bash(sqlite3 -readonly *)" "Bash(cd *)"
  "mcp__plugin_playwright_playwright__*")
VERBODEN=("Bash(git push*)" "Bash(git reset*)" "Bash(git checkout*)" "Bash(git clean*)" "Bash(git rebase*)"
  "Bash(rm *)" "Bash(npm install*)" "Bash(npm i *)" "Bash(npm uninstall*)" "Bash(npx -y *)" "Bash(supabase *)"
  "Bash(curl *)" "Bash(sudo *)" "WebFetch" "WebSearch")

open_taken() { grep -Eq '— `(open|bezig)' "$TAKEN"; }

poging=0
while open_taken && [ "$(date +%H)" -lt "$STOP_UUR" ]; do
  poging=$((poging + 1))
  echo "===== $(date '+%Y-%m-%d %H:%M') poging $poging =====" >> "$LOG"
  claude -p "$PROMPT" --permission-mode acceptEdits --permission-prompts none \
    --allowedTools "${TOEGESTAAN[@]}" --disallowedTools "${VERBODEN[@]}" >> "$LOG" 2>&1
  echo "----- $(date '+%H:%M') sessie gestopt (code $?) -----" >> "$LOG"
  open_taken || break
  sleep 900   # een kwartier: limiet nog niet vrij, of sessie afgebroken
done
echo "===== $(date '+%Y-%m-%d %H:%M') klaar: $(open_taken && echo 'nog open taken (stopuur)' || echo 'alle taken klaar of overgeslagen') =====" >> "$LOG"
