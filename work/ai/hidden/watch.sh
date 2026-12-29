# Runs TDXWatch.uc with a player who stands at the start: watch.sh <map> <game> <seconds> <more options> <number, for several at once>. Compile first with make.py
# Options: ?At=2 which start   ?X=?Y=?Z= anywhere   ?VX=?VY= walks, units per second
cd "$(dirname "$0")/../../../editor/Binaries/Win64"; n=${5:-0}
timeout 80 ./TakedownGame.com server "$1?game=TakedownGame.$2?BombsDifficulty=99?Difficulty=0?Mutator=TDXMenu.TDXMutator,TDXTest.TDXWatch?Fake=${3:-15}$4" -ENGINEINI='..\..\TakedownGame\Config\TDX-MakeEngine.ini' -nopause -unattended -port=$((7797+n)) -multihome=127.0.0.1 -log LOG=TDXWatch$n.log >/dev/null 2>&1 </dev/null
grep -a "TDXT \|TDXMenu: TDX" ../../TakedownGame/Logs/TDXWatch$n.log | cut -d' ' -f3-
