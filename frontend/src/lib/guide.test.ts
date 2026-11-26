import { afterEach, describe, expect, it } from 'vitest';
import { aroundId, stepHref, stepsOf, stepTick, TUTORIALS, tutorialById, tutorialsFor } from './guide';
import { guideRun, moveTutorial, startTutorial, stopTutorial } from './guide.store';

const demo = { demo: true, manager: true };
const real = { demo: false, manager: false };

describe('guide', () => {
  afterEach(() => stopTutorial());

  it('has a tour around each portal and unique tutorial ids, each with steps', () => {
    for (const portal of ['vet', 'owner', 'admin'] as const)
      expect(tutorialById(aroundId(portal))?.steps[0]?.role).toBe(portal);
    expect(new Set(TUTORIALS.map((tutorial) => tutorial.id)).size).toBe(TUTORIALS.length);
    expect(TUTORIALS.length).toBeGreaterThanOrEqual(19);
    for (const tutorial of TUTORIALS) expect(stepsOf(tutorial, demo).length).toBeGreaterThan(0);
  });

  it('shows a real account only the walkthroughs of its own portal that need no demo', () => {
    const ids = tutorialsFor(real, 'vet').map((tutorial) => tutorial.id);
    expect(ids).toContain('around-vet');
    expect(ids).toContain('schedule');
    expect(ids).not.toContain('visit');
    expect(ids).not.toContain('around-owner');
    expect(tutorialsFor(demo, 'vet')).toHaveLength(TUTORIALS.length);
  });

  it('drops demo-only and manager-only steps and uses the demo wording in the demo', () => {
    const around = tutorialById('around-vet');
    if (!around) throw new Error('missing tour');
    const titles = (viewer: typeof demo) => stepsOf(around, viewer).map((step) => step.title);
    expect(titles(real)).not.toContain('Campaigns');
    expect(titles(real)).not.toContain('Play the pet owner');
    expect(titles(demo)).toContain('Campaigns');
    expect(stepsOf(around, demo)[0]?.body).toContain('Dr. Mary Johnson');
  });

  it('builds the page of a step for each role and names its tick', () => {
    const visit = tutorialById('visit');
    const clinic = tutorialById('clinic');
    if (!visit?.steps[0] || !visit.steps[1] || !clinic?.steps[0]) throw new Error('missing steps');
    const place = { clinicSlug: 'demo-01', clinicId: '22222222-2222-4222-8222-222222222222' };
    expect(stepHref(visit.steps[0], place)).toBe('/portal/demo-01/appointments/new');
    expect(stepHref(visit.steps[1], place)).toBe('/clinic/today');
    expect(stepHref(clinic.steps[0], place)).toMatch(/^\/admin\/clinics\/[^/]+\?tab=team$/);
    expect(stepHref(clinic.steps[0], { clinicSlug: 'demo-01' })).toBe('/admin/clinics');
    expect(stepTick(visit, 0, visit.steps[0])).toBe('visit.booked');
    const around = tutorialById('around-vet');
    if (!around?.steps[1]) throw new Error('missing step');
    expect(stepTick(around, 1, around.steps[1])).toBe('guide.around-vet.1');
  });

  it('remembers the running tutorial across a reload and counts every start', () => {
    startTutorial('visit', 2);
    expect(guideRun()).toMatchObject({ id: 'visit', index: 2 });
    const first = guideRun()?.started ?? 0;
    moveTutorial(3);
    expect(guideRun()).toMatchObject({ id: 'visit', index: 3, started: first });
    expect(JSON.parse(window.sessionStorage.getItem('pp-guide') ?? '{}')).toMatchObject({ id: 'visit' });
    startTutorial('visit');
    expect(guideRun()?.started).toBe(first + 1);
    stopTutorial();
    expect(guideRun()).toBeNull();
    expect(window.sessionStorage.getItem('pp-guide')).toBeNull();
  });
});
