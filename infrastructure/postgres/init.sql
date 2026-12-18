REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT ON DATABASE template1 FROM PUBLIC;
\getenv password RESTAURANT_PASSWORD
CREATE ROLE restaurant_user LOGIN PASSWORD :'password';
CREATE DATABASE restaurant_db OWNER restaurant_user;
REVOKE ALL ON DATABASE restaurant_db FROM PUBLIC;
\getenv password ORDER_PASSWORD
CREATE ROLE order_user LOGIN PASSWORD :'password';
CREATE DATABASE order_db OWNER order_user;
REVOKE ALL ON DATABASE order_db FROM PUBLIC;
\getenv password PAYMENT_PASSWORD
CREATE ROLE payment_user LOGIN PASSWORD :'password';
CREATE DATABASE payment_db OWNER payment_user;
REVOKE ALL ON DATABASE payment_db FROM PUBLIC;
\getenv password DELIVERY_PASSWORD
CREATE ROLE delivery_user LOGIN PASSWORD :'password';
CREATE DATABASE delivery_db OWNER delivery_user;
REVOKE ALL ON DATABASE delivery_db FROM PUBLIC;
