#!/usr/bin/env bash
# Starts WordPress locally and installs the theme, the plugin and sample content. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env ] || cp .env.example .env
set -a; . ./.env; set +a

docker compose up -d --wait db
docker compose up -d wordpress mail
for _ in $(seq 60); do
	docker compose exec -T wordpress test -f wp-config.php && break
	sleep 1
done
docker compose exec -T wordpress bash -c 'mkdir -p wp-content/languages wp-content/uploads && chown www-data: wp-content wp-content/{themes,plugins,languages,uploads}'

docker compose run --rm -T cli bash -s <<'CLI'
set -e
if ! wp core is-installed 2>/dev/null; then
	wp core install --url="http://localhost:$WP_PORT" --title="Škola za pse Primjer" \
		--admin_user="$WP_ADMIN_USER" --admin_password="$WP_ADMIN_PASSWORD" --admin_email=info@example.com --skip-email
	wp post delete 1 2 3 --force || true
fi
wp language core install hr --activate || echo "Hrvatski prijevod nije preuzet; pokreni setup.sh ponovno."
wp option update timezone_string Europe/Zagreb
wp rewrite structure '/%postname%/'
wp plugin activate dog-trainer-core
wp theme is-installed astra || wp theme install astra
wp theme activate dog-trainer
wp eval 'dtt_setup_astra();'
CLI

echo
echo "Stranica:  http://localhost:$WP_PORT"
echo "Admin:     http://localhost:$WP_PORT/wp-admin  ($WP_ADMIN_USER / $WP_ADMIN_PASSWORD)"
echo "Pošta:     http://localhost:$MAIL_PORT"
