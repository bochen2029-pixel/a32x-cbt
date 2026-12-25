cd /tmp/claude-0/s/259030065648/scratchpad
(timeout 1500 ./exp/rg_new 7000 600 1 2 1 > c3_band.txt 2>&1) &
(for k in 4 2 1 3; do timeout 500 ./exp/rg2_new 7000 300 1 2 1 $k > c3_open_$k.txt 2>&1; done; timeout 500 ./exp/rg2_new 7000 200 1 2 0 4 > c3_roofed_4.txt 2>&1; timeout 500 ./exp/rg_new 7000 200 1 2 0 > c3_roofed.txt 2>&1) &
wait
