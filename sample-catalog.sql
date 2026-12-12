INSERT OR IGNORE INTO products(id,name,collection,description,price,color,image,kind,stock,active) VALUES
('demo-1','Alpine Layers','seasonal','Illustrated sample. Replace before opening orders.','249900','#849087','','coat','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-2','Sandstone Set','seasonal','Illustrated sample. Replace before opening orders.','199900','#b9a18a','','shirt','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-3','After Hours','seasonal','Illustrated sample. Replace before opening orders.','289900','#343743','','coat','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-4','Transit Jacket','lookbook','Illustrated sample. Replace before opening orders.','399900','#535b57','','coat','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-5','Field Overshirt','lookbook','Illustrated sample. Replace before opening orders.','229900','#a19d86','','shirt','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-6','Contour Knit','lookbook','Illustrated sample. Replace before opening orders.','189900','#a9a4ad','','hood','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-7','Moss','studio','Illustrated sample. Replace before opening orders.','149900','#727d4b','','hood','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-8','Papaya','studio','Illustrated sample. Replace before opening orders.','149900','#d07945','','hood','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-9','Ink','studio','Illustrated sample. Replace before opening orders.','149900','#353843','','hood','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-10','Orchid','studio','Illustrated sample. Replace before opening orders.','149900','#9a7b96','','hood','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-11','Dune Trench','rail','Illustrated sample. Replace before opening orders.','449900','#b8a38c','','coat','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-12','Midnight Tailoring','rail','Illustrated sample. Replace before opening orders.','389900','#34343b','','coat','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-13','Ivory Form','rail','Illustrated sample. Replace before opening orders.','279900','#e3d8be','','dress','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-14','Oxblood Slip','rail','Illustrated sample. Replace before opening orders.','299900','#783d45','','dress','{"S": 8, "M": 10, "L": 8, "XL": 5}','1'),
('demo-15','Slate Layer','rail','Illustrated sample. Replace before opening orders.','259900','#85888a','','shirt','{"S": 8, "M": 10, "L": 8, "XL": 5}','1');

-- Local preview only: licensed public-domain/CC0 Wikimedia examples make the
-- photograph-led product treatment testable. The demo catalogue remains non-orderable.
UPDATE products SET image='/sample-photos/library-4.jpg',description='Local photo sample; demonstration listing only.' WHERE id IN ('demo-1','demo-4');
UPDATE products SET image='/sample-photos/library-1.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-2';
UPDATE products SET image='/sample-photos/library-0.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-3';
UPDATE products SET image='/sample-photos/library-3.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-5';
UPDATE products SET image='/sample-photos/library-6.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-13';
UPDATE products SET image='/sample-photos/library-7.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-14';
UPDATE products SET image='/sample-photos/library-0.jpg',description='Local photo sample; demonstration listing only.' WHERE id IN ('demo-7','demo-9');
UPDATE products SET image='/sample-photos/library-2.jpg',description='Local photo sample; demonstration listing only.' WHERE id IN ('demo-6','demo-10','demo-15');
UPDATE products SET image='/sample-photos/library-5.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-8';
UPDATE products SET image='/sample-photos/library-4.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-11';
UPDATE products SET image='/sample-photos/library-3.jpg',description='Local photo sample; demonstration listing only.' WHERE id='demo-12';
UPDATE products SET description='Local photo sample; demonstration listing only.' WHERE id IN ('demo-1','demo-2','demo-3','demo-4','demo-5');
INSERT OR REPLACE INTO product_meta(product_id,credit,credit_url) VALUES
 ('demo-1','NikosLikomitros · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Jean_jacket.jpg'),
 ('demo-4','NikosLikomitros · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Jean_jacket.jpg'),
 ('demo-2','Paulinaela · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:White-tshirt.jpg'),
 ('demo-3','YoussefTahoun · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Hoodie_m7agar.jpg'),
 ('demo-5','Punker1999 · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Plaid_IZOD_men%27s_shirt.jpg'),
 ('demo-13','The Metropolitan Museum of Art · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Dress_MET_DP321109.jpg'),
 ('demo-14','The Metropolitan Museum of Art · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Dress_MET_DP334102.jpg'),
 ('demo-6','Elkagye · Public domain · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:T-shirt2.jpg'),
 ('demo-7','YoussefTahoun · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Hoodie_m7agar.jpg'),
 ('demo-8','Bestvintage · Public domain · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Shirt_dress.jpg'),
 ('demo-9','YoussefTahoun · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Hoodie_m7agar.jpg'),
 ('demo-10','Elkagye · Public domain · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:T-shirt2.jpg'),
 ('demo-11','NikosLikomitros · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Jean_jacket.jpg'),
 ('demo-12','Punker1999 · CC0 · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Plaid_IZOD_men%27s_shirt.jpg'),
 ('demo-15','Elkagye · Public domain · Wikimedia Commons','https://commons.wikimedia.org/wiki/File:T-shirt2.jpg');
