# Runs TDXTest.uc in a match on the editor's hidden server (about 11 s, no window, no player): run.sh <map> <game> <hearing limit> <what the test does, see TDXTest.uc>
# First compile it: python make.py. Afterwards: rm -rf the TDXTest files in editor/Development/Src and editor/TakedownGame/Script
cd "$(dirname "$0")/../../../editor/Binaries/Win64"
timeout 90 ./TakedownGame.com server "$1?game=TakedownGame.$2?Difficulty=0?Mutator=TDXMenu.TDXMutator,TDXTest.TDXTest?Lim=${3:-0}?Shoot=${4:-0}" -ENGINEINI='..\..\TakedownGame\Config\TDX-MakeEngine.ini' -nopause -unattended -port=7797 -multihome=127.0.0.1 -log >/dev/null 2>&1 </dev/null
grep -a "TDXT " ../../TakedownGame/Logs/Launch.log | cut -d' ' -f3-
