# Runs TDXEntr.uc on one map: entr.sh <map> <port>
cd "$(dirname "$0")/../../../editor/Binaries/Win64"
timeout 80 ./TakedownGame.com server "$1?game=TakedownGame.TDTangoHuntGame?Difficulty=0?Mutator=TDXMenu.TDXMutator,TDXTest.TDXEntr" -ENGINEINI='..\..\TakedownGame\Config\TDX-MakeEngine.ini' -nopause -unattended -port=$2 -multihome=127.0.0.1 -log LOG=TDXEntr$2.log >/dev/null 2>&1 </dev/null
echo "== $1"; grep -a "TDXT \|TDXMenuUI.*None\|TDXMenu.*Accessed None" ../../TakedownGame/Logs/TDXEntr$2.log | cut -d' ' -f3- | cut -c1-200; rm -f ../../TakedownGame/Logs/TDXEntr$2.log
