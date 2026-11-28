export default {
  oxc: { jsx: { runtime: 'automatic' } },
  test: { environment: 'node', setupFiles: ['./tests/setup-dom.js'], include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'], globals: false },
}
