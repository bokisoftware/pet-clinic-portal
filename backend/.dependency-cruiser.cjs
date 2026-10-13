/** Layer rules from PET_PORTAL_ARCHITECTURE.md section 4. `make depcruise` fails on any violation. */
module.exports = {
  forbidden: [
    {
      name: 'controllers-only-services-schemas-common',
      comment: 'controllers may import services, schemas, common (section 4)',
      severity: 'error',
      from: { path: '^src/controllers/' },
      to: { path: '^src/(domain|jobs)/' },
    },
    {
      name: 'jobs-only-services-common',
      comment: 'jobs may import services and common; domain only through AllClinics repository types',
      severity: 'error',
      from: { path: '^src/jobs/' },
      to: { path: '^src/(controllers|schemas)/' },
    },
    {
      name: 'jobs-no-domain-except-repositories',
      comment: 'jobs may touch domain/repositories only for AllClinics methods (section 12.6)',
      severity: 'error',
      from: { path: '^src/jobs/' },
      to: { path: '^src/domain/', pathNot: '^src/domain/repositories/' },
    },
    {
      name: 'services-no-fastify',
      comment: 'services never import Fastify types',
      severity: 'error',
      from: { path: '^src/services/' },
      to: { path: '^(fastify|@fastify/)' },
    },
    {
      name: 'services-no-controllers-jobs',
      severity: 'error',
      from: { path: '^src/services/' },
      to: { path: '^src/(controllers|jobs)/' },
    },
    {
      name: 'services-no-domain-except-repositories',
      comment: 'services depend on repository interfaces only (section 4)',
      severity: 'error',
      from: { path: '^src/services/' },
      to: { path: '^src/domain/', pathNot: '^src/domain/(repositories/|schema/)' },
    },
    {
      name: 'services-no-other-services',
      comment: 'services/* → services/* is forbidden except notifications.service.ts (section 4)',
      severity: 'error',
      from: { path: '^src/services/([^/]+)\\.service\\.ts$', pathNot: '\\.test\\.ts$' },
      to: {
        path: '^src/services/',
        pathNot: ['^src/services/notifications\\.service\\.ts$', '^src/services/$1\\.service\\.ts$'],
      },
    },
    {
      name: 'domain-only-config-errors-time',
      comment: 'domain/** → common/{config,errors,time}.ts only (section 4); the migrate CLI may also log',
      severity: 'error',
      from: { path: '^src/domain/', pathNot: ['^src/domain/seed/', '^src/domain/migrate\\.ts$'] },
      to: { path: '^src/', pathNot: ['^src/domain/', '^src/common/(config|errors|time)\\.ts$'] },
    },
    {
      name: 'domain-migrate-cli-allowed-common',
      severity: 'error',
      from: { path: '^src/domain/migrate\\.ts$' },
      to: { path: '^src/', pathNot: ['^src/domain/', '^src/common/(config|errors|time|logger)\\.ts$'] },
    },
    {
      name: 'domain-seed-allowed-common',
      comment: 'seed runner may additionally use common/ai (embeddings at seed time) and common/logger',
      severity: 'error',
      from: { path: '^src/domain/seed/' },
      to: {
        path: '^src/',
        pathNot: [
          '^src/domain/',
          '^src/common/(config|errors|time|logger|validation|notify-text)\\.ts$',
          '^src/common/ai/',
        ],
      },
    },
    {
      name: 'schemas-only-common',
      comment: 'schemas import nothing but common (section 4)',
      severity: 'error',
      from: { path: '^src/schemas/' },
      to: { path: '^src/', pathNot: ['^src/schemas/', '^src/common/'] },
    },
    {
      name: 'common-imports-nothing-above',
      comment: 'common/** → anything outside common/ is forbidden (section 4)',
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
          '^src/domain/(migrate|seed/index)\\.ts$',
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
}
