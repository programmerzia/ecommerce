-- Separate schema so `composer test:mysql` never touches development data.
CREATE DATABASE IF NOT EXISTS ecommerce_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON ecommerce_test.* TO 'ecommerce'@'%';
