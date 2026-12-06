// Code checks, including the rule that key names stay in one file.
import tseslint from 'typescript-eslint';

const keyName = /^(Key[A-Z]|Digit\d|Arrow(Up|Down|Left|Right)|F\d{1,2}|Escape|Tab|Space|Backspace|Enter|Shift(?:Left|Right)?|Control(?:Left|Right)?|Alt(?:Left|Right)?|Meta(?:Left|Right)?|Home|End|PageUp|PageDown|Minus|Equal|Period|Slash|Backquote|Numpad(?:Add|Subtract|\d)|OS)$/;

const keyLiteralRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Literal key names are only allowed in the input normaliser.' },
    schema: [],
    messages: {
      key: 'Literal key name "{{name}}" belongs in src/input/normalize.ts. Read keys from data.',
    },
  },
  create(context) {
    function check(node, value) {
      if (typeof value === 'string' && keyName.test(value)) {
        context.report({ node, messageId: 'key', data: { name: value } });
      }
    }
    return {
      Literal(node) {
        check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
};

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'src/input/normalize.ts'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/**/*.ts'],
    plugins: { 'key-literals': { rules: { 'no-key-literals': keyLiteralRule } } },
    rules: { 'key-literals/no-key-literals': 'error' },
  },
);
