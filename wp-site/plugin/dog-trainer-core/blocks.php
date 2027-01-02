<?php
/** Blocks for everything that comes from data, plus shortcodes for the header and footer. */

defined( 'ABSPATH' ) || exit;

function dt_blocks(): array {
	return array(
		'call-button'   => array( 'Gumb za poziv', 'phone', 'dt_render_call_button' ),
		'problems'      => array( 'Česti problemi', 'list-view', 'dt_render_problems' ),
		'services'      => array( 'Usluge i cijene', 'pets', 'dt_render_services' ),
		'reviews'       => array( 'Iskustva klijenata', 'format-quote', 'dt_render_reviews' ),
		'contact'       => array( 'Kontakt podaci', 'id', 'dt_render_contact' ),
		'inquiry-form'  => array( 'Obrazac za upit', 'email', 'dt_render_form' ),
	);
}

add_action( 'init', function () {
	$asset = function ( $file ) {
		return array( plugins_url( "assets/$file", __FILE__ ), (string) filemtime( __DIR__ . "/assets/$file" ) );
	};
	list( $url, $version ) = $asset( 'blocks.css' );
	wp_register_style( 'dt-blocks', $url, array(), $version );
	list( $url, $version ) = $asset( 'editor.js' );
	wp_register_script( 'dt-blocks-editor', $url, array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-server-side-render' ), $version, true );

	$editor_data = array();
	foreach ( dt_blocks() as $name => list( $title, $icon, $render ) ) {
		$editor_data[] = compact( 'name', 'title', 'icon' );
		register_block_type( "dog-trainer/$name", array(
			'api_version'     => 3,
			'title'           => $title,
			'icon'            => $icon,
			'category'        => 'widgets',
			'supports'        => array( 'html' => false ),
			'editor_script'   => 'dt-blocks-editor',
			'style'           => 'dt-blocks',
			'render_callback' => function () use ( $render ) {
				ob_start();
				$render();
				return ob_get_clean();
			},
		) );
	}
	wp_add_inline_script( 'dt-blocks-editor', 'window.dogTrainerBlocks = ' . wp_json_encode( $editor_data ) . ';', 'before' );
} );

add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style( 'dt-blocks' );
	wp_enqueue_script( 'dt-site', plugins_url( 'assets/site.js', __FILE__ ), array(), (string) filemtime( __DIR__ . '/assets/site.js' ), array( 'strategy' => 'defer' ) );
} );

function dt_render_call_button( string $prefix = 'Nazovite ' ): void {
	$phone = dt_opt( 'phone' );
	printf( '<a class="dt-button%s" href="%s">%s</a>', esc_attr( dt_sample_class( 'phone' ) ), esc_url( dt_phone_href( $phone ) ), esc_html( $prefix . $phone ) );
}

function dt_render_problems(): void {
	echo '<ul class="dt-problems">';
	foreach ( dt_problems() as $problem ) {
		printf(
			'<li><a data-topic="%s" href="%s">%s</a></li>',
			esc_attr( $problem ),
			esc_url( add_query_arg( 'problem', rawurlencode( $problem ), home_url( '/' ) ) . '#upit' ),
			esc_html( $problem )
		);
	}
	echo '</ul>';
}

function dt_render_services(): void {
	echo '<ul class="dt-services">';
	foreach ( dt_items( 'dt_service' ) as $service ) {
		$sample = get_post_meta( $service->ID, '_dt_sample', true ) && current_user_can( 'edit_theme_options' );
		printf(
			'<li><h3>%s</h3><p class="price"><span%s>%s</span></p><p class="about-service">%s</p><p class="duration">%s</p></li>',
			esc_html( $service->post_title ),
			$sample ? ' class="is-sample"' : '',
			esc_html( get_post_meta( $service->ID, '_dt_price', true ) ),
			esc_html( $service->post_excerpt ),
			esc_html( get_post_meta( $service->ID, '_dt_duration', true ) )
		);
	}
	echo '</ul>';
}

function dt_render_reviews(): void {
	$reviews = dt_items( 'dt_review' );
	if ( ! $reviews ) {
		return;
	}
	echo '<section class="dt-reviews"><h2>Iskustva klijenata</h2><div class="list">';
	foreach ( $reviews as $review ) {
		printf( '<blockquote><p>%s</p><footer>%s</footer></blockquote>', esc_html( $review->post_excerpt ), esc_html( $review->post_title ) );
	}
	echo '</div></section>';
}

function dt_render_contact(): void {
	$phone = dt_opt( 'phone' );
	printf( '<div class="dt-contact"><a class="big-phone%s" href="%s">%s</a><dl>', esc_attr( dt_sample_class( 'phone' ) ), esc_url( dt_phone_href( $phone ) ), esc_html( $phone ) );
	$rows = array(
		'hours' => array( 'Javljam se', esc_html( dt_opt( 'hours' ) ) ),
		'email' => array( 'E-mail', sprintf( '<a href="%s">%s</a>', esc_url( 'mailto:' . dt_opt( 'email' ) ), esc_html( dt_opt( 'email' ) ) ) ),
		'area'  => array( 'Radim', esc_html( dt_opt( 'area' ) ) ),
	);
	foreach ( $rows as $key => list( $label, $html ) ) {
		if ( dt_opt( $key ) ) {
			printf( '<div><dt>%s</dt><dd><span class="%s">%s</span></dd></div>', esc_html( $label ), esc_attr( trim( dt_sample_class( $key ) ) ), $html ); // phpcs:ignore -- escaped above.
		}
	}
	$social = array_filter( array( 'Instagram' => dt_opt( 'instagram' ), 'Facebook' => dt_opt( 'facebook' ) ) );
	if ( $social ) {
		echo '<div><dt>Pratite me</dt><dd>';
		foreach ( $social as $label => $url ) {
			printf( '<a href="%s">%s</a> ', esc_url( $url ), esc_html( $label ) );
		}
		echo '</dd></div>';
	}
	echo '</dl></div>';
}

add_shortcode( 'trener_telefon', function () {
	ob_start();
	dt_render_call_button( '' );
	return ob_get_clean();
} );

add_shortcode( 'trener_pravni_podaci', function () {
	$legal = trim( (string) dt_opt( 'legal' ) );
	return $legal ? '<span class="dt-legal">' . nl2br( esc_html( $legal ) ) . '</span>' : '';
} );

/** Phone-sized screens keep the two main actions within reach of the thumb. */
add_action( 'wp_footer', function () {
	printf(
		'<nav class="dt-call-bar" aria-label="Brzi kontakt"><a class="dt-button" href="%s">Nazovite</a><a class="dt-button dt-button-line" href="%s">Pošaljite upit</a></nav>',
		esc_url( dt_phone_href( dt_opt( 'phone' ) ) ),
		esc_url( home_url( '/#upit' ) )
	);
} );
