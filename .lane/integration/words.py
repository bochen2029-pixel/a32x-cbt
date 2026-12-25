# What the owner has written in this session, in their own words, out of the harness's transcript: for the integrating session to read again
# after its memory was summarised, beside CONTINUE.md, which tells it in other words. It prints to the terminal and nowhere else:
# the words are theirs and do not go into the repository.
#     python3 -I .lane/integration/words.py [since, as 2026-12-23T20] [the most characters of each]
import glob, json, os, sys
since = sys.argv[1] if len(sys.argv) > 1 else '2026-12-23T20'
most = int(sys.argv[2]) if len(sys.argv) > 2 else 3000
seen, out = set(), []
for path in glob.glob(os.path.expanduser('~/.claude/projects/*/*.jsonl')):
    for line in open(path, errors='replace'):
        try: e = json.loads(line)
        except Exception: continue
        parts, how = [], 'typed'
        if e.get('type') == 'user' and not e.get('isMeta') and not e.get('isCompactSummary'):
            c = e.get('message', {}).get('content')
            parts = [c] if isinstance(c, str) else [b['text'] for b in c or [] if isinstance(b, dict) and b.get('type') == 'text']
        elif e.get('type') == 'attachment' and e.get('attachment', {}).get('type') == 'queued_command':
            q, how = e['attachment'].get('prompt'), 'while working'
            parts = [q] if isinstance(q, str) else [b['text'] for b in q or [] if isinstance(b, dict) and b.get('type') == 'text']
        for text in parts:
            text = text.strip()
            if not text or text in seen: continue
            seen.add(text)
            out.append((e.get('timestamp', ''), how, text))
skip = ('<task-notification', '[SYSTEM NOTIFICATION', '<system-reminder', 'Tool loaded', 'Stop hook', 'This session is being continued', '<local-command', '[Request interrupted')
for t, how, text in sorted(out):
    if t >= since and not text.startswith(skip): print(f'{t[:16]} {how}: ' + text[:most].replace('\n', ' ') + '\n')
