# the checks of what enemies notice, all at once; results in work/ai/w*.txt
cd "$(dirname "$0")"; W="bash watch.sh TDX_Hotel_AI_Adv TDBombDisarmGame"
$W 6 '?Mind=1?Face=300' 0 > ../w0.txt & $W 14 '?Mind=1?At=0' 1 > ../w1.txt & $W 14 '?Mind=1?At=1' 2 > ../w2.txt &
$W 14 '?Mind=1?At=1?See=2000' 3 > ../w3.txt & $W 8 '?Mind=1?Face=300?Calls=1000' 4 > ../w4.txt & $W 8 '?Mind=1?Face=300?Calls=0?See=200' 5 > ../w5.txt &
wait; for i in 0 1 2 3 4 5; do echo "== $i"; grep "s at \|TDXMenu\|front\|enemies" ../w$i.txt | cut -c1-230 | head -${1:-34}; done
