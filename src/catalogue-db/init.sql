CREATE DATABASE IF NOT EXISTS socksdb;
USE socksdb;

CREATE USER IF NOT EXISTS 'catalogue_user'@'%' IDENTIFIED WITH mysql_native_password BY 'default_password';
GRANT ALL PRIVILEGES ON socksdb.* TO 'catalogue_user'@'%';
FLUSH PRIVILEGES;

CREATE TABLE IF NOT EXISTS sock (
  sock_id varchar(40) NOT NULL,
  name varchar(100) DEFAULT NULL,
  description varchar(500) DEFAULT NULL,
  price float DEFAULT NULL,
  count int DEFAULT NULL,
  image_url_1 varchar(200) DEFAULT NULL,
  image_url_2 varchar(200) DEFAULT NULL,
  PRIMARY KEY (sock_id)
);

CREATE TABLE IF NOT EXISTS tag (
  tag_id MEDIUMINT NOT NULL AUTO_INCREMENT,
  name varchar(40) DEFAULT NULL,
  PRIMARY KEY (tag_id)
);

CREATE TABLE IF NOT EXISTS sock_tag (
  sock_id varchar(40) DEFAULT NULL,
  tag_id MEDIUMINT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS image (
  image_id varchar(200) NOT NULL,
  data LONGBLOB NOT NULL,
  content_type varchar(50) DEFAULT 'image/png',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (image_id)
);

-- eBee Shop Products
INSERT INTO sock (sock_id, name, description, price, count, image_url_1, image_url_2) VALUES
  ('ebee-001', 'Hexagonal Honey Jar', 'Tiny hexagonal honey jar with a cork stopper and hexagonal label featuring the eBee logo. Golden liquid inside, miniature bee-sized jar.', 14.99, 150, 'product_1.png', 'product_1_lifestyle.png'),
  ('ebee-002', 'Aviator Goggles', 'Bee-sized aviator goggles with amber-tinted lenses and adjustable elastic strap. Sleek and sporty with a small eBee logo tag.', 19.99, 120, 'product_2.png', 'product_2_lifestyle.png'),
  ('ebee-003', 'Explorer Backpack', 'Miniature bee backpack in bright orange with tiny buckles and an eBee logo patch on the front pocket. Designed to strap between wings.', 24.99, 85, 'product_3.png', 'product_3_lifestyle.png'),
  ('ebee-004', 'Pollen Baskets Set', 'Set of pollen collecting baskets in three sizes (small/medium/large), woven from golden fiber. Stackable with eBee logo labels.', 29.99, 60, 'product_4.png', 'product_4_lifestyle.png'),
  ('ebee-006', 'Knitted Scarf', 'Cozy knitted scarf in purple and gold stripes with a woven label showing the eBee logo. Perfect for cold mornings on a flower petal.', 22.99, 90, 'product_6.png', 'product_6_lifestyle.png'),
  ('ebee-007', 'Hexagonal Mug', 'Hexagonal ceramic mug with yellow rim and handle, white body with the eBee logo on one side and kubectl get honey on the other. Bee-sized.', 18.99, 115, 'product_7.png', 'product_7_lifestyle.png'),
  ('ebee-008', 'Engineer Tool Belt', 'Miniature tool belt with tiny wrenches, a soldering iron, and a multimeter. Sized for a bee engineer with eBee logo brand patch.', 34.99, 45, 'product_8.png', 'product_8_lifestyle.png'),
  ('ebee-009', 'Silk Hammock', 'Bee-sized hammock made of fine silk threads, attachable between two flower stems. Comes with a tiny light blue pillow with eBee logo.', 27.99, 70, 'product_9.png', 'product_9_lifestyle.png'),
  ('ebee-010', 'Propolis Sunscreen', 'Propolis-based sunscreen in a tiny squeeze bottle with flower cap. eBee logo on the label. Essential for sunny foraging days.', 12.99, 200, 'product_10.png', 'product_10_lifestyle.png'),
  ('ebee-011', 'Honeycomb Yoga Mat', 'Bee-sized yoga mat with honeycomb texture pattern in golden yellow. Comes with a carrying strap and eBee logo tag.', 16.99, 100, 'product_11.png', 'product_11_lifestyle.png'),
  ('ebee-012', 'Petal Sleeping Bag', 'Miniature sleeping bag shaped like a flower petal in soft pink and purple fabric. Tiny zipper with eBee logo label.', 32.99, 55, 'product_12.png', 'product_12_lifestyle.png'),
  ('ebee-013', 'Hex Notebooks Set', 'Set of three bee-sized notebooks with hexagonal covers in yellow, orange, and black. Spiral-bound with eBee logo on each.', 11.99, 180, 'product_13.png', 'product_13_lifestyle.png'),
  ('ebee-014', 'Hex Keyboard', 'Bee-sized mechanical keyboard with hexagonal keycaps in yellow and black. USB-C cable with eBee logo on the space bar keycap.', 44.99, 40, 'product_14.png', 'product_14_lifestyle.png'),
  ('ebee-015', 'Transparent Raincoat', 'Tiny bee raincoat in transparent yellow with hood and snap buttons. Waterproof and wing-compatible with eBee logo chest patch.', 19.99, 130, 'product_15.png', 'product_15_lifestyle.png'),
  ('ebee-016', 'Steel Water Bottle', 'Miniature water bottle in brushed steel with hexagonal cap and carabiner clip. eBee logo on the front.', 15.99, 160, 'product_16.png', 'product_16_lifestyle.png'),
  ('ebee-017', 'Honeycomb Skateboard', 'Bee-sized skateboard with honeycomb grip tape and yellow wheels. Underside features the eBee logo.', 21.99, 75, 'product_17.png', 'product_17_lifestyle.png'),
  ('ebee-018', 'Hex Succulent Pot', 'Tiny potted succulent in a hexagonal yellow ceramic pot with the eBee logo. Miniature bee-scale desk plant.', 13.99, 140, 'product_18.png', 'product_18_lifestyle.png'),
  ('ebee-019', 'Camping Lantern', 'Bee-sized camping lantern shaped like a honeycomb cell with warm yellow LED glow. eBee logo on the base.', 17.99, 95, 'product_19.png', 'product_19_lifestyle.png'),
  ('ebee-020', 'Striped Umbrella', 'Miniature bee umbrella with yellow and black striped canopy and curved wooden handle. Compact folding design with eBee logo strap tag.', 16.99, 110, 'product_20.png', 'product_20_lifestyle.png');

INSERT INTO tag (tag_id, name) VALUES
  (1, 'food'), (2, 'accessories'), (3, 'apparel'), (4, 'outdoor'),
  (5, 'home'), (6, 'tech'), (7, 'stationery'), (8, 'sport'),
  (9, 'ebpf'), (10, 'tools');

INSERT INTO sock_tag (sock_id, tag_id) VALUES
  ('ebee-001', 1), ('ebee-001', 5),
  ('ebee-002', 2), ('ebee-002', 4),
  ('ebee-003', 2), ('ebee-003', 4),
  ('ebee-004', 10), ('ebee-004', 4),
  ('ebee-006', 3), ('ebee-006', 9),
  ('ebee-007', 5), ('ebee-007', 9),
  ('ebee-008', 10), ('ebee-008', 6),
  ('ebee-009', 5), ('ebee-009', 4),
  ('ebee-010', 2), ('ebee-010', 4),
  ('ebee-011', 8), ('ebee-011', 5),
  ('ebee-012', 4), ('ebee-012', 5),
  ('ebee-013', 7), ('ebee-013', 9),
  ('ebee-014', 6), ('ebee-014', 9),
  ('ebee-015', 3), ('ebee-015', 4),
  ('ebee-016', 2), ('ebee-016', 8),
  ('ebee-017', 8), ('ebee-017', 4),
  ('ebee-018', 5), ('ebee-018', 9),
  ('ebee-019', 4), ('ebee-019', 5),
  ('ebee-020', 3), ('ebee-020', 4);

