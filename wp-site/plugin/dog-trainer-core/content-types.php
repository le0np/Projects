<?php
/** Services with prices, and client testimonials. */

defined( 'ABSPATH' ) || exit;

add_action( 'init', function () {
	register_post_type( 'dt_service', array(
		'labels'      => array(
			'name'          => 'Usluge',
			'singular_name' => 'Usluga',
			'add_new_item'  => 'Dodaj uslugu',
			'edit_item'     => 'Uredi uslugu',
		),
		'public'      => false,
		'show_ui'     => true,
		'menu_icon'   => 'dashicons-pets',
		'supports'    => array( 'title', 'excerpt', 'page-attributes' ),
		'description' => 'Usluge i cijene na naslovnici.',
	) );
	register_post_type( 'dt_review', array(
		'labels'    => array(
			'name'          => 'Iskustva klijenata',
			'singular_name' => 'Iskustvo',
			'add_new_item'  => 'Dodaj iskustvo klijenta',
			'edit_item'     => 'Uredi iskustvo',
		),
		'public'    => false,
		'show_ui'   => true,
		'menu_icon' => 'dashicons-format-quote',
		'supports'  => array( 'title', 'excerpt', 'page-attributes' ),
	) );
} );

add_filter( 'enter_title_here', function ( $text, $post ) {
	return array(
		'dt_service' => 'Naziv usluge',
		'dt_review'  => 'Tko je to rekao (npr. Ana i Bobi)',
	)[ $post->post_type ] ?? $text;
}, 10, 2 );

add_action( 'add_meta_boxes_dt_service', function () {
	add_meta_box( 'dt_price', 'Cijena i trajanje', function ( $post ) {
		wp_nonce_field( 'dt_price', 'dt_price_nonce' );
		foreach ( array( 'price' => 'Cijena (npr. 35 €)', 'duration' => 'Trajanje (npr. 60 min)' ) as $key => $label ) {
			printf(
				'<p><label>%s<br><input type="text" name="dt_%s" value="%s"></label></p>',
				esc_html( $label ),
				esc_attr( $key ),
				esc_attr( get_post_meta( $post->ID, "_dt_$key", true ) )
			);
		}
	}, null, 'normal', 'high' );
} );

add_action( 'save_post_dt_service', function ( $post_id ) {
	if ( ! isset( $_POST['dt_price_nonce'] )
		|| ! wp_verify_nonce( sanitize_key( $_POST['dt_price_nonce'] ), 'dt_price' )
		|| ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}
	foreach ( array( 'price', 'duration' ) as $key ) {
		update_post_meta( $post_id, "_dt_$key", sanitize_text_field( wp_unslash( $_POST[ "dt_$key" ] ?? '' ) ) );
	}
} );

/** Once the owner saves a sample item, it counts as their own. */
add_action( 'post_updated', function ( $post_id ) {
	delete_post_meta( $post_id, '_dt_sample' );
} );

/** @return WP_Post[] */
function dt_items( string $type ): array {
	return get_posts( array( 'post_type' => $type, 'numberposts' => -1, 'orderby' => array( 'menu_order' => 'ASC', 'date' => 'ASC' ) ) );
}
