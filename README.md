# VS Code Markdown Grammar

[![Build Status](https://dev.azure.com/monacotools/Monaco/_apis/build/status/Extensions/microsoft.vscode-markdown-tm-grammar?branchName=main)](https://dev.azure.com/monacotools/Monaco/_build/latest?definitionId=203&branchName=main)

VS Code markdown extension's TextMate grammar.

### Highlighting and Markdown dialects

The grammar follows [CommonMark](https://spec.commonmark.org/0.31.2/) where possible. TextMate processes one line at a time, not a whole document:

- Shortcut links such as `[two words]` are highlighted without checking for a definition elsewhere. `[^id]:` starts a footnote rather than a link definition. Continuations indented at least four columns (including mixed spaces and tabs) can span multiple paragraphs.
- For GFM tables without outer pipes, the header remains ordinary Markdown. Table scopes start at the delimiter row and continue on pipe-containing rows. The grammar cannot check the header's column count.
- List indentation uses four-column tab stops relative to each item. Inside a quote or another list, [lazy continuations](https://github.com/microsoft/vscode-markdown-tm-grammar/issues/219) and [tabs after list markers](https://github.com/microsoft/vscode-markdown-tm-grammar/issues/221) can lose the innermost list scope.
- Multiline inline comments and nested emphasis use local paragraph and delimiter boundaries, not a full Markdown parser. If one comment closes and another opens on the same line, [the second comment can lose highlighting](https://github.com/microsoft/vscode-markdown-tm-grammar/issues/220) on the next line.
- Fenced code supports dot-prefixed languages, MkDocs/Codebraid attributes such as `{ .python #id }`, and R Markdown chunks such as `{r, echo=FALSE}`. These select highlighting only; the grammar does not evaluate attributes or execute chunks.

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

`test/grammar.test.js` also checks individual token scopes independently of the installed themes.

To test the grammar in VS Code, select the `Launch Extension` configuration in the VS Code debugger and run.
