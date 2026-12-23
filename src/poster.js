import { createHash } from "node:crypto";
import { plural } from "./report.js";

const INK = "#2b1d12";
const RED = "#9c2a1a";
const PAPER = "#ecd9b0";
const W = 1000;
const H = 1400;
const SERIF = "Rockwell, 'Roboto Slab', 'Bookman Old Style', Georgia, 'Times New Roman', serif";

const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A line of text that shrinks until it fits `max`. `ratio` is roughly the width of one character. */
function text(value, { x = W / 2, y, size, max = 840, ratio = 0.62, anchor = "middle", weight = 700, fill = INK, spacing = 0 }) {
  const fitted = Math.min(size, (max - spacing * value.length) / (value.length * ratio || 1));
  const squeeze = value.length * (fitted * ratio + spacing) >= max * 0.97 ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : "";
  return `<text x="${x}" y="${y}" font-size="${fitted.toFixed(1)}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}" letter-spacing="${spacing}"${squeeze}>${escape(value)}</text>`;
}

// The suspect is always a raccoon. Letters are colors: f fur, d dark fur, l light fur, k ink, w eye, i inner ear, t top.
const RACCOON = [
  "................",
  "..dd........dd..",
  ".dffd......dffd.",
  ".dfiffffffffifd.",
  "..ffffffffffff..",
  "..fffffddfffff..",
  ".fflllfddflllff.",
  ".flddddffddddlf.",
  "lfddwkdffdwkddfl",
  "lldddddlldddddll",
  ".lllddllllddlll.",
  "..lllllkklllll..",
  "...llllkkllll...",
  "....llllllll....",
  "..tttttttttttt..",
  ".tttttttttttttt.",
];

/** The same name always gets the same raccoon. */
function mugshot(seed, x, y, size) {
  const bytes = createHash("sha256").update(seed).digest();
  const [fur, dark] = [["#8d8a86", "#3b3633"], ["#a0703f", "#46291a"], ["#6f7f8c", "#27323a"], ["#b0a08a", "#4d3f33"]][bytes[0] % 4];
  const top = ["#9c2a1a", "#26374f", "#33513c", "#5a3a55", "#c08a2b"][bytes[1] % 5];
  const colors = { f: fur, d: dark, l: "#efe4cf", k: INK, w: "#fff", i: "#d99a8b", t: top };
  const u = size / 16;
  const px = [];
  const box = (cx, cy, w, h, fill) =>
    px.push(`<rect x="${(x + cx * u).toFixed(1)}" y="${(y + cy * u).toFixed(1)}" width="${(w * u + 0.5).toFixed(1)}" height="${(h * u + 0.5).toFixed(1)}" fill="${fill}"/>`);

  RACCOON.forEach((row, cy) => {
    for (const { 0: run, index } of row.matchAll(/([a-z])\1*/g)) box(index, cy, run.length, 1, colors[run[0]]);
  });
  if (bytes[2] % 2) for (const cx of [1, 5, 9, 13]) box(cx, 14, 2, 2, "#ffffff55"); // striped shirt
  const accessory = bytes[3] % 4;
  if (accessory === 1) { box(3, 1, 10, 3, top); box(3, 3, 10, 1, "#00000055"); } // beanie
  if (accessory === 2) { box(4, 0, 8, 3, INK); box(2, 3, 12, 1, INK); box(4, 2, 8, 1, RED); } // hat
  if (accessory === 3) for (const cx of [3, 9]) px.push(`<rect x="${x + cx * u}" y="${y + 7.2 * u}" width="${4 * u}" height="${2.4 * u}" fill="none" stroke="#efe4cf" stroke-width="${u * 0.4}"/>`); // glasses
  return px.join("");
}

export function renderPoster(report, { name }) {
  const title = name.toUpperCase();
  const frame = { x: 270, y: 350, size: 460 };
  const top = report.charges.slice(0, 4);
  const ruler = [1, 2, 3, 4, 5].map((i) => {
    const y = frame.y + (frame.size / 6) * i;
    return `<path d="M${frame.x} ${y}h${frame.size}" stroke="${INK}" stroke-opacity=".25" stroke-width="2"/><text x="${frame.x + 10}" y="${y - 6}" font-size="18" fill="${INK}" fill-opacity=".55">${7 - i}'0"</text>`;
  });
  const charges = top.length
    ? top.map((c, i) => {
        const y = 1010 + i * 50;
        return (
          text(c.charge, { x: 90, y, size: 32, max: 610, ratio: 0.56, anchor: "start" }) +
          text(`${c.counts.toLocaleString("en-US")}×`, { x: 910, y, size: 32, max: 180, anchor: "end", fill: RED })
        );
      })
    : [text("Nothing. We are still looking.", { y: 1080, size: 34 })];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${SERIF}" role="img" aria-label="${escape(`Wanted poster for ${name}: ${plural(report.years, "year")}`)}">
<defs>
<radialGradient id="age" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="${PAPER}"/><stop offset="100%" stop-color="#c79f62"/></radialGradient>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .08  0 0 0 .55 -.2"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#age)"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".5"/>
<rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="${INK}" stroke-width="8"/>
<rect x="50" y="50" width="${W - 100}" height="${H - 100}" fill="none" stroke="${INK}" stroke-width="2"/>
${text("WANTED", { y: 225, size: 200, max: 860, ratio: 0.72, weight: 900 })}
${text("FOR CRIMES AGAINST VERSION CONTROL", { y: 300, size: 36, max: 840, ratio: 0.68, spacing: 2 })}
<rect x="${frame.x}" y="${frame.y}" width="${frame.size}" height="${frame.size}" fill="#d8c08d"/>
${ruler.join("")}
${mugshot(name, frame.x + 30, frame.y + 60, 400)}
<rect x="${frame.x}" y="${frame.y}" width="${frame.size}" height="${frame.size}" fill="none" stroke="${INK}" stroke-width="8"/>
${text(title, { y: 895, size: 72, max: 840, ratio: 0.72, weight: 900 })}
<path d="M90 925H910" stroke="${INK}" stroke-width="4"/>
${text(`${plural(report.guilty, "guilty commit")} out of ${report.commits.toLocaleString("en-US")}`, { y: 962, size: 28, ratio: 0.56, weight: 400 })}
${charges.join("\n")}
<path d="M90 1190H910" stroke="${INK}" stroke-width="4"/>
${text(`SENTENCE: ${plural(report.years, "YEAR").toUpperCase()}`, { y: 1260, size: 64, max: 840, ratio: 0.7, weight: 900, fill: RED })}
${text(report.verdict, { y: 1306, size: 28, ratio: 0.54, weight: 400 })}
${text("npx git-crimes", { y: 1338, size: 20, ratio: 0.55, weight: 400 })}
</svg>
`;
}

/** A page that shows the poster and saves it as a PNG. Everything happens in the browser. */
export function renderSharePage(svg, name) {
  const file = `${name.replace(/[^\w.-]+/g, "-")}-wanted.png`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Wanted: ${escape(name)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;gap:20px;padding:24px;box-sizing:border-box;background:#3a2a1c;font:16px system-ui}img{max-width:min(100%,560px);max-height:80vh;box-shadow:0 12px 40px #0008}button{font:600 16px system-ui;padding:12px 20px;border:0;border-radius:8px;background:#ecd9b0;color:#2b1d12;cursor:pointer}button:focus-visible{outline:3px solid #fff}</style>
<img alt="Wanted poster" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"><div><button id="save">Save as PNG</button> <button id="copy">Copy image</button></div>
<script>
const img=document.querySelector("img");
const png=()=>new Promise(async(done)=>{await img.decode();const c=document.createElement("canvas");c.width=${W};c.height=${H};c.getContext("2d").drawImage(img,0,0,${W},${H});c.toBlob(done,"image/png")});
save.onclick=async()=>{const a=document.createElement("a");a.href=URL.createObjectURL(await png());a.download=${JSON.stringify(file).replace(/</g, "\\u003c")};a.click()};
copy.onclick=async()=>{try{await navigator.clipboard.write([new ClipboardItem({"image/png":png()})]);copy.textContent="Copied"}catch{copy.textContent="Couldn't copy. Use Save."}};
</script></html>`;
}
