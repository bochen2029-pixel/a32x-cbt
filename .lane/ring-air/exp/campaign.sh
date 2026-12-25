cd /tmp/claude-0/s/259030065648/scratchpad
(timeout 1500 ./exp/rg_big 1000 500 1 2 1 > camp_band.txt 2>&1) &
(for k in 1 2 3 4; do timeout 400 ./exp/rg2_big 1000 250 1 2 1 $k > camp_open_$k.txt 2>&1; done) &
(timeout 600 ./exp/rg_big 1000 200 1 2 0 > camp_roofed.txt 2>&1; for k in 1 2 3 4; do timeout 400 ./exp/rg2_big 1000 150 1 2 0 $k > camp_roofed_$k.txt 2>&1; done) &
wait
