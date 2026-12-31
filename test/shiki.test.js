/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createJavaScriptRegexEngine, defaultJavaScriptRegexConstructor } = require('@shikijs/engine-javascript');
const { Registry } = require('@shikijs/vscode-textmate');
const plist = require('plist');

suite('Shiki JavaScript engine', () => {
    const engine = createJavaScriptRegexEngine();
    const registry = new Registry({
        onigLib: { createOnigScanner: engine.createScanner, createOnigString: engine.createString }
    });
    const file = path.join(__dirname, '..', 'syntaxes', 'markdown.tmLanguage');
    const rawGrammar = plist.parse(fs.readFileSync(file, 'utf8'));
    const grammar = registry.addGrammar(rawGrammar);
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

    test('compiles every static regex, including rules not reached by fixtures', () => {
        function checkPatterns(rule) {
            for (const [key, value] of Object.entries(rule)) {
                if (typeof value === 'object') {
                    checkPatterns(value);
                } else if (['match', 'begin', 'end', 'while'].includes(key)) {
                    // TextMate substitutes captures from the opener before compiling these.
                    if ((key === 'end' || key === 'while') && /\\\d/.test(value)) {
                        continue;
                    }
                    assert.doesNotThrow(() => defaultJavaScriptRegexConstructor(value), `${key}: ${value}`);
                }
            }
        }
        checkPatterns(rawGrammar);
    });

    test('tokenizes every colorization fixture without conversion errors', () => {
        const fixtures = path.join(__dirname, 'colorize-fixtures');
        for (const name of fs.readdirSync(fixtures)) {
            const lines = fs.readFileSync(path.join(fixtures, name), 'utf8').split(/\r?\n/);
            assert.doesNotThrow(() => tokenize(lines), name);
        }
    });

    test('preserves nested list depth across tab stops and outdents', () => {
        const tokens = tokenize([
            '- outer', '  - child', '', '\t**text**', '', '\t\t**literal**', '', '  - sibling',
            '', '10. parent', '    - aligned', '', '\t  **nested**', '', '\t**outdented**',
        ]);
        for (const [text, depth, scope] of [
            ['text', 2, 'markup.bold.markdown'],
            ['**literal**', 2, 'markup.raw.block.markdown'],
            ['sibling', 2, 'meta.paragraph.markdown'],
            ['nested', 2, 'markup.bold.markdown'],
            ['outdented', 1, 'markup.bold.markdown'],
        ]) {
            const token = tokens.find(token => token.text.trim() === text);
            assert.equal(token?.scopes.filter(s => s.startsWith('markup.list.')).length, depth, text);
            assert.equal(token.scopes.at(-1), scope, text);
        }
    });

    test('respects quoted list and footnote boundaries after a blank quote', () => {
        const scopes = (tokens, text) => tokens.find(token => token.text.trim() === text)?.scopes.join(' ');
        for (const marker of ['> -\titem', '> - item']) {
            const tokens = tokenize([marker, '>', '>   **continued**', '>', '>       **code**', '>', '> **outside**']);
            assert.match(scopes(tokens, 'continued'), /markup\.quote.*markup\.list\.unnumbered.*markup\.bold/);
            assert.match(scopes(tokens, '**code**'), /markup\.quote.*markup\.list\.unnumbered.*markup\.raw\.block/);
            assert.match(scopes(tokens, 'outside'), /markup\.quote\.markdown meta\.paragraph\.markdown markup\.bold/);
        }
        const tokens = tokenize([
            '> [^n]: note', '>', '>     **continued**', '>', '>         **code**',
            '', '> [^m]: note', 'lazy', 'still quoted', '---', 'outside',
        ]);
        assert.match(scopes(tokens, 'continued'), /markup\.quote.*meta\.link\.reference\.def.*markup\.bold/);
        assert.match(scopes(tokens, '**code**'), /markup\.quote.*meta\.link\.reference\.def.*markup\.raw\.block/);
        assert.match(scopes(tokens, 'still quoted'), /markup\.quote.*meta\.paragraph/);
        assert.match(scopes(tokens, 'outside'), /^text\.html\.markdown meta\.paragraph/);
    });

    test('keeps the enclosing emphasis on both sides of a nested span', () => {
        const bold = 'markup.bold.markdown';
        const italic = 'markup.italic.markdown';
        for (const [line, word, scopes] of [
            ['__outer __inner__ tail__', 'inner', [bold, bold]],
            ['**outer **inner with *italic* inside** tail**', 'italic', [bold, bold, italic]],
            ['*outer ***inner*** tail*', 'inner', [italic, bold, italic]],
        ]) {
            const tokens = tokenize([line]);
            for (const text of ['outer', word, 'tail']) {
                const token = tokens.find(token => token.text.trim() === text);
                assert.deepEqual(token?.scopes.slice(2), text === word ? scopes : [scopes[0]], line);
            }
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
