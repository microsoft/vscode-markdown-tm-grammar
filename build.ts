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
    { name: 'cpp', language: 'cpp', identifiers: ['cpp', 'c\\+\\+', 'cxx'], source: 'source.cpp', additionalContentName: ['source.cpp'] },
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
const identifiers = languages.flatMap(language => language.identifiers).join('|');
// Reject unknown classes once rather than scanning long attributes for every language.
const unknownAttributes = String.raw`\{[ \t]*+(?!\.|${chunk})(?!${firstClass}(?i:${identifiers})(?=[ \t:,{?}]))`;

const fencedCodeBlockDefinition = ({ name, identifiers, source, language = name, additionalContentName = [] }: Language): string => {
    const scopes = [source].flat().map(scope => `- { include: '${scope}' }`).join('\n');
    // Braces require a dot before the language (MkDocs/Codebraid), except for R Markdown chunks.
    const prefix = '\\{[ \\t]*+' + (name === 'r' ? `(?:(?=${chunk})|${firstClass})` : `(?!${chunk})${firstClass}`);
    return `fenced_code_block_${name}:
  begin: \\G(\`{3,}|~{3,})[ \\t]*(?i:(?:(${prefix})|\\.?)(${identifiers.join('|')})([ \\t:,{?].*)?(?(2)\\}(?:[ \\t].*)?))$
  beginCaptures:
    '1': {name: 'punctuation.definition.markdown'}
    '3': {name: 'fenced_code.block.language.markdown'}
    '4': {name: 'fenced_code.block.language.attributes.markdown'}
  while: {{fenceWhile}}
  contentName: ${['meta.embedded.block.' + language, ...additionalContentName].join(' ')}
  patterns:
${indent(1, scopes)}
`;
};

const indent = (count: number, text: string): string => {
    const indentStr = new Array(count + 1).join('  ');
    return text.replace(/^/gm, indentStr);
};

const fencedCodeBlockInclude = (name: string): string =>
    `- { include: '#fenced_code_block_${name}' }`;

const fencedCodeBlockDefinitions = (): string =>
    languages
        .map(fencedCodeBlockDefinition)
        .join('\n');

const fencedCodeBlockIncludes = (): string =>
    languages
        .map(language => fencedCodeBlockInclude(language.name))
        .join('\n');

const blockTags = 'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul';
const rawTags = 'pre|script|style|textarea';
const htmlAttribute = String.raw`[a-z_:][\w.:-]*+(?:[ \t]*+=[ \t]*+(?:[^ \t"'=<>\x60]++|"[^"]*+"|'[^']*+'))?+`;
const htmlTag = String.raw`(?i:<(?:/[a-z][a-z0-9-]*+[ \t]*+|[a-z][a-z0-9-]*+(?:[ \t]++${htmlAttribute})*+[ \t]*+/?)>)`;
const wrappedTag = String.raw`<[a-zA-Z][\w-]*(?:[ \t](?:[^<>"']++|"[^"]*+"?|'[^']*+'?)*+)?$`;
// Only HTML blocks of types 1-6 can interrupt a paragraph (CommonMark 4.6).
const htmlInterrupt = `<(?:!--|\\?|![A-Za-z]|!\\[CDATA\\[|(?i:${rawTags})(?=\\s|>|$)|/?(?i:${blockTags})(?=\\s|/?>|$))`;
// A single column needs at least one outer pipe to distinguish it from a setext underline.
const tableDelimiter = String.raw`(?=\||:?-++:?[ \t]*+\|)\|?[ \t]*:?-++:?[ \t]*(?:\|[ \t]*:?-++:?[ \t]*)*+\|?[ \t]*$`;
const orderedMarker = '[0-9]{1,9}[.)]';
const listMarker = `(?:[*+-]|${orderedMarker})`;
// Only a checkbox immediately after the list marker is literal. Later [x] labels can be links.
const taskMarker = String.raw`(?:\G(?=\[)(?<=${listMarker}[ \t]{1,4})\[[ xX]\](?=\s)[ \t]*+)?+`;
const paragraphPrefix = String.raw`${taskMarker}(?:[[:alnum:]]++(?:[ \t]++|$))*+`;
const fenceOpener = '(?:(?>`{3,})[^`]*$|~{3})';
const thematicBreak = String.raw`(?:(?:\*[ \t]*+){3,}|(?:-[ \t]*+){3,}|(?:_[ \t]*+){3,})$`;
const paragraphBreak = (boundary: string) => String.raw`(?:$|#{1,6}\s|${boundary}|${fenceOpener}|${thematicBreak}|${htmlInterrupt}|${tableDelimiter})`;
const setext = String.raw`(?:=+|-+)[ \t]*$`;
// Any list marker can end a container, but only a nonempty bullet or ordered start at 1 interrupts prose.
const listBoundary = String.raw`${listMarker}\s`;
const paragraphBoundary = String.raw`(?:[*+-]|0{0,8}1[.)])(?=[ \t]++\S)|${setext}`;
// Capture 2 is the explicit > on this line. A lazy continuation cannot be a setext underline.
const quoteBoundary = `(?(2)(?:${paragraphBoundary})|${listBoundary})`;
const codeIndent = String.raw`(?:[ ]{4}|[ ]{0,3}\t)`;
// Count from the last tab stop, not the start of the enclosing quote. Leave the tab
// for codeIndent when the padding plus indentation reaches five columns.
const quoteTabs = [3, 2, 1, 4].map((width, offset) =>
    String.raw`(?<=(?:^|\t)(?:[^\t]{4})*[^\t]{${offset}}>)[ ]{0,${width - 1}}\t(?![ ]{${5 - width}})`);
const quotePadding = String.raw`(?:(?=[ ]{0,3}\t)(?:${quoteTabs.join('|')})|[ ])?+`;
const linkDefinition = [
    String.raw`(\[)(?![ \t]*\])((?:[^\[\]\\]|\\.)++)(\])(:)`,
    String.raw`[ \t]*(?:(<)((?:\\[<>]|[^<>\n])*)(>)|(\S+?))`,
    String.raw`[ \t]*(?:((\().+?(\)))|((").+?("))|((').+?(')))?\s*$`,
].join('');
const intrawordStars = String.raw`(?<=[^\s\p{P}\p{S}])\*\*(?=[^\s\p{P}\p{S}])`;
const literalRun = String.raw`(?<=\s)(?:\*++|_++)(?=\s)`;
// Consume an unmatched run in full so a shorter suffix cannot start a code span.
const codeOrTicks = '(?:(?<ticks>`++)(?:[^`]++|(?!\\k<ticks>(?!`))`++)*+\\k<ticks>|`++)';
const linkLabel = String.raw`(?<square>(?:[^\[\]\\\x60]|\\.|\[\g<square>\]|${codeOrTicks})*+)`;

// Stop at the first open comment or wrapped tag, skipping literal '<' inside inline syntax.
const inlineBeforeHtml = [
    String.raw`[^\x60\\<\]]++`, String.raw`\\.`, codeOrTicks, htmlTag, '<!--.*?-->',
    String.raw`<(?:[a-zA-Z][a-zA-Z0-9+.-]{1,31}:[^<>\s]*+|[^<>\s@]++@[^<>\s@]++)>`,
    String.raw`\]\([ \t]*+`
        + String.raw`(?:<(?:[^<>\\\n]++|\\.)*+>|(?:[^\s()\\]++|\\.|(?<paren>\((?:[^\s()\\]++|\\.|\g<paren>)*+\)))*+)`
        + String.raw`(?:[ \t]++(?:"(?:[^"\\]++|\\.)*+"|'(?:[^'\\]++|\\.)*+'|\((?:[^()\\]++|\\.)*+\)))?+[ \t]*+\)`,
    String.raw`\]`, `(?!${wrappedTag})<(?!!--)`,
].join('|');

// Skip inline tokenization for plain titles. Only try a trailing whitespace
// run after a non-space, even for very long gaps between words.
const headings = Array.from({ length: 6 }, (_, i) => `- match: (?:^|\\G)[ ]{0,3}(#{${i + 1}})(?=[ \\t]|$)[ \\t]*+(?:([[:alnum:]]++(?:[ \\t]++[[:alnum:]]++)*+)|((?:.*?\\S)??))(?:(?:[ \\t]++|(?<=[ \\t]))(#+))?[ \\t]*+$
  name: markup.heading.markdown heading.${i + 1}.markdown
  captures:
    '1': {name: punctuation.definition.heading.markdown}
    '2': {name: entity.name.section.markdown}
    '3':
      name: entity.name.section.markdown
      patterns: [ {include: '#inline'}, {include: text.html.derivative} ]
    '4': {name: punctuation.definition.heading.markdown}`).join('\n');

// If the parent consumed a tab past its content column, start the child at the
// tab stop. On later lines the same columns can be supplied by spaces instead.
// Stop before an outdented block: it belongs to the parent, not this tab stop.
const tabbedList = (rest: number, marker: string, minimum = rest) => String.raw`- begin: \G(?<=\t)(?=${marker})
  while: ^\G|\G(?:$|(?:(?<=\t)|[ ]{${4 - rest}})(?=[ ]{${minimum}}|[ ]{0,${minimum - 1}}\t))
  patterns:
  - {match: '\G[ ]{${rest}}.*', name: markup.raw.block.markdown}
  - {include: '#nested-block'}`;
const listTabStops = [1, 2, 3].map(rest => [
    tabbedList(rest, `[ ]{0,${rest - 1}}${listMarker}\\s`),
]);

// Group markers by content column: a while rule cannot calculate the width of
// a captured marker or expand tabs. Each tab advances to the next four-column stop.
const lists: string[] = [];
for (const ordered of [false, true]) {
    const marker = ordered ? orderedMarker : '[*+-]';
    const starts = new Map<number, string[]>();
    for (let digits = Number(ordered); digits <= (ordered ? 9 : 0); digits++) {
        for (let indent = 0; indent <= 3; indent++) {
            const column = indent + digits + 1;
            const prefix = `[ ]{${indent}}` + (ordered ? `[0-9]{${digits}}[.)]` : marker);
            const tab = 4 - column % 4;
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
    }
    for (const [width, patterns] of starts) {
        // Only a two-column bullet can continue below the parent's code column
        // when the tab supplied just one extra column.
        if (width === 2) {
            listTabStops[2].unshift(tabbedList(3, `(?:${patterns.join('|')})`, 2));
        }
        const stops = Math.floor(width / 4);
        const rest = width % 4;
        const indent = (stops ? `${codeIndent}{${stops}}` : '')
            + (rest ? `(?:[ ]{0,3}\\t|[ ]{${rest}})` : '');
        // A tab that crosses the content column already supplies part of a code indent.
        const code = rest ? `(?:^|\\G)(?:(?<=\\t)[ ]{${rest}}|${codeIndent})` : `(?:^|\\G)${codeIndent}`;
        // Leave lazy indentation for the paragraph so only real content indentation advances \G.
        lists.push(`- begin: (?:^|\\G)(?=[ ]{0,3}(${marker}))(?:${patterns.join('|')})
  beginCaptures:
    '1': {name: punctuation.definition.list.begin.markdown}
  name: markup.list.${ordered ? 'numbered' : 'unnumbered'}.markdown
  while: (?:^|\\G)(?:[ \\t]*$|${indent})|^\\G(?={{codeIndent}}|[ ]*+(?!>|{{lazyBreak}}))
  patterns:
  - begin: ${code}
    while: ${code}
    name: markup.raw.block.markdown${rest ? `\n  - {include: '#list-tab-${rest}'}` : ''}
  - {include: '#nested-block'}
  - {include: '#container-paragraph'}`);
    }
}

const buildGrammar = (): void => {
    let text = fs.readFileSync(path.join(import.meta.dirname, 'markdown.tmLanguage.base.yaml'), "utf8");
    text = text.replace(/\s*\{\{languageIncludes\}\}/, '\n' + indent(2, fencedCodeBlockIncludes()));
    text = text.replace(/\s*\{\{languageDefinitions\}\}/, '\n' + indent(1, fencedCodeBlockDefinitions()));
    text = text.replaceAll('{{unknownAttributes}}', unknownAttributes);
    text = text.replaceAll('{{fenceWhile}}', '(?:^|\\G)(?![ ]{0,3}\\1(?:(?<=`)`*|(?<=~)~*)[ \\t]*$)');
    text = text.replace(/\s*\{\{headings\}\}/, '\n' + indent(2, headings));
    text = text.replace(/\s*\{\{lists\}\}/, '\n' + indent(2, lists.join('\n')));
    text = text.replace(/\s*\{\{listTabStops\}\}/, '\n' + listTabStops.map((rules, i) =>
        `  list-tab-${i + 1}:\n    patterns:\n${indent(2, rules.join('\n'))}`).join('\n'));
    text = text.replaceAll('{{blockTags}}', blockTags);
    text = text.replaceAll('{{rawTags}}', rawTags);
    text = text.replaceAll('{{htmlTag}}', htmlTag);
    text = text.replaceAll('{{inlineBeforeHtml}}', inlineBeforeHtml);
    text = text.replaceAll('{{wrappedTag}}', wrappedTag);
    text = text.replaceAll('{{htmlInterrupt}}', htmlInterrupt);
    text = text.replaceAll('{{tableDelimiter}}', tableDelimiter);
    text = text.replaceAll('{{listMarker}}', listMarker);
    text = text.replaceAll('{{fenceOpener}}', fenceOpener);
    text = text.replaceAll('{{thematicBreak}}', thematicBreak);
    text = text.replaceAll('{{blockBreak}}', paragraphBreak(`${listBoundary}|${setext}`));
    text = text.replaceAll('{{lazyBreak}}', paragraphBreak(listBoundary));
    text = text.replaceAll('{{paragraphBreak}}', paragraphBreak(paragraphBoundary));
    text = text.replaceAll('{{quoteParagraphBreak}}', paragraphBreak(quoteBoundary));
    text = text.replaceAll('{{codeIndent}}', codeIndent);
    text = text.replaceAll('{{quotePadding}}', quotePadding);
    text = text.replaceAll('{{linkDefinition}}', linkDefinition);
    text = text.replaceAll('{{paragraphPrefix}}', paragraphPrefix);
    text = text.replaceAll('{{intrawordStars}}', intrawordStars);
    text = text.replaceAll('{{literalRun}}', literalRun);
    text = text.replaceAll('{{codeOrTicks}}', codeOrTicks);
    text = text.replaceAll('{{linkLabel}}', linkLabel);

    const grammar = yaml.load(text);
    const out = plist.build(grammar as plist.PlistObject);
    fs.writeFileSync(path.join(import.meta.dirname, 'syntaxes', 'markdown.tmLanguage'), out);
};

buildGrammar();
