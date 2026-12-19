"use strict";

// Isolated candidate: preserve all global, mixed-scope and unknown rules.
// Remove only selectors explicitly bound to a different document page type.
// No runtime or deployment integration in this checkpoint.
const EXCLUDED_PAGE = /^html\[data-ccg-page="(?:home|publisher-index)"\](?=$|[\s.#[>:~+])/;

function deriveSingleGameRegressionCss(css) {
  const removed = [];
  // Lexical scanning respects quoted strings, escapes and comments; a comma
  // inside :is(), :not(), an attribute or a string is not a selector separator.
  function scan(text, start, wanted) {
    let quote = "", parens = 0, brackets = 0;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (ch === "\\") { i++; continue; }
      if (quote) { if (ch === quote) quote = ""; continue; }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === "/" && text[i+1] === "*") {
        const end = text.indexOf("*/",i+2);
        if (end < 0) throw Error("Unterminated CSS comment");
        i = end+1; continue;
      }
      if (ch === "(") parens++;
      else if (ch === ")") parens--;
      else if (ch === "[") brackets++;
      else if (ch === "]") brackets--;
      if (parens < 0 || brackets < 0) throw Error("Unbalanced CSS prelude");
      if (!parens && !brackets && wanted.includes(ch)) return i;
    }
    if (quote || parens || brackets) throw Error("Unbalanced CSS token");
    return text.length;
  }
  function stripTrivia(text) {
    return text.replace(/^(?:\s|\/\*[\s\S]*?\*\/)*/,"");
  }
  function selectors(prelude) {
    const result = [];
    let start = 0;
    while(start < prelude.length) {
      const end = scan(prelude,start,",");
      result.push(stripTrivia(prelude.slice(start,end)).trim());
      start = end+1;
    }
    return result;
  }
  function matchingBrace(text, open) {
    let depth = 1, start = open+1;
    while(start < text.length) {
      const next = scan(text,start,"{}");
      if(next === text.length) break;
      if(text[next] === "{") depth++;
      else if(--depth === 0) return next;
      start = next+1;
    }
    throw Error("Unbalanced CSS block");
  }
  function filter(text) {
    let out = "", start = 0;
    while(start < text.length) {
      const open = scan(text,start,"{};");
      if(open === text.length) { out += text.slice(start); break; }
      if(text[open] === "}") throw Error("Unexpected CSS closing brace");
      if(text[open] === ";") { out += text.slice(start,open+1); start=open+1; continue; }
      const end = matchingBrace(text,open);
      const prelude = text.slice(start,open), clean = stripTrivia(prelude);
      const body = text.slice(open+1,end);
      if(/^@media(?:\s|\()/i.test(clean)) {
        const filtered = filter(body);
        // Keep the original media wrapper, even when empty; no cascade reorder.
        out += prelude+"{"+filtered+"}";
      } else if(!clean.startsWith("@") && selectors(clean).length &&
        selectors(clean).every(s=>EXCLUDED_PAGE.test(s))) {
        removed.push(clean.trim());
        out += prelude.slice(0,prelude.length-clean.length);
      } else {
        out += text.slice(start,end+1);
      }
      start = end+1;
    }
    return out;
  }
  return {css:filter(String(css)),removed};
}

// Strict staging link contract, deliberately separate from release activation.
// Both directions preserve the position, attributes and all other HTML bytes.
const ORIGINAL_REGRESSION_PATH = "/resources/css/ccg-ui-regression-fixes.css";
const SCOPED_REGRESSION_PATH = "/resources/css/ccg-ui-regression-single-game.css";

function rewriteSingleGameRegressionLink(html, route, approvedRoutes, reverse = false) {
  const from = reverse ? SCOPED_REGRESSION_PATH : ORIGINAL_REGRESSION_PATH;
  const to = reverse ? ORIGINAL_REGRESSION_PATH : SCOPED_REGRESSION_PATH;
  const approved = approvedRoutes.includes(route);
  if (!approved) {
    if (html.includes(SCOPED_REGRESSION_PATH)) throw Error("Scoped regression CSS on unaudited route");
    return html;
  }
  if (!/^games\/[a-z0-9]+(?:-[a-z0-9]+)*\/index\.html$/.test(route)) throw Error("Unsafe game route");
  const slug = route.split("/")[1];
  const headEnd = html.indexOf("</head>");
  if (headEnd < 0 || html.split("</head>").length !== 2 ||
      !/<html\b[^>]*\bdata-ccg-page="single-game"/i.test(html) ||
      !html.includes('data-ccg-prefilled="true"')) throw Error("Invalid canonical game document");
  const head = html.slice(0,headEnd);
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]);
  const canon = links.filter(tag=>/\brel=["']canonical["']/i.test(tag));
  if (canon.length !== 1 || !canon[0].includes('href="https://www.cheekycommodoregamer.co.uk/games/'+slug+'/"')) throw Error("Canonical game identity mismatch");
  const owners = links.filter(tag=>tag.includes(ORIGINAL_REGRESSION_PATH)||tag.includes(SCOPED_REGRESSION_PATH));
  if (owners.length !== 1 || !/\brel="stylesheet"/.test(owners[0]) ||
      !/\bdata-ccg-public-header-first-paint-style="true"/.test(owners[0])) throw Error("Ambiguous first-paint regression stylesheet");
  const tag=owners[0];
  const current=tag.includes('href="'+from+'"')?from:tag.includes('href="'+to+'"')?to:null;
  if (!current || html.split(current).length!==2 ||
      html.includes(current===from?to:from)) throw Error("Partial or duplicate regression stylesheet substitution");
  if (current===to) return html;
  return head.replace(tag,tag.replace('href="'+from+'"','href="'+to+'"'))+html.slice(headEnd);
}

module.exports={deriveSingleGameRegressionCss,ORIGINAL_REGRESSION_PATH,SCOPED_REGRESSION_PATH,rewriteSingleGameRegressionLink};
