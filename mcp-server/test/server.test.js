import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mcpRoot = path.resolve(__dirname, '..');

test('mcp-server package.json has Apache-2.0 license and test script', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(mcpRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.license, 'Apache-2.0');
  assert.equal(pkg.scripts.test, 'node --test');
});

test('mcp-server defines expected MCP tools and resources', () => {
  const serverSource = fs.readFileSync(path.join(mcpRoot, 'src', 'server.js'), 'utf8');

  const expectedTools = [
    'get_user_info',
    'get_conversation_messages',
    'send_message',
    'create_conversation',
    'get_all_users',
  ];

  for (const toolName of expectedTools) {
    assert.ok(
      serverSource.includes(`name: '${toolName}'`),
      `Expected MCP tool ${toolName} to be defined in src/server.js`
    );
  }

  assert.ok(serverSource.includes("uri: 'chat://users'"));
  assert.ok(serverSource.includes("uri: 'chat://conversations'"));
});
