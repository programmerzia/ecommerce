-- Run once as a MySQL admin user:
--   sudo mysql < database/setup/create-databases.sql
-- Creates the development database, the test database and the application user.

CREATE DATABASE IF NOT EXISTS ecommerce      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS ecommerce_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'ecommerce'@'localhost' IDENTIFIED BY 'ecommerce';
GRANT ALL PRIVILEGES ON ecommerce.*      TO 'ecommerce'@'localhost';
GRANT ALL PRIVILEGES ON ecommerce_test.* TO 'ecommerce'@'localhost';
FLUSH PRIVILEGES;
