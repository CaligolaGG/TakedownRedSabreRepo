# Runs TDXKeys.uc. Its settings go into the editor copy's own TakedownTDX.ini, which is removed again
cd "$(dirname "$0")/../../../editor/Binaries/Win64"
timeout 80 ./TakedownGame.com server "TDX_Hotel_AI_Adv?game=TakedownGame.TDTangoHuntGame?Difficulty=0?Mutator=TDXMenu.TDXMutator,TDXTest.TDXKeys" -ENGINEINI='..\..\TakedownGame\Config\TDX-MakeEngine.ini' -nopause -unattended -port=7810 -multihome=127.0.0.1 -log LOG=TDXKeys.log >/dev/null 2>&1 </dev/null
grep -a "TDXT \|TDXMenuUI.*None\|ScriptWarn.*Out of" ../../TakedownGame/Logs/TDXKeys.log | cut -d' ' -f3- | cut -c1-200; rm -f ../../TakedownGame/Config/TakedownTDX.ini
