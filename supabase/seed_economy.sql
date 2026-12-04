-- Optional starter shop catalogue. Run after economy.sql. Prices are placeholders: tune them in the DM Economy tab.
-- Safe to re-run: skips items whose name already exists.
insert into shop_items (name, sponsor, rarity, mechanics, flavor, uses, diet, price, stock)
select v.* from (values
  ('Gloop Cola', 'Gloop Cola Co.', 'Common', 'Drink to regain 1d6 HP.', 'Now with 40% more glow.', 1, null, 25, null::int),
  ('Mighty Oats', 'Mighty Oats', 'Common', 'A hearty ration. Pets love it.', 'Breakfast of champions and owlbears.', 3, 'plants', 15, null),
  ('Mystery Jerky', 'Halaster''s Pantry', 'Common', 'Meat for hungry pets.', 'Do not ask what it was.', 3, 'meat', 20, null),
  ('Shiny Scrap', 'SnappyBank', 'Common', 'Metal and treasure for picky pets.', 'Collectable. Edible, if you are a rust monster.', 2, 'metal', 20, null),
  ('Arcane Crumbs', 'Zorp Industries', 'Uncommon', 'Residual magic snacks for arcane pets.', 'Zorp is not liable for sparks.', 2, 'arcane', 35, null),
  ('Zorp Insurance Policy', 'Zorp Insurance', 'Uncommon', 'Once: ignore the penalty of one failed death save, as DM allows.', 'Terms and conditions apply, mostly to you.', 1, null, 150, 4),
  ('SnappyBank Loan Voucher', 'SnappyBank', 'Uncommon', 'Once: the DM grants a favour or a 100-point advance (repay 120).', 'We are very friendly. We know where you live.', 1, null, 60, 6),
  ('9 Lives Dental Cleaning', '9 Lives Dental', 'Rare', 'Once: remove one minor lasting injury or curse.', 'Open wide. Wider.', 1, null, 200, 3)
) as v(name, sponsor, rarity, mechanics, flavor, uses, diet, price, stock)
where not exists (select 1 from shop_items s where s.name = v.name);
