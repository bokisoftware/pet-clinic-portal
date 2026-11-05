import { mdiBird, mdiCat, mdiDog, mdiRabbitVariant, mdiTurtle } from '@mdi/js';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpeciesIcon } from '.';

function glyph(species: string) {
  const { container } = render(<SpeciesIcon species={species} className="extra" />);
  const svg = container.querySelector('svg');
  if (!svg) throw new Error('no svg');
  return svg;
}

describe('SpeciesIcon', () => {
  afterEach(cleanup);

  it.each([
    ['dog', mdiDog],
    ['cat', mdiCat],
    ['rabbit', mdiRabbitVariant],
    ['bird', mdiBird],
    ['reptile', mdiTurtle],
  ])('draws the %s glyph', (species, path) => {
    const svg = glyph(species);
    expect(svg).toHaveAttribute('data-glyph', species);
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveClass('MuiSvgIcon-root', 'species-icon', 'extra');
    expect(svg.querySelectorAll('path')).toHaveLength(1);
    expect(svg.querySelector('path')).toHaveAttribute('d', path);
  });

  it.each(['other', 'hamster', '', 'toString'])('draws the paw for %j', (species) => {
    const svg = glyph(species);
    expect(svg).toHaveAttribute('data-glyph', 'paw');
    expect(svg).toHaveAttribute('data-testid', 'PetsIcon');
    expect(svg).toHaveClass('species-icon', 'extra');
    expect(svg.querySelectorAll('circle')).toHaveLength(4);
  });
});
