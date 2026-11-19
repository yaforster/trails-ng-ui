export default {
  input: './api/hateoas.yaml',
  output: './src/app/generated/hateoas',
  plugins: [
    { name: '@hey-api/typescript', enums: 'javascript' },
    '@hey-api/sdk',
    '@hey-api/client-angular',
  ],
};
