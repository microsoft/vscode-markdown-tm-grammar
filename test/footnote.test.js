/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

const assert = require('assert');
const { commands, Uri } = require('vscode');
const { join } = require('path');

suite('footnote definitions', () => {
    test('keeps label scopes consistent regardless of footnote content', async () => {
        const tokens = await commands.executeCommand('_workbench.captureSyntaxTokens', Uri.file(join(__dirname, 'footnote-fixture.md')));
        for (let i = 1; i <= 6; i++) {
            const label = tokens.find(token => token.c === `^${i}`);
            assert.ok(label?.t.includes('constant.other.reference.link.markdown'), `Expected reference scope for footnote ${i}`);
        }
        assert.ok(tokens.some(token => token.c === 'a link' && token.t.includes('meta.link.inline.markdown')));
        assert.ok(tokens.some(token => token.c === 'bold' && token.t.includes('markup.bold.markdown')));
        assert.ok(tokens.some(token => token.c === 'code' && token.t.includes('markup.inline.raw.string.markdown')));
    });
});
