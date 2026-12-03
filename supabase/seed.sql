-- Starter loot themes and Bronze/Silver pools (5e 2014 minor consumables and novelty quirks).
-- Edit freely in the DM panel afterwards.

insert into loot_themes (name) values
  ('Adventurer'),('Apparel'),('Crafter'),('Explosives'),('Survivor'),('Brawler'),
  ('Hunter'),('Trapmaster'),('Pet'),('Spicy'),('Lucky'),('Engineering');

insert into loot_pool_items (theme_id, tier, name, rarity, mechanics, flavor)
select t.id, v.tier, v.name, v.rarity, v.mechanics, v.flavor
from (values
 -- Adventurer
 ('Adventurer','bronze','Torch','Common','Sheds bright light in 20 ft and dim light 20 ft further for 1 hour. Deals 1 fire damage if used as a weapon.','Congratulations. You have been issued fire.'),
 ('Adventurer','bronze','Day of Rations','Common','Feeds one creature for one day.','Tastes like a motivational poster.'),
 ('Adventurer','bronze','50 ft of Hempen Rope','Common','50 ft of rope, 2 hit points, burst DC 17.','Not for strangling. Probably.'),
 ('Adventurer','silver','Potion of Healing','Common','Drink as an action or feed to an ally: regain 2d4+2 hit points.','Your audience demands you remain alive for the next ad break.'),
 ('Adventurer','silver','Spell Scroll (Cantrip)','Common','Cast one wizard cantrip chosen by the DM from this scroll. The scroll is consumed. Spell save DC 13.','It is a scroll. It is also a coupon.'),
 ('Adventurer','silver','Bag of Caltrops and Ball Bearings','Common','One bag of each. Caltrops cover a 5 ft square (DC 15 Dex save or 1 piercing damage and speed 0). Ball bearings: DC 10 Dex save or fall prone.','Please do not ask where the other ten thousand went.'),
 -- Apparel
 ('Apparel','bronze','Itchy Sock','Common','Wearer has disadvantage on Stealth checks until removed (action), but is immune to the cold for 1 hour.','Wool, sourced ethically from a dead sheep.'),
 ('Apparel','bronze','Novelty Hat','Common','Advantage on one Performance or Persuasion check made while wearing it. The hat vanishes after 1 hour.','Sponsors adore it. That is the only review that matters.'),
 ('Apparel','bronze','Cloak of Mild Inconvenience','Common','Once, you may reroll a failed save against being grappled. The cloak then frays to threads.','It is a cloak. It does its best.'),
 ('Apparel','silver','Boots of Slightly Quicker','Uncommon','+5 ft walking speed for 1 hour, once per day. Attunement not required.','Viewers will notice. Probably.'),
 ('Apparel','silver','Gloves of Grip','Uncommon','Advantage on Athletics checks to climb or hold on for 1 hour, once per day.','They are mostly adhesive.'),
 ('Apparel','silver','Hat of Disguise (Minor)','Uncommon','As the disguise self spell for up to 1 hour. Single use.','The hat cannot fix your voice. It was not asked to.'),
 -- Crafter
 ('Crafter','bronze','Tinkering Kit Refill','Common','Grants proficiency with one set of tools of your choice for 1 hour.','Because reading the instructions is for cowards.'),
 ('Crafter','bronze','Handful of Scrap','Common','Counts as 5 gp of raw materials for crafting.','One crawler''s trash is another crawler''s trash.'),
 ('Crafter','bronze','Pot of Glue','Common','Bonds two objects. DC 15 Strength to separate. Single use.','Sticky, in a legally distinct way.'),
 ('Crafter','silver','Oil of Sharpness (Lesser)','Uncommon','Coat a weapon: +1 to attack and damage rolls for 1 hour.','It dulls the pain of the previous tier.'),
 ('Crafter','silver','Master''s Whetstone','Uncommon','Weapon gains +1 damage on its next 5 hits.','Pre-owned. Several times.'),
 ('Crafter','silver','Repair Paste','Uncommon','Restores 2d6 hit points to a construct or repairs a broken mundane item.','Yes, you can eat it. No, it won''t help.'),
 -- Explosives
 ('Explosives','bronze','Firecracker String','Common','Make a loud noise audible 300 ft away. Creatures within 10 ft must pass a DC 10 Wis save or be startled (lose reactions until their next turn).','Subtlety is for other people.'),
 ('Explosives','bronze','Alchemist''s Fire (flask)','Common','Thrown (20/60): 1d4 fire damage per turn until doused (DC 10 Dex).','Contains 3 percent regret.'),
 ('Explosives','bronze','Smoke Pellet','Common','Creates a 10 ft radius heavily obscured area for 1 minute.','Dramatic exits sold separately.'),
 ('Explosives','silver','Flask of Acid x2','Uncommon','Two flasks. Thrown (20/60): 2d6 acid damage.','Remember, only 5 percent of them explode when thrown.'),
 ('Explosives','silver','Thunderstone','Uncommon','Thrown (20/60): 2d6 thunder damage in 5 ft radius (DC 13 Con save for half). Audible 300 ft.','Brought to you by the Fire Department of Regret.'),
 ('Explosives','silver','Bomb Sapper''s Tonic','Uncommon','Advantage on saves against explosions and on checks to disarm traps for 10 minutes.','Mostly lemon.'),
 -- Survivor
 ('Survivor','bronze','Waterskin of Clean Water','Common','Holds 4 pints; magically refills once per day.','Do not ask the water where it has been.'),
 ('Survivor','bronze','Bandages','Common','Stabilise a dying creature automatically. Single use.','Slightly used. Consider it a bonus.'),
 ('Survivor','bronze','Edible Mushroom Surprise','Common','Eat: regain 1d4 hit points. On a 1, poisoned for 1 hour.','The mushroom never specified which kind of surprise.'),
 ('Survivor','silver','Potion of Resistance (Lesser)','Uncommon','Resistance to one damage type chosen by the DM for 1 hour.','Because dying is poor television.'),
 ('Survivor','silver','Heroes'' Feast Ration','Uncommon','Eat: gain 2d6 temporary hit points and advantage on saves against poison for 1 hour.','Gloriously nutritious. Gloriously beige.'),
 ('Survivor','silver','Emergency Rations Bar','Uncommon','Eat as a bonus action: regain 2d8 hit points. Chewy.','Medically, this is food.'),
 -- Brawler
 ('Brawler','bronze','Knuckle Wraps','Common','Unarmed strikes deal 1d4 instead of 1 for 1 hour.','Rinse after use. Seriously.'),
 ('Brawler','bronze','Mouthguard','Common','Once: when you would be stunned or knocked unconscious by a critical hit, you are not.','Chewed by someone else first.'),
 ('Brawler','bronze','Energy Drink','Common','Drink as a bonus action: advantage on Strength checks and saves for 1 minute, then 1 level of exhaustion.','Contains legally mandated amounts of regret.'),
 ('Brawler','silver','Potion of Hill Giant Strength (Diluted)','Uncommon','Strength becomes 19 for 10 minutes.','Diluted for your protection. Mostly legal.'),
 ('Brawler','silver','Brass Knuckles of Smart','Uncommon','One attack with unarmed strike: +1d6 bludgeoning damage and DC 13 Con save or be stunned until the end of your next turn.','They have opinions.'),
 ('Brawler','silver','Ring of the Short Fuse','Uncommon','Once per day, reroll a missed melee attack.','Wearer is not responsible for lost teeth.'),
 -- Hunter
 ('Hunter','bronze','Quiver of Ordinary Arrows','Common','20 arrows.','They are stick-shaped and honest.'),
 ('Hunter','bronze','Hunting Trap','Common','DC 13 Dex save or 1d4 piercing damage and speed 0 until freed (DC 13 Str).','It does what it says on the tin.'),
 ('Hunter','bronze','Animal Lure','Common','Attracts a creature of the DM''s choice within 1 mile in 1d4 hours.','The audience votes on which one.'),
 ('Hunter','silver','Potion of Animal Friendship','Uncommon','Cast animal friendship (DC 13) on one beast for 24 hours.','Terms and conditions apply to the beast.'),
 ('Hunter','silver','Arrows of Slaying (Lesser)','Uncommon','3 arrows. Against one chosen creature type, +1d6 damage and auto-crit on a natural 19-20.','The fine print says "lesser".'),
 ('Hunter','silver','Hunter''s Mark Scroll','Uncommon','Cast hunter''s mark (1st level) once. Concentration applies.','Marked. Tracked. Monetised.'),
 -- Trapmaster
 ('Trapmaster','bronze','Tripwire Kit','Common','Set a tripwire: DC 12 Perception to notice, DC 12 Dex save or fall prone.','Fashionable in the right ankle-height circles.'),
 ('Trapmaster','bronze','Pit Spikes','Common','Fits a 5 ft trap: 1d6 piercing damage on a failed DC 12 Dex save.','You dig. We bill.'),
 ('Trapmaster','bronze','Noisemaker Can','Common','Rattles when disturbed; alerts a 60 ft area.','The can is somehow still screaming.'),
 ('Trapmaster','silver','Net Launcher Charge','Uncommon','Launch a net (30/60 ft): Large or smaller creature restrained, DC 13 Str to escape.','Now with extra knots.'),
 ('Trapmaster','silver','Poison Dart Pack','Uncommon','5 darts, each coated: +1d4 poison damage; DC 12 Con save or poisoned 1 minute.','The poison is optional. The audience is not.'),
 ('Trapmaster','silver','Master''s Trap Kit','Uncommon','Set a trap in 1 minute: 2d6 damage of a type you choose, DC 13 Dex save for half.','Reusable, sometimes by the intended victim.'),
 -- Pet
 ('Pet','bronze','Bag of Treats','Common','Advantage on one Animal Handling check against a beast, then bag is empty.','Ethically sourced treats from unethical sources.'),
 ('Pet','bronze','Pet Rock','Common','It is a rock. It does nothing. It is your friend.','Does your emotional support rock have a name?'),
 ('Pet','bronze','Squeaky Toy','Common','Distracts a beast within 30 ft for one round (DC 10 Wis save).','Makes a noise no one asked for.'),
 ('Pet','silver','Pet Collar of Minor Loyalty','Uncommon','Bonded beast gains advantage on saves against being frightened for 1 hour.','Cannot decide whether it is a collar or a leash.'),
 ('Pet','silver','Familiar Biscuit','Uncommon','A familiar or pet regains full hit points.','Single biscuit. Whole dog.'),
 ('Pet','silver','Beastmaster''s Whistle','Uncommon','Summons a bonded beast within 1 mile to you in 1d4 minutes.','It will come. It will not hurry.'),
 -- Spicy
 ('Spicy','bronze','Hot Sauce Packet','Common','Drink: resistance to cold damage for 10 minutes; Con DC 10 or vomit.','Your mouth was never the problem.'),
 ('Spicy','bronze','Flaming Pepper','Common','Eat: breath weapon 10 ft cone, 1d6 fire damage (DC 11 Dex half). Single use.','Seasoned with hubris.'),
 ('Spicy','bronze','Cooling Cream','Common','Cures a burning condition and soothes 1d4 fire damage.','Smells like regret and mint.'),
 ('Spicy','silver','Dragon Pepper','Uncommon','Eat: breath weapon 15 ft cone, 3d6 fire (DC 13 Dex half). Single use.','Feel the burn. Please sign the waiver.'),
 ('Spicy','silver','Potion of Fire Resistance (Mild)','Uncommon','Resistance to fire damage for 10 minutes.','Mild, as in not available in extra hot.'),
 ('Spicy','silver','Scorching Ray Scroll','Uncommon','Cast scorching ray (2nd level) once.','Customer service is currently on fire.'),
 -- Lucky
 ('Lucky','bronze','Lucky Coin','Common','Once, reroll a d20 and take either result.','Heads, the audience wins. Tails, also.'),
 ('Lucky','bronze','Four-Leaf Clover','Common','Add +1 to a single saving throw within the next hour.','Picked off a very unlucky patch.'),
 ('Lucky','bronze','Rabbit''s Foot','Common','Advantage on one Stealth check.','Worked out slightly worse for the rabbit.'),
 ('Lucky','silver','Dice of Fortune','Uncommon','Once per day, add +1d4 to any single roll.','Loaded. Don''t tell the other crawlers.'),
 ('Lucky','silver','Potion of Luck (Lesser)','Uncommon','Gain one Inspiration point for 8 hours.','Bottled. Doubtfully ethically.'),
 ('Lucky','silver','Lucky Charm Bracelet','Uncommon','Once per day, reroll a failed saving throw.','Warranty void if you are unlucky.'),
 -- Engineering
 ('Engineering','bronze','Thieves'' Pick','Common','Advantage on one lockpicking check.','Reusable until it isn''t.'),
 ('Engineering','bronze','Crowbar','Common','Advantage on Strength checks where leverage can be applied.','Gordon Freeman not included.'),
 ('Engineering','bronze','Duct Tape Roll','Common','Repairs a minor tear or snap in an item. 10 uses.','Will hold anything. Even grudges.'),
 ('Engineering','silver','Clockwork Gizmo','Uncommon','A 1 minute clockwork distraction: creatures within 20 ft must succeed a DC 12 Wis save or spend their action staring at it.','Won''t tick, but it will tock.'),
 ('Engineering','silver','Grappling Hook Launcher','Uncommon','Launch a grapple 60 ft; attached to rope. Climb at normal speed.','Please do not aim at viewers.'),
 ('Engineering','silver','Portable Ram','Uncommon','Advantage on Strength checks to break down a door. Single use.','Not as glamorous as it sounds.')
) as v(theme, tier, name, rarity, mechanics, flavor)
join loot_themes t on t.name = v.theme;
