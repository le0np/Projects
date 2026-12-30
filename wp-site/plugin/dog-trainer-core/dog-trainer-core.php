<?php
/**
 * Plugin Name: Trener pasa: podaci i upiti
 * Description: Podaci o treneru, usluge, iskustva klijenata i obrazac za upite.
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 8.0
 * License: GPL-2.0-or-later
 */

defined( 'ABSPATH' ) || exit;

require __DIR__ . '/options.php';
require __DIR__ . '/content-types.php';
require __DIR__ . '/inquiries.php';
require __DIR__ . '/seed.php';

register_activation_hook( __FILE__, 'dt_seed' );
