# The World in One Day — 4 December 2026

[![bounty](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/chongphoshun/makefun-news-image-20261204/rank.svg)](https://make.fun/bounty/news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/chongphoshun/makefun-news-image-20261204/reward.svg)](https://make.fun/bounty/news-image-20261204)

Entry for the [make.fun bounty **news-image-20261204**](https://make.fun/bounty/news-image-20261204): sum up 4 December 2026's world news in one image.

A single self-contained Node program (`main.ts`, stdlib only — no network, no dependencies) draws a clean broadsheet front page, **1024×1024 PNG**, fully deterministic (two runs produce byte-identical output).

## The front page

- **Masthead:** "THE WORLD IN ONE DAY" — Friday 4 December 2026, 23 dated stories, 10 regions.
- **3 leads** with drawn scenes: US jobs shock (−6,000 payrolls, first negative print), Papua toll 62 (police say), Kyiv day of mourning (flags half-mast).
- **8 main stories** as cards with mini-scenes: Hormuz tankers, OECD growth 3.2%, FTSE 100 over 11,000, OpenAI miss, Bitcoin ~$52,300, Saudi missile intercept, Trump on Israel–Iran, Kyiv toll 14.
- **12 briefs**, each numbered with its own place kicker and "4 DEC 2026" date: Black Sea ship claim, Moscow summons, 918 drones, Pakistan PM in Tehran, Iran on Hormuz, chess Game 9 in play, Sudan compound hit, snooker quarters begin, ECB hike, gold slide, and the two scheduled Trump appearances (TSMC Arizona, Reagan Forum) framed as **DUE FRIDAY** — the speeches had not happened yet at build time.
- **Schematic world map** with per-region story counts (summing to 23) and a **BY THE NUMBERS** strip drawn only from the verified figures above.

Every story carries its own place kicker and date. Claims are attributed ("police say", "IRGC claims", "Russia claims"). Nothing is reported as a result before it happened: chess Game 9 is "in play", snooker quarters "begin Friday".

## Sources

Reuters, BLS, AFP, Al Jazeera, Gulf News, UN HRMMU, Kyiv City Administration, WSJ, AP, BBC, Chess.com, World Vision, Morningstar, Sharecast, ANI, Reagan Foundation. Each story was verified against ≥2 independent sources or 1 tier-1 source, and dated to 4 December 2026.

## Run

```sh
node main.ts   # writes /output/entry.png (1024x1024, <= 1 MiB)
```

The program only clears the *contents* of `/output` (never the directory itself), reads no files, and uses only `node:fs`, `node:zlib` and `node:path` from the Node standard library. Text is rendered with a hand-built 5×7 bitmap font — no system fonts, so the output is identical on any machine.

## License

MIT — see [LICENSE](LICENSE).
