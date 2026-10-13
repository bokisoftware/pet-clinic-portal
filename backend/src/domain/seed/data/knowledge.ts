import type { NewKnowledgeArticle } from '../../schema/knowledge.js'
import { must, type Manifest } from '../manifest.js'

// Section 16.4 knowledge articles: general care information, no dosages or drug names.

export function knowledgeRows(m: Manifest): NewKnowledgeArticle[] {
  const id = (key: string) => must(m.knowledgeArticles, key, 'knowledgeArticles')
  const clinic = (key: string) => must(m.clinics, key, 'clinics').id
  return [
    {
      id: id('dogEars'),
      clinicId: clinic('northPaws'),
      title: "Caring for your dog's ears",
      species: ['dog'],
      published: true,
      body: `Healthy dog ears are pale pink inside, smell neutral and have a little light-coloured wax. Floppy-eared breeds and dogs that love water hold moisture in the ear canal, which makes irritation and infection more likely. A quick look once a week, when you are already cuddling or brushing, is enough to catch most problems early.

Signs that something is wrong include head shaking, scratching at one ear, a strong or sour smell, dark discharge, redness, or a dog that flinches when the ear is touched. Any of these for more than a day or two deserves a visit. Ear problems rarely clear up on their own, and the longer the canal stays inflamed the longer it takes to settle.

Drying the ears after a swim or a bath is the single most useful habit. Gently wipe the visible part of the ear flap and the entrance of the canal with a soft cloth. Do not push anything into the canal: cotton buds compact wax and can damage the ear drum. If your vet has recommended a cleaning routine, follow the frequency they gave you rather than cleaning more often, because over-cleaning irritates the skin.

At the clinic the vet looks deep into the canal with an otoscope and may take a small sample to see whether yeast, bacteria or mites are involved. Treatment depends on what is found, and the vet will show you how to apply anything prescribed. A follow-up check after treatment confirms the canal has healed, which matters because infections that look better on the outside can linger deeper down.`,
    },
    {
      id: id('rabbitDental'),
      clinicId: clinic('southTails'),
      title: 'Rabbit dental health basics',
      species: ['rabbit'],
      published: true,
      body: `A rabbit's teeth grow throughout its life, and they are worn down by chewing. The front teeth are easy to see, but the cheek teeth at the back do most of the grinding and cause most of the trouble. Dental disease is one of the most common reasons rabbits visit the vet, and diet is the biggest factor you control.

Hay should make up the bulk of what a rabbit eats every day: a pile at least the size of the rabbit. Long-strand grass hay keeps the cheek teeth grinding side to side, which is exactly the motion that wears them evenly. Pellets and treats are chewed with an up-and-down motion and do not provide the same wear, so keep them small and measured.

Watch for a rabbit that picks at food, drops half-chewed pieces, drools, has a wet chin, or produces fewer and smaller droppings. Weight loss and a rough coat can also point to a sore mouth. Rabbits hide pain well, so a change in eating habits is often the first and only sign.

Because so much of the mouth is hidden, a proper dental check needs a vet and often a brief look under sedation. Overgrown or sharp edges on the cheek teeth can be smoothed, and the vet will talk through diet changes to slow the problem returning. Regular check-ups catch early changes before they affect eating.`,
    },
    {
      id: id('coreVaccines'),
      clinicId: null,
      title: 'Core vaccination schedules for dogs and cats',
      species: ['dog', 'cat'],
      published: true,
      body: `Core vaccines protect against the diseases that are widespread, severe or dangerous to people, and every dog and cat should receive them regardless of lifestyle. Non-core vaccines are chosen with your vet based on where you live, whether your pet travels or boards, and how much time it spends outdoors.

Puppies and kittens receive a series of doses a few weeks apart, because the protection they got from their mother fades at a different time in each animal. The series finishes once the young animal is old enough for its immune system to respond fully. Until the series is complete, limit contact with unknown animals.

After the initial series, boosters keep protection topped up. How often depends on the vaccine and the product used, and your vet records the next due date for each one. The portal sends a reminder when a booster is coming up, and the vet reviews the plan at every annual check so it still fits your pet's life.

Mild tiredness or a small tender spot where the injection was given can occur for a day. Anything more, such as facial swelling, vomiting or difficulty breathing, is unusual and needs prompt attention. Tell the vet about any reaction so the plan can be adjusted next time.`,
    },
  ]
}
