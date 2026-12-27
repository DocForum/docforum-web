Phase W7: the practice and facility insight cards use theme tokens instead of
hard-coded hex colours
([issue #448](https://github.com/DocForum/docforum-web/issues/448)).
Adds `--color-chart-1` … `--color-chart-6` to every theme block in
`src/styles/global.css`, replaces the literal hex values in the no-show,
turnaround, volume and rejection-reasons cards and their CSS modules, and
extends `src/styles/contrast.test.ts` so chart tokens meet WCAG 1.4.11 (3:1)
on the card surface in light, dark and high-contrast themes.
