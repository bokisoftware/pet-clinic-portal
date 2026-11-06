module.exports = {
  forbidden: [
    {
      name: 'features-cross-only-repositories-schemas',
      comment:
        'a feature may use another feature only through its repositories, schemas and exported types (notifications.service.ts is the one shared service)',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/', pathNot: '\\.test\\.ts$' },
      to: {
        path: '^src/features/',
        pathNot: [
          '^src/features/$1/',
          '^src/features/[^/]+/[^/]+\\.(repository|schema)\\.ts$',
          '^src/features/notifications/notifications\\.service\\.ts$',
        ],
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'controllers-not-db-jobs-repositories',
      comment: 'a controller talks to services, never to the database, a repository or a job',
      severity: 'error',
      from: { path: '\\.controller\\.ts$' },
      to: { path: ['^src/db/', '^src/jobs/', '\\.repository\\.ts$'], dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'services-not-controllers-jobs-fastify',
      severity: 'error',
      from: { path: '^src/features/.+\\.service\\.ts$', pathNot: '\\.test\\.ts$' },
      to: { path: ['\\.controller\\.ts$', '^src/jobs/', '^(fastify|@fastify/)'] },
    },
    {
      name: 'repositories-only-db-common',
      comment: 'a repository reads and writes tables; it knows no service, controller, agent or job',
      severity: 'error',
      from: { path: '\\.repository\\.ts$', pathNot: '\\.test\\.ts$' },
      to: { path: '^src/', pathNot: ['^src/db/', '^src/common/', '\\.repository\\.ts$'] },
    },
    {
      name: 'schemas-only-common',
      comment: 'request and response schemas import only common and other schemas',
      severity: 'error',
      from: { path: '\\.schema\\.ts$', pathNot: '\\.test\\.ts$' },
      to: { path: '^src/', pathNot: ['^src/common/', '\\.schema\\.ts$'] },
    },
    {
      name: 'agents-only-common',
      comment:
        'an agent builds prompts and parses model output; it uses common/ (and type-only imports), not services or repositories',
      severity: 'error',
      from: { path: '^src/features/[^/]+/agents/', pathNot: '\\.test\\.ts$' },
      to: {
        path: '^src/',
        pathNot: ['^src/common/', '^src/features/[^/]+/agents/'],
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'jobs-not-controllers-schemas',
      severity: 'error',
      from: { path: '^src/jobs/' },
      to: { path: ['\\.controller\\.ts$', '\\.schema\\.ts$'] },
    },
    {
      name: 'db-only-config-errors-time',
      comment:
        'db/** → common/config, common/http/errors, common/time, the vocabulary and the jsonb payload schemas only; the migrate CLI may also log',
      severity: 'error',
      from: { path: '^src/db/', pathNot: ['^src/db/seed/', '^src/db/migrate\\.ts$'] },
      to: {
        path: '^src/',
        pathNot: [
          '^src/db/',
          '^src/common/(config|time|vocabulary|record-data|notification-data|triage|opening-hours|schema)\\.ts$',
          '^src/common/http/errors\\.ts$',
        ],
      },
    },
    {
      name: 'db-migrate-cli-allowed-common',
      severity: 'error',
      from: { path: '^src/db/migrate\\.ts$' },
      to: {
        path: '^src/',
        pathNot: [
          '^src/db/',
          '^src/common/(config|time)\\.ts$',
          '^src/common/http/errors\\.ts$',
          '^src/common/observability/logger\\.ts$',
        ],
      },
    },
    {
      name: 'db-seed-allowed-common',
      comment:
        'the seed runner may additionally use common/ai (embeddings at seed time), the logger, validation and notification texts',
      severity: 'error',
      from: { path: '^src/db/seed/' },
      to: {
        path: '^src/',
        pathNot: [
          '^src/db/',
          '^src/common/(config|time|vocabulary|notify-text|schema|record-data|notification-data|opening-hours)\\.ts$',
          '^src/common/http/(errors|validation)\\.ts$',
          '^src/common/observability/logger\\.ts$',
          '^src/common/ai/',
        ],
      },
    },
    {
      name: 'common-imports-nothing-above',
      comment: 'common/** → anything outside common/ is forbidden',
      severity: 'error',
      from: { path: '^src/common/' },
      to: { path: '^src/', pathNot: '^src/common/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '\\.d\\.ts$',
          '\\.test\\.ts$',
          '^src/(server|openapi-export)\\.ts$',
          '^src/jobs/run\\.ts$',
          '^src/db/(migrate|seed/index)\\.ts$',
        ],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
