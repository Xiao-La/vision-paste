/*
 * Finds the interface texts in src/ files, to check that each has a Chinese one:
 * the literals in T(…) calls (and after other markers), with `{}` for the parts that vary.
 */

/** The index behind the string, template or comment that starts at i. */
function skipString(s, i) {
  const q = s[i++];
  while (s[i] !== q) {
    if (i >= s.length) throw new Error('unclosed string');
    if (s[i] === '\\') i += 2;
    else if (q === '`' && s.startsWith('${', i)) i = skipExpression(s, i + 2) + 1;
    else i++;
  }
  return i + 1;
}

/** The index behind the regular expression that starts at i, or i when it is a division. */
function skipRegExp(s, i) {
  if (!/[(,=:?&|!]\s*$/.test(s.slice(Math.max(0, i - 20), i))) return i;
  const m = /^\/(?:[^\\/[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*/.exec(s.slice(i, i + 500));
  return m ? i + m[0].length : i;
}

/** The index of the bracket that closes the expression at i, or of a `,` or `;` that ends it. */
function skipExpression(s, i) {
  for (let depth = 0; ; i++) {
    if (i >= s.length) throw new Error('unclosed bracket');
    if (s[i] === '/') i = Math.max(i, skipRegExp(s, i) - 1);
    if (s[i] !== '/' && '\'"`'.includes(s[i])) { i = skipString(s, i) - 1; continue; }
    if ('([{'.includes(s[i])) depth++;
    else if (depth === 0 && ')]},;'.includes(s[i])) return i;
    else if (')]}'.includes(s[i])) depth--;
  }
}

function literal(code) {
  if (code[0] !== '`') return new Function(`return ${code}`)();
  let out = '';
  let from = 1;
  const cooked = (part) => new Function(`return \`${part}\``)();
  for (let i = 1; i < code.length - 1; i++) {
    if (code[i] === '\\') i++;
    else if (code.startsWith('${', i)) {
      const end = skipExpression(code, i + 2);
      out += `${cooked(code.slice(from, i))}{}`;
      from = end + 1;
      i = end;
    }
  }
  return out + cooked(code.slice(from, -1));
}

/** The texts an expression can give: 'a' + 'b' is one, x ? 'a' : 'b' are two. */
function texts(expr) {
  const found = [];
  let plus = false;
  for (let i = 0; i < expr.length; i++) {
    if (/\s/.test(expr[i])) continue;
    if ('\'"`'.includes(expr[i])) {
      const end = skipString(expr, i);
      const compared = /[!=]==\s*$/.test(expr.slice(0, i));
      if (plus && found.length) found[found.length - 1] += literal(expr.slice(i, end));
      else if (!compared) found.push(literal(expr.slice(i, end)));
      i = end - 1;
    }
    plus = expr[i] === '+';
  }
  return found;
}

/** All texts behind `marker`, a global regular expression, in a source. */
function scan(source, marker = /(?<![\w.$])T\(/g) {
  const before = (m) => source.slice(source.lastIndexOf('\n', m.index) + 1, m.index);
  return [...source.matchAll(marker)].filter((m) => !/^\s*(?:\*|\/\*)|(?:^|\s)\/\/ [^'"`]*$|\bfunction $/.test(before(m)))
    .flatMap((m) => {
      const start = m.index + m[0].length;
      return texts(source.slice(start, skipExpression(source, start)));
    });
}

module.exports = { scan };
