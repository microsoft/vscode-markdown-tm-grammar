import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import plist from 'plist';

interface Language {
    name: string;
    language?: string;
    identifiers: string[];
    source: string | string[];
    additionalContentName?: string[];
}

const languages: Language[] = [
    { name: 'css', language: 'css', identifiers: ['css', 'css.erb'], source: 'source.css' },
    { name: 'basic', language: 'html', identifiers: ['html', 'htm', 'shtml', 'xhtml', 'inc', 'tmpl', 'tpl'], source: 'text.html.basic' },
    { name: 'ini', language: 'ini', identifiers: ['ini', 'conf'], source: 'source.ini' },
    { name: 'java', language: 'java', identifiers: ['java', 'bsh'], source: 'source.java' },
    { name: 'lua', language: 'lua', identifiers: ['lua'], source: 'source.lua' },
    { name: 'makefile', language: 'makefile', identifiers: ['Makefile', 'makefile', 'GNUmakefile', 'OCamlMakefile'], source: 'source.makefile' },
    { name: 'perl', language: 'perl', identifiers: ['perl', 'pl', 'pm', 'pod', 't', 'PL', 'psgi', 'vcl'], source: 'source.perl' },
    { name: 'r', identifiers: ['r', 's', 'Rprofile'], source: 'source.r' },
    { name: 'ruby', language: 'ruby', identifiers: ['ruby', 'rb', 'rbx', 'rjs', 'Rakefile', 'rake', 'cgi', 'fcgi', 'gemspec', 'irbrc', 'Capfile', 'ru', 'prawn', 'Cheffile', 'Gemfile', 'Guardfile', 'Hobofile', 'Vagrantfile', 'Appraisals', 'Rantfile', 'Berksfile', 'Berksfile.lock', 'Thorfile', 'Puppetfile'], source: 'source.ruby' },
    // Left to its own devices, the PHP grammar will match HTML as a combination of operators
    // and constants. Therefore, HTML must take precedence over PHP in order to get proper
    // syntax highlighting.
    { name: 'php', language: 'php', identifiers: ['php', 'php3', 'php4', 'php5', 'phpt', 'phtml', 'aw', 'ctp'], source: ['text.html.basic', 'source.php'] },
    { name: 'sql', language: 'sql', identifiers: ['sql', 'ddl', 'dml'], source: 'source.sql' },
    { name: 'vs_net', language: 'vs_net', identifiers: ['vb'], source: 'source.asp.vb.net' },
    { name: 'xml', language: 'xml', identifiers: ['xml', 'xsd', 'tld', 'jsp', 'pt', 'cpt', 'dtml', 'rss', 'opml'], source: 'text.xml' },
    { name: 'xsl', language: 'xsl', identifiers: ['xsl', 'xslt'], source: 'text.xml.xsl' },
    { name: 'yaml', language: 'yaml', identifiers: ['yaml', 'yml'], source: 'source.yaml' },
    { name: 'dosbatch', language: 'dosbatch', identifiers: ['bat', 'batch', 'dosbatch'], source: 'source.batchfile' },
    { name: 'clojure', language: 'clojure', identifiers: ['clj', 'cljs', 'clojure'], source: 'source.clojure' },
    { name: 'coffee', language: 'coffee', identifiers: ['coffee', 'Cakefile', 'coffee.erb'], source: 'source.coffee' },
    { name: 'c', language: 'c', identifiers: ['c', 'h'], source: 'source.c' },
    { name: 'cpp', language: 'cpp', identifiers: ['cpp', 'c++', 'cxx'], source: 'source.cpp', additionalContentName: ['source.cpp'] },
    { name: 'diff', language: 'diff', identifiers: ['patch', 'diff', 'rej'], source: 'source.diff' },
    { name: 'dockerfile', language: 'dockerfile', identifiers: ['dockerfile', 'Dockerfile'], source: 'source.dockerfile' },
    { name: 'git_commit', identifiers: ['COMMIT_EDITMSG', 'MERGE_MSG'], source: 'text.git-commit' },
    { name: 'git_rebase', identifiers: ['git-rebase-todo'], source: 'text.git-rebase' },
    { name: 'go', language: 'go', identifiers: ['go', 'golang'], source: 'source.go' },
    { name: 'groovy', language: 'groovy', identifiers: ['groovy', 'gvy'], source: 'source.groovy' },
    { name: 'pug', language: 'pug', identifiers: ['jade', 'pug'], source: 'text.pug' },

    { name: 'ignore', language: 'ignore', identifiers: ['gitignore', 'ignore'], source: 'source.ignore' },
    { name: 'js', language: 'javascript', identifiers: ['js', 'jsx', 'javascript', 'es6', 'mjs', 'cjs', 'dataviewjs'], source: 'source.js' },
    { name: 'js_regexp', identifiers: ['regexp'], source: 'source.js.regexp' },
    { name: 'json', language: 'json', identifiers: ['json', 'json5', 'sublime-settings', 'sublime-menu', 'sublime-keymap', 'sublime-mousemap', 'sublime-theme', 'sublime-build', 'sublime-project', 'sublime-completions'], source: 'source.json' },
    { name: 'jsonc', language: 'jsonc', identifiers: ['jsonc'], source: 'source.json.comments' },
    { name: 'jsonl', language: 'jsonl', identifiers: ['jsonl', 'jsonlines'], source: 'source.json.lines' },
    { name: 'less', language: 'less', identifiers: ['less'], source: 'source.css.less' },
    { name: 'objc', language: 'objc', identifiers: ['objectivec', 'objective-c', 'mm', 'objc', 'obj-c', 'm', 'h'], source: 'source.objc' },
    { name: 'swift', language: 'swift', identifiers: ['swift'], source: 'source.swift' },
    { name: 'scss', language: 'scss', identifiers: ['scss'], source: 'source.css.scss' },

    { name: 'perl6', language: 'perl6', identifiers: ['perl6', 'p6', 'pl6', 'pm6', 'nqp'], source: 'source.perl.6' },
    { name: 'powershell', language: 'powershell', identifiers: ['powershell', 'ps1', 'psm1', 'psd1', 'pwsh'], source: 'source.powershell' },
    { name: 'python', language: 'python', identifiers: ['python', 'py', 'py3', 'rpy', 'pyw', 'cpy', 'SConstruct', 'Sconstruct', 'sconstruct', 'SConscript', 'gyp', 'gypi'], source: 'source.python' },
    { name: 'julia', identifiers: ['julia'], source: 'source.julia' },
    { name: 'regexp_python', identifiers: ['re'], source: 'source.regexp.python' },
    { name: 'rust', identifiers: ['rust', 'rs'], source: 'source.rust' },
    { name: 'scala', language: 'scala', identifiers: ['scala', 'sbt'], source: 'source.scala' },
    { name: 'shell', language: 'shellscript', identifiers: ['shell', 'sh', 'bash', 'zsh', 'bashrc', 'bash_profile', 'bash_login', 'profile', 'bash_logout', '.textmate_init'], source: 'source.shell' },
    { name: 'ts', language: 'typescript', identifiers: ['typescript', 'ts', 'cts', 'mts'], source: 'source.ts' },
    { name: 'tsx', language: 'typescriptreact', identifiers: ['tsx'], source: 'source.tsx' },
    { name: 'csharp', language: 'csharp', identifiers: ['cs', 'csharp', 'c#'], source: 'source.cs' },
    { name: 'fsharp', language: 'fsharp', identifiers: ['fs', 'fsharp', 'f#'], source: 'source.fsharp' },
    { name: 'dart', language: 'dart', identifiers: ['dart'], source: 'source.dart' },
    { name: 'handlebars', language: 'handlebars', identifiers: ['handlebars', 'hbs'], source: 'text.html.handlebars' },
    { name: 'markdown', language: 'markdown', identifiers: ['markdown', 'md', 'juliamarkdown'], source: 'text.html.markdown' },
    // Use the bundled math rules without letting the injection consume the fence's newline.
    { name: 'math', identifiers: ['math'], source: 'text.html.markdown.math#math', additionalContentName: ['meta.embedded.math.markdown'] },
    { name: 'hlsl', identifiers: ['hlsl'], source: 'source.hlsl' },
    { name: 'properties', identifiers: ['properties'], source: 'source.ini' },
    { name: 'raku', identifiers: ['raku'], source: 'source.perl.6' },
    { name: 'shaderlab', identifiers: ['shaderlab'], source: 'source.shaderlab' },
    { name: 'log', language: 'log', identifiers: ['log'], source: 'text.log' },
    { name: 'erlang', language: 'erlang', identifiers: ['erlang'], source: 'source.erlang' },
    { name: 'elixir', language: 'elixir', identifiers: ['elixir'], source: 'source.elixir' },
    { name: 'latex', language: 'latex', identifiers: ['latex', 'tex'], source: 'text.tex.latex' },
    { name: 'bibtex', language: 'bibtex', identifiers: ['bibtex'], source: 'text.bibtex' },
    { name: 'twig', language: 'twig', identifiers: ['twig'], source: 'source.twig' },
    { name: 'yang', language: 'yang', identifiers: ['yang'], source: 'source.yang' },
    { name: 'abap', language: 'abap', identifiers: ['abap'], source: 'source.abap' },
    { name: 'restructuredtext', language: 'restructuredtext', identifiers: ['restructuredtext', 'rst'], source: 'source.rst' },
];

// Only the first class selects a language. Dots in IDs and quoted values are not classes.
const chunk = String.raw`(?i:r)(?=[ \t:,{?}])`;
const firstClass = String.raw`(?:(?!\.)(?:[^ \t"'{}]++|"[^"]*+"|'[^']*+')++[ \t]++)*+\.`;
const identifierPattern = (ids: string[]) => ids.map(id => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const identifiers = identifierPattern(languages.flatMap(language => language.identifiers));
// Reject unknown classes once rather than scanning long attributes for every language.
const unknownAttributes = String.raw`\{[ \t]*+(?!\.|${chunk})(?!${firstClass}(?i:${identifiers})(?=[ \t:,{?}]))`;

const fencedCodeBlockDefinition = ({ name, identifiers, source, language = name, additionalContentName = [] }: Language): string => {
    const scopes = [source].flat().map(scope => `- { include: '${scope}' }`).join('\n');
    // Braced forms reuse the language and attribute captures but require a closing brace.
    const prefix = '\\{[ \\t]*+' + (name === 'r' ? `(?:(?=${chunk})|${firstClass})` : `(?!${chunk})${firstClass}`);
    return `fenced_code_block_${name}:
  begin: \\G(\`{3,}|~{3,})[ \\t]*(?i:\\.?(${identifierPattern(identifiers)})([ \\t:,{?].*)?|${prefix}\\g<2>\\g<3>?\\}(?:[ \\t].*)?)$
  beginCaptures:
    '1': {name: 'punctuation.definition.markdown'}
    '2': {name: 'fenced_code.block.language.markdown'}
    '3': {name: 'fenced_code.block.language.attributes.markdown'}
  while: {{fenceWhile}}
  contentName: ${['meta.embedded.block.' + language, ...additionalContentName].join(' ')}
  patterns:
${indent(1, scopes)}
`;
};

const indent = (count: number, text: string) => text.replace(/^/gm, '  '.repeat(count));

const languageIncludes = languages.map(({ name }) => `- { include: '#fenced_code_block_${name}' }`).join('\n');
const languageDefinitions = languages.map(fencedCodeBlockDefinition).join('\n');

const blockTags = 'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul';
const rawTags = 'pre|script|style|textarea';
const htmlAttribute = String.raw`[a-z_:][\w.:-]*+(?:[ \t]*+=[ \t]*+(?:[^ \t"'=<>\x60]++|"[^"]*+"|'[^']*+'))?+`;
const htmlTag = String.raw`(?i:<(?:/[a-z][a-z0-9-]*+[ \t]*+|[a-z][a-z0-9-]*+(?:[ \t]++${htmlAttribute})*+[ \t]*+/?)>)`;
const wrappedTag = String.raw`<[a-zA-Z][\w-]*(?:[ \t](?:[^<>"']++|"[^"]*+"?|'[^']*+'?)*+)?$`;
// Only HTML blocks of types 1-6 can interrupt a paragraph (CommonMark 4.6).
const htmlInterrupt = `<(?:!--|\\?|![A-Za-z]|!\\[CDATA\\[|(?i:${rawTags})(?=\\s|>|$)|/?(?i:${blockTags})(?=\\s|/?>|$))`;
const headerCell = String.raw`(?:[^\\|\n]++|\\[^\n]?)*+`;
const tableHeader = String.raw`(?=[^|\n]*+\|)(?=${headerCell}\|)(?!\|[ \t]*$)`;
const delimiterCell = String.raw`[ \t]*+:?-++:?[ \t]*+`;
const tableDelimiter = String.raw`(?=\||:?-++:?[ \t]*+\|)\|?+${delimiterCell}(?:\|${delimiterCell})*+\|?[ \t]*$`;
const orderedMarker = '[0-9]{1,9}[.)]';
const listMarker = `(?:[*+-]|${orderedMarker})`;
// Only a checkbox immediately after the list marker is literal. Later [x] labels can be links.
const taskMarker = String.raw`(?:\G(?=\[)(?<=${listMarker}[ \t]{1,4})\[[ xX]\](?=\s)[ \t]*+)?+`;
const footnoteMarker = String.raw`(\[)(\^[^\s\[\]]+)(\])(:)`;
const fenceOpener = '(?:(?>`{3,})[^`]*$|~{3})';
const thematicBreak = String.raw`(?:(?:\*[ \t]*+){3,}|(?:-[ \t]*+){3,}|(?:_[ \t]*+){3,})$`;
const paragraphBreak = (boundary: string) => String.raw`(?:$|#{1,6}\s|${boundary}|${fenceOpener}|${thematicBreak}|${htmlInterrupt})`;
const tableRows = String.raw`[ ]{0,3}(?![ \t]|$|>|#{1,6}\s|${listMarker}\s|${fenceOpener}|${thematicBreak}|${htmlInterrupt})`;
const setext = String.raw`(?:=+|-+)[ \t]*$`;
// Any list marker can end a container, but only a nonempty bullet or ordered start at 1 interrupts prose.
const listBoundary = String.raw`${listMarker}\s`;
const paragraphBoundary = String.raw`(?:[*+-]|0{0,8}1[.)])(?=[ \t]++\S)|${setext}`;
const codeIndent = String.raw`(?:[ ]{4}|[ ]{0,3}\t)`;
// Keep standalone type-7 tags in an open paragraph. Leave the tag for the HTML grammar.
const paragraphContinuation = String.raw`(?:${codeIndent}[ \t]*+(?=\S)|(?=[ ]{0,3}(?!${htmlInterrupt})${htmlTag}[ \t]*$))`;
// Count from the last tab stop, not the start of the enclosing quote. Leave the tab
// for codeIndent when the padding plus indentation reaches five columns.
const tabOffset = (offset: number) => String.raw`(?:^|\t)(?:[^\t]{4})*[^\t]{${offset}}`;
const quoteTabs = [3, 2, 1, 4].map((width, offset) =>
    String.raw`(?<=${tabOffset(offset)}>)[ ]{0,${width - 1}}\t(?![ ]{${5 - width}})`);
const quotePadding = String.raw`(?:(?=[ ]{0,3}\t)(?:${quoteTabs.join('|')})|[ ])?+`;
// A quote consumes one padding column. If a tab supplied it, the remaining
// columns are indentation, just as they are after an enclosing list marker.
const quotedContainers = [1, 2, 3, 0].map(offset => {
    // Check the prefix before a padding tab before falling back to an aligned column.
    const tab = String.raw`${tabOffset((offset + 2) % 4)}>[ ]{0,${4 - offset}}\t`;
    const start = offset ? `(?:${tabOffset(offset)}|${tab})` : tabOffset(0);
    const padding = offset ? `(?<=\\t)|[ ]{0,${3 - offset}}\\t` : '(?<=>)\\t';
    return String.raw`- begin: \G(?=[ ]{0,3}(?:{{listMarker}}\s|{{footnoteMarker}}))(?<=${start})
  while: \G(?:${padding}|(?=[ \t]|$))
  patterns: [{include: '#list-body-${offset}'}]`;
}).join('\n');
const linkDefinition = [
    String.raw`(\[)(?![ \t]*\])((?:[^\[\]\\]|\\.)++)(\])(:)`,
    String.raw`[ \t]*(?:(<)((?:\\[<>]|[^<>\n])*)(>)|(\S+?))`,
    String.raw`[ \t]*(?:((\().+?(\)))|((").+?("))|((').+?(')))?\s*$`,
].join('');
const intrawordStars = String.raw`(?<=[^\s\p{P}\p{S}])\*\*(?=[^\s\p{P}\p{S}])`;
const literalRun = String.raw`(?<=\s)(?:\*++|_++)(?=\s)`;
// Skip a complete strong span, including single delimiters inside it, in either opener lookahead.
const strongStars = String.raw`\*\*(?=[^*\s])(?:[^*\\]++|\\.|\*(?!\*))*+(?<=\S)(?!(?<=[\p{P}\p{S}])\*\*[^\s\p{P}\p{S}])\*\*`;
const strongUnderscores = String.raw`__(?=[^_\s])(?:[^_\\]++|\\.|_(?!_)|(?<=[^\W_])_++(?=[^\W_]))*+(?<=\S)__`;
const nestedStrong = `(?:${strongStars}|${strongUnderscores})`;
// Consume an unmatched run in full so a shorter suffix cannot start a code span.
const codeOrTicks = '(?:(?<ticks>`++)(?:[^`]++|(?!\\k<ticks>(?!`))`++)*+\\k<ticks>|`++)';
// Shiki's JavaScript engine cannot translate a backreference inside a recursive group.
// Expand code-aware labels to its five-level recursion limit, then balance deeper brackets.
const labelText = String.raw`[^\[\]\\\x60]++|\\.`;
let nestedLabel = String.raw`(?<square>(?:[^\[\]\\]++|\\.|\[\g<square>\])*+)`;
for (let i = 0; i < 5; i++) {
    nestedLabel = String.raw`(?:${labelText}|\g<code>|\[${nestedLabel}\])*+`;
}
const linkLabel = String.raw`((?:${labelText}|(?<code>${codeOrTicks})|\[${nestedLabel}\])*+)`;

// Stop at the first open comment or wrapped tag, skipping literal '<' inside inline syntax.
const inlineBeforeHtml = [
    String.raw`[^\x60\\<\]]++`, String.raw`\\.`, codeOrTicks, htmlTag, '<!--.*?-->',
    String.raw`<(?:[a-zA-Z][a-zA-Z0-9+.-]{1,31}:[^<>\s]*+|[^<>\s@]++@[^<>\s@]++)>`,
    String.raw`\]\([ \t]*+`
        + String.raw`(?:<(?:[^<>\\\n]++|\\.)*+>|(?:[^\s()\\]++|\\.|(?<paren>\((?:[^\s()\\]++|\\.|\g<paren>)*+\)))*+)`
        + String.raw`(?:[ \t]++(?:"(?:[^"\\]++|\\.)*+"|'(?:[^'\\]++|\\.)*+'|\((?:[^()\\]++|\\.)*+\)))?+[ \t]*+\)`,
    String.raw`\]`, `(?!${wrappedTag})<(?!!--)`,
].join('|');

// Empty patterns let injections see plain titles without scanning for inline markup.
// Only try trailing whitespace after a non-space, even for very long gaps between words.
const headings = Array.from({ length: 6 }, (_, i) => `- match: (?:^|\\G)[ ]{0,3}(#{${i + 1}})(?=[ \\t]|$)[ \\t]*+(?:([[:alnum:]]++(?:[ \\t]++[[:alnum:]]++)*+)|((?:.*?\\S)??))(?:(?:[ \\t]++|(?<=[ \\t]))(#+))?[ \\t]*+$
  name: markup.heading.markdown heading.${i + 1}.markdown
  captures:
    '1': {name: punctuation.definition.heading.markdown}
    '2': {name: entity.name.section.markdown, patterns: []}
    '3':
      name: entity.name.section.markdown
      patterns: [ {include: '#inline'}, {include: text.html.derivative} ]
    '4': {name: punctuation.definition.heading.markdown}`).join('\n');

// If the parent consumed a tab past its content column, start the child at the
// tab stop. On later lines the same columns can be supplied by spaces instead.
// Stop before an outdented block: it belongs to the parent, not this tab stop.
const tabbedList = (rest: number, marker: string, minimum = rest) => String.raw`- begin: \G(?<=\t)(?=${marker})
  while: \G(?:^|$|(?:(?<=\t)|[ ]{${4 - rest}})(?=[ ]{${minimum}}|[ ]{0,${minimum - 1}}\t))
  patterns:
  - {match: '\G[ ]{${rest}}.*', name: markup.raw.block.markdown}
  - {include: '#separator'}
  - {include: '#lists-0'}
  - {include: '#other-block'}`;
// A tab consumed by the parent already covers the first partial tab stop.
// Otherwise reach that stop with spaces or a tab, then count whole stops.
function listIndent(offset: number, width: number): string {
    let pattern = '';
    if (offset) {
        const first = Math.min(4 - offset, width);
        pattern = `(?:(?<=\\t)|[ ]{0,${3 - offset}}\\t|[ ]{${first}})`;
        width -= first;
    }
    const stops = Math.floor(width / 4);
    const rest = width % 4;
    return pattern + (stops ? `${codeIndent}{${stops}}` : '') + (rest ? `(?:[ ]{0,3}\\t|[ ]{${rest}})` : '');
}

// Group markers by content column: TextMate's while rule cannot calculate a captured marker's width.
function listStarts(offset: number, ordered: boolean): Map<number, string[]> {
    const marker = ordered ? orderedMarker : '[*+-]';
    const starts = new Map<number, string[]>();
    // The leading lookahead validates the marker, so only its combined width with the indent matters here.
    for (let column = ordered ? 2 : 1; column <= (ordered ? 13 : 4); column++) {
        const prefix = ordered ? `[ 0-9]{${column - 1}}[.)]` : `[ ]{${column - 1}}${marker}`;
        const tab = 4 - (offset + column) % 4;
        // Empty markers and padding over four columns use a single column.
        const fallback = `(?!(?:[ ]{1,4}|[ ]{0,${tab - 1}}\\t[ ]{0,${4 - tab}})\\S)(?:[ \\t]|$)`;
        for (let padding = 1; padding <= 4; padding++) {
            const width = column + padding;
            const spaces = `[ ]{${padding}}`;
            const gap = padding >= tab ? `(?:${spaces}|[ ]{0,${tab - 1}}\\t[ ]{${padding - tab}})` : spaces;
            const patterns = starts.get(width) ?? [];
            patterns.push(prefix + (padding === 1 ? `(?:${gap}(?=\\S)|${fallback})` : gap + '(?=\\S)'));
            starts.set(width, patterns);
        }
    }
    return starts;
}

// Only a two-column bullet can continue below the parent's code column
// when the tab supplied just one extra column.
const listTabStops = [1, 2, 3].map(rest => [
    tabbedList(rest, `[ ]{0,${rest - 1}}${listMarker}\\s`),
]);
const twoColumnBullet = listStarts(0, false).get(2)!;
listTabStops[2].unshift(tabbedList(3, `(?:${twoColumnBullet.join('|')})`, 2));

function listRules(ordered: boolean, parentOffset?: number): string[] {
    const marker = ordered ? orderedMarker : '[*+-]';
    const offset = parentOffset ?? 0;
    return Array.from(listStarts(offset, ordered), ([width, patterns]) => {
        // Nested rules can rely on the parent's lazy-line check. A leading \G also
        // lets Shiki see the preceding tab instead of slicing the input at the anchor.
        const continuation = `[ \\t]*$|${listIndent(offset, width)}`;
        const condition = parentOffset === undefined
            ? `(?:^|\\G)(?:${continuation})|^\\G(?={{codeIndent}}|[ ]*+(?!>|{{lazyBreak}}))`
            : `\\G(?:${continuation}|^)`;
        return `- begin: (?:^|\\G)(?=[ ]{0,3}(${marker}))(?:${patterns.join('|')})
  beginCaptures:
    '1': {name: punctuation.definition.list.begin.markdown}
  name: markup.list.${ordered ? 'numbered' : 'unnumbered'}.markdown
  while: ${condition}
  patterns: [{include: '#list-body-${(offset + width) % 4}'}]`;
    });
}

const lists = (parentOffset?: number) => [false, true].flatMap(ordered => listRules(ordered, parentOffset)).join('\n');
// Each four-column step returns to the same offset. A tab that overshoots
// the first step supplies part of the indentation for code after a blank line.
const nestedFootnotes = [1, 2, 3].map(offset => {
    const step = listIndent(offset, 4);
    return String.raw`footnote-def-${offset}:
  <<: *footnoteDef
  while: \G(?:[ \t]*$|${step})
  patterns:
  - <<: *footnoteCode
    while: \G(?=${step})
  - {include: '#footnote-content'}`;
}).join('\n');

// The four positions within a tab stop are shared across all nesting depths.
const listBodies = [0, 1, 2, 3].map(offset => {
    const code = offset ? `\\G(?:(?<=\\t)[ ]{${offset}}|${codeIndent})` : `\\G${codeIndent}`;
    return `lists-${offset}:
  patterns:
${indent(1, lists(offset))}
list-body-${offset}:
  patterns:
  - begin: ${code}
    while: ${code}
    name: markup.raw.block.markdown${offset ? `\n  - {include: '#list-tab-${offset}'}` : ''}
  - {include: '#separator'}
  - {include: '#lists-${offset}'}${offset ? `\n  - {include: '#footnote-def-${offset}'}` : ''}
  - {include: '#other-block'}
  - {include: '#container-paragraph'}`;
});

const buildGrammar = (): void => {
    let text = fs.readFileSync(path.join(import.meta.dirname, 'markdown.tmLanguage.base.yaml'), "utf8");
    text = text.replace(/\s*\{\{languageIncludes\}\}/, '\n' + indent(2, languageIncludes));
    text = text.replace(/\s*\{\{languageDefinitions\}\}/, '\n' + indent(1, languageDefinitions));
    text = text.replace(/\s*\{\{headings\}\}/, '\n' + indent(2, headings));
    text = text.replace(/\s*\{\{quotedContainers\}\}/, '\n' + indent(2, quotedContainers));
    text = text.replace(/\s*\{\{nestedFootnotes\}\}/, '\n' + indent(1, nestedFootnotes));
    text = text.replace(/\s*\{\{lists\}\}/, '\n' + indent(2, lists()));
    text = text.replace(/\s*\{\{listBodies\}\}/, '\n' + indent(1, listBodies.join('\n')));
    text = text.replace(/\s*\{\{listTabStops\}\}/, '\n' + listTabStops.map((rules, i) =>
        `  list-tab-${i + 1}:\n    patterns:\n${indent(2, rules.join('\n'))}`).join('\n'));

    const substitutions: Record<string, string> = {
        unknownAttributes, fenceOpener, tableHeader, headerCell, delimiterCell, tableDelimiter, tableRows, listMarker, thematicBreak, setext,
        fenceWhile: '(?:^|\\G)(?![ ]{0,3}\\1(?:(?<=`)`*|(?<=~)~*)[ \\t]*$)',
        blockTags, rawTags, htmlTag, inlineBeforeHtml, wrappedTag, htmlInterrupt,
        blockBreak: paragraphBreak(`${listBoundary}|${setext}`),
        lazyBreak: paragraphBreak(`${listBoundary}|${tableDelimiter}`),
        paragraphBreak: paragraphBreak(paragraphBoundary),
        codeIndent, paragraphContinuation, quotePadding, linkDefinition, taskMarker, footnoteMarker, intrawordStars, literalRun, nestedStrong,
        strongStars, strongUnderscores, codeOrTicks, linkLabel,
    };
    text = text.replace(/\{\{(\w+)\}\}/g, (placeholder, key) => {
        if (!Object.hasOwn(substitutions, key)) {
            throw new Error(`Unknown grammar placeholder: ${placeholder}`);
        }
        return substitutions[key];
    });

    const grammar = yaml.load(text);
    const out = plist.build(grammar as plist.PlistObject);
    fs.writeFileSync(path.join(import.meta.dirname, 'syntaxes', 'markdown.tmLanguage'), out);
};

buildGrammar();
