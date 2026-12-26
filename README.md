# VS Code Markdown Grammar

[![Build Status](https://dev.azure.com/monacotools/Monaco/_apis/build/status/Extensions/microsoft.vscode-markdown-tm-grammar?branchName=main)](https://dev.azure.com/monacotools/Monaco/_build/latest?definitionId=203&branchName=main)

VS Code markdown extension's TextMate grammar.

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

To test the grammar in VS Code, select the `Launch Extension` configuration in the VS Code debugger and run.
