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

    test('paragraph injections see leading words, emphasis and footnote prose', () => {
        registry.addGrammar({
            scopeName: 'test.todo',
            injectionSelector: 'L:meta.paragraph.markdown',
            patterns: [{ match: 'TODO', name: 'keyword.todo.test' }],
        });
        const injected = registry.addGrammar({ ...rawGrammar, scopeName: 'test.markdown' }, ['test.todo']);
        for (const line of [
            'TODO fix this', 'please TODO fix this', '- TODO fix this', '> TODO fix this',
            'TODO fix this <!-- open', 'TODO fix this <img alt="open',
            '*TODO*', '_TODO_', '**TODO**', '__TODO__', '**a TODO b**', '[^n]: TODO',
        ]) {
            const { tokens } = injected.tokenizeLine(line, null);
            const token = tokens.find(t => t.scopes.includes('keyword.todo.test'));
            assert.equal(token && line.slice(token.startIndex, token.endIndex), 'TODO', line);
        }
        let stack = null;
        for (const line of ['[^n]: note', '', '        TODO', '    ~~~', '    TODO', '    ~~~']) {
            const result = injected.tokenizeLine(line, stack);
            assert.ok(!result.tokens.some(t => t.scopes.includes('keyword.todo.test')), line);
            stack = result.ruleStack;
        }
    });

    test('shortcut title injections see plain and formatted labels but not code or explicit links', () => {
        registry.addGrammar({
            scopeName: 'test.shortcut',
            injectionSelector: 'L:string.other.link.title.markdown.shortcut - markup.inline.raw.string.markdown',
            patterns: [{ match: 'TODO', name: 'keyword.shortcut.test' }],
        });
        const injected = registry.addGrammar({ ...rawGrammar, scopeName: 'test.shortcuts' }, ['test.shortcut']);
        for (const [line, expected] of [
            ['[plain TODO]', true], ['[**bold** TODO]', true], ['[literal `TODO`]', false],
            ['[explicit TODO](url)', false], ['[reference TODO][id]', false],
        ]) {
            const { tokens } = injected.tokenizeLine(line, null);
            assert.equal(tokens.some(t => t.scopes.includes('keyword.shortcut.test')), expected, line);
        }
    });

    test('heading injections see plain titles at every level', () => {
        registry.addGrammar({
            scopeName: 'test.heading',
            injectionSelector: 'R:markup.heading.markdown entity.name.section.markdown',
            patterns: [{ match: 'TODO', name: 'keyword.heading.test' }],
        });
        const injected = registry.addGrammar({ ...rawGrammar, scopeName: 'test.headings' }, ['test.heading']);
        for (let level = 1; level <= 6; level++) {
            const line = `${'#'.repeat(level)} TODO`;
            const { tokens } = injected.tokenizeLine(line, null);
            assert.ok(tokens.some(t => t.scopes.includes('keyword.heading.test')), line);
        }
    });

    test('only an existing paragraph can continue across a standalone inline tag', () => {
        for (const [start, indent] of [['', ''], ['- ', '  '], ['1. ', '   '], ['> - ', '>   ']]) {
            const tokens = tokenize([
                start + 'text', indent + '<br>', indent + '<custom-tag />', indent + '**continued**',
                indent + '<DIV>', indent + '**block**',
                '', start + '<br>', indent + '**separate**',
            ]);
            assert.deepEqual(tokens.filter(t => t.scopes.at(-1) === 'markup.bold.markdown').map(t => t.text), ['continued'], start);
        }
    });

    test('raw HTML covers the whole closing line even without the HTML grammar', () => {
        for (const tag of ['pre', 'script', 'style', 'textarea']) {
            for (const body of ['code', 'code\n']) {
                const lines = `<${tag}>${body}</${tag}> **tail**\n**after**`.split('\n');
                const tokens = tokenize(lines);
                assert.deepEqual(tokens.filter(t => t.scopes.at(-1) === 'markup.bold.markdown').map(t => t.text), ['after']);
            }
        }
    });

    test('paragraph injections still see prose after an unconfirmed table delimiter', () => {
        registry.addGrammar({
            scopeName: 'test.table',
            injectionSelector: 'R:meta.paragraph.markdown',
            patterns: [{ match: 'TODO', name: 'keyword.table.test' }],
        });
        const injected = registry.addGrammar({ ...rawGrammar, scopeName: 'test.tables' }, ['test.table']);
        const wide = Array(32).fill('---').join('|');
        for (const [header, table, delimiter = '--- | ---'] of [
            ['', false], ['text', false], ['A \\| B', false], ['A | B | C', false],
            ['A | B', true], ['| A | B |', true], ['A \\| B | C', true],
            [Array(32).fill('cell').join('|'), true, wide],
            [Array(33).fill('cell').join('|'), false, wide],
        ]) {
            let stack = null;
            for (const line of [header, delimiter, 'TODO ordinary prose']) {
                const result = injected.tokenizeLine(line, stack);
                stack = result.ruleStack;
                if (line.startsWith('TODO')) {
                    assert.equal(result.tokens[0].scopes.includes('keyword.table.test'), !table, header);
                    assert.equal(result.tokens[0].scopes.includes('markup.table.markdown'), table, header);
                }
            }
        }
    });

    test('keeps inline markup before literal backslashes in padded table cells', () => {
        const tokens = tokenize(['| A | B |', '| --- | --- |', '| **bold** \\ | [link](url) `code` \\ |']);
        for (const [text, scope] of [
            ['bold', 'markup.bold.markdown'],
            ['url', 'markup.underline.link.markdown'],
            ['code', 'markup.inline.raw.string.markdown'],
        ]) {
            const token = tokens.find(t => t.text === text);
            assert.ok(token?.scopes.includes('markup.table.markdown') && token.scopes.includes(scope), text);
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
        assert.match(scopes(tokens, 'continued'), /markup\.quote.*meta\.footnote\.definition.*markup\.bold/);
        assert.match(scopes(tokens, '**code**'), /markup\.quote.*meta\.footnote\.definition.*markup\.raw\.block/);
        assert.match(scopes(tokens, 'still quoted'), /markup\.quote.*meta\.paragraph/);
        assert.match(scopes(tokens, 'outside'), /^text\.html\.markdown meta\.paragraph/);
    });

    test('matches tabbed and space-indented footnotes across quote offsets', () => {
        for (const [prefix, tab, spaces] of [
            ['> ', '\t    ', '      '], ['>> ', '\t   ', '    '], ['> > ', '\t', '    '],
        ]) {
            for (const gap of [tab, spaces]) {
                const tokens = tokenize([
                    `${prefix}[^n]: note`, prefix.trimEnd(), `${prefix}${gap}**text**`,
                    prefix.trimEnd(), `${prefix}${gap}${' '.repeat(8 - spaces.length)}**code**`,
                ]);
                for (const [word, scope] of [['text', 'markup.bold.markdown'], ['**code**', 'markup.raw.block.markdown']]) {
                    const token = tokens.find(t => t.text.trim() === word);
                    assert.ok(token?.scopes.includes('meta.footnote.definition.markdown'), prefix + gap + word);
                    assert.ok(!token.scopes.includes('meta.link.reference.def.markdown'), prefix + gap + word);
                    assert.equal(token.scopes.at(-1), scope, prefix + gap + word);
                }
            }
        }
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
