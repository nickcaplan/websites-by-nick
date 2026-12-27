import test from "node:test";
import assert from "node:assert/strict";
import {existsSync, readFileSync, readdirSync} from "node:fs";
import {resolve} from "node:path";

const root = resolve(import.meta.dirname, "..");
const origin = "https://websitesbynick.co.uk";
const llms = readFileSync(resolve(root, "llms.txt"), "utf8");
const sitemap = readFileSync(resolve(root, "sitemap.xml"), "utf8");
const pages = () => [...llms.matchAll(new RegExp(`\\]\\(${origin}(/[^)]*)?\\)`, "g"))].map(match => match[1] || "/").filter(path => !path.endsWith(".xml"));

test("llms.txt lists exactly the pages in the sitemap", () => {
  assert.match(llms, /^# Websites by Nick\n\n> \S/);
  const listed = pages().sort();
  const sitemapPages = [...sitemap.matchAll(new RegExp(`<loc>${origin}(/[^<]*)?</loc>`, "g"))].map(match => match[1] || "/").sort();
  assert.deepEqual(listed, sitemapPages);
});

test("llms.txt never lists a page marked noindex", () => {
  for (const entry of readdirSync(root, {withFileTypes: true})) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || ["assets", "node_modules", "evidence", "scripts", "tests", "docs"].includes(entry.name)) continue;
    const file = resolve(root, entry.name, "index.html");
    if (!existsSync(file)) continue;
    if (/name="robots"\s+content="noindex/.test(readFileSync(file, "utf8"))) {
      assert.ok(!llms.includes(`/${entry.name}/`), `${entry.name} is noindex but listed in llms.txt`);
    }
  }
});

test("the Cloudflare artifact publishes llms.txt", () => {
  const prepare = readFileSync(resolve(root, "scripts/prepare-cloudflare-deploy.mjs"), "utf8");
  assert.match(prepare, /const inventory=\[[^\]]*'llms\.txt'/);
});
