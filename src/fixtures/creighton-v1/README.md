# Creighton test charts, set v1: the truth

`vectors-truth.json` is the truth of hds-reader-bench's generated test-chart set `v1` (`creighton-charts`, 20 charts
`chart-v1-01.jpg` to `chart-v1-20.jpg`, seeds 1 to 20; plan 128 D109), copied as is. Every value is made up from a
seed; nothing comes from a person. Its form is the H4 scorer's (`row` from 0, `column`, `bleeding`, `code`,
`frequency`, `peak`, `mustAsk`).

The pictures are not here: generate them with hds-reader-bench (`node src/cli.ts creighton-charts --out out/creighton-v1`)
and pick one in the trainer. The trainer finds its truth by the file name.
