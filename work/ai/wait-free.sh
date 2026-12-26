# waits until no other session or test uses the editor, game or server for 10 seconds
n=0; while [ $n -lt 10 ]; do if tasklist | grep -qi "takedown"; then n=0; else n=$((n+1)); fi; sleep 1; done
