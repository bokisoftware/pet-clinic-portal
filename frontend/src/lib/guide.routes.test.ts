import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../app/Router/Router.constants';
import { stepHref, TUTORIALS } from './guide';

const PLACE = { clinicSlug: 'demo-01', clinicId: '11111111-1111-4111-8111-111111111111' };

describe('guide step links', () => {
  it('point every step with a path at a page that exists', () => {
    const dead = TUTORIALS.flatMap((tutorial) =>
      tutorial.steps.flatMap((step) => {
        const href = stepHref(step, PLACE);
        if (href === null) return [];
        const leaf = matchRoutes(ROUTES, href.split('?')[0] ?? '')?.at(-1)?.route.path;
        return leaf === undefined || leaf === '*' ? [`${tutorial.id}: ${href}`] : [];
      }),
    );
    expect(dead).toEqual([]);
  });
});
