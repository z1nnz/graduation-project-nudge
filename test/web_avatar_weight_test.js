const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const dir = sub => path.resolve(__dirname, "../web_dashboard/assets/avatar", sub);
const pngSize = file => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("avatar face icons are small enough for phones on mobile data", () => {
  for (const name of fs.readdirSync(dir("icons")).filter(f => f.endsWith(".png"))) {
    const file = path.join(dir("icons"), name);
    assert.ok(fs.statSync(file).size < 400_000, name + " is " + fs.statSync(file).size + " bytes");
    assert.ok(pngSize(file)[0] <= 384, name + " is " + pngSize(file)[0] + " px wide");
  }
});

test("character sprites are no larger than 512 × 768", () => {
  for (const name of fs.readdirSync(dir("characters")).filter(f => f.endsWith(".png"))) {
    const [w, h] = pngSize(path.join(dir("characters"), name));
    assert.ok(w <= 512 && h <= 768, name + " is " + w + "×" + h);
  }
});
