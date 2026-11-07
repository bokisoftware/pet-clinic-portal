import type { NewKnowledgeArticle } from '../../schema/knowledge.js';
import { must, type Manifest } from '../manifest.js';

export function knowledgeRows(manifest: Manifest): NewKnowledgeArticle[] {
  const id = (key: string) => must(manifest.knowledgeArticles, key, 'knowledgeArticles');
  const clinic = (key: string) => must(manifest.clinics, key, 'clinics').id;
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
    {
      id: id('toxicFoods'),
      clinicId: null,
      title: 'Foods and plants that are poisonous to pets',
      species: ['dog', 'cat'],
      published: true,
      body: `Some everyday foods are dangerous to dogs and cats even in small amounts. Grapes and raisins can cause sudden kidney failure in dogs, and there is no safe dose. Chocolate, especially dark chocolate and cocoa powder, contains theobromine, which causes vomiting, a racing heart and seizures. Onions, garlic, leeks and chives damage red blood cells in both dogs and cats, whether raw, cooked or powdered. Xylitol, a sweetener in sugar-free gum, sweets and some peanut butters, makes a dog's blood sugar crash within minutes and can damage the liver.

Cats are most at risk from lilies. Every part of the plant, including the pollen and the water in the vase, can cause kidney failure in a cat that licks or chews it. Other common household hazards are human painkillers such as ibuprofen and paracetamol, rat and slug bait, antifreeze, and cannabis edibles. Keep medicines in closed cupboards and never give a pet a human medicine unless your vet tells you to.

If you think your pet has eaten something poisonous, call the clinic straight away, even if your pet seems fine. Many poisons cause no signs for hours, and treatment works best before they do. Note what was eaten, roughly how much and when, and bring the packaging if you have it. Do not try to make your pet vomit at home unless the vet tells you to, because some substances do more harm coming back up.`,
    },
    {
      id: id('vomiting'),
      clinicId: null,
      title: 'Vomiting and diarrhoea: when to call the vet',
      species: ['dog', 'cat'],
      published: true,
      body: `A single episode of vomiting or a loose stool in an otherwise bright, hungry pet is common and often settles on its own. Dogs in particular eat things they should not, and their stomach empties it out. What matters is how your pet seems in between: alert, drinking and interested in food is reassuring; quiet, hiding or refusing food is not.

Call the clinic the same day if vomiting happens more than two or three times in a day, if there is blood in the vomit or stool, if your pet cannot keep water down, if the belly looks swollen or tight, or if your pet is very young, old or has an existing illness. Repeated unproductive retching in a large dog with a swollen belly is an emergency, because the stomach may have twisted. So is vomiting after eating something poisonous or a toy that could block the gut.

For a mild upset, take food away for a few hours but keep fresh water available, then offer small amounts of a bland meal such as plain cooked chicken and rice several times a day before returning gradually to the normal food. Do not give human anti-diarrhoea or anti-sickness medicines. If things are not clearly improving within a day, or your pet gets quieter rather than brighter, book a visit.`,
    },
    {
      id: id('parasites'),
      clinicId: null,
      title: 'Fleas, ticks and worms: year-round prevention',
      species: ['dog', 'cat'],
      published: true,
      body: `Fleas, ticks and intestinal worms are the most common parasites of dogs and cats, and they are a year-round problem in heated homes. Fleas lay eggs in carpets and bedding, so by the time you see one on your pet there are usually many more in the house. Ticks wait in long grass and can pass on infections such as Lyme disease. Worms are picked up from soil, prey, fleas and other animals, and some can also infect people, especially children.

Prevention is far easier than treating an infestation. Your vet can recommend a product that suits your pet's lifestyle: spot-on treatments, tablets and collars cover different combinations of fleas, ticks and worms, and they last for different lengths of time. Use products made for the right species and weight. Some dog flea treatments contain permethrin, which is deadly to cats, so never use a dog product on a cat.

After walks in the countryside, run your hands over your dog's body and check the ears, armpits and between the toes for ticks. Remove a tick with a tick hook by twisting gently, without squeezing the body, and do not burn it or cover it in oil. Wash bedding regularly, vacuum often, and treat every pet in the household at the same time, because an untreated animal keeps the cycle going.`,
    },
    {
      id: id('dogWeight'),
      clinicId: null,
      title: 'Keeping your dog at a healthy weight',
      species: ['dog'],
      published: true,
      body: `Extra weight is one of the most common and most preventable problems in dogs. Even a few kilos shortens life expectancy and makes arthritis, diabetes and breathing problems more likely. Weight usually creeps on slowly, so a dog that gains half a kilo a month can be noticeably overweight within a year without anyone noticing a change from day to day.

You should be able to feel your dog's ribs easily under a thin layer of fat, see a waist when you look from above, and see the belly tuck up when you look from the side. If you have to press to find the ribs, your dog is carrying too much. Weigh your dog every month, at the clinic or at home, and write the number down, because the trend tells you more than any single reading.

To bring weight down, measure every meal with scales or a measuring cup rather than filling the bowl by eye, and count treats and table scraps as part of the daily food, not on top of it. Swap some treats for pieces of carrot or green beans, and use part of the daily kibble as training rewards. Aim for a steady loss of about one to two percent of body weight a week. Your vet can work out a target weight and a daily food amount and check progress with you every few weeks.`,
    },
    {
      id: id('dogExercise'),
      clinicId: null,
      title: 'How much exercise does your dog need',
      species: ['dog'],
      published: true,
      body: `Most adult dogs need at least one to two hours of activity a day, split into two or more sessions, but the right amount depends on breed, age and health. Working and sporting breeds such as Labradors, collies and spaniels need more, while many small and flat-faced breeds are happy with less and struggle in the heat. A tired dog is usually a calmer dog, and regular exercise helps keep weight and joints in good shape.

Exercise is more than distance. Sniffing on a walk, playing fetch, learning a new trick and food puzzles all use energy and keep the mind busy. Puppies should have several short play sessions rather than long runs, because their joints are still developing; avoid long runs and repeated jumping until your vet says the skeleton has finished growing. Older dogs often do better with shorter, more frequent walks on soft ground.

Watch for signs that your dog has done too much: lagging behind, heavy panting that does not settle with rest, limping, or stiffness the next morning. In hot weather walk early or late, carry water, and keep off hot pavement. If your dog suddenly tires much faster than usual, coughs during exercise or collapses, stop and call the clinic.`,
    },
    {
      id: id('catUrinary'),
      clinicId: null,
      title: 'Urinary problems in cats',
      species: ['cat'],
      published: true,
      body: `Cats often hide illness, and the litter tray is one of the best places to spot it. Signs of a urinary problem include going to the tray often and producing only a little, straining, crying while passing urine, blood in the urine, licking the genital area, and urinating outside the tray. Stress, a diet low in moisture, being overweight and too little activity all make urinary problems more likely.

A male cat that strains in the tray and passes little or no urine is an emergency. The urethra of a male cat is narrow and can become completely blocked by crystals or inflammation. A blocked cat can become dangerously ill within a day, so call the clinic immediately rather than waiting to see if it passes.

You can lower the risk by helping your cat drink more: offer wet food, place several water bowls away from the food bowl, and try a water fountain if your cat likes running water. Keep litter trays clean, provide one more tray than the number of cats, and put them in quiet places. Reduce stress where you can with hiding places, high perches and a predictable routine. If your vet has prescribed a urinary diet, feed it on its own, because mixing in other foods undoes its effect.`,
    },
    {
      id: id('afterSurgery'),
      clinicId: null,
      title: 'Caring for your pet after surgery',
      species: null,
      published: true,
      body: `Most pets go home on the day of their operation, still a little sleepy from the anaesthetic. Offer a small meal and water that evening, keep your pet warm and quiet, and expect the full appetite to return the next day. Some pets whine or seem disorientated for the first evening; this usually passes overnight.

Check the wound twice a day. A little redness and swelling along the edges is normal in the first days. Call the clinic if the wound is gaping, bleeding, oozing pus or smells unpleasant, if the swelling grows, or if your pet stops eating, vomits repeatedly or seems in pain. Stop your pet licking or chewing the wound by using the cone or body suit the clinic provided, because a single night of licking can open stitches and cause infection.

Keep exercise to short lead walks for toilet breaks until the vet says otherwise, usually for ten to fourteen days, and stop jumping on furniture and climbing stairs where you can. Do not bathe your pet or let the wound get wet until the stitches are out. Give any prescribed medicine exactly as instructed, and bring your pet back for the wound check even if everything looks fine.`,
    },
    {
      id: id('rabbitGutStasis'),
      clinicId: null,
      title: 'Gut stasis in rabbits',
      species: ['rabbit'],
      published: true,
      body: `A rabbit's gut needs to keep moving all the time. Gut stasis is when it slows down or stops, and it is one of the most common emergencies in pet rabbits. It is often triggered by something else: dental pain, stress, a diet too low in hay, dehydration, or another illness that stops the rabbit eating.

Warning signs are a rabbit that eats less or stops eating, produces fewer, smaller or no droppings, sits hunched and still, presses its belly to the floor, or grinds its teeth. A rabbit that has not eaten or passed droppings for twelve hours needs to see a vet the same day. Rabbits go downhill quickly once the gut stops, and early treatment makes a large difference.

Prevention is mostly about diet and routine. Unlimited grass hay should be available at all times and make up most of what your rabbit eats, with a small portion of leafy greens and only a measured amount of pellets. Make sure fresh water is always available, ideally in a bowl as well as a bottle, and give your rabbit space to exercise every day. Keep an eye on the droppings: plenty of large, round droppings every day is the best sign that the gut is working.`,
    },
  ];
}
