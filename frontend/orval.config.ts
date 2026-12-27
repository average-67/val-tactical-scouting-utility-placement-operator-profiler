import { defineConfig } from 'orval'

export default defineConfig({
  api: {
    input: '../contract/openapi.json',
    output: {
      target: 'src/api/generated.ts',
      client: 'react-query',
      mode: 'single',
      urlEncodeParameters: true,
    },
  },
})
