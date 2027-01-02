import { topics } from "../topics.mjs";
/** Topic colours, shared by the page and the picture people send. */
export const COLORS = [
  "#b5400f",
  "#1f4fd1",
  "#0b6b4a",
  "#85590b",
  "#6a35d3",
  "#b3195f",
  "#0b6478",
  "#b3261e",
];
function lines(c, text, width) {
  const out = [""];
  for (const w of text.split(" ")) {
    const next = (out.at(-1) + " " + w).trim();
    if (c.measureText(next).width > width && out.at(-1)) out.push(w);
    else out[out.length - 1] = next;
  }
  return out;
}
/** A square picture of the short, for sharing. */
export async function card(s) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const c = canvas.getContext("2d"),
    face = '"Schibsted", sans-serif';
  await document.fonts?.load('700 64px "Schibsted"').catch(() => {});
  c.fillStyle = COLORS[s.topic];
  c.fillRect(0, 0, 1080, 1080);
  c.fillStyle = "#fff";
  c.font = "600 34px " + face;
  c.fillText(topics[s.topic], 80, 130);
  let y = 250;
  c.font = "700 72px " + face;
  for (const l of lines(c, s.short || s.title, 920).slice(0, 5)) {
    c.fillText(l, 80, y);
    y += 82;
  }
  c.font = "400 38px sans-serif";
  y += 24;
  const body = lines(c, s.summary || "", 920),
    room = Math.max(0, Math.floor((930 - y) / 54));
  for (const [i, l] of body.slice(0, room).entries()) {
    c.fillText(i === room - 1 && body.length > room ? l + "…" : l, 80, y);
    y += 54;
  }
  c.font = "600 32px " + face;
  c.fillText(s.sources[0].source, 80, 1010);
  c.textAlign = "right";
  c.fillText("NewsX", 1000, 1010);
  return new File([await new Promise((r) => canvas.toBlob(r))], "NewsX.png", {
    type: "image/png",
  });
}
