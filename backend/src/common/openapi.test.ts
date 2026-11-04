import { describe, expect, it } from 'vitest';
import { hoistNamedSchemas } from './openapi.js';

describe('hoistNamedSchemas', () => {
  it('moves every titled schema into components and points to it, keeping the description', () => {
    const species = { title: 'PetSpecies', type: 'string', enum: ['dog', 'cat'] };
    const document = {
      info: { title: 'Pet Portal API' },
      paths: {
        '/pets': {
          get: {
            parameters: [{ name: 'species', schema: { ...species } }],
            responses: {
              200: {
                content: {
                  'application/json': {
                    schema: {
                      type: 'array',
                      items: {
                        title: 'Pet',
                        type: 'object',
                        properties: {
                          title: { type: 'string' },
                          species: { ...species, description: 'Kind' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };

    const hoisted = hoistNamedSchemas(document);

    expect(hoisted.info).toEqual({ title: 'Pet Portal API' });
    expect(hoisted.paths['/pets'].get.parameters[0]?.schema).toEqual({
      $ref: '#/components/schemas/PetSpecies',
    });
    expect(Reflect.get(hoisted, 'components')).toEqual({
      schemas: {
        Pet: {
          type: 'object',
          properties: { title: { type: 'string' }, species: { $ref: '#/components/schemas/PetSpecies' } },
        },
        PetSpecies: { type: 'string', enum: ['dog', 'cat'], description: 'Kind' },
      },
    });
  });

  it('refuses two different schemas with the same name', () => {
    const document = {
      paths: { a: { title: 'Thing', type: 'string' }, b: { title: 'Thing', type: 'integer' } },
    };
    expect(() => hoistNamedSchemas(document)).toThrow('Two different schemas are named Thing');
  });
});
