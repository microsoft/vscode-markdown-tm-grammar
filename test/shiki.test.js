/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createJavaScriptRegexEngine } = require('@shikijs/engine-javascript');
const { Registry } = require('@shikijs/vscode-textmate');
const plist = require('plist');

suite('Shiki JavaScript engine', () => {
    const engine = createJavaScriptRegexEngine();
    const registry = new Registry({
        onigLib: { createOnigScanner: engine.createScanner, createOnigString: engine.createString }
    });
    const file = path.join(__dirname, '..', 'syntaxes', 'markdown.tmLanguage');
    const grammar = registry.addGrammar(plist.parse(fs.readFileSync(file, 'utf8')));
    suiteTeardown(() => registry.dispose());

    function tokenize(lines) {
        let stack = null;
        return lines.flatMap(line => {
            const result = grammar.tokenizeLine(line, stack);
            stack = result.ruleStack;
            return result.tokens.map(token => ({
                text: line.slice(token.startIndex, token.endIndex),
                scopes: token.scopes
            }));
        });
    }

    test('tokenizes every colorization fixture without conversion errors', () => {
        const fixtures = path.join(__dirname, 'colorize-fixtures');
        for (const name of fs.readdirSync(fixtures)) {
            const lines = fs.readFileSync(path.join(fixtures, name), 'utf8').split(/\r?\n/);
            assert.doesNotThrow(() => tokenize(lines), name);
        }
    });

    test('preserves scopes for quotes, emphasis, nested labels and braced fences', () => {
        const tokens = tokenize([
            '> quoted', '> 2. continued', '2. outside', '',
            '*two words* and **a*b**', '[a [b ``]`` c]](dest) ![a `[`][image]', '',
            '```{#id .md title}', '# Embedded', '```', '```{.md', '# Plain', '```',
        ]);
        for (const [text, scope] of Object.entries({
            '2. continued': 'markup.quote.markdown',
            outside: 'markup.list.numbered.markdown',
            'two words': 'markup.italic.markdown',
            'a*b': 'markup.bold.markdown',
            dest: 'markup.underline.link.markdown',
            image: 'constant.other.reference.link.markdown',
            md: 'fenced_code.block.language.markdown',
            ' title': 'fenced_code.block.language.attributes.markdown',
            Embedded: 'meta.embedded.block.markdown',
            '# Plain': 'markup.fenced_code.block.markdown',
        })) {
            assert.ok(tokens.some(token => token.text === text && token.scopes.includes(scope)), `${text}: ${scope}`);
        }
    });
});
