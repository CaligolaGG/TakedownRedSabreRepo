# Runs TDXSight.uc: sight.sh <map> <game>. Compile first with make.py
cd "$(dirname "$0")/../../../editor/Binaries/Win64"
timeout 100 ./TakedownGame.com server "$1?game=TakedownGame.$2?Difficulty=0?Mutator=TDXMenu.TDXMutator,TDXTest.TDXSight" -ENGINEINI='..\..\TakedownGame\Config\TDX-MakeEngine.ini' -nopause -unattended -port=7797 -multihome=127.0.0.1 -log >/dev/null 2>&1 </dev/null
grep -a "TDXT " ../../TakedownGame/Logs/Launch.log | cut -d' ' -f3-
