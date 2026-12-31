# VS Code Markdown Grammar

[![Build Status](https://dev.azure.com/monacotools/Monaco/_apis/build/status/Extensions/microsoft.vscode-markdown-tm-grammar?branchName=main)](https://dev.azure.com/monacotools/Monaco/_build/latest?definitionId=203&branchName=main)

VS Code markdown extension's TextMate grammar.

### Highlighting and Markdown dialects

The grammar follows [CommonMark](https://spec.commonmark.org/0.31.2/) where possible. TextMate processes one line at a time, not a whole document:

- Shortcut links such as `[two words]` are highlighted without checking for a definition elsewhere. Link and image labels ignore brackets inside code spans through five levels of nested brackets. Deeper labels balance brackets as plain text.
- `[^id]:` starts a footnote rather than a link definition. Continuations indented at least four columns (including mixed spaces and tabs) can span multiple paragraphs, including across blank quoted lines. After a blank line, four more columns start indented code.
- For GFM tables without outer pipes, the header remains ordinary Markdown. Table scopes start at the delimiter row and continue on pipe-containing rows. The grammar cannot check the header's column count.
- List indentation uses four-column tab stops, counting the columns occupied by enclosing quote markers. If a tab crosses the parent item's content column, the remaining columns count toward nested markers, continuation lines and indented code.
- Multiline inline comments and nested emphasis use local paragraph and delimiter boundaries, not a full Markdown parser.
- Fenced code supports dot-prefixed languages, MkDocs/Codebraid attributes, and R Markdown chunks such as `{r, echo=FALSE}`. The first class selects the language, so `{ .python #id }` and `{ #id .python }` both highlight Python. Punctuation in language identifiers such as `css.erb` and `c++` is literal. The grammar does not evaluate attributes or execute chunks.

## Contributing

The main grammar is stored in `syntaxes/markdown.tmLanguage`. This file is generated from `markdown.tmLanguage.base.yaml`:

### Building

Building requires Node.js 24.23.0 or later and npm 11.21.3 or later. The `.nvmrc` file selects the minimum supported Node.js version for reproducible local setup and CI.

To install dependencies without running dependency lifecycle scripts and generate the main grammar:

```console
npm ci --ignore-scripts
npm run build
```

Dependency lifecycle scripts are disabled by the repository's npm configuration. The explicit build and test scripts remain available.

### Testing

To run the grammar tests:

```console
npm run test
```

The test cases are stored as markdown files under `test/colorize-fixtures`. Grammar test results are stored under `test/colorize-results`, which are automatically generated from the fixtures.

`test/grammar.test.js` checks individual token scopes independently of the installed themes. `test/shiki.test.js` compiles the grammar's static regexes, tokenizes the same fixtures and checks representative scopes with Shiki's strict JavaScript regex engine.

To test the grammar in VS Code, select the `Launch Extension` configuration in the VS Code debugger and run.
