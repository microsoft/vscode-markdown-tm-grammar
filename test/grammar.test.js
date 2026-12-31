/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { commands, Uri } = require('vscode');

suite('Markdown scopes', () => {
    let folder;
    suiteSetup(() => { folder = fs.mkdtempSync(path.join(os.tmpdir(), 'markdown-scopes-')); });
    suiteTeardown(() => {
        fs.unlinkSync(path.join(folder, 'example.md'));
        fs.rmdirSync(folder);
    });

    // Use the same tokenizer as the colorization fixtures, but check scopes independently
    // of theme colors. Keep whitespace-only lines explicit in the test input.
    function check(name, lines, expected) {
        test(name, async () => {
            const file = path.join(folder, 'example.md');
            fs.writeFileSync(file, lines.join('\n'));
            const tokens = await commands.executeCommand('_workbench.captureSyntaxTokens', Uri.file(file));
            for (const [text, pattern] of Object.entries(expected)) {
                const matches = tokens.filter(token => token.c.trim() === text);
                const patterns = Array.isArray(pattern) ? pattern : [pattern];
                assert.equal(matches.length, patterns.length, `Occurrences of ${text}`);
                matches.forEach((token, i) => assert.match(token.t, patterns[i], `${text} (${i + 1}): ${token.t}`));
            }
        });
    }

    check('inline code does not start a reference definition', [
        '[test `[test]:` test](destination)',
        '[\\[escaped\\]]: https://example.com',
        '[a `]` b](url) and `code` outside', '[c ``[`` d](url2)', 'Press [Ctrl + `]`] or `x` now',
        '', '[`[T]:`](a)', '', '[normal label]: /target',
    ], {
        '[test]:': /meta\.link\.inline.*markup\.inline\.raw/,
        destination: /markup\.underline\.link/,
        '\\[escaped\\]': /meta\.link\.reference\.def.*constant\.other\.reference/,
        url: /meta\.link\.inline.*markup\.underline\.link/,
        url2: /meta\.link\.inline.*markup\.underline\.link/,
        code: /meta\.paragraph\.markdown markup\.inline\.raw/,
        x: /meta\.paragraph\.markdown markup\.inline\.raw/,
        '[T]:': /meta\.link\.inline.*markup\.inline\.raw/,
        'normal label': /meta\.link\.reference\.def.*constant\.other\.reference/,
    });

    check('code spans can contain brackets in inline and reference image labels', [
        '![a `]` b](image.png "title")', '![c ``]`` d][picture]', '![plain](other.png)',
    ], {
        'a `]` b': /meta\.image\.inline.*string\.other\.link\.description/,
        'image.png': /meta\.image\.inline.*markup\.underline\.link\.image/,
        title: /meta\.image\.inline.*string\.other\.link\.description\.title/,
        'c ``]`` d': /meta\.image\.reference.*string\.other\.link\.description/,
        picture: /meta\.image\.reference.*constant\.other\.reference\.link/,
        'other.png': /meta\.image\.inline.*markup\.underline\.link\.image/,
    });

    check('nested labels balance brackets outside code spans', [
        '[a [b ``]`` c]](dest(a) "title")', '![a [b `[` c]](<image.png>)',
        '[a [b `]` c]][target]', '![a [b ``[`` c]][picture]', '[[[[[[[deep]]]]]]](other)',
    ], {
        'dest(a)': /meta\.link\.inline.*markup\.underline\.link/,
        title: /meta\.link\.inline.*string\.other\.link\.description\.title/,
        'image.png': /meta\.image\.inline.*markup\.underline\.link\.image/,
        target: /meta\.link\.reference.*constant\.other\.reference\.link/,
        picture: /meta\.image\.reference.*constant\.other\.reference\.link/,
        other: /meta\.link\.inline.*markup\.underline\.link/,
    });

    check('unmatched backtick runs stay literal in link labels', [
        '[label ``foo ] bar ` end](url)', '[ref ``foo ] bar ` end][target]',
        '[option`]', '', '[option`]: /dest',
    ], {
        'bar ` end](url)': /meta\.paragraph\.markdown$/,
        'bar ` end][target]': /meta\.paragraph\.markdown$/,
        'option`': [/meta\.link\.reference\.markdown string\.other\.link\.title/, /meta\.link\.reference\.def.*constant\.other\.reference/],
        '/dest': /meta\.link\.reference\.def.*markup\.underline\.link/,
    });

    check('shortcut labels need text, but not a known definition', [
        '[two words] and [a\\] b]', '[with\ttab]', '[ ]', '- [x] done', '      with `code`', '      third **line**',
        '1. [ ] open', '       **ordered**', '-   [X] checked',
        '', '[two words]: /url', '[note: use `npm i` and **bold** first]', '[see <https://a.b/c> for *more*]',
    ], {
        'two words': [/meta\.link\.reference\.markdown string\.other\.link\.title/, /meta\.link\.reference\.def.*constant\.other\.reference/],
        'with\ttab': /meta\.link\.reference\.markdown string\.other\.link\.title/,
        'a\\] b': /meta\.link\.reference\.markdown/,
        '[ ]': /meta\.paragraph\.markdown$/,
        '[x] done': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        '[ ] open': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        '[X] checked': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        code: /markup\.list\.unnumbered.*markup\.inline\.raw/,
        line: /markup\.list\.unnumbered.*markup\.bold/,
        ordered: /markup\.list\.numbered.*markup\.bold/,
        'npm i': /link\.reference.*markup\.inline\.raw/,
        bold: /link\.reference.*markup\.bold/,
        'https://a.b/c': /link\.reference.*meta\.link\.inet/,
        more: /link\.reference.*markup\.italic/,
    });

    check('checkboxes are literal only immediately after the list marker', [
        '- first', '  [x] is a reference', '', '  [X] second paragraph', '',
        '1. [x] task', '[x] lazy reference', '   - [ ] nested', '', '[x]: /target',
    ], {
        x: [
            /markup\.list\.unnumbered.*meta\.link\.reference\.markdown string\.other\.link\.title/,
            /markup\.list\.numbered.*meta\.link\.reference\.markdown string\.other\.link\.title/,
            /meta\.link\.reference\.def.*constant\.other\.reference/,
        ],
        X: /markup\.list\.unnumbered.*meta\.link\.reference\.markdown string\.other\.link\.title/,
        '[x] task': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        'lazy reference': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        '[ ] nested': /markup\.list\.numbered.*markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
    });

    check('footnotes take precedence over link definitions and retain inline Markdown', [
        '[^1]: [a link](target)', '[^2]: single', '[^3]: plain **text**', '    second **line**',
        '', '    another **paragraph**', '   ', '\t*tabbed*', '', 'outside', '', '    code',
        '', '[^4]: mixed', ' \t**continued**', '  \t**wrapped**', '', '   \t**third**',
        '', '[^5]: **bold** and `inline`', '[^6]:',
    ], {
        '^1': /meta\.footnote\.definition.*meta\.link\.reference\.def.*constant\.other\.reference/,
        'a link': /meta\.footnote\.definition.*meta\.link\.inline/,
        single: /^text\.html\.markdown meta\.footnote\.definition\.markdown meta\.paragraph\.markdown$/,
        text: /meta\.footnote\.definition.*markup\.bold/,
        line: /meta\.footnote\.definition.*markup\.bold/,
        paragraph: /meta\.footnote\.definition.*markup\.bold/,
        tabbed: /meta\.footnote\.definition.*markup\.italic/,
        outside: /meta\.paragraph\.markdown$/,
        code: /markup\.raw\.block/,
        continued: /meta\.footnote\.definition.*markup\.bold/,
        wrapped: /meta\.footnote\.definition.*markup\.bold/,
        third: /meta\.footnote\.definition.*markup\.bold/,
        inline: /meta\.footnote\.definition.*markup\.inline\.raw/,
        '^6': /meta\.link\.reference\.def.*constant\.other\.reference/,
    });

    check('indented footnote code needs a paragraph break and four extra columns', [
        '[^n]: note', '        **wrapped**', '', '        **literal**', '\t\t*more*',
        '    **resumed**', '   ', '    **paragraph**', '', ' \t  \t`code`', 'outside',
    ], {
        wrapped: /meta\.footnote\.definition.*markup\.bold/,
        '**literal**': /meta\.footnote\.definition.*markup\.raw\.block\.markdown$/,
        '*more*': /meta\.footnote\.definition.*markup\.raw\.block\.markdown$/,
        resumed: /meta\.footnote\.definition.*markup\.bold/,
        paragraph: /meta\.footnote\.definition.*markup\.bold/,
        '`code`': /meta\.footnote\.definition.*markup\.raw\.block\.markdown$/,
        outside: /^text\.html\.markdown meta\.paragraph/,
    });

    check('footnotes dispatch indented fences before inline Markdown', [
        '[^n]: note', '', '    ```js', '    const value = "**text**";', '    ```',
        '    **resumed**', '', '\t~~~', '\t**literal**', '\t~~~', 'outside',
    ], {
        const: /meta\.footnote\.definition.*meta\.embedded\.block\.javascript.*storage\.type\.js/,
        '**text**': /meta\.embedded\.block\.javascript.*string\.quoted\.double\.js/,
        resumed: /meta\.footnote\.definition.*markup\.bold/,
        '**literal**': /meta\.footnote\.definition.*markup\.fenced_code\.block\.markdown$/,
        outside: /^text\.html\.markdown meta\.paragraph/,
    });

    check('footnote prose in a list Markdown fence does not continue the list on outdent', [
        '- ~~~md', '  [^n]: note', 'outside', '',
        '- ```markdown', '  [^m]: first', '      continued', 'after',
    ], {
        note: /meta\.embedded\.block\.markdown meta\.footnote\.definition\.markdown meta\.paragraph\.markdown$/,
        continued: /meta\.embedded\.block\.markdown meta\.footnote\.definition\.markdown meta\.paragraph\.markdown$/,
        outside: /^text\.html\.markdown meta\.paragraph\.markdown$/,
        after: /^text\.html\.markdown meta\.paragraph\.markdown$/,
    });

    check('nested lists survive whitespace-only lines', [
        '1.\t## First', '\t1.\t## Second', '\t', '\t\t1.\t## Third', '\t\t',
        '\t\t\t~~~yaml', '\t\t\tkey: 42', '\t\t\t~~~', '', '# Outside',
    ], {
        Third: /(markup\.list\.numbered\.markdown ){3}markup\.heading/,
        key: /(markup\.list\.numbered\.markdown ){3}.*meta\.embedded\.block\.yaml/,
        Outside: /^text\.html\.markdown markup\.heading/,
    });

    check('list padding and mixed indentation use four-column tab stops', [
        '-\titem', '', '      **tabbed**', '', '        code',
        '-   item', '', '      **spaced**', '', '        equivalent',
        '1. item', '  \t**continued**', '', ' \t**second**',
        '10.\titem', '', '  \t**third**', '',
        '123.\titem', '', '   \t    **fourth**', '', '    outside',
        '', '- item', '', '  \t**mixed**', '', '\t  tabcode',
        '1. item', '', '  \t   orderedcode',
        '-  \t  openingcode', '123.\twide', '', '  \toutercode',
    ], {
        tabbed: /markup\.list\.unnumbered.*markup\.bold/,
        code: /markup\.list\.unnumbered.*markup\.raw\.block/,
        spaced: /markup\.list\.unnumbered.*markup\.bold/,
        equivalent: /markup\.list\.unnumbered.*markup\.raw\.block/,
        continued: /markup\.list\.numbered.*markup\.bold/,
        second: /markup\.list\.numbered.*markup\.bold/,
        third: /markup\.list\.numbered.*markup\.bold/,
        fourth: /markup\.list\.numbered.*markup\.bold/,
        outside: /^text\.html\.markdown markup\.raw\.block/,
        mixed: /markup\.list\.unnumbered.*markup\.bold/,
        tabcode: /markup\.list\.unnumbered.*markup\.raw\.block/,
        orderedcode: /markup\.list\.numbered.*markup\.raw\.block/,
        openingcode: /markup\.list\.unnumbered.*markup\.raw\.block/,
        outercode: /^text\.html\.markdown markup\.raw\.block/,
    });

    check('a tab before a nested marker contributes its full width to the child indent', [
        '- outer', '  \t- child', '', '        **mixed**', '', '          code',
        '', '    parent', '', '  - sibling', '', '        raw', '',
        '- outer', '    - child', '', '        **spaced**', '',
        '- outer', '\t- child', '', '        **tabbed**', '', '\t  **continued**',
        '', '1. outer', '\t- child', '', '      **short**', '', '         **ordered**',
        '', '1. outer', '\t1. child', '', '      ```js', '   42', '   ```',
        '', '- outer', '\t1. child', '', '          **numbered**',
    ], {
        mixed: /(markup\.list\.unnumbered\.markdown ){2}.*markup\.bold/,
        code: /(markup\.list\.unnumbered\.markdown ){2}markup\.raw\.block/,
        parent: /^text\.html\.markdown markup\.list\.unnumbered\.markdown meta\.paragraph/,
        sibling: /^text\.html\.markdown (markup\.list\.unnumbered\.markdown ){2}meta\.paragraph/,
        raw: /(markup\.list\.unnumbered\.markdown ){2}markup\.raw\.block/,
        spaced: /(markup\.list\.unnumbered\.markdown ){2}.*markup\.bold/,
        tabbed: /(markup\.list\.unnumbered\.markdown ){2}.*markup\.bold/,
        continued: /(markup\.list\.unnumbered\.markdown ){2}.*markup\.bold/,
        short: /markup\.list\.numbered.*markup\.list\.unnumbered.*markup\.bold/,
        ordered: /markup\.list\.numbered.*markup\.list\.unnumbered.*markup\.bold/,
        42: /^text\.html\.markdown markup\.list\.numbered\.markdown markup\.fenced_code.*meta\.embedded\.block\.javascript/,
        numbered: /markup\.list\.unnumbered.*markup\.list\.numbered.*markup\.bold/,
    });

    const childBold = /^text\.html\.markdown (markup\.list\.unnumbered\.markdown ){2}meta\.paragraph\.markdown markup\.bold/;
    const childCode = /^text\.html\.markdown (markup\.list\.unnumbered\.markdown ){2}markup\.raw\.block/;
    check('tabs and spaces reach the same nested list and code columns', [
        '- outer', '  - child', '', '\t**text**', '', '    **text**',
        '', '\t\t**literal**', '', '        **literal**',
        '', '  \t- grandchild', '', '\t  **deep**', '', '  - sibling', '', '  parent',
        '', '1. outer', '   - child', '', '\t **mixed**', '', '\t\t**inline**',
        '', '\t\t **code**', '', '\t**outdented**',
    ], {
        text: [childBold, childBold],
        '**literal**': [childCode, childCode],
        deep: /(markup\.list\.unnumbered\.markdown ){3}.*markup\.bold/,
        sibling: /^text\.html\.markdown (markup\.list\.unnumbered\.markdown ){2}meta\.paragraph/,
        parent: /^text\.html\.markdown markup\.list\.unnumbered\.markdown meta\.paragraph/,
        mixed: /markup\.list\.numbered.*markup\.list\.unnumbered.*markup\.bold/,
        inline: /markup\.list\.numbered.*markup\.list\.unnumbered.*markup\.bold/,
        '**code**': /markup\.list\.numbered.*markup\.list\.unnumbered.*markup\.raw\.block/,
        outdented: /markup\.list\.numbered\.markdown meta\.paragraph\.markdown markup\.bold/,
    });

    check('only paragraph continuations can omit list indentation', [
        '1. item', '  continued', 'unindented', '   - **child**', '', '  outside', '',
        '2. item', '  # Heading', '', '- first', 'lazy *text*', '', 'after', '',
        '3. # Title', '  prose', '', '4. ```js', '   42', '   ```', '  end', '',
        '5. item', '  - sibling', '  another', '6. item', '', '   paragraph', '  wrapped',
        '', '123. wide', '    **deep**', '- - -',
    ], {
        continued: /markup\.list\.numbered.*meta\.paragraph/,
        unindented: /markup\.list\.numbered.*meta\.paragraph/,
        child: /markup\.list\.numbered.*markup\.list\.unnumbered.*markup\.bold/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        Heading: /^text\.html\.markdown markup\.heading/,
        text: /markup\.list\.unnumbered.*markup\.italic/,
        after: /^text\.html\.markdown meta\.paragraph/,
        prose: /^text\.html\.markdown meta\.paragraph/,
        42: /markup\.list\.numbered.*meta\.embedded\.block\.javascript/,
        end: /^text\.html\.markdown meta\.paragraph/,
        sibling: /^text\.html\.markdown markup\.list\.unnumbered/,
        another: /^text\.html\.markdown markup\.list\.unnumbered/,
        wrapped: /markup\.list\.numbered.*meta\.paragraph/,
        deep: /markup\.list\.numbered.*markup\.bold/,
        '- - -': /^text\.html\.markdown meta\.separator/,
    });

    check('wide list markers preserve indented lazy paragraphs until the content column', [
        '1234. item', '    # continued', '     - still text', '      # Nested',
        '', '1234. item', '\t- tabbed', '   # Outside',
    ], {
        '# continued': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        '- still text': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        Nested: /markup\.list\.numbered.*markup\.heading/,
        '- tabbed': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        Outside: /^text\.html\.markdown markup\.heading/,
    });

    check('code requires four spaces beyond the empty list marker', [
        '*', '      code', '1.', '       ordered', '-', '     prose', '10.', '        tenth',
        '-   ~~~js', '    1', '      ~~~', '    **after**',
    ], {
        code: /list\.unnumbered.*markup\.raw\.block/,
        ordered: /list\.numbered.*markup\.raw\.block/,
        prose: /list\.unnumbered.*meta\.paragraph/,
        tenth: /list\.numbered.*markup\.raw\.block/,
        after: /list\.unnumbered.*markup\.bold/,
    });

    check('list fences do not make unindented prose a lazy continuation', [
        '- ~~~js title="x"', 'outside', '', '- ```unknown', 'unindented',
        '', '- ~~~js title="y"', '  42', '  ~~~', 'after',
    ], {
        outside: /^text\.html\.markdown meta\.paragraph\.markdown$/,
        unindented: /^text\.html\.markdown meta\.paragraph\.markdown$/,
        42: /markup\.list\.unnumbered.*meta\.embedded\.block\.javascript/,
        after: /^text\.html\.markdown meta\.paragraph\.markdown$/,
    });

    check('lazy continuation keeps the nested paragraph, not the next block', [
        '> one', '>> two', '> three', 'four', '# Outside', '> # Heading', 'after',
        '', '> ```js', '> 42', '> ```', 'unquoted', '', '>     code', 'next',
        '', '> _ _ _', 'after rule', '', '> Title', '> ===', 'after setext',
    ], {
        three: /(markup\.quote\.markdown ){2}meta\.paragraph/,
        four: /(markup\.quote\.markdown ){2}meta\.paragraph/,
        Outside: /^text\.html\.markdown markup\.heading/,
        after: /^text\.html\.markdown meta\.paragraph/,
        unquoted: /^text\.html\.markdown meta\.paragraph/,
        next: /^text\.html\.markdown meta\.paragraph/,
        'after rule': /^text\.html\.markdown meta\.paragraph/,
        'after setext': /^text\.html\.markdown meta\.paragraph/,
    });

    check('lazy setext underlines stay paragraph text, but thematic breaks end the container', [
        '> foo', 'bar', '===', 'still quoted', '---', 'outside', '',
        '- foo', 'bar', '====', '--', 'still listed', '- - -', 'separate', '',
        '- title', ' ==', '      =', '  =====', 'after heading', '', 'title', '======',
    ], {
        '===': /markup\.quote\.markdown meta\.paragraph\.markdown$/,
        'still quoted': /markup\.quote\.markdown meta\.paragraph\.markdown$/,
        '---': /^text\.html\.markdown meta\.separator/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        '====': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        '--': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        'still listed': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        '- - -': /^text\.html\.markdown meta\.separator/,
        separate: /^text\.html\.markdown meta\.paragraph/,
        '==': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        '=': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        '=====': /markup\.list\.unnumbered.*markup\.heading\.setext\.1/,
        'after heading': /^text\.html\.markdown meta\.paragraph/,
        '======': /^text\.html\.markdown meta\.paragraph.*markup\.heading\.setext\.1/,
    });

    check('backtick spans do not interrupt lazy paragraphs or table rows', [
        '> text', '```quoted```', '', '- text', '````listed````', '',
        'A | B', '--- | ---', '```cell``` | other', 'next | row', '```js', '42', '```',
    ], {
        quoted: /markup\.quote.*markup\.inline\.raw/,
        listed: /markup\.list.*markup\.inline\.raw/,
        cell: /markup\.table.*markup\.inline\.raw/,
        row: /markup\.table/,
        42: /meta\.embedded\.block\.javascript/,
    });

    check('only quoted paragraphs accept lazy continuations, not tables', [
        '> paragraph', '<https://example.org> continued', '',
        '> | A | B |', '> | - | - |', '> | x | y |', 'outside', '',
        '> C | D', '> --- | ---', '> z | w', 'after',
    ], {
        'https://example.org': /markup\.quote.*meta\.link\.inet/,
        x: /markup\.quote.*markup\.table/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        z: /markup\.quote.*markup\.table/,
        after: /^text\.html\.markdown meta\.paragraph/,
    });

    check('one-column table delimiters require a pipe and end lazy quotes', [
        '> | A |', '> | --- |', '> | quoted |', 'outside', '',
        'B |', ':--- |', 'trailing |', '', '| C', '| ---:', '| leading', '',
        '> text', '> -----', 'separate',
    ], {
        quoted: /markup\.quote.*markup\.table/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        trailing: /markup\.table/,
        leading: /markup\.table/,
        '-----': /^(?!.*markup\.table)/,
        separate: /^text\.html\.markdown meta\.paragraph/,
    });

    check('a delimiter cannot start a table immediately after a list marker', [
        'A | B', '- | -', 'first | second', '', 'A |', '- |', 'single |', '',
        '1. | ---', 'ordered', '', 'A | B', '-|-', 'compact | row', '',
        '- A | B', '  -|-', '  nested | body',
    ], {
        '| -': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        'first | second': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        'single |': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        ordered: /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        compact: /markup\.table/,
        nested: /markup\.list.*markup\.table/,
    });

    check('quoted link definitions do not start lazy paragraphs', [
        '> [ref]: /url', 'outside', '', '> > [label]: <a b> "title"', 'separate', '',
        '> [label]: not a destination', 'continued', '', '> [^note]: footnote', 'lazy', '===', 'still quoted',
        '---', 'after break',
    ], {
        '/url': /markup\.quote.*meta\.link\.reference\.def/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        separate: /^text\.html\.markdown meta\.paragraph/,
        continued: /markup\.quote.*meta\.paragraph/,
        lazy: /markup\.quote.*meta\.paragraph/,
        '===': /markup\.quote\.markdown meta\.paragraph\.markdown$/,
        'still quoted': /markup\.quote.*meta\.paragraph/,
        'after break': /^text\.html\.markdown meta\.paragraph/,
    });

    check('a blank quoted line keeps a footnote open but does not start code', [
        '> [^n]: note', '>', '>     **continued**', '>', '>         **literal**',
        '> **outside**', '', '> [^m]: note', '>     **wrapped**', '> ', '>     **resumed**',
        '>', 'unquoted', '', '>> [^deep]: note', '>>', '>>     **nested**',
    ], {
        continued: /markup\.quote.*meta\.footnote\.definition.*markup\.bold/,
        '**literal**': /markup\.quote.*meta\.footnote\.definition.*markup\.raw\.block/,
        outside: /markup\.quote\.markdown meta\.paragraph\.markdown markup\.bold/,
        wrapped: /markup\.quote.*meta\.footnote\.definition.*markup\.bold/,
        resumed: /markup\.quote.*meta\.footnote\.definition.*markup\.bold/,
        unquoted: /^text\.html\.markdown meta\.paragraph/,
        nested: /(markup\.quote\.markdown ){2}meta\.footnote\.definition.*markup\.bold/,
    });

    check('footnote indentation counts tab stops from the enclosing container', [
        '> [^n]: note', '>', '> \t    **six**', '>', '>       **spaces**',
        '>', '> \t\t  **eight**', '> \t  **resumed**', '>', '> \t **outside**',
        '', '> > [^m]: note', '> >', '> > \t**nested**',
        '', '- [^l]: note', '', '\t  **item**', '', '\t\t  **literal**',
    ], {
        six: /markup\.quote.*meta\.footnote\.definition.*markup\.bold/,
        spaces: /markup\.quote.*meta\.footnote\.definition.*markup\.bold/,
        '**eight**': /markup\.quote.*meta\.footnote\.definition.*markup\.raw\.block/,
        resumed: /markup\.quote.*meta\.footnote\.definition.*markup\.bold/,
        outside: /markup\.quote\.markdown meta\.paragraph\.markdown markup\.bold/,
        nested: /(markup\.quote\.markdown ){2}meta\.footnote\.definition.*markup\.bold/,
        item: /markup\.list.*meta\.footnote\.definition.*markup\.bold/,
        '**literal**': /markup\.list.*meta\.footnote\.definition.*markup\.raw\.block/,
    });

    check('four spaces cannot interrupt an open quote paragraph', [
        '> foo', '>     - explicit', '    - lazy', '>     # heading', '    ***', '',
        '> prose', '   - sibling',
    ], {
        '- explicit': /markup\.quote.*meta\.paragraph\.markdown$/,
        '- lazy': /markup\.quote.*meta\.paragraph\.markdown$/,
        '# heading': /markup\.quote.*meta\.paragraph\.markdown$/,
        '***': /markup\.quote.*meta\.paragraph\.markdown$/,
        sibling: /^text\.html\.markdown markup\.list/,
    });

    check('only ordered lists starting at one interrupt an explicitly quoted paragraph', [
        '> first', '> 2. continued', '> 0) still text', 'lazy', '> 01. interrupt', '',
        '>> nested', '>> 23) prose', '', '> first', '2. outside', '',
        '> 2. initial', '> 3. sibling', '', '1. item', '2. next',
    ], {
        '2. continued': /markup\.quote\.markdown meta\.paragraph\.markdown$/,
        '0) still text': /markup\.quote\.markdown meta\.paragraph\.markdown$/,
        lazy: /markup\.quote.*meta\.paragraph/,
        interrupt: /markup\.quote.*markup\.list\.numbered/,
        '23) prose': /(markup\.quote\.markdown ){2}meta\.paragraph\.markdown$/,
        outside: /^text\.html\.markdown markup\.list\.numbered/,
        initial: /markup\.quote.*markup\.list\.numbered/,
        sibling: /markup\.quote.*markup\.list\.numbered/,
        next: /^text\.html\.markdown markup\.list\.numbered\.markdown meta\.paragraph/,
    });

    check('only one to nine digits form an ordered list boundary', [
        '> first', '1234567890. continued', '123456789. sibling',
        '', 'A | B', '--- | ---', '1234567890) value | cell', '1) outside | text',
    ], {
        '1234567890. continued': /markup\.quote.*meta\.paragraph/,
        sibling: /^text\.html\.markdown markup\.list\.numbered/,
        cell: /markup\.table\.markdown$/,
        'outside | text': /^text\.html\.markdown markup\.list\.numbered/,
    });

    check('quoted lists count marker padding from the actual tab stop', [
        '> -\titem', '>', '>   **continued**', '>', '>       **code**', '>', '> **outdented**', '',
        '> - item', '>', '>   **spaced**', '>', '>       **literal**', '',
        '> -\titem', '>', '> \t**tabbed**', '', ' > 1.\titem', ' >', ' >      **ordered**',
        '', '> > -\titem', '> >', '> >     **nested**', '', '>\t-\titem', '>', '>\t    **padded**',
    ], {
        continued: /markup\.quote.*markup\.list\.unnumbered.*markup\.bold/,
        '**code**': /markup\.quote.*markup\.list\.unnumbered.*markup\.raw\.block/,
        outdented: /markup\.quote\.markdown meta\.paragraph\.markdown markup\.bold/,
        spaced: /markup\.quote.*markup\.list\.unnumbered.*markup\.bold/,
        '**literal**': /markup\.quote.*markup\.list\.unnumbered.*markup\.raw\.block/,
        tabbed: /markup\.quote.*markup\.list\.unnumbered.*markup\.bold/,
        ordered: /markup\.quote.*markup\.list\.numbered.*markup\.bold/,
        nested: /(markup\.quote\.markdown ){2}markup\.list\.unnumbered.*markup\.bold/,
        padded: /markup\.quote.*markup\.list\.unnumbered.*markup\.bold/,
    });

    check('a tab after a quote marker contributes its remaining columns to code indentation', [
        '>\t  **literal**', 'outside', '', '>     **spaces**', '',
        '>\t **paragraph**', '', ' >\t   **one**', '', '  >\t   **two**', '', '   >\t **three**',
    ], {
        '**literal**': /markup\.quote.*markup\.raw\.block/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        '**spaces**': /markup\.quote.*markup\.raw\.block/,
        paragraph: /markup\.quote.*meta\.paragraph.*markup\.bold/,
        '**one**': /markup\.quote.*markup\.raw\.block/,
        two: /markup\.quote.*meta\.paragraph.*markup\.bold/,
        '**three**': /markup\.quote.*markup\.raw\.block/,
    });

    check('tab stops in nested quotes use the column of the innermost marker', [
        '> > >\t  **literal**', 'outside', '', '> > >     **spaces**', '',
        '> >\t  **prose**', '', '>\t>\t  **aftertab**',
    ], {
        '**literal**': /(markup\.quote\.markdown ){3}markup\.raw\.block/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        '**spaces**': /(markup\.quote\.markdown ){3}markup\.raw\.block/,
        prose: /markup\.quote.*markup\.bold/,
        '**aftertab**': /(markup\.quote\.markdown ){2}markup\.raw\.block/,
    });

    check('quote continuations use tab stops for explicit and nested markers', [
        '> text', '> \t# Heading', 'outside', '', '> text', '> \t  # still prose', 'lazy',
        '', '>> text', '>> \t# Nested', 'after',
    ], {
        Heading: /markup\.quote.*markup\.heading/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        '# still prose': /markup\.quote\.markdown meta\.paragraph\.markdown$/,
        lazy: /markup\.quote.*meta\.paragraph/,
        Nested: /(markup\.quote\.markdown ){2}markup\.heading/,
        after: /^text\.html\.markdown meta\.paragraph/,
    });

    check('mixed indentation ends a quote only when it reaches the code column', [
        '>    \t**literal**', 'outside', '', '>  \t**prose**', 'continued',
    ], {
        '**literal**': /markup\.quote.*markup\.raw\.block/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        prose: /markup\.quote.*markup\.bold/,
        continued: /markup\.quote.*meta\.paragraph/,
    });

    check('standalone tags start HTML blocks only outside a quoted paragraph', [
        '> <span>', 'outside', '', '>> <i title="a > b">', 'unquoted',
        '', '> text', '> <em>', '**continued**', '', '> paragraph', '<b>', '**lazy**',
    ], {
        outside: /^text\.html\.markdown meta\.paragraph\.markdown$/,
        unquoted: /^text\.html\.markdown meta\.paragraph\.markdown$/,
        em: /markup\.quote.*meta\.paragraph.*entity\.name\.tag\.html/,
        continued: /markup\.quote.*meta\.paragraph.*markup\.bold/,
        b: /markup\.quote.*meta\.paragraph.*entity\.name\.tag\.html/,
        lazy: /markup\.quote.*meta\.paragraph.*markup\.bold/,
    });

    check('punctuation, escaped runs and intraword underscores', [
        'this*is.*a**simple.**case', '**foo.**bar **good** end', 'a*«word»*b',
        '\\*\\*\\**italics****', '_word_with_underscores_ after', '_a__b_', 'no_emphasis_here',
        '_a **nested** b_c_', '*left***right**', '_a __strong__ b_', '__strong_emphasis__',
        '*2 * 3* and **2 ** 3**', '_match **/*.ts files_', '****double**** plain',
        '***both** italic* outside', '___triple___', '__two words__', '__not__bold', 'not__either__',
    ], {
        'this*is.*a**simple.**case': /meta\.paragraph\.markdown$/,
        '**foo.**bar': /meta\.paragraph\.markdown$/,
        'a*«word»*b': /meta\.paragraph\.markdown$/,
        good: /markup\.bold/,
        italics: /markup\.italic/,
        word_with_underscores: /markup\.italic/,
        a__b: /markup\.italic/,
        after: /meta\.paragraph\.markdown$/,
        no_emphasis_here: /meta\.paragraph\.markdown$/,
        nested: /markup\.italic.*markup\.bold/,
        left: /markup\.italic/,
        right: /markup\.bold/,
        strong: /markup\.italic.*markup\.bold/,
        strong_emphasis: /markup\.bold/,
        '2 * 3': /markup\.italic/,
        '2 ** 3': /markup\.bold/,
        'match **/*.ts files': /markup\.italic/,
        double: /markup\.bold.*markup\.bold/,
        plain: /meta\.paragraph\.markdown$/,
        both: /markup\.italic.*markup\.bold/,
        italic: /markup\.italic\.markdown$/,
        outside: /meta\.paragraph\.markdown$/,
        triple: /markup\.bold.*markup\.italic/,
        'two words': /markup\.bold\.markdown$/,
        '__not__bold': /meta\.paragraph\.markdown$/,
        'not__either__': /meta\.paragraph\.markdown$/,
    });

    const outerBold = /meta\.paragraph\.markdown markup\.bold\.markdown$/;
    check('strong emphasis spans nested strong markers containing inline formatting', [
        '__outer __inner__ tail__', '**outer **inner with *italic* inside** tail**',
        '__before __snake_case and _emphasis_ here__ after__', '__unclosed __balanced__',
    ], {
        outer: [outerBold, outerBold],
        tail: [outerBold, outerBold],
        inner: /markup\.bold.*markup\.bold/,
        'inner with': /markup\.bold.*markup\.bold/,
        italic: /markup\.bold.*markup\.bold.*markup\.italic/,
        before: outerBold,
        emphasis: /markup\.bold.*markup\.bold.*markup\.italic/,
        after: outerBold,
        '__unclosed': /meta\.paragraph\.markdown$/,
        balanced: outerBold,
    });

    check('escaped strong delimiters cannot close a nested span', [
        '__outer __inner\\__ tail__', '**outer **inner\\** tail**',
        '__paired __inner\\\\__ end__', '**paired **inner\\\\** end**',
    ], {
        __outer: /meta\.paragraph\.markdown$/,
        '**outer': /meta\.paragraph\.markdown$/,
        paired: [outerBold, outerBold],
        end: [outerBold, outerBold],
    });

    check('italic emphasis spans nested triple delimiters', [
        '*outer ***inner*** tail*', '_before ___both___ after_', '*unclosed ***balanced***',
    ], {
        outer: /meta\.paragraph\.markdown markup\.italic\.markdown$/,
        inner: /markup\.italic.*markup\.bold.*markup\.italic/,
        tail: /meta\.paragraph\.markdown markup\.italic\.markdown$/,
        before: /meta\.paragraph\.markdown markup\.italic\.markdown$/,
        both: /markup\.italic.*markup\.bold.*markup\.italic/,
        after: /meta\.paragraph\.markdown markup\.italic\.markdown$/,
        '*unclosed': /meta\.paragraph\.markdown$/,
    });

    check('literal delimiter runs and shared emphasis closers', [
        '**one **** two**', '*three ** four*', '*five** after', '*six**',
        '_one __ two_', '__three ____ four__', '_five ___ six_',
        '*outer **inner***tail', '*foo**bar', '*before**adjacent**',
    ], {
        'one **** two': /markup\.bold\.markdown$/,
        'three ** four': /markup\.italic\.markdown$/,
        'one __ two': /markup\.italic\.markdown$/,
        'three ____ four': /markup\.bold\.markdown$/,
        'five ___ six': /markup\.italic\.markdown$/,
        five: /markup\.italic\.markdown$/,
        '* after': /meta\.paragraph\.markdown$/,
        six: /markup\.italic\.markdown$/,
        inner: /markup\.italic.*markup\.bold/,
        tail: /meta\.paragraph\.markdown$/,
        '*foo**bar': /meta\.paragraph\.markdown$/,
        adjacent: /meta\.paragraph\.markdown markup\.bold/,
    });

    check('intraword triple stars leave an unmatched leading star literal', [
        'a***b**c', 'd***two words** after', 'e***both***f', 'g****double****h', 'i***inner* rest**',
    ], {
        'a*': /meta\.paragraph\.markdown$/,
        b: /meta\.paragraph\.markdown markup\.bold\.markdown$/,
        'd*': /meta\.paragraph\.markdown$/,
        'two words': /meta\.paragraph\.markdown markup\.bold\.markdown$/,
        after: /meta\.paragraph\.markdown$/,
        both: /markup\.bold.*markup\.italic/,
        double: /markup\.bold.*markup\.bold/,
        inner: /markup\.bold.*markup\.italic/,
        rest: /markup\.bold\.markdown$/,
    });

    check('intraword stars do not split emphasis or borrow a bold closer', [
        '*foo**bar* plain', '*one**two* between *three**four*', '*outer**nested**end*',
        '**a*b** after', '**2*3** and **more** done',
        '**x*y*z**', '**with *inner*** tail', '**count*size**units*',
    ], {
        'foo**bar': /meta\.paragraph\.markdown markup\.italic\.markdown$/,
        plain: /meta\.paragraph\.markdown$/,
        'one**two': /meta\.paragraph\.markdown markup\.italic\.markdown$/,
        between: /meta\.paragraph\.markdown$/,
        nested: /markup\.italic.*markup\.bold/,
        'a*b': /meta\.paragraph\.markdown markup\.bold\.markdown$/,
        after: /meta\.paragraph\.markdown$/,
        '2*3': /meta\.paragraph\.markdown markup\.bold\.markdown$/,
        more: /meta\.paragraph\.markdown markup\.bold\.markdown$/,
        done: /meta\.paragraph\.markdown$/,
        y: /markup\.bold.*markup\.italic/,
        inner: /markup\.bold.*markup\.italic/,
        tail: /meta\.paragraph\.markdown$/,
        'units*': /meta\.paragraph\.markdown$/,
    });

    check('standalone inline tags continue paragraphs but can start blocks after a blank line', [
        'Some text', '<br>', 'More **text**',
        '', '- first', '  <span title="a > b">', '  </span>', '**lazy**',
        '', '> 1. item', '>    <custom-tag />', '>    **nested**',
        '', 'paragraph', '<div>', '**block**',
        '', '- item', '', '  <br>', '  **separate**',
    ], {
        br: [/meta\.paragraph.*entity\.name\.tag\.html/, /markup\.list\.unnumbered\.markdown meta\.tag.*entity\.name\.tag\.html/],
        text: /meta\.paragraph.*markup\.bold/,
        'a > b': /meta\.paragraph.*string\.quoted\.double\.html/,
        lazy: /markup\.list\.unnumbered.*meta\.paragraph.*markup\.bold/,
        nested: /markup\.quote.*markup\.list\.numbered.*meta\.paragraph.*markup\.bold/,
        '**block**': /^text\.html\.markdown$/,
        '**separate**': /markup\.list\.unnumbered\.markdown$/,
    });

    check('inline HTML, block HTML and multiline comments', [
        '<a href="dzdz"></a>', '# Title', '<font color="purple">**inside**</font> and **outside**',
        '', '<div></div>', '**literal**', '', 'ABC <!-- DEF', 'GHI --> *after*', 'JKL',
        '', '`<!--`', 'ordinary', '', 'before <!-- missing', '', '# Resumed',
        '', '<img', '  src="a.png"', '  alt="some *text* here"', '/>', '**next**',
        '<https://example.org><me@example.org>',
        '', '[open](url "the <!-- delimiter")', 'ordinary **words**',
        '[open](url) before <!-- real', 'still --> **resumed**',
    ], {
        Title: /markup\.heading/,
        inside: /markup\.bold/,
        outside: /markup\.bold/,
        '**literal**': /^text\.html\.markdown$/,
        'GHI -->': /comment\.block\.html/,
        after: /markup\.italic/,
        JKL: /meta\.paragraph\.markdown$/,
        ordinary: [/meta\.paragraph\.markdown$/, /meta\.paragraph\.markdown$/],
        Resumed: /markup\.heading/,
        src: /entity\.other\.attribute-name\.html/,
        'some *text* here': /string\.quoted\.double\.html/,
        next: /markup\.bold/,
        'https://example.org': /meta\.link\.inet/,
        'me@example.org': /meta\.link\.email/,
        'the <!-- delimiter': /meta\.link\.inline.*string\.other\.link\.description\.title/,
        words: /markup\.bold/,
        'still -->': /comment\.block\.html/,
        resumed: /markup\.bold/,
    });

    check('SVG children retain tag scopes and the HTML block ends at a blank line', [
        '<figure>', '  <svg viewBox="0 0 10 10">', '    <rect width="5" />', '  </svg>', '</figure>',
        '', '<svg>', '  <circle />', '', '# Outside',
    ], {
        rect: /entity\.name\.tag\.html$/,
        circle: /entity\.name\.tag\.html$/,
        Outside: /^text\.html\.markdown markup\.heading/,
    });

    check('inline comments skip links, code and escapes and retain container formatting', [
        '[open](url "a) <!-- delimiter")', 'ordinary **prose**',
        '[more](a(b) "also <!-- literal")', 'Text `code` <!-- start', 'continued -->',
        'escaped \\* <!-- note', 'second -->', '', '- See **docs** <!-- TODO', '  list -->',
        '', '> Check *quote* <!-- TODO', '> quoted -->',
    ], {
        'a) <!-- delimiter': /meta\.link\.inline.*string\.other\.link\.description\.title/,
        prose: /markup\.bold/,
        'also <!-- literal': /meta\.link\.inline.*string\.other\.link\.description\.title/,
        code: /markup\.inline\.raw/,
        'continued -->': /comment\.block\.html/,
        'second -->': /comment\.block\.html/,
        docs: /markup\.list.*meta\.paragraph.*markup\.bold/,
        'list -->': /markup\.list.*comment\.block\.html/,
        quote: /markup\.quote.*meta\.paragraph.*markup\.italic/,
        'quoted -->': /markup\.quote.*comment\.block\.html/,
    });

    check('quotes in link destinations do not expose comment openers in titles', [
        `[link](https://example.com/it's "a <!-- title")`, '**ordinary**', '',
        `[other](<a b's> 'another <!-- title')`, '**outside**', '',
        `[nested](a(b(c)'s) (literal <!-- text)) <!-- real`, 'continued -->',
    ], {
        'a <!-- title': /meta\.link\.inline.*string\.other\.link\.description\.title/,
        ordinary: /markup\.bold/,
        'another <!-- title': /meta\.link\.inline.*string\.other\.link\.description\.title/,
        outside: /markup\.bold/,
        'literal <!-- text': /meta\.link\.inline.*string\.other\.link\.description\.title/,
        'continued -->': /comment\.block\.html/,
    });

    check('task text keeps multiline comments without treating checkboxes as links', [
        '- [x] note <!-- start', '  continued --> **after**', '',
        '1. [ ] **open** <!-- start', 'lazy -->', '', '- [X] <!-- start', '  done -->',
    ], {
        '[x] note': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        'continued -->': /markup\.list.*comment\.block\.html/,
        after: /markup\.list.*markup\.bold/,
        '[ ]': /markup\.list\.numbered\.markdown meta\.paragraph\.markdown$/,
        open: /markup\.list.*markup\.bold/,
        'lazy -->': /markup\.list\.numbered.*comment\.block\.html/,
        '[X]': /markup\.list\.unnumbered\.markdown meta\.paragraph\.markdown$/,
        'done -->': /markup\.list.*comment\.block\.html/,
    });

    check('only inline comments allow lazy continuation in a list', [
        '- note <!-- start', 'continued --> **after**', '', '- more <!-- start', 'middle', 'end -->',
        '', '- <!-- block', 'outside', '', '- note <!-- start', '', 'separate',
    ], {
        'continued -->': /markup\.list.*comment\.block\.html/,
        after: /markup\.list.*meta\.paragraph.*markup\.bold/,
        middle: /markup\.list.*comment\.block\.html/,
        'end -->': /markup\.list.*comment\.block\.html/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        separate: /^text\.html\.markdown meta\.paragraph/,
    });

    check('multiline comments follow inline HTML, autolinks and closed comments', [
        'Text <em title="a > b">x</em> <!-- start', 'tag -->',
        '<https://example.org> <!-- start', 'link -->', 'Text <!-- done --> <!-- next', 'second -->',
        '<i title="<!-- not a comment">x</i>', '**ordinary**',
        'a < b <!-- start', 'comparison -->', 'Text [label](unfinished <!-- start', 'unfinished -->',
        '', '<div>block <!-- start', 'block body -->', '**literal**',
    ], {
        'tag -->': /comment\.block\.html/,
        'https://example.org': /meta\.link\.inet/,
        'link -->': /comment\.block\.html/,
        'second -->': /comment\.block\.html/,
        ordinary: /markup\.bold/,
        'comparison -->': /comment\.block\.html/,
        'unfinished -->': /comment\.block\.html/,
        '**literal**': /^text\.html\.markdown$/,
    });

    check('only paragraph breaks interrupt multiline inline comments', [
        'Text <!-- start', '<https://example.org> more', '<b>hidden</b>', '***note*** --> **resumed**',
        'Text <!-- start', '# Heading', 'Text <!-- start', '> quoted', '', 'Text <!-- start', '---', '**after**',
    ], {
        '<https://example.org> more': /comment\.block\.html/,
        '<b>hidden</b>': /comment\.block\.html/,
        '***note*** -->': /comment\.block\.html/,
        resumed: /markup\.bold/,
        Heading: /markup\.heading/,
        quoted: /markup\.quote.*meta\.paragraph/,
        after: /markup\.bold/,
    });

    check('CDATA is case-sensitive but declarations start with any ASCII letter', [
        '> quote', '<![cdata[', 'continued', '', '> quote', '<!doctype html>', 'outside', '',
        'Text <!-- start', '<![CData[', 'end -->', '', 'Text <!-- start', '<![CDATA[', 'separate',
        '', 'Text <!-- start', '<!doctype html>', '**resumed**',
    ], {
        continued: /markup\.quote.*meta\.paragraph/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        'end -->': /comment\.block\.html/,
        separate: /^text\.html\.markdown meta\.paragraph/,
        resumed: /markup\.bold/,
    });

    check('mixed thematic and setext markers do not break paragraphs', [
        'Text <!-- start', '*-*', '=-=', 'end -->', '',
        '> first', '*-*', 'quoted', '', '- second', '=-=', 'listed', '_ _ _', 'outside',
    ], {
        '*-*': /comment\.block\.html/,
        '=-=': [/comment\.block\.html/, /markup\.list.*meta\.paragraph/],
        'end -->': /comment\.block\.html/,
        quoted: /markup\.quote.*meta\.paragraph/,
        listed: /markup\.list.*meta\.paragraph/,
        outside: /^text\.html\.markdown meta\.paragraph/,
    });

    check('only ordered starts at one interrupt wrapped attributes and inline comments', [
        '<img alt="first', '2. still attribute">', '', 'Text <!-- start', '2) still comment --> **resumed**',
        '', 'Text <!-- start', '01. interrupt', '', '<img alt="first', '1) ordered',
        '', '- item', '2. separate',
    ], {
        '2. still attribute': /string\.quoted\.double\.html/,
        '2) still comment -->': /comment\.block\.html/,
        resumed: /markup\.bold/,
        interrupt: /^text\.html\.markdown markup\.list\.numbered/,
        ordered: /^text\.html\.markdown markup\.list\.numbered/,
        separate: /^text\.html\.markdown markup\.list\.numbered/,
    });

    check('indented markers do not end inline comments or wrapped attributes', [
        'Text <!-- start', '    # hidden', '\t- hidden', 'end -->', '',
        '<img alt="first', '    # wrapped', 'last">', '',
        'Text <!-- start', '   # Heading', 'Text <!-- start', '    ', '**after**',
    ], {
        '# hidden': /comment\.block\.html/,
        '- hidden': /comment\.block\.html/,
        'end -->': /comment\.block\.html/,
        '# wrapped': /string\.quoted\.double\.html/,
        last: /string\.quoted\.double\.html/,
        Heading: /markup\.heading/,
        after: /markup\.bold/,
    });

    check('raw HTML suppresses Markdown through the closing line only', [
        '<textarea>first', '**literal**', '</textarea>', '**after**',
        '', '<pre>**preformatted**</pre>', '**resumed**', '', '<textarea>**input**</textarea>', '*next*',
        '', '<pre>code', '</pre> <em>suffix</em> **tail**', '**outside**',
        '', 'Inline <pre>**inline**</pre>',
    ], {
        '**literal**': /^text\.html\.markdown$/,
        after: /^text\.html\.markdown meta\.paragraph\.markdown markup\.bold/,
        '**preformatted**': /^text\.html\.markdown$/,
        resumed: /meta\.paragraph.*markup\.bold/,
        '**input**': /^text\.html\.markdown$/,
        next: /meta\.paragraph.*markup\.italic/,
        em: [/meta\.tag\.inline\.em\.start.*entity\.name\.tag/, /meta\.tag\.inline\.em\.end.*entity\.name\.tag/],
        '**tail**': /^text\.html\.markdown$/,
        outside: /meta\.paragraph.*markup\.bold/,
        inline: /meta\.paragraph.*markup\.bold/,
    });

    check('multiline inline tags retain boolean attributes and wrapped strings', [
        '<input', '  disabled', '/>', '**outside**', '',
        '<img', '  alt="value >', '  continued"', '  src="image.png"', '>', '# Next',
        '', '<input title="first >', '  second"', '  readonly', '/>', '>quoted',
        '', '<img', '', '# Recovered',
    ], {
        disabled: /entity\.other\.attribute-name\.html/,
        '/>': [/punctuation\.definition\.tag\.end\.html/, /punctuation\.definition\.tag\.end\.html/],
        outside: /markup\.bold/,
        continued: /string\.quoted\.double\.html/,
        src: /entity\.other\.attribute-name\.html/,
        Next: /markup\.heading/,
        second: /string\.quoted\.double\.html/,
        readonly: /entity\.other\.attribute-name\.html/,
        quoted: /markup\.quote.*meta\.paragraph/,
        Recovered: /markup\.heading/,
    });

    check('wrapped tags preserve preceding inline scopes and continued attributes', [
        'See **bold** <img alt="first', '  second"> **after**', '',
        "Note: <input title='a", "  value'>", '',
        '<em>label</em> <img alt="one', '  two">', '',
        '- [link](url) <img alt="three', '  four">', '',
        '`<img alt="example`', '[code]: /code', '',
        'See \\<img alt="literal', '[escaped]: /escaped', '',
        'Text <!-- <img alt="hidden', 'continued -->',
    ], {
        bold: /markup\.bold/,
        second: /string\.quoted\.double\.html/,
        after: /markup\.bold/,
        value: /string\.quoted\.single\.html/,
        em: [/meta\.tag\.inline\.em\.start.*entity\.name\.tag\.html/, /meta\.tag\.inline\.em\.end.*entity\.name\.tag\.html/],
        two: /string\.quoted\.double\.html/,
        link: /meta\.link\.inline/,
        four: /markup\.list.*string\.quoted\.double\.html/,
        '<img alt="example': /markup\.inline\.raw/,
        '/code': /meta\.link\.reference\.def/,
        '\\<': /constant\.character\.escape/,
        '/escaped': /meta\.link\.reference\.def/,
        'continued -->': /comment\.block\.html/,
    });

    check('comment markers in unfinished attribute values stay inside the tag', [
        '<img alt="a <!--', '  wrapped">', '**outside**', '',
        "> <input title='b <!--", ">   quoted'>", '> **after**', '',
        '- See <img alt="c <!--', '  listed">', '  **resumed**', '',
        '<img alt="closed"> <!-- real', 'continued -->', '',
        '<div title="block <!--', '  value">', '**literal**',
    ], {
        'a <!--': /string\.quoted\.double\.html/,
        wrapped: /string\.quoted\.double\.html/,
        outside: /markup\.bold/,
        quoted: /markup\.quote.*string\.quoted\.single\.html/,
        after: /markup\.quote.*markup\.bold/,
        listed: /markup\.list.*string\.quoted\.double\.html/,
        resumed: /markup\.list.*markup\.bold/,
        'continued -->': /comment\.block\.html/,
        '**literal**': /^text\.html\.markdown$/,
    });

    check('a literal backslash before cell padding preserves inline scopes', [
        '| A | B |', '| --- | --- |', '| **bold** \\ | plain |',
        '| [link](url) `code` \\\t | **next** |', '| *paired* \\\\| **last** |',
    ], {
        bold: /markup\.table.*markup\.bold/,
        link: /markup\.table.*meta\.link\.inline/,
        code: /markup\.table.*markup\.inline\.raw/,
        next: /markup\.table.*markup\.bold/,
        paired: /markup\.table.*markup\.italic/,
        last: /markup\.table.*markup\.bold/,
    });

    check('table delimiters need an adjacent header with matching columns', [
        '', '--- | ---', 'TODO ordinary prose', '', '| --- | --- |', '**also prose**',
        '', 'no pipe', '--- | ---', 'no header',
        '', 'A \\| B', '--- | ---', 'escaped',
        '', 'X | Y | Z', '--- | ---', 'too many',
        '', '| X | Y |', '| --- | --- | --- |', 'too few',
        '', 'X \\| Y | Z', '| --- | --- |', 'confirmed',
        '', '> --- | ---', '> quoted', '', '- item', '', '  --- | ---', '  listed',
        '', '> - A | B', '>   :--- | ---:', '>   nested',
        '', 'A | B', '    --- | ---', 'indented',
    ], {
        'TODO ordinary prose': /^text\.html\.markdown meta\.paragraph\.markdown$/,
        'also prose': /meta\.paragraph.*markup\.bold/,
        'no header': /meta\.paragraph\.markdown$/,
        escaped: /meta\.paragraph\.markdown$/,
        'too many': /meta\.paragraph\.markdown$/,
        'too few': /meta\.paragraph\.markdown$/,
        confirmed: /markup\.table\.markdown$/,
        quoted: /markup\.quote.*meta\.paragraph\.markdown$/,
        listed: /markup\.list.*meta\.paragraph\.markdown$/,
        nested: /markup\.quote.*markup\.list.*markup\.table\.markdown$/,
        indented: /meta\.paragraph\.markdown$/,
    });

    check('possible table headers preserve inline markup and paragraph continuations', [
        'Run `a|b` or use **x | y** and [one|two](link).', '<br>', '**continued**',
        '', 'A | B', '===', '', 'C | D', '---|---', '    code', '    more', 'outside',
    ], {
        'a|b': /meta\.paragraph.*markup\.inline\.raw/,
        'x | y': /meta\.paragraph.*markup\.bold/,
        'one|two': /meta\.paragraph.*meta\.link\.inline/,
        continued: /meta\.paragraph.*markup\.bold/,
        '===': /markup\.heading\.setext\.1/,
        code: /markup\.raw\.block/,
        more: /markup\.raw\.block/,
        outside: /meta\.paragraph\.markdown$/,
    });

    check('only confirmed tables continue through pipe-free cells', [
        'A | B', '--- | ---', 'one', 'two | **three**', '***', 'outside', '',
        '| A | B |', '| --- | --- |', '*single*', 'a | <em>text</em>', '',
        '| unconfirmed |', 'ordinary prose',
    ], {
        one: /markup\.table\.markdown$/,
        three: /markup\.table.*markup\.bold/,
        '***': /meta\.separator/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        single: /markup\.table.*markup\.italic/,
        em: [/markup\.table.*meta\.tag\.inline\.em\.start/, /markup\.table.*meta\.tag\.inline\.em\.end/],
        'ordinary prose': /^text\.html\.markdown meta\.paragraph/,
    });

    check('table cells without outer pipes start at the delimiter and end at a block', [
        'A | B', ':-- | --:', '*left* | **right**', 'escaped \\| pipe | `code`',
        'one | _two_', '<https://example.com> | value', '<span>first</span> | *cell*',
        'last | **tail**', '# Heading | not a row', '', 'ordinary | text',
        '', 'A | B', '--- | ---', '<div>block | not a row</div>', '**literal**',
    ], {
        'A | B': [/meta\.paragraph\.markdown$/, /meta\.paragraph\.markdown$/],
        ':--': /punctuation\.separator\.table/,
        '--:': /punctuation\.separator\.table/,
        left: /markup\.table.*markup\.italic/,
        right: /markup\.table.*markup\.bold/,
        'escaped \\| pipe': /markup\.table\.markdown$/,
        code: /markup\.table.*markup\.inline\.raw/,
        two: /markup\.table.*markup\.italic/,
        'https://example.com': /markup\.table.*meta\.link\.inet/,
        span: [/markup\.table.*meta\.tag\.inline\.span\.start/, /markup\.table.*meta\.tag\.inline\.span\.end/],
        cell: /markup\.table.*markup\.italic/,
        tail: /markup\.table.*markup\.bold/,
        'Heading | not a row': /markup\.heading/,
        'ordinary | text': /meta\.paragraph\.markdown$/,
        '**literal**': /^text\.html\.markdown$/,
    });

    check('R Markdown, MkDocs and Codebraid fence info strings', [
        '```{r}', '11', '```', '```{r label}', '12', '```', '~~~{r, echo=FALSE}', '13', '~~~',
        '``` .python title="Title"', '14', '```', '```{ .python #id .class }', '15', '```',
        '```{.rust .cb.run}', '16', '```', '```{python}', '17', '```', '```{.pythonista}', '18', '```',
        '~~~{.python #foo} title="foo"', '19', '~~~',
        '``` { .sh #id .class1 .class2 hl_lines="1 3" title="My Title" }', 'echo hello', '```',
    ], {
        11: /meta\.embedded\.block\.r /,
        12: /meta\.embedded\.block\.r /,
        13: /meta\.embedded\.block\.r /,
        14: /meta\.embedded\.block\.python /,
        15: /meta\.embedded\.block\.python /,
        16: /meta\.embedded\.block\.rust /,
        17: /markup\.fenced_code\.block\.markdown$/,
        18: /markup\.fenced_code\.block\.markdown$/,
        19: /meta\.embedded\.block\.python /,
        echo: /meta\.embedded\.block\.shellscript /,
    });

    check('the first MkDocs class selects the language after IDs and attributes', [
        '```{#example .python}', '21', '```', '~~~{ #id title="a .js value" .python .js }', '22', '~~~',
        "```{title='foo bar' .js .python}", '23', '```', '```{#example .unknown .python}', '24', '```',
        '```{#example python}', '25', '```', '```{#id .r}', '26', '```',
        '```{r .css}', '27', '```', '~~~{#a.js .python}', '28', '~~~',
    ], {
        21: /meta\.embedded\.block\.python /,
        22: /meta\.embedded\.block\.python /,
        23: /meta\.embedded\.block\.javascript /,
        24: /markup\.fenced_code\.block\.markdown$/,
        25: /markup\.fenced_code\.block\.markdown$/,
        26: /meta\.embedded\.block\.r /,
        27: /meta\.embedded\.block\.r /,
        28: /meta\.embedded\.block\.python /,
    });

    check('punctuation in fence language identifiers is literal', [
        '```{#id .css.erb}', '31', '```', '```{#id .cssXerb}', '32', '```',
        '```coffee.erb', '33', '```', '```{.coffeeXerb}', '34', '```',
        '```{#id .Berksfile.lock}', '35', '```', '```{#id .BerksfileXlock}', '36', '```',
        '```.textmate_init', '37', '```', '```{#id .ztextmate_init}', '38', '```',
        '```{.c++}', '39', '```',
    ], {
        31: /meta\.embedded\.block\.css\b/,
        32: /markup\.fenced_code\.block\.markdown$/,
        33: /meta\.embedded\.block\.coffee\b/,
        34: /markup\.fenced_code\.block\.markdown$/,
        35: /meta\.embedded\.block\.ruby\b/,
        36: /markup\.fenced_code\.block\.markdown$/,
        37: /meta\.embedded\.block\.shellscript\b/,
        38: /markup\.fenced_code\.block\.markdown$/,
        39: /meta\.embedded\.block\.cpp\b/,
    });

    check('additional built-in fence languages', [
        '```hlsl', 'float4 value;', '```', '```properties', 'key=value', '```',
        '```raku', 'say 1;', '```', '```shaderlab', 'Shader "demo" {}', '```',
        '```juliamarkdown', '# Heading', '```',
    ], {
        float4: /meta\.embedded\.block\.hlsl .*\.hlsl/,
        key: /meta\.embedded\.block\.properties .*\.ini/,
        say: /meta\.embedded\.block\.raku .*\.perl/,
        Shader: /meta\.embedded\.block\.shaderlab .*\.shaderlab/,
        Heading: /meta\.embedded\.block\.markdown markup\.heading/,
    });

    check('TypeScript and Batchfile fence aliases select the bundled grammars', [
        '```cts', 'const value: number = 1;', '```',
        '```mts', 'let label: string = "text";', '```',
        '```dosbatch', 'echo hello', '```', '# Outside',
    ], {
        number: /meta\.embedded\.block\.typescript .*support\.type\.primitive\.ts/,
        string: /meta\.embedded\.block\.typescript .*support\.type\.primitive\.ts/,
        echo: /meta\.embedded\.block\.dosbatch .*keyword\.command\.batchfile/,
        Outside: /^text\.html\.markdown markup\.heading/,
    });

    check('embedded Markdown lists start after the outer container prefix', [
        '> ```md', '> - quoted', '> ```', 'outside', '',
        '- ~~~markdown', '  1. nested', '  ~~~', 'after',
    ], {
        quoted: /markup\.quote.*meta\.embedded\.block\.markdown markup\.list\.unnumbered/,
        nested: /markup\.list\.unnumbered.*meta\.embedded\.block\.markdown markup\.list\.numbered/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        after: /^text\.html\.markdown meta\.paragraph/,
    });

    check('embedded lists do not extend the enclosing list fence', [
        '- ~~~md', '  - item', 'outside', '', '- ```markdown', '  1. [x] done', 'separate', '',
        '- ~~~md', '  - note <!-- start', 'unindented', '',
        '- ~~~md', '  ```md', '  - nested', 'following', '',
        '~~~md', '- inner', 'continued', '~~~',
    ], {
        item: /meta\.embedded\.block\.markdown markup\.list\.unnumbered/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        separate: /^text\.html\.markdown meta\.paragraph/,
        unindented: /^text\.html\.markdown meta\.paragraph/,
        following: /^text\.html\.markdown meta\.paragraph/,
        continued: /meta\.embedded\.block\.markdown markup\.list/,
    });

    check('nested Lua fences retain their line comment terminators', [
        '- ~~~md', '  ```lua', '  -- note', '  local x = 42', '  ```', '  ~~~', 'outside',
    ], {
        note: /meta\.embedded\.block\.lua comment\.line\.double-dash\.lua/,
        local: /meta\.embedded\.block\.lua keyword\.local\.lua/,
        42: /meta\.embedded\.block\.lua constant\.numeric/,
        outside: /^text\.html\.markdown meta\.paragraph/,
    });

    check('math fences preserve math scopes and enclosing list boundaries', [
        '```math', 'x^2', '```', 'after', '', '- ~~~math', '  \\alpha', 'outside',
        '', '```mathematics', 'plain', '```',
    ], {
        x: /meta\.embedded\.math\.markdown/,
        after: /^text\.html\.markdown meta\.paragraph/,
        alpha: /meta\.embedded\.math\.markdown.*constant\.character\.math/,
        outside: /^text\.html\.markdown meta\.paragraph/,
        plain: /markup\.fenced_code\.block\.markdown$/,
    });

    check('a backtick in the info string invalidates even a long opening fence', [
        '`'.repeat(40) + 'text`', '**outside**',
    ], {
        outside: /^text\.html\.markdown meta\.paragraph\.markdown markup\.bold/,
    });

    check('only matching fences close the embedded grammar', [
        '````md', '```js', '42', '```', '**nested**', '`````', '# Outside',
        '', '> ```unknown', '> js', '> plain', '> ```', '', '- ~~~ts', '  ```', '  99', '  ~~~',
        '', '```  ', '**literal**', '```', '~~~', '*raw*', '~~~', '**resumed**',
    ], {
        42: /meta\.embedded\.block\.markdown .*meta\.embedded\.block\.javascript/,
        nested: /meta\.embedded\.block\.markdown .*markup\.bold/,
        Outside: /^text\.html\.markdown markup\.heading/,
        plain: /markup\.quote.*markup\.fenced_code\.block\.markdown$/,
        99: /markup\.list.*meta\.embedded\.block\.typescript/,
        '**literal**': /markup\.fenced_code\.block\.markdown$/,
        '*raw*': /markup\.fenced_code\.block\.markdown$/,
        resumed: /meta\.paragraph\.markdown markup\.bold/,
    });
});
