<?php
defined( 'ABSPATH' ) || exit;

// All content comes from the plugin; without it, say so instead of crashing.
if ( ! function_exists( 'dt_opt' ) ) {
	add_action( 'admin_notices', function () {
		echo '<div class="notice notice-error"><p>Tema „Trener pasa“ treba dodatak „Trener pasa: podaci i upiti“. Uključite ga u izborniku Dodaci.</p></div>';
	} );
	add_action( 'template_redirect', function () {
		wp_die( 'Stranica je trenutačno u pripremi.', 'U pripremi', array( 'response' => 503 ) );
	} );
	return;
}

add_action( 'after_setup_theme', function () {
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'html5', array( 'style', 'script', 'gallery', 'caption' ) );
	add_theme_support( 'responsive-embeds' );
} );

add_action( 'wp_enqueue_scripts', function () {
	$dir = get_template_directory();
	wp_enqueue_style( 'dog-trainer', get_stylesheet_uri(), array(), (string) filemtime( "$dir/style.css" ) );
	wp_enqueue_script( 'dog-trainer', get_theme_file_uri( 'assets/site.js' ), array(), (string) filemtime( "$dir/assets/site.js" ), array( 'strategy' => 'defer' ) );
} );

add_filter( 'document_title_parts', function ( $parts ) {
	return is_front_page() ? array( 'title' => dtt_headline(), 'site' => get_bloginfo( 'name' ) ) : $parts;
} );

function dtt_headline(): string {
	return trim( dt_opt( 'hero_title' ) . ' ' . dt_opt( 'area' ) );
}

/** The owner's photo from the media library, or the bundled stand-in. */
function dtt_photo( string $key, string $file, string $alt, int $width, int $height, array $attr = array() ): void {
	$id = $key ? (int) dt_opt( $key ) : 0;
	if ( $id && wp_attachment_is_image( $id ) ) {
		echo wp_get_attachment_image( $id, 'large', false, $attr );
		return;
	}
	$attr += array( 'loading' => 'lazy' );
	$html  = '';
	foreach ( $attr as $name => $value ) {
		$html .= sprintf( ' %s="%s"', esc_attr( $name ), esc_attr( $value ) );
	}
	printf( '<img src="%s" alt="%s" width="%d" height="%d"%s>', esc_url( get_theme_file_uri( "assets/img/$file" ) ), esc_attr( $alt ), $width, $height, $html ); // phpcs:ignore
}

/** Attribution that the CC BY-SA licences of the bundled photos require. */
function dtt_photo_credits(): string {
	$link = '<a href="%s">%s</a> (<a href="%s">%s</a>)';
	return 'Fotografije: '
		. sprintf( $link, 'https://commons.wikimedia.org/wiki/File:Girl_walking_dog_at_Lake_Johnson.jpg', 'Dennis Ludlow', 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0' ) . ', '
		. sprintf( $link, 'https://commons.wikimedia.org/wiki/File:Red_and_white_dog_puppy_sitting_in_grass.jpg', 'Andrew Filer', 'https://creativecommons.org/licenses/by-sa/2.0/', 'CC BY-SA 2.0' )
		. ', Joselodos i Mark Buckawicki (CC0). Fotografije su izrezane i smanjene.';
}

add_action( 'wp_head', function () {
	if ( ! is_front_page() ) {
		return;
	}
	$image = dt_opt( 'hero_image' ) ? wp_get_attachment_image_url( (int) dt_opt( 'hero_image' ), 'large' ) : get_theme_file_uri( 'assets/img/hero.webp' );
	$text  = dt_opt( 'hero_text' );
	printf( '<meta name="description" content="%s">' . "\n", esc_attr( $text ) );
	foreach ( array( 'title' => dtt_headline(), 'description' => $text, 'type' => 'website', 'url' => home_url( '/' ), 'image' => $image, 'locale' => 'hr_HR' ) as $name => $value ) {
		printf( '<meta property="og:%s" content="%s">' . "\n", esc_attr( $name ), esc_attr( $value ) );
	}
	// Structured data only once the contact details are real.
	if ( dt_is_sample( 'phone' ) || dt_is_sample( 'area' ) ) {
		return;
	}
	$schema = array(
		'@context'    => 'https://schema.org',
		'@type'       => 'LocalBusiness',
		'name'        => get_bloginfo( 'name' ),
		'description' => $text,
		'url'         => home_url( '/' ),
		'image'       => $image,
		'telephone'   => substr( dt_phone_href( dt_opt( 'phone' ) ), 4 ),
		'email'       => dt_opt( 'email' ),
		'sameAs'      => array_values( array_filter( array( dt_opt( 'instagram' ), dt_opt( 'facebook' ) ) ) ),
	);
	echo '<script type="application/ld+json">' . wp_json_encode( array_filter( $schema ), JSON_HEX_TAG | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) . "</script>\n"; // phpcs:ignore
} );
