<?php
/** Description, share tags and business data for search engines. Steps aside for an SEO plugin. */

defined( 'ABSPATH' ) || exit;

add_action( 'init', fn() => add_post_type_support( 'page', 'excerpt' ) );

add_action( 'wp_head', function () {
	if ( ! is_front_page() || ! is_page() || defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' ) ) {
		return;
	}
	$page  = get_queried_object();
	$text  = $page->post_excerpt;
	$image = preg_match( '/<img[^>]+src="([^"]+)"/', $page->post_content, $match ) ? $match[1] : '';
	if ( $text ) {
		printf( '<meta name="description" content="%s">' . "\n", esc_attr( $text ) );
	}
	$tags = array( 'title' => $page->post_title, 'description' => $text, 'type' => 'website', 'url' => home_url( '/' ), 'image' => $image, 'locale' => get_locale() );
	foreach ( array_filter( $tags ) as $name => $value ) {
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

// The page title already says what and where; WordPress would print only the site name here.
add_filter( 'document_title_parts', function ( $parts ) {
	return is_front_page() && is_page() ? array( 'title' => get_queried_object()->post_title, 'site' => get_bloginfo( 'name' ) ) : $parts;
} );
