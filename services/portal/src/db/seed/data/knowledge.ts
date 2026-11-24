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
      body: `Dry your dog's ears after every swim or bath. Water left in the ear canal softens the skin, and that moisture lets yeast and bacteria grow. Dogs with floppy ears or hairy ear canals hold more of it, so they get ear infection more often.

Wipe the ear flap and the opening of the canal with a soft cloth or a cotton pad. Don't put cotton buds into the canal: they push wax deeper and can damage the eardrum. If the vet gave you an ear cleaner, use it as often as they said and no more, because cleaning too often irritates the skin.

A healthy ear is pale pink inside, has a little light-coloured wax and doesn't smell. Book an appointment if your dog shakes its head, scratches at one ear or tilts its head, or if the ear is red, smells or has dark discharge, and it hasn't settled in a day or two.

At the clinic the vet looks down the canal with an otoscope and often takes a swab to see whether yeast, bacteria or mites are the cause. Come back for the follow-up check: an ear can look fine outside and still be infected inside.`,
    },
    {
      id: id('rabbitDental'),
      clinicId: clinic('southTails'),
      title: 'Rabbit dental health basics',
      species: ['rabbit'],
      published: true,
      body: `A rabbit's teeth grow all its life, the front ones about 2 mm a week, and only chewing keeps them the right length. Most problems start in the cheek teeth at the back, where you can't see them.

Give a pile of grass hay at least the size of the rabbit every day. Rabbits grind hay from side to side, and that chewing wears the cheek teeth down evenly. Pellets and treats need much less chewing, so keep them to a measured amount.

Signs of a sore mouth:

- picking at food or dropping half-chewed pieces
- drooling or a wet chin
- fewer and smaller droppings
- weight loss or a scruffy coat

Seeing the back teeth properly needs the vet, and sometimes a short sedation. Sharp points on the cheek teeth can be burred down. Book a dental check once a year, or more often if your rabbit has had dental problems before.`,
    },
    {
      id: id('coreVaccines'),
      clinicId: null,
      title: 'Core vaccination schedules for dogs and cats',
      species: ['dog', 'cat'],
      published: true,
      body: `Core vaccines are the ones every dog and cat should have, whatever its lifestyle. For dogs they cover distemper, parvovirus and infectious hepatitis, and in most of Europe leptospirosis too. For cats they cover panleukopenia and the two cat flu viruses, herpesvirus and calicivirus. Rabies is added wherever the law requires it or your pet travels. Other vaccines, such as kennel cough or feline leukaemia, depend on how your pet lives: boarding, travel, time outdoors.

Puppies and kittens get their first dose at about 8 weeks, then one every 3 to 4 weeks until they are at least 16 weeks old. The antibodies they got from their mother block the vaccine for a different length of time in each animal, which is why one dose isn't enough. Keep them away from unknown animals until the course is finished. A booster follows at 6 to 12 months.

After that, leptospirosis is boosted every year and cat flu often is too; most of the others are given every three years. The vet records the due date of each vaccine, and the portal sends a reminder before a booster is due.

A day of tiredness or a small tender lump where the injection went in is normal. Facial swelling, vomiting or trouble breathing after a vaccine is rare: call the clinic straight away, and tell the vet before the next dose.`,
    },
    {
      id: id('toxicFoods'),
      clinicId: null,
      title: 'Foods and plants that are poisonous to pets',
      species: ['dog', 'cat'],
      published: true,
      body: `These foods, plants and household products can poison dogs and cats, some in very small amounts:

- Grapes, raisins, sultanas and currants cause kidney failure in dogs. There is no known safe amount.
- Chocolate, worst in dark chocolate and cocoa powder, causes vomiting, a racing heart, tremors and seizures.
- Onions, garlic, leeks and chives damage red blood cells in dogs and cats, whether raw, cooked or powdered.
- Xylitol (birch sugar), found in sugar-free gum, sweets and some peanut butters, makes a dog's blood sugar drop within an hour and can damage the liver.
- Lilies and daylilies are the main danger for cats: every part, including the pollen and the water in the vase, can cause kidney failure.
- Human painkillers such as ibuprofen and paracetamol, rat and slug bait, antifreeze and cannabis edibles. Paracetamol is especially dangerous for cats.

If your pet may have eaten any of these, call the clinic straight away, even if it seems well. Many poisons show no signs for hours, and treatment works best before they appear. Note what was eaten, how much and when, and bring the packet. Don't make your pet vomit at home unless the vet tells you to: some things do more damage coming back up.`,
    },
    {
      id: id('vomiting'),
      clinicId: null,
      title: 'Vomiting and diarrhoea: when to call the vet',
      species: ['dog', 'cat'],
      published: true,
      body: `One bout of vomiting or one loose stool in a pet that is otherwise bright and hungry often settles within a day. Watch your pet between episodes. If it is quiet, hiding or won't eat, call us.

Call the clinic the same day if:

- vomiting happens more than two or three times in a day
- there is blood in the vomit or stool
- your pet can't keep water down
- the belly looks swollen or tight
- your pet is very young, old or already ill

A large dog that retches without bringing anything up and has a swollen belly needs a vet immediately, because the stomach may have twisted. The same goes for vomiting after eating something poisonous, or a toy or bone that could block the gut.

For a mild upset, keep fresh water available and hold food back for a few hours. Then give small meals of plain cooked chicken and rice several times a day, and mix the usual food back in over a day or two. Don't give human anti-diarrhoea or anti-sickness medicines. Book an appointment if your pet isn't clearly better within a day.`,
    },
    {
      id: id('parasites'),
      clinicId: null,
      title: 'Fleas, ticks and worms: year-round prevention',
      species: ['dog', 'cat'],
      published: true,
      body: `Fleas, ticks and intestinal worms affect dogs and cats all year, because central heating keeps fleas breeding through the winter. Only a small part of a flea population lives on the pet: the eggs, larvae and pupae are in carpets and bedding. Ticks wait in long grass and can pass on Lyme disease and other infections. Worms come from soil, prey, fleas and other animals, and some, such as roundworms, can infect people, especially children.

Spot-ons, tablets and collars each cover a different mix of fleas, ticks and worms and last for different lengths of time. The vet can pick one for your pet's species, weight and habits. Never use a dog flea product on a cat: many contain permethrin, which is deadly to cats.

After walks in the countryside, run your hands over your dog and check the ears, armpits and between the toes. Take ticks off with a tick hook, twisting gently without squeezing the body, and don't burn them or cover them in oil. Treat every pet in the house at the same time, and wash bedding and vacuum often.`,
    },
    {
      id: id('dogWeight'),
      clinicId: null,
      title: 'Keeping your dog at a healthy weight',
      species: ['dog'],
      published: true,
      body: `Overweight dogs get arthritis, diabetes and breathing problems more often and live shorter lives. In a long-term study of Labradors, the dogs kept lean lived about two years longer than their littermates. Weight goes on slowly: half a kilo a month is six kilos by the end of the year.

You should feel your dog's ribs easily under a thin layer of fat, see a waist from above and a tuck behind the ribs from the side. If you have to press to find the ribs, your dog is carrying too much. Weigh your dog once a month and write it down.

To bring the weight down, weigh each meal on kitchen scales and count treats and table scraps as part of the day's food. Use some of the daily kibble as training rewards, or swap treats for carrot or green beans. Aim to lose 1 to 2% of body weight a week. The vet can set a target weight and a daily food amount, and weigh your dog every few weeks.`,
    },
    {
      id: id('dogExercise'),
      clinicId: null,
      title: 'How much exercise does your dog need',
      species: ['dog'],
      published: true,
      body: `Most adult dogs need one to two hours of activity a day, split into at least two sessions. Collies, spaniels, Labradors and other working breeds often need more. Many small and flat-faced breeds need less and overheat easily. Dogs that get enough exercise are usually calmer at home, and it keeps weight and joints in shape.

Sniffing, fetch, tricks and food puzzles count as exercise too. Puppies do better with several short play sessions than with long runs; avoid long runs and repeated jumping until the vet says growth has finished. Older dogs often manage shorter, more frequent walks on soft ground better.

Stop and rest if your dog lags behind, pants heavily without settling, or limps. In hot weather walk early or late, take water and keep off hot pavement. Call the clinic if your dog suddenly tires much faster than usual, coughs during exercise or collapses.`,
    },
    {
      id: id('catUrinary'),
      clinicId: null,
      title: 'Urinary problems in cats',
      species: ['cat'],
      published: true,
      body: `A male cat that strains in the litter tray and passes little or no urine needs a vet the same day, within hours if you can. The male urethra is narrow and can be blocked by crystals or inflammation, and a blocked cat can become critically ill within a day.

Other signs of a urinary problem are going to the tray often and passing only a little, crying while passing urine, blood in the urine, licking the genital area, and urinating outside the tray. Stress, a dry diet, being overweight and too little activity all make urinary problems more likely.

To lower the risk, help your cat drink more. Feed wet food, put several water bowls away from the food bowl, and try a water fountain if your cat likes running water. Keep one more litter tray than you have cats, clean them often and put them in quiet places. Hiding places, high perches and a predictable routine reduce stress. If the vet prescribed a urinary diet, feed it on its own: other food mixed in stops it working.`,
    },
    {
      id: id('afterSurgery'),
      clinicId: null,
      title: 'Caring for your pet after surgery',
      species: null,
      published: true,
      body: `Most pets go home on the day of their operation, still sleepy from the anaesthetic. Offer a small meal and water that evening and keep your pet warm and quiet. The usual appetite comes back the next day. Some pets whine or seem confused the first evening; this normally passes overnight.

Check the wound twice a day. A little redness and swelling along the edges is normal in the first days. Call the clinic if the wound gapes, bleeds, oozes pus or smells, if the swelling grows, or if your pet stops eating, vomits repeatedly or seems in pain.

Keep the cone or body suit on so your pet can't lick or chew the wound. One night of licking can open the stitches and infect the wound.

Limit exercise to short lead walks for toilet breaks until the vet says otherwise, usually ten to fourteen days, and stop jumping on furniture and climbing stairs where you can. Don't bathe your pet or let the wound get wet until the stitches are out. Give any medicine exactly as prescribed, and bring your pet back for the wound check even if everything looks fine.`,
    },
    {
      id: id('rabbitGutStasis'),
      clinicId: null,
      title: 'Gut stasis in rabbits',
      species: ['rabbit'],
      published: true,
      body: `Gut stasis is when a rabbit's gut slows down or stops. A rabbit that has eaten nothing and passed no droppings for 12 hours needs a vet the same day. Most rabbits treated early recover; left for a day or two, stasis can kill.

It usually follows something else: dental pain, stress, too little hay, dehydration, or another illness that stops the rabbit eating. Watch for a rabbit that eats less or nothing, passes fewer, smaller or no droppings, sits hunched, presses its belly to the floor or grinds its teeth.

Unlimited grass hay should make up most of what your rabbit eats, with a handful of leafy greens and a measured amount of pellets. Give water in a bowl as well as a bottle, and room to move every day. Plenty of large, round droppings every day means the gut is working.`,
    },
  ];
}
