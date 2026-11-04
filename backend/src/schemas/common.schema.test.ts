import { Value } from '@sinclair/typebox/value';
import { describe, expect, it } from 'vitest';
import { StringEnum } from './common.schema.js';

describe('StringEnum', () => {
  const Size = StringEnum(['small', 'large'], { title: 'Size' });

  it('is a plain string enum in JSON Schema, named by its title', () => {
    expect(JSON.parse(JSON.stringify(Size))).toEqual({
      title: 'Size',
      type: 'string',
      enum: ['small', 'large'],
    });
  });

  it('checks values with TypeBox', () => {
    expect(Value.Check(Size, 'small')).toBe(true);
    expect(Value.Check(Size, 'medium')).toBe(false);
    expect(Value.Check(Size, 1)).toBe(false);
  });
});
