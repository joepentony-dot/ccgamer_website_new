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
module.exports={deriveSingleGameRegressionCss};
