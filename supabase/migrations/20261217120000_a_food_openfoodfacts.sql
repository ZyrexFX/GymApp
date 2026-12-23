-- Sampel katalog Open Food Facts (ODbL) untuk produk kemasan dan bahan umum.
-- Barcode produk disimpan di source_ref. Nilai per 100 g diambil dari field
-- nutriments Open Food Facts lalu dibulatkan; nama Indonesia ditulis manual.
-- Data mentah diambil dari https://world.openfoodfacts.org/ (API publik).

insert into public.foods (
  source, source_ref, name_en, name_id,
  kcal, protein_g, carbs_g, fat_g, fiber_g,
  serving_grams, serving_label_en, serving_label_id
)
values
  (
    'openfoodfacts', '3168930003632',
    'Quaker Oats, rolled oats', 'Oat gulung Quaker',
    375, 11.00, 60.00, 8.00, 9.00,
    40, '1 serving (40 g)', '1 sajian (40 g)'
  ),
  (
    'openfoodfacts', '5201054017432',
    'Fage Total 5% Greek yogurt', 'Yogurt Greek Fage Total 5%',
    93, 9.00, 3.00, 5.00, 0,
    100, '1 serving (100 g)', '1 sajian (100 g)'
  ),
  (
    'openfoodfacts', '0037600106009',
    'Skippy peanut butter', 'Selai kacang Skippy',
    618, 26.00, 14.00, 50.00, 5.70,
    100, '100 g', '100 g'
  ),
  (
    'openfoodfacts', '0041570056189',
    'Blue Diamond Almond Breeze unsweetened almond milk',
    'Susu almond tanpa gula Blue Diamond Almond Breeze',
    10, 0.40, 0.40, 0.80, 0.40,
    240, '1 cup (240 ml)', '1 gelas (240 ml)'
  ),
  (
    'openfoodfacts', '5411188083191',
    'Alpro Original soy milk', 'Susu kedelai Alpro Original',
    42, 3.30, 2.60, 1.90, 0.60,
    100, '1 serving (100 ml)', '1 sajian (100 ml)'
  ),
  (
    'openfoodfacts', '8719881036429',
    'XXL Nutrition whey protein', 'Whey protein XXL Nutrition',
    393, 77.00, 8.10, 6.70, 0,
    30, '1 serving (30 g)', '1 sajian (30 g)'
  ),
  (
    'openfoodfacts', '5391532121710',
    'Fulfil salted caramel protein bar', 'Protein bar Fulfil Salted Caramel',
    372, 37.00, 29.00, 15.00, 4.70,
    55, '1 bar (55 g)', '1 batang (55 g)'
  ),
  (
    'openfoodfacts', '0857777004232',
    'RXBAR chocolate sea salt protein bar',
    'Protein bar RXBAR Chocolate Sea Salt',
    385, 23.10, 44.20, 15.40, 9.60,
    52, '1 bar (52 g)', '1 batang (52 g)'
  ),
  (
    'openfoodfacts', '0072250037129',
    'Nature''s Own 100% whole wheat bread', 'Roti gandum utuh Nature''s Own',
    214, 11.50, 50.00, 1.90, 7.70,
    26, '1 slice (26 g)', '1 lembar (26 g)'
  ),
  (
    'openfoodfacts', '8480000051844',
    'Hacendado long grain brown rice', 'Beras merah butir panjang Hacendado',
    350, 7.60, 72.00, 2.80, 3.30,
    100, '100 g', '100 g'
  ),
  (
    'openfoodfacts', '8076809529433',
    'Barilla whole wheat penne rigate', 'Pasta penne gandum utuh Barilla',
    347, 13.00, 64.00, 2.50, 8.00,
    85, '1 serving (85 g)', '1 sajian (85 g)'
  ),
  (
    'openfoodfacts', '6191509900671',
    'Terra Delyssa extra virgin olive oil',
    'Minyak zaitun extra virgin Terra Delyssa',
    821, 0, 0, 91.00, 0,
    15, '1 tbsp (15 ml)', '1 sdm (15 ml)'
  ),
  (
    'openfoodfacts', '3019081239657',
    'Petit Navire tuna in water', 'Tuna kaleng dalam air Petit Navire',
    119, 26.90, 0, 1.10, 0,
    93, '1 can (93 g)', '1 kaleng (93 g)'
  ),
  (
    'openfoodfacts', '4056489254676',
    'Lidl tuna fillets in sunflower oil',
    'Tuna kaleng dalam minyak bunga matahari Lidl',
    165, 21.00, 0, 9.00, 0,
    140, '1 can (140 g)', '1 kaleng (140 g)'
  ),
  (
    'openfoodfacts', '20048402',
    'Dulano cooked chicken breast', 'Dada ayam matang Dulano',
    107, 20.00, 2.00, 2.00, 0.50,
    125, '1 pack (125 g)', '1 bungkus (125 g)'
  ),
  (
    'openfoodfacts', '3302740059186',
    'Fleury Michon chicken breast slices',
    'Irisan dada ayam Fleury Michon',
    100, 21.00, 0.50, 1.60, 0,
    65, '1 serving (65 g)', '1 sajian (65 g)'
  ),
  (
    'openfoodfacts', '3229820762692',
    'Bjorg plain tofu', 'Tahu putih Bjorg',
    151, 17.00, 1.30, 8.50, 0.70,
    100, '100 g', '100 g'
  ),
  (
    'openfoodfacts', '3259011142132',
    'Soy tempeh', 'Tempe kedelai',
    179, 19.00, 0.50, 9.40, 8.10,
    100, '100 g', '100 g'
  ),
  (
    'openfoodfacts', '20994945',
    'Milbona natural cottage cheese', 'Cottage cheese Milbona',
    97, 11.50, 2.80, 4.50, 0,
    100, '1 portion (100 g)', '1 porsi (100 g)'
  ),
  (
    'openfoodfacts', '3046920029759',
    'Lindt Extra Fine dark chocolate', 'Cokelat hitam Lindt Extra Fine',
    592, 10.00, 14.00, 55.00, 11.00,
    10, '1 square (10 g)', '1 kotak (10 g)'
  ),
  (
    'openfoodfacts', '20022464',
    'Fin Carré 74% dark chocolate', 'Cokelat hitam Fin Carré 74%',
    571, 9.90, 32.00, 42.00, 12.60,
    20, '1 serving (20 g)', '1 sajian (20 g)'
  ),
  (
    'openfoodfacts', '5411188121213',
    'Alpro Greek Style plain plant yogurt',
    'Yogurt Greek nabati Alpro Plain',
    65, 5.60, 2.20, 3.30, 1.30,
    150, '1 pot (150 g)', '1 wadah (150 g)'
  ),
  (
    'openfoodfacts', '5057753181369',
    'Tesco unsweetened soy milk', 'Susu kedelai tanpa gula Tesco',
    28, 3.00, 0.70, 1.30, 0.50,
    100, '100 ml', '100 ml'
  );
