/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

const assert = require('node:assert/strict');
const { mkdtemp, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { commands, Uri } = require('vscode');

suite('reference definitions', () => {
    test('brackets in inline link code are not reference definitions', async () => {
        const dir = await mkdtemp(join(tmpdir(), 'markdown-grammar-'));
        try {
            const file = join(dir, 'reference-definitions.md');
            await writeFile(file, '[`[T]:`](a)\n\n[normal label]: /target\n', 'utf8');
            const tokens = await commands.executeCommand('_workbench.captureSyntaxTokens', Uri.file(file));
            assert.ok(tokens.some(token => token.c === '[T]:' &&
                token.t.includes('meta.link.inline.markdown') &&
                token.t.includes('markup.inline.raw.string.markdown')));
            assert.ok(tokens.some(token => token.c === 'a' && token.t.includes('markup.underline.link.markdown')));
            assert.ok(tokens.some(token => token.c === 'normal label' &&
                token.t.includes('constant.other.reference.link.markdown')));
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    });
});
