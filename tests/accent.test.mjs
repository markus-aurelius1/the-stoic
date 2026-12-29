import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { accentColors, contrast } from "../src/accent.ts";
import { themes } from "../src/model.ts";

const css = readFileSync(new URL("../src/tokens.css", import.meta.url), "utf8");
const black = "#000000",
  white = "#ffffff";
const corrected = {
  Light: [black, "#70747a", "#707414", "#808080"],
  Dark: ["#787b7d", white, "#ffff00", "#808080"],
  OLED: ["#666666", white, "#ffff00", "#808080"],
  Pastel: [black, "#706375", "#857923", "#787679"],
  Cozy: ["#7e776f", white, "#ffff00", "#808080"],
  Minimal: [black, "#808080", "#999900", "#808080"],
};
for (const theme of themes) {
  const block = css.split('[data-theme="' + theme + '"]')[1].split("}")[0];
  const ground = block.match(/--ground:\s*(#\w+)/)[1],
    ink = block.match(/--ink:\s*(#\w+)/)[1];
  for (const [i, input] of [black, white, "#ffff00", "#808080"].entries()) {
    test(
      theme + " corrects " + input + " at the first passing 10% step",
      () => {
        const { "--accent": accent, "--on-accent": on } = accentColors(
          input,
          ground,
          ink,
        );
        assert.equal(accent, corrected[theme][i]);
        assert.ok(contrast(accent, ground) >= 3);
        assert.equal(
          on,
          contrast(accent, black) > contrast(accent, white) ? black : white,
        );
        assert.ok(contrast(accent, on) >= 4.5);
      },
    );
  }
}
