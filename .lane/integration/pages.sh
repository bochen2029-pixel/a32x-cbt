#!/bin/bash
# pages.sh <orbit folder> <log folder>: the page suite, one file at a time, in three streams, the long ones apart
cd $1/web; L=$2; mkdir -p $L; rm -f $L/*.log
long="play alive tour page adapt-page"; quick=$(ls test/*.test.mjs | sed 's#test/##;s#\.test\.mjs##' | grep -v -x -F "$(tr ' ' '\n' <<<"$long")")
one() { node --test --test-timeout=900000 test/$1.test.mjs > $L/$1.log 2>&1; f=$(grep -E '^# fail' $L/$1.log | cut -d' ' -f3); p=$(grep -E '^# pass' $L/$1.log | cut -d' ' -f3); [ "$f" = 0 ] && echo "ok   $1 $p" || { echo "FAIL $1 (pass $p, fail $f)"; grep -E "^not ok|^    not ok|error: |Error:" $L/$1.log | head -4 | cut -c1-220; }; }
export -f one; export L
(echo $quick | tr ' ' '\n' | xargs -P 2 -I{} bash -c 'one {}') & (for t in $long; do [ -e test/$t.test.mjs ] && one $t; done) & wait
