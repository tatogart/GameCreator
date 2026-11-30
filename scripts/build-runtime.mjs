import { build } from "esbuild";
import { mkdir, cp, readFile, readdir, writeFile } from "node:fs/promises";
await mkdir("src/generated", { recursive: true });
await cp("node_modules/blockly/media", "public/blockly-media", {
  recursive: true,
});
const result = await build({
  entryPoints: ["src/engine/standalone.ts"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "eof",
  outfile: "src/generated/runtime.js",
  metafile: true,
});
// Distribute licenses for every npm package actually included in the standalone game.
const roots = new Set();
for (const input of Object.keys(result.metafile.inputs)) {
  const index = input.lastIndexOf("node_modules/");
  if (index < 0) continue;
  const parts = input.slice(index + "node_modules/".length).split("/");
  const name = parts[0].startsWith("@")
    ? parts.slice(0, 2).join("/")
    : parts[0];
  roots.add(input.slice(0, index) + "node_modules/" + name);
}
const notices = ["GameCreator standalone runtime — third-party licenses"];
for (const root of [...roots].sort()) {
  const metadata = JSON.parse(await readFile(root + "/package.json", "utf8"));
  notices.push(
    "\n" +
      metadata.name +
      " " +
      metadata.version +
      " (" +
      metadata.license +
      ")",
  );
  const files = (await readdir(root)).filter((name) =>
    /^(licen[sc]e|copying|notice)(\.|$)/i.test(name),
  );
  if (!files.length)
    throw new Error("Missing distribution license for " + metadata.name);
  for (const file of files)
    notices.push(await readFile(root + "/" + file, "utf8"));
}
await writeFile("src/generated/licenses.txt", notices.join("\n\n"));
