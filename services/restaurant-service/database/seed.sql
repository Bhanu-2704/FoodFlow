INSERT INTO restaurants
(name, description, cuisine, address, latitude, longitude)
VALUES
(
    'Spice Kitchen',
    'Authentic North Indian food',
    'North Indian',
    'Dwarka, Delhi',
    28.5921,
    77.0460
),
(
    'Pizza Corner',
    'Fresh pizzas and pasta',
    'Italian',
    'Janakpuri, Delhi',
    28.6219,
    77.0878
),
(
    'Burger House',
    'Burgers, fries and beverages',
    'Fast Food',
    'Najafgarh, Delhi',
    28.6092,
    76.9855
);

INSERT INTO menu_items
(restaurant_id, name, price_in_paise, category)
VALUES
(1, 'Paneer Butter Masala', 24900, 'Main Course'),
(1, 'Dal Makhani', 19900, 'Main Course'),
(1, 'Butter Naan', 4000, 'Bread'),
(1, 'Jeera Rice', 12900, 'Rice'),

(2, 'Margherita Pizza', 19900, 'Pizza'),
(2, 'Farmhouse Pizza', 34900, 'Pizza'),
(2, 'White Sauce Pasta', 22900, 'Pasta'),
(2, 'Garlic Bread', 9900, 'Sides'),

(3, 'Veg Burger', 9900, 'Burger'),
(3, 'Cheese Burger', 14900, 'Burger'),
(3, 'French Fries', 8900, 'Sides'),
(3, 'Cold Coffee', 11900, 'Beverages');