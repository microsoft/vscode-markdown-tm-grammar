# VS Code Markdown Grammar

[![Build Status](https://dev.azure.com/monacotools/Monaco/_apis/build/status/Extensions/microsoft.vscode-markdown-tm-grammar?branchName=main)](https://dev.azure.com/monacotools/Monaco/_build/latest?definitionId=203&branchName=main)

VS Code markdown extension's TextMate grammar.

## Markdown highlighting

- **Links and images:** TextMate highlights shortcut labels such as `[two words]` based on their syntax. A task checkbox immediately after a list marker stays plain text. In link and image labels, brackets inside code spans are ignored through five levels of nested brackets.
- **Footnotes:** `[^id]:` starts a footnote. Only the label gets the link-definition scope, so the body keeps its own Markdown colors. After a blank line, indent four columns to resume a paragraph or eight to start indented code. Inside a list or block quote, indentation is relative to the container and tabs advance to the next four-column tab stop.
- **Lists and quotes:** List indentation uses four-column tab stops, including the columns occupied by quote markers. When a tab crosses the parent item's content column, the extra columns count toward nested lists and indented code.
- **Emphasis:** In `_word_with_underscores_`, the outer underscores mark the whole phrase as italic. The inner underscores remain part of the word.
- **HTML:** A line containing only `<br>` continues an open paragraph, including inside a list. After a blank line it starts an HTML block. A block tag such as `<div>` can interrupt a paragraph.
- **Tables:** A delimiter row (`--- | ---`) must immediately follow a header with the same number of columns for subsequent lines to become table rows. Without outer pipes, the header keeps its paragraph highlighting because TextMate reads one line at a time. Body rows can contain a single cell without a pipe. Cells support inline Markdown and HTML.
- **Code fences:** A dot-prefixed language such as `.python` or the first class in a MkDocs or Codebraid attribute list selects the embedded grammar. Both `{ .python #id }` and `{ #id .python }` select Python. R Markdown chunks such as `{r, echo=FALSE}` select R.

## Contributing

`build.ts` generates `syntaxes/markdown.tmLanguage` from `markdown.tmLanguage.base.yaml` and the rules defined in the build script.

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

- `test/colorization.test.js` compares the Markdown fixtures in `test/colorize-fixtures` with the snapshots in `test/colorize-results`. The test writes new or changed snapshots, so review the resulting diff.
- `test/grammar.test.js` checks token scopes in VS Code independently of theme colors.
- `test/shiki.test.js` uses Shiki's strict JavaScript regex engine to compile the grammar's static regexes, tokenize the fixtures and check representative scopes and injections.

To test the grammar in VS Code, select the `Launch Extension` configuration in the VS Code debugger and run.
