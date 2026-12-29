/**
 * Collects every t("English", "বাংলা") of the website into src/data/texts.json, which fills Admin > Website words.
 * Run `npm run texts` after adding or changing a sentence in the code. {0}, {1} stand for values such as a price.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse } from "@babel/parser";

const groups = [
  [/pages\/Home|ProductCard/, "Home page"],
  [/Layout|PageHead|SearchDialog|NotFound/, "Header, footer and search"],
  [/pages\/(Shop|Product|Compare)/, "Shop and product pages"],
  [/pages\/(Cart|Checkout)|CartSheet/, "Cart and checkout"],
  [/pages\/(Account|Order)/, "Sign-in, account and orders"],
  [/pages\/(Services|Info)|EnquiryForm/, "EMI, warranty, contact and forms"],
  [/data\/content/, "Order and payment status"],
  [/ssistant/, "Shop assistant"],
];
const groupOf = (f) => (groups.findIndex(([r]) => r.test(f)) + groups.length + 1) % (groups.length + 1);
const files = readdirSync("src", { recursive: true })
  .map((f) => path.join("src", f).replaceAll("\\", "/"))
  .filter((f) => /\.jsx?$/.test(f) && !/src\/(admin|components\/ui)\//.test(f))
  .sort((a, b) => groupOf(a) - groupOf(b) || (a < b ? -1 : 1)); // the admin sees the home page first
const found = new Map();
let missed = 0;
const texts = (n) => {
  if (n?.type === "StringLiteral") return [n.value];
  if (n?.type === "TemplateLiteral" && !n.expressions.length) return [n.quasis[0].value.cooked];
  if (n?.type === "ConditionalExpression") return [...texts(n.consequent), ...texts(n.alternate)];
  return [];
};
const add = (file, en, bn) => {
  if (en.trim() && /[a-z]/i.test(en) && !found.has(en)) found.set(en, { en, bn: bn ?? en, group: groups.find(([r]) => r.test(file))?.[1] ?? "Other" });
};
for (const file of files) {
  const ast = parse(readFileSync(file, "utf8"), { sourceType: "module", plugins: ["jsx"] });
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === "CallExpression" && (n.callee.name === "t" || (n.callee.name === "b" && file.endsWith("content.js")))) {
      const [en, bn] = [texts(n.arguments[0]), texts(n.arguments[1])];
      en.forEach((x, i) => add(file, x, bn[i] ?? bn[0]));
      if (!en.length && n.arguments[0]?.type === "TemplateLiteral") {
        missed++;
        console.warn(`${file}:${n.loc.start.line} use {0} instead of \${…}`);
      }
    }
    // Pairs kept in a list: ["Does not charge", "চার্জ হয় না"]
    if (n.type === "ArrayExpression" && n.elements.length === 2 && n.elements.every((e) => e?.type === "StringLiteral") && /[\u0980-\u09ff]/.test(n.elements[1].value)) add(file, n.elements[0].value, n.elements[1].value);
    for (const k in n) if (k !== "loc" && k !== "leadingComments") walk(n[k]);
  };
  walk(ast.program);
}
writeFileSync("src/data/texts.json", JSON.stringify([...found.values()], null, 1) + "\n");
console.log(`${found.size} sentences`, missed ? `, ${missed} need a fix` : "");
