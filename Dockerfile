FROM php:8.3-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev libonig-dev \
    && docker-php-ext-install pdo_pgsql mbstring \
    && a2enmod headers rewrite expires \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /var/www/html

COPY . /var/www/html

RUN rm -rf \
      /var/www/html/Version_1 \
      /var/www/html/stats \
      /var/www/html/server.js \
      /var/www/html/deck-store.js \
      /var/www/html/package.json \
      /var/www/html/package-lock.json \
      /var/www/html/data/topq.sqlite \
    && mkdir -p /var/www/html/deck-images \
    && chown -R www-data:www-data /var/www/html/deck-images

COPY docker/apache-vhost.conf /etc/apache2/sites-available/000-default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD php -r '$c=@file_get_contents("http://127.0.0.1/health.php"); exit($c && str_contains($c, "ok") ? 0 : 1);'
